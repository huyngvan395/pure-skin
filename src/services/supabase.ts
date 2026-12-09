import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const STORAGE_KEY_SUPABASE_URL = 'pureskin_supabase_url';
const STORAGE_KEY_SUPABASE_ANON_KEY = 'pureskin_supabase_anon_key';
const STORAGE_KEY_GEMINI_API_KEY = 'pureskin_gemini_api_key';

let supabaseInstance: SupabaseClient | null = null;
let cachedSupabaseUrl: string = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
let cachedSupabaseAnonKey: string = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
let cachedGeminiApiKey: string = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';

const isPlaceholder = (val: string) =>
  !val ||
  val.includes('your-project-id') ||
  val.includes('your-supabase-anon-key') ||
  val.includes('your-gemini-api-key');

export const loadStoredCredentials = async (): Promise<{
  supabaseUrl: string;
  supabaseAnonKey: string;
  geminiApiKey: string;
}> => {
  try {
    const [storedUrl, storedKey, storedGemini] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_SUPABASE_URL),
      AsyncStorage.getItem(STORAGE_KEY_SUPABASE_ANON_KEY),
      AsyncStorage.getItem(STORAGE_KEY_GEMINI_API_KEY),
    ]);

    if (storedUrl && !isPlaceholder(storedUrl)) cachedSupabaseUrl = storedUrl.trim();
    if (storedKey && !isPlaceholder(storedKey)) cachedSupabaseAnonKey = storedKey.trim();
    if (storedGemini && !isPlaceholder(storedGemini)) cachedGeminiApiKey = storedGemini.trim();
  } catch {
    // Ignore storage read errors
  }

  if (isSupabaseConfigured()) {
    initSupabaseClient(cachedSupabaseUrl, cachedSupabaseAnonKey);
  }

  return {
    supabaseUrl: isPlaceholder(cachedSupabaseUrl) ? '' : cachedSupabaseUrl,
    supabaseAnonKey: isPlaceholder(cachedSupabaseAnonKey) ? '' : cachedSupabaseAnonKey,
    geminiApiKey: isPlaceholder(cachedGeminiApiKey) ? '' : cachedGeminiApiKey,
  };
};

export const saveRuntimeCredentials = async (
  supabaseUrl: string,
  supabaseAnonKey: string,
  geminiApiKey: string
): Promise<void> => {
  cachedSupabaseUrl = supabaseUrl.trim();
  cachedSupabaseAnonKey = supabaseAnonKey.trim();
  cachedGeminiApiKey = geminiApiKey.trim();

  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEY_SUPABASE_URL, cachedSupabaseUrl),
    AsyncStorage.setItem(STORAGE_KEY_SUPABASE_ANON_KEY, cachedSupabaseAnonKey),
    AsyncStorage.setItem(STORAGE_KEY_GEMINI_API_KEY, cachedGeminiApiKey),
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

export const getGeminiApiKey = (): string => {
  if (cachedGeminiApiKey && !isPlaceholder(cachedGeminiApiKey)) {
    return cachedGeminiApiKey;
  }
  return '';
};

export const isGeminiConfigured = (): boolean => {
  const key = getGeminiApiKey();
  return Boolean(key) && !isPlaceholder(key);
};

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

