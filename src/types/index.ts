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
  activeIngredients?: Array<{ name: string; percentage: string; note: string }>;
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
  skinCondition: 'Căng' | 'Da thường' | 'Kích ứng' | 'Dầu thừa' | 'Khô ráp';
  note: string;
  waterIntake: number; // liters
  sleepHours: number;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'ai' | 'user';
  timestamp: string;
  options?: string[];
  bulletPoints?: string[];
  recommendedProducts?: ProductItem[];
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
