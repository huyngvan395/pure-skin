-- =============================================================================
-- PURESKIN — FIX PGRST204 MISSING COLUMNS ON public.skin_scans & RELATED TABLES
-- Safe, idempotent migration (uses ADD COLUMN IF NOT EXISTS).
-- Run this script in Supabase Dashboard -> SQL Editor, then PostgREST reloads automatically.
-- =============================================================================

-- 1. Ensure all columns written by databaseService.saveScanHistory & logFailedAiScan exist on public.skin_scans
ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS overall_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status_text TEXT NOT NULL DEFAULT 'Tình trạng tốt',
  ADD COLUMN IF NOT EXISTS detected_skin_type TEXT,
  ADD COLUMN IF NOT EXISTS detected_concerns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS hydration_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hydration_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS uv_damage_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS uv_damage_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS elasticity_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS elasticity_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pores_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pores_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS wrinkles_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wrinkles_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS redness_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS redness_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pigmentation_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pigmentation_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_insight TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recommended_routines JSONB,
  ADD COLUMN IF NOT EXISTS ai_model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
  ADD COLUMN IF NOT EXISTS ai_latency_ms INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_confidence INTEGER NOT NULL DEFAULT 90,
  ADD COLUMN IF NOT EXISTS ai_status TEXT NOT NULL DEFAULT 'Thành công',
  ADD COLUMN IF NOT EXISTS ai_error_message TEXT;

-- 2. Ensure all columns written by databaseService.saveUserProfile exist on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT 'Người dùng PureSkin',
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS skin_type TEXT NOT NULL DEFAULT 'Chưa phân tích',
  ADD COLUMN IF NOT EXISTS concerns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS goals TEXT NOT NULL DEFAULT 'Cải thiện sức khỏe làn da toàn diện',
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT 'Việt Nam',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS sensitivity TEXT NOT NULL DEFAULT 'Trung bình',
  ADD COLUMN IF NOT EXISTS lifestyle TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS joined_date TEXT NOT NULL DEFAULT TO_CHAR(NOW(), 'MM/YYYY'),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 3. Ensure all columns written by databaseService.saveRoutines exist on public.routine_steps
ALTER TABLE public.routine_steps
  ADD COLUMN IF NOT EXISTS product_name TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS recommended_product TEXT,
  ADD COLUMN IF NOT EXISTS active_ingredients JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS instructions TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS tips TEXT[] DEFAULT ARRAY[]::TEXT[];

-- 4. Force PostgREST to reload its schema cache immediately (eliminates PGRST204)
NOTIFY pgrst, 'reload schema';
