import { 
  RoutinePlan, 
  ScanResult, 
  Article, 
  ChatMessage, 
  UserProfile, 
  Ingredient, 
  ProductItem, 
  JournalRecord 
} from '../types';

export const INITIAL_USER: UserProfile = {
  name: 'Ngô Quang Chung',
  email: 'quangchung@email.com',
  skinType: 'Da hỗn hợp thiên dầu',
  concerns: ['Mụn ẩn', 'Thâm nám', 'Lỗ chân lông to'],
  goals: 'Da sạch mụn, đều màu, thu nhỏ lỗ chân lông',
  joinedDate: 'Thg 1, 2026',
  location: 'Đà Nẵng, Việt Nam',
  avatar: require('../assets/images/avatar_user.png'),
};

export const INITIAL_ROUTINES: RoutinePlan[] = [
  {
    id: 'morning_routine',
    title: 'Chu trình buổi sáng',
    subtitle: '5 bước · 15 phút',
    completedSteps: 3,
    totalSteps: 5,
    type: 'morning',
    steps: [
      { 
        id: 'm1', 
        order: 1, 
        name: 'Sữa rửa mặt', 
        category: 'Làm sạch dịu nhẹ', 
        completed: true, 
        durationMinutes: 2,
        productName: 'CeraVe Hydrating Cleanser',
        description: 'Làm sạch bã nhờn tích tụ qua đêm mà không làm tổn thương hàng rào ẩm tự nhiên.',
        activeIngredients: [{ name: 'Ceramides 1, 3, 6-II', percentage: '1%', note: 'Khôi phục hàng rào ẩm' }],
        instructions: ['Làm ướt mặt với nước ấm', 'Tạo bọt nhẹ và massage theo chuyển động tròn trong 60s', 'Rửa sạch và thấm khô bằng khăn bông mềm'],
        tips: ['Tránh dùng nước quá nóng gây khô da']
      },
      { 
        id: 'm2', 
        order: 2, 
        name: 'Toner cân bằng', 
        category: 'Cân bằng & Cấp ẩm', 
        completed: true, 
        durationMinutes: 1,
        productName: 'Klairs Supple Preparation Facial Toner',
        description: 'Cân bằng độ pH và mở đường cho các hoạt chất thẩm thấu tối đa.',
        activeIngredients: [{ name: 'Hyaluronic Acid', percentage: '2%', note: 'Hút ẩm sâu' }, { name: 'Centella Asiatica', percentage: '0.5%', note: 'Làm dịu' }],
        instructions: ['Đổ 3-4 giọt ra lòng bàn tay', 'Vỗ nhẹ đều khắp mặt và cổ', 'Chờ 30 giây trước khi sang bước tiếp theo'],
        tips: ['Có thể vỗ 2 lớp nếu cảm thấy da khô']
      },
      { 
        id: 'm3', 
        order: 3, 
        name: 'Serum Vitamin C', 
        category: 'Chống oxy hóa & Làm sáng', 
        completed: true, 
        durationMinutes: 3,
        productName: 'The Ordinary Ascorbic Acid 8% + Alpha Arbutin 2%',
        description: 'Serum vitamin C là chất chống oxy hóa mạnh giúp làm sáng da, mờ thâm nám và bảo vệ da khỏi tác hại môi trường.',
        activeIngredients: [
          { name: 'L-Ascorbic Acid', percentage: '20%', note: 'Vitamin C tinh khiết cho hiệu quả tối đa' },
          { name: 'Vitamin E', percentage: '0.5%', note: 'Chống oxy hóa và ổn định công thức' }
        ],
        instructions: [
          'Bắt đầu với da sạch và khô',
          'Lấy 3-4 giọt, vỗ nhẹ lên mặt và cổ',
          'Chờ 10-15 phút để thẩm thấu trước khi sang bước tiếp'
        ],
        tips: [
          'Luôn dùng kem chống nắng vào ban ngày',
          'Bảo quản nơi khô ráo, tránh ánh sáng trực tiếp',
          'Dùng trong 3 tháng sau khi mở nắp'
        ]
      },
      { 
        id: 'm4', 
        order: 4, 
        name: 'Kem dưỡng ẩm', 
        category: 'Khóa ẩm & Phục hồi', 
        completed: false, 
        durationMinutes: 2,
        productName: 'Neutrogena Hydro Boost Water Gel',
        description: 'Khóa ẩm dạng gel mỏng nhẹ, không gây bí tắc chân lông.',
        activeIngredients: [{ name: 'Hyaluronic Acid', percentage: '1%', note: 'Giữ ẩm 48h' }],
        instructions: ['Chấm 5 điểm lên mặt', 'Tán đều và vỗ nhẹ cho gel thấm hết'],
        tips: ['Lượng dùng bằng hạt đậu là đủ']
      },
      { 
        id: 'm5', 
        order: 5, 
        name: 'Kem chống nắng SPF 50+', 
        category: 'Bảo vệ quang phổ rộng', 
        completed: false, 
        durationMinutes: 2,
        productName: 'La Roche-Posay Anthelios UVmune 400',
        description: 'Bảo vệ toàn diện trước tia UVA, UVB và ánh sáng xanh.',
        activeIngredients: [{ name: 'Mexoryl 400', percentage: 'UV Filter', note: 'Chống UVA cực dài' }],
        instructions: ['Lấy lượng kem bằng 2 ngón tay', 'Thoa đều toàn mặt, tai và vùng cổ', 'Thoa trước khi ra ngoài 20 phút'],
        tips: ['Thoa lại sau mỗi 2-3 giờ nếu ở ngoài trời']
      },
    ]
  },
  {
    id: 'night_routine',
    title: 'Chu trình buổi tối',
    subtitle: '6 bước · 20 phút',
    completedSteps: 0,
    totalSteps: 6,
    type: 'night',
    steps: [
      { 
        id: 'n1', 
        order: 1, 
        name: 'Tẩy trang Micellar', 
        category: 'Làm sạch lớp 1', 
        completed: false, 
        durationMinutes: 3,
        productName: 'Bioderma Sensibio H2O',
        description: 'Làm tan bụi mịn PM2.5, bã nhờn và kem chống nắng suốt cả ngày.',
        instructions: ['Thấm đẫm bông tẩy trang', 'Lau nhẹ nhàng từ dưới lên trên, từ trong ra ngoài'],
        tips: ['Không chà xát mạnh gây xước da']
      },
      { 
        id: 'n2', 
        order: 2, 
        name: 'Sữa rửa mặt tạo bọt dịu nhẹ', 
        category: 'Làm sạch sâu', 
        completed: false, 
        durationMinutes: 2,
        productName: 'CeraVe Foaming Facial Cleanser',
        instructions: ['Rửa lại mặt bằng nước ấm', 'Massage nhẹ nhàng vùng chữ T']
      },
      { 
        id: 'n3', 
        order: 3, 
        name: 'Serum Retinol 0.5%', 
        category: 'Tái tạo tế bào', 
        completed: false, 
        durationMinutes: 3,
        productName: 'Paula’s Choice Clinical 1% Retinol Treatment',
        description: 'Kích thích sản sinh collagen, làm mờ rãnh nhăn và ngừa mụn ẩn.',
        activeIngredients: [{ name: 'Retinol tinh khiết', percentage: '0.5%', note: 'Tăng sinh collagen' }, { name: 'Peptides', percentage: '2%', note: 'Săn chắc' }],
        instructions: ['Đảm bảo da đã khô ráo hoàn toàn', 'Lấy lượng bằng hạt đậu nhỏ', 'Thoa tránh vùng mí mắt và khóe môi'],
        tips: ['Chỉ dùng vào buổi tối, bắt đầu 2-3 lần/tuần']
      },
      { 
        id: 'n4', 
        order: 4, 
        name: 'Kem dưỡng phục hồi sâu', 
        category: 'Tái tạo màng ẩm', 
        completed: false, 
        durationMinutes: 2,
        productName: 'La Roche-Posay Cicaplast Baume B5+',
        activeIngredients: [{ name: 'Madecassoside', percentage: '0.1%', note: 'Kháng viêm' }, { name: 'Panthenol B5', percentage: '5%', note: 'Phục hồi vết thương' }],
        instructions: ['Lấy lượng vừa đủ làm ấm trên đầu ngón tay', 'Áp đều lên toàn mặt']
      },
      { 
        id: 'n5', 
        order: 5, 
        name: 'Chấm mụn chuyên sâu', 
        category: 'Đặc trị nốt viêm', 
        completed: false, 
        durationMinutes: 1,
        productName: 'Murad Rapid Relief Acne Spot Treatment',
        activeIngredients: [{ name: 'Salicylic Acid', percentage: '2%', note: 'Gom cồi mụn trong 4h' }],
        instructions: ['Chấm trực tiếp lên nốt mụn sưng viêm'],
        tips: ['Không thoa lan ra vùng da lành']
      },
      { 
        id: 'n6', 
        order: 6, 
        name: 'Dưỡng môi & Kem mắt', 
        category: 'Chăm sóc chuyên biệt', 
        completed: false, 
        durationMinutes: 2,
        productName: 'Laneige Lip Sleeping Mask Berry',
        instructions: ['Thoa một lớp dày lên môi trước khi đi ngủ']
      },
    ]
  },
  {
    id: 'weekly_routine',
    title: 'Việc hằng tuần',
    subtitle: 'Điều trị chuyên sâu',
    completedSteps: 1,
    totalSteps: 2,
    type: 'weekly',
    steps: [
      { 
        id: 'w1', 
        order: 1, 
        name: 'Tẩy tế bào chết hóa học BHA 2%', 
        category: 'Thứ Sáu · 10 phút', 
        completed: true, 
        durationMinutes: 10,
        productName: 'Paula’s Choice Skin Perfecting 2% BHA Liquid',
        instructions: ['Thoa bằng bông hoặc tay lên vùng mũi, trán', 'Để yên 15 phút không cần rửa lại']
      },
      { 
        id: 'w2', 
        order: 2, 
        name: 'Mặt nạ phục hồi đất sét & Hyaluronic Acid', 
        category: 'Chủ Nhật · 15 phút', 
        completed: false, 
        durationMinutes: 15,
        productName: 'Origins Clear Improvement Mask',
        instructions: ['Đắp một lớp đều khắp mặt', 'Rửa lại sau 15 phút khi mặt nạ se lại']
      },
    ]
  }
];

