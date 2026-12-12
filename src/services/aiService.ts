import {
  ScanResult,
  UserProfile,
  RoutinePlan,
  RoutineStep,
  ProductItem,
  ChatMessage,
  ProductIngredientScanResult,
  ParsedInciItem,
  FaceRegionObservations,
  RoutineImportAnalysisResult,
  ShelfAiAnalysisResult,
  GeneratedBuilderRoutineResult,
  RoutineBuilderReviewResult,
} from '../types';
import { SHELF_PRODUCTS } from '../constants/mockData';
import { getOpenAiApiKey, getOpenAiModel, isOpenAiConfigured } from './supabase';
import { databaseService } from './databaseService';

export interface FaceAnalysisInput {
  imageUri: any;
  base64Image?: string;
  mimeType?: string;
  userProfile: UserProfile;
  previousScan?: ScanResult;
  lightingCondition?: 'natural' | 'indoor' | 'bright';
}

export interface AIResponsePayload {
  text: string;
  bulletPoints?: string[];
  options?: string[];
  recommendedProducts?: ProductItem[];
}

export type FaceAnalysisErrorCode =
  | 'CONFIG_ERROR'
  | 'INVALID_IMAGE'
  | 'INVALID_FACE'
  | 'API_ERROR'
  | 'NETWORK_ERROR'
  | 'PARSE_ERROR';

export class FaceAnalysisError extends Error {
  code: FaceAnalysisErrorCode;
  httpStatus?: number;
  retryable: boolean;
  latencyMs?: number;

  constructor(
    code: FaceAnalysisErrorCode,
    message: string,
    options?: { httpStatus?: number; retryable?: boolean; latencyMs?: number }
  ) {
    super(message);
    this.name = 'FaceAnalysisError';
    this.code = code;
    this.httpStatus = options?.httpStatus;
    this.retryable = options?.retryable ?? (code !== 'INVALID_FACE' && code !== 'INVALID_IMAGE');
    this.latencyMs = options?.latencyMs;
  }
}

export const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';
export const AI_VISION_MODEL = getOpenAiModel();
export const GEMINI_VISION_MODEL = AI_VISION_MODEL; // Backward-compatible alias
const OPENAI_CHAT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

const MIN_IMAGE_BYTES = 10 * 1024; // 10 KB minimum to reject empty / corrupted payloads

const delayMs = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const extractOpenAiMessage = (responseData: any): { content: string | null; refusal: string | null } => {
  const message = responseData?.choices?.[0]?.message;
  if (!message) return { content: null, refusal: null };
  const refusal =
    typeof message.refusal === 'string' && message.refusal.trim().length > 0
      ? message.refusal.trim()
      : null;
  if (typeof message.content === 'string' && message.content.trim().length > 0) {
    return { content: message.content, refusal };
  }
  if (Array.isArray(message.content)) {
    const textPart = message.content.find(
      (p: any) => p?.type === 'text' && typeof p?.text === 'string' && p.text.trim().length > 0
    );
    return { content: textPart?.text || null, refusal };
  }
  return { content: null, refusal };
};

interface OpenAiFetchResult {
  response: Response;
  rawErrorBody: string;
}

const fetchOpenAiWithRetry = async (
  apiKey: string,
  payload: Record<string, any>,
  maxRetries = 2
): Promise<OpenAiFetchResult> => {
  let lastResponse: Response | null = null;
  let lastErrorBody = '';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(OPENAI_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      return { response: res, rawErrorBody: '' };
    }

    lastResponse = res;
    lastErrorBody = await res.text().catch(() => 'Unable to read response body');

    const isQuotaExceeded =
      res.status === 429 && lastErrorBody.toLowerCase().includes('insufficient_quota');
    const isTransient =
      !isQuotaExceeded && (res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504);

    if (!isTransient || attempt === maxRetries) {
      return { response: res, rawErrorBody: lastErrorBody };
    }

    await delayMs(1200 * (attempt + 1));
  }

  return { response: lastResponse as Response, rawErrorBody: lastErrorBody };
};

export const sanitizeBase64Image = (raw?: string): { cleanBase64: string; approxBytes: number } => {
  if (!raw || typeof raw !== 'string') {
    return { cleanBase64: '', approxBytes: 0 };
  }
  const cleanBase64 = raw
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, '')
    .replace(/\s+/g, '');
  const padding = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0;
  const approxBytes = Math.max(0, Math.floor((cleanBase64.length * 3) / 4) - padding);
  return { cleanBase64, approxBytes };
};

const clampScore = (val: unknown): number | null => {
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.round(Math.min(100, Math.max(0, num)));
};

const FACE_ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    is_valid_face: {
      type: 'boolean',
      description:
        'True ONLY when a human face is clearly visible with sufficient sharpness and lighting to inspect skin texture, pores, tone, and blemishes. False for non-face photos, occluded faces, extreme blur, or pitch-dark images.',
    },
    face_rejection_reason: {
      type: 'string',
      description:
        'Empty string when is_valid_face is true. When false, a concise explanation in proper accented Vietnamese (tiếng Việt có dấu đầy đủ) of why the photo cannot be analyzed and how to retake it.',
    },
    region_observations: {
      type: 'object',
      additionalProperties: false,
      description: 'Concrete visual findings in proper accented Vietnamese observed directly on each facial zone in the photo.',
      properties: {
        forehead: { type: 'string' },
        nose: { type: 'string' },
        cheeks: { type: 'string' },
        chin: { type: 'string' },
      },
      required: ['forehead', 'nose', 'cheeks', 'chin'],
    },
    detected_skin_type: {
      type: 'string',
      description: 'Observed cosmetic skin type in proper accented Vietnamese based on visible shine, dryness, and texture.',
    },
    detected_concerns: {
      type: 'array',
      items: { type: 'string' },
      description: 'Top 2 to 4 visually observed cosmetic skin concerns in proper accented Vietnamese.',
    },
    metrics: {
      type: 'object',
      additionalProperties: false,
      properties: {
        hydration: {
          type: 'object',
          additionalProperties: false,
          description: 'Skin hydration appearance (0-100): HIGHER = better hydrated, supple skin; LOWER = dry/flaky.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        uvDamage: {
          type: 'object',
          additionalProperties: false,
          description:
            'INVERSE SCALE — visible sun-exposure/photoaging index (0-100): LOWER = clearer skin with minimal sunspots; HIGHER = more sunspots or uneven sun tone.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        elasticity: {
          type: 'object',
          additionalProperties: false,
          description: 'Skin firmness & bounce appearance (0-100): HIGHER = firmer, plumper look; LOWER = fatigue/laxity.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        pores: {
          type: 'object',
          additionalProperties: false,
          description: 'Pore refinement & shine balance (0-100): HIGHER = fine/clean pores; LOWER = enlarged pores or excess surface shine.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        wrinkles: {
          type: 'object',
          additionalProperties: false,
          description: 'Surface smoothness & fine lines (0-100): HIGHER = smooth/minimal lines; LOWER = prominent forehead/eye/smile lines.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        redness: {
          type: 'object',
          additionalProperties: false,
          description: 'Skin calmness / low visible redness (0-100): HIGHER = calm/even; LOWER = visible redness or blemishes.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
        pigmentation: {
          type: 'object',
          additionalProperties: false,
          description: 'Skin tone uniformity (0-100): HIGHER = even tone; LOWER = dark spots, post-blemish marks, unevenness.',
          properties: {
            score: { type: 'integer' },
            text: { type: 'string' },
          },
          required: ['score', 'text'],
        },
      },
      required: [
        'hydration',
        'uvDamage',
        'elasticity',
        'pores',
        'wrinkles',
        'redness',
        'pigmentation',
      ],
    },
    overall_score: {
      type: 'integer',
      description: 'Overall cosmetic skin wellness score from 0 to 100 consistent with the 7 component metrics.',
    },
    status_text: {
      type: 'string',
      description:
        'Very short 3 to 5 word Vietnamese summary label (max 26 characters), e.g. "Tình trạng khá tốt", "Cần cải thiện", "Tình trạng rất tốt".',
    },
    confidence_score: {
      type: 'integer',
      description: 'Visual inspection confidence from 0 to 100 based on photo sharpness and lighting.',
    },
    ai_insight: {
      type: 'string',
      description:
        '3 to 4 concise Vietnamese sentences synthesizing the exact visual observations across forehead, nose, cheeks, and chin plus cosmetic skincare routine suggestions.',
    },
  },
  required: [
    'is_valid_face',
    'face_rejection_reason',
    'region_observations',
    'detected_skin_type',
    'detected_concerns',
    'metrics',
    'overall_score',
    'status_text',
    'confidence_score',
    'ai_insight',
  ],
};

export const FACE_ANALYSIS_SYSTEM_INSTRUCTION = `Bạn là chuyên gia phân tích thẩm mỹ bề mặt da và tư vấn chăm sóc da mỹ phẩm (cosmetic skincare routine advisor — đây là đánh giá chăm sóc da thẩm mỹ hằng ngày, KHÔNG phải chẩn đoán y khoa hay kê đơn thuốc) cho ứng dụng PureSkin. Người dùng tự nguyện chụp ảnh chính mình để nhận gợi ý chăm sóc da mỹ phẩm không kê đơn (sữa rửa mặt, toner, serum dưỡng ẩm, kem chống nắng). Không bao giờ nhận dạng danh tính cá nhân.

QUY TẮC CHẤM ĐIỂM THẨM MỸ BẮT BUỘC (KHÔNG ĐOÁN BỪA, KHÔNG NEO ĐIỂM):
1. Xác thực ảnh đầu vào (is_valid_face):
   - Chỉ đặt is_valid_face = true khi ảnh chứa khuôn mặt người thật rõ nét, đủ sáng để quan sát được kết cấu bề mặt da, lỗ chân lông, sắc tố hoặc khuyết điểm thẩm mỹ.
   - Đặt is_valid_face = false nếu ảnh không phải khuôn mặt người (đồ vật, phong cảnh, văn bản, ảnh vẽ/hoạt hình), khuôn mặt bị che khuất phần lớn (khẩu trang, tay, kính râm lớn), quá tối, chói lóa mất chi tiết, hoặc quá mờ nhòe không đọc được bề mặt da. Ghi lý do cụ thể bằng tiếng Việt vào face_rejection_reason.
2. Quan sát từng vùng trước khi cho điểm (region_observations):
   - Mô tả cụ thể, trung thực những gì THỰC SỰ thấy trên bề mặt da tại 4 vùng: trán (forehead), mũi (nose), hai má (cheeks), cằm (chin) — gồm vùng bóng dầu hay khô nhẹ, độ rõ lỗ chân lông, nốt mụn bề mặt, vùng ửng đỏ, đốm sạm màu hoặc nếp nhăn biểu cảm.
3. Thang điểm thành phần (0 đến 100 — sử dụng toàn dải thang đo dựa đúng bằng chứng ảnh, không tự làm tròn vào một mức cố định):
   - hydration (Độ ẩm bề mặt): điểm càng CAO da càng ẩm mượt căng bóng tự nhiên; điểm THẤP nếu thấy khô ráp, sần hoặc thiếu sức sống.
   - elasticity (Độ săn chắc & đàn hồi): điểm càng CAO da càng căng đầy, đường nét săn; điểm THẤP nếu có dấu hiệu kém săn chắc hoặc mệt mỏi.
   - pores (Độ mịn lỗ chân lông & kiểm soát dầu): điểm càng CAO lỗ chân lông càng nhỏ mịn, ít bóng dầu; điểm THẤP nếu lỗ chân lông giãn rõ ở cánh mũi/má hoặc bóng dầu nhiều.
   - wrinkles (Độ mịn rãnh nhăn): điểm càng CAO da càng ít nếp nhăn; điểm THẤP nếu thấy rõ rãnh trán, vết chân chim hoặc rãnh cười sâu.
   - redness (Độ dịu da & đều sắc): điểm càng CAO da càng dịu, ít ửng đỏ; điểm THẤP nếu thấy vùng ửng đỏ hoặc nốt mụn đỏ rõ.
   - pigmentation (Độ đều màu & sắc tố): điểm càng CAO sắc da càng đồng nhất, ít đốm thâm; điểm THẤP nếu có vết thâm, đốm nâu hoặc vùng da xỉn không đều màu.
   - uvDamage (Mức độ ảnh hưởng tia UV — THANG ĐẢO NGƯỢC): điểm càng THẤP càng tốt (ít dấu hiệu sạm nắng); điểm càng CAO khi thấy nhiều đốm nắng, tàn nhang hoặc vùng sạm rõ.
4. Tính nhất quán:
   - Mọi điểm số và nhãn text tiếng Việt phải phản ánh đúng mô tả trong region_observations.
   - Không bịa ra vấn đề không nhìn thấy trong ảnh, và không phóng đại điểm đẹp nếu ảnh có khuyết điểm rõ.`;

/**
 * Generates a complete, clinically tailored 3-part Skincare Routine (Morning, Night, Weekly)
 * based on the diagnosed facial metrics and detected skin type.
 */
