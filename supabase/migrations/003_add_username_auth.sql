-- ============================================================
-- TripMate – Migration: 003_add_username_auth.sql
-- Adds unique username support to public.users for Username +
-- Password login while allowing multiple accounts per email.
--
-- Non-destructive: preserves ALL existing user records and trips.
-- Idempotent: safe to run more than once.
-- ============================================================

BEGIN;

-- 1. Add username column (initially nullable so existing rows remain intact)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS username TEXT;

-- 2. Backfill default admin account with username 'admin' (if empty and unused)
UPDATE public.users
SET username = 'admin'
WHERE id = (
  SELECT id
  FROM public.users
  WHERE (username IS NULL OR trim(username) = '')
    AND lower(email) = 'admin@gmail.com'
    AND role = 'admin'
  ORDER BY created_at ASC
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM public.users WHERE lower(username) = 'admin'
);

-- 3. Backfill any other existing accounts with guaranteed-unique lowercase usernames
-- Uses email prefix (sanitized) + first 6 chars of the account UUID
UPDATE public.users
SET username = lower(
  left(
    regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9_.-]', '', 'g'),
    20
  )
) || '_' || left(replace(id::text, '-', ''), 6)
WHERE username IS NULL OR trim(username) = '';

-- Normalize any manually entered usernames to lowercase trimmed
UPDATE public.users
SET username = lower(trim(username))
WHERE username IS NOT NULL;

-- 4. Enforce NOT NULL and format constraint
ALTER TABLE public.users
  ALTER COLUMN username SET NOT NULL;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_username_format_check;

ALTER TABLE public.users
  ADD CONSTRAINT users_username_format_check
  CHECK (username ~ '^[a-z0-9_.-]{3,30}$');

-- 5. Enforce case-insensitive uniqueness on username
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON public.users (lower(username));

-- 6. Ensure email remains NON-unique (drop any leftover unique constraint on email)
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

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (lower(email));

COMMIT;

-- 7. Refresh Supabase PostgREST API schema cache
NOTIFY pgrst, 'reload schema';