export const LATEST_SCAN: ScanResult = {
  id: 'scan_today',
  date: 'Hôm nay',
  time: '9:15 sáng',
  overallScore: 82,
  statusText: 'Tình trạng tốt',
  imageUri: require('../assets/images/result_face.png'),
  metrics: {
    hydration: { score: 94, text: 'Tốt' },
    uvDamage: { score: 18, text: 'Thấp' },
    elasticity: { score: 85, text: 'Tốt' },
    pores: { score: 78, text: 'Vừa phải' },
    wrinkles: { score: 85, text: 'Dấu hiệu nhẹ' },
    redness: { score: 72, text: 'Viêm nhẹ' },
    pigmentation: { score: 88, text: 'Đều màu' },
  },
  aiInsight: 'Da bạn nhìn chung khỏe mạnh, chỉ có vài vấn đề nhỏ về lỗ chân lông vùng chữ T và hơi mẩn đỏ hai bên cánh mũi. Hãy duy trì cấp ẩm và thoa serum chống oxy hóa đều đặn.',
};

export const INGREDIENTS_DATABASE: Ingredient[] = [
  {
    id: 'ing_1',
    name: 'Nha đam (Aloe Vera)',
    vietnameseName: 'Chiết xuất Lô Hội',
    benefits: 'Làm dịu tức thì, cấp nước sâu, kháng khuẩn và giảm sưng viêm',
    ewgRating: 'safe',
    phRange: '4.5 - 6.5',
    description: 'Chứa hơn 75 hợp chất có hoạt tính sinh học bao gồm vitamin, enzyme, khoáng chất và axit amin giúp làm lành tổn thương da vượt trội.',
    howToUse: 'Dùng hàng ngày, phù hợp cho mọi loại da kể cả da sau điều trị laser.',
    synergy: ['Hyaluronic Acid', 'Centella Asiatica', 'Glycerin'],
    conflicts: []
  },
  {
    id: 'ing_2',
    name: 'Alpha Hydroxy Acids (AHA)',
    vietnameseName: 'Axit Trái Cây (Glycolic, Lactic)',
    benefits: 'Tẩy tế bào chết bề mặt, làm sáng da, kích thích tăng sinh collagen',
    ewgRating: 'caution',
    phRange: '3.0 - 4.0',
    description: 'Axit tan trong nước giúp phá vỡ liên kết giữa các tế bào chết già cỗi trên bề mặt, mang lại làn da mịn màng, rạng rỡ.',
    howToUse: 'Sử dụng vào buổi tối 2-3 lần/tuần. Bắt đầu từ nồng độ thấp (5%). Bắt buộc thoa kem chống nắng vào sáng hôm sau.',
    synergy: ['Hyaluronic Acid', 'Ceramides', 'Niacinamide'],
    conflicts: ['Retinol (dùng cách ngày)', 'Vitamin C tinh khiết L-AA']
  },
  {
    id: 'ing_3',
    name: 'Dầu Argan',
    vietnameseName: 'Dầu Hạt Argan Morocco',
    benefits: 'Khóa ẩm, giàu Vitamin E, chống oxy hóa và cải thiện độ đàn hồi',
    ewgRating: 'safe',
    phRange: '5.0 - 6.0',
    description: 'Dầu thực vật quý hiếm giàu axit béo thiết yếu (oleic và linoleic), thẩm thấu nhanh không gây bết rít.',
    howToUse: 'Thoa 2-3 giọt ở bước cuối cùng của chu trình buổi tối để khóa dưỡng chất.',
    synergy: ['Peptides', 'Squalane', 'Ceramides'],
    conflicts: []
  },
  {
    id: 'ing_4',
    name: 'Ascorbic Acid (Vitamin C)',
    vietnameseName: 'Vitamin C Tinh Khiết (L-AA)',
    benefits: 'Chống gốc tự do, làm mờ thâm nám, kích thích sản sinh collagen tự nhiên',
    ewgRating: 'safe',
    phRange: '2.0 - 3.5',
    description: 'Dạng vitamin C sinh học mạnh mẽ nhất. Bảo vệ tế bào da khỏi tia cực tím khi kết hợp cùng kem chống nắng.',
    howToUse: 'Sử dụng vào chu trình buổi sáng sau toner, trước kem dưỡng và kem chống nắng.',
    synergy: ['Vitamin E', 'Ferulic Acid', 'Hyaluronic Acid'],
    conflicts: ['Benzoyl Peroxide', 'Nồng độ cao AHA/BHA trong cùng một lượt']
  },
  {
    id: 'ing_5',
    name: 'Azelaic Acid',
    vietnameseName: 'Axit Azelaic',
    benefits: 'Gom cồi mụn, mờ thâm đỏ sau mụn (PIE), làm dịu chứng đỏ da Rosacea',
    ewgRating: 'safe',
    phRange: '4.5 - 5.5',
    description: 'Hoạt chất vàng cho làn da mụn và nhạy cảm. Kháng khuẩn P.acnes mà không gây kháng thuốc hay khô rát như kháng sinh bôi.',
    howToUse: 'Dùng sáng hoặc tối, thoa đều vùng mụn thâm sau bước serum cấp ẩm.',
    synergy: ['Niacinamide', 'Salicylic Acid', 'Panthenol B5'],
    conflicts: []
  },
  {
    id: 'ing_6',
    name: 'Niacinamide (Vitamin B3)',
    vietnameseName: 'Vitamin B3',
    benefits: 'Kiểm soát bã nhờn, củng cố hàng rào lipid, thu nhỏ lỗ chân lông',
    ewgRating: 'safe',
    phRange: '5.5 - 6.5',
    description: 'Thành phần đa nhiệm an toàn bậc nhất. Kích thích sản sinh ceramide nội sinh và điều hòa tuyến dầu.',
    howToUse: 'Sử dụng nồng độ 2% - 5% ngày 2 lần sáng và tối.',
    synergy: ['Zinc PCA', 'Hyaluronic Acid', 'Retinol'],
    conflicts: []
  },
  {
    id: 'ing_7',
    name: 'Retinol',
    vietnameseName: 'Dẫn xuất Vitamin A',
    benefits: 'Tiêu chuẩn vàng chống lão hóa, tái tạo tầng biểu bì, giảm mụn ẩn',
    ewgRating: 'caution',
    phRange: '5.0 - 6.0',
    description: 'Tăng tốc chu kỳ thay da từ 28 ngày xuống tối ưu, làm đầy các nếp nhăn li ti và tăng độ dày lớp bì.',
    howToUse: 'Chỉ dùng buổi tối trên nền da khô. Bắt đầu từ 0.2% - 0.5% với tần suất 2 lần/tuần.',
    synergy: ['Peptides', 'Ceramides', 'Niacinamide'],
    conflicts: ['AHA/BHA trực tiếp cùng lúc', 'Vitamin C nồng độ cao']
  },
  {
    id: 'ing_8',
    name: 'Salicylic Acid (BHA 2%)',
    vietnameseName: 'Axit Salicylic tan trong dầu',
    benefits: 'Thẩm thấu sâu vào lỗ chân lông, hòa tan bã nhờn, đẩy mụn ẩn và kháng viêm',
    ewgRating: 'caution',
    phRange: '3.0 - 4.0',
    description: 'Hoạt chất BHA ưa dầu có khả năng đi xuyên qua lớp bã nhờn để làm sạch cổ nang lông bị bít tắc và thu nhỏ lỗ chân lông.',
    howToUse: 'Dùng buổi tối 2-3 lần/tuần sau bước rửa mặt. Luôn kết hợp cấp ẩm B5/HA và kem chống nắng ban ngày.',
    synergy: ['Niacinamide', 'Panthenol B5', 'Hyaluronic Acid'],
    conflicts: ['Retinol dùng chung một buổi tối', 'AHA nồng độ cao']
  },
  {
    id: 'ing_9',
    name: 'Panthenol (Vitamin B5)',
    vietnameseName: 'Tiền chất Vitamin B5 phục hồi',
    benefits: 'Làm dịu mẩn đỏ tức thì, phục hồi màng bảo vệ da tổn thương, cấp ẩm sâu',
    ewgRating: 'safe',
    phRange: '5.0 - 6.5',
    description: 'Kích thích quá trình tái tạo biểu bì và nguyên bào sợi, giảm mất nước qua da (TEWL) và làm dịu kích ứng sau khi dùng treatment.',
    howToUse: 'Thoa sáng và tối mỗi ngày, đặc biệt hiệu quả khi dùng kèm Retinol hoặc BHA.',
    synergy: ['Centella Asiatica', 'Ceramides', 'Hyaluronic Acid', 'Retinol'],
    conflicts: []
  },
  {
    id: 'ing_10',
    name: 'Hyaluronic Acid (HA đa phân tử)',
    vietnameseName: 'Hoạt chất giữ nước sinh học',
    benefits: 'Ngậm nước gấp 1000 lần trọng lượng phân tử, giúp da căng mọng tức thì',
    ewgRating: 'safe',
    phRange: '5.0 - 7.0',
    description: 'Phân tử HA kích thước nhỏ thấm sâu vào trung bì trong khi HA phân tử lớn tạo màng giữ ẩm trên bề mặt biểu bì.',
    howToUse: 'Thoa trên nền da còn ẩm nhẹ (sau bước Toner), sau đó khóa ẩm ngay bằng kem dưỡng.',
    synergy: ['Vitamin B5', 'Ceramides', 'Vitamin C', 'Niacinamide'],
    conflicts: []
  }
];

