-- =============================================================================
-- PURESKIN AI — COMPLETE SUPABASE DATABASE SCHEMA & RLS POLICIES
-- Run this entire script in your Supabase SQL Editor (https://supabase.com/dashboard)
-- =============================================================================

-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 0. AUTO-CONFIRM EMAILS (Fixes "email rate limit exceeded" & "Email not confirmed")
-- Automatically confirms existing and future users in auth.users so users can
-- register & sign in immediately without waiting for Free Tier SMTP limits.
-- =============================================================================
UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email_confirmed_at IS NULL;

CREATE OR REPLACE FUNCTION public.auto_confirm_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  NEW.email_confirmed_at := COALESCE(NEW.email_confirmed_at, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_auto_confirm_auth_user ON auth.users;
CREATE TRIGGER trg_auto_confirm_auth_user
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.auto_confirm_auth_user();

CREATE OR REPLACE FUNCTION public.confirm_user_email(target_email TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE auth.users
  SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
  WHERE LOWER(email) = LOWER(target_email);
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.confirm_user_email(TEXT) TO anon, authenticated;

-- =============================================================================
-- 1. PROFILES TABLE (Extended User & Skin Profile)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT 'Người dùng PureSkin',
  email TEXT UNIQUE,
  skin_type TEXT NOT NULL DEFAULT 'Chưa phân tích',
  concerns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  goals TEXT NOT NULL DEFAULT 'Cải thiện sức khỏe làn da toàn diện',
  location TEXT NOT NULL DEFAULT 'Việt Nam',
  avatar_url TEXT,
  joined_date TEXT NOT NULL DEFAULT TO_CHAR(NOW(), 'MM/YYYY'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger to auto-create profile when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 2. SKIN SCANS TABLE (AI Face Scan Results, 7 Metrics & Prescribed Routines)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.skin_scans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  status_text TEXT NOT NULL DEFAULT 'Tình trạng tốt',
  detected_skin_type TEXT,
  detected_concerns TEXT[] DEFAULT ARRAY[]::TEXT[],
  image_url TEXT,
  hydration_score INTEGER NOT NULL DEFAULT 85,
  hydration_text TEXT NOT NULL DEFAULT 'Tốt',
  uv_damage_score INTEGER NOT NULL DEFAULT 18,
  uv_damage_text TEXT NOT NULL DEFAULT 'Thấp',
  elasticity_score INTEGER NOT NULL DEFAULT 84,
  elasticity_text TEXT NOT NULL DEFAULT 'Tốt',
  pores_score INTEGER NOT NULL DEFAULT 78,
  pores_text TEXT NOT NULL DEFAULT 'Vừa phải',
  wrinkles_score INTEGER NOT NULL DEFAULT 85,
  wrinkles_text TEXT NOT NULL DEFAULT 'Dấu hiệu nhẹ',
  redness_score INTEGER NOT NULL DEFAULT 75,
  redness_text TEXT NOT NULL DEFAULT 'Ổn định',
  pigmentation_score INTEGER NOT NULL DEFAULT 88,
  pigmentation_text TEXT NOT NULL DEFAULT 'Đều màu',
  ai_insight TEXT NOT NULL,
  recommended_routines JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skin_scans_user_created
  ON public.skin_scans (user_id, created_at DESC);

-- =============================================================================
-- 3. ROUTINES & ROUTINE STEPS TABLES (Morning, Night, Weekly)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.routines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  routine_type TEXT NOT NULL CHECK (routine_type IN ('morning', 'night', 'weekly')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, routine_type)
);

CREATE TABLE IF NOT EXISTS public.routine_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  routine_id UUID NOT NULL REFERENCES public.routines(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  step_order INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  duration_minutes INTEGER NOT NULL DEFAULT 2,
  product_name TEXT,
  description TEXT,
  recommended_product TEXT,
  active_ingredients JSONB DEFAULT '[]'::jsonb,
  instructions TEXT[] DEFAULT ARRAY[]::TEXT[],
  tips TEXT[] DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_routine_steps_routine_order
  ON public.routine_steps (routine_id, step_order ASC);

-- =============================================================================
-- 4. JOURNAL ENTRIES TABLE (Skin Progress Diary)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  entry_date TEXT NOT NULL,
  skin_condition TEXT NOT NULL CHECK (skin_condition IN ('Căng', 'Da thường', 'Kích ứng', 'Dầu thừa', 'Khô ráp')),
  note TEXT NOT NULL,
  water_intake NUMERIC(3,1) NOT NULL DEFAULT 2.0,
  sleep_hours NUMERIC(3,1) NOT NULL DEFAULT 7.5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_user_created
  ON public.journal_entries (user_id, created_at DESC);

-- =============================================================================
-- 5. SHELF PRODUCTS TABLE (User Cosmetics Inventory & Expiry Tracker)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.shelf_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  price TEXT NOT NULL DEFAULT '0đ',
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  category TEXT NOT NULL CHECK (category IN ('skincare', 'makeup', 'sunscreen')),
  icon_name TEXT NOT NULL DEFAULT 'water-outline',
  expiry_days INTEGER NOT NULL DEFAULT 180,
  ewg_score INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 6. AI CHAT MESSAGES TABLE (Persistent AI Skincare Assistant History)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'ai')),
  text TEXT NOT NULL,
  bullet_points TEXT[],
  options TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_created
  ON public.chat_messages (user_id, created_at ASC);

-- =============================================================================
-- 7. BOOKMARKED ARTICLES TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.bookmarked_articles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  article_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, article_id)
);

-- =============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skin_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routine_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelf_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarked_articles ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Profiles access policy" ON public.profiles;
CREATE POLICY "Profiles access policy"
  ON public.profiles FOR ALL
  USING (auth.uid() = id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = id OR auth.role() IN ('anon', 'authenticated'));

-- Skin Scans Policies
DROP POLICY IF EXISTS "Skin scans access policy" ON public.skin_scans;
CREATE POLICY "Skin scans access policy"
  ON public.skin_scans FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Routines Policies
DROP POLICY IF EXISTS "Routines access policy" ON public.routines;
CREATE POLICY "Routines access policy"
  ON public.routines FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Routine Steps Policies
DROP POLICY IF EXISTS "Routine steps access policy" ON public.routine_steps;
CREATE POLICY "Routine steps access policy"
  ON public.routine_steps FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Journal Entries Policies
DROP POLICY IF EXISTS "Journal entries access policy" ON public.journal_entries;
CREATE POLICY "Journal entries access policy"
  ON public.journal_entries FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Shelf Products Policies
DROP POLICY IF EXISTS "Shelf products access policy" ON public.shelf_products;
CREATE POLICY "Shelf products access policy"
  ON public.shelf_products FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Chat Messages Policies
DROP POLICY IF EXISTS "Chat messages access policy" ON public.chat_messages;
CREATE POLICY "Chat messages access policy"
  ON public.chat_messages FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));

-- Bookmarked Articles Policies
DROP POLICY IF EXISTS "Bookmarks access policy" ON public.bookmarked_articles;
CREATE POLICY "Bookmarks access policy"
  ON public.bookmarked_articles FOR ALL
  USING (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR auth.role() IN ('anon', 'authenticated'));
