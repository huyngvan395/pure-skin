export type AdminRoute = 'overview' | 'users' | 'ai_monitoring' | 'content' | 'settings';

export type AccountStatus = 'Hoạt động' | 'Tạm khóa' | 'Chưa kích hoạt';
export type AiLogStatus = 'Thành công' | 'Đang xử lý' | 'Cảnh báo' | 'Lỗi AI';
export type QuizGroupKey = 'skin_type' | 'main_concern' | 'sensitivity' | 'lifestyle' | 'goals';
export type CatalogCategory = 'skincare' | 'sunscreen' | 'makeup';
export type AdminRole = 'Admin' | 'Content Ops' | 'System Ops';

export interface AdminSessionUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  initials: string;
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  email: string;
  skinType: string;
  sensitivity: string;
  concerns: string[];
  goals: string;
  lifestyle: string[];
  location: string;
  joinedDate: string;
  accountStatus: AccountStatus;
  scanCount: number;
  journalCount: number;
  latestScore: number | null;
  createdAt: string;
}

export interface AdminSkinScanRecord {
  id: string;
  shortCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  overallScore: number;
  statusText: string;
  detectedSkinType: string;
  detectedConcerns: string[];
  aiInsight: string;
  aiModel: string;
  aiLatencyMs: number;
  aiConfidence: number;
  aiStatus: AiLogStatus;
  aiErrorMessage?: string | null;
  metrics: {
    hydration: number;
    uvDamage: number;
    elasticity: number;
    pores: number;
    wrinkles: number;
    redness: number;
    pigmentation: number;
  };
  createdAt: string;
}

export interface AdminJournalRecord {
  id: string;
  userId: string;
  entryDate: string;
  skinCondition: string;
  note: string;
  waterIntake: number;
  sleepHours: number;
  createdAt: string;
}

export interface AdminUserDetailPayload {
  user: AdminUserRecord;
  scans: AdminSkinScanRecord[];
  journals: AdminJournalRecord[];
  routineCount: number;
}

export interface TrendPoint {
  label: string;
  dateKey: string;
  scans: number;
  newUsers: number;
}

export interface DistributionSlice {
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface OverviewStatsPayload {
  totalUsers: number;
  newUsersThisWeek: number;
  activeUsers7d: number;
  activeUsersPercent: number;
  scansToday: number;
  avgScoreToday: number;
  aiSuccessRate: number;
  avgLatencySec: number;
  errorRatePercent: number;
  trend7d: TrendPoint[];
  trend30d: TrendPoint[];
  skinDistribution: DistributionSlice[];
  topConcerns: DistributionSlice[];
  recentScans: AdminSkinScanRecord[];
}

export interface AiMonitoringPayload {
  totalCalls30d: number;
  visionCalls30d: number;
  chatCalls30d: number;
  avgLatencySec: number;
  p95LatencySec: number;
  errorRatePercent: number;
  errorCount: number;
  warningOrErrorCount: number;
  warningCount: number;
  hourlyBuckets: { hourLabel: string; count: number; avgLatencySec: number }[];
  sevenMetricAverages: {
    hydration: number;
    pigmentation: number;
    wrinkles: number;
    elasticity: number;
    redness: number;
    pores: number;
    uvDamage: number;
  };
  scans: AdminSkinScanRecord[];
}

export interface AdminQuizOption {
  id: string;
  groupKey: QuizGroupKey;
  code: string;
  title: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  usagePercent?: number;
}

export interface AdminCatalogProduct {
  id: string;
  code: string;
  name: string;
  brand: string;
  category: CatalogCategory;
  stepType: string;
  price: string;
  ewgScore: number;
  activeIngredients: string[];
  suitableFor: string;
  isActive: boolean;
}

export interface AdminSystemSettings {
  id: string;
  aiModel: string;
  fallbackMode: string;
  dailyScanLimit: number;
  apiTimeoutSec: number;
  autoGenerateRoutine: boolean;
  sensitiveFilterEnabled: boolean;
  autoErrorLogging: boolean;
  minImageConfidence: number;
  errorRateThreshold: number;
  updatedBy: string;
  updatedAt: string;
}

export interface AdminStaffAccount {
  id: string;
  authUserId?: string | null;
  fullName: string;
  email: string;
  role: AdminRole;
  scopeDesc: string;
  status: 'active' | 'locked';
  isActive: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  actorName: string;
  actionText: string;
  targetType: string;
  createdAt: string;
}

export interface ServiceHealthItem {
  id: string;
  name: string;
  detail: string;
  metric: string;
  healthy: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