export const buildPrescribedRoutinesFromDiagnosis = (params: {
  detectedSkinType: string;
  detectedConcerns: string[];
  metrics: ScanResult['metrics'];
}): RoutinePlan[] => {
  const { detectedSkinType, metrics } = params;
  const lowerType = detectedSkinType.toLowerCase();

  const needsPoreOilControl =
    metrics.pores.score < 80 || lowerType.includes('dầu') || lowerType.includes('hỗn hợp');
  const needsBarrierCalming =
    metrics.redness.score < 78 || lowerType.includes('nhạy cảm') || lowerType.includes('kích ứng');
  const needsDeepHydration =
    metrics.hydration.score < 82 || lowerType.includes('khô');
  const needsBrightening =
    metrics.pigmentation.score < 82 || metrics.uvDamage.score > 22;

  // 1. Morning Routine Steps
  const morningSteps: RoutineStep[] = [
    {
      id: `m_step_1_${Date.now()}`,
      order: 1,
      name: needsPoreOilControl
        ? 'Gel rửa mặt pH 5.5 làm sạch dầu thừa'
        : 'Sữa rửa mặt dịu nhẹ bảo vệ màng ẩm',
      category: 'Làm sạch',
      completed: false,
      durationMinutes: 2,
      productName: needsPoreOilControl
        ? 'La Roche-Posay Effaclar Purifying Foaming Gel'
        : 'CeraVe Hydrating Facial Cleanser',
      recommendedProduct: needsPoreOilControl
        ? 'La Roche-Posay Effaclar Gel (pH 5.5)'
        : 'CeraVe Hydrating Cleanser (Ceramides + HA)',
      description:
        'Làm sạch nhẹ nhàng bã nhờn tích tụ sau đêm dài mà không làm tổn thương lớp màng hydrolipid tự nhiên.',
      activeIngredients: needsPoreOilControl
        ? [
            { name: 'Zinc Pidolate', percentage: '1.0%', note: 'Giảm tiết bã nhờn vùng chữ T' },
            { name: 'Nước khoáng La Roche-Posay', percentage: 'Độc quyền', note: 'Làm dịu da' },
          ]
        : [
            { name: '3 Essential Ceramides', percentage: 'Chuẩn y khoa', note: 'Phục hồi màng bảo vệ' },
            { name: 'Hyaluronic Acid', percentage: '0.5%', note: 'Giữ nước trên bề mặt da' },
          ],
      instructions: [
        'Làm ướt mặt bằng nước mát hoặc nước ấm nhẹ.',
        'Tạo bọt kỹ trong lòng bàn tay rồi massage chuyển động tròn 45-60 giây, tập trung vùng chữ T.',
        'Rửa sạch và thấm khô bằng bông tẩy trang sạch.',
      ],
      tips: ['Tuyệt đối không dùng nước quá nóng vào buổi sáng để tránh mất độ ẩm tự nhiên.'],
    },
    {
      id: `m_step_2_${Date.now()}`,
      order: 2,
      name: needsBarrierCalming
        ? 'Toner Rau má (Centella) làm dịu mẩn đỏ'
        : 'Toner cấp nước & cân bằng pH tức thì',
      category: 'Cân bằng',
      completed: false,
      durationMinutes: 1,
      productName: needsBarrierCalming
        ? 'Skin1004 Madagascar Centella Toning Toner'
        : 'Klairs Supple Preparation Unscented Toner',
      description: `Cân bằng độ pH sinh lý (5.0 - 5.5) và mở đường dẫn truyền hoạt chất cho nền ${detectedSkinType.toLowerCase()}.`,
      activeIngredients: [
        {
          name: needsBarrierCalming ? 'Centella Asiatica Extract' : 'Beta-Glucan & Hyaluronic Acid',
          percentage: needsBarrierCalming ? '84%' : '2.0%',
          note: needsBarrierCalming ? 'Giảm đỏ & kháng viêm mao mạch' : 'Cấp ẩm tầng sâu gấp 20% HA thường',
        },
      ],
      instructions: [
        'Đổ 3-4 giọt toner ra lòng bàn tay sạch.',
        'Áp nhẹ nhàng lên hai má, trán và cằm khi da còn hơi ẩm.',
      ],
      tips: ['Vỗ nhẹ bằng đầu ngón tay giúp tăng tuần hoàn máu dưới da.'],
    },
    {
      id: `m_step_3_${Date.now()}`,
      order: 3,
      name: needsBarrierCalming
        ? 'Serum Vitamin B5 + Peptide phục hồi màng da'
        : needsPoreOilControl
        ? 'Serum Niacinamide 10% + Zinc kiểm soát lỗ chân lông'
        : needsBrightening
        ? 'Serum Vitamin C 15% làm sáng & chống oxy hóa'
        : 'Serum Hyaluronic Acid 2% + B5 cấp nước đa tầng',
      category: 'Đặc trị sáng',
      completed: false,
      durationMinutes: 2,
      productName: needsBarrierCalming
        ? 'La Roche-Posay Hyalu B5 Serum'
        : needsPoreOilControl
        ? 'The Ordinary Niacinamide 10% + Zinc 1%'
        : 'SkinCeuticals C E Ferulic / Timeless Vitamin C 15%',
      description: needsBarrierCalming
        ? `Được chỉ định trực tiếp từ kết quả quét (Chỉ số dịu da ${metrics.redness.score}%) giúp giảm kích ứng và củng cố mao mạch.`
        : needsPoreOilControl
        ? `Được chỉ định từ kết quả quét lỗ chân lông (${metrics.pores.score}%) giúp điều tiết dầu thừa và thu nhỏ cổ nang lông.`
        : `Tăng cường chống oxy hóa, nâng đỡ cấu trúc đàn hồi (${metrics.elasticity.score}%) và làm đều sắc tố da.`,
      activeIngredients: needsPoreOilControl
        ? [
            { name: 'Niacinamide (Vitamin B3)', percentage: '10%', note: 'Thu nhỏ lỗ chân lông & sáng da' },
            { name: 'Zinc PCA', percentage: '1%', note: 'Kiểm soát bã nhờn & ngừa mụn ẩn' },
          ]
        : [
            { name: 'Panthenol (Vitamin B5)', percentage: '5%', note: 'Làm dịu & phục hồi biểu bì' },
            { name: 'Hyaluronic Acid đa phân tử', percentage: '2%', note: 'Cấp nước đa tầng' },
          ],
      instructions: [
        'Lấy 2-3 giọt serum thoa đều lên trán, hai má và cằm.',
        'Massage hướng lên trên và đợi 60 giây để tinh chất thẩm thấu hoàn toàn.',
      ],
      tips: ['Thoa trên nền da còn ẩm nhẹ để tăng khả năng thẩm thấu gấp đôi.'],
    },
    {
      id: `m_step_4_${Date.now()}`,
      order: 4,
      name: needsPoreOilControl
        ? 'Gel khóa ẩm Oil-Free thoáng nhẹ'
        : 'Kem dưỡng khóa ẩm phục hồi Ceramide',
      category: 'Dưỡng ẩm',
      completed: false,
      durationMinutes: 1,
      productName: needsPoreOilControl
        ? 'Neutrogena Hydro Boost Water Gel'
        : 'CeraVe Moisturizing Cream / Aestura Atobarrier 365',
      description: `Khóa chặt lượng nước dưới da (Độ ẩm hiện tại: ${metrics.hydration.score}%) mà không gây bít tắc nang lông.`,
      activeIngredients: [
        { name: 'Ceramide NP & Hyaluronic Acid', percentage: 'Phức hợp', note: 'Ngăn mất nước qua biểu bì (TEWL)' },
      ],
      instructions: ['Lấy lượng kem bằng 1 hạt đậu, chấm 5 điểm trên mặt và tán mỏng đều.'],
      tips: ['Dùng lượng mỏng hơn ở vùng chữ T nếu da tiết nhiều dầu vào buổi trưa.'],
    },
    {
      id: `m_step_5_${Date.now()}`,
      order: 5,
      name: 'Kem chống nắng phổ rộng SPF 50+ PA++++',
      category: 'Bảo vệ UV',
      completed: false,
      durationMinutes: 2,
      productName: needsPoreOilControl
        ? 'La Roche-Posay Anthelios UVMune 400 Oil Control Fluid'
        : 'Skin1004 Madagascar Centella Hyalu-Cica Water-Fit Sun Serum',
      description: `Bảo vệ tuyệt đối khỏi tia UVA/UVB (Chỉ số UV hiện tại: ${metrics.uvDamage.score}%), ngăn ngừa thâm sạm và đứt gãy collagen.`,
      activeIngredients: [
        { name: 'Mexoryl 400 / Tinosorb S', percentage: 'SPF 50+ PA++++', note: 'Chống tia UVA bước sóng dài' },
      ],
      instructions: [
        'Lấy lượng kem chống nắng đủ 2 đốt ngón tay cho toàn mặt và cổ.',
        'Chấm đều và vỗ nhẹ nhàng, không miết mạnh.',
      ],
      tips: ['Thoa trước khi ra ngoài 15 phút và thoa lại sau mỗi 3-4 giờ nếu hoạt động ngoài trời.'],
    },
  ];

  // 2. Night Routine Steps
  const nightSteps: RoutineStep[] = [
    {
      id: `n_step_1_${Date.now()}`,
      order: 1,
      name: 'Tẩy trang làm sạch kép (Double Cleansing)',
      category: 'Tẩy trang',
      completed: false,
      durationMinutes: 2,
      productName: 'Bioderma Sensibio H2O / Banila Co Clean It Zero',
      description: 'Hòa tan hoàn toàn màng kem chống nắng, bụi mịn PM2.5 và bã nhờn sâu trong lỗ chân lông.',
      activeIngredients: [
        { name: 'Micellar Ester / Chiết xuất Dưa leo', percentage: 'Chuẩn dược mỹ phẩm', note: 'Làm sạch không gây cay mắt' },
      ],
      instructions: ['Thấm đẫm bông tẩy trang, lau nhẹ từ trong ra ngoài và từ dưới lên trên.'],
      tips: ['Kể cả khi không trang điểm vẫn bắt buộc tẩy trang để làm sạch kem chống nắng.'],
    },
    {
      id: `n_step_2_${Date.now()}`,
      order: 2,
      name: 'Sữa rửa mặt làm sạch sâu chuẩn pH 5.5',
      category: 'Làm sạch',
      completed: false,
      durationMinutes: 2,
      productName: needsPoreOilControl
        ? 'La Roche-Posay Effaclar Foaming Gel'
        : 'CeraVe Hydrating Cleanser',
      description: 'Bước làm sạch thứ hai giúp thông thoáng hoàn toàn bề mặt da trước khi đưa hoạt chất điều trị vào.',
      activeIngredients: [
        { name: 'Amino Acid Surfactants', percentage: 'Dịu nhẹ', note: 'Làm sạch sâu không gây căng kích' },
      ],
      instructions: ['Massage nhẹ nhàng với bọt mịn 60 giây rồi rửa sạch bằng nước mát.'],
      tips: ['Chú ý rửa kỹ hai bên cánh mũi và đường viền hàm.'],
    },
    {
      id: `n_step_3_${Date.now()}`,
      order: 3,
      name: needsBarrierCalming
        ? 'Tinh chất Rau má & Panthenol B5 làm dịu chuyên sâu'
        : needsPoreOilControl
        ? 'Dung dịch BHA 2% Salicylic Acid thông thoáng lỗ chân lông'
        : 'Tinh chất Retinol 0.3% - 0.5% tái tạo bề mặt da',
      category: 'Đặc trị tối',
      completed: false,
      durationMinutes: 3,
      productName: needsBarrierCalming
        ? 'Skin1004 Madagascar Centella Ampoule'
        : needsPoreOilControl
        ? "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant"
        : "Paula's Choice Clinical 0.3% Retinol + 2% Bakuchiol",
      description: needsBarrierCalming
        ? 'Tập trung làm dịu vùng mẩn đỏ và tái thiết hàng rào bảo vệ da trong giấc ngủ.'
        : needsPoreOilControl
        ? 'Thẩm thấu xuyên qua dầu thừa để làm sạch cổ nang lông, đẩy mụn ẩn và thu nhỏ lỗ chân lông.'
        : 'Kích thích tăng sinh collagen tự nhiên, làm mờ rãnh nhăn và đều màu da.',
      activeIngredients: needsPoreOilControl
        ? [
            { name: 'Salicylic Acid (BHA)', percentage: '2.0%', note: 'Làm sạch sâu lỗ chân lông & kháng viêm' },
            { name: 'Camellia Oleifera (Trà xanh)', percentage: 'Chiết xuất', note: 'Làm dịu & chống oxy hóa' },
          ]
        : needsBarrierCalming
        ? [
            { name: 'Madecassoside & Asiatica', percentage: '100%', note: 'Phục hồi vi tổn thương biểu bì' },
          ]
        : [
            { name: 'Pure Retinol + Bakuchiol', percentage: '0.3% + 2%', note: 'Chống lão hóa & mịn bề mặt da' },
          ],
      instructions: [
        'Thoa một lớp mỏng lên vùng da cần điều trị sau khi da đã khô ráo.',
        'Đợi 10-15 phút để hoạt chất hoạt động ở độ pH tối ưu trước khi thoa kem dưỡng.',
      ],
      tips: ['Nếu mới bắt đầu dùng BHA/Retinol, chỉ dùng cách ngày (3 buổi/tuần) để da làm quen.'],
    },
    {
      id: `n_step_4_${Date.now()}`,
      order: 4,
      name: needsDeepHydration
        ? 'Serum Hyaluronic Acid + Squalane cấp ẩm sâu'
        : 'Tinh chất Niacinamide + Alpha Arbutin đều màu da',
      category: 'Nuôi dưỡng',
      completed: false,
      durationMinutes: 2,
      productName: needsDeepHydration
        ? 'Torriden DIVE-IN Low Molecular Hyaluronic Acid Serum'
        : 'Beauty of Joseon Glow Deep Serum (Rice + Alpha Arbutin)',
      description: 'Bổ sung độ ẩm tầng sâu và ức chế sự hình thành sắc tố melanin sau một ngày tiếp xúc môi trường.',
      activeIngredients: [
        {
          name: needsDeepHydration ? '5D-Complex Hyaluronic Acid' : 'Alpha Arbutin 2% + Niacinamide',
          percentage: '2.0%',
          note: needsDeepHydration ? 'Cấp nước 5 tầng biểu bì' : 'Làm mờ thâm sạm & sáng đều màu da',
        },
      ],
      instructions: ['Thoa 3 giọt serum khắp mặt và vỗ nhẹ cho đến khi thấm hoàn toàn.'],
      tips: ['Kết hợp massage nâng cơ từ cằm lên thái dương.'],
    },
    {
      id: `n_step_5_${Date.now()}`,
      order: 5,
      name: 'Kem dưỡng phục hồi màng Lipid ban đêm (Ceramides + B5)',
      category: 'Khóa ẩm đêm',
      completed: false,
      durationMinutes: 2,
      productName: 'La Roche-Posay Cicaplast Baume B5+ / Illiyoon Ceramide Ato Cream',
      description: 'Tạo màng chắn sinh học khóa chặt toàn bộ tinh chất và thúc đẩy quá trình tự sửa chữa tế bào từ 23:00 - 02:00 sáng.',
      activeIngredients: [
        { name: 'Panthenol B5 + Tribioma + Madecassoside', percentage: '5%', note: 'Phục hồi màng bảo vệ da ban đêm' },
      ],
      instructions: ['Lấy lượng kem vừa đủ, làm ấm trong lòng bàn tay rồi áp đều lên toàn mặt và cổ.'],
      tips: ['Có thể thoa dày hơn một chút ở hai bên gò má hoặc vùng da dễ bong tróc.'],
    },
  ];

  // 3. Weekly Routine Steps
  const weeklySteps: RoutineStep[] = [
    {
      id: `w_step_1_${Date.now()}`,
      order: 1,
      name: needsPoreOilControl
        ? 'Mặt nạ đất sét Kaolin thanh lọc lỗ chân lông'
        : 'Tẩy tế bào chết sinh học PHA/AHA dịu nhẹ',
      category: 'Thứ 4 & Chủ Nhật · 15 phút',
      completed: false,
      durationMinutes: 15,
      productName: needsPoreOilControl
        ? 'Kiehl’s Rare Earth Deep Pore Cleansing Masque'
        : 'By Wishtrend Mandelic Acid 5% Skin Prep Water',
      description: needsPoreOilControl
        ? 'Hút sạch dầu thừa, sợi bã nhờn vùng mũi và thu nhỏ lỗ chân lông rõ rệt.'
        : 'Loại bỏ lớp sừng già cỗi giúp bề mặt da mịn màng, bắt sáng tốt hơn.',
      activeIngredients: [
        {
          name: needsPoreOilControl ? 'Amazonian White Clay (Kaolin)' : 'Mandelic Acid (AHA phân tử lớn)',
          percentage: '5-10%',
          note: 'Thanh lọc sâu không gây kích ứng',
        },
      ],
      instructions: ['Thoa lên nền da sạch trong 10-12 phút (không để mặt nạ khô nứt) rồi rửa sạch bằng nước ấm.'],
      tips: ['Luôn đắp mặt nạ cấp ẩm hoặc thoa serum B5 ngay sau bước làm sạch sâu này.'],
    },
    {
      id: `w_step_2_${Date.now()}`,
      order: 2,
      name: 'Mặt nạ sinh học cấp nước & phục hồi chuyên sâu B5',
      category: 'Thứ 3, Thứ 6 & Chủ Nhật · 20 phút',
      completed: false,
      durationMinutes: 20,
      productName: 'JMsolution / Mediheal Watermide Essential Mask / La Roche-Posay B5 Mask',
      description: 'Bơm đầy độ ẩm tức thì cho lớp sừng, làm dịu nhiệt độ da và tăng độ căng bóng.',
      activeIngredients: [
        { name: 'Aquaxyl + Panthenol B5 + Niacinamide', percentage: 'Tinh chất cô đặc', note: 'Cấp nước & phục hồi tức thì' },
      ],
      instructions: ['Đắp mặt nạ 15-20 phút, sau đó vỗ nhẹ lượng tinh chất còn lại và khóa bằng kem dưỡng.'],
      tips: ['Để mặt nạ trong ngăn mát tủ lạnh 10 phút trước khi đắp giúp se khít lỗ chân lông cực tốt.'],
    },
  ];

  return [
    {
      id: 'routine_morning',
      type: 'morning',
      title: 'Chu trình buổi sáng',
      subtitle: `${morningSteps.length} bước · ${morningSteps.reduce((a, b) => a + b.durationMinutes, 0)} phút (Theo chẩn đoán AI)`,
      completedSteps: 0,
      totalSteps: morningSteps.length,
      steps: morningSteps,
    },
    {
      id: 'routine_night',
      type: 'night',
      title: 'Chu trình buổi tối',
      subtitle: `${nightSteps.length} bước · ${nightSteps.reduce((a, b) => a + b.durationMinutes, 0)} phút (Theo chẩn đoán AI)`,
      completedSteps: 0,
      totalSteps: nightSteps.length,
      steps: nightSteps,
    },
    {
      id: 'routine_weekly',
      type: 'weekly',
      title: 'Chăm sóc chuyên sâu tuần',
      subtitle: `${weeklySteps.length} liệu trình đặc trị theo tình trạng da`,
      completedSteps: 0,
      totalSteps: weeklySteps.length,
      steps: weeklySteps,
    },
  ];
};

