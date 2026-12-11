-- =============================================================================
-- PURESKIN ADMIN CONSOLE — NON-BREAKING SUPABASE MIGRATION & RLS POLICIES
-- Run this script in Supabase SQL Editor AFTER supabase/schema.sql.
-- Safe & idempotent (uses IF NOT EXISTS / ON CONFLICT DO NOTHING).
-- Does NOT modify or drop any existing Mobile App tables or data.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. EXTEND EXISTING TABLES WITH ADMIN OPERATIONS COLUMNS (Non-breaking)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS sensitivity TEXT NOT NULL DEFAULT 'Ít nhạy cảm';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'Hoạt động';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS lifestyle TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS detected_skin_type TEXT;

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS detected_concerns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS recommended_routines JSONB;

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS ai_model TEXT NOT NULL DEFAULT 'gpt-4o-mini';

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS ai_latency_ms INTEGER NOT NULL DEFAULT 1200;

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS ai_confidence INTEGER NOT NULL DEFAULT 94;

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS ai_status TEXT NOT NULL DEFAULT 'Thành công';

ALTER TABLE public.skin_scans
  ADD COLUMN IF NOT EXISTS ai_error_message TEXT;

-- -----------------------------------------------------------------------------
-- 2. ADMIN QUIZ OPTIONS TABLE (Screen 04: Skin Type / Concern / Sensitivity / Lifestyle / Goals)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_quiz_options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  group_key TEXT NOT NULL CHECK (group_key IN ('skin_type', 'main_concern', 'sensitivity', 'lifestyle', 'goals')),
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_key, code)
);

-- Ensure existing installations also allow the 5th Quiz group ('goals')
ALTER TABLE public.admin_quiz_options
  DROP CONSTRAINT IF EXISTS admin_quiz_options_group_key_check;

ALTER TABLE public.admin_quiz_options
  ADD CONSTRAINT admin_quiz_options_group_key_check
  CHECK (group_key IN ('skin_type', 'main_concern', 'sensitivity', 'lifestyle', 'goals'));

-- -----------------------------------------------------------------------------
-- 3. ADMIN SKINCARE CATALOG TABLE (Screen 04: Master Product & Routine Catalog)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_catalog_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('skincare', 'sunscreen', 'makeup')),
  step_type TEXT NOT NULL DEFAULT 'Làm sạch · Sáng & Tối',
  price TEXT NOT NULL DEFAULT '0đ',
  ewg_score INTEGER NOT NULL DEFAULT 1 CHECK (ewg_score >= 1 AND ewg_score <= 10),
  active_ingredients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  suitable_for TEXT NOT NULL DEFAULT 'Mọi loại da',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. ADMIN SYSTEM SETTINGS TABLE (Screen 05: AI Model, Fallback, Quotas, Alerts)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_system_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  ai_model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
  fallback_mode TEXT NOT NULL DEFAULT 'Chỉ dùng kết quả phân tích cloud',
  daily_scan_limit INTEGER NOT NULL DEFAULT 10,
  api_timeout_sec INTEGER NOT NULL DEFAULT 15,
  auto_generate_routine BOOLEAN NOT NULL DEFAULT TRUE,
  sensitive_filter_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  auto_error_logging BOOLEAN NOT NULL DEFAULT TRUE,
  min_image_confidence INTEGER NOT NULL DEFAULT 80,
  error_rate_threshold NUMERIC(4,2) NOT NULL DEFAULT 1.50,
  updated_by TEXT NOT NULL DEFAULT 'Huy Nguyễn',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. ADMIN ACCOUNTS & OPERATIONAL ROLES TABLE (Screen 05)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Content Ops', 'System Ops')),
  scope_desc TEXT NOT NULL DEFAULT 'Vận hành hệ thống',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. ADMIN OPERATIONAL AUDIT LOGS TABLE (Screen 05)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_name TEXT NOT NULL DEFAULT 'Huy Nguyễn',
  action_text TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. SECURITY DEFINER ADMIN HELPER (Prevents RLS infinite recursion)
-- -----------------------------------------------------------------------------
-- Runs as table owner (SECURITY DEFINER) with locked search_path so RLS policies
-- on profiles / skin_scans / journal_entries / routines can safely check
-- public.admin_users without triggering recursive RLS evaluation.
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
    WHERE LOWER(email) = current_email
      AND is_active = TRUE
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- -----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES FOR ADMIN & CORE APP TABLES
-- -----------------------------------------------------------------------------
-- 8A. Grant active Admins full read/write visibility across all user-data tables
-- (Combines via OR with existing mobile user self-access policies — non-breaking)
DROP POLICY IF EXISTS "Admin full access profiles" ON public.profiles;
CREATE POLICY "Admin full access profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access skin_scans" ON public.skin_scans;
CREATE POLICY "Admin full access skin_scans"
  ON public.skin_scans FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access journal_entries" ON public.journal_entries;
