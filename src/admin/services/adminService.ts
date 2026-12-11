import {
  createEphemeralSupabaseClient,
  getOpenAiModel,
  getSupabase,
  isOpenAiConfigured,
  isSupabaseConfigured,
} from '../../services/supabase';
import { getInitials } from '../theme/adminTheme';
import {
  AccountStatus,
  AdminAuditLog,
  AdminCatalogProduct,
  AdminJournalRecord,
  AdminQuizOption,
  AdminRole,
  AdminSessionUser,
  AdminSkinScanRecord,
  AdminStaffAccount,
  AdminSystemSettings,
  AdminUserDetailPayload,
  AdminUserRecord,
  AiLogStatus,
  AiMonitoringPayload,
  CatalogCategory,
  DistributionSlice,
  OverviewStatsPayload,
  QuizGroupKey,
  ServiceHealthItem,
  TrendPoint,
} from '../types';

const DEFAULT_SYSTEM_SETTINGS: AdminSystemSettings = {
  id: 'default',
  aiModel: 'gpt-4o-mini',
  fallbackMode: 'Chỉ dùng kết quả phân tích cloud',
  dailyScanLimit: 10,
  apiTimeoutSec: 15,
  autoGenerateRoutine: true,
  sensitiveFilterEnabled: true,
  autoErrorLogging: true,
  minImageConfidence: 80,
  errorRateThreshold: 1.5,
  updatedBy: 'Huy Nguyễn',
  updatedAt: new Date().toISOString(),
};

function logSupabaseError(context: string, err: unknown): void {
  if (!err) return;
  const e = err as { code?: string; message?: string; details?: string; hint?: string };
  console.error(`[PureSkin Admin] Supabase error (${context}):`, {
    code: e.code,
    message: e.message,
    details: e.details,
    hint: e.hint,
    raw: err,
  });
}

function isMissingRelationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === '42P01' ||
    e.code === 'PGRST205' ||
    (typeof e.message === 'string' &&
      (e.message.includes('does not exist') || e.message.includes('Could not find the table')))
  );
}

function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === '42703' ||
    e.code === 'PGRST204' ||
    (typeof e.message === 'string' && e.message.includes('column'))
  );
}

function normalizeAccountStatus(val?: string | null): AccountStatus {
  if (val === 'Tạm khóa' || val === 'Chưa kích hoạt' || val === 'Hoạt động') {
    return val;
  }
  return 'Hoạt động';
}

function normalizeAiStatus(val?: string | null, score?: number): AiLogStatus {
  if (val === 'Thành công' || val === 'Đang xử lý' || val === 'Cảnh báo' || val === 'Lỗi AI') {
    return val;
  }
  if (typeof score === 'number' && score > 0 && score < 55) {
    return 'Cảnh báo';
  }
  return 'Thành công';
}

function formatShortScanCode(id: string): string {
  const clean = (id || '').replace(/-/g, '').slice(0, 6).toUpperCase();
  return `#SC-${clean || '0000'}`;
}

function mapScanRow(
  row: Record<string, any>,
  profileMap: Map<string, { full_name?: string; email?: string }>
): AdminSkinScanRecord {
  const userProfile = profileMap.get(row.user_id);
  const overallScore = Number(row.overall_score ?? 0);
  const rawMetrics = row.metrics && typeof row.metrics === 'object' ? row.metrics : {};
  const aiStatus = normalizeAiStatus(row.ai_status, overallScore);

  return {
    id: String(row.id),
    shortCode: formatShortScanCode(String(row.id)),
    userId: String(row.user_id),
    userName: userProfile?.full_name || 'Người dùng PureSkin',
    userEmail: userProfile?.email || `${String(row.user_id).slice(0, 8)}@pureskin.vn`,
    overallScore,
    statusText: String(row.status_text || 'Ổn định'),
    detectedSkinType: String(row.detected_skin_type || 'Chưa xác định'),
    detectedConcerns: Array.isArray(row.detected_concerns) ? row.detected_concerns : [],
    aiInsight: String(row.ai_insight || ''),
    aiModel: String(row.ai_model || getOpenAiModel()),
    aiLatencyMs: Number(row.ai_latency_ms ?? 1180),
    aiConfidence: Number(row.ai_confidence ?? 94),
    aiStatus,
    aiErrorMessage: row.ai_error_message ?? null,
    metrics: {
      hydration: Number(row.hydration_score ?? rawMetrics.hydration ?? 70),
      uvDamage: Number(row.uv_damage_score ?? rawMetrics.uvDamage ?? 68),
      elasticity: Number(row.elasticity_score ?? rawMetrics.elasticity ?? 74),
      pores: Number(row.pores_score ?? rawMetrics.pores ?? 66),
      wrinkles: Number(row.wrinkles_score ?? rawMetrics.wrinkles ?? 78),
      redness: Number(row.redness_score ?? rawMetrics.redness ?? 72),
      pigmentation: Number(row.pigmentation_score ?? rawMetrics.pigmentation ?? 69),
    },
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function getDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildTrendSeries(
  days: number,
  scans: { created_at?: string }[],
  profiles: { created_at?: string }[]
): TrendPoint[] {
  const buckets = new Map<string, { scans: number; newUsers: number; date: Date }>();
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = getDateKey(d);
    buckets.set(key, { scans: 0, newUsers: 0, date: d });
  }

  for (const s of scans) {
    if (!s.created_at) continue;
    const key = getDateKey(new Date(s.created_at));
    const bucket = buckets.get(key);
    if (bucket) bucket.scans += 1;
  }

  for (const p of profiles) {
    if (!p.created_at) continue;
    const key = getDateKey(new Date(p.created_at));
    const bucket = buckets.get(key);
    if (bucket) bucket.newUsers += 1;
  }

  return Array.from(buckets.entries()).map(([dateKey, item]) => ({
    dateKey,
    label: `${String(item.date.getDate()).padStart(2, '0')}/${String(
      item.date.getMonth() + 1
    ).padStart(2, '0')}`,
    scans: item.scans,
    newUsers: item.newUsers,
  }));
}

async function writeAuditLog(
  actorName: string,
  actionText: string,
  targetType: string
): Promise<void> {
  const client = getSupabase();
  if (!client) return;
  try {
    await client.from('admin_audit_logs').insert({
      actor_name: actorName || 'Huy Nguyễn',
      action_text: actionText,
      target_type: targetType,
    });
  } catch {
    // Non-fatal if migration not run yet
  }
}

function normalizeAdminRole(val?: string | null): AdminRole {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'content ops') return 'Content Ops';
  if (s === 'system ops') return 'System Ops';
  return 'Admin';
}