/**
 * 1. AI FACE SCAN & COSMETIC SKIN ANALYSIS + AUTOMATIC ROUTINE PRESCRIPTION
 * 100% Real Vision Analysis powered by OpenAI Vision API (NO silent mock/biometric fallback).
 */
export const analyzeFaceWithAI = async (
  input: FaceAnalysisInput
): Promise<ScanResult> => {
  const startedAt = Date.now();
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();

  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new FaceAnalysisError(
      'CONFIG_ERROR',
      'Chưa cấu hình khóa API OpenAI (EXPO_PUBLIC_OPENAI_API_KEY). Vui lòng thêm khóa vào file .env và khởi động lại ứng dụng.',
      { retryable: false }
    );
  }

  const { cleanBase64, approxBytes } = sanitizeBase64Image(input.base64Image);
  if (!cleanBase64 || approxBytes < MIN_IMAGE_BYTES) {
    console.error('[PureSkin AI Vision] Rejected invalid/empty base64 image payload:', {
      hasBase64: Boolean(input.base64Image),
      approxBytes,
    });
    throw new FaceAnalysisError(
      'INVALID_IMAGE',
      'Ảnh khuôn mặt không hợp lệ hoặc quá nhẹ/mờ (dưới 10KB). Vui lòng chụp lại ảnh rõ nét dưới ánh sáng đều.',
      { retryable: false }
    );
  }

  const normalizedMimeType =
    input.mimeType && /^image\/(jpeg|jpg|png|webp)$/i.test(input.mimeType)
      ? input.mimeType === 'image/jpg'
        ? 'image/jpeg'
        : input.mimeType
      : 'image/jpeg';

  const userPrompt = `Hãy kiểm tra và phân tích thẩm mỹ bề mặt da trên ảnh khuôn mặt đính kèm theo đúng quy tắc hệ thống.
Thông tin tham khảo từ hồ sơ người dùng (CHỈ dùng để tham khảo mục tiêu chăm sóc mỹ phẩm, KHÔNG dùng để suy đoán điểm thay cho quan sát thực tế trên ảnh):
- Loại da người dùng tự khai báo: ${input.userProfile.skinType || 'Chưa rõ'}
- Mối quan tâm: ${(input.userProfile.concerns || []).join(', ') || 'Chưa rõ'}
- Mục tiêu: ${input.userProfile.goals || 'Cải thiện sức khỏe làn da'}

Hãy quan sát trực tiếp vùng trán, mũi, hai má và cằm trong ảnh rồi trả về JSON đúng schema.`;

  const recordFailure = async (errorMessage: string, statusText?: string) => {
    const latencyMs = Date.now() - startedAt;
    await databaseService.logFailedAiScan({
      aiModel: activeModel,
      aiLatencyMs: latencyMs,
      errorMessage,
      statusText,
    });
    return latencyMs;
  };

  let response: Response;
  let rawErrorBody = '';
  try {
    const fetchResult = await fetchOpenAiWithRetry(apiKey, {
      model: activeModel,
      temperature: 0.2,
      messages: [
        { role: 'system', content: FACE_ANALYSIS_SYSTEM_INSTRUCTION },
        {
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:${normalizedMimeType};base64,${cleanBase64}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'face_skin_analysis',
          strict: true,
          schema: FACE_ANALYSIS_RESPONSE_SCHEMA,
        },
      },
    });
    response = fetchResult.response;
    rawErrorBody = fetchResult.rawErrorBody;
  } catch (netErr: any) {
    const errDetail = `Network error calling ${activeModel}: ${netErr?.message || String(netErr)}`;
    console.error('[PureSkin AI Vision] Network failure:', netErr);
    const latencyMs = await recordFailure(errDetail, 'Lỗi kết nối mạng AI');
    throw new FaceAnalysisError(
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ OpenAI. Vui lòng kiểm tra kết nối mạng và bấm "Thử phân tích lại".',
      { retryable: true, latencyMs }
    );
  }

  if (!response.ok) {
    const errSummary = `HTTP ${response.status} from ${activeModel}: ${rawErrorBody.slice(0, 350)}`;
    console.error('[PureSkin AI Vision] API error response:', {
      status: response.status,
      model: activeModel,
      body: rawErrorBody.slice(0, 800),
    });
    const latencyMs = await recordFailure(errSummary, `Lỗi API (${response.status})`);

    const isQuotaExceeded =
      response.status === 429 && rawErrorBody.toLowerCase().includes('insufficient_quota');

    let userFriendlyMsg = `Máy chủ OpenAI gặp lỗi (HTTP ${response.status}). Vui lòng thử phân tích lại.`;
    if (isQuotaExceeded) {
      userFriendlyMsg =
        'Tài khoản OpenAI API đã hết hạn mức sử dụng (insufficient_quota). Vui lòng nạp thêm credit tại platform.openai.com rồi thử lại.';
    } else if (response.status === 429) {
      userFriendlyMsg =
        'Hệ thống OpenAI đang giới hạn lượt gọi tạm thời (HTTP 429). Vui lòng đợi vài giây rồi bấm "Thử phân tích lại".';
    } else if (response.status === 401 || response.status === 403) {
      userFriendlyMsg =
        'Khóa API OpenAI không hợp lệ hoặc không có quyền truy cập (HTTP 401/403). Vui lòng kiểm tra EXPO_PUBLIC_OPENAI_API_KEY trong file .env.';
    } else if (response.status === 404) {
      userFriendlyMsg = `Mô hình OpenAI "${activeModel}" không khả dụng trên tài khoản của bạn (HTTP 404). Hãy dùng gpt-4o-mini.`;
    } else if (response.status === 400) {
      userFriendlyMsg =
        'Định dạng ảnh gửi lên OpenAI chưa được chấp nhận (HTTP 400). Vui lòng chụp lại ảnh khuôn mặt.';
    }

    throw new FaceAnalysisError('API_ERROR', userFriendlyMsg, {
      httpStatus: response.status,
      retryable: !isQuotaExceeded && response.status !== 401 && response.status !== 403 && response.status !== 404,
      latencyMs,
    });
  }

  let data: any;
  try {
    data = await response.json();
  } catch (jsonErr: any) {
    const errDetail = `Invalid JSON envelope from ${activeModel}: ${jsonErr?.message || String(jsonErr)}`;
    console.error('[PureSkin AI Vision] Envelope JSON parse error:', jsonErr);
    const latencyMs = await recordFailure(errDetail, 'Lỗi dữ liệu phản hồi AI');
    throw new FaceAnalysisError(
      'PARSE_ERROR',
      'Phản hồi từ máy chủ OpenAI bị gián đoạn. Vui lòng bấm "Thử phân tích lại".',
      { retryable: true, latencyMs }
    );
  }

  const { content: rawText, refusal } = extractOpenAiMessage(data);
  if (refusal && !rawText) {
    const errDetail = `OpenAI refusal from ${activeModel}: ${refusal.slice(0, 250)}`;
    console.warn('[PureSkin AI Vision] Model refusal:', refusal);
    const latencyMs = await recordFailure(errDetail, 'AI từ chối phân tích ảnh');
    throw new FaceAnalysisError(
      'API_ERROR',
      'Hệ thống AI tạm thời từ chối xử lý bức ảnh này. Vui lòng chụp lại khuôn mặt rõ nét dưới ánh sáng tự nhiên và thử lại.',
      { retryable: true, latencyMs }
    );
  }

  if (!rawText) {
    const finishReason = data?.choices?.[0]?.finish_reason || 'EMPTY_CONTENT';
    const errDetail = `Empty response text from ${activeModel} (reason: ${finishReason})`;
    console.error('[PureSkin AI Vision] Empty choice content:', { finishReason, data });
    const latencyMs = await recordFailure(errDetail, 'Phản hồi AI trống');
    throw new FaceAnalysisError(
      'PARSE_ERROR',
      'Không nhận được kết quả phân tích từ ảnh này. Hãy đảm bảo khuôn mặt đủ sáng, rõ nét và thử lại.',
      { retryable: true, latencyMs }
    );
  }

  let parsed: any;
  try {
    let cleaned = rawText.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    }
    parsed = JSON.parse(cleaned);
  } catch (parseErr: any) {
    const errDetail = `Invalid JSON payload from ${activeModel}: ${parseErr?.message || String(parseErr)} | raw=${rawText.slice(0, 200)}`;
    console.error('[PureSkin AI Vision] Structured JSON parse error:', parseErr, rawText);
    const latencyMs = await recordFailure(errDetail, 'Lỗi định dạng JSON AI');
    throw new FaceAnalysisError(
      'PARSE_ERROR',
      'Dữ liệu phân tích da trả về chưa đúng định dạng. Vui lòng bấm "Thử phân tích lại".',
      { retryable: true, latencyMs }
    );
  }

  // Strict face validity gate — never invent scores for non-faces / dark / blurry photos
  if (parsed.is_valid_face === false) {
    const reason =
      typeof parsed.face_rejection_reason === 'string' && parsed.face_rejection_reason.trim().length > 0
        ? parsed.face_rejection_reason.trim()
        : 'Không nhận diện được khuôn mặt rõ nét để phân tích chi tiết da. Vui lòng chụp lại nơi đủ sáng, không che mặt và giữ chắc tay.';
    console.warn('[PureSkin AI Vision] Image rejected (is_valid_face=false):', reason);
    throw new FaceAnalysisError('INVALID_FACE', reason, {
      retryable: false,
      latencyMs: Date.now() - startedAt,
    });
  }

  // Validate all 7 visual metrics strictly from OpenAI output (zero hardcoded fallback numbers)
  const rawMetrics = parsed.metrics || {};
  const metricKeys = [
    'hydration',
    'uvDamage',
    'elasticity',
    'pores',
    'wrinkles',
    'redness',
    'pigmentation',
  ] as const;

  const validatedMetrics = {} as ScanResult['metrics'];
  for (const key of metricKeys) {
    const item = rawMetrics[key];
    const score = clampScore(item?.score);
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    if (score === null || !text) {
      const errDetail = `Missing or invalid metric "${key}" in ${activeModel} output`;
      console.error('[PureSkin AI Vision] Incomplete metrics:', rawMetrics);
      const latencyMs = await recordFailure(errDetail, 'Thiếu chỉ số phân tích');
      throw new FaceAnalysisError(
        'PARSE_ERROR',
        'Kết quả 7 chỉ số da chưa đầy đủ. Vui lòng bấm "Thử phân tích lại".',
        { retryable: true, latencyMs }
      );
    }
    validatedMetrics[key] = { score, text };
  }

  // Compute overall score strictly consistent with the 7 component metrics (uvDamage is inverse: lower is healthier)
  const computedOverall = Math.round(
    validatedMetrics.hydration.score * 0.17 +
      validatedMetrics.pores.score * 0.17 +
      validatedMetrics.redness.score * 0.16 +
      validatedMetrics.pigmentation.score * 0.15 +
      validatedMetrics.elasticity.score * 0.13 +
      validatedMetrics.wrinkles.score * 0.12 +
      (100 - validatedMetrics.uvDamage.score) * 0.1
  );
  const overallScore = Math.max(0, Math.min(100, computedOverall));

  const regionObservations: FaceRegionObservations | undefined =
    parsed.region_observations &&
    typeof parsed.region_observations.forehead === 'string' &&
    typeof parsed.region_observations.nose === 'string' &&
    typeof parsed.region_observations.cheeks === 'string' &&
    typeof parsed.region_observations.chin === 'string'
      ? {
          forehead: parsed.region_observations.forehead.trim(),
          nose: parsed.region_observations.nose.trim(),
          cheeks: parsed.region_observations.cheeks.trim(),
          chin: parsed.region_observations.chin.trim(),
        }
      : undefined;

  const detectedSkinType =
    typeof parsed.detected_skin_type === 'string' && parsed.detected_skin_type.trim()
      ? parsed.detected_skin_type.trim()
      : input.userProfile.skinType || 'Da hỗn hợp';

  const detectedConcerns =
    Array.isArray(parsed.detected_concerns) && parsed.detected_concerns.length > 0
      ? parsed.detected_concerns
          .map((c: unknown) => String(c || '').trim())
          .filter(Boolean)
          .slice(0, 5)
      : input.userProfile.concerns;

  const statusText =
    typeof parsed.status_text === 'string' && parsed.status_text.trim()
      ? parsed.status_text.trim()
      : overallScore >= 85
      ? 'Tình trạng rất tốt'
      : overallScore >= 72
      ? 'Tình trạng khá tốt'
      : overallScore >= 58
      ? 'Cần cải thiện'
      : 'Cần chăm sóc chuyên sâu';

  const aiInsight =
    typeof parsed.ai_insight === 'string' && parsed.ai_insight.trim()
      ? parsed.ai_insight.trim()
      : 'Đã hoàn tất phân tích hình ảnh khuôn mặt. Hãy xem chi tiết 7 chỉ số và phác đồ chăm sóc bên dưới.';

  const aiConfidence = clampScore(parsed.confidence_score) ?? 88;
  const aiLatencyMs = Date.now() - startedAt;

  const recommendedRoutines = buildPrescribedRoutinesFromDiagnosis({
    detectedSkinType,
    detectedConcerns,
    metrics: validatedMetrics,
  });

  return {
    id: `scan_${Date.now()}`,
    date: new Date().toLocaleDateString('vi-VN'),
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    overallScore,
    statusText,
    detectedSkinType,
    detectedConcerns,
    imageUri: input.imageUri,
    metrics: validatedMetrics,
    aiInsight,
    regionObservations,
    aiModel: activeModel,
    aiLatencyMs,
    aiConfidence,
    aiStatus: 'Thành công',
    recommendedRoutines,
  };
};

