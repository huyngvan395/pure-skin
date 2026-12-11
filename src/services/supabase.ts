import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const STORAGE_KEY_SUPABASE_URL = 'pureskin_supabase_url';
const STORAGE_KEY_SUPABASE_ANON_KEY = 'pureskin_supabase_anon_key';
const STORAGE_KEY_OPENAI_API_KEY = 'pureskin_openai_api_key';
const STORAGE_KEY_OPENAI_MODEL = 'pureskin_openai_model';

let supabaseInstance: SupabaseClient | null = null;
let cachedSupabaseUrl: string = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
let cachedSupabaseAnonKey: string = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
let cachedOpenAiApiKey: string = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';
let cachedOpenAiModel: string = process.env.EXPO_PUBLIC_OPENAI_MODEL || 'gpt-4o-mini';
let remoteAdminAiModel: string = '';

const isSupportedOpenAiModel = (model?: string | null): boolean => {
  if (!model || typeof model !== 'string') return false;
  const clean = model.trim().toLowerCase();
  return clean.startsWith('gpt-') || /^o[134](-|$)/.test(clean);
};

export const applyRemoteAiModelOverride = (model?: string | null): void => {
  if (isSupportedOpenAiModel(model)) {
    remoteAdminAiModel = (model as string).trim();
  }
};

const isPlaceholder = (val: string) =>
  !val ||
  val.includes('your-project-id') ||
  val.includes('your-supabase-anon-key') ||
  val.includes('your-openai-api-key') ||
  val.includes('your-gemini-api-key');

export const loadStoredCredentials = async (): Promise<{
  supabaseUrl: string;
  supabaseAnonKey: string;
  openAiApiKey: string;
  openAiModel: string;
  geminiApiKey: string;
}> => {
  try {
    const [storedUrl, storedKey, storedOpenAi, storedModel] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_SUPABASE_URL),
      AsyncStorage.getItem(STORAGE_KEY_SUPABASE_ANON_KEY),
      AsyncStorage.getItem(STORAGE_KEY_OPENAI_API_KEY),
      AsyncStorage.getItem(STORAGE_KEY_OPENAI_MODEL),
    ]);

    if (storedUrl && !isPlaceholder(storedUrl)) cachedSupabaseUrl = storedUrl.trim();
    if (storedKey && !isPlaceholder(storedKey)) cachedSupabaseAnonKey = storedKey.trim();
    if (storedOpenAi && !isPlaceholder(storedOpenAi)) cachedOpenAiApiKey = storedOpenAi.trim();
    if (storedModel && storedModel.trim()) cachedOpenAiModel = storedModel.trim();
  } catch {
    // Ignore storage read errors
  }

  if (isSupabaseConfigured()) {
    initSupabaseClient(cachedSupabaseUrl, cachedSupabaseAnonKey);
  }

  const cleanOpenAiKey = isPlaceholder(cachedOpenAiApiKey) ? '' : cachedOpenAiApiKey;
  return {
    supabaseUrl: isPlaceholder(cachedSupabaseUrl) ? '' : cachedSupabaseUrl,
    supabaseAnonKey: isPlaceholder(cachedSupabaseAnonKey) ? '' : cachedSupabaseAnonKey,
    openAiApiKey: cleanOpenAiKey,
    openAiModel: cachedOpenAiModel || 'gpt-4o-mini',
    geminiApiKey: cleanOpenAiKey,
  };
};

export const saveRuntimeCredentials = async (
  supabaseUrl: string,
  supabaseAnonKey: string,
  openAiApiKey: string,
  openAiModel?: string
): Promise<void> => {
  cachedSupabaseUrl = supabaseUrl.trim();
  cachedSupabaseAnonKey = supabaseAnonKey.trim();
  cachedOpenAiApiKey = openAiApiKey.trim();
  if (openAiModel && openAiModel.trim()) {
    cachedOpenAiModel = openAiModel.trim();
  }

  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEY_SUPABASE_URL, cachedSupabaseUrl),
    AsyncStorage.setItem(STORAGE_KEY_SUPABASE_ANON_KEY, cachedSupabaseAnonKey),
    AsyncStorage.setItem(STORAGE_KEY_OPENAI_API_KEY, cachedOpenAiApiKey),
    AsyncStorage.setItem(STORAGE_KEY_OPENAI_MODEL, cachedOpenAiModel),
  ]);

  if (isSupabaseConfigured()) {
    initSupabaseClient(cachedSupabaseUrl, cachedSupabaseAnonKey);
  } else {
    supabaseInstance = null;
  }
};

export const isSupabaseConfigured = (): boolean => {
  return (
    Boolean(cachedSupabaseUrl) &&
    Boolean(cachedSupabaseAnonKey) &&
    !isPlaceholder(cachedSupabaseUrl) &&
    !isPlaceholder(cachedSupabaseAnonKey) &&
    cachedSupabaseUrl.startsWith('http')
  );
};

export const getOpenAiApiKey = (): string => {
  if (cachedOpenAiApiKey && !isPlaceholder(cachedOpenAiApiKey)) {
    return cachedOpenAiApiKey;
  }
  return '';
};

export const getOpenAiModel = (): string => {
  if (isSupportedOpenAiModel(remoteAdminAiModel)) {
    return remoteAdminAiModel;
  }
  return cachedOpenAiModel?.trim() || 'gpt-4o-mini';
};

export const isOpenAiConfigured = (): boolean => {
  const key = getOpenAiApiKey();
  return Boolean(key) && !isPlaceholder(key);
};

// Backward-compatible aliases so existing callers stay working seamlessly
export const getGeminiApiKey = getOpenAiApiKey;
export const isGeminiConfigured = isOpenAiConfigured;

const initSupabaseClient = (url: string, key: string): SupabaseClient => {
  supabaseInstance = createClient(url, key, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
  return supabaseInstance;
};

export const getSupabase = (): SupabaseClient | null => {
  if (supabaseInstance) return supabaseInstance;
  if (isSupabaseConfigured()) {
    return initSupabaseClient(cachedSupabaseUrl, cachedSupabaseAnonKey);
  }
  return null;
};

/**
 * Ephemeral Supabase client with session persistence disabled.
 * Used when an authenticated Admin creates another Admin account via Auth signUp
 * so the active Admin's session is never overwritten or signed out.
 */
export const createEphemeralSupabaseClient = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) return null;
  return createClient(cachedSupabaseUrl, cachedSupabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
};