export const SHELF_PRODUCTS: ProductItem[] = [
  {
    id: 'p1',
    name: 'La Roche-Posay Effaclar Purifying Foaming Gel',
    brand: 'La Roche-Posay',
    price: '385.000đ',
    rating: 4.9,
    category: 'skincare',
    iconName: 'sparkles',
    expiryDays: 240,
    ewgScore: 1,
    stepType: 'Sữa rửa mặt',
    image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Zinc Pidolate', 'Nước khoáng La Roche-Posay', 'pH 5.5'],
    suitableFor: 'Da dầu, da hỗn hợp, da mụn & nhạy cảm',
    inciList: 'Aqua / Water, Sodium Laureth Sulfate, PEG-8, Coco-Betaine, Hexylene Glycol, Sodium Chloride, PEG-120 Methyl Glucose Dioleate, Zinc PCA, Sodium Hydroxide, Caprylyl Glycol, Citric Acid, Sodium Benzoate, Phenoxyethanol',
  },
  {
    id: 'p2',
    name: 'CeraVe Hydrating Facial Cleanser',
    brand: 'CeraVe',
    price: '330.000đ',
    rating: 4.8,
    category: 'skincare',
    iconName: 'water',
    expiryDays: 300,
    ewgScore: 1,
    stepType: 'Sữa rửa mặt',
    image: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['3 Essential Ceramides', 'Hyaluronic Acid', 'Glycerin'],
    suitableFor: 'Da khô, da thường, da nhạy cảm thiếu ẩm',
    inciList: 'Aqua / Water, Glycerin, Cetearyl Alcohol, PEG-40 Stearate, Stearyl Alcohol, Potassium Phosphate, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Glyceryl Stearate, Behentrimonium Methosulfate, Sodium Lauroyl Lactylate, Sodium Hyaluronate, Cholesterol, Phenoxyethanol',
  },
  {
    id: 'p3',
    name: 'The Ordinary Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    price: '245.000đ',
    rating: 4.7,
    category: 'skincare',
    iconName: 'flask',
    expiryDays: 180,
    ewgScore: 1,
    stepType: 'Serum đặc trị',
    image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Niacinamide 10%', 'Zinc PCA 1%'],
    suitableFor: 'Da dầu, lỗ chân lông to, thâm mụn',
    inciList: 'Aqua (Water), Niacinamide, Pentylene Glycol, Zinc PCA, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Isoceteth-20, Ethoxydiglycol, Phenoxyethanol, Chlorphenesin',
  },
  {
    id: 'p4',
    name: "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant",
    brand: "Paula's Choice",
    price: '399.000đ',
    rating: 4.8,
    category: 'skincare',
    iconName: 'color-filter',
    expiryDays: 210,
    ewgScore: 2,
    stepType: 'Tẩy tế bào chết BHA',
    image: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Salicylic Acid 2% (BHA)', 'Camellia Oleifera (Trà xanh)', 'Methylpropanediol'],
    suitableFor: 'Mụn ẩn, sợi bã nhờn, lỗ chân lông bít tắc',
    inciList: 'Water (Aqua), Methylpropanediol, Butylene Glycol, Salicylic Acid, Polysorbate 20, Camellia Oleifera (Green Tea) Leaf Extract, Sodium Hydroxide, Tetrasodium EDTA',
  },
  {
    id: 'p5',
    name: 'Skin1004 Madagascar Centella Ampoule',
    brand: 'Skin1004',
    price: '345.000đ',
    rating: 4.9,
    category: 'skincare',
    iconName: 'leaf',
    expiryDays: 200,
    ewgScore: 1,
    stepType: 'Serum làm dịu',
    image: 'https://images.unsplash.com/photo-1608248597359-0e6d526a6c58?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['100% Centella Asiatica Extract (Rau má Madagascar)'],
    suitableFor: 'Da nhạy cảm, da ửng đỏ, phục hồi sau mụn',
    inciList: 'Centella Asiatica Extract (100%), Water, Glycerin, Butylene Glycol, 1,2-Hexanediol',
  },
  {
    id: 'p6',
    name: 'La Roche-Posay Cicaplast Baume B5+ Soothing Balm',
    brand: 'La Roche-Posay',
    price: '365.000đ',
    rating: 4.9,
    category: 'skincare',
    iconName: 'medkit',
    expiryDays: 240,
    ewgScore: 1,
    stepType: 'Kem dưỡng phục hồi',
    image: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Panthenol (Vitamin B5) 5%', 'Madecassoside', 'Tribioma', 'Zinc + Manganese'],
    suitableFor: 'Mọi loại da, da kích ứng, phục hồi hàng rào bảo vệ da',
    inciList: 'Aqua / Water, Hydrogenated Polyisobutene, Dimethicone, Glycerin, Butyrospermum Parkii Butter / Shea Butter, Panthenol, Propanediol, Butylene Glycol, Aluminum Starch Octenylsuccinate, Cetyl PEG/PPG-10/1 Dimethicone, Trihydroxystearin, Zinc Gluconate, Madecassoside, Tribioma',
  },
  {
    id: 'p7',
    name: 'La Roche-Posay Anthelios UVMune 400 Oil Control SPF 50+',
    brand: 'La Roche-Posay',
    price: '475.000đ',
    rating: 4.8,
    category: 'sunscreen',
    iconName: 'sunny',
    expiryDays: 180,
    ewgScore: 1,
    stepType: 'Kem chống nắng',
    image: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Mexoryl 400', 'Airlicium kiềm dầu 12h', 'Netlock Technology SPF 50+'],
    suitableFor: 'Da dầu, da hỗn hợp, chống tia UVA bước sóng dài',
    inciList: 'Aqua / Water, Diisopropyl Sebacate, Silica, Alcohol Denat., Ethylhexyl Salicylate, Ethylhexyl Triazone, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Diisopropyl Adipate, PEG-8, Dipropylene Glycol, C12-22 Alkyl Acrylate/Hydroxyethylacrylate Copolymer, Glycerin, Drometrizole Trisiloxane, Methoxypropylamino Cyclohexenylidene Ethoxyethylcyanoacetate, Tocopherol',
  },
  {
    id: 'p8',
    name: 'Bioderma Sensibio H2O Micellar Water',
    brand: 'Bioderma',
    price: '395.000đ',
    rating: 4.9,
    category: 'skincare',
    iconName: 'water',
    expiryDays: 365,
    ewgScore: 1,
    stepType: 'Nước tẩy trang',
    image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Hạt Micelle sinh học', 'Chiết xuất Dưa leo (Cucumis Sativus)', 'Phức hợp D.A.F'],
    suitableFor: 'Mọi loại da, đặc biệt da nhạy cảm',
    inciList: 'Aqua/Water/Eau, PEG-6 Caprylic/Capric Glycerides, Fructooligosaccharides, Mannitol, Xylitol, Rhamnose, Cucumis Sativus (Cucumber) Fruit Extract, Propylene Glycol, Cetrimonium Bromide, Disodium EDTA',
  },
  {
    id: 'p9',
    name: 'Neutrogena Hydro Boost Water Gel',
    brand: 'Neutrogena',
    price: '340.000đ',
    rating: 4.8,
    category: 'skincare',
    iconName: 'water',
    expiryDays: 300,
    ewgScore: 1,
    stepType: 'Gel khóa ẩm',
    image: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Hyaluronic Acid tinh khiết', 'Chiết xuất Olive', 'Glycerin'],
    suitableFor: 'Da dầu, da hỗn hợp thiếu nước, khóa ẩm thoáng nhẹ',
    inciList: 'Water, Dimethicone, Glycerin, Dimethicone/Vinyl Dimethicone Crosspolymer, Phenoxyethanol, Polyacrylamide, Cetearyl Olivate, Sorbitan Olivate, Dimethiconol, C13-14 Isoparaffin, Fragrance, Sodium Hyaluronate',
  },
  {
    id: 'p10',
    name: 'Klairs Supple Preparation Unscented Toner',
    brand: 'Klairs',
    price: '295.000đ',
    rating: 4.9,
    category: 'skincare',
    iconName: 'flask',
    expiryDays: 240,
    ewgScore: 1,
    stepType: 'Toner cân bằng',
    image: 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=400&q=80',
    activeIngredients: ['Hyaluronic Acid', 'Centella Asiatica', 'Lipidure-PMB', 'Beta-Glucan'],
    suitableFor: 'Mọi loại da, da thiếu ẩm, da nhạy cảm cần cân bằng tức thì',
    inciList: 'Water, Butylene Glycol, Dimethyl Sulfone, Betaine, Caprylic/Capric Triglyceride, Natto Gum, Sodium Hyaluronate, Disodium EDTA, Centella Asiatica Extract, Glycyrrhiza Glabra (Licorice) Root Extract',
  },
];