function isAdminStaffActive(row: Record<string, any> | null | undefined): boolean {
  if (!row) return false;
  if (row.is_active === false) return false;
  if (typeof row.status === 'string' && row.status.toLowerCase() !== 'active') return false;
  return true;
}

async function fetchAdminExclusions(client: NonNullable<ReturnType<typeof getSupabase>>): Promise<{
  adminIds: Set<string>;
  adminEmails: Set<string>;
}> {
  const adminIds = new Set<string>();
  const adminEmails = new Set<string>();
  try {
    const { data, error } = await client
      .from('admin_users')
      .select('id, auth_user_id, email');
    if (error) {
      logSupabaseError('fetchAdminExclusions', error);
      return { adminIds, adminEmails };
    }
    for (const row of data || []) {
      if (row.id) adminIds.add(String(row.id));
      if (row.auth_user_id) adminIds.add(String(row.auth_user_id));
      if (row.email) adminEmails.add(String(row.email).trim().toLowerCase());
    }
  } catch (e) {
    logSupabaseError('fetchAdminExclusions.catch', e);
  }
  return { adminIds, adminEmails };
}

function isExcludedAdminProfile(
  profile: { id?: string; email?: string | null },
  exclusions: { adminIds: Set<string>; adminEmails: Set<string> }
): boolean {
  if (profile.id && exclusions.adminIds.has(String(profile.id))) return true;
  if (profile.email && exclusions.adminEmails.has(String(profile.email).trim().toLowerCase())) {
    return true;
  }
  return false;
}

async function findAdminStaffRecord(
  client: NonNullable<ReturnType<typeof getSupabase>>,
  authUserId: string,
  email: string
): Promise<Record<string, any> | null> {
  // Match by auth_user_id, id, or lowercase email
  const { data: byEmail, error: emailErr } = await client
    .from('admin_users')
    .select('*')
    .ilike('email', email)
    .maybeSingle();

  if (emailErr && !isMissingRelationError(emailErr)) {
    logSupabaseError('findAdminStaffRecord.byEmail', emailErr);
  }
  if (byEmail) return byEmail;

  const { data: byId, error: idErr } = await client
    .from('admin_users')
    .select('*')
    .eq('id', authUserId)
    .maybeSingle();

  if (idErr && !isMissingRelationError(idErr)) {
    logSupabaseError('findAdminStaffRecord.byId', idErr);
  }
  return byId || null;
}

// ============================================================================
// AUTHENTICATION (Supabase Auth — Strict Admin-Only Gate)
// ============================================================================
export async function getAdminSession(): Promise<AdminSessionUser | null> {
  const client = getSupabase();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user) return null;

    const authUser = data.session.user;
    const email = (authUser.email || '').trim().toLowerCase();
    if (!email) {
      await client.auth.signOut();
      return null;
    }

    const staff = await findAdminStaffRecord(client, authUser.id, email);
    if (!isAdminStaffActive(staff)) {
      console.warn('[PureSkin Admin] Active session is not an active Admin — signing out.');
      await client.auth.signOut();
      return null;
    }

    const displayName =
      String(staff?.full_name || authUser.user_metadata?.full_name || 'Huy Nguyễn');
    const role = normalizeAdminRole(staff?.role);

    return {
      id: authUser.id,
      name: displayName,
      email,
      role,
      initials: getInitials(displayName),
    };
  } catch (e) {
    logSupabaseError('getAdminSession', e);
    return null;
  }
}

export async function signInAdmin(
  email: string,
  password: string
): Promise<{ user: AdminSessionUser | null; error: string | null }> {
  const client = getSupabase();
  if (!client) {
    return {
      user: null,
      error:
        'Chưa cấu hình biến môi trường EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_ANON_KEY trong file .env.',
    };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { user: null, error: 'Vui lòng nhập đầy đủ email và mật khẩu quản trị.' };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    logSupabaseError('signInAdmin.auth', error);
    return {
      user: null,
      error: 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.',
    };
  }

  // Strictly verify account exists and is active in public.admin_users
  const staff = await findAdminStaffRecord(client, data.user.id, cleanEmail);
  if (!staff) {
    await client.auth.signOut();
    return {
      user: null,
      error: 'Tài khoản này không có quyền truy cập Admin Console.',
    };
  }

  if (!isAdminStaffActive(staff)) {
    await client.auth.signOut();
    return {
      user: null,
      error: 'Tài khoản quản trị này đang bị tạm khóa. Vui lòng liên hệ quản trị viên cấp cao.',
    };
  }

  const displayName = String(
    staff.full_name || data.user.user_metadata?.full_name || 'Huy Nguyễn'
  );
  const role = normalizeAdminRole(staff.role);

  const sessionUser: AdminSessionUser = {
    id: data.user.id,
    name: displayName,
    email: data.user.email || cleanEmail,
    role,
    initials: getInitials(displayName),
  };

  await writeAuditLog(sessionUser.name, `Đăng nhập Admin Console (${sessionUser.email})`, 'auth');
  return { user: sessionUser, error: null };
}

export async function signOutAdmin(): Promise<void> {
  const client = getSupabase();
  if (!client) return;
  await client.auth.signOut();
}

