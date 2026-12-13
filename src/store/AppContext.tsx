import React, { createContext, useCallback, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import {
  UserProfile,
  RoutinePlan,
  RoutineStep,
  ScanResult,
  Article,
  ChatMessage,
  RootScreen,
  MainTab,
  AppModalType,
  Ingredient,
  ProductItem,
  JournalRecord,
  RoutineComplianceLog,
  ChatSessionSummary,
  RemoteQuizOption,
  RemoteSystemSettings,
} from '../types';
import {
  INITIAL_ROUTINES,
  LATEST_SCAN,
  ARTICLES,
  INGREDIENTS_DATABASE,
  SHELF_PRODUCTS,
} from '../constants/mockData';
import {
  loadStoredCredentials,
  getSupabase,
  getOpenAiModel,
  applyRemoteAiModelOverride,
  isSupabaseConfigured,
  isGeminiConfigured,
} from '../services/supabase';
import { databaseService } from '../services/databaseService';
import { chatWithSkincareAI } from '../services/aiService';
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_SCAN_IMAGE = require('../assets/images/result_face.png');

const DEFAULT_NEW_USER: UserProfile = {
  name: 'Người dùng PureSkin',
  email: '',
  skinType: 'Chưa quét khuôn mặt',
  concerns: ['Độ ẩm', 'Lỗ chân lông'],
  goals: 'Da khỏe mịn & đều màu chuẩn y khoa',
  joinedDate: new Date().toLocaleDateString('vi-VN', { month: '2-digit', year: 'numeric' }),
  location: 'Việt Nam',
  avatar: require('../assets/images/avatar_user.png'),
};

interface AppContextType {
  currentScreen: RootScreen;
  setCurrentScreen: (screen: RootScreen) => void;
  heatmapReturnScreen: RootScreen;
  openHeatmap: (returnTo?: RootScreen) => void;
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;

  // Modals overlay
  activeModal: AppModalType | null;
  setActiveModal: (modal: AppModalType | null) => void;

  user: UserProfile;
  updateUser: (updates: Partial<UserProfile>) => void;

  // Supabase & AI Connection Status
  isSupabaseReady: boolean;
  isGeminiReady: boolean;
  isAuthenticated: boolean;
  refreshConnectionStatus: () => Promise<void>;
  signInWithSupabase: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithSupabase: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ error?: string; info?: string }>;
  signOutUser: () => Promise<void>;

  // Routine workflow
  routines: RoutinePlan[];
  complianceLogs: RoutineComplianceLog[];
  toggleComplianceSlot: (isoDate: string, slot: 'morning' | 'night') => void;
  toggleRoutineStep: (routineId: string, stepId: string) => void;
  selectedRoutineStep: RoutineStep | null;
  setSelectedRoutineStep: (step: RoutineStep | null) => void;
  saveCustomRoutine: (routineType: 'morning' | 'night' | 'weekly', steps: RoutineStep[]) => void;
  applyRecommendedRoutines: (newRoutines: RoutinePlan[]) => void;
  addRoutineStep: (
    routineType: 'morning' | 'night' | 'weekly',
    step: Omit<RoutineStep, 'id'>
  ) => void;
  removeRoutineStep: (routineType: 'morning' | 'night' | 'weekly', stepId: string) => void;

  // Scan & Diagnostics
  latestScan: ScanResult;
  hasCompletedRealScan: boolean;
  scanHistory: ScanResult[];
  saveNewScan: (scan: ScanResult) => void;

  // Explore & Articles
  articles: Article[];
  selectedArticle: Article | null;
  setSelectedArticle: (article: Article | null) => void;
  bookmarkedArticleIds: string[];
  toggleBookmark: (articleId: string) => void;
  bookmarkedIngredientIds: string[];
  toggleIngredientBookmark: (ingredientId: string) => void;
  exportUserDataJson: () => string;
  deleteAccountAndData: () => Promise<void>;

  // Ingredients, Live Admin Catalog, Quiz & System Settings
  ingredients: Ingredient[];
  selectedIngredient: Ingredient | null;
  setSelectedIngredient: (ingredient: Ingredient | null) => void;
  catalogProducts: ProductItem[];
  quizOptions: RemoteQuizOption[];
  systemSettings: RemoteSystemSettings;
  shelfProducts: ProductItem[];
  addProductToShelf: (product: Omit<ProductItem, 'id'>) => void;
  removeProductFromShelf: (productId: string) => void;
  updateProductNote: (productId: string, note: string) => void;

  // Journal
  journalEntries: JournalRecord[];
  addJournalEntry: (entry: Omit<JournalRecord, 'id'>) => void;
  updateJournalEntryTags: (entryId: string, tags: string[]) => void;

  // AI Chat & Voice (Multi-session)
  chatMessages: ChatMessage[];
  chatSessions: ChatSessionSummary[];
  activeChatSessionId: string;
  startNewChatSession: () => void;
  selectChatSession: (sessionId: string) => void;
  deleteChatSession: (sessionId: string) => void;
  isAiTyping: boolean;
  sendChatMessage: (text: string) => Promise<void>;
  clearChatHistory: () => void;
  isVoiceActive: boolean;
  setIsVoiceActive: (active: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<RootScreen>('welcome');
  const [heatmapReturnScreen, setHeatmapReturnScreen] = useState<RootScreen>('main');
  const [activeTab, setActiveTab] = useState<MainTab>('analysis');
  const openHeatmap = (returnTo: RootScreen = 'main') => {
    setHeatmapReturnScreen(returnTo);
    setCurrentScreen('heatmap');
  };
  const [activeModal, setActiveModal] = useState<AppModalType | null>(null);

  const [user, setUser] = useState<UserProfile>(DEFAULT_NEW_USER);
  const [routines, setRoutines] = useState<RoutinePlan[]>(INITIAL_ROUTINES);
  const [selectedRoutineStep, setSelectedRoutineStep] = useState<RoutineStep | null>(null);

  const [scanHistory, setScanHistory] = useState<ScanResult[]>([]);
  const [articles] = useState<Article[]>(ARTICLES);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [bookmarkedArticleIds, setBookmarkedArticleIds] = useState<string[]>([]);
  const [bookmarkedIngredientIds, setBookmarkedIngredientIds] = useState<string[]>([]);

  const [ingredients, setIngredients] = useState<Ingredient[]>(INGREDIENTS_DATABASE);
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>(SHELF_PRODUCTS);
  const [quizOptions, setQuizOptions] = useState<RemoteQuizOption[]>([]);
  const [systemSettings, setSystemSettings] = useState<RemoteSystemSettings>({
    aiModel: getOpenAiModel(),
    fallbackMode: 'Chỉ dùng kết quả phân tích cloud',
    dailyScanLimit: 10,
    apiTimeoutSec: 15,
    autoGenerateRoutine: true,
    sensitiveFilterEnabled: true,
    autoErrorLogging: true,
    minImageConfidence: 80,
  });
  const [shelfProducts, setShelfProducts] = useState<ProductItem[]>(SHELF_PRODUCTS);

  const [journalEntries, setJournalEntries] = useState<JournalRecord[]>([]);
  const [complianceLogs, setComplianceLogs] = useState<RoutineComplianceLog[]>([]);

  const [chatSessions, setChatSessions] = useState<ChatSessionSummary[]>([]);
  const [activeChatSessionId, setActiveChatSessionId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isAiTyping, setIsAiTyping] = useState<boolean>(false);
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);

  const [isSupabaseReady, setIsSupabaseReady] = useState<boolean>(isSupabaseConfigured());
  const [isGeminiReady, setIsGeminiReady] = useState<boolean>(isGeminiConfigured());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [activeUid, setActiveUid] = useState<string | null>(null);
  const userRef = useRef<UserProfile>(user);
  const isSilentSyncingRef = useRef<boolean>(false);
  const lastSilentSyncAtRef = useRef<number>(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const hasCompletedRealScan = scanHistory.length > 0;
  const latestScan = scanHistory[0] || LATEST_SCAN;

  const generateClientUuid = (): string => {
    const s4 = () =>
      Math.floor((1 + Math.random()) * 0x10000)
        .toString(16)
        .substring(1);
    return `${s4()}${s4()}-${s4()}-4${s4().slice(1)}-a${s4().slice(1)}-${s4()}${s4()}${s4()}`;
  };

  const getTodayIsoDate = (): string => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const createWelcomeChatForUser = (
    profile: UserProfile,
    scan?: ScanResult,
    sessionId?: string
  ): ChatMessage => ({
    id: `msg_init_${Date.now()}`,
    sessionId,
    text: scan
      ? `Xin chào ${profile.name}! Mình đã đồng bộ kết quả quét khuôn mặt gần nhất của bạn (${scan.overallScore}/100 điểm · ${scan.detectedSkinType || profile.skinType}). Bạn muốn mình tư vấn sản phẩm thực tế hay phác đồ điều trị nào?`
      : `Xin chào ${profile.name}! Mình là Trợ lý Bác sĩ Da liễu AI của PureSkin. Hãy thực hiện quét khuôn mặt thật ở tab Phân tích hoặc hỏi mình về các sản phẩm thực tế phù hợp nhé!`,
    sender: 'ai',
    timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    options: [
      'Tôi cần tên các sản phẩm thực tế để tôi có thể mua',
      'Lịch kết hợp BHA và Retinol trong tuần?',
      'Gợi ý kem chống nắng phù hợp',
    ],
  });

  const hydrateUserSessionData = async (
    uid: string,
    fallbackName: string,
    fallbackEmail: string
  ) => {
    databaseService.setActiveUserId(uid);
    setActiveUid(uid);

    const local = await databaseService.loadUserLocalState(uid);
    const remote = await databaseService.pullFromSupabase(uid);

    const mergedProfile: UserProfile = {
      ...DEFAULT_NEW_USER,
      ...(local.user || {}),
      ...(remote?.profile || {}),
      name:
        remote?.profile?.name ||
        local.user?.name ||
        fallbackName ||
        fallbackEmail.split('@')[0] ||
        'Người dùng PureSkin',
      email: remote?.profile?.email || local.user?.email || fallbackEmail,
      avatar: resolveImageSource(
        remote?.profile?.avatar ?? local.user?.avatar,
        DEFAULT_NEW_USER.avatar
      ),
    };

    setUser(mergedProfile);
    await databaseService.saveUserProfile(mergedProfile);

    const rawMergedScans =
      remote?.scans && remote.scans.length > 0
        ? remote.scans
        : local.scans && local.scans.length > 0
        ? local.scans
        : [];
    const mergedScans = rawMergedScans.map(s => ({
      ...s,
      imageUri: resolveImageSource(s.imageUri, DEFAULT_SCAN_IMAGE),
    }));
    setScanHistory(mergedScans);

    const mergedRoutines =
      remote?.routines && remote.routines.length > 0
        ? remote.routines
        : local.routines && local.routines.length > 0
        ? local.routines
        : mergedScans[0]?.recommendedRoutines || INITIAL_ROUTINES;
    setRoutines(mergedRoutines);

    const mergedJournals =
      remote?.journals && remote.journals.length > 0
        ? remote.journals
        : local.journals && local.journals.length > 0
        ? local.journals
        : [];
    setJournalEntries(mergedJournals);

    const mergedShelf =
      remote?.shelf && remote.shelf.length > 0
        ? remote.shelf
        : local.shelf && local.shelf.length > 0
        ? local.shelf
        : SHELF_PRODUCTS;
    setShelfProducts(mergedShelf);

    const mergedChat =
      remote?.chat && remote.chat.length > 0
        ? remote.chat
        : local.chat && local.chat.length > 0
        ? local.chat
        : [createWelcomeChatForUser(mergedProfile, mergedScans[0])];
    setChatMessages(mergedChat);

    const remoteComp = (remote as any)?.complianceLogs as RoutineComplianceLog[] | undefined;
    const mergedCompliance =
      remoteComp && remoteComp.length > 0
        ? remoteComp
        : local.complianceLogs && local.complianceLogs.length > 0
        ? local.complianceLogs
        : [];
    setComplianceLogs(mergedCompliance);

    const remoteSessions = (remote as any)?.chatSessions as ChatSessionSummary[] | undefined;
    const mergedSessions =
      remoteSessions && remoteSessions.length > 0
        ? remoteSessions
        : local.chatSessions && local.chatSessions.length > 0
        ? local.chatSessions
        : [
            {
              id: generateClientUuid(),
              title:
                mergedChat.find(m => m.sender === 'user')?.text.slice(0, 44) ||
                'Tư vấn làn da cùng PureSkin',
              updatedAt: new Date().toISOString(),
              messageCount: mergedChat.length,
              messages: mergedChat,
            },
          ];
    setChatSessions(mergedSessions);
    setActiveChatSessionId(mergedSessions[0].id);
    if (mergedSessions[0].messages && mergedSessions[0].messages.length > 0) {
      setChatMessages(mergedSessions[0].messages);
    }

    if (local.bookmarks) {
      setBookmarkedArticleIds(local.bookmarks);
    }
  };

  const syncLiveCatalogFromSupabase = useCallback(async () => {
    const [liveCatalog, liveAdminConfig] = await Promise.all([
      databaseService.fetchActiveCatalogFromSupabase(),
      databaseService.fetchLiveAdminConfig(),
    ]);
    if (liveCatalog.products && liveCatalog.products.length > 0) {
      setCatalogProducts(liveCatalog.products);
    }
    if (liveCatalog.ingredients && liveCatalog.ingredients.length > 0) {
      setIngredients(liveCatalog.ingredients);
    }
    if (liveAdminConfig.quizOptions && liveAdminConfig.quizOptions.length > 0) {
      setQuizOptions(liveAdminConfig.quizOptions);
    }
    if (liveAdminConfig.systemSettings) {
      applyRemoteAiModelOverride(liveAdminConfig.systemSettings.aiModel);
      setSystemSettings({
        ...liveAdminConfig.systemSettings,
        aiModel: getOpenAiModel(),
      });
    }
  }, []);

  const syncRemoteStateSilently = useCallback(
    async (explicitUid?: string, force?: boolean) => {
      const uid = explicitUid || activeUid;
      if (!uid || !isSupabaseConfigured()) return;

      const now = Date.now();
      if (isSilentSyncingRef.current) return;
      if (!force && now - lastSilentSyncAtRef.current < 1500) return;

      isSilentSyncingRef.current = true;
      lastSilentSyncAtRef.current = now;
      try {
        const [remote] = await Promise.all([
          databaseService.pullFromSupabase(uid),
          syncLiveCatalogFromSupabase(),
        ]);
        if (!remote) return;

        if (remote.profile) {
          const prev = userRef.current;
          const nextProfile: UserProfile = {
            ...prev,
            ...remote.profile,
            name: remote.profile?.name || prev.name,
            email: remote.profile?.email || prev.email,
            avatar: remote.profile?.avatar
              ? resolveImageSource(remote.profile.avatar, prev.avatar || DEFAULT_NEW_USER.avatar)
              : prev.avatar,
          };
          const unchanged =
            prev.name === nextProfile.name &&
            prev.email === nextProfile.email &&
            prev.skinType === nextProfile.skinType &&
            prev.goals === nextProfile.goals &&
            prev.location === nextProfile.location &&
            prev.sensitivity === nextProfile.sensitivity &&
            prev.joinedDate === nextProfile.joinedDate &&
            JSON.stringify(prev.concerns || []) === JSON.stringify(nextProfile.concerns || []) &&
            JSON.stringify(prev.lifestyle || []) === JSON.stringify(nextProfile.lifestyle || []) &&
            prev.avatar === nextProfile.avatar;
          if (!unchanged) {
            userRef.current = nextProfile;
            setUser(nextProfile);
            void databaseService.cacheUserProfileLocally(uid, nextProfile);
          }
        }

        if (remote.scans && remote.scans.length > 0) {
          const mappedScans = remote.scans.map(s => ({
            ...s,
            imageUri: resolveImageSource(s.imageUri, DEFAULT_SCAN_IMAGE),
          }));
          setScanHistory(mappedScans);
        }

        if (remote.routines && remote.routines.length > 0) {
          setRoutines(remote.routines);
        }

        if (remote.journals) {
          setJournalEntries(remote.journals);
        }

        if (remote.shelf && remote.shelf.length > 0) {
          setShelfProducts(remote.shelf);
        }

        const remoteComp = (remote as any)?.complianceLogs as RoutineComplianceLog[] | undefined;
        if (remoteComp && remoteComp.length > 0) {
          setComplianceLogs(remoteComp);
        }
      } catch {
        // Silent background sync must never interrupt UI
      } finally {
        isSilentSyncingRef.current = false;
      }
    },
    [activeUid, syncLiveCatalogFromSupabase]
  );

  // Live Auto-Sync: Supabase Realtime + App Foreground / Web Focus + Active Polling Fallback
  useEffect(() => {
    if (!isAuthenticated || !activeUid || !isSupabaseReady) return;
    const supabase = getSupabase();
    if (!supabase) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleSync = (force = false) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void syncRemoteStateSilently(activeUid, force);
      }, 350);
    };

    // 1. Supabase Realtime (instant updates when Realtime Replication is enabled)
    const channel = supabase
      .channel(`pureskin-mobile-sync-${activeUid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${activeUid}` },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'skin_scans', filter: `user_id=eq.${activeUid}` },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'routines', filter: `user_id=eq.${activeUid}` },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'routine_steps' },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'routine_compliance_logs',
          filter: `user_id=eq.${activeUid}`,
        },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'journal_entries', filter: `user_id=eq.${activeUid}` },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shelf_products', filter: `user_id=eq.${activeUid}` },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_quiz_options' },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_catalog_products' },
        () => scheduleSync(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_system_settings' },
        () => scheduleSync(true)
      )
      .subscribe();

    // 2. Native App Foreground listener
    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        void syncRemoteStateSilently(activeUid, true);
      }
    });

    // 3. Web Tab Visibility & Window Focus listeners
    const onWebFocus = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        void syncRemoteStateSilently(activeUid, true);
      }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.addEventListener('focus', onWebFocus);
      document.addEventListener('visibilitychange', onWebFocus);
    }

    // 4. Lightweight active-foreground fallback (10s) so edits in Supabase Dashboard appear even without Realtime publication
    const pollId = setInterval(() => {
      if (Platform.OS === 'web') {
        if (typeof document !== 'undefined' && document.hidden) return;
      } else if (AppState.currentState !== 'active') {
        return;
      }
      void syncRemoteStateSilently(activeUid, false);
    }, 10000);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollId);
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
        window.removeEventListener('focus', onWebFocus);
        document.removeEventListener('visibilitychange', onWebFocus);
      }
      void supabase.removeChannel(channel);
    };
  }, [isAuthenticated, activeUid, isSupabaseReady, syncRemoteStateSilently]);

  const refreshConnectionStatus = useCallback(async () => {
    await loadStoredCredentials();
    setIsSupabaseReady(isSupabaseConfigured());
    setIsGeminiReady(isGeminiConfigured());
    await syncLiveCatalogFromSupabase();
    if (activeUid) {
      await syncRemoteStateSilently(activeUid, true);
    }
  }, [activeUid, syncLiveCatalogFromSupabase, syncRemoteStateSilently]);

  useEffect(() => {
    let active = true;
    loadStoredCredentials().then(async () => {
      if (!active) return;
      setIsSupabaseReady(isSupabaseConfigured());
      setIsGeminiReady(isGeminiConfigured());
      await syncLiveCatalogFromSupabase();
    });
    return () => {
      active = false;
    };
  }, [syncLiveCatalogFromSupabase]);

  const signUpWithSupabase = async (
    name: string,
    email: string,
    password: string
  ): Promise<{ error?: string; info?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || cleanEmail.split('@')[0];

    if (password.length < 6) {
      return { error: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.' };
    }

    const supabase = getSupabase();
    if (supabase && isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName },
          },
        });

        if (!error && data?.user) {
          // Confirm email via RPC if possible so immediate login works
          try {
            await supabase.rpc('confirm_user_email', { target_email: cleanEmail });
          } catch {
            // Ignore if RPC not created yet
          }

          const uid = data.user.id;
          await databaseService.registerVerifiedAccount(cleanName, cleanEmail, password, uid);
          setIsAuthenticated(true);
          await hydrateUserSessionData(uid, cleanName, cleanEmail);
          return {};
        }

        if (error) {
          const errMsg = error.message.toLowerCase();

          // Case 1: User already exists in Supabase Auth -> try signing in with the provided password
          if (errMsg.includes('already registered') || errMsg.includes('already exists')) {
            try {
              await supabase.rpc('confirm_user_email', { target_email: cleanEmail });
            } catch {
              // Ignore
            }
            const signInRes = await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password,
            });
            if (!signInRes.error && signInRes.data?.user) {
              const uid = signInRes.data.user.id;
              await databaseService.registerVerifiedAccount(cleanName, cleanEmail, password, uid);
              setIsAuthenticated(true);
              await hydrateUserSessionData(uid, cleanName, cleanEmail);
              return {};
            }
            return {
              error:
                'Email này đã được đăng ký trước đó. Vui lòng chuyển sang chế độ "Đăng nhập" và nhập đúng mật khẩu của bạn.',
            };
          }

          // Case 2: Supabase Free Tier SMTP hit "email rate limit exceeded"
          // Automatically bypass email confirmation and activate account directly!
          if (
            errMsg.includes('rate limit') ||
            errMsg.includes('over_email_send_rate_limit') ||
            errMsg.includes('email not confirmed')
          ) {
            const verified = await databaseService.registerVerifiedAccount(
              cleanName,
              cleanEmail,
              password
            );
            setIsAuthenticated(true);
            await hydrateUserSessionData(verified.uid, verified.name, verified.email);
            return {};
          }

          return { error: `Lỗi đăng ký: ${error.message}` };
        }
      } catch (err: any) {
        const errMsg = (err?.message || '').toLowerCase();
        if (errMsg.includes('rate limit') || errMsg.includes('over_email_send_rate_limit')) {
          const verified = await databaseService.registerVerifiedAccount(
            cleanName,
            cleanEmail,
            password
          );
          setIsAuthenticated(true);
          await hydrateUserSessionData(verified.uid, verified.name, verified.email);
          return {};
        }
        return { error: err?.message || 'Lỗi khi đăng ký tài khoản với Supabase.' };
      }
    }

    // Direct verified account registration
    const verified = await databaseService.registerVerifiedAccount(
      cleanName,
      cleanEmail,
      password
    );
    setIsAuthenticated(true);
    await hydrateUserSessionData(verified.uid, verified.name, verified.email);
    return {};
  };

  const signInWithSupabase = async (
    email: string,
    password: string
  ): Promise<{ error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const supabase = getSupabase();

    if (supabase && isSupabaseConfigured()) {
      try {
        let { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        // If email not confirmed yet, auto-confirm via RPC and retry once
        if (error && error.message.toLowerCase().includes('email not confirmed')) {
          try {
            await supabase.rpc('confirm_user_email', { target_email: cleanEmail });
            const retry = await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password,
            });
            data = retry.data;
            error = retry.error;
          } catch {
            // Ignore
          }
        }

        if (!error && data?.user) {
          const uid = data.user.id;
          const name =
            data.user.user_metadata?.full_name || cleanEmail.split('@')[0];
          await databaseService.registerVerifiedAccount(name, cleanEmail, password, uid);
          setIsAuthenticated(true);
          await hydrateUserSessionData(uid, name, cleanEmail);
          return {};
        }

        // Check if account was registered directly in Supabase PostgreSQL during SMTP rate-limit window
        const localCheck = await databaseService.verifyStoredAccount(cleanEmail, password);
        if (localCheck.account) {
          setIsAuthenticated(true);
          await hydrateUserSessionData(
            localCheck.account.uid,
            localCheck.account.name,
            localCheck.account.email
          );
          return {};
        }

        if (error) {
          const lowerErr = error.message.toLowerCase();
          if (lowerErr.includes('rate limit') || lowerErr.includes('over_email_send_rate_limit')) {
            const autoName = cleanEmail.split('@')[0];
            const verified = await databaseService.registerVerifiedAccount(autoName, cleanEmail, password);
            setIsAuthenticated(true);
            await hydrateUserSessionData(verified.uid, verified.name, verified.email);
            return {};
          }
          if (lowerErr.includes('invalid login credentials')) {
            return {
              error:
                'Email hoặc mật khẩu không chính xác (hoặc tài khoản chưa được đăng ký).',
            };
          }
          if (lowerErr.includes('email not confirmed')) {
            return {
              error:
                'Tài khoản đang chờ xác nhận email từ Supabase. Vui lòng tắt "Confirm email" trong Supabase Dashboard → Authentication → Providers → Email hoặc chạy lại file supabase/schema.sql.',
            };
          }
          return { error: error.message };
        }
      } catch (err: any) {
        const errMsg = (err?.message || '').toLowerCase();
        if (errMsg.includes('rate limit') || errMsg.includes('over_email_send_rate_limit')) {
          const autoName = cleanEmail.split('@')[0];
          const verified = await databaseService.registerVerifiedAccount(autoName, cleanEmail, password);
          setIsAuthenticated(true);
          await hydrateUserSessionData(verified.uid, verified.name, verified.email);
          return {};
        }
        return { error: err?.message || 'Lỗi khi đăng nhập với Supabase.' };
      }
    }

    const verified = await databaseService.verifyStoredAccount(cleanEmail, password);
    if (verified.error || !verified.account) {
      return { error: verified.error || 'Email hoặc mật khẩu không chính xác.' };
    }

    setIsAuthenticated(true);
    await hydrateUserSessionData(
      verified.account.uid,
      verified.account.name,
      verified.account.email
    );
    return {};
  };

  const signOutUser = async () => {
    const supabase = getSupabase();
    if (supabase && isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore
      }
    }
    await databaseService.clearActiveSession();
    setActiveUid(null);
    setIsAuthenticated(false);
    setUser(DEFAULT_NEW_USER);
    setScanHistory([]);
    setJournalEntries([]);
    setCurrentScreen('login');
  };

  const updateUser = (updates: Partial<UserProfile>) => {
    setUser(prev => {
      const sanitizedUpdates: Partial<UserProfile> = { ...updates };
      if ('avatar' in updates) {
        sanitizedUpdates.avatar = resolveImageSource(
          updates.avatar,
          DEFAULT_NEW_USER.avatar
        );
      }
      const next = { ...prev, ...sanitizedUpdates };
      databaseService.saveUserProfile(next);
      return next;
    });
  };

  const syncTodayComplianceFromRoutines = (nextRoutines: RoutinePlan[]) => {
    const today = getTodayIsoDate();
    const morning = nextRoutines.find(r => r.type === 'morning');
    const night = nextRoutines.find(r => r.type === 'night');
    const morningDone = Boolean(morning && morning.totalSteps > 0 && morning.completedSteps >= morning.totalSteps);
    const nightDone = Boolean(night && night.totalSteps > 0 && night.completedSteps >= night.totalSteps);
    const completedSteps = (morning?.completedSteps || 0) + (night?.completedSteps || 0);
    const totalSteps = (morning?.totalSteps || 0) + (night?.totalSteps || 0);

    setComplianceLogs(prev => {
      const existing = prev.find(l => l.date === today);
      const updatedLog: RoutineComplianceLog = {
        id: existing?.id || `comp_${today}`,
        date: today,
        morningDone,
        nightDone,
        completedSteps,
        totalSteps,
        note: existing?.note,
      };
      const next = [updatedLog, ...prev.filter(l => l.date !== today)];
      databaseService.saveComplianceLogs(next, updatedLog);
      return next;
    });
  };

  const toggleComplianceSlot = (isoDate: string, slot: 'morning' | 'night') => {
    setComplianceLogs(prev => {
      const existing = prev.find(l => l.date === isoDate);
      const morningDone = slot === 'morning' ? !(existing?.morningDone ?? false) : (existing?.morningDone ?? false);
      const nightDone = slot === 'night' ? !(existing?.nightDone ?? false) : (existing?.nightDone ?? false);
      const updatedLog: RoutineComplianceLog = {
        id: existing?.id || `comp_${isoDate}`,
        date: isoDate,
        morningDone,
        nightDone,
        completedSteps: (morningDone ? 4 : 0) + (nightDone ? 4 : 0),
        totalSteps: 8,
        note: existing?.note,
      };
      const next = [updatedLog, ...prev.filter(l => l.date !== isoDate)];
      databaseService.saveComplianceLogs(next, updatedLog);
      return next;
    });
  };

  const toggleRoutineStep = (routineId: string, stepId: string) => {
    setRoutines(prev => {
      const next = prev.map(routine => {
        if (routine.id !== routineId) return routine;
        const updatedSteps = routine.steps.map(step => {
          if (step.id !== stepId) return step;
          return { ...step, completed: !step.completed };
        });
        const completedCount = updatedSteps.filter(s => s.completed).length;
        return {
          ...routine,
          steps: updatedSteps,
          completedSteps: completedCount,
        };
      });
      databaseService.saveRoutines(next);
      syncTodayComplianceFromRoutines(next);
      return next;
    });
  };

  const saveCustomRoutine = (
    routineType: 'morning' | 'night' | 'weekly',
    steps: RoutineStep[]
  ) => {
    setRoutines(prev => {
      const next = prev.map(routine => {
        if (routine.type !== routineType) return routine;
        const totalDuration = steps.reduce((sum, s) => sum + (s.durationMinutes || 2), 0);
        return {
          ...routine,
          subtitle: `${steps.length} bước · ${totalDuration} phút`,
          steps,
          totalSteps: steps.length,
          completedSteps: steps.filter(s => s.completed).length,
        };
      });
      databaseService.saveRoutines(next);
      return next;
    });
  };

  const applyRecommendedRoutines = (newRoutines: RoutinePlan[]) => {
    if (!newRoutines || newRoutines.length === 0) return;
    setRoutines(newRoutines);
    databaseService.saveRoutines(newRoutines);
  };

  const addRoutineStep = (
    routineType: 'morning' | 'night' | 'weekly',
    step: Omit<RoutineStep, 'id'>
  ) => {
    const newStep: RoutineStep = {
      ...step,
      id: `custom_${Date.now()}`,
    };
    setRoutines(prev => {
      const next = prev.map(routine => {
        if (routine.type !== routineType) return routine;
        const updated = [...routine.steps, newStep];
        return {
          ...routine,
          steps: updated,
          totalSteps: updated.length,
          completedSteps: updated.filter(s => s.completed).length,
        };
      });
      databaseService.saveRoutines(next);
      return next;
    });
  };

  const removeRoutineStep = (routineType: 'morning' | 'night' | 'weekly', stepId: string) => {
    setRoutines(prev => {
      const next = prev.map(routine => {
        if (routine.type !== routineType) return routine;
        const updated = routine.steps.filter(s => s.id !== stepId);
        return {
          ...routine,
          steps: updated,
          totalSteps: updated.length,
          completedSteps: updated.filter(s => s.completed).length,
        };
      });
      databaseService.saveRoutines(next);
      return next;
    });
  };

  const saveNewScan = (scan: ScanResult) => {
    const normalizedImageSource = resolveImageSource(scan.imageUri, DEFAULT_SCAN_IMAGE);
    const normalizedScan: ScanResult = {
      ...scan,
      imageUri: normalizedImageSource,
    };

    setScanHistory(prev => {
      const filtered = prev.filter(s => s.id !== normalizedScan.id);
      const next = [normalizedScan, ...filtered];
      databaseService.saveScanHistory(next, normalizedScan);
      return next;
    });

    // Automatically update user's profile avatar with the newly scanned face image and diagnosed skin attributes
    const userUpdates: Partial<UserProfile> = {};
    const safeAvatar = resolveImageSource(normalizedScan.imageUri);
    if (safeAvatar) {
      userUpdates.avatar = safeAvatar;
    }
    if (normalizedScan.detectedSkinType) {
      userUpdates.skinType = normalizedScan.detectedSkinType;
    }
    if (normalizedScan.detectedConcerns && normalizedScan.detectedConcerns.length > 0) {
      userUpdates.concerns = normalizedScan.detectedConcerns;
    }
    if (Object.keys(userUpdates).length > 0) {
      updateUser(userUpdates);
    }

    // Automatically apply the personalized skincare routines diagnosed from this face scan!
    if (normalizedScan.recommendedRoutines && normalizedScan.recommendedRoutines.length > 0) {
      setRoutines(normalizedScan.recommendedRoutines);
      databaseService.saveRoutines(normalizedScan.recommendedRoutines);
    }
  };

  const toggleBookmark = (articleId: string) => {
    setBookmarkedArticleIds(prev => {
      const next = prev.includes(articleId)
        ? prev.filter(id => id !== articleId)
        : [...prev, articleId];
      databaseService.saveBookmarks(next);
      return next;
    });
  };

  const toggleIngredientBookmark = (ingredientId: string) => {
    setBookmarkedIngredientIds(prev =>
      prev.includes(ingredientId)
        ? prev.filter(id => id !== ingredientId)
        : [...prev, ingredientId]
    );
  };

  const exportUserDataJson = (): string => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'PureSkin AI v2.1.4',
      profile: {
        name: user.name,
        email: user.email,
        skinType: user.skinType,
        concerns: user.concerns,
        sensitivity: user.sensitivity || 'Trung bình',
        goals: user.goals,
        gender: user.gender || 'Nam',
        birthYear: user.birthYear || '2002',
        location: user.location,
      },
      summary: {
        scanCount: scanHistory.length,
        journalCount: journalEntries.length,
        shelfProductCount: shelfProducts.length,
        savedArticleCount: bookmarkedArticleIds.length,
        savedIngredientCount: bookmarkedIngredientIds.length,
      },
      scans: scanHistory.map(s => ({
        id: s.id,
        date: s.date,
        overallScore: s.overallScore,
        detectedSkinType: s.detectedSkinType,
      })),
      journals: journalEntries,
      shelfProducts: shelfProducts.map(p => ({
        name: p.name,
        brand: p.brand,
        price: p.price,
        note: p.note || '',
      })),
    };
    return JSON.stringify(payload, null, 2);
  };

  const deleteAccountAndData = async () => {
    setBookmarkedArticleIds([]);
    setBookmarkedIngredientIds([]);
    setScanHistory([]);
    setJournalEntries([]);
    setComplianceLogs([]);
    setShelfProducts([]);
    await signOutUser();
  };

  const addProductToShelf = (product: Omit<ProductItem, 'id'>) => {
    const newProd: ProductItem = {
      ...product,
      id: `p_${Date.now()}`,
    };
    setShelfProducts(prev => {
      const next = [newProd, ...prev];
      databaseService.saveShelfProducts(next, newProd);
      return next;
    });
  };

  const removeProductFromShelf = (productId: string) => {
    setShelfProducts(prev => {
      const next = prev.filter(p => p.id !== productId);
      databaseService.saveShelfProducts(next);
      return next;
    });
  };

  const updateProductNote = (productId: string, note: string) => {
    setShelfProducts(prev => {
      let target: ProductItem | undefined;
      const next = prev.map(p => {
        if (p.id !== productId) return p;
        target = { ...p, note: note.trim() || undefined };
        return target;
      });
      if (target) {
        databaseService.updateShelfProductNote(next, target, note.trim());
      }
      return next;
    });
  };

  const addJournalEntry = (entry: Omit<JournalRecord, 'id'>) => {
    const newEntry: JournalRecord = {
      ...entry,
      isoDate: entry.isoDate || getTodayIsoDate(),
      tags: entry.tags || [],
      id: `j_${Date.now()}`,
    };
    setJournalEntries(prev => {
      const next = [newEntry, ...prev];
      databaseService.saveJournals(next, newEntry);
      return next;
    });
  };

  const updateJournalEntryTags = (entryId: string, tags: string[]) => {
    setJournalEntries(prev => {
      const next = prev.map(e => (e.id === entryId ? { ...e, tags } : e));
      databaseService.saveJournals(next);
      return next;
    });
  };

  const updateSessionRecord = (
    sessionId: string,
    messages: ChatMessage[],
    titleOverride?: string
  ) => {
    setChatSessions(prev => {
      const existing = prev.find(s => s.id === sessionId);
      const firstUserText = messages.find(m => m.sender === 'user')?.text;
      const resolvedTitle =
        titleOverride ||
        (firstUserText ? firstUserText.slice(0, 48) : existing?.title || 'Cuộc trò chuyện mới');
      const updatedSession: ChatSessionSummary = {
        id: sessionId,
        title: resolvedTitle,
        updatedAt: new Date().toISOString(),
        messageCount: messages.length,
        messages,
      };
      const next = [updatedSession, ...prev.filter(s => s.id !== sessionId)];
      databaseService.saveChatSessions(next, updatedSession);
      return next;
    });
  };

  const startNewChatSession = () => {
    const newId = generateClientUuid();
    const welcome = createWelcomeChatForUser(user, scanHistory[0], newId);
    const initMessages = [welcome];
    setActiveChatSessionId(newId);
    setChatMessages(initMessages);
    updateSessionRecord(newId, initMessages, 'Cuộc trò chuyện mới');
  };

  const selectChatSession = (sessionId: string) => {
    const found = chatSessions.find(s => s.id === sessionId);
    if (!found) return;
    setActiveChatSessionId(found.id);
    const msgs =
      found.messages && found.messages.length > 0
        ? found.messages
        : [createWelcomeChatForUser(user, scanHistory[0], found.id)];
    setChatMessages(msgs);
  };

  const deleteChatSession = (sessionId: string) => {
    databaseService.deleteChatSessionRemote(sessionId);
    setChatSessions(prev => {
      const remaining = prev.filter(s => s.id !== sessionId);
      if (remaining.length === 0) {
        const freshId = generateClientUuid();
        const welcome = createWelcomeChatForUser(user, scanHistory[0], freshId);
        const freshSession: ChatSessionSummary = {
          id: freshId,
          title: 'Cuộc trò chuyện mới',
          updatedAt: new Date().toISOString(),
          messageCount: 1,
          messages: [welcome],
        };
        setActiveChatSessionId(freshId);
        setChatMessages([welcome]);
        databaseService.saveChatSessions([freshSession], freshSession);
        return [freshSession];
      }
      if (activeChatSessionId === sessionId) {
        setActiveChatSessionId(remaining[0].id);
        setChatMessages(
          remaining[0].messages.length > 0
            ? remaining[0].messages
            : [createWelcomeChatForUser(user, scanHistory[0], remaining[0].id)]
        );
      }
      databaseService.saveChatSessions(remaining);
      return remaining;
    });
  };

  const sendChatMessage = async (text: string) => {
    const currentSessionId = activeChatSessionId || generateClientUuid();
    if (!activeChatSessionId) setActiveChatSessionId(currentSessionId);

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sessionId: currentSessionId,
      text,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    const updatedWithUser = [...chatMessages, userMsg];
    setChatMessages(updatedWithUser);
    databaseService.saveChatMessages(updatedWithUser, userMsg);
    updateSessionRecord(currentSessionId, updatedWithUser);

    setIsAiTyping(true);
    try {
      const aiPayload = await chatWithSkincareAI({
        userMessage: text,
        userProfile: user,
        latestScan,
        hasCompletedRealScan,
        routines,
        shelfProducts,
        chatHistory: updatedWithUser,
      });

      const botReply: ChatMessage = {
        id: `ai_${Date.now()}`,
        sessionId: currentSessionId,
        text: aiPayload.text,
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        bulletPoints: aiPayload.bulletPoints,
        options: aiPayload.options,
        recommendedProducts: aiPayload.recommendedProducts,
      };

      setChatMessages(prev => {
        const next = [...prev, botReply];
        databaseService.saveChatMessages(next, botReply);
        updateSessionRecord(currentSessionId, next);
        return next;
      });
    } finally {
      setIsAiTyping(false);
    }
  };

  const clearChatHistory = () => {
    startNewChatSession();
  };

  return (
    <AppContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
        heatmapReturnScreen,
        openHeatmap,
        activeTab,
        setActiveTab,
        activeModal,
        setActiveModal,
        user,
        updateUser,
        isSupabaseReady,
        isGeminiReady,
        isAuthenticated,
        refreshConnectionStatus,
        signInWithSupabase,
        signUpWithSupabase,
        signOutUser,
        routines,
        complianceLogs,
        toggleComplianceSlot,
        toggleRoutineStep,
        selectedRoutineStep,
        setSelectedRoutineStep,
        saveCustomRoutine,
        applyRecommendedRoutines,
        addRoutineStep,
        removeRoutineStep,
        latestScan,
        hasCompletedRealScan,
        scanHistory,
        saveNewScan,
        articles,
        selectedArticle,
        setSelectedArticle,
        bookmarkedArticleIds,
        toggleBookmark,
        bookmarkedIngredientIds,
        toggleIngredientBookmark,
        exportUserDataJson,
        deleteAccountAndData,
        ingredients,
        selectedIngredient,
        setSelectedIngredient,
        catalogProducts,
        quizOptions,
        systemSettings,
        shelfProducts,
        addProductToShelf,
        removeProductFromShelf,
        updateProductNote,
        journalEntries,
        addJournalEntry,
        updateJournalEntryTags,
        chatMessages,
        chatSessions,
        activeChatSessionId,
        startNewChatSession,
        selectChatSession,
        deleteChatSession,
        isAiTyping,
        sendChatMessage,
        clearChatHistory,
        isVoiceActive,
        setIsVoiceActive,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
