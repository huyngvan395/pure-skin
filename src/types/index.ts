export type SkinType = 'oily' | 'dry' | 'combination' | 'sensitive' | 'normal';

export interface SkinConcern {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface RoutineStep {
  id: string;
  order: number;
  name: string;
  category: string;
  completed: boolean;
  durationMinutes: number;
  productName?: string;
  productBrand?: string;
  productPrice?: string;
  productImage?: string;
  description?: string;
  recommendedProduct?: string;
  activeIngredients?: { name: string; percentage: string; note: string }[];
  instructions?: string[];
  tips?: string[];
}

export interface RoutinePlan {
  id: string;
  title: string;
  subtitle: string;
  completedSteps: number;
  totalSteps: number;
  steps: RoutineStep[];
  type: 'morning' | 'night' | 'weekly';
}

export interface SkinMetric {
  id: string;
  name: string;
  score: number;
  status: string;
  level: 'good' | 'moderate' | 'low';
  icon: string;
}

export interface FaceRegionObservations {
  forehead: string;
  nose: string;
  cheeks: string;
  chin: string;
}

export interface ScanResult {
  id: string;
  date: string;
  time: string;
  overallScore: number;
  statusText: string;
  detectedSkinType?: string;
  detectedConcerns?: string[];
  imageUri: any;
  metrics: {
    hydration: { score: number; text: string };
    uvDamage: { score: number; text: string };
    elasticity: { score: number; text: string };
    pores: { score: number; text: string };
    wrinkles: { score: number; text: string };
    redness: { score: number; text: string };
    pigmentation: { score: number; text: string };
  };
  aiInsight: string;
  regionObservations?: FaceRegionObservations;
  aiModel?: string;
  aiLatencyMs?: number;
  aiConfidence?: number;
  aiStatus?: 'Thành công' | 'Đang xử lý' | 'Cảnh báo' | 'Lỗi AI';
  recommendedRoutines?: RoutinePlan[];
}

export interface Article {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  author: string;
  readTime: string;
  date?: string;
  isFeatured?: boolean;
  image: any;
  authorImage?: any;
}

export interface Ingredient {
  id: string;
  name: string;
  vietnameseName: string;
  benefits: string;
  ewgRating: 'safe' | 'caution' | 'warning';
  phRange: string;
  description: string;
  howToUse: string;
  synergy: string[];
  conflicts: string[];
}

export interface ProductItem {
  id: string;
  name: string;
  brand: string;
  price: string;
  rating: number;
  category: 'skincare' | 'makeup' | 'sunscreen';
  iconName: string;
  expiryDays: number;
  ewgScore: number;
  image?: string;
  stepType?: string;
  activeIngredients?: string[];
  suitableFor?: string;
  inciList?: string;
  note?: string;
  addedDate?: string;
}

export interface ParsedInciItem {
  name: string;
  vietnameseFunction: string;
  ewgScore: number;
  rating: 'safe' | 'caution' | 'warning';
  note: string;
}

export interface ProductIngredientScanResult {
  productName: string;
  brand: string;
  compatibilityScore: number;
  overallSafety: 'safe' | 'caution' | 'warning';
  summary: string;
  beneficialActives: string[];
  cautionIngredients: string[];
  parsedIngredients: ParsedInciItem[];
  rawInci: string;
  imageUri?: any;
}

export interface JournalRecord {
  id: string;
  date: string;
  isoDate?: string; // YYYY-MM-DD
  skinCondition: 'Căng' | 'Da thường' | 'Kích ứng' | 'Dầu thừa' | 'Khô ráp';
  note: string;
  waterIntake: number; // liters
  sleepHours: number;
  tags?: string[];
  photoUri?: any;
}

export interface ChatMessage {
  id: string;
  sessionId?: string;
  text: string;
  sender: 'ai' | 'user';
  timestamp: string;
  options?: string[];
  bulletPoints?: string[];
  recommendedProducts?: ProductItem[];
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
  messages: ChatMessage[];
}

export interface RoutineComplianceLog {
  id: string;
  date: string; // YYYY-MM-DD
  morningDone: boolean;
  nightDone: boolean;
  completedSteps: number;
  totalSteps: number;
  note?: string;
}

export interface RoutineImportAnalysisItem {
  productName: string;
  recommendedSlot: 'morning' | 'night' | 'both';
  status: 'safe' | 'caution' | 'conflict';
  feedback: string;
}

export interface RoutineImportAnalysisResult {
  scoreOutOf10: number;
  issueCount: number;
  summary: string;
  items: RoutineImportAnalysisItem[];
  missingEssentials: string[];
}

export interface ShelfAiAnalysisItem {
  productName: string;
  brand: string;
  status: 'safe' | 'caution' | 'conflict';
  verdict: string;
}

export interface ShelfAiAnalysisResult {
  compatibilityScore: number;
  conflictCount: number;
  summary: string;
  items: ShelfAiAnalysisItem[];
  duplicates: string[];
  safeOrderMorning: string[];
  safeOrderNight: string[];
}

export interface GeneratedBuilderRoutineResult {
  aiTip: string;
  estimatedMonthlyCost: string;
  morningSteps: RoutineStep[];
  nightSteps: RoutineStep[];
}

export interface RoutineBuilderReviewResult {
  compatibilityScore: number;
  estimatedMinutesPerDay: number;
  headline: string;
  verdictSummary: string;
  morningSummary: string;
  nightSummary: string;
  estimatedMonthlyCost: string;
  warnings: string[];
  recommendations: string[];
}

export interface UserProfile {
  name: string;
  email: string;
  skinType: string;
  concerns: string[];
  goals: string;
  joinedDate: string;
  location: string;
  avatar: any;
  gender?: string;
  birthYear?: string;
  sensitivity?: 'Thấp' | 'Trung bình' | 'Cao';
  lifestyle?: string[];
}

export type RemoteQuizGroupKey =
  | 'skin_type'
  | 'main_concern'
  | 'sensitivity'
  | 'lifestyle'
  | 'goals';

export interface RemoteQuizOption {
  id: string;
  groupKey: RemoteQuizGroupKey;
  code: string;
  title: string;
  description: string;
  sortOrder: number;
}

export interface RemoteSystemSettings {
  aiModel: string;
  fallbackMode: string;
  dailyScanLimit: number;
  apiTimeoutSec: number;
  autoGenerateRoutine: boolean;
  sensitiveFilterEnabled: boolean;
  autoErrorLogging: boolean;
  minImageConfidence: number;
}

export type RootScreen = 
  | 'welcome' 
  | 'quiz' 
  | 'login' 
  | 'register' 
  | 'forgot_password'
  | 'main' 
  | 'camera_scan' 
  | 'scan_result' 
  | 'heatmap'
  | 'compare_scans'
  | 'history_list'
  | 'chat';

export type MainTab = 'analysis' | 'routine' | 'explore' | 'progress' | 'profile';

export type AppModalType = 
  | 'pre_scan'
  | 'heatmap'
  | 'routine_builder'
  | 'routine_step_detail'
  | 'edit_routine'
  | 'ingredient_library'
  | 'ingredient_detail'
  | 'product_shelf'
  | 'journal_entry';
