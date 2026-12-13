-- ============================================================================
-- PureSkin: Enable Supabase Realtime Replication for Live Auto-Sync
-- ============================================================================
-- Run this script once in Supabase Dashboard -> SQL Editor.
-- Safe to re-run (idempotent): checks table existence and publication membership
-- before adding each table to `supabase_realtime`.
-- ============================================================================

DO $$
DECLARE
  target_tables CONSTANT TEXT[] := ARRAY[
    'profiles',
    'skin_scans',
    'routines',
    'routine_steps',
    'routine_compliance_logs',
    'journal_entries',
    'shelf_products',
    'chat_sessions',
    'chat_messages',
    'bookmarked_articles',
    'admin_users',
    'admin_quiz_options',
    'admin_catalog_products',
    'admin_system_settings',
    'admin_audit_logs'
  ];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY target_tables
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename = tbl
    )
    AND NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      RAISE NOTICE 'Added public.% to supabase_realtime', tbl;
    END IF;
  END LOOP;
END
$$;

-- Verify active Realtime tables in public schema:
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND schemaname = 'public'
ORDER BY tablename;