CREATE POLICY "Admin full access journal_entries"
  ON public.journal_entries FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access routines" ON public.routines;
CREATE POLICY "Admin full access routines"
  ON public.routines FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access routine_steps" ON public.routine_steps;
CREATE POLICY "Admin full access routine_steps"
  ON public.routine_steps FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access shelf_products" ON public.shelf_products;
CREATE POLICY "Admin full access shelf_products"
  ON public.shelf_products FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access chat_messages" ON public.chat_messages;
CREATE POLICY "Admin full access chat_messages"
  ON public.chat_messages FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin full access bookmarked_articles" ON public.bookmarked_articles;
CREATE POLICY "Admin full access bookmarked_articles"
  ON public.bookmarked_articles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8B. Admin operational tables RLS
ALTER TABLE public.admin_quiz_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_catalog_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin quiz options access" ON public.admin_quiz_options;
DROP POLICY IF EXISTS "Public read active quiz options" ON public.admin_quiz_options;
CREATE POLICY "Public read active quiz options"
  ON public.admin_quiz_options FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admin quiz options access"
  ON public.admin_quiz_options FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin catalog products access" ON public.admin_catalog_products;
DROP POLICY IF EXISTS "Public read active catalog products" ON public.admin_catalog_products;
CREATE POLICY "Public read active catalog products"
  ON public.admin_catalog_products FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admin catalog products access"
  ON public.admin_catalog_products FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin system settings access" ON public.admin_system_settings;
DROP POLICY IF EXISTS "Public read default system settings" ON public.admin_system_settings;
CREATE POLICY "Public read default system settings"
  ON public.admin_system_settings FOR SELECT
  TO anon, authenticated
  USING (id = 'default' OR public.is_admin());
CREATE POLICY "Admin system settings access"
  ON public.admin_system_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin users access" ON public.admin_users;
DROP POLICY IF EXISTS "Admin users self read" ON public.admin_users;
CREATE POLICY "Admin users self read"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')));
CREATE POLICY "Admin users access"
  ON public.admin_users FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin audit logs access" ON public.admin_audit_logs;
CREATE POLICY "Admin audit logs access"
  ON public.admin_audit_logs FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 9. INITIAL SEED DATA (Idempotent — matches PureSkin App Quiz & Catalog)
-- -----------------------------------------------------------------------------
INSERT INTO public.admin_system_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_users (full_name, email, role, scope_desc, is_active)
VALUES
  ('Huy Nguyễn', 'ngvanhuy0000@gmail.com', 'Admin', 'Toàn quyền hệ thống', TRUE),
  ('Huy Nguyễn', 'huy.nguyen@pureskin.vn', 'Admin', 'Toàn quyền hệ thống', TRUE),
  ('Trần Lan Chi', 'lanchi.ops@pureskin.vn', 'Content Ops', 'Quản lý Nội dung & Quiz', TRUE),
  ('Lê Minh Quân', 'quan.ops@pureskin.vn', 'System Ops', 'Giám sát AI & Catalog', TRUE)
ON CONFLICT (email) DO UPDATE
  SET role = EXCLUDED.role,
      scope_desc = EXCLUDED.scope_desc,
      is_active = TRUE;

INSERT INTO public.admin_quiz_options (group_key, code, title, description, sort_order)
VALUES
  ('skin_type', 'oily', 'Da dầu', 'Bóng dầu, lỗ chân lông to', 1),
  ('skin_type', 'dry', 'Da khô', 'Căng rát, dễ bong tróc', 2),
  ('skin_type', 'combination', 'Da hỗn hợp', 'Vùng chữ T dầu, má khô', 3),
  ('skin_type', 'sensitive', 'Da nhạy cảm', 'Dễ kích ứng, mẫn cảm', 4),
  ('skin_type', 'normal', 'Da thường', 'Cân bằng, ít vấn đề', 5),
  ('main_concern', 'acne', 'Mụn', 'Mụn viêm, đầu đen, sợi bã nhờn', 1),
  ('main_concern', 'wrinkles', 'Nếp nhăn', 'Vết chân chim, rãnh cười', 2),
  ('main_concern', 'pigment', 'Thâm nám', 'Đốm nâu, tàn nhang, da sạm', 3),
  ('main_concern', 'pores', 'Lỗ chân lông to', 'Bít tắc bã nhờn', 4),
  ('main_concern', 'redness', 'Mẩn đỏ', 'Dễ ửng đỏ, lộ mao mạch', 5),
  ('sensitivity', 'high', 'Rất nhạy cảm', 'Dễ phản ứng với mỹ phẩm', 1),
  ('sensitivity', 'medium', 'Hơi nhạy cảm', 'Thỉnh thoảng kích ứng nhẹ', 2),
  ('sensitivity', 'normal', 'Da thường', 'Hợp với hầu hết sản phẩm', 3),
  ('sensitivity', 'unsure', 'Không chắc', 'Cần hỗ trợ xác định', 4),
  ('lifestyle', 'stress', 'Căng thẳng', 'Áp lực công việc, lo âu hằng ngày', 1),
  ('lifestyle', 'sleep', 'Giấc ngủ', 'Ngủ dưới 7 tiếng hoặc giờ giấc thất thường', 2),
  ('lifestyle', 'sun', 'Ánh nắng', 'Hoạt động ngoài trời, tiếp xúc nhiều tia UV', 3),
  ('lifestyle', 'diet', 'Chế độ ăn', 'Đồ ngọt, cay nóng hoặc thực phẩm chế biến sẵn', 4),
  ('goals', 'g1', 'Da sạch mụn, đều màu', 'Kiểm soát bã nhờn và thâm sau mụn', 1),
  ('goals', 'g2', 'Cấp ẩm căng bóng Glass Skin', 'Tăng cường hàng rào giữ nước', 2),
  ('goals', 'g3', 'Chống lão hóa & Nâng cơ', 'Làm mờ nếp nhăn và săn chắc da', 3),
  ('goals', 'g4', 'Phục hồi da nhạy cảm', 'Làm dịu và củng cố màng bảo vệ', 4)