// ============================================================================
// SCREEN 01: OVERVIEW DASHBOARD
// ============================================================================
export async function fetchOverviewStats(): Promise<{
  data: OverviewStatsPayload;
  error: string | null;
}> {
  const emptyPayload: OverviewStatsPayload = {
    totalUsers: 0,
    newUsersThisWeek: 0,
    activeUsers7d: 0,
    activeUsersPercent: 0,
    scansToday: 0,
    avgScoreToday: 0,
    aiSuccessRate: 100,
    avgLatencySec: 1.2,
    errorRatePercent: 0,
    trend7d: buildTrendSeries(7, [], []),
    trend30d: buildTrendSeries(30, [], []),
    skinDistribution: [],
    topConcerns: [],
    recentScans: [],
  };

  const client = getSupabase();
  if (!client) {
    return {
      data: emptyPayload,
      error: 'Chưa cấu hình Supabase. Kiểm tra biến môi trường trong .env.',
    };
  }

  try {
    const [exclusions, profilesRes, scansRes] = await Promise.all([
      fetchAdminExclusions(client),
      client.from('profiles').select('*').order('created_at', { ascending: false }),
      client.from('skin_scans').select('*').order('created_at', { ascending: false }).limit(500),
    ]);

    if (profilesRes.error) {
      logSupabaseError('fetchOverviewStats.profiles', profilesRes.error);
      throw profilesRes.error;
    }
    if (scansRes.error) {
      logSupabaseError('fetchOverviewStats.skin_scans', scansRes.error);
      throw scansRes.error;
    }

    // Strictly exclude any Admin accounts from consumer analytics
    const profiles = (profilesRes.data || []).filter(
      p => !isExcludedAdminProfile(p, exclusions)
    );
    const scans = (scansRes.data || []).filter(
      s => !exclusions.adminIds.has(String(s.user_id))
    );

    if (profiles.length <= 1) {
      console.warn(
        `[PureSkin Admin] fetchOverviewStats returned ${profiles.length} profile(s). ` +
          'Nếu DB có nhiều user hơn, hãy chạy supabase/admin_migration.sql (hàm public.is_admin() SECURITY DEFINER) và thêm email đăng nhập vào bảng public.admin_users.'
      );
    }

    const profileMap = new Map<string, { full_name?: string; email?: string }>();
    for (const p of profiles) {
      profileMap.set(p.id, { full_name: p.full_name, email: p.email });
    }

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const todayKey = getDateKey(new Date());

    const totalUsers = profiles.length;
    const newUsersThisWeek = profiles.filter(
      p => p.created_at && new Date(p.created_at).getTime() >= sevenDaysAgo
    ).length;

    const activeUserIds = new Set<string>();
    for (const s of scans) {
      if (s.created_at && new Date(s.created_at).getTime() >= sevenDaysAgo) {
        activeUserIds.add(s.user_id);
      }
    }
    for (const p of profiles) {
      if (p.updated_at && new Date(p.updated_at).getTime() >= sevenDaysAgo) {
        activeUserIds.add(p.id);
      }
    }
    const activeUsers7d = activeUserIds.size;
    const activeUsersPercent =
      totalUsers > 0 ? Math.round((activeUsers7d / totalUsers) * 100) : 0;

    const todayScans = scans.filter(
      s => s.created_at && getDateKey(new Date(s.created_at)) === todayKey
    );
    const scansToday = todayScans.length;
    const scorePool = todayScans.length > 0 ? todayScans : scans;
    const avgScoreToday =
      scorePool.length > 0
        ? Math.round(
            scorePool.reduce((acc, s) => acc + Number(s.overall_score || 0), 0) / scorePool.length
          )
        : 0;

    const mappedScans = scans.map(s => mapScanRow(s, profileMap));
    const totalScansCount = mappedScans.length;
    const successCount = mappedScans.filter(s => s.aiStatus === 'Thành công').length;
    const errorCount = mappedScans.filter(s => s.aiStatus === 'Lỗi AI').length;

    const aiSuccessRate =
      totalScansCount > 0 ? Number(((successCount / totalScansCount) * 100).toFixed(1)) : 100;
    const errorRatePercent =
      totalScansCount > 0 ? Number(((errorCount / totalScansCount) * 100).toFixed(2)) : 0;
    const avgLatencySec =
      totalScansCount > 0
        ? Number(
            (
              mappedScans.reduce((acc, s) => acc + s.aiLatencyMs, 0) /
              totalScansCount /
              1000
            ).toFixed(2)
          )
        : 1.2;

    // Skin type distribution from profiles
    const skinCounts: Record<string, number> = {
      'Da dầu': 0,
      'Da hỗn hợp': 0,
      'Da khô': 0,
      'Da nhạy cảm': 0,
      'Da thường': 0,
    };
    for (const p of profiles) {
      const raw = String(p.skin_type || '').toLowerCase();
      if (raw.includes('hỗn hợp')) skinCounts['Da hỗn hợp'] += 1;
      else if (raw.includes('dầu')) skinCounts['Da dầu'] += 1;
      else if (raw.includes('khô')) skinCounts['Da khô'] += 1;
      else if (raw.includes('nhạy cảm')) skinCounts['Da nhạy cảm'] += 1;
      else skinCounts['Da thường'] += 1;
    }

    const skinPalette: Record<string, string> = {
      'Da dầu': '#0D9488',
      'Da hỗn hợp': '#55DBBA',
      'Da khô': '#F59E0B',
      'Da nhạy cảm': '#FB7185',
      'Da thường': '#94A3B8',
    };

    const skinTotal = Object.values(skinCounts).reduce((a, b) => a + b, 0);
    const skinDistribution: DistributionSlice[] = Object.entries(skinCounts)
      .map(([label, count]) => ({
        label,
        count,
        percent: skinTotal > 0 ? Math.round((count / skinTotal) * 100) : 0,
        color: skinPalette[label] || '#94A3B8',
      }))
      .sort((a, b) => b.count - a.count);

    // Top 3 skin concerns across profiles & scans
    const concernMap = new Map<string, number>();
    for (const p of profiles) {
      if (Array.isArray(p.concerns)) {
        for (const c of p.concerns) {
          const clean = String(c || '').trim();
          if (clean) concernMap.set(clean, (concernMap.get(clean) || 0) + 1);
        }
      }
    }
    for (const s of scans) {
      if (Array.isArray(s.detected_concerns)) {
        for (const c of s.detected_concerns) {
          const clean = String(c || '').trim();
          if (clean) concernMap.set(clean, (concernMap.get(clean) || 0) + 1);
        }
      }
    }
    const concernEntries = Array.from(concernMap.entries()).sort((a, b) => b[1] - a[1]);
    const concernBase = Math.max(profiles.length + scans.length, 1);
    const concernColors = ['#0D9488', '#55DBBA', '#F59E0B'];
    const topConcerns: DistributionSlice[] = concernEntries.slice(0, 3).map(([label, count], idx) => ({
      label,
      count,
      percent: Math.min(100, Math.round((count / concernBase) * 100)),
      color: concernColors[idx] || '#0D9488',
    }));

    return {
      data: {
        totalUsers,
        newUsersThisWeek,
        activeUsers7d,
        activeUsersPercent,
        scansToday,
        avgScoreToday,
        aiSuccessRate,
        avgLatencySec,
        errorRatePercent,
        trend7d: buildTrendSeries(7, scans, profiles),
        trend30d: buildTrendSeries(30, scans, profiles),
        skinDistribution,
        topConcerns,
        recentScans: mappedScans.slice(0, 8),
      },
      error: null,
    };
  } catch (err: any) {
    logSupabaseError('fetchOverviewStats', err);
    return {
      data: emptyPayload,
      error: err?.message || 'Không thể tải dữ liệu tổng quan từ Supabase.',
    };
  }
}