/**
 * 2. AI SKINCARE ASSISTANT CHAT
 */
export const chatWithSkincareAI = async (params: {
  userMessage: string;
  userProfile: UserProfile;
  latestScan: ScanResult;
  hasCompletedRealScan?: boolean;
  routines: RoutinePlan[];
  shelfProducts: ProductItem[];
  chatHistory: ChatMessage[];
}): Promise<AIResponsePayload> => {
  const {
    userMessage,
    userProfile,
    latestScan,
    hasCompletedRealScan = false,
    routines,
    shelfProducts,
    chatHistory,
  } = params;
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();
  const catalog = shelfProducts.length > 0 ? shelfProducts : SHELF_PRODUCTS;
  const lower = userMessage.toLowerCase();

  // Helper to pick relevant real products from catalog for visual cards in chat
  const pickRecommendedProducts = (query: string): ProductItem[] => {
    const q = query.toLowerCase();
    if (q.includes('3 sản phẩm') || q.includes('ba sản phẩm') || q.includes('cơ bản') || q.includes('tối giản')) {
      return [
        catalog.find(p => p.id === 'p1') || catalog[0],
        catalog.find(p => p.id === 'p6') || catalog[5],
        catalog.find(p => p.id === 'p7') || catalog[6],
      ].filter(Boolean) as ProductItem[];
    }
    if (q.includes('chống nắng') || q.includes('spf') || q.includes('uv')) {
      return catalog.filter(
        p =>
          p.category === 'sunscreen' ||
          p.name.toLowerCase().includes('anthelios') ||
          p.name.toLowerCase().includes('spf')
      );
    }
    if (q.includes('rửa mặt') || q.includes('tẩy trang') || q.includes('làm sạch')) {
      return catalog.filter(
        p =>
          p.name.toLowerCase().includes('cleanser') ||
          p.name.toLowerCase().includes('foaming') ||
          p.name.toLowerCase().includes('micellar') ||
          p.name.toLowerCase().includes('bioderma')
      );
    }
    if (q.includes('mụn') || q.includes('lỗ chân lông') || q.includes('bha') || q.includes('dầu')) {
      return catalog.filter(
        p =>
          p.name.toLowerCase().includes('bha') ||
          p.name.toLowerCase().includes('niacinamide') ||
          p.name.toLowerCase().includes('effaclar')
      );
    }
    if (
      q.includes('phục hồi') ||
      q.includes('đỏ') ||
      q.includes('kích ứng') ||
      q.includes('dưỡng ẩm') ||
      q.includes('b5') ||
      q.includes('khô')
    ) {
      return catalog.filter(
        p =>
          p.name.toLowerCase().includes('b5') ||
          p.name.toLowerCase().includes('centella') ||
          p.name.toLowerCase().includes('cerave')
      );
    }
    if (
      q.includes('mua') ||
      q.includes('sản phẩm') ||
      q.includes('tên') ||
      q.includes('gợi ý') ||
      q.includes('giá') ||
      q.includes('loại nào') ||
      q.includes('chu trình')
    ) {
      return catalog.slice(0, 5);
    }
    return [];
  };

  if (isOpenAiConfigured() && apiKey && apiKey.length > 10) {
    try {
      const morningSteps =
        routines
          .find(r => r.type === 'morning')
          ?.steps.map(s => `${s.name} (${s.productName || 'Dược mỹ phẩm'})`)
          .join(' -> ') || '';
      const nightSteps =
        routines
          .find(r => r.type === 'night')
          ?.steps.map(s => `${s.name} (${s.productName || 'Dược mỹ phẩm'})`)
          .join(' -> ') || '';
      const shelfNames = catalog
        .slice(0, 8)
        .map(p => `${p.name} (${p.brand} - ${p.price})`)
        .join(', ');

      const scanSummary = hasCompletedRealScan
        ? `Điểm tổng ${latestScan.overallScore}/100 (${latestScan.statusText}), Độ ẩm ${latestScan.metrics.hydration.score}%, Lỗ chân lông ${latestScan.metrics.pores.score}%, Mẩn đỏ ${latestScan.metrics.redness.score}%, Sắc tố ${latestScan.metrics.pigmentation.score}%.`
        : 'Người dùng chưa thực hiện quét khuôn mặt thật.';

      const systemContext = `Bạn là Trợ lý Bác sĩ Da liễu AI của ứng dụng PureSkin.
Hồ sơ người dùng hiện tại:
- Họ tên: ${userProfile.name}
- Loại da: ${hasCompletedRealScan ? latestScan.detectedSkinType || userProfile.skinType : userProfile.skinType}
- Vấn đề da: ${(hasCompletedRealScan ? latestScan.detectedConcerns || userProfile.concerns : userProfile.concerns).join(', ')}
- Mục tiêu: ${userProfile.goals}
- Kết quả quét da: ${scanSummary}
- Chu trình sáng hiện tại: ${morningSteps}
- Chu trình tối hiện tại: ${nightSteps}
- Danh mục sản phẩm thực tế có sẵn: ${shelfNames}

Hãy trả lời trực tiếp, chính xác đúng trọng tâm câu hỏi của người dùng bằng tiếng Việt chuẩn khoa học da liễu. Nếu người dùng hỏi tên sản phẩm thực tế để mua, hãy nêu rõ tên thương hiệu, tên sản phẩm đầy đủ, hoạt chất chính và mức giá tham khảo.
Trả về CHỈ định dạng JSON hợp lệ như sau:
{
  "text": "Câu trả lời chính trực tiếp giải đáp câu hỏi của người dùng",
  "bulletPoints": ["Chi tiết cụ thể 1", "Chi tiết cụ thể 2", "Chi tiết cụ thể 3"],
  "options": ["Câu hỏi gợi ý tiếp theo 1", "Câu hỏi gợi ý tiếp theo 2"]
}`;

      // Filter chat history to ensure alternating user/assistant turns without duplicate user turns
      const previousHistory = chatHistory.slice(0, -1).slice(-4);
      const formattedHistory: { role: 'user' | 'assistant'; content: string }[] = [];
      let lastRole: string | null = null;
      for (const msg of previousHistory) {
        const role: 'user' | 'assistant' = msg.sender === 'user' ? 'user' : 'assistant';
        if (role !== lastRole) {
          formattedHistory.push({ role, content: msg.text });
          lastRole = role;
        }
      }
      if (formattedHistory.length > 0 && formattedHistory[formattedHistory.length - 1].role === 'user') {
        formattedHistory.pop();
      }

      const { response } = await fetchOpenAiWithRetry(
        apiKey,
        {
          model: activeModel,
          temperature: 0.45,
          messages: [
            { role: 'system', content: systemContext },
            ...formattedHistory,
            { role: 'user', content: userMessage },
          ],
          response_format: { type: 'json_object' },
        },
        1
      );

      if (response.ok) {
        const data = await response.json();
        const { content: rawText } = extractOpenAiMessage(data);
        if (rawText) {
          let parsed: any = null;
          try {
            let cleaned = rawText.trim();
            if (cleaned.startsWith('```')) {
              cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
            }
            parsed = JSON.parse(cleaned);
          } catch {
            parsed = {
              text: rawText.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim(),
            };
          }

          const matchedProducts = pickRecommendedProducts(userMessage);
          return {
            text:
              parsed?.text ||
              'Mình đã phân tích câu hỏi của bạn dựa trên hồ sơ da hiện tại:',
            bulletPoints: Array.isArray(parsed?.bulletPoints) && parsed.bulletPoints.length > 0
              ? parsed.bulletPoints
              : undefined,
            options: Array.isArray(parsed?.options) && parsed.options.length > 0
              ? parsed.options
              : ['Phân tích tình trạng da của tôi', 'Gợi ý thêm sản phẩm phù hợp', 'Chu trình tối giản 3 bước'],
            recommendedProducts: matchedProducts.length > 0 ? matchedProducts : undefined,
          };
        }
      }
    } catch (err) {
      console.warn('OpenAI Chat API fallback triggered:', err);
    }
  }

  // Intelligent Context-Aware Dermatology & Product Recommendation Assistant
  const diagnosedType = hasCompletedRealScan
    ? latestScan.detectedSkinType || userProfile.skinType
    : userProfile.skinType !== 'Chưa quét khuôn mặt'
    ? userProfile.skinType
    : 'Da hỗn hợp / Cần chẩn đoán';
  const diagnosedConcerns =
    hasCompletedRealScan && latestScan.detectedConcerns && latestScan.detectedConcerns.length > 0
      ? latestScan.detectedConcerns
      : userProfile.concerns;

  // 1. User asks for Minimal / Basic 3-step starter kit (Checked FIRST before broad "mua" keywords)
  if (
    lower.includes('3 sản phẩm') ||
    lower.includes('ba sản phẩm') ||
    lower.includes('3 bước') ||
    lower.includes('cơ bản nhất') ||
    lower.includes('tối giản') ||
    lower.includes('tiết kiệm')
  ) {
    const basicThree = [SHELF_PRODUCTS[0], SHELF_PRODUCTS[5], SHELF_PRODUCTS[6]];
    return {
      text: 'Nếu bạn muốn bắt đầu với chu trình tối giản đúng 3 bước nền tảng y khoa (Làm sạch - Phục hồi khóa ẩm - Chống nắng bảo vệ) tiết kiệm và hiệu quả nhất cho da, hãy lựa chọn 3 sản phẩm thực tế này:',
      bulletPoints: [
        'Bước 1 (Làm sạch dịu nhẹ sáng & tối): La Roche-Posay Effaclar Foaming Gel (385.000đ) — Chuẩn pH 5.5, làm sạch bã nhờn mà không phá vỡ màng ẩm sinh lý.',
        'Bước 2 (Phục hồi màng bảo vệ): La Roche-Posay Cicaplast Baume B5+ (365.000đ) — Chứa 5% Panthenol & Madecassoside giúp làm dịu, giảm đỏ và tái tạo biểu bì.',
        'Bước 3 (Bảo vệ quang phổ rộng ban ngày): La Roche-Posay Anthelios UVMune 400 SPF 50+ (475.000đ) — Màng lọc Mexoryl 400 chống tia UVA dài tối ưu, không bí da.',
      ],
      recommendedProducts: basicThree,
      options: ['Khi nào nên thêm Serum BHA hoặc Niacinamide?', 'Tôi cần tên các sản phẩm thực tế để tôi có thể mua', 'Cách thoa kem chống nắng đúng cách?'],
    };
  }

  // 2. User asks specifically about Cleansers / Sữa rửa mặt / Nước tẩy trang
  if (
    lower.includes('sữa rửa mặt') ||
    lower.includes('rửa mặt') ||
    lower.includes('cleanser') ||
    lower.includes('tẩy trang') ||
    lower.includes('làm sạch')
  ) {
    const cleansers = catalog.filter(
      p =>
        p.stepType === 'Sữa rửa mặt' ||
        p.stepType === 'Nước tẩy trang' ||
        p.id === 'p1' ||
        p.id === 'p2' ||
        p.id === 'p8'
    );
    return {
      text: `Dưới đây là các dòng Sữa rửa mặt & Làm sạch dược mỹ phẩm chuẩn pH 5.5 được bác sĩ da liễu khuyên dùng cho nền da "${diagnosedType}":`,
      bulletPoints: [
        '1. La Roche-Posay Effaclar Foaming Gel pH 5.5 (385.000đ / 200ml): Chứa Zinc Pidolate giúp kiểm soát dầu nhờn vùng chữ T, thanh lọc bã nhờn và ngừa mụn ẩn tối ưu.',
        '2. CeraVe Hydrating Cleanser (330.000đ / 236ml): Công thức 3 Ceramides thiết yếu + Hyaluronic Acid làm sạch dịu nhẹ, giữ ẩm mềm mượt và bảo vệ màng hydrolipid.',
        '3. Nước tẩy trang Bioderma Sensibio H2O (395.000đ / 500ml): Làm sạch sâu bụi mịn PM2.5 và kem chống nắng mà không làm cay mắt hay khô rát.',
        'Lời khuyên: Rửa mặt 2 lần/ngày sáng và tối, massage chuyển động tròn 45-60 giây và không dùng nước quá nóng.',
      ],
      recommendedProducts: cleansers.slice(0, 3),
      options: ['Chỉ mua 3 sản phẩm cơ bản nhất thì chọn gì?', 'Gợi ý Kem dưỡng ẩm phục hồi', 'Gợi ý Kem chống nắng kiềm dầu'],
    };
  }

  // 3. User asks for REAL PRODUCTS TO BUY / Product names / Prices / Shopping list
  if (
    lower.includes('mua') ||
    lower.includes('tên các sản phẩm') ||
    lower.includes('tên sản phẩm') ||
    lower.includes('sản phẩm thực tế') ||
    lower.includes('sản phẩm nào') ||
    lower.includes('loại nào tốt') ||
    lower.includes('giá') ||
    lower.includes('hãng nào') ||
    lower.includes('gợi ý sản phẩm')
  ) {
    const fullKit = SHELF_PRODUCTS.slice(0, 6);
    return {
      text: `Đây là danh sách đầy đủ tên các sản phẩm dược mỹ phẩm thực tế (kèm hình ảnh, hoạt chất & mức giá tham khảo) được bác sĩ da liễu khuyên dùng cho bạn (${diagnosedConcerns.join(', ')}):`,
      bulletPoints: [
        '1. Tẩy trang: Bioderma Sensibio H2O nắp hồng (395.000đ) — Làm sạch sâu kem chống nắng & bụi mịn PM2.5.',
        '2. Sữa rửa mặt: La Roche-Posay Effaclar Gel pH 5.5 (385.000đ) hoặc CeraVe Hydrating Cleanser (330.000đ).',
        '3. Tẩy tế bào chết / Mụn ẩn: Paula’s Choice Skin Perfecting 2% BHA Liquid (399.000đ) — Thông thoáng lỗ chân lông.',
        '4. Serum sáng: The Ordinary Niacinamide 10% + Zinc 1% (245.000đ) hoặc Skin1004 Centella Ampoule (345.000đ).',
        '5. Kem dưỡng phục hồi: La Roche-Posay Cicaplast Baume B5+ (365.000đ) — Khóa ẩm & phục hồi màng bảo vệ da.',
        '6. Kem chống nắng: La Roche-Posay Anthelios UVMune 400 Oil Control SPF 50+ (475.000đ).',
      ],
      recommendedProducts: fullKit,
      options: [
        'Lịch thoa các sản phẩm này sáng và tối?',
        'Chỉ mua 3 sản phẩm cơ bản nhất thì chọn gì?',
        'Cách kết hợp BHA và Niacinamide?',
      ],
    };
  }

  // 3. Sunscreen / SPF queries
  if (lower.includes('chống nắng') || lower.includes('spf') || lower.includes('uv')) {
    const sunProducts = SHELF_PRODUCTS.filter(p => p.id === 'p7' || p.id === 'p5' || p.id === 'p8');
    return {
      text: `Với vấn đề ${diagnosedConcerns.join(' & ').toLowerCase()}, bạn nên chọn các dòng kem chống nắng phổ rộng SPF 50+ PA++++ không gây bít tắc (Non-comedogenic) dưới đây:`,
      bulletPoints: [
        'La Roche-Posay Anthelios UVMune 400 Oil Control Fluid (475.000đ): Kiềm dầu 12h vùng chữ T, màng lọc Mexoryl 400 chống tia UVA dài tốt nhất hiện nay.',
        'Skin1004 Madagascar Centella Hyalu-Cica Water-Fit Sun Serum SPF 50+ (340.000đ): Dạng tinh chất mỏng nhẹ như nước, chứa Rau má & HA không để lại vệt trắng.',
        'Anessa Perfect UV Sunscreen Mild Milk SPF 50+ (495.000đ): Dành cho da nhạy cảm, không cồn khô, không hương liệu.',
        'Lưu ý: Thoa đủ lượng 2 đốt ngón tay trước khi ra ngoài 15 phút và tẩy trang kỹ bằng Bioderma Sensibio H2O vào buổi tối.',
      ],
      recommendedProducts: sunProducts,
      options: ['Tôi cần tên các sản phẩm thực tế để tôi có thể mua', 'Cách thoa lại kem chống nắng buổi trưa?'],
    };
  }

  // 4. Acne / Pores / BHA / Oily skin queries
  if (
    lower.includes('mụn') ||
    lower.includes('bha') ||
    lower.includes('lỗ chân lông') ||
    lower.includes('dầu') ||
    lower.includes('sợi bã nhờn')
  ) {
    const poreProducts = SHELF_PRODUCTS.filter(p => p.id === 'p4' || p.id === 'p3' || p.id === 'p1');
    return {
      text: `Để làm sạch sâu cổ nang lông, đẩy mụn ẩn và thu nhỏ lỗ chân lông hiệu quả, bạn hãy kết hợp bộ 3 hoạt chất Salicylic Acid (BHA 2%) + Niacinamide 10% + Kẽm (Zinc PCA):`,
      bulletPoints: [
        'Buổi sáng: Rửa mặt với La Roche-Posay Effaclar Gel → Thoa Serum The Ordinary Niacinamide 10% + Zinc 1% (245.000đ) để kiềm dầu và se lỗ chân lông.',
        "Buổi tối (Cách ngày Thứ 2 - 4 - 6): Thoa dung dịch Paula's Choice 2% BHA Liquid Exfoliant (399.000đ) sau bước rửa mặt, đợi 15 phút rồi khóa ẩm bằng Kem dưỡng B5.",
        'Tuyệt đối không tự cạy nặn mụn ẩn khi cồi chưa khô và luôn dùng kem chống nắng Oil-Control vào ban ngày.',
      ],
      recommendedProducts: poreProducts,
      options: ['Lịch kết hợp BHA và Retinol trong tuần?', 'Kem dưỡng ẩm nào không gây bí da?'],
    };
  }

  // 5. Retinol / Anti-aging / Active Layering Schedule
  if (
    lower.includes('retinol') ||
    lower.includes('lão hóa') ||
    lower.includes('nhăn') ||
    lower.includes('kết hợp') ||
    lower.includes('lịch')
  ) {
    const recoveryProducts = SHELF_PRODUCTS.filter(p => p.id === 'p6' || p.id === 'p4' || p.id === 'p3');
    return {
      text: `Đây là lịch phân bổ hoạt chất Sáng / Tối trong tuần chuẩn bác sĩ da liễu để không bị kích ứng hay bong tróc:`,
      bulletPoints: [
        'Buổi sáng (Tất cả các ngày): Sữa rửa mặt dịu nhẹ → Toner → Serum Niacinamide 10% (hoặc Vitamin C) → Kem dưỡng → Kem chống nắng SPF 50+.',
        "Tối Thứ 2 - Thứ 5 (Đẩy mụn & Sạch lỗ chân lông): Tẩy trang → Sữa rửa mặt → Paula's Choice BHA 2% → Kem dưỡng Cicaplast B5+.",
        'Tối Thứ 3 - Thứ 6 - Chủ Nhật (Tái tạo & Chống lão hóa): Tẩy trang → Sữa rửa mặt → Thoa 1 lớp mỏng Serum B5/HA → Retinol 0.3%-0.5% → Khóa ẩm bằng La Roche-Posay Cicaplast B5+.',
        'Tối Thứ 4 - Thứ 7 (Nghỉ ngơi & Phục hồi màng da): Ngưng toàn bộ Acid/Retinol, chỉ đắp mặt nạ hoặc thoa Tinh chất Rau má Skin1004 + Kem dưỡng B5+.',
      ],
      recommendedProducts: recoveryProducts,
      options: ['Tôi cần tên các sản phẩm thực tế để tôi có thể mua', 'Phân tích tình trạng da của tôi'],
    };
  }

  // 6. Redness / Sensitive / Barrier repair / Moisturizer queries
  if (
    lower.includes('đỏ') ||
    lower.includes('kích ứng') ||
    lower.includes('nhạy cảm') ||
    lower.includes('phục hồi') ||
    lower.includes('kem dưỡng') ||
    lower.includes('dưỡng ẩm') ||
    lower.includes('khô') ||
    lower.includes('b5')
  ) {
    const calmProducts = SHELF_PRODUCTS.filter(p => p.id === 'p5' || p.id === 'p6' || p.id === 'p2');
    return {
      text: 'Để phục hồi hàng rào lipid bị tổn thương, giảm đỏ rát và cấp ẩm sâu, bạn hãy ưu tiên nhóm hoạt chất Panthenol (Vitamin B5), Madecassoside (Rau má) và 3 loại Ceramides:',
      bulletPoints: [
        '1. Tinh chất làm dịu tức thì: Skin1004 Madagascar Centella Ampoule (345.000đ) — 100% chiết xuất rau má làm dịu mao mạch.',
        '2. Kem dưỡng phục hồi chuyên sâu: La Roche-Posay Cicaplast Baume B5+ (365.000đ) — Chứa 5% Panthenol B5 + Tribioma tái tạo biểu bì.',
        '3. Sữa rửa mặt bảo vệ màng ẩm: CeraVe Hydrating Cleanser (330.000đ) — Giữ nguyên lớp màng ẩm tự nhiên sau khi rửa.',
      ],
      recommendedProducts: calmProducts,
      options: ['Tôi cần tên các sản phẩm thực tế để tôi có thể mua', 'Khi da đang kích ứng cần ngưng chất gì?'],
    };
  }

  // 7. Scan Score / Skin Analysis queries
  if (
    lower.includes('điểm') ||
    lower.includes('phân tích') ||
    lower.includes('tình trạng da') ||
    lower.includes('chỉ số') ||
    lower.includes('quét')
  ) {
    if (!hasCompletedRealScan) {
      return {
        text: `Hiện tại ${userProfile.name} chưa thực hiện lượt quét khuôn mặt thật nào bằng Camera. Để nhận chẩn đoán chính xác 7 chỉ số sinh trắc học từ khuôn mặt của bạn:`,
        bulletPoints: [
          'Bước 1: Quay lại màn hình chính tab "Phân tích" và nhấn nút "Quét khuôn mặt & Chẩn đoán ngay".',
          'Bước 2: Chụp ảnh khuôn mặt dưới ánh sáng tự nhiên hoặc tải ảnh chân dung rõ nét từ thư viện.',
          'Bước 3: AI sẽ đo trực tiếp Độ ẩm, Lỗ chân lông vùng chữ T, Độ dịu da, Sắc tố, Độ đàn hồi và tự động kê đơn sản phẩm thực tế cho bạn!',
        ],
        recommendedProducts: SHELF_PRODUCTS.slice(0, 3),
        options: [
          'Tôi cần tên các sản phẩm thực tế để tôi có thể mua',
          'Lịch kết hợp BHA và Retinol trong tuần?',
          'Gợi ý kem chống nắng phù hợp',
        ],
      };
    }

    return {
      text: `Dựa trên kết quả quét khuôn mặt thật của ${userProfile.name}, làn da được chẩn đoán là "${diagnosedType}" đạt ${latestScan.overallScore}/100 điểm (${latestScan.statusText}):`,
      bulletPoints: [
        `Độ ẩm tầng sâu: ${latestScan.metrics.hydration.score}% (${latestScan.metrics.hydration.text}) · Độ đàn hồi: ${latestScan.metrics.elasticity.score}%`,
        `Lỗ chân lông vùng chữ T: ${latestScan.metrics.pores.score}% (${latestScan.metrics.pores.text}) · Độ dịu da: ${latestScan.metrics.redness.score}%`,
        `Sắc tố & đều màu: ${latestScan.metrics.pigmentation.score}% · Bảo vệ UV: ${latestScan.metrics.uvDamage.text}`,
        `Vấn đề ưu tiên điều trị: ${diagnosedConcerns.join(', ')}`,
      ],
      recommendedProducts: SHELF_PRODUCTS.slice(0, 4),
      options: [
        'Tôi cần tên các sản phẩm thực tế để tôi có thể mua',
        'Lịch kết hợp BHA và Retinol?',
        'Gợi ý kem chống nắng phù hợp',
      ],
    };
  }

  // Default personalized response with REAL product names & product cards
  const morningWithProducts =
    routines
      .find(r => r.type === 'morning')
      ?.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.productName || 'Dược mỹ phẩm dịu nhẹ'}`)
      .join('\n') || '';
  const nightWithProducts =
    routines
      .find(r => r.type === 'night')
      ?.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.productName || 'Dược mỹ phẩm phục hồi'}`)
      .join('\n') || '';

  return {
    text: `Mình đã tổng hợp phác đồ chăm sóc da cá nhân hóa kèm các sản phẩm thực tế phù hợp với mục tiêu "${userProfile.goals}" và vấn đề ${diagnosedConcerns.join(', ').toLowerCase()} của ${userProfile.name}:`,
    bulletPoints: [
      `Buổi sáng:\n${morningWithProducts}`,
      `Buổi tối:\n${nightWithProducts}`,
      'Bạn có thể nhấn vào từng sản phẩm bên dưới để thêm trực tiếp vào "Kệ của tôi" hoặc hỏi mình chi tiết về bất kỳ sản phẩm nào nhé!',
    ],
    recommendedProducts: SHELF_PRODUCTS.slice(0, 5),
    options: [
      'Tôi cần tên các sản phẩm thực tế để tôi có thể mua',
      'Chỉ mua 3 sản phẩm cơ bản nhất thì chọn gì?',
      'Lịch kết hợp BHA và Retinol trong tuần?',
    ],
  };
};

