import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserProfile,
  ScanResult,
  RoutinePlan,
  RoutineStep,
  JournalRecord,
  ProductItem,
  ChatMessage,
  ChatSessionSummary,
  RoutineComplianceLog,
  RemoteQuizGroupKey,
  RemoteQuizOption,
  RemoteSystemSettings,
} from '../types';
import { getOpenAiModel, getSupabase, isSupabaseConfigured } from './supabase';
import { extractImageUriString, isPortableImageUri, resolveImageSource } from '../utils/imageSource';

const SESSION_USER_KEY = 'pureskin_active_session_user';
const ACCOUNTS_REGISTRY_KEY = 'pureskin_registered_accounts_v2';

export interface StoredAccountRecord {
  uid: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

/**
 * Generates a deterministic RFC-4122 v4-compatible UUID from an email address
 * so that if Supabase GoTrue hits Free Tier SMTP "email rate limit exceeded",
 * the user still gets a consistent UUID in public.profiles, public.skin_scans, etc.
 */
export const emailToDeterministicUuid = (email: string): string => {
  const clean = email.trim().toLowerCase();
  let h1 = 0xdeadbeef ^ clean.length;
  let h2 = 0x41c6ce57 ^ clean.length;
  let h3 = 0x9e3779b9 ^ clean.length;
  let h4 = 0x85ebca6b ^ clean.length;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822507);
    h4 = Math.imul(h4 ^ ch, 3266489909);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);

  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  const raw = hex(h1) + hex(h2) + hex(h3) + hex(h4);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-4${raw.slice(13, 16)}-a${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
};

export const simpleHashPassword = (email: string, password: string): string => {
  const str = `${email.trim().toLowerCase()}::pureskin_salt::${password}`;
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
};

let currentActiveUid: string | null = null;

const getScopedKey = (uid: string, key: string) => `pureskin_u_${uid}_${key}`;

const extractMissingColumnName = (error: { code?: string; message?: string } | null): string | null => {
  if (!error) return null;
  const msg = typeof error.message === 'string' ? error.message : '';
  const isMissingColCode =
    error.code === 'PGRST204' || error.code === '42703' || msg.includes('schema cache');
  if (!isMissingColCode) return null;

  const pgrstMatch = msg.match(/Could not find the '([^']+)' column/i);
  if (pgrstMatch?.[1]) return pgrstMatch[1];

  const pgMatch = msg.match(/column "([^"]+)" of relation/i);
  if (pgMatch?.[1]) return pgMatch[1];

  return '__UNKNOWN__';
};

async function insertRowWithColumnFallback(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  table: string,
  fullPayload: Record<string, any>,
  coreFallbackPayload?: Record<string, any>,
  contextLabel = table
): Promise<boolean> {
  const workingPayload: Record<string, any> = { ...fullPayload };
  const strippedColumns: string[] = [];

  for (let attempt = 0; attempt < 12; attempt++) {
    const { error } = await supabase.from(table).insert(workingPayload);
    if (!error) {
      if (strippedColumns.length > 0) {
        console.warn(
          `[PureSkin DB] ${contextLabel} succeeded after stripping unmigrated column(s): ${strippedColumns.join(', ')}. ` +
            'Hãy chạy supabase/fix_skin_scans_columns.sql trên Supabase SQL Editor để đồng bộ đầy đủ schema.'
        );
      }
      return true;
    }

    const missingCol = extractMissingColumnName(error);
    if (missingCol && missingCol !== '__UNKNOWN__' && missingCol in workingPayload) {
      delete workingPayload[missingCol];
      strippedColumns.push(missingCol);
      continue;
    }

    if (missingCol && coreFallbackPayload) {
      const retry = await supabase.from(table).insert(coreFallbackPayload);
      if (!retry.error) {
        console.warn(
          `[PureSkin DB] ${contextLabel} saved using minimal core columns (migration pending: supabase/fix_skin_scans_columns.sql).`
        );
        return true;
      }
      console.warn(`[PureSkin DB] ${contextLabel} core fallback warning:`, retry.error);
      return false;
    }

    console.warn(`[PureSkin DB] ${contextLabel} insert warning:`, error);
    return false;
  }

  if (coreFallbackPayload) {
    const retry = await supabase.from(table).insert(coreFallbackPayload);
    if (!retry.error) return true;
    console.warn(`[PureSkin DB] ${contextLabel} final core fallback warning:`, retry.error);
  }
  return false;
}

async function upsertRowWithColumnFallback(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  table: string,
  fullPayload: Record<string, any>,
  contextLabel = table
): Promise<boolean> {
  const workingPayload: Record<string, any> = { ...fullPayload };
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await supabase.from(table).upsert(workingPayload);
    if (!error) return true;

    const missingCol = extractMissingColumnName(error);
    if (missingCol && missingCol !== '__UNKNOWN__' && missingCol in workingPayload) {
      delete workingPayload[missingCol];
      continue;
    }
    console.warn(`[PureSkin DB] ${contextLabel} upsert warning:`, error);
    return false;
  }
  return false;
}