ON CONFLICT (group_key, code) DO NOTHING;

INSERT INTO public.admin_catalog_products (code, name, brand, category, step_type, price, ewg_score, active_ingredients, suitable_for, is_active)
VALUES
  ('p1', 'Effaclar Purifying Foaming Gel', 'La Roche-Posay', 'skincare', 'Làm sạch · Sáng & Tối', '385.000đ', 1, ARRAY['Zinc Pidolate', 'Nước khoáng La Roche-Posay'], 'Da dầu, da hỗn hợp, da mụn', TRUE),
  ('p2', 'Hydrating Facial Cleanser', 'CeraVe', 'skincare', 'Làm sạch · Da khô', '330.000đ', 1, ARRAY['3 Essential Ceramides', 'Hyaluronic Acid'], 'Da khô, da thường, nhạy cảm', TRUE),
  ('p3', 'Niacinamide 10% + Zinc 1%', 'The Ordinary', 'skincare', 'Đặc trị · Sáng', '245.000đ', 1, ARRAY['Niacinamide 10%', 'Zinc PCA 1%'], 'Da dầu, lỗ chân lông to', TRUE),
  ('p4', 'Skin Perfecting 2% BHA Liquid', 'Paula''s Choice', 'skincare', 'Tẩy TBC · Tối (T2-T5)', '399.000đ', 2, ARRAY['Salicylic Acid 2%', 'Chiết xuất Trà xanh'], 'Mụn ẩn, bít tắc lỗ chân lông', TRUE),
  ('p5', 'Madagascar Centella Ampoule', 'Skin1004', 'skincare', 'Làm dịu · Sáng & Tối', '345.000đ', 1, ARRAY['Centella Asiatica 100%'], 'Da nhạy cảm, mẩn đỏ', TRUE),
  ('p6', 'Cicaplast Baume B5+ Balm', 'La Roche-Posay', 'skincare', 'Phục hồi · Tối', '365.000đ', 1, ARRAY['Panthenol 5%', 'Madecassoside'], 'Mọi loại da, phục hồi màng da', TRUE),
  ('p7', 'Anthelios UVMune 400 SPF 50+', 'La Roche-Posay', 'sunscreen', 'Bảo vệ UV · Sáng', '475.000đ', 1, ARRAY['Mexoryl 400', 'Airlicium'], 'Da dầu, hỗn hợp', TRUE),
  ('p8', 'Sensibio H2O Micellar Water', 'Bioderma', 'skincare', 'Tẩy trang · Tối', '395.000đ', 1, ARRAY['Micelle sinh học', 'Dưa leo'], 'Mọi loại da, da nhạy cảm', TRUE),
  ('p9', 'Hydro Boost Water Gel', 'Neutrogena', 'skincare', 'Dưỡng ẩm · Sáng & Tối', '340.000đ', 1, ARRAY['Hyaluronic Acid', 'Glycerin'], 'Da dầu, thiếu nước', TRUE),
  ('p10', 'Supple Preparation Unscented Toner', 'Klairs', 'skincare', 'Cân bằng · Sáng & Tối', '295.000đ', 1, ARRAY['Beta-Glucan', 'Hyaluronic Acid'], 'Mọi loại da, da nhạy cảm', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.admin_audit_logs (actor_name, action_text, target_type)
SELECT 'Huy Nguyễn', 'Khởi tạo cấu hình vận hành PureSkin Admin Console', 'system'
WHERE NOT EXISTS (SELECT 1 FROM public.admin_audit_logs);

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