/**
 * 3. AI PRODUCT INGREDIENT SCANNER (INCI PARSER & SAFETY / COMPATIBILITY ANALYZER)
 * Matches Figma Ingredient Scanner / Product Shelf Compatibility flow (37:2597 / 37:2808 / 37:3699)
 */
const KNOWN_INCI_DICTIONARY: Record<
  string,
  {
    vietnameseFunction: string;
    ewgScore: number;
    rating: 'safe' | 'caution' | 'warning';
    note: string;
    isBeneficial?: boolean;
    isIrritant?: boolean;
  }
> = {
  aqua: {
    vietnameseFunction: 'Dung môi nước tinh khiết',
    ewgScore: 1,
    rating: 'safe',
    note: 'Nền dẫn truyền hoạt chất an toàn tuyệt đối.',
  },
  water: {
    vietnameseFunction: 'Dung môi nước tinh khiết',
    ewgScore: 1,
    rating: 'safe',
    note: 'Nền dẫn truyền hoạt chất an toàn tuyệt đối.',
  },
  glycerin: {
    vietnameseFunction: 'Chất hút ẩm tự nhiên (Humectant)',
    ewgScore: 1,
    rating: 'safe',
    note: 'Giữ nước cho lớp sừng, phục hồi độ mềm mịn.',
    isBeneficial: true,
  },
  niacinamide: {
    vietnameseFunction: 'Vitamin B3 kiểm soát dầu & sáng da',
    ewgScore: 1,
    rating: 'safe',
    note: 'Thu nhỏ lỗ chân lông, củng cố Ceramide nội sinh và mờ thâm.',
    isBeneficial: true,
  },
  'zinc pca': {
    vietnameseFunction: 'Muối Kẽm kiềm dầu & kháng khuẩn mụn',
    ewgScore: 1,
    rating: 'safe',
    note: 'Giảm tiết bã nhờn vùng chữ T và ức chế vi khuẩn C.acnes.',
    isBeneficial: true,
  },
  panthenol: {
    vietnameseFunction: 'Provitamin B5 phục hồi màng bảo vệ da',
    ewgScore: 1,
    rating: 'safe',
    note: 'Làm dịu mẩn đỏ, kích thích lành thương biểu bì.',
    isBeneficial: true,
  },
  madecassoside: {
    vietnameseFunction: 'Hoạt chất tinh khiết từ Rau má',
    ewgScore: 1,
    rating: 'safe',
    note: 'Kháng viêm mạnh mẽ, chống đỏ rát và phục hồi da nhạy cảm.',
    isBeneficial: true,
  },
  'centella asiatica extract': {
    vietnameseFunction: 'Chiết xuất Rau má làm dịu & kháng viêm',
    ewgScore: 1,
    rating: 'safe',
    note: 'Tăng tổng hợp collagen và làm dịu da kích ứng.',
    isBeneficial: true,
  },
  'salicylic acid': {
    vietnameseFunction: 'BHA tẩy tế bào chết sâu trong lỗ chân lông',
    ewgScore: 3,
    rating: 'caution',
    note: 'Tan trong dầu, đẩy mụn ẩn hiệu quả; tránh dùng chung buổi với Retinol.',
    isBeneficial: true,
  },
  'ceramide np': {
    vietnameseFunction: 'Lipid sinh học tái tạo hàng rào da',
    ewgScore: 1,
    rating: 'safe',
    note: 'Khóa ẩm và ngăn mất nước qua biểu bì (TEWL).',
    isBeneficial: true,
  },
  'sodium hyaluronate': {
    vietnameseFunction: 'Muối Hyaluronic Acid cấp nước đa tầng',
    ewgScore: 1,
    rating: 'safe',
    note: 'Ngậm nước gấp 1000 lần trọng lượng phân tử.',
    isBeneficial: true,
  },
  'hyaluronic acid': {
    vietnameseFunction: 'Hoạt chất cấp nước sinh học',
    ewgScore: 1,
    rating: 'safe',
    note: 'Cấp ẩm sâu và làm đầy rãnh nhăn li ti.',
    isBeneficial: true,
  },
  retinol: {
    vietnameseFunction: 'Dẫn xuất Vitamin A chống lão hóa & tái tạo da',
    ewgScore: 4,
    rating: 'caution',
    note: 'Chỉ dùng buổi tối, bắt buộc chống nắng kỹ vào ban ngày.',
    isBeneficial: true,
  },
  'ascorbic acid': {
    vietnameseFunction: 'Vitamin C tinh khiết chống oxy hóa & mờ thâm',
    ewgScore: 1,
    rating: 'safe',
    note: 'Làm sáng đều màu da và tăng hiệu quả kem chống nắng.',
    isBeneficial: true,
  },
  'alcohol denat': {
    vietnameseFunction: 'Cồn khô giúp ráo mặt nhanh',
    ewgScore: 5,
    rating: 'caution',
    note: 'Giúp kem chống nắng thấm nhanh nhưng có thể gây khô với da nhạy cảm.',
    isIrritant: true,
  },
  parfum: {
    vietnameseFunction: 'Hương liệu tổng hợp',
    ewgScore: 7,
    rating: 'warning',
    note: 'Có nguy cơ gây kích ứng với nền da đang nhạy cảm hoặc tổn thương.',
    isIrritant: true,
  },
  fragrance: {
    vietnameseFunction: 'Hương liệu tạo mùi',
    ewgScore: 7,
    rating: 'warning',
    note: 'Cần thận trọng nếu bạn có tiền sử dị ứng mỹ phẩm.',
    isIrritant: true,
  },
  'sodium laureth sulfate': {
    vietnameseFunction: 'Chất hoạt động bề mặt tạo bọt làm sạch',
    ewgScore: 3,
    rating: 'caution',
    note: 'Làm sạch bã nhờn tốt, nên đi kèm Coco-Betaine để dịu nhẹ hơn.',
  },
  phenoxyethanol: {
    vietnameseFunction: 'Chất bảo quản chuẩn dược mỹ phẩm (<1%)',
    ewgScore: 2,
    rating: 'safe',
    note: 'Ngăn ngừa vi khuẩn & nấm mốc an toàn trong mỹ phẩm.',
  },
  tocopherol: {
    vietnameseFunction: 'Vitamin E chống oxy hóa & dưỡng ẩm',
    ewgScore: 1,
    rating: 'safe',
    note: 'Bảo vệ màng tế bào khỏi gốc tự do.',
    isBeneficial: true,
  },
};