export const databaseService = {
  setActiveUserId(uid: string | null) {
    currentActiveUid = uid;
  },

  async getActiveUserId(): Promise<string | null> {
    if (currentActiveUid) return currentActiveUid;

    const supabase = getSupabase();
    if (supabase && isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getUser();
        if (data?.user?.id) {
          currentActiveUid = data.user.id;
          return currentActiveUid;
        }
      } catch {
        // Fallback to stored session user
      }
    }

    try {
      const savedSession = await AsyncStorage.getItem(SESSION_USER_KEY);
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed?.uid) {
          currentActiveUid = parsed.uid;
          return currentActiveUid;
        }
      }
    } catch {
      // Ignore
    }
    return null;
  },

  async saveActiveSession(account: { uid: string; email: string; name: string }) {
    currentActiveUid = account.uid;
    await AsyncStorage.setItem(SESSION_USER_KEY, JSON.stringify(account));
  },

  async clearActiveSession() {
    currentActiveUid = null;
    await AsyncStorage.removeItem(SESSION_USER_KEY);
  },

  async getSavedSession(): Promise<{ uid: string; email: string; name: string } | null> {
    try {
      const raw = await AsyncStorage.getItem(SESSION_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  // Verified Account Registration/Login (Supports Supabase Auth + Direct PostgreSQL Fallback when SMTP rate limit hits)
  async registerVerifiedAccount(
    name: string,
    email: string,
    password: string,
    explicitUid?: string
  ): Promise<{ uid: string; name: string; email: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const uid = explicitUid || emailToDeterministicUuid(cleanEmail);
    const passwordHash = simpleHashPassword(cleanEmail, password);

    let accounts: Record<string, StoredAccountRecord> = {};
    try {
      const raw = await AsyncStorage.getItem(ACCOUNTS_REGISTRY_KEY);
      if (raw) accounts = JSON.parse(raw);
    } catch {
      accounts = {};
    }

    accounts[cleanEmail] = {
      uid,
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(ACCOUNTS_REGISTRY_KEY, JSON.stringify(accounts));
    await this.saveActiveSession({ uid, email: cleanEmail, name: name.trim() });

    // Also upsert directly into Supabase public.profiles if configured
    const supabase = getSupabase();
    if (supabase && isSupabaseConfigured()) {
      try {
        await supabase.from('profiles').upsert({
          id: uid,
          full_name: name.trim(),
          email: cleanEmail,
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Ignore if RLS requires auth token
      }
    }

    return { uid, name: name.trim(), email: cleanEmail };
  },

  async verifyStoredAccount(
    email: string,
    password: string
  ): Promise<{ account?: StoredAccountRecord; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const passwordHash = simpleHashPassword(cleanEmail, password);

    try {
      const raw = await AsyncStorage.getItem(ACCOUNTS_REGISTRY_KEY);
      if (raw) {
        const accounts: Record<string, StoredAccountRecord> = JSON.parse(raw);
        const found = accounts[cleanEmail];
        if (found) {
          if (found.passwordHash !== passwordHash) {
            return { error: 'Mật khẩu không chính xác. Vui lòng kiểm tra lại.' };
          }
          await this.saveActiveSession({
            uid: found.uid,
            email: found.email,
            name: found.name,
          });
          return { account: found };
        }
      }
    } catch {
      // Ignore
    }

    // Check if profile exists in Supabase public.profiles by email
    const supabase = getSupabase();
    if (supabase && isSupabaseConfigured()) {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .ilike('email', cleanEmail)
          .maybeSingle();

        if (data && data.id) {
          const rec: StoredAccountRecord = {
            uid: data.id,
            name: data.full_name || cleanEmail.split('@')[0],
            email: cleanEmail,
            passwordHash,
            createdAt: data.created_at || new Date().toISOString(),
          };
          await this.registerVerifiedAccount(rec.name, rec.email, password, rec.uid);
          return { account: rec };
        }
      } catch {
        // Ignore
      }
    }

    return {
      error:
        'Tài khoản email này chưa được đăng ký. Vui lòng chuyển sang mục "Đăng ký" để tạo tài khoản mới.',
    };
  },

  // 1. Load persisted local state for a specific user
  async loadUserLocalState(uid: string) {
    try {
      const [
        userRaw,
        scansRaw,
        routinesRaw,
        journalsRaw,
        shelfRaw,
        chatRaw,
        bookmarksRaw,
        complianceRaw,
        chatSessionsRaw,
      ] = await Promise.all([
        AsyncStorage.getItem(getScopedKey(uid, 'user')),
        AsyncStorage.getItem(getScopedKey(uid, 'scans')),
        AsyncStorage.getItem(getScopedKey(uid, 'routines')),
        AsyncStorage.getItem(getScopedKey(uid, 'journals')),
        AsyncStorage.getItem(getScopedKey(uid, 'shelf')),
        AsyncStorage.getItem(getScopedKey(uid, 'chat')),
        AsyncStorage.getItem(getScopedKey(uid, 'bookmarks')),
        AsyncStorage.getItem(getScopedKey(uid, 'compliance')),
        AsyncStorage.getItem(getScopedKey(uid, 'chat_sessions')),
      ]);

      return {
        user: userRaw ? (JSON.parse(userRaw) as UserProfile) : null,
        scans: scansRaw ? (JSON.parse(scansRaw) as ScanResult[]) : null,
        routines: routinesRaw ? (JSON.parse(routinesRaw) as RoutinePlan[]) : null,
        journals: journalsRaw ? (JSON.parse(journalsRaw) as JournalRecord[]) : null,
        shelf: shelfRaw ? (JSON.parse(shelfRaw) as ProductItem[]) : null,
        chat: chatRaw ? (JSON.parse(chatRaw) as ChatMessage[]) : null,
        bookmarks: bookmarksRaw ? (JSON.parse(bookmarksRaw) as string[]) : null,
        complianceLogs: complianceRaw ? (JSON.parse(complianceRaw) as RoutineComplianceLog[]) : null,
        chatSessions: chatSessionsRaw ? (JSON.parse(chatSessionsRaw) as ChatSessionSummary[]) : null,
      };
    } catch {
      return {
        user: null,
        scans: null,
        routines: null,
        journals: null,
        shelf: null,
        chat: null,
        bookmarks: null,
        complianceLogs: null,
        chatSessions: null,
      };
    }
  },

  // 2a. Cache User Profile locally ONLY (used during Realtime/background pull so we never write back to Supabase)
  async cacheUserProfileLocally(uid: string, user: UserProfile) {
    try {
      if (!uid) return;
      await AsyncStorage.setItem(getScopedKey(uid, 'user'), JSON.stringify(user));
    } catch {
      // Non-fatal local cache error
    }
  },

  // 2. Save User Profile (Local + Supabase)
  async saveUserProfile(user: UserProfile) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'user'), JSON.stringify(user));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured()) {
        const rawAvatarUri = extractImageUriString(user.avatar);
        const portableAvatarUrl =
          rawAvatarUri && isPortableImageUri(rawAvatarUri) ? rawAvatarUri : undefined;

        await upsertRowWithColumnFallback(
          supabase,
          'profiles',
          {
            id: uid,
            full_name: user.name,
            email: user.email.trim().toLowerCase(),
            skin_type: user.skinType,
            concerns: user.concerns,
            goals: user.goals,
            location: user.location,
            ...(user.sensitivity ? { sensitivity: user.sensitivity } : {}),
            ...(Array.isArray(user.lifestyle) ? { lifestyle: user.lifestyle } : {}),
            ...(portableAvatarUrl ? { avatar_url: portableAvatarUrl } : {}),
            joined_date: user.joinedDate,
            updated_at: new Date().toISOString(),
          },
          'saveUserProfile'
        );
      }
    } catch (err) {
      console.warn('saveUserProfile sync warning:', err);
    }
  },

  // 3. Save Scan History & New Scan (Local + Supabase)
  async saveScanHistory(scans: ScanResult[], newScan?: ScanResult) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      try {
        await AsyncStorage.setItem(getScopedKey(uid, 'scans'), JSON.stringify(scans));
      } catch (storageErr) {
        // Guard against Web localStorage 5MB quota by keeping the most recent scans
        try {
          await AsyncStorage.setItem(
            getScopedKey(uid, 'scans'),
            JSON.stringify(scans.slice(0, 10))
          );
        } catch {
          console.warn('[PureSkin DB] Local scans cache full:', storageErr);
        }
      }

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newScan) {
        const imgUrl = extractImageUriString(newScan.imageUri);

        // Strictly minimal core columns guaranteed on legacy skin_scans tables (NO detected_skin_type / extended cols)
        const coreBasePayload = {
          user_id: uid,
          overall_score: newScan.overallScore,
          status_text: newScan.statusText,
          hydration_score: newScan.metrics.hydration.score,
          hydration_text: newScan.metrics.hydration.text,
          uv_damage_score: newScan.metrics.uvDamage.score,
          uv_damage_text: newScan.metrics.uvDamage.text,
          elasticity_score: newScan.metrics.elasticity.score,
          elasticity_text: newScan.metrics.elasticity.text,
          pores_score: newScan.metrics.pores.score,
          pores_text: newScan.metrics.pores.text,
          wrinkles_score: newScan.metrics.wrinkles.score,
          wrinkles_text: newScan.metrics.wrinkles.text,
          redness_score: newScan.metrics.redness.score,
          redness_text: newScan.metrics.redness.text,
          pigmentation_score: newScan.metrics.pigmentation.score,
          pigmentation_text: newScan.metrics.pigmentation.text,
          ai_insight: newScan.aiInsight,
        };

        const fullPayload = {
          ...coreBasePayload,
          detected_skin_type: newScan.detectedSkinType || null,
          detected_concerns: newScan.detectedConcerns || [],
          image_url: imgUrl,
          recommended_routines: newScan.recommendedRoutines || null,
          ai_model: newScan.aiModel || getOpenAiModel(),
          ai_latency_ms: Math.max(0, Math.round(newScan.aiLatencyMs ?? 0)),
          ai_confidence: Math.max(0, Math.min(100, Math.round(newScan.aiConfidence ?? 90))),
          ai_status: newScan.aiStatus || 'Thành công',
          ai_error_message: null,
        };

        await insertRowWithColumnFallback(
          supabase,
          'skin_scans',
          fullPayload,
          coreBasePayload,
          'saveScanHistory'
        );
      }
    } catch (err) {
      console.warn('[PureSkin DB] saveScanHistory sync warning:', err);
    }
  },

  // 3b. Log Failed AI Scan to Supabase for Admin AI Monitoring (does not pollute local scan history)
  async logFailedAiScan(params: {
    aiModel: string;
    aiLatencyMs: number;
    errorMessage: string;
    statusText?: string;
  }) {
    try {
      const uid = await this.getActiveUserId();
      const supabase = getSupabase();
      if (!uid || !supabase || !isSupabaseConfigured()) return;

      const coreFailedPayload = {
        user_id: uid,
        overall_score: 0,
        status_text: params.statusText || 'Lỗi phân tích AI',
        hydration_score: 0,
        hydration_text: 'Lỗi AI',
        uv_damage_score: 0,
        uv_damage_text: 'Lỗi AI',
        elasticity_score: 0,
        elasticity_text: 'Lỗi AI',
        pores_score: 0,
        pores_text: 'Lỗi AI',
        wrinkles_score: 0,
        wrinkles_text: 'Lỗi AI',
        redness_score: 0,
        redness_text: 'Lỗi AI',
        pigmentation_score: 0,
        pigmentation_text: 'Lỗi AI',
        ai_insight: '',
      };

      const fullFailedPayload = {
        ...coreFailedPayload,
        detected_skin_type: 'Chưa xác định',
        detected_concerns: [],
        image_url: null,
        ai_model: params.aiModel,
        ai_latency_ms: Math.max(0, Math.round(params.aiLatencyMs)),
        ai_confidence: 0,
        ai_status: 'Lỗi AI',
        ai_error_message: params.errorMessage.slice(0, 500),
      };

      await insertRowWithColumnFallback(
        supabase,
        'skin_scans',
        fullFailedPayload,
        coreFailedPayload,
        'logFailedAiScan'
      );
    } catch (err) {
      console.warn('[PureSkin DB] logFailedAiScan warning:', err);
    }
  },

  // 4. Save Routines (Local + Supabase)
  async saveRoutines(routines: RoutinePlan[]) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'routines'), JSON.stringify(routines));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured()) {
        for (const routine of routines) {
          const { data: routineRow } = await supabase
            .from('routines')
            .upsert(
              {
                user_id: uid,
                routine_type: routine.type,
                title: routine.title,
                subtitle: routine.subtitle,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,routine_type' }
            )
            .select('id')
            .single();

          if (routineRow?.id) {
            await supabase.from('routine_steps').delete().eq('routine_id', routineRow.id);
            if (routine.steps.length > 0) {
              await supabase.from('routine_steps').insert(
                routine.steps.map((s, idx) => ({
                  routine_id: routineRow.id,
                  user_id: uid,
                  step_order: idx + 1,
                  name: s.name,
                  category: s.category,
                  completed: s.completed,
                  duration_minutes: s.durationMinutes,
                  product_name: s.productName || null,
                  description: s.description || null,
                  recommended_product: s.recommendedProduct || null,
                  active_ingredients: s.activeIngredients || [],
                  instructions: s.instructions || [],
                  tips: s.tips || [],
                }))
              );
            }
          }
        }
      }
    } catch (err) {
      console.warn('saveRoutines sync warning:', err);
    }
  },

  // 5. Save Journals (Local + Supabase with PGRST204-safe fallback for tags/photo_url/iso_date)
  async saveJournals(journals: JournalRecord[], newEntry?: JournalRecord) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'journals'), JSON.stringify(journals));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newEntry) {
        const corePayload = {
          user_id: uid,
          entry_date: newEntry.date,
          skin_condition: newEntry.skinCondition,
          note: newEntry.note,
          water_intake: newEntry.waterIntake,
          sleep_hours: newEntry.sleepHours,
        };
        const fullPayload = {
          ...corePayload,
          tags: newEntry.tags || [],
          photo_url: extractImageUriString(newEntry.photoUri),
          iso_date: newEntry.isoDate || new Date().toISOString().slice(0, 10),
        };
        await insertRowWithColumnFallback(
          supabase,
          'journal_entries',
          fullPayload,
          corePayload,
          'saveJournals'
        );
      }
    } catch (err) {
      console.warn('saveJournals sync warning:', err);
    }
  },

  // 5b. Save Routine Compliance Logs (Local + Supabase routine_compliance_logs)
  async saveComplianceLogs(logs: RoutineComplianceLog[], updatedLog?: RoutineComplianceLog) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'compliance'), JSON.stringify(logs));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && updatedLog) {
        const { error } = await supabase.from('routine_compliance_logs').upsert(
          {
            user_id: uid,
            log_date: updatedLog.date,
            morning_done: updatedLog.morningDone,
            night_done: updatedLog.nightDone,
            completed_steps: updatedLog.completedSteps,
            total_steps: updatedLog.totalSteps,
            note: updatedLog.note || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,log_date' }
        );
        if (error) {
          console.warn('[PureSkin DB] saveComplianceLogs warning:', error.message);
        }
      }
    } catch (err) {
      console.warn('saveComplianceLogs sync warning:', err);
    }
  },

  // 6. Save Shelf Products (Local + Supabase with PGRST204-safe fallback for note/image_url/actives)
  async saveShelfProducts(products: ProductItem[], newProduct?: ProductItem) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'shelf'), JSON.stringify(products));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newProduct) {
        const corePayload = {
          user_id: uid,
          name: newProduct.name,
          brand: newProduct.brand,
          price: newProduct.price,
          rating: newProduct.rating,
          category: newProduct.category,
          icon_name: newProduct.iconName,
          expiry_days: newProduct.expiryDays,
          ewg_score: newProduct.ewgScore,
        };
        const fullPayload = {
          ...corePayload,
          note: newProduct.note || null,
          image_url: extractImageUriString(newProduct.image),
          step_type: newProduct.stepType || null,
          active_ingredients: newProduct.activeIngredients || [],
          inci_list: newProduct.inciList || null,
        };
        await insertRowWithColumnFallback(
          supabase,
          'shelf_products',
          fullPayload,
          corePayload,
          'saveShelfProducts'
        );
      }
    } catch (err) {
      console.warn('saveShelfProducts sync warning:', err);
    }
  },

  // 6b. Update Shelf Product Note (Local + Supabase)
  async updateShelfProductNote(products: ProductItem[], product: ProductItem, note: string) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'shelf'), JSON.stringify(products));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured()) {
        const { error } = await supabase
          .from('shelf_products')
          .update({ note: note || null })
          .eq('user_id', uid)
          .eq('name', product.name);
        if (error) {
          console.warn('[PureSkin DB] updateShelfProductNote warning:', error.message);
        }
      }
    } catch (err) {
      console.warn('updateShelfProductNote sync warning:', err);
    }
  },

  // 7. Save Chat Messages & Sessions (Local + Supabase)
  async saveChatMessages(messages: ChatMessage[], newMessage?: ChatMessage) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'chat'), JSON.stringify(messages));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newMessage) {
        const corePayload = {
          user_id: uid,
          sender: newMessage.sender,
          text: newMessage.text,
          bullet_points: newMessage.bulletPoints || null,
          options: newMessage.options || null,
        };
        const isUuid =
          typeof newMessage.sessionId === 'string' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            newMessage.sessionId
          );
        const fullPayload = isUuid
          ? { ...corePayload, session_id: newMessage.sessionId }
          : corePayload;
        await insertRowWithColumnFallback(
          supabase,
          'chat_messages',
          fullPayload,
          corePayload,
          'saveChatMessages'
        );
      }
    } catch (err) {
      console.warn('saveChatMessages sync warning:', err);
    }
  },

  async saveChatSessions(sessions: ChatSessionSummary[], activeSession?: ChatSessionSummary) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'chat_sessions'), JSON.stringify(sessions));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && activeSession) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          activeSession.id
        );
        if (isUuid) {
          const { error } = await supabase.from('chat_sessions').upsert({
            id: activeSession.id,
            user_id: uid,
            title: activeSession.title,
            message_count: activeSession.messageCount,
            updated_at: new Date().toISOString(),
          });
          if (error) {
            console.warn('[PureSkin DB] saveChatSessions warning:', error.message);
          }
        }
      }
    } catch (err) {
      console.warn('saveChatSessions sync warning:', err);
    }
  },

  async deleteChatSessionRemote(sessionId: string) {
    try {
      const uid = await this.getActiveUserId();
      const supabase = getSupabase();
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        sessionId
      );
      if (!uid || !supabase || !isSupabaseConfigured() || !isUuid) return;
      await supabase.from('chat_sessions').delete().eq('id', sessionId).eq('user_id', uid);
    } catch (err) {
      console.warn('deleteChatSessionRemote warning:', err);
    }
  },

  // 8. Save Bookmarks
  async saveBookmarks(bookmarks: string[]) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;
      await AsyncStorage.setItem(getScopedKey(uid, 'bookmarks'), JSON.stringify(bookmarks));
    } catch {
      // Ignore
    }
  },

  // 9. Pull All Remote Data from Supabase for the Authenticated User
  async pullFromSupabase(explicitUid?: string): Promise<{
    profile?: Partial<UserProfile>;
    scans?: ScanResult[];
    routines?: RoutinePlan[];
    journals?: JournalRecord[];
    shelf?: ProductItem[];
    chat?: ChatMessage[];
  } | null> {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured()) return null;

    try {
      const uid = explicitUid || (await this.getActiveUserId());
      if (!uid) return null;

      const [profileRes, scansRes, routinesRes, journalsRes, shelfRes, chatRes] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
          supabase
            .from('skin_scans')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
            .limit(25),
          supabase.from('routines').select('*, routine_steps(*)').eq('user_id', uid),
          supabase
            .from('journal_entries')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
            .limit(30),
          supabase
            .from('shelf_products')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false }),
          supabase
            .from('chat_messages')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: true })
            .limit(50),
        ]);

      const result: {
        profile?: Partial<UserProfile>;
        scans?: ScanResult[];
        routines?: RoutinePlan[];
        journals?: JournalRecord[];
        shelf?: ProductItem[];
        chat?: ChatMessage[];
      } = {};

      if (profileRes.data) {
        const rawSens = String(profileRes.data.sensitivity || '').toLowerCase();
        const mappedSensitivity: 'Thấp' | 'Trung bình' | 'Cao' | undefined =
          rawSens.includes('cao') || rawSens.includes('rất')
            ? 'Cao'
            : rawSens.includes('thấp') || rawSens.includes('ít') || rawSens.includes('thường')
            ? 'Thấp'
            : rawSens.includes('trung') || rawSens.includes('hơi')
            ? 'Trung bình'
            : undefined;
        result.profile = {
          name: profileRes.data.full_name,
          email: profileRes.data.email || '',
          skinType: profileRes.data.skin_type,
          concerns: profileRes.data.concerns || [],
          goals: profileRes.data.goals,
          location: profileRes.data.location || 'Việt Nam',
          joinedDate: profileRes.data.joined_date || '11/2026',
          ...(mappedSensitivity ? { sensitivity: mappedSensitivity } : {}),
          ...(Array.isArray(profileRes.data.lifestyle)
            ? { lifestyle: profileRes.data.lifestyle }
            : {}),
          ...(profileRes.data.avatar_url
            ? { avatar: resolveImageSource(profileRes.data.avatar_url) }
            : {}),
        };
      }

      if (scansRes.data && scansRes.data.length > 0) {
        const validRows = scansRes.data.filter(
          (row: any) => row.ai_status !== 'Lỗi AI' && Number(row.overall_score) > 0
        );
        result.scans = validRows.map((row: any) => ({
          id: row.id,
          date: new Date(row.created_at).toLocaleDateString('vi-VN'),
          time: new Date(row.created_at).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          overallScore: row.overall_score,
          statusText: row.status_text,
          detectedSkinType: row.detected_skin_type || undefined,
          detectedConcerns: row.detected_concerns || undefined,
          imageUri: resolveImageSource(
            row.image_url,
            require('../assets/images/result_face.png')
          ),
          metrics: {
            hydration: { score: row.hydration_score, text: row.hydration_text },
            uvDamage: { score: row.uv_damage_score, text: row.uv_damage_text },
            elasticity: { score: row.elasticity_score, text: row.elasticity_text },
            pores: { score: row.pores_score, text: row.pores_text },
            wrinkles: { score: row.wrinkles_score, text: row.wrinkles_text },
            redness: { score: row.redness_score, text: row.redness_text },
            pigmentation: { score: row.pigmentation_score, text: row.pigmentation_text },
          },
          aiInsight: row.ai_insight,
          aiModel: row.ai_model || undefined,
          aiLatencyMs: typeof row.ai_latency_ms === 'number' ? row.ai_latency_ms : undefined,
          aiConfidence: typeof row.ai_confidence === 'number' ? row.ai_confidence : undefined,
          aiStatus: row.ai_status || undefined,
          recommendedRoutines: row.recommended_routines || undefined,
        }));
      }

      if (routinesRes.data && routinesRes.data.length > 0) {
        const mappedRoutines: RoutinePlan[] = routinesRes.data.map((rRow: any) => {
          const rawSteps = Array.isArray(rRow.routine_steps) ? rRow.routine_steps : [];
          rawSteps.sort((a: any, b: any) => (a.step_order || 0) - (b.step_order || 0));
          const steps: RoutineStep[] = rawSteps.map((s: any, i: number) => ({
            id: s.id || `step_${i}`,
            order: s.step_order || i + 1,
            name: s.name,
            category: s.category,
            completed: Boolean(s.completed),
            durationMinutes: Number(s.duration_minutes) || 2,
            productName: s.product_name || undefined,
            description: s.description || undefined,
            recommendedProduct: s.recommended_product || undefined,
            activeIngredients: s.active_ingredients || [],
            instructions: s.instructions || [],
            tips: s.tips || [],
          }));
          return {
            id: rRow.id,
            type: rRow.routine_type,
            title: rRow.title,
            subtitle: rRow.subtitle,
            totalSteps: steps.length,
            completedSteps: steps.filter(st => st.completed).length,
            steps,
          };
        });
        result.routines = mappedRoutines;
      }

      if (journalsRes.data && journalsRes.data.length > 0) {
        result.journals = journalsRes.data.map((row: any) => ({
          id: row.id,
          date: row.entry_date,
          isoDate:
            row.iso_date ||
            (row.created_at ? String(row.created_at).slice(0, 10) : undefined),
          skinCondition: row.skin_condition,
          note: row.note,
          waterIntake: Number(row.water_intake) || 2.0,
          sleepHours: Number(row.sleep_hours) || 7.5,
          tags: Array.isArray(row.tags) ? row.tags : [],
          photoUri: row.photo_url ? resolveImageSource(row.photo_url) : undefined,
        }));
      }

      if (shelfRes.data && shelfRes.data.length > 0) {
        result.shelf = shelfRes.data.map((row: any) => ({
          id: row.id,
          name: row.name,
          brand: row.brand,
          price: row.price,
          rating: Number(row.rating) || 4.8,
          category: row.category,
          iconName: row.icon_name,
          expiryDays: Number(row.expiry_days) || 180,
          ewgScore: Number(row.ewg_score) || 1,
          note: row.note || undefined,
          image: row.image_url || undefined,
          stepType: row.step_type || undefined,
          activeIngredients: Array.isArray(row.active_ingredients)
            ? row.active_ingredients
            : undefined,
          inciList: row.inci_list || undefined,
          addedDate: row.created_at
            ? new Date(row.created_at).toLocaleDateString('vi-VN')
            : undefined,
        }));
      }

      if (chatRes.data && chatRes.data.length > 0) {
        result.chat = chatRes.data.map((row: any) => ({
          id: row.id,
          sessionId: row.session_id || undefined,
          sender: row.sender,
          text: row.text,
          timestamp: new Date(row.created_at).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          bulletPoints: row.bullet_points || undefined,
          options: row.options || undefined,
        }));
      }

      // Optional P3 tables (safe if p3_features_migration.sql not yet run)
      try {
        const compRes = await supabase
          .from('routine_compliance_logs')
          .select('*')
          .eq('user_id', uid)
          .order('log_date', { ascending: false })
          .limit(90);
        if (!compRes.error && Array.isArray(compRes.data) && compRes.data.length > 0) {
          (result as any).complianceLogs = compRes.data.map((r: any) => ({
            id: String(r.id),
            date: String(r.log_date),
            morningDone: Boolean(r.morning_done),
            nightDone: Boolean(r.night_done),
            completedSteps: Number(r.completed_steps) || 0,
            totalSteps: Number(r.total_steps) || 0,
            note: r.note || undefined,
          }));
        }
      } catch {
        // Ignore if table not created yet
      }

      try {
        const sessRes = await supabase
          .from('chat_sessions')
          .select('*')
          .eq('user_id', uid)
          .order('updated_at', { ascending: false })
          .limit(30);
        if (!sessRes.error && Array.isArray(sessRes.data) && sessRes.data.length > 0) {
          const msgs = result.chat || [];
          (result as any).chatSessions = sessRes.data.map((s: any) => {
            const sMsgs = msgs.filter(m => m.sessionId === s.id);
            return {
              id: String(s.id),
              title: String(s.title || 'Hội thoại AI'),
              updatedAt: String(s.updated_at || s.created_at || new Date().toISOString()),
              messageCount: Math.max(Number(s.message_count) || 0, sMsgs.length),
              messages: sMsgs,
            };
          });
        }
      } catch {
        // Ignore if table not created yet
      }

      return result;
    } catch (err) {
      console.warn('pullFromSupabase warning:', err);
      return null;
    }
  },
  // 10. Fetch Live Public Catalog (Products & Ingredients managed in Web Admin)
  async fetchActiveCatalogFromSupabase(): Promise<{
    products: ProductItem[] | null;
    ingredients: import('../types').Ingredient[] | null;
  }> {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured()) {
      return { products: null, ingredients: null };
    }

    let products: ProductItem[] | null = null;
    let ingredients: import('../types').Ingredient[] | null = null;

    try {
      const { data: prodRows, error: prodErr } = await supabase
        .from('admin_catalog_products')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!prodErr && Array.isArray(prodRows) && prodRows.length > 0) {
        products = prodRows.map((r: any) => {
          const actives = Array.isArray(r.active_ingredients) ? r.active_ingredients : [];
          return {
            id: String(r.id),
            name: String(r.name || ''),
            brand: String(r.brand || 'PureSkin'),
            price: String(r.price || '0đ'),
            rating: 4.8,
            category:
              r.category === 'sunscreen' || r.category === 'makeup'
                ? r.category
                : 'skincare',
            iconName: r.category === 'sunscreen' ? 'sunny-outline' : 'water-outline',
            expiryDays: 180,
            ewgScore: Number(r.ewg_score ?? 1),
            stepType: r.step_type ? String(r.step_type) : undefined,
            activeIngredients: actives,
            suitableFor: r.suitable_for ? String(r.suitable_for) : undefined,
            inciList: actives.length > 0 ? actives.join(', ') : undefined,
          };
        });
      }
    } catch (err) {
      console.warn('[PureSkin DB] fetchActiveCatalog products fallback:', err);
    }

    try {
      let ingRes = await supabase
        .from('ingredients_catalog')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (ingRes.error && extractMissingColumnName(ingRes.error)) {
        ingRes = await supabase
          .from('ingredients_catalog')
          .select('*')
          .order('name', { ascending: true });
      }

      if (!ingRes.error && Array.isArray(ingRes.data) && ingRes.data.length > 0) {
        ingredients = ingRes.data.map((r: any) => {
          const rawRating = String(r.ewg_rating || r.rating || 'safe').toLowerCase();
          const ewgRating: 'safe' | 'caution' | 'warning' =
            rawRating === 'warning' || rawRating === 'high'
              ? 'warning'
              : rawRating === 'caution' || rawRating === 'moderate'
              ? 'caution'
              : 'safe';
          return {
            id: String(r.id),
            name: String(r.name || ''),
            vietnameseName: String(r.vietnamese_name || r.name || ''),
            benefits: String(r.benefits || r.function_desc || ''),
            ewgRating,
            phRange: String(r.ph_range || '5.0 - 6.0'),
            description: String(r.description || r.benefits || ''),
            howToUse: String(r.how_to_use || 'Sử dụng đều đặn sáng/tối theo hướng dẫn sản phẩm.'),
            synergy: Array.isArray(r.synergy) ? r.synergy : [],
            conflicts: Array.isArray(r.conflicts) ? r.conflicts : [],
          };
        });
      }
    } catch (err) {
      console.warn('[PureSkin DB] fetchActiveCatalog ingredients fallback:', err);
    }

    return { products, ingredients };
  },

  // 11. Fetch Live Admin Quiz Options & Public System Settings (Admin -> Mobile Sync)
  async fetchLiveAdminConfig(): Promise<{
    quizOptions: RemoteQuizOption[] | null;
    systemSettings: RemoteSystemSettings | null;
  }> {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured()) {
      return { quizOptions: null, systemSettings: null };
    }

    let quizOptions: RemoteQuizOption[] | null = null;
    let systemSettings: RemoteSystemSettings | null = null;

    const validGroups = new Set<RemoteQuizGroupKey>([
      'skin_type',
      'main_concern',
      'sensitivity',
      'lifestyle',
      'goals',
    ]);

    try {
      const { data: quizRows, error: quizErr } = await supabase
        .from('admin_quiz_options')
        .select('id, group_key, code, title, description, sort_order, is_active')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (!quizErr && Array.isArray(quizRows) && quizRows.length > 0) {
        quizOptions = quizRows
          .filter((r: any) => validGroups.has(r.group_key))
          .map((r: any) => ({
            id: String(r.id),
            groupKey: r.group_key as RemoteQuizGroupKey,
            code: String(r.code || r.id),
            title: String(r.title || ''),
            description: String(r.description || ''),
            sortOrder: Number(r.sort_order ?? 1),
          }))
          .filter(item => item.title.trim().length > 0);
      }
    } catch (err) {
      console.warn('[PureSkin DB] fetchLiveAdminConfig quiz fallback:', err);
    }

    try {
      const { data: settingsRow, error: settingsErr } = await supabase
        .from('admin_system_settings')
        .select(
          'ai_model, fallback_mode, daily_scan_limit, api_timeout_sec, auto_generate_routine, sensitive_filter_enabled, auto_error_logging, min_image_confidence'
        )
        .eq('id', 'default')
        .maybeSingle();

      if (!settingsErr && settingsRow) {
        systemSettings = {
          aiModel: String(settingsRow.ai_model || getOpenAiModel()),
          fallbackMode: String(
            settingsRow.fallback_mode || 'Chỉ dùng kết quả phân tích cloud'
          ),
          dailyScanLimit: Math.max(0, Number(settingsRow.daily_scan_limit ?? 10)),
          apiTimeoutSec: Math.max(5, Number(settingsRow.api_timeout_sec ?? 15)),
          autoGenerateRoutine: Boolean(settingsRow.auto_generate_routine ?? true),
          sensitiveFilterEnabled: Boolean(settingsRow.sensitive_filter_enabled ?? true),
          autoErrorLogging: Boolean(settingsRow.auto_error_logging ?? true),
          minImageConfidence: Math.max(50, Number(settingsRow.min_image_confidence ?? 80)),
        };
      }
    } catch (err) {
      console.warn('[PureSkin DB] fetchLiveAdminConfig settings fallback:', err);
    }

    return { quizOptions, systemSettings };
  },
};