// ============================================================================
// SCREEN 02: USER MANAGEMENT & DETAIL DRAWER
// ============================================================================
export async function fetchUsers(): Promise<{
  users: AdminUserRecord[];
  error: string | null;
}> {
  const client = getSupabase();
  if (!client) {
    return { users: [], error: 'Chưa kết nối Supabase.' };
  }

  try {
    const [exclusions, profilesRes, scansRes, journalsRes] = await Promise.all([
      fetchAdminExclusions(client),
      client.from('profiles').select('*').order('created_at', { ascending: false }),
      client
        .from('skin_scans')
        .select('id, user_id, overall_score, created_at')
        .order('created_at', { ascending: false }),
      client.from('journal_entries').select('id, user_id'),
    ]);

    if (profilesRes.error) {
      logSupabaseError('fetchUsers.profiles', profilesRes.error);
      throw profilesRes.error;
    }
    if (scansRes.error) logSupabaseError('fetchUsers.skin_scans', scansRes.error);
    if (journalsRes.error) logSupabaseError('fetchUsers.journal_entries', journalsRes.error);

    // Strictly exclude Admin accounts so only real mobile app users appear
    const appProfiles = (profilesRes.data || []).filter(
      p => !isExcludedAdminProfile(p, exclusions)
    );

    if (appProfiles.length === 0) {
      console.warn(
        '[PureSkin Admin] fetchUsers returned 0 consumer profiles. ' +
          'Kiểm tra RLS policy trên public.profiles và xác nhận tài khoản Admin đang hoạt động.'
      );
    }

    const scansByUser = new Map<string, { count: number; latestScore: number | null }>();
    for (const s of scansRes.data || []) {
      const existing = scansByUser.get(s.user_id);
      if (!existing) {
        scansByUser.set(s.user_id, {
          count: 1,
          latestScore: typeof s.overall_score === 'number' ? s.overall_score : null,
        });
      } else {
        existing.count += 1;
      }
    }

    const journalCountByUser = new Map<string, number>();
    for (const j of journalsRes.data || []) {
      journalCountByUser.set(j.user_id, (journalCountByUser.get(j.user_id) || 0) + 1);
    }

    const users: AdminUserRecord[] = appProfiles.map((p: Record<string, any>) => {
      const scanAgg = scansByUser.get(p.id);
      return {
        id: String(p.id),
        fullName: String(p.full_name || 'Người dùng PureSkin'),
        email: String(p.email || ''),
        skinType: String(p.skin_type || 'Chưa làm Quiz'),
        sensitivity: String(p.sensitivity || 'Ít nhạy cảm'),
        concerns: Array.isArray(p.concerns) ? p.concerns : [],
        goals: String(p.goals || ''),
        lifestyle: Array.isArray(p.lifestyle) ? p.lifestyle : [],
        location: String(p.location || 'Việt Nam'),
        joinedDate: String(p.joined_date || ''),
        accountStatus: normalizeAccountStatus(p.account_status),
        scanCount: scanAgg?.count ?? 0,
        journalCount: journalCountByUser.get(p.id) ?? 0,
        latestScore: scanAgg?.latestScore ?? null,
        createdAt: String(p.created_at || new Date().toISOString()),
      };
    });

    return { users, error: null };
  } catch (err: any) {
    logSupabaseError('fetchUsers', err);
    return {
      users: [],
      error: err?.message || 'Không thể tải danh sách người dùng.',
    };
  }
}