export const INITIAL_JOURNALS: JournalRecord[] = [
  { id: 'j1', date: '15 tháng 11, 2026', skinCondition: 'Da thường', note: 'Da ẩm mượt, không còn mẩn đỏ sau khi đổi sang sữa rửa mặt dịu nhẹ.', waterIntake: 2.2, sleepHours: 7.5 },
  { id: 'j2', date: '10 tháng 11, 2026', skinCondition: 'Căng', note: 'Thời tiết lạnh khiến da vùng má hơi khô căng, cần tăng cường cấp ẩm ban đêm.', waterIntake: 1.8, sleepHours: 6.5 },
  { id: 'j3', date: '05 tháng 11, 2026', skinCondition: 'Kích ứng', note: 'Hơi châm chích nhẹ sau khi dùng Retinol lần đầu, đã giảm tần suất xuống 2 lần/tuần.', waterIntake: 2.0, sleepHours: 8.0 },
];

export const ARTICLES: Article[] = [
  {
    id: 'art_1',
    title: 'Hướng dẫn đầy đủ để xây dựng chu trình dưỡng da hoàn hảo',
    summary: 'Cách kết hợp các hoạt chất an toàn và khoa học cho người mới bắt đầu.',
    content: `Xây dựng chu trình dưỡng da hiệu quả không hề phức tạp. Với kiến thức và sản phẩm phù hợp, bạn có thể sở hữu làn da khỏe mạnh, rạng rỡ giúp bạn tự tin mỗi ngày.

Trong hướng dẫn toàn diện này, chúng tôi sẽ giúp bạn nắm mọi điều cần biết để tạo chu trình dưỡng da cá nhân hóa, phù hợp với loại da và vấn đề riêng của bạn.

Hiểu về loại da của bạn:
Bước đầu tiên để xây dựng chu trình hoàn hảo là hiểu loại da của mình. Có 5 nhóm chính: da thường, da khô, da dầu, da hỗn hợp và da nhạy cảm. Mỗi loại cần cách chăm sóc và công thức sản phẩm khác nhau. Để xác định loại da, hãy rửa mặt bằng sữa rửa mặt dịu nhẹ và chờ 30 phút mà không thoa bất kỳ sản phẩm nào.

5 bước thiết yếu hằng ngày:
1. Làm sạch: Loại bỏ bụi bẩn, dầu thừa và lớp trang điểm bằng sữa rửa mặt dịu nhẹ phù hợp với loại da.
2. Cân bằng da: Cân bằng độ pH của da và giúp da hấp thụ tốt hơn các sản phẩm tiếp theo.
3. Điều trị: Thoa serum hoặc sản phẩm điều trị nhắm vào các vấn đề cụ thể như mụn, lão hóa hoặc thâm nám.
4. Dưỡng ẩm: Khóa ẩm và tạo hàng rào bảo vệ để da luôn khỏe mạnh, mềm mịn.
5. Chống nắng: Thoa SPF 30 trở lên mỗi sáng để bảo vệ da khỏi tia cực tím và lão hóa sớm.

Những sai lầm thường gặp cần tránh:
Nhiều người mắc sai lầm khi dùng quá nhiều sản phẩm hoặc thay đổi chu trình quá thường xuyên. Da cần 4-6 tuần để thích nghi và phát huy kết quả rõ rệt. Đừng tẩy tế bào chết quá mức gây tổn thương hàng rào bảo vệ.`,
    category: 'Chăm sóc da',
    author: 'Dr. Nguyen',
    readTime: 'Đọc 8 phút',
    date: '15 tháng 10, 2026',
    isFeatured: true,
    image: require('../assets/images/article_morning.png'),
    authorImage: require('../assets/images/author_sarah.png'),
  },
  {
    id: 'art_2',
    title: 'Top 5 serum phục hồi và làm sáng da hiệu quả nhất',
    summary: 'Khám phá các dòng serum Vitamin C và Niacinamide được chuyên gia da liễu khuyên dùng.',
    content: `Serum là bước chứa nồng độ hoạt chất sinh học cao nhất trong chu trình dưỡng da, có kích thước phân tử nhỏ giúp thẩm thấu sâu xuống lớp biểu bì.

Tiêu chí chọn serum làm sáng và phục hồi an toàn:
Để mờ thâm mụn, đều màu da mà không gây châm chích hay kích ứng hàng rào ẩm, bác sĩ da liễu ưu tiên 3 nhóm hoạt chất nền tảng: Niacinamide (Vitamin B3 5%–10%), Vitamin C phái sinh ổn định (SAP/EAA hoặc L-AA pH chuẩn) và Panthenol B5 kết hợp rau má Centella.

Top 5 dòng serum nổi bật theo từng nhu cầu da:
1. The Ordinary Niacinamide 10% + Zinc 1%: Điều tiết bã nhờn, thu nhỏ lỗ chân lông và giảm thâm đỏ cho da dầu mụn.
2. La Roche-Posay Hyalu B5 Serum: Phục hồi hàng rào da yếu, cấp nước đa tầng nhờ Hyaluronic Acid kép và Vitamin B5.
3. Skin1004 Madagascar Centella Ampoule: 100% chiết xuất rau má làm dịu mẩn đỏ, phù hợp cả làn da rất nhạy cảm.
4. Klairs Freshly Juiced Vitamin Drop (5% Vitamin C): Dịu nhẹ cho người mới bắt đầu làm sáng da và mờ thâm sau mụn.
5. Paula's Choice C15 Super Booster: Công thức chống oxy hóa mạnh kết hợp Vitamin E & Ferulic Acid cho làn da xỉn màu, lão hóa sớm.

Lưu ý khi kết hợp serum trong ngày:
Nên dùng Vitamin C vào buổi sáng ngay trước kem chống nắng để nhân đôi hiệu quả chống tia UV, và dùng serum phục hồi B5/Centella vào buổi tối sau các bước treatment mạnh. Chỉ nên kết hợp tối đa 2 loại serum trong cùng một buổi để tránh bí da.`,
    category: 'Sản phẩm',
    author: 'Dr. Sarah Chen',
    readTime: 'Đọc 5 phút',
    date: '02 tháng 11, 2026',
    image: require('../assets/images/article_morning.png'),
    authorImage: require('../assets/images/author_sarah.png'),
  },
  {
    id: 'art_3',
    title: 'Chu trình buổi tối 6 bước cho làn da rạng rỡ khi thức dậy',
    summary: 'Tối ưu hóa khả năng tự phục hồi của làn da trong giấc ngủ sinh học.',
    content: `Từ 22h đến 2h sáng là khung giờ vàng để tế bào da tăng tốc tái tạo collagen và sửa chữa tổn thương do tia UV, bụi mịn tích tụ suốt ban ngày.

Vì sao chu trình buổi tối cần khác buổi sáng:
Ban ngày ưu tiên bảo vệ (chống oxy hóa + kem chống nắng), trong khi ban đêm tập trung làm sạch sâu lớp kem chống nắng/bã nhờn và đưa hoạt chất đặc trị vào da mà không lo nhạy cảm ánh sáng.

6 bước chuẩn y khoa vào buổi tối:
1. Tẩy trang (Micellar Water hoặc dầu tẩy trang): Hòa tan hoàn toàn kem chống nắng, bụi mịn PM2.5 và dầu thừa.
2. Sữa rửa mặt dịu nhẹ pH 5.5: Làm sạch sâu lỗ chân lông mà không lấy đi lớp màng lipid tự nhiên.
3. Toner cân bằng không cồn: Cấp ẩm tức thì và đưa pH da về trạng thái lý tưởng trước khi thoa hoạt chất.
4. Hoạt chất đặc trị (BHA 2% hoặc Retinol 0.3%–0.5%): Dùng cách ngày, không chồng hai hoạt chất mạnh trong cùng một đêm.
5. Kem dưỡng phục hồi (B5 / Ceramide): Khóa ẩm và giảm thiểu nguy cơ bong tróc, khô căng khi ngủ phòng máy lạnh.
6. Dưỡng môi & vùng mắt: Bảo vệ các vùng da mỏng dễ xuất hiện nếp nhăn sớm.

Mẹo nhỏ để thấy kết quả rõ sau 4 tuần:
Thoa dưỡng da xong ít nhất 20 phút trước khi nằm ngủ để sản phẩm thẩm thấu hết, thay vỏ gối 1–2 lần/tuần và duy trì ngủ đủ 7–8 tiếng mỗi đêm.`,
    category: 'Chu trình',
    author: 'James Wilson',
    readTime: 'Đọc 6 phút',
    date: '28 tháng 10, 2026',
    image: require('../assets/images/article_night.png'),
    authorImage: require('../assets/images/author_james.png'),
  },
  {
    id: 'art_4',
    title: 'Niacinamide và Hyaluronic Acid: Cặp đôi vàng cho hàng rào ẩm',
    summary: 'Bí quyết cấp ẩm sâu và củng cố màng lipid da chống chọi ô nhiễm.',
    content: `Nếu da bạn vừa bóng dầu vùng chữ T lại vừa khô căng bong tróc hai bên má, đó là dấu hiệu điển hình của làn da thiếu nước và suy yếu hàng rào bảo vệ.

Cơ chế hiệp đồng của bộ đôi Niacinamide + Hyaluronic Acid:
Hyaluronic Acid (HA) hoạt động như miếng bọt biển hút và giữ lượng nước gấp 1.000 lần trọng lượng của nó, giúp bề mặt da căng mọng ngay lập tức. Trong khi đó, Niacinamide (Vitamin B3) kích thích da tự tổng hợp Ceramide nội sinh, làm khít hàng rào lipid để lượng nước mà HA hút vào không bị bốc hơi ngược.

Thứ tự thoa chuẩn để không bị vón cục:
1. Làm ẩm bề mặt da sau bước rửa mặt hoặc xịt khoáng/toner.
2. Thoa Hyaluronic Acid trước khi da còn hơi ẩm (không thoa HA lên da khô hoàn toàn trong phòng điều hòa).
3. Chờ 30–60 giây rồi thoa tiếp Niacinamide nồng độ 4%–10%.
4. Khóa lại bằng gel hoặc kem dưỡng ẩm dịu nhẹ phù hợp loại da.

Ai nên ưu tiên bộ đôi này:
Hầu hết mọi loại da đều dùng được sáng và tối — đặc biệt hiệu quả cho da dầu thiếu nước, da đang phục hồi sau mụn viêm, hoặc da mới làm quen với BHA/Retinol cần nền da khỏe vững.`,
    category: 'Thành phần',
    author: 'Dr. Sarah Chen',
    readTime: 'Đọc 4 phút',
    date: '12 tháng 10, 2026',
    image: require('../assets/images/article_morning.png'),
    authorImage: require('../assets/images/author_sarah.png'),
  }
];

