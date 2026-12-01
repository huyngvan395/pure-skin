import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserProfile,
  ScanResult,
  RoutinePlan,
  RoutineStep,
  JournalRecord,
  ProductItem,
  ChatMessage,
} from '../types';
import { getSupabase, isSupabaseConfigured } from './supabase';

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
      const [userRaw, scansRaw, routinesRaw, journalsRaw, shelfRaw, chatRaw, bookmarksRaw] =
        await Promise.all([
          AsyncStorage.getItem(getScopedKey(uid, 'user')),
          AsyncStorage.getItem(getScopedKey(uid, 'scans')),
          AsyncStorage.getItem(getScopedKey(uid, 'routines')),
          AsyncStorage.getItem(getScopedKey(uid, 'journals')),
          AsyncStorage.getItem(getScopedKey(uid, 'shelf')),
          AsyncStorage.getItem(getScopedKey(uid, 'chat')),
          AsyncStorage.getItem(getScopedKey(uid, 'bookmarks')),
        ]);

      return {
        user: userRaw ? (JSON.parse(userRaw) as UserProfile) : null,
        scans: scansRaw ? (JSON.parse(scansRaw) as ScanResult[]) : null,
        routines: routinesRaw ? (JSON.parse(routinesRaw) as RoutinePlan[]) : null,
        journals: journalsRaw ? (JSON.parse(journalsRaw) as JournalRecord[]) : null,
        shelf: shelfRaw ? (JSON.parse(shelfRaw) as ProductItem[]) : null,
        chat: chatRaw ? (JSON.parse(chatRaw) as ChatMessage[]) : null,
        bookmarks: bookmarksRaw ? (JSON.parse(bookmarksRaw) as string[]) : null,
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
      };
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
        await supabase.from('profiles').upsert({
          id: uid,
          full_name: user.name,
          email: user.email.trim().toLowerCase(),
          skin_type: user.skinType,
          concerns: user.concerns,
          goals: user.goals,
          location: user.location,
          joined_date: user.joinedDate,
          updated_at: new Date().toISOString(),
        });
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

      await AsyncStorage.setItem(getScopedKey(uid, 'scans'), JSON.stringify(scans));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newScan) {
        const imgUrl =
          typeof newScan.imageUri === 'string'
            ? newScan.imageUri
            : newScan.imageUri?.uri || null;

        await supabase.from('skin_scans').insert({
          user_id: uid,
          overall_score: newScan.overallScore,
          status_text: newScan.statusText,
          detected_skin_type: newScan.detectedSkinType || null,
          detected_concerns: newScan.detectedConcerns || [],
          image_url: imgUrl,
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
          recommended_routines: newScan.recommendedRoutines || null,
        });
      }
    } catch (err) {
      console.warn('saveScanHistory sync warning:', err);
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

  // 5. Save Journals (Local + Supabase)
  async saveJournals(journals: JournalRecord[], newEntry?: JournalRecord) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'journals'), JSON.stringify(journals));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newEntry) {
        await supabase.from('journal_entries').insert({
          user_id: uid,
          entry_date: newEntry.date,
          skin_condition: newEntry.skinCondition,
          note: newEntry.note,
          water_intake: newEntry.waterIntake,
          sleep_hours: newEntry.sleepHours,
        });
      }
    } catch (err) {
      console.warn('saveJournals sync warning:', err);
    }
  },

  // 6. Save Shelf Products (Local + Supabase)
  async saveShelfProducts(products: ProductItem[], newProduct?: ProductItem) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'shelf'), JSON.stringify(products));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newProduct) {
        await supabase.from('shelf_products').insert({
          user_id: uid,
          name: newProduct.name,
          brand: newProduct.brand,
          price: newProduct.price,
          rating: newProduct.rating,
          category: newProduct.category,
          icon_name: newProduct.iconName,
          expiry_days: newProduct.expiryDays,
          ewg_score: newProduct.ewgScore,
        });
      }
    } catch (err) {
      console.warn('saveShelfProducts sync warning:', err);
    }
  },

  // 7. Save Chat Messages (Local + Supabase)
  async saveChatMessages(messages: ChatMessage[], newMessage?: ChatMessage) {
    try {
      const uid = await this.getActiveUserId();
      if (!uid) return;

      await AsyncStorage.setItem(getScopedKey(uid, 'chat'), JSON.stringify(messages));

      const supabase = getSupabase();
      if (supabase && isSupabaseConfigured() && newMessage) {
        await supabase.from('chat_messages').insert({
          user_id: uid,
          sender: newMessage.sender,
          text: newMessage.text,
          bullet_points: newMessage.bulletPoints || null,
          options: newMessage.options || null,
        });
      }
    } catch (err) {
      console.warn('saveChatMessages sync warning:', err);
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
        result.profile = {
          name: profileRes.data.full_name,
          email: profileRes.data.email || '',
          skinType: profileRes.data.skin_type,
          concerns: profileRes.data.concerns || [],
          goals: profileRes.data.goals,
          location: profileRes.data.location || 'Việt Nam',
          joinedDate: profileRes.data.joined_date || '11/2026',
        };
      }

      if (scansRes.data && scansRes.data.length > 0) {
        result.scans = scansRes.data.map((row: any) => ({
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
          imageUri: row.image_url
            ? { uri: row.image_url }
            : require('../assets/images/result_face.png'),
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
          skinCondition: row.skin_condition,
          note: row.note,
          waterIntake: Number(row.water_intake) || 2.0,
          sleepHours: Number(row.sleep_hours) || 7.5,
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
        }));
      }

      if (chatRes.data && chatRes.data.length > 0) {
        result.chat = chatRes.data.map((row: any) => ({
          id: row.id,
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

      return result;
    } catch (err) {
      console.warn('pullFromSupabase warning:', err);
      return null;
    }
  },
};