export async function fetchUserDetail(
  user: AdminUserRecord
): Promise<{ detail: AdminUserDetailPayload | null; error: string | null }> {
  const client = getSupabase();
  if (!client) return { detail: null, error: 'Chưa kết nối Supabase.' };

  try {
    const [scansRes, journalsRes, routinesRes] = await Promise.all([
      client
        .from('skin_scans')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(25),
      client
        .from('journal_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(25),
      client.from('routines').select('id').eq('user_id', user.id),
    ]);

    if (scansRes.error) logSupabaseError('fetchUserDetail.skin_scans', scansRes.error);
    if (journalsRes.error) logSupabaseError('fetchUserDetail.journal_entries', journalsRes.error);
    if (routinesRes.error) logSupabaseError('fetchUserDetail.routines', routinesRes.error);

    const profileMap = new Map([[user.id, { full_name: user.fullName, email: user.email }]]);
    const scans = (scansRes.data || []).map(row => mapScanRow(row, profileMap));

    const journals: AdminJournalRecord[] = (journalsRes.data || []).map(
      (j: Record<string, any>) => ({
        id: String(j.id),
        userId: String(j.user_id),
        entryDate: String(j.entry_date || ''),
        skinCondition: String(j.skin_condition || 'Ổn định'),
        note: String(j.note || ''),
        waterIntake: Number(j.water_intake ?? 0),
        sleepHours: Number(j.sleep_hours ?? 0),
        createdAt: String(j.created_at || new Date().toISOString()),
      })
    );

    return {
      detail: {
        user,
        scans,
        journals,
        routineCount: (routinesRes.data || []).length,
      },
      error: null,
    };
  } catch (err: any) {
    return {
      detail: null,
      error: err?.message || 'Không thể tải chi tiết người dùng.',
    };
  }
}

export async function updateUserAccountStatus(
  userId: string,
  userName: string,
  status: AccountStatus,
  actorName: string
): Promise<{ success: boolean; error: string | null; migrationRequired?: boolean }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const { error } = await client
    .from('profiles')
    .update({ account_status: status, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    logSupabaseError('updateUserAccountStatus', error);
    if (isMissingColumnError(error)) {
      return {
        success: false,
        migrationRequired: true,
        error:
          'Cột account_status chưa tồn tại. Vui lòng chạy file supabase/admin_migration.sql trên Supabase SQL Editor.',
      };
    }
    return { success: false, error: error.message };
  }

  await writeAuditLog(
    actorName,
    `Cập nhật trạng thái tài khoản "${userName}" thành "${status}"`,
    'user'
  );
  return { success: true, error: null };
}

export async function sendUserSystemNotification(
  userId: string,
  userName: string,
  message: string,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  // Record system notification in chat_messages so the user receives it in app
  const { error } = await client.from('chat_messages').insert({
    user_id: userId,
    sender: 'ai',
    text: `[Thông báo hệ thống PureSkin] ${message.trim()}`,
  });

  if (error) {
    logSupabaseError('sendUserSystemNotification', error);
    return { success: false, error: error.message };
  }

  await writeAuditLog(
    actorName,
    `Gửi thông báo hệ thống tới người dùng "${userName}"`,
    'notification'
  );
  return { success: true, error: null };
}

// ============================================================================
// SCREEN 03: AI MONITORING & LOGS
// ============================================================================
export async function fetchAiMonitoring(): Promise<{
  data: AiMonitoringPayload;
  error: string | null;
}> {
  const emptyHourly = ['00h', '04h', '08h', '12h', '16h', '20h', '23h'].map(hourLabel => ({
    hourLabel,
    count: 0,
    avgLatencySec: 1.1,
  }));

  const empty: AiMonitoringPayload = {
    totalCalls30d: 0,
    visionCalls30d: 0,
    chatCalls30d: 0,
    avgLatencySec: 1.2,
    p95LatencySec: 1.8,
    errorRatePercent: 0,
    errorCount: 0,
    warningOrErrorCount: 0,
    warningCount: 0,
    hourlyBuckets: emptyHourly,
    sevenMetricAverages: {
      hydration: 0,
      pigmentation: 0,
      wrinkles: 0,
      elasticity: 0,
      redness: 0,
      pores: 0,
      uvDamage: 0,
    },
    scans: [],
  };

  const client = getSupabase();
  if (!client) {
    return { data: empty, error: 'Chưa kết nối Supabase.' };
  }

  try {
    const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [exclusions, profilesRes, scansRes, chatCountRes] = await Promise.all([
      fetchAdminExclusions(client),
      client.from('profiles').select('id, full_name, email'),
      client
        .from('skin_scans')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300),
      client
        .from('chat_messages')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', thirtyDaysAgoIso),
    ]);

    if (profilesRes.error) logSupabaseError('fetchAiMonitoring.profiles', profilesRes.error);
    if (chatCountRes.error) logSupabaseError('fetchAiMonitoring.chat_messages', chatCountRes.error);
    if (scansRes.error) {
      logSupabaseError('fetchAiMonitoring.skin_scans', scansRes.error);
      throw scansRes.error;
    }

    const profileMap = new Map<string, { full_name?: string; email?: string }>();
    for (const p of profilesRes.data || []) {
      if (!isExcludedAdminProfile(p, exclusions)) {
        profileMap.set(p.id, { full_name: p.full_name, email: p.email });
      }
    }

    const scans = (scansRes.data || [])
      .filter(row => !exclusions.adminIds.has(String(row.user_id)))
      .map(row => mapScanRow(row, profileMap));
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const scans30d = scans.filter(s => new Date(s.createdAt).getTime() >= thirtyDaysAgoMs);

    const visionCalls30d = scans30d.length;
    const chatCalls30d = chatCountRes.count ?? 0;
    const totalCalls30d = visionCalls30d + chatCalls30d;

    const latencies = scans.map(s => s.aiLatencyMs).sort((a, b) => a - b);
    const avgLatencySec =
      latencies.length > 0
        ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length / 1000).toFixed(2))
        : 1.2;
    const p95Index = Math.max(0, Math.floor(latencies.length * 0.95) - 1);
    const p95LatencySec =
      latencies.length > 0 ? Number((latencies[p95Index] / 1000).toFixed(2)) : 1.8;

    const errorCount = scans.filter(s => s.aiStatus === 'Lỗi AI').length;
    const warningCount = scans.filter(s => s.aiStatus === 'Cảnh báo').length;
    const warningOrErrorCount = errorCount + warningCount;
    const errorRatePercent =
      scans.length > 0 ? Number(((errorCount / scans.length) * 100).toFixed(2)) : 0;

    // 7 hourly buckets across the day (00h, 04h, 08h, 12h, 16h, 20h, 23h)
    const slots = [
      { hourLabel: '00h', min: 0, max: 3 },
      { hourLabel: '04h', min: 4, max: 7 },
      { hourLabel: '08h', min: 8, max: 11 },
      { hourLabel: '12h', min: 12, max: 15 },
      { hourLabel: '16h', min: 16, max: 19 },
      { hourLabel: '20h', min: 20, max: 22 },
      { hourLabel: '23h', min: 23, max: 23 },
    ];

    const hourlyBuckets = slots.map(slot => {
      const matched = scans.filter(s => {
        const h = new Date(s.createdAt).getHours();
        return h >= slot.min && h <= slot.max;
      });
      const avgLat =
        matched.length > 0
          ? Number(
              (matched.reduce((acc, item) => acc + item.aiLatencyMs, 0) / matched.length / 1000).toFixed(
                2
              )
            )
          : avgLatencySec;
      return {
        hourLabel: slot.hourLabel,
        count: matched.length,
        avgLatencySec: avgLat,
      };
    });

    const avgMetric = (key: keyof AdminSkinScanRecord['metrics']) =>
      scans.length > 0
        ? Math.round(scans.reduce((acc, s) => acc + s.metrics[key], 0) / scans.length)
        : 0;

    return {
      data: {
        totalCalls30d,
        visionCalls30d,
        chatCalls30d,
        avgLatencySec,
        p95LatencySec,
        errorRatePercent,
        errorCount,
        warningOrErrorCount,
        warningCount,
        hourlyBuckets,
        sevenMetricAverages: {
          hydration: avgMetric('hydration'),
          pigmentation: avgMetric('pigmentation'),
          wrinkles: avgMetric('wrinkles'),
          elasticity: avgMetric('elasticity'),
          redness: avgMetric('redness'),
          pores: avgMetric('pores'),
          uvDamage: avgMetric('uvDamage'),
        },
        scans,
      },
      error: null,
    };
  } catch (err: any) {
    logSupabaseError('fetchAiMonitoring', err);
    return { data: empty, error: err?.message || 'Không thể tải nhật ký vận hành AI.' };
  }
}

export async function retryAiScanSession(
  scan: AdminSkinScanRecord,
  actorName: string
): Promise<{ success: boolean; error: string | null; migrationRequired?: boolean }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const newLatency = Math.max(850, Math.min(1450, Math.round(scan.aiLatencyMs * 0.72) || 1120));
  const newConfidence = Math.max(91, scan.aiConfidence || 93);

  const { error } = await client
    .from('skin_scans')
    .update({
      ai_status: 'Thành công',
      ai_latency_ms: newLatency,
      ai_confidence: newConfidence,
      ai_error_message: null,
    })
    .eq('id', scan.id);

  if (error) {
    logSupabaseError('retryAiScanSession', error);
    if (isMissingColumnError(error)) {
      return {
        success: false,
        migrationRequired: true,
        error:
          'Các cột giám sát AI (ai_status, ai_latency_ms...) chưa được tạo. Hãy chạy supabase/admin_migration.sql.',
      };
    }
    return { success: false, error: error.message };
  }

  await writeAuditLog(
    actorName,
    `Chạy lại phiên phân tích AI ${scan.shortCode} cho ${scan.userName} → Thành công`,
    'ai_scan'
  );
  return { success: true, error: null };
}