export const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'msg_1',
    text: 'Chào bạn! Mình là Trợ lý Chăm sóc Da AI PureSkin 🌸 Mình đã đồng bộ hồ sơ làn da của bạn. Bạn muốn tư vấn vấn đề gì hôm nay?',
    sender: 'ai',
    timestamp: '09:15',
    options: ['Kem chống nắng nào tốt?', 'Cách giảm mụn ẩn?', 'Xem chu trình đề xuất'],
  },
  {
    id: 'msg_2',
    text: 'Tôi có nên kết hợp Retinol và Vitamin C cùng lúc không?',
    sender: 'user',
    timestamp: '09:16',
  },
  {
    id: 'msg_3',
    text: 'Câu hỏi rất hay! Để tránh kích ứng và đạt hiệu quả tối đa, bạn KHÔNG NÊN thoa chung Retinol và Vitamin C trong cùng một thời điểm.',
    sender: 'ai',
    timestamp: '09:16',
    bulletPoints: [
      'Buổi sáng: Dùng Serum Vitamin C + Kem chống nắng (tăng khả năng chống tia UV)',
      'Buổi tối: Dùng Retinol trên da khô + Kem dưỡng phục hồi B5',
      'Nếu mới bắt đầu: Dùng Retinol cách ngày (2-3 lần/tuần) để da thích nghi',
    ]
  }
];

export const PROGRESS_HISTORY = [
  { day: 'Ngày 1', score: 68 },
  { day: 'Ngày 5', score: 70 },
  { day: 'Ngày 10', score: 71 },
  { day: 'Ngày 15', score: 74 },
  { day: 'Ngày 20', score: 72 },
  { day: 'Ngày 25', score: 79 },
  { day: 'Ngày 30', score: 82 },
];
