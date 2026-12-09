-- =============================================================================
-- PURESKIN ADMIN CONSOLE — AUTH & ROLE SEPARATION MIGRATION (IDEMPOTENT)
-- Run this script in Supabase SQL Editor AFTER schema.sql & admin_migration.sql.
-- Safe to run multiple times.
--
-- What this script does:
--   1. Ensures pgcrypto & admin_users columns (auth_user_id, status, is_active, role).
--   2. Updates public.handle_new_user() trigger so accounts with is_admin='true'
--      NEVER get inserted into public.profiles.
--   3. Removes all legacy records in public.admin_users and removes admin-only
--      accounts (e.g. huy.nguyen@pureskin.vn, lanchi.ops@pureskin.vn,
--      quan.ops@pureskin.vn) from public.profiles and auth.users while preserving
--      all real mobile app users (Quang Chung, Chung đẹp trai, HuyVN, ...).
--   4. Creates the single root Admin account:
--        Email:    admin@pureskin.vn
--        Password: PureSkin#Admin2026!
--        Name:     Huy Nguyễn
--        Role:     admin
--        Status:   active (email pre-confirmed)
--   5. Updates public.is_admin() SECURITY DEFINER helper & Admin RLS policies.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENSURE public.admin_users SCHEMA SUPPORTS auth_user_id & status ('active'|'locked')
-- -----------------------------------------------------------------------------
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE;

ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

-- Relax role check to support both lowercase ('admin') and display casing ('Admin', 'Content Ops', 'System Ops')
ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_role_check;

ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_check
  CHECK (LOWER(role) IN ('admin', 'content ops', 'system ops'));

ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_status_check;

ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_status_check
  CHECK (status IN ('active', 'locked'));

-- Keep status and is_active always synchronized
CREATE OR REPLACE FUNCTION public.sync_admin_user_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS NULL THEN
      NEW.status := CASE WHEN COALESCE(NEW.is_active, TRUE) THEN 'active' ELSE 'locked' END;
    END IF;
    NEW.is_active := (NEW.status = 'active');
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.is_active := (NEW.status = 'active');
    ELSIF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      NEW.status := CASE WHEN NEW.is_active THEN 'active' ELSE 'locked' END;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_admin_user_status ON public.admin_users;
CREATE TRIGGER trg_sync_admin_user_status
  BEFORE INSERT OR UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.sync_admin_user_status();

-- -----------------------------------------------------------------------------
-- 2. UPDATE AUTO-PROFILE TRIGGER: NEVER CREATE public.profiles FOR ADMINS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Skip profile creation if user is marked as Admin in metadata or exists in admin_users
  IF LOWER(COALESCE(NEW.raw_user_meta_data->>'is_admin', 'false')) = 'true' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE LOWER(email) = LOWER(COALESCE(NEW.email, ''))
  ) THEN
    RETURN NEW;
  END IF;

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
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. CLEAN UP LEGACY ADMIN ACCOUNTS (PRESERVES ALL MOBILE APP USERS)
-- -----------------------------------------------------------------------------
-- 3A. Clear all rows in public.admin_users
DELETE FROM public.admin_users;

-- 3B. Remove ONLY admin-only accounts from public.profiles & auth.users
--     (Does NOT touch real mobile app users such as Quang Chung, Chung đẹp trai, HuyVN)
DELETE FROM public.profiles
WHERE LOWER(email) IN (
  'huy.nguyen@pureskin.vn',
  'lanchi.ops@pureskin.vn',
  'quan.ops@pureskin.vn',
  'admin@pureskin.vn'
);

DELETE FROM auth.identities
WHERE user_id IN (
  SELECT id FROM auth.users
  WHERE LOWER(email) IN (
    'huy.nguyen@pureskin.vn',
    'lanchi.ops@pureskin.vn',
    'quan.ops@pureskin.vn',
    'admin@pureskin.vn'
  )
  OR LOWER(COALESCE(raw_user_meta_data->>'is_admin', 'false')) = 'true'
);

DELETE FROM auth.users
WHERE LOWER(email) IN (
  'huy.nguyen@pureskin.vn',
  'lanchi.ops@pureskin.vn',
  'quan.ops@pureskin.vn',
  'admin@pureskin.vn'
)
OR LOWER(COALESCE(raw_user_meta_data->>'is_admin', 'false')) = 'true';

-- -----------------------------------------------------------------------------
-- 4. CREATE SINGLE ROOT ADMIN ACCOUNT (auth.users + auth.identities + admin_users)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_admin_id UUID := uuid_generate_v4();
  v_admin_email TEXT := 'admin@pureskin.vn';
  v_admin_password TEXT := 'PureSkin#Admin2026!';
  v_admin_name TEXT := 'Huy Nguyễn';
BEGIN
  -- Insert into auth.users with pre-confirmed email & is_admin=true metadata
  -- Non-null empty strings for GoTrue token columns prevent scan errors on signInWithPassword
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_admin_id,
    'authenticated',
    'authenticated',
    v_admin_email,
    crypt(v_admin_password, gen_salt('bf')),
    NOW(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'full_name', v_admin_name,
      'is_admin', true,
      'role', 'admin'
    ),
    NOW(),
    NOW()
  );

  -- Insert matching email identity record required by Supabase Auth
  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    uuid_generate_v4(),
    v_admin_id,
    v_admin_id::text,
    jsonb_build_object(
      'sub', v_admin_id::text,
      'email', v_admin_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    NOW(),
    NOW(),
    NOW()
  );

  -- Insert single root Admin record into public.admin_users (id = auth.users.id)
  INSERT INTO public.admin_users (
    id,
    auth_user_id,
    full_name,
    email,
    role,
    scope_desc,
    status,
    is_active
  )
  VALUES (
    v_admin_id,
    v_admin_id,
    v_admin_name,
    v_admin_email,
    'admin',
    'Toàn quyền vận hành hệ thống',
    'active',
    TRUE
  );

  -- Guarantee no profile row exists for root admin
  DELETE FROM public.profiles WHERE id = v_admin_id OR LOWER(email) = v_admin_email;
END $$;

-- -----------------------------------------------------------------------------
-- 5. UPDATE SECURITY DEFINER HELPER public.is_admin()
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_email TEXT;
BEGIN
  current_email := LOWER(COALESCE(
    auth.jwt() ->> 'email',
    (SELECT email FROM auth.users WHERE id = auth.uid())
  ));

  IF current_email IS NULL OR current_email = '' THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE (auth_user_id = auth.uid() OR LOWER(email) = current_email)
      AND is_active = TRUE
      AND status = 'active'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- Ensure self-read policy on admin_users works for checking active status during sign-in
DROP POLICY IF EXISTS "Admin users self read" ON public.admin_users;
CREATE POLICY "Admin users self read"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
  );

-- Record audit entry for auth separation
INSERT INTO public.admin_audit_logs (actor_name, action_text, target_type)
VALUES ('Huy Nguyễn', 'Hoàn tất phân tách tài khoản Admin gốc (admin@pureskin.vn) khỏi hồ sơ người dùng app', 'auth');
