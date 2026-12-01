import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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
  isSupabaseConfigured,
  isGeminiConfigured,
} from '../services/supabase';
import { databaseService } from '../services/databaseService';
import { chatWithSkincareAI } from '../services/aiService';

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

  // Ingredients & Shelf
  ingredients: Ingredient[];
  selectedIngredient: Ingredient | null;
  setSelectedIngredient: (ingredient: Ingredient | null) => void;
  shelfProducts: ProductItem[];
  addProductToShelf: (product: Omit<ProductItem, 'id'>) => void;
  removeProductFromShelf: (productId: string) => void;

  // Journal
  journalEntries: JournalRecord[];
  addJournalEntry: (entry: Omit<JournalRecord, 'id'>) => void;

  // AI Chat & Voice
  chatMessages: ChatMessage[];
  isAiTyping: boolean;
  sendChatMessage: (text: string) => Promise<void>;
  clearChatHistory: () => void;
  isVoiceActive: boolean;
  setIsVoiceActive: (active: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<RootScreen>('welcome');
  const [activeTab, setActiveTab] = useState<MainTab>('analysis');
  const [activeModal, setActiveModal] = useState<AppModalType | null>(null);

  const [user, setUser] = useState<UserProfile>(DEFAULT_NEW_USER);
  const [routines, setRoutines] = useState<RoutinePlan[]>(INITIAL_ROUTINES);
  const [selectedRoutineStep, setSelectedRoutineStep] = useState<RoutineStep | null>(null);

  const [scanHistory, setScanHistory] = useState<ScanResult[]>([]);
  const [articles] = useState<Article[]>(ARTICLES);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [bookmarkedArticleIds, setBookmarkedArticleIds] = useState<string[]>([]);

  const [ingredients] = useState<Ingredient[]>(INGREDIENTS_DATABASE);
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [shelfProducts, setShelfProducts] = useState<ProductItem[]>(SHELF_PRODUCTS);

  const [journalEntries, setJournalEntries] = useState<JournalRecord[]>([]);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isAiTyping, setIsAiTyping] = useState<boolean>(false);
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);

  const [isSupabaseReady, setIsSupabaseReady] = useState<boolean>(isSupabaseConfigured());
  const [isGeminiReady, setIsGeminiReady] = useState<boolean>(isGeminiConfigured());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const hasCompletedRealScan = scanHistory.length > 0;
  const latestScan = scanHistory[0] || LATEST_SCAN;

  const createWelcomeChatForUser = (profile: UserProfile, scan?: ScanResult): ChatMessage => ({
    id: `msg_init_${Date.now()}`,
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
    };

    setUser(mergedProfile);
    await databaseService.saveUserProfile(mergedProfile);

    const mergedScans =
      remote?.scans && remote.scans.length > 0
        ? remote.scans
        : local.scans && local.scans.length > 0
        ? local.scans
        : [];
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

    if (local.bookmarks) {
      setBookmarkedArticleIds(local.bookmarks);
    }
  };

  const refreshConnectionStatus = async () => {
    await loadStoredCredentials();
    setIsSupabaseReady(isSupabaseConfigured());
    setIsGeminiReady(isGeminiConfigured());
  };

  useEffect(() => {
    refreshConnectionStatus();
  }, []);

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
    setIsAuthenticated(false);
    setUser(DEFAULT_NEW_USER);
    setScanHistory([]);
    setJournalEntries([]);
    setCurrentScreen('login');
  };

  const updateUser = (updates: Partial<UserProfile>) => {
    setUser(prev => {
      const next = { ...prev, ...updates };
      databaseService.saveUserProfile(next);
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
    setScanHistory(prev => {
      const filtered = prev.filter(s => s.id !== scan.id);
      const next = [scan, ...filtered];
      databaseService.saveScanHistory(next, scan);
      return next;
    });

    // Automatically update user's profile avatar with the newly scanned face image and diagnosed skin attributes
    const userUpdates: Partial<UserProfile> = {};
    if (scan.imageUri) {
      userUpdates.avatar = { uri: scan.imageUri };
    }
    if (scan.detectedSkinType) {
      userUpdates.skinType = scan.detectedSkinType;
    }
    if (scan.detectedConcerns && scan.detectedConcerns.length > 0) {
      userUpdates.concerns = scan.detectedConcerns;
    }
    if (Object.keys(userUpdates).length > 0) {
      updateUser(userUpdates);
    }

    // Automatically apply the personalized skincare routines diagnosed from this face scan!
    if (scan.recommendedRoutines && scan.recommendedRoutines.length > 0) {
      setRoutines(scan.recommendedRoutines);
      databaseService.saveRoutines(scan.recommendedRoutines);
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

  const addJournalEntry = (entry: Omit<JournalRecord, 'id'>) => {
    const newEntry: JournalRecord = {
      ...entry,
      id: `j_${Date.now()}`,
    };
    setJournalEntries(prev => {
      const next = [newEntry, ...prev];
      databaseService.saveJournals(next, newEntry);
      return next;
    });
  };

  const sendChatMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      text,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    const updatedWithUser = [...chatMessages, userMsg];
    setChatMessages(updatedWithUser);
    databaseService.saveChatMessages(updatedWithUser, userMsg);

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
        return next;
      });
    } finally {
      setIsAiTyping(false);
    }
  };

  const clearChatHistory = () => {
    const resetMsg = createWelcomeChatForUser(user, scanHistory[0]);
    setChatMessages([resetMsg]);
    databaseService.saveChatMessages([resetMsg]);
  };

  return (
    <AppContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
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
        ingredients,
        selectedIngredient,
        setSelectedIngredient,
        shelfProducts,
        addProductToShelf,
        removeProductFromShelf,
        journalEntries,
        addJournalEntry,
        chatMessages,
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