export const analyzeProductIngredientsWithAI = async (params: {
  productName?: string;
  brand?: string;
  rawInciText?: string;
  base64Image?: string;
  mimeType?: string;
  imageUri?: any;
  userProfile: UserProfile;
}): Promise<ProductIngredientScanResult> => {
  const {
    productName = 'Sản phẩm quét nhãn INCI',
    brand = 'Dược mỹ phẩm',
    rawInciText = '',
    base64Image,
    mimeType,
    imageUri,
    userProfile,
  } = params;

  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();

  if (isOpenAiConfigured() && apiKey && apiKey.length > 10 && (base64Image || rawInciText.trim())) {
    try {
      const prompt = `Bạn là chuyên gia phân tích bảng thành phần mỹ phẩm (INCI) của PureSkin AI.
Loại da người dùng: ${userProfile.skinType}, Vấn đề da: ${userProfile.concerns.join(', ')}.
${rawInciText ? `Bảng thành phần cần phân tích: ${rawInciText}` : 'Hãy đọc bảng thành phần INCI trên hình ảnh bao bì sản phẩm đính kèm.'}

Hãy trả về CHỈ định dạng JSON hợp lệ:
{
  "productName": "${productName}",
  "brand": "${brand}",
  "compatibilityScore": 94,
  "overallSafety": "safe",
  "summary": "Nhận xét tổng quan 2 câu về độ an toàn và mức độ phù hợp với làn da của người dùng.",
  "beneficialActives": ["Niacinamide", "Panthenol B5"],
  "cautionIngredients": [],
  "rawInci": "Chuỗi INCI trích xuất được",
  "parsedIngredients": [
    {
      "name": "Niacinamide",
      "vietnameseFunction": "Vitamin B3 kiềm dầu & phục hồi màng da",
      "ewgScore": 1,
      "rating": "safe",
      "note": "Rất phù hợp với làn da của bạn"
    }
  ]
}`;

      const contentParts: any[] = [{ type: 'text', text: prompt }];
      if (base64Image) {
        const { cleanBase64 } = sanitizeBase64Image(base64Image);
        if (cleanBase64) {
          const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType || 'image/jpeg';
          contentParts.push({
            type: 'image_url',
            image_url: {
              url: `data:${normalizedMime};base64,${cleanBase64}`,
              detail: 'high',
            },
          });
        }
      }

      const { response } = await fetchOpenAiWithRetry(
        apiKey,
        {
          model: activeModel,
          temperature: 0.3,
          messages: [{ role: 'user', content: contentParts }],
          response_format: { type: 'json_object' },
        },
        1
      );

      if (response.ok) {
        const data = await response.json();
        const { content: rawText } = extractOpenAiMessage(data);
        if (rawText) {
          const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());
          if (Array.isArray(parsed.parsedIngredients) && parsed.parsedIngredients.length > 0) {
            return {
              productName: parsed.productName || productName,
              brand: parsed.brand || brand,
              compatibilityScore: Number(parsed.compatibilityScore) || 92,
              overallSafety: parsed.overallSafety || 'safe',
              summary: parsed.summary || 'Bảng thành phần đạt chuẩn an toàn da liễu.',
              beneficialActives: Array.isArray(parsed.beneficialActives) ? parsed.beneficialActives : [],
              cautionIngredients: Array.isArray(parsed.cautionIngredients) ? parsed.cautionIngredients : [],
              parsedIngredients: parsed.parsedIngredients,
              rawInci: parsed.rawInci || rawInciText,
              imageUri,
            };
          }
        }
      }
    } catch (e) {
      console.warn('OpenAI INCI Scanner fallback to local INCI analyzer:', e);
    }
  }

  // Deterministic Clinical INCI Parser & EWG Evaluator
  const effectiveInci =
    rawInciText.trim() ||
    'Aqua / Water, Niacinamide, Glycerin, Panthenol, Centella Asiatica Extract, Sodium Hyaluronate, Ceramide NP, Zinc PCA, Madecassoside, Tocopherol, Phenoxyethanol';

  const tokens = effectiveInci
    .split(/[,;\n]+/)
    .map(t => t.trim())
    .filter(Boolean);

  const parsedIngredients: ParsedInciItem[] = [];
  const beneficialActives: string[] = [];
  const cautionIngredients: string[] = [];

  for (const token of tokens) {
    const cleanKey = token
      .toLowerCase()
      .replace(/\(.*?\)/g, '')
      .replace(/\./g, '')
      .trim();

    let matched = KNOWN_INCI_DICTIONARY[cleanKey];
    if (!matched) {
      const foundEntry = Object.entries(KNOWN_INCI_DICTIONARY).find(([k]) =>
        cleanKey.includes(k) || k.includes(cleanKey)
      );
      if (foundEntry) {
        matched = foundEntry[1];
      }
    }

    if (matched) {
      parsedIngredients.push({
        name: token,
        vietnameseFunction: matched.vietnameseFunction,
        ewgScore: matched.ewgScore,
        rating: matched.rating,
        note: matched.note,
      });
      if (matched.isBeneficial) beneficialActives.push(token);
      if (matched.isIrritant || matched.rating !== 'safe') cautionIngredients.push(token);
    } else {
      const isAcid = cleanKey.includes('acid') && !cleanKey.includes('hyaluronic');
      const isFragranceOrAlcohol =
        cleanKey.includes('parfum') ||
        cleanKey.includes('fragrance') ||
        cleanKey.includes('alcohol denat');

      const rating: 'safe' | 'caution' | 'warning' = isFragranceOrAlcohol
        ? 'warning'
        : isAcid
        ? 'caution'
        : 'safe';
      const ewgScore = isFragranceOrAlcohol ? 7 : isAcid ? 3 : 1;

      parsedIngredients.push({
        name: token,
        vietnameseFunction: isAcid
          ? 'Hoạt chất Acid thanh tẩy / cân bằng pH'
          : 'Chất nền & ổn định công thức mỹ phẩm',
        ewgScore,
        rating,
        note: isFragranceOrAlcohol
          ? 'Cần lưu ý nếu nền da đang nhạy cảm hoặc kích ứng.'
          : 'An toàn trong nồng độ cho phép chuẩn quốc tế.',
      });

      if (isFragranceOrAlcohol || isAcid) {
        cautionIngredients.push(token);
      }
    }
  }

  const warningCount = parsedIngredients.filter(i => i.rating === 'warning').length;
  const cautionCount = parsedIngredients.filter(i => i.rating === 'caution').length;
  const compatibilityScore = Math.max(
    65,
    Math.min(98, 96 - warningCount * 12 - cautionCount * 4 + Math.min(4, beneficialActives.length))
  );

  const overallSafety: 'safe' | 'caution' | 'warning' =
    warningCount > 0 ? 'warning' : cautionCount > 1 ? 'caution' : 'safe';

  const summary =
    warningCount === 0
      ? `Bảng thành phần gồm ${parsedIngredients.length} chất đạt độ tương thích ${compatibilityScore}% với nền "${userProfile.skinType}". Nổi bật với các hoạt chất vàng (${beneficialActives.slice(0, 4).join(', ') || 'Cấp ẩm & Phục hồi'}) hoàn toàn không chứa hương liệu gây hại.`
      : `Phát hiện ${cautionIngredients.join(', ')} trong bảng thành phần (Độ tương thích: ${compatibilityScore}%). Bạn nên test thử ở vùng quai hàm trước khi thoa toàn mặt.`;

  return {
    productName,
    brand,
    compatibilityScore,
    overallSafety,
    summary,
    beneficialActives,
    cautionIngredients,
    parsedIngredients,
    rawInci: effectiveInci,
    imageUri,
  };
};

/**
 * 4. AI ROUTINE IMPORT CONFLICT ANALYZER (Figma 45:558 & 389:433)
 * Powered 100% by OpenAI Chat Completions with strict JSON schema (no hardcoded fake results).
 */
const ROUTINE_IMPORT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    scoreOutOf10: {
      type: 'number',
      description: 'Compatibility & completeness score from 0.0 to 10.0.',
    },
    issueCount: {
      type: 'integer',
      description: 'Exact number of conflicts, overuse warnings, or missing essentials detected.',
    },
    summary: {
      type: 'string',
      description: 'Concise 2-3 sentence Vietnamese overview of conflicts, strengths, and missing steps.',
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          productName: { type: 'string' },
          recommendedSlot: { type: 'string', enum: ['morning', 'night', 'both'] },
          status: { type: 'string', enum: ['safe', 'caution', 'conflict'] },
          feedback: { type: 'string' },
        },
        required: ['productName', 'recommendedSlot', 'status', 'feedback'],
      },
    },
    missingEssentials: {
      type: 'array',
      items: { type: 'string' },
      description: 'Missing essential skincare categories (e.g. Kem chống nắng SPF 50+, Sữa rửa mặt dịu nhẹ).',
    },
  },
  required: ['scoreOutOf10', 'issueCount', 'summary', 'items', 'missingEssentials'],
};

