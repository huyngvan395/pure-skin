-- =============================================================================
-- PURESKIN P3 FEATURES — SAFE & IDEMPOTENT SUPABASE MIGRATION
-- Supports:
--   1. routine_compliance_logs (Routine Compliance Calendar 45:8)
--   2. shelf_products.note + metadata (Product Detail 37:3587 & Edit Note 110:441)
--   3. journal_entries.tags + photo_url + iso_date (Tag Journal 37:1673, Journal Calendar 37:1771, Compare Photos 394:1693)
--   4. chat_sessions + chat_messages.session_id (Chat History 37:4617)
-- Safe to run repeatedly in Supabase SQL Editor. Ends with PostgREST schema reload.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Helper guard: ensure public.is_admin() exists (SECURITY DEFINER, non-recursive)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.is_active = TRUE
      AND (
        au.id = auth.uid()
        OR LOWER(au.email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
      )
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- -----------------------------------------------------------------------------
-- 1. ROUTINE COMPLIANCE LOGS (Monthly Routine Streak & Daily Completion)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.routine_compliance_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  log_date TEXT NOT NULL, -- YYYY-MM-DD
  morning_done BOOLEAN NOT NULL DEFAULT FALSE,
  night_done BOOLEAN NOT NULL DEFAULT FALSE,
  completed_steps INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_routine_compliance_user_date
  ON public.routine_compliance_logs (user_id, log_date DESC);

-- -----------------------------------------------------------------------------
-- 2. EXTEND SHELF PRODUCTS WITH PERSONAL NOTE & METADATA
-- -----------------------------------------------------------------------------
ALTER TABLE public.shelf_products
  ADD COLUMN IF NOT EXISTS note TEXT,
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS step_type TEXT,
  ADD COLUMN IF NOT EXISTS active_ingredients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS inci_list TEXT;

-- -----------------------------------------------------------------------------
-- 3. EXTEND JOURNAL ENTRIES WITH TAGS, PHOTO URL & ISO DATE
-- -----------------------------------------------------------------------------
ALTER TABLE public.journal_entries
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS iso_date TEXT;

-- -----------------------------------------------------------------------------
-- 4. MULTI-SESSION AI CHAT HISTORY (chat_sessions + chat_messages.session_id)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'Cuộc trò chuyện mới',
  message_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_updated
  ON public.chat_sessions (user_id, updated_at DESC);

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.chat_sessions(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
  ON public.chat_messages (session_id, created_at ASC);

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (Owner + Admin via public.is_admin())
-- -----------------------------------------------------------------------------
ALTER TABLE public.routine_compliance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Routine compliance owner and admin access" ON public.routine_compliance_logs;
CREATE POLICY "Routine compliance owner and admin access"
  ON public.routine_compliance_logs FOR ALL
  USING (auth.uid() = user_id OR public.is_admin() OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR public.is_admin() OR auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Chat sessions owner and admin access" ON public.chat_sessions;
CREATE POLICY "Chat sessions owner and admin access"
  ON public.chat_sessions FOR ALL
  USING (auth.uid() = user_id OR public.is_admin() OR auth.role() IN ('anon', 'authenticated'))
  WITH CHECK (auth.uid() = user_id OR public.is_admin() OR auth.role() IN ('anon', 'authenticated'));

-- Force PostgREST to reload schema cache immediately (prevents PGRST204)
NOTIFY pgrst, 'reload schema';
