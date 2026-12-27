-- ============================================================
-- TripMate – Migration: 002_allow_duplicate_emails.sql
-- Safely removes the UNIQUE constraint on public.users(email)
-- so multiple accounts can share the same email address with
-- different passwords and distinct UUID user IDs.
--
-- Does NOT delete any existing user data.
-- Safe to run multiple times (idempotent).
-- ============================================================

BEGIN;

-- 1. Drop any UNIQUE constraint on public.users that targets the email column
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'users'
      AND con.contype = 'u'
      AND (
        SELECT array_agg(att.attname ORDER BY att.attnum)
        FROM unnest(con.conkey) AS k(attnum)
        JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = k.attnum
      ) = ARRAY['email']::name[]
  LOOP
    EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;
END;
$$;

-- 2. Drop any standalone UNIQUE index on public.users.email
DO $$
DECLARE
  idx RECORD;
BEGIN
  FOR idx IN
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'users'
      AND indexdef ILIKE '%UNIQUE%'
      AND indexdef ILIKE '%(email)%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS public.%I', idx.indexname);
  END LOOP;
END;
$$;

-- 3. Keep a fast NON-unique index on lower(email) for login lookups
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (lower(email));

COMMIT;

-- 4. Refresh Supabase PostgREST API schema cache
NOTIFY pgrst, 'reload schema';