export const analyzeImportedRoutineWithAI = async (params: {
  products: { name: string; brand?: string; category?: string; activeIngredients?: string[] }[];
  userProfile: UserProfile;
}): Promise<RoutineImportAnalysisResult> => {
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();
  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new Error('Chưa cấu hình EXPO_PUBLIC_OPENAI_API_KEY để phân tích chu trình bằng AI.');
  }
  if (!params.products || params.products.length === 0) {
    throw new Error('Vui lòng chọn ít nhất 1 sản phẩm trước khi phân tích.');
  }

  const productListText = params.products
    .map(
      (p, i) =>
        `${i + 1}. ${p.name} (${p.brand || 'Không rõ hãng'} | Loại: ${p.category || 'skincare'} | Hoạt chất: ${(p.activeIngredients || []).join(', ') || 'Chưa khai báo'})`
    )
    .join('\n');

  const prompt = `Bạn là chuyên gia da liễu AI của PureSkin. Hãy phân tích chu trình dưỡng da mà người dùng đang sử dụng để tìm xung đột hoạt chất (ví dụ Retinol + AHA/BHA cùng buổi, Vitamin C pH thấp + Benzoyl Peroxide/Retinol, tẩy da chết quá dày), kiểm tra các bước thiết yếu còn thiếu (làm sạch, dưỡng ẩm, chống nắng) và đề xuất khung giờ sử dụng tối ưu (morning / night / both) cho từng sản phẩm.

Hồ sơ da người dùng:
- Loại da: ${params.userProfile.skinType}
- Vấn đề da: ${(params.userProfile.concerns || []).join(', ')}
- Mục tiêu: ${params.userProfile.goals}

Danh sách sản phẩm đang dùng:
${productListText}

Hãy trả về JSON tiếng Việt có dấu chuẩn theo đúng schema.`;

  const { response: res, rawErrorBody } = await fetchOpenAiWithRetry(apiKey, {
    model: activeModel,
    temperature: 0.2,
    messages: [{ role: 'user', content: prompt }],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'routine_import_analysis',
        strict: true,
        schema: ROUTINE_IMPORT_SCHEMA,
      },
    },
  });

  if (!res.ok) {
    console.error('[PureSkin AI Routine Import] HTTP error:', res.status, rawErrorBody.slice(0, 400));
    if (res.status === 429 && rawErrorBody.toLowerCase().includes('insufficient_quota')) {
      throw new Error('Tài khoản OpenAI API đã hết credit. Vui lòng nạp thêm hạn mức tại platform.openai.com.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Khóa EXPO_PUBLIC_OPENAI_API_KEY không hợp lệ. Vui lòng kiểm tra lại file .env.');
    }
    throw new Error(`Không thể phân tích chu trình (HTTP ${res.status}). Vui lòng thử lại.`);
  }

  const data = await res.json();
  const { content: rawText } = extractOpenAiMessage(data);
  if (!rawText) {
    throw new Error('Phản hồi từ AI trống. Vui lòng thử phân tích lại.');
  }

  const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  return {
    scoreOutOf10: Math.max(0, Math.min(10, Number(parsed.scoreOutOf10) || 0)),
    issueCount: Math.max(0, Math.round(Number(parsed.issueCount) || 0)),
    summary: String(parsed.summary || '').trim(),
    items: items.map((it: any) => ({
      productName: String(it.productName || ''),
      recommendedSlot:
        it.recommendedSlot === 'morning' || it.recommendedSlot === 'night'
          ? it.recommendedSlot
          : 'both',
      status:
        it.status === 'conflict' || it.status === 'caution' ? it.status : 'safe',
      feedback: String(it.feedback || ''),
    })),
    missingEssentials: Array.isArray(parsed.missingEssentials)
      ? parsed.missingEssentials.map((m: unknown) => String(m)).filter(Boolean)
      : [],
  };
};

/**
 * 5. AI ANALYZE ENTIRE PRODUCT SHELF (Figma 37:3699)
 * Powered 100% by OpenAI Chat Completions with strict JSON schema.
 */
const SHELF_ANALYSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    compatibilityScore: { type: 'integer' },
    conflictCount: { type: 'integer' },
    summary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          productName: { type: 'string' },
          brand: { type: 'string' },
          status: { type: 'string', enum: ['safe', 'caution', 'conflict'] },
          verdict: { type: 'string' },
        },
        required: ['productName', 'brand', 'status', 'verdict'],
      },
    },
    duplicates: { type: 'array', items: { type: 'string' } },
    safeOrderMorning: { type: 'array', items: { type: 'string' } },
    safeOrderNight: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'compatibilityScore',
    'conflictCount',
    'summary',
    'items',
    'duplicates',
    'safeOrderMorning',
    'safeOrderNight',
  ],
};

export const analyzeShelfWithAI = async (params: {
  products: ProductItem[];
  userProfile: UserProfile;
}): Promise<ShelfAiAnalysisResult> => {
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();
  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new Error('Chưa cấu hình EXPO_PUBLIC_OPENAI_API_KEY để phân tích kệ mỹ phẩm bằng AI.');
  }
  if (!params.products || params.products.length === 0) {
    throw new Error('Kệ mỹ phẩm đang trống. Hãy thêm ít nhất 1 sản phẩm trước khi phân tích.');
  }

  const shelfList = params.products
    .map(
      (p, i) =>
        `${i + 1}. ${p.name} | Hãng: ${p.brand} | Loại: ${p.category} | Bước: ${p.stepType || 'Không rõ'} | Hoạt chất: ${(p.activeIngredients || []).join(', ') || p.inciList || 'Chưa rõ'} | Ghi chú: ${p.note || 'Không'}`
    )
    .join('\n');

  const prompt = `Bạn là bác sĩ da liễu AI của PureSkin. Hãy rà soát toàn bộ kệ mỹ phẩm hiện có của người dùng để:
1. Phát hiện xung đột hoạt chất nguy hiểm hoặc quá tải tẩy da chết.
2. Phát hiện sản phẩm trùng lặp công dụng gây lãng phí hoặc bí da.
3. Đề xuất thứ tự thoa an toàn cho Buổi sáng (safeOrderMorning) và Buổi tối (safeOrderNight).
4. Đánh giá từng sản phẩm (status: safe / caution / conflict + nhận định ngắn gọn bằng tiếng Việt có dấu chuẩn).

Hồ sơ da: ${params.userProfile.skinType} · Vấn đề: ${(params.userProfile.concerns || []).join(', ')}.

Kệ mỹ phẩm hiện có:
${shelfList}`;

  const { response: res, rawErrorBody } = await fetchOpenAiWithRetry(apiKey, {
    model: activeModel,
    temperature: 0.2,
    messages: [{ role: 'user', content: prompt }],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'shelf_analysis',
        strict: true,
        schema: SHELF_ANALYSIS_SCHEMA,
      },
    },
  });

  if (!res.ok) {
    console.error('[PureSkin AI Shelf] HTTP error:', res.status, rawErrorBody.slice(0, 400));
    if (res.status === 429 && rawErrorBody.toLowerCase().includes('insufficient_quota')) {
      throw new Error('Tài khoản OpenAI API đã hết credit. Vui lòng nạp thêm hạn mức tại platform.openai.com.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Khóa EXPO_PUBLIC_OPENAI_API_KEY không hợp lệ. Vui lòng kiểm tra lại file .env.');
    }
    throw new Error(`Không thể phân tích kệ mỹ phẩm (HTTP ${res.status}). Vui lòng thử lại.`);
  }

  const data = await res.json();
  const { content: rawText } = extractOpenAiMessage(data);
  if (!rawText) {
    throw new Error('AI không trả về dữ liệu phân tích kệ. Vui lòng thử lại.');
  }

  const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());
  return {
    compatibilityScore: Math.max(0, Math.min(100, Math.round(Number(parsed.compatibilityScore) || 0))),
    conflictCount: Math.max(0, Math.round(Number(parsed.conflictCount) || 0)),
    summary: String(parsed.summary || '').trim(),
    items: Array.isArray(parsed.items)
      ? parsed.items.map((it: any) => ({
          productName: String(it.productName || ''),
          brand: String(it.brand || ''),
          status:
            it.status === 'conflict' || it.status === 'caution' ? it.status : 'safe',
          verdict: String(it.verdict || ''),
        }))
      : [],
    duplicates: Array.isArray(parsed.duplicates)
      ? parsed.duplicates.map((d: unknown) => String(d)).filter(Boolean)
      : [],
    safeOrderMorning: Array.isArray(parsed.safeOrderMorning)
      ? parsed.safeOrderMorning.map((s: unknown) => String(s)).filter(Boolean)
      : [],
    safeOrderNight: Array.isArray(parsed.safeOrderNight)
      ? parsed.safeOrderNight.map((s: unknown) => String(s)).filter(Boolean)
      : [],
  };
};

// ============================================================================
// 5. ROUTINE BUILDER: AI PERSONALIZED GENERATOR & COMPATIBILITY REVIEWER
// ============================================================================
const ROUTINE_BUILDER_STEP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string', description: 'Short step name in Vietnamese (e.g. Sữa rửa mặt dịu nhẹ, Serum Niacinamide 10%)' },
    category: { type: 'string', description: 'Concise function in Vietnamese (e.g. Làm sạch, Kiểm soát dầu & Mụn)' },
    productName: { type: 'string', description: 'Specific real-world skincare product name fitting the chosen budget' },
    productBrand: { type: 'string', description: 'Brand name (e.g. CeraVe, La Roche-Posay, Simple, Skin1004)' },
    productPrice: { type: 'string', description: 'Estimated VND price (e.g. 245.000đ)' },
    durationMinutes: { type: 'integer', description: 'Realistic duration in minutes (1 to 4)' },
    description: { type: 'string', description: 'Why this step fits the user skin profile, goal, and budget' },
    instructions: {
      type: 'array',
      items: { type: 'string' },
      description: '2-3 concise usage instructions in Vietnamese',
    },
    tips: {
      type: 'array',
      items: { type: 'string' },
      description: '1-2 dermatologist tips in Vietnamese',
    },
    activeIngredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          percentage: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['name', 'percentage', 'note'],
      },
    },
  },
  required: [
    'name',
    'category',
    'productName',
    'productBrand',
    'productPrice',
    'durationMinutes',
    'description',
    'instructions',
    'tips',
    'activeIngredients',
  ],
};

const ROUTINE_BUILDER_GENERATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    aiTip: {
      type: 'string',
      description: '1-2 concise dermatologist tips tailored to the user skin profile, goal, and budget.',
    },
    estimatedMonthlyCost: {
      type: 'string',
      description: 'Estimated total or monthly cost range in VND strictly matching chosen budget tier.',
    },
    morningSteps: {
      type: 'array',
      items: ROUTINE_BUILDER_STEP_SCHEMA,
      description: '4 to 5 morning routine steps in exact layering order (ending with broad-spectrum sunscreen SPF 50+).',
    },
    nightSteps: {
      type: 'array',
      items: ROUTINE_BUILDER_STEP_SCHEMA,
      description: '4 to 5 night routine steps in exact layering order (cleansing, treatment active, barrier recovery).',
    },
  },
  required: ['aiTip', 'estimatedMonthlyCost', 'morningSteps', 'nightSteps'],
};

const ROUTINE_BUILDER_REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    compatibilityScore: {
      type: 'integer',
      description: 'Honest biological compatibility score from 0 to 100 based on skin type, sensitivity, goal, active conflicts, and missing essentials.',
    },
    estimatedMinutesPerDay: {
      type: 'integer',
      description: 'Total realistic daily minutes across morning and night routines.',
    },
    headline: {
      type: 'string',
      description: 'Short Vietnamese review title (e.g. Chu trình tương thích tốt, Cần điều chỉnh nhẹ hoạt chất).',
    },
    verdictSummary: {
      type: 'string',
      description: '1-2 sentences summarizing overall suitability, safety, and effectiveness for this specific user.',
    },
    morningSummary: {
      type: 'string',
      description: 'Concise Vietnamese summary referencing the ACTUAL morning steps/products chosen.',
    },
    nightSummary: {
      type: 'string',
      description: 'Concise Vietnamese summary referencing the ACTUAL night steps/products chosen.',
    },
    estimatedMonthlyCost: {
      type: 'string',
      description: 'Realistic estimated monthly spend in VND for these products.',
    },
    warnings: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of real ingredient conflicts, wrong time-of-day usage (e.g. Retinol in morning), or missing essentials (e.g. no sunscreen). Empty array if none.',
    },
    recommendations: {
      type: 'array',
      items: { type: 'string' },
      description: '2-3 practical dermatological tips to maximize results safely.',
    },
  },
  required: [
    'compatibilityScore',
    'estimatedMinutesPerDay',
    'headline',
    'verdictSummary',
    'morningSummary',
    'nightSummary',
    'estimatedMonthlyCost',
    'warnings',
    'recommendations',
  ],
};