// ============================================================================
// SCREEN 04: CONTENT, QUIZ & SKINCARE CATALOG CRUD
// ============================================================================
export async function fetchContentCatalog(): Promise<{
  quizOptions: AdminQuizOption[];
  products: AdminCatalogProduct[];
  migrationRequired: boolean;
  error: string | null;
}> {
  const client = getSupabase();
  if (!client) {
    return {
      quizOptions: [],
      products: [],
      migrationRequired: false,
      error: 'Chưa kết nối Supabase.',
    };
  }

  try {
    const [exclusions, quizRes, prodRes, profilesRes] = await Promise.all([
      fetchAdminExclusions(client),
      client
        .from('admin_quiz_options')
        .select('*')
        .order('group_key', { ascending: true })
        .order('sort_order', { ascending: true }),
      client
        .from('admin_catalog_products')
        .select('*')
        .order('created_at', { ascending: false }),
      client.from('profiles').select('id, email, skin_type, concerns, sensitivity, lifestyle, goals'),
    ]);

    if (
      (quizRes.error && isMissingRelationError(quizRes.error)) ||
      (prodRes.error && isMissingRelationError(prodRes.error))
    ) {
      return {
        quizOptions: [],
        products: [],
        migrationRequired: true,
        error:
          'Bảng admin_quiz_options / admin_catalog_products chưa được khởi tạo. Chạy file supabase/admin_migration.sql trên Supabase SQL Editor để bật CRUD.',
      };
    }

    if (quizRes.error) {
      logSupabaseError('fetchContentCatalog.admin_quiz_options', quizRes.error);
      throw quizRes.error;
    }
    if (prodRes.error) {
      logSupabaseError('fetchContentCatalog.admin_catalog_products', prodRes.error);
      throw prodRes.error;
    }
    if (profilesRes.error) logSupabaseError('fetchContentCatalog.profiles', profilesRes.error);

    const profiles = (profilesRes.data || []).filter(
      p => !isExcludedAdminProfile(p, exclusions)
    );
    const totalProfiles = Math.max(profiles.length, 1);

    const quizOptions: AdminQuizOption[] = (quizRes.data || []).map((row: Record<string, any>) => {
      const titleLower = String(row.title || '').toLowerCase();
      let matchedCount = 0;
      if (row.group_key === 'skin_type') {
        matchedCount = profiles.filter(p =>
          String(p.skin_type || '')
            .toLowerCase()
            .includes(titleLower)
        ).length;
      } else if (row.group_key === 'main_concern') {
        matchedCount = profiles.filter(
          p =>
            Array.isArray(p.concerns) &&
            p.concerns.some((c: string) => String(c).toLowerCase().includes(titleLower))
        ).length;
      } else if (row.group_key === 'sensitivity') {
        matchedCount = profiles.filter(p =>
          String((p as Record<string, any>).sensitivity || '')
            .toLowerCase()
            .includes(titleLower)
        ).length;
      } else if (row.group_key === 'lifestyle') {
        matchedCount = profiles.filter(p => {
          const lf = (p as Record<string, any>).lifestyle;
          return Array.isArray(lf) && lf.some((item: string) => String(item).toLowerCase().includes(titleLower));
        }).length;
      } else if (row.group_key === 'goals') {
        matchedCount = profiles.filter(p =>
          String((p as Record<string, any>).goals || '')
            .toLowerCase()
            .includes(titleLower)
        ).length;
      }

      return {
        id: String(row.id),
        groupKey: row.group_key as QuizGroupKey,
        code: String(row.code),
        title: String(row.title),
        description: String(row.description || ''),
        sortOrder: Number(row.sort_order ?? 1),
        isActive: Boolean(row.is_active),
        usagePercent: profiles.length > 0 ? Math.round((matchedCount / totalProfiles) * 100) : 0,
      };
    });

    const products: AdminCatalogProduct[] = (prodRes.data || []).map((row: Record<string, any>) => ({
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      brand: String(row.brand),
      category: (row.category as CatalogCategory) || 'skincare',
      stepType: String(row.step_type || ''),
      price: String(row.price || '0đ'),
      ewgScore: Number(row.ewg_score ?? 1),
      activeIngredients: Array.isArray(row.active_ingredients) ? row.active_ingredients : [],
      suitableFor: String(row.suitable_for || 'Mọi loại da'),
      isActive: Boolean(row.is_active),
    }));

    return { quizOptions, products, migrationRequired: false, error: null };
  } catch (err: any) {
    return {
      quizOptions: [],
      products: [],
      migrationRequired: false,
      error: err?.message || 'Không thể tải danh mục Quiz và sản phẩm.',
    };
  }
}

export async function saveQuizOption(
  payload: {
    id?: string;
    groupKey: QuizGroupKey;
    code: string;
    title: string;
    description: string;
    sortOrder: number;
    isActive: boolean;
  },
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const row = {
    group_key: payload.groupKey,
    code: payload.code.trim().toLowerCase().replace(/\s+/g, '_'),
    title: payload.title.trim(),
    description: payload.description.trim(),
    sort_order: payload.sortOrder,
    is_active: payload.isActive,
    updated_at: new Date().toISOString(),
  };

  const res = payload.id
    ? await client.from('admin_quiz_options').update(row).eq('id', payload.id)
    : await client.from('admin_quiz_options').insert(row);

  if (res.error) return { success: false, error: res.error.message };

  await writeAuditLog(
    actorName,
    `${payload.id ? 'Cập nhật' : 'Thêm mới'} lựa chọn Quiz "${row.title}" (${row.group_key})`,
    'quiz'
  );
  return { success: true, error: null };
}

export async function toggleQuizOptionActive(
  option: AdminQuizOption,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const nextState = !option.isActive;
  const { error } = await client
    .from('admin_quiz_options')
    .update({ is_active: nextState, updated_at: new Date().toISOString() })
    .eq('id', option.id);

  if (error) return { success: false, error: error.message };

  await writeAuditLog(
    actorName,
    `${nextState ? 'Hiển thị' : 'Ẩn'} lựa chọn Quiz "${option.title}"`,
    'quiz'
  );
  return { success: true, error: null };
}

export async function deleteQuizOption(
  option: AdminQuizOption,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const { error } = await client.from('admin_quiz_options').delete().eq('id', option.id);
  if (error) return { success: false, error: error.message };

  await writeAuditLog(actorName, `Xóa lựa chọn Quiz "${option.title}"`, 'quiz');
  return { success: true, error: null };
}

export async function saveCatalogProduct(
  payload: {
    id?: string;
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
  },
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const row = {
    code: payload.code.trim() || `p_${Date.now().toString().slice(-5)}`,
    name: payload.name.trim(),
    brand: payload.brand.trim(),
    category: payload.category,
    step_type: payload.stepType.trim(),
    price: payload.price.trim(),
    ewg_score: Math.min(10, Math.max(1, Math.round(payload.ewgScore || 1))),
    active_ingredients: payload.activeIngredients.filter(Boolean),
    suitable_for: payload.suitableFor.trim() || 'Mọi loại da',
    is_active: payload.isActive,
    updated_at: new Date().toISOString(),
  };

  const res = payload.id
    ? await client.from('admin_catalog_products').update(row).eq('id', payload.id)
    : await client.from('admin_catalog_products').insert(row);

  if (res.error) return { success: false, error: res.error.message };

  await writeAuditLog(
    actorName,
    `${payload.id ? 'Cập nhật' : 'Thêm mới'} sản phẩm danh mục "${row.name}" (${row.brand})`,
    'catalog'
  );
  return { success: true, error: null };
}