export const generateCustomRoutineWithAI = async (params: {
  goalId: string;
  goalLabel: string;
  budgetId: string;
  budgetLabel: string;
  budgetRange: string;
  userProfile: UserProfile;
  latestScan?: ScanResult;
  hasCompletedRealScan?: boolean;
  catalogProducts?: ProductItem[];
}): Promise<GeneratedBuilderRoutineResult> => {
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();
  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new Error(
      'Chưa cấu hình EXPO_PUBLIC_OPENAI_API_KEY để AI thiết kế chu trình cá nhân hóa.'
    );
  }

  const catalogSample = (params.catalogProducts || [])
    .slice(0, 12)
    .map(p => `- ${p.brand} ${p.name} (${p.price}, ${p.stepType || p.category})`)
    .join('\n');

  const scanContext =
    params.hasCompletedRealScan && params.latestScan
      ? `Lần quét khuôn mặt gần nhất: Điểm ${params.latestScan.overallScore}/100, Loại da quét được: ${params.latestScan.detectedSkinType || params.userProfile.skinType}, Độ ẩm ${params.latestScan.metrics.hydration.score}%, Lỗ chân lông ${params.latestScan.metrics.pores.score}%, Độ dịu da ${params.latestScan.metrics.redness.score}%, Sắc tố ${params.latestScan.metrics.pigmentation.score}%, Nếp nhăn ${params.latestScan.metrics.wrinkles.score}%.`
      : 'Người dùng chưa có lần quét khuôn mặt gần đây, hãy căn cứ vào hồ sơ da.';

  const prompt = `Bạn là bác sĩ da liễu AI của PureSkin. Hãy thiết kế một chu trình chăm sóc da Sáng và Tối THỰC TẾ, CÁ NHÂN HÓA 100% bằng tiếng Việt có dấu chuẩn dựa đúng vào thông tin sau:

- Mục tiêu chính người dùng chọn: ${params.goalLabel} (${params.goalId})
- Ngân sách người dùng chọn: ${params.budgetLabel} (${params.budgetRange})
- Hồ sơ da: Loại da "${params.userProfile.skinType}", Vấn đề: ${(params.userProfile.concerns || []).join(', ') || 'Chưa rõ'}, Mức độ nhạy cảm: ${params.userProfile.sensitivity || 'Trung bình'}, Lối sống: ${(params.userProfile.lifestyle || []).join(', ') || 'Bình thường'}.
- ${scanContext}
${catalogSample ? `\nDanh mục sản phẩm tham khảo có sẵn (ưu tiên dùng nếu hợp mục tiêu & ngân sách):\n${catalogSample}` : ''}

Yêu cầu bắt buộc:
1. Sản phẩm gợi ý PHẢI có thật trên thị trường Việt Nam và đúng phân khúc ngân sách "${params.budgetRange}":
   - Nếu "< 500k": chọn hãng bình dân tối giản (Simple, Cetaphil, Senka, Cocoon, Hada Labo, Garnier, The Ordinary...) và gói gọn 3-4 bước thiết yếu.
   - Nếu "500k - 1.5tr": chọn dược mỹ phẩm tầm trung (CeraVe, La Roche-Posay, Klairs, Skin1004, Neutrogena, Bioderma, Paula's Choice mini...).
   - Nếu "> 1.5tr": chọn dược mỹ phẩm cao cấp chuyên sâu (Obagi, SkinCeuticals, Paula's Choice full-size, Estée Lauder, SVR, Bioderma...).
2. Không bao giờ đặt Retinol hoặc AHA nồng độ cao vào Buổi sáng; luôn có Kem chống nắng SPF 50+ ở bước cuối Buổi sáng.
3. Không xung đột hoạt chất giữa các bước trong cùng một buổi.
4. Mỗi bước ghi durationMinutes thực tế (1-3 phút).`;

  const { response: res, rawErrorBody } = await fetchOpenAiWithRetry(apiKey, {
    model: activeModel,
    temperature: 0.25,
    messages: [{ role: 'user', content: prompt }],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'routine_builder_generate',
        strict: true,
        schema: ROUTINE_BUILDER_GENERATE_SCHEMA,
      },
    },
  });

  if (!res.ok) {
    console.error('[PureSkin AI Builder Generate] HTTP error:', res.status, rawErrorBody.slice(0, 400));
    if (res.status === 429 && rawErrorBody.toLowerCase().includes('insufficient_quota')) {
      throw new Error('Tài khoản OpenAI API đã hết credit. Vui lòng nạp thêm hạn mức tại platform.openai.com.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Khóa EXPO_PUBLIC_OPENAI_API_KEY không hợp lệ. Vui lòng kiểm tra lại file .env.');
    }
    throw new Error(`Không thể tạo chu trình bằng AI (HTTP ${res.status}). Vui lòng thử lại.`);
  }

  const data = await res.json();
  const { content: rawText } = extractOpenAiMessage(data);
  if (!rawText) {
    throw new Error('AI không trả về cấu trúc chu trình. Vui lòng thử lại.');
  }

  const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());

  const mapStep = (s: any, idx: number, prefix: string): RoutineStep => ({
    id: `${prefix}_${Date.now()}_${idx + 1}`,
    order: idx + 1,
    name: String(s?.name || `Bước ${idx + 1}`).trim(),
    category: String(s?.category || 'Chăm sóc da').trim(),
    completed: false,
    durationMinutes: Math.max(1, Math.min(5, Math.round(Number(s?.durationMinutes) || 2))),
    productName: String(s?.productName || '').trim() || undefined,
    productBrand: String(s?.productBrand || '').trim() || undefined,
    productPrice: String(s?.productPrice || '').trim() || undefined,
    description: String(s?.description || '').trim() || undefined,
    recommendedProduct: s?.productBrand && s?.productName
      ? `${String(s.productBrand).trim()} ${String(s.productName).trim()}`
      : String(s?.productName || '').trim() || undefined,
    instructions: Array.isArray(s?.instructions)
      ? s.instructions.map((x: unknown) => String(x)).filter(Boolean)
      : [],
    tips: Array.isArray(s?.tips)
      ? s.tips.map((x: unknown) => String(x)).filter(Boolean)
      : [],
    activeIngredients: Array.isArray(s?.activeIngredients)
      ? s.activeIngredients.map((a: any) => ({
          name: String(a?.name || ''),
          percentage: String(a?.percentage || ''),
          note: String(a?.note || ''),
        }))
      : [],
  });

  const morningSteps = Array.isArray(parsed.morningSteps)
    ? parsed.morningSteps.map((s: any, idx: number) => mapStep(s, idx, 'ai_m'))
    : [];
  const nightSteps = Array.isArray(parsed.nightSteps)
    ? parsed.nightSteps.map((s: any, idx: number) => mapStep(s, idx, 'ai_n'))
    : [];

  if (morningSteps.length === 0 || nightSteps.length === 0) {
    throw new Error('AI trả về chu trình chưa đầy đủ Sáng/Tối. Vui lòng thử tạo lại.');
  }

  return {
    aiTip: String(parsed.aiTip || '').trim(),
    estimatedMonthlyCost: String(parsed.estimatedMonthlyCost || params.budgetRange).trim(),
    morningSteps,
    nightSteps,
  };
};

export const reviewCustomRoutineWithAI = async (params: {
  goalLabel: string;
  budgetRange: string;
  selectedActiveTitle: string;
  morningSteps: RoutineStep[];
  nightSteps: RoutineStep[];
  userProfile: UserProfile;
  latestScan?: ScanResult;
  hasCompletedRealScan?: boolean;
}): Promise<RoutineBuilderReviewResult> => {
  const apiKey = getOpenAiApiKey();
  const activeModel = getOpenAiModel();
  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new Error(
      'Chưa cấu hình EXPO_PUBLIC_OPENAI_API_KEY để AI thẩm định chu trình.'
    );
  }

  const morningText = params.morningSteps
    .map(
      (s, i) =>
        `${i + 1}. ${s.name} (${s.category}) — SP: ${s.productBrand ? `${s.productBrand} ` : ''}${s.productName || 'Chưa rõ'} · ${s.durationMinutes} phút`
    )
    .join('\n');
  const nightText = params.nightSteps
    .map(
      (s, i) =>
        `${i + 1}. ${s.name} (${s.category}) — SP: ${s.productBrand ? `${s.productBrand} ` : ''}${s.productName || 'Chưa rõ'} · ${s.durationMinutes} phút`
    )
    .join('\n');

  const exactMinutes =
    params.morningSteps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0) +
    params.nightSteps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0);

  const scanInfo =
    params.hasCompletedRealScan && params.latestScan
      ? `Điểm da gần nhất: ${params.latestScan.overallScore}/100 (${params.latestScan.detectedSkinType || params.userProfile.skinType}).`
      : `Hồ sơ da: ${params.userProfile.skinType}.`;

  const prompt = `Bạn là bác sĩ da liễu AI của PureSkin. Hãy thẩm định nghiêm túc, khách quan (KHÔNG chấm điểm ảo cố định) chu trình người dùng vừa tự lắp ghép:

- Mục tiêu: ${params.goalLabel} | Ngân sách: ${params.budgetRange}
- Hoạt chất trọng tâm người dùng chọn ở Bước 4: ${params.selectedActiveTitle}
- ${scanInfo} Vấn đề da: ${(params.userProfile.concerns || []).join(', ') || 'Chưa rõ'} | Nhạy cảm: ${params.userProfile.sensitivity || 'Trung bình'}.
- Tổng thời gian thực tế cộng từ các bước: ${exactMinutes} phút/ngày.

CHU TRÌNH BUỔI SÁNG (${params.morningSteps.length} bước):
${morningText}

CHU TRÌNH BUỔI TỐI (${params.nightSteps.length} bước):
${nightText}

Tiêu chí chấm điểm compatibilityScore (0-100) khách quan:
- Trừ điểm rõ ràng nếu thiếu bước thiết yếu (không có Kem chống nắng buổi sáng, thiếu sữa rửa mặt, thiếu dưỡng ẩm).
- Trừ điểm mạnh và ghi rõ vào warnings nếu có xung đột hoạt chất (VD: Retinol + BHA/AHA dùng chung buổi tối, hoặc Retinol đặt vào buổi sáng, hoặc hoạt chất mạnh trên da nhạy cảm Cao).
- morningSummary & nightSummary PHẢI phản ánh ĐÚNG tên sản phẩm/hoạt chất thực tế trong danh sách trên.
- Trả về 100% tiếng Việt có dấu chuẩn.`;

  const { response: res, rawErrorBody } = await fetchOpenAiWithRetry(apiKey, {
    model: activeModel,
    temperature: 0.2,
    messages: [{ role: 'user', content: prompt }],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'routine_builder_review',
        strict: true,
        schema: ROUTINE_BUILDER_REVIEW_SCHEMA,
      },
    },
  });

  if (!res.ok) {
    console.error('[PureSkin AI Builder Review] HTTP error:', res.status, rawErrorBody.slice(0, 400));
    if (res.status === 429 && rawErrorBody.toLowerCase().includes('insufficient_quota')) {
      throw new Error('Tài khoản OpenAI API đã hết credit. Vui lòng nạp thêm hạn mức tại platform.openai.com.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Khóa EXPO_PUBLIC_OPENAI_API_KEY không hợp lệ. Vui lòng kiểm tra lại file .env.');
    }
    throw new Error(`Không thể đánh giá chu trình bằng AI (HTTP ${res.status}). Vui lòng thử lại.`);
  }

  const data = await res.json();
  const { content: rawText } = extractOpenAiMessage(data);
  if (!rawText) {
    throw new Error('AI không trả về kết quả đánh giá. Vui lòng thử lại.');
  }

  const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());

  return {
    compatibilityScore: Math.max(0, Math.min(100, Math.round(Number(parsed.compatibilityScore) || 0))),
    estimatedMinutesPerDay: Math.max(
      1,
      Math.round(Number(parsed.estimatedMinutesPerDay) || exactMinutes)
    ),
    headline: String(parsed.headline || 'AI đã phân tích xong').trim(),
    verdictSummary: String(parsed.verdictSummary || '').trim(),
    morningSummary: String(parsed.morningSummary || '').trim(),
    nightSummary: String(parsed.nightSummary || '').trim(),
    estimatedMonthlyCost: String(parsed.estimatedMonthlyCost || params.budgetRange).trim(),
    warnings: Array.isArray(parsed.warnings)
      ? parsed.warnings.map((w: unknown) => String(w)).filter(Boolean)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map((r: unknown) => String(r)).filter(Boolean)
      : [],
  };
};

// ============================================================================
// 6. VOICE-TO-TEXT TRANSCRIPTION (OpenAI Audio Transcriptions API — Mobile & Web)
// ============================================================================
const OPENAI_TRANSCRIPTION_ENDPOINT = 'https://api.openai.com/v1/audio/transcriptions';
const SKINCARE_VOICE_PROMPT =
  'PureSkin, chăm sóc da, da dầu, da khô, da nhạy cảm, da hỗn hợp, mụn ẩn, mụn viêm, lỗ chân lông to, BHA, AHA, Retinol, Niacinamide, Vitamin C, Hyaluronic Acid, Ceramide, Panthenol B5, kem chống nắng SPF 50+, tẩy trang, sữa rửa mặt, toner, serum, La Roche-Posay, CeraVe, Paula’s Choice, The Ordinary, Bioderma, Skin1004.';

export const transcribeVoiceWithAI = async (params: {
  uri?: string | null;
  blob?: Blob | null;
  mimeType?: string;
  fileName?: string;
}): Promise<string> => {
  const apiKey = getOpenAiApiKey();
  if (!isOpenAiConfigured() || !apiKey || apiKey.length <= 10) {
    throw new Error(
      'Chưa cấu hình EXPO_PUBLIC_OPENAI_API_KEY để nhận diện giọng nói bằng AI.'
    );
  }

  if (!params.blob && !params.uri) {
    throw new Error('Không tìm thấy tệp ghi âm. Vui lòng thử thu âm lại.');
  }

  const resolvedMime = params.mimeType || (params.blob ? params.blob.type || 'audio/webm' : 'audio/m4a');
  const ext = resolvedMime.includes('webm')
    ? 'webm'
    : resolvedMime.includes('wav')
    ? 'wav'
    : resolvedMime.includes('ogg')
    ? 'ogg'
    : resolvedMime.includes('mp3') || resolvedMime.includes('mpeg')
    ? 'mp3'
    : resolvedMime.includes('mp4')
    ? 'mp4'
    : 'm4a';
  const resolvedName = params.fileName || `pureskin_voice_${Date.now()}.${ext}`;

  const modelsToTry = ['gpt-4o-mini-transcribe', 'whisper-1'];
  let lastStatus = 0;
  let lastErrBody = '';

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const form = new FormData();

    if (params.blob) {
      form.append('file', params.blob, resolvedName);
    } else if (params.uri) {
      form.append('file', {
        uri: params.uri,
        name: resolvedName,
        type: resolvedMime,
      } as any);
    }

    form.append('model', model);
    form.append('language', 'vi');
    form.append('response_format', 'json');
    form.append('prompt', SKINCARE_VOICE_PROMPT);

    const res = await fetch(OPENAI_TRANSCRIPTION_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    });

    if (res.ok) {
      const data = await res.json();
      const transcript = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!transcript) {
        throw new Error(
          'Không nghe rõ lời nói trong đoạn ghi âm. Vui lòng nói gần micro và thử lại.'
        );
      }
      return transcript;
    }

    lastStatus = res.status;
    lastErrBody = await res.text().catch(() => '');

    const isModelUnavailable =
      (res.status === 400 || res.status === 404) &&
      (lastErrBody.toLowerCase().includes('model') || lastErrBody.toLowerCase().includes('not found'));

    if (!isModelUnavailable || i === modelsToTry.length - 1) {
      break;
    }
  }

  console.error('[PureSkin AI Voice] HTTP error:', lastStatus, lastErrBody.slice(0, 400));
  if (lastStatus === 429 && lastErrBody.toLowerCase().includes('insufficient_quota')) {
    throw new Error('Tài khoản OpenAI API đã hết credit. Vui lòng nạp thêm hạn mức tại platform.openai.com.');
  }
  if (lastStatus === 401 || lastStatus === 403) {
    throw new Error('Khóa EXPO_PUBLIC_OPENAI_API_KEY không hợp lệ. Vui lòng kiểm tra lại file .env.');
  }
  throw new Error(
    `Không thể chuyển giọng nói thành văn bản (HTTP ${lastStatus || 'network'}). Vui lòng thử lại.`
  );
};