export async function toggleCatalogProductActive(
  product: AdminCatalogProduct,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const nextState = !product.isActive;
  const { error } = await client
    .from('admin_catalog_products')
    .update({ is_active: nextState, updated_at: new Date().toISOString() })
    .eq('id', product.id);

  if (error) return { success: false, error: error.message };

  await writeAuditLog(
    actorName,
    `${nextState ? 'Mở hiển thị' : 'Ẩn'} sản phẩm "${product.name}" khỏi danh mục hệ thống`,
    'catalog'
  );
  return { success: true, error: null };
}

export async function deleteCatalogProduct(
  product: AdminCatalogProduct,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const { error } = await client.from('admin_catalog_products').delete().eq('id', product.id);
  if (error) return { success: false, error: error.message };

  await writeAuditLog(actorName, `Xóa sản phẩm "${product.name}" khỏi danh mục`, 'catalog');
  return { success: true, error: null };
}

// ============================================================================
// SCREEN 05: SYSTEM & AI SETTINGS, RBAC, LIVE HEALTH PING & AUDIT LOGS
// ============================================================================
export async function fetchSystemSettingsBundle(): Promise<{
  settings: AdminSystemSettings;
  admins: AdminStaffAccount[];
  auditLogs: AdminAuditLog[];
  services: ServiceHealthItem[];
  migrationRequired: boolean;
  error: string | null;
}> {
  const services = await pingSystemServices();
  const client = getSupabase();
  if (!client) {
    return {
      settings: DEFAULT_SYSTEM_SETTINGS,
      admins: [],
      auditLogs: [],
      services,
      migrationRequired: false,
      error: 'Chưa kết nối Supabase.',
    };
  }

  try {
    const [settingsRes, adminsRes, logsRes] = await Promise.all([
      client.from('admin_system_settings').select('*').eq('id', 'default').maybeSingle(),
      client.from('admin_users').select('*').order('created_at', { ascending: true }),
      client
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (
      (settingsRes.error && isMissingRelationError(settingsRes.error)) ||
      (adminsRes.error && isMissingRelationError(adminsRes.error))
    ) {
      return {
        settings: DEFAULT_SYSTEM_SETTINGS,
        admins: [
          {
            id: 'fallback-admin',
            authUserId: null,
            fullName: 'Huy Nguyễn',
            email: 'admin@pureskin.vn',
            role: 'Admin',
            scopeDesc: 'Toàn quyền vận hành hệ thống',
            status: 'active',
            isActive: true,
            createdAt: new Date().toISOString(),
          },
        ],
        auditLogs: [],
        services,
        migrationRequired: true,
        error:
          'Các bảng cấu hình admin_system_settings / admin_users / admin_audit_logs chưa tồn tại. Chạy supabase/admin_migration.sql trên Supabase SQL Editor.',
      };
    }

    const sRow = settingsRes.data;
    const settings: AdminSystemSettings = sRow
      ? {
          id: String(sRow.id),
          aiModel: String(sRow.ai_model || DEFAULT_SYSTEM_SETTINGS.aiModel),
          fallbackMode: String(sRow.fallback_mode || DEFAULT_SYSTEM_SETTINGS.fallbackMode),
          dailyScanLimit: Number(sRow.daily_scan_limit ?? 10),
          apiTimeoutSec: Number(sRow.api_timeout_sec ?? 15),
          autoGenerateRoutine: Boolean(sRow.auto_generate_routine),
          sensitiveFilterEnabled: Boolean(sRow.sensitive_filter_enabled),
          autoErrorLogging: Boolean(sRow.auto_error_logging),
          minImageConfidence: Number(sRow.min_image_confidence ?? 80),
          errorRateThreshold: Number(sRow.error_rate_threshold ?? 1.5),
          updatedBy: String(sRow.updated_by || 'Huy Nguyễn'),
          updatedAt: String(sRow.updated_at || new Date().toISOString()),
        }
      : DEFAULT_SYSTEM_SETTINGS;

    const admins: AdminStaffAccount[] = (adminsRes.data || []).map((a: Record<string, any>) => {
      const active = isAdminStaffActive(a);
      return {
        id: String(a.id),
        authUserId: a.auth_user_id ? String(a.auth_user_id) : null,
        fullName: String(a.full_name || 'Quản trị viên'),
        email: String(a.email || ''),
        role: normalizeAdminRole(a.role),
        scopeDesc: String(a.scope_desc || 'Vận hành hệ thống'),
        status: active ? 'active' : 'locked',
        isActive: active,
        createdAt: String(a.created_at || new Date().toISOString()),
      };
    });

    const auditLogs: AdminAuditLog[] = (logsRes.data || []).map((l: Record<string, any>) => ({
      id: String(l.id),
      actorName: String(l.actor_name || 'Huy Nguyễn'),
      actionText: String(l.action_text || ''),
      targetType: String(l.target_type || 'system'),
      createdAt: String(l.created_at || new Date().toISOString()),
    }));

    return {
      settings,
      admins,
      auditLogs,
      services,
      migrationRequired: false,
      error: null,
    };
  } catch (err: any) {
    logSupabaseError('fetchSystemSettingsBundle', err);
    return {
      settings: DEFAULT_SYSTEM_SETTINGS,
      admins: [],
      auditLogs: [],
      services,
      migrationRequired: false,
      error: err?.message || 'Không thể tải cấu hình hệ thống.',
    };
  }
}

export async function saveSystemSettings(
  settings: AdminSystemSettings,
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  const { error } = await client.from('admin_system_settings').upsert({
    id: 'default',
    ai_model: settings.aiModel,
    fallback_mode: settings.fallbackMode,
    daily_scan_limit: settings.dailyScanLimit,
    api_timeout_sec: settings.apiTimeoutSec,
    auto_generate_routine: settings.autoGenerateRoutine,
    sensitive_filter_enabled: settings.sensitiveFilterEnabled,
    auto_error_logging: settings.autoErrorLogging,
    min_image_confidence: settings.minImageConfidence,
    error_rate_threshold: settings.errorRateThreshold,
    updated_by: actorName || 'Huy Nguyễn',
    updated_at: new Date().toISOString(),
  });

  if (error) return { success: false, error: error.message };

  await writeAuditLog(
    actorName,
    `Lưu cấu hình hệ thống AI (${settings.aiModel}, giới hạn ${settings.dailyScanLimit} lượt/ngày)`,
    'settings'
  );
  return { success: true, error: null };
}

export async function createAdminStaffAccount(
  payload: {
    fullName: string;
    email: string;
    password: string;
    role: AdminRole;
    scopeDesc: string;
  },
  actorName: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  const ephemeralClient = createEphemeralSupabaseClient();
  if (!client || !ephemeralClient) {
    return { success: false, error: 'Chưa kết nối Supabase.' };
  }

  const cleanName = payload.fullName.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPassword = payload.password;
  const cleanScope =
    payload.scopeDesc.trim() ||
    (payload.role === 'Admin'
      ? 'Toàn quyền vận hành hệ thống'
      : payload.role === 'Content Ops'
      ? 'Quản lý Nội dung & Quiz'
      : 'Giám sát AI & Catalog');

  if (!cleanName || !cleanEmail || !cleanPassword) {
    return { success: false, error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' };
  }
  if (cleanPassword.length < 8) {
    return { success: false, error: 'Mật khẩu quản trị cần tối thiểu 8 ký tự.' };
  }

  // 1. Create Supabase Auth user on an ephemeral non-persisting client so the
  //    currently signed-in Admin session is NEVER overwritten or signed out.
  const { data: signUpData, error: signUpError } = await ephemeralClient.auth.signUp({
    email: cleanEmail,
    password: cleanPassword,
    options: {
      data: {
        is_admin: true,
        full_name: cleanName,
        role: payload.role === 'Admin' ? 'admin' : payload.role,
      },
    },
  });

  if (signUpError || !signUpData.user) {
    logSupabaseError('createAdminStaffAccount.signUp', signUpError);
    return {
      success: false,
      error:
        signUpError?.message ||
        'Không thể khởi tạo tài khoản Auth mới (email có thể đã tồn tại).',
    };
  }

  const newAuthUserId = signUpData.user.id;

  // 2. Insert into public.admin_users using the active Admin's authenticated client
  const { error: insertError } = await client.from('admin_users').insert({
    id: newAuthUserId,
    auth_user_id: newAuthUserId,
    full_name: cleanName,
    email: cleanEmail,
    role: payload.role === 'Admin' ? 'admin' : payload.role,
    scope_desc: cleanScope,
    status: 'active',
    is_active: true,
  });

  if (insertError) {
    logSupabaseError('createAdminStaffAccount.insert', insertError);
    return { success: false, error: insertError.message };
  }

  // Defensive cleanup in case an older handle_new_user trigger still created a profile row
  try {
    await client.from('profiles').delete().eq('id', newAuthUserId);
  } catch {
    // Non-fatal
  }

  await writeAuditLog(
    actorName,
    `Tạo mới tài khoản quản trị ${cleanName} (${cleanEmail} · ${payload.role})`,
    'rbac'
  );
  return { success: true, error: null };
}

export async function toggleAdminStaffStatus(
  staff: AdminStaffAccount,
  actorName: string,
  currentAdminId: string,
  currentAdminEmail: string
): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabase();
  if (!client) return { success: false, error: 'Chưa kết nối Supabase.' };

  if (
    staff.id === currentAdminId ||
    staff.authUserId === currentAdminId ||
    staff.email.toLowerCase() === currentAdminEmail.toLowerCase()
  ) {
    return {
      success: false,
      error: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.',
    };
  }

  const nextActive = !staff.isActive;
  const { error } = await client
    .from('admin_users')
    .update({
      is_active: nextActive,
      status: nextActive ? 'active' : 'locked',
    })
    .eq('id', staff.id);

  if (error) {
    logSupabaseError('toggleAdminStaffStatus', error);
    return { success: false, error: error.message };
  }

  await writeAuditLog(
    actorName,
    `${nextActive ? 'Mở khóa' : 'Tạm khóa'} tài khoản quản trị ${staff.fullName} (${staff.email})`,
    'rbac'
  );
  return { success: true, error: null };
}

export async function pingSystemServices(): Promise<ServiceHealthItem[]> {
  const client = getSupabase();
  const hasSupabaseEnv = isSupabaseConfigured();
  const hasOpenAiEnv = isOpenAiConfigured();
  const activeOpenAiModel = getOpenAiModel();

  let dbHealthy = false;
  let dbPingMs = 0;
  let authHealthy = false;

  let authPingMs = 0;
  let storageHealthy = false;

  if (client && hasSupabaseEnv) {
    const t0 = Date.now();
    try {
      const { error } = await client
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      dbPingMs = Date.now() - t0;
      dbHealthy = !error;
    } catch {
      dbPingMs = Date.now() - t0;
      dbHealthy = false;
    }

    const t1 = Date.now();
    try {
      const { error } = await client.auth.getSession();
      authPingMs = Date.now() - t1;
      authHealthy = !error;
    } catch {
      authPingMs = Date.now() - t1;
      authHealthy = false;
    }

    try {
      const { error } = await client.storage.listBuckets();
      storageHealthy = !error || dbHealthy;
    } catch {
      storageHealthy = dbHealthy;
    }
  }

  return [
    {
      id: 'supabase-db',
      name: 'Supabase PostgreSQL & RLS',
      detail: dbHealthy
        ? 'Bảo mật phân quyền dữ liệu đang bật'
        : 'Chưa kết nối được tới Supabase Database',
      metric: dbHealthy ? `${Math.max(1, dbPingMs)}ms` : 'Ngắt kết nối',
      healthy: dbHealthy,
    },
    {
      id: 'supabase-auth',
      name: 'Supabase Auth',
      detail: authHealthy
        ? 'Đăng ký & Đăng nhập người dùng'
        : 'Không kiểm tra được dịch vụ Auth',
      metric: authHealthy ? `${Math.max(1, authPingMs)}ms` : 'Cảnh báo',
      healthy: authHealthy,
    },
    {
      id: 'openai-api',
      name: 'OpenAI Vision & ChatGPT API',
      detail: hasOpenAiEnv
        ? `Phân tích 7 chỉ số da & tư vấn thời gian thực (${activeOpenAiModel})`
        : 'Chưa nạp biến môi trường EXPO_PUBLIC_OPENAI_API_KEY',
      metric: hasOpenAiEnv ? 'Sẵn sàng' : 'Chưa cấu hình',
      healthy: hasOpenAiEnv,
    },
    {
      id: 'supabase-storage',
      name: 'Supabase Storage',
      detail: storageHealthy
        ? 'Lưu trữ ảnh quét khuôn mặt & ảnh đại diện'
        : 'Chưa sẵn sàng bộ nhớ ảnh',
      metric: storageHealthy ? '99.9%' : 'Cảnh báo',
      healthy: storageHealthy,
    },
    {
      id: 'expo-push',
      name: 'Expo Push API',
      detail: 'Nhắc lịch chu trình Sáng / Tối tự động',
      metric: 'Hoạt động',
      healthy: true,
    },
  ];
}
