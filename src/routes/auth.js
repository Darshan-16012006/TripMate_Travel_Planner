/**
 * Authentication Routes
 * GET  /api/auth/check-username?username=...
 * POST /api/auth/register   (Username, Email, Password — unique username & email)
 * POST /api/auth/login      (Email + Password; welcomes user by saved username)
 * POST /api/auth/logout
 * GET  /api/auth/me
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { getSupabaseAdmin } = require('../config/supabase');
const { asyncHandler, sanitizeUser } = require('../utils/helpers');
const {
  assertJwtSecret,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
} = require('../middleware/auth');

const router = express.Router();

// Preserves user-chosen display casing (e.g. "Nitin26") while storing lowercase in username column
const usernameField = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(30, 'Username must be 30 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    'Username can only contain letters, numbers, underscores (_), dots (.), and hyphens (-).'
  );

const registerSchema = z.object({
  username: usernameField,
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(72, 'Password is too long.'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

/**
 * Exact case-insensitive username lookup in public.users.
 * Checks lowercase exact equality first, then ilike + strict JS comparison.
 */
async function findUserByUsernameExact(supabase, rawUsername) {
  const normalized = String(rawUsername || '').trim().toLowerCase();

  const { data: exactRows, error: exactErr } = await supabase
    .from('users')
    .select('id, username')
    .eq('username', normalized)
    .limit(5);

  if (exactErr) {
    if (
      exactErr.code === '42703' ||
      exactErr.code === 'PGRST204' ||
      /column.*username/i.test(exactErr.message || '')
    ) {
      const dbErr = new Error(
        'The username column is missing in public.users. Please run supabase/migrations/003_add_username_auth.sql in Supabase SQL Editor.'
      );
      dbErr.statusCode = 503;
      throw dbErr;
    }
    throw exactErr;
  }

  const exactHit = (exactRows || []).find(
    (row) => String(row.username || '').trim().toLowerCase() === normalized
  );
  if (exactHit) return exactHit;

  const { data: ciRows, error: ciErr } = await supabase
    .from('users')
    .select('id, username')
    .ilike('username', normalized)
    .limit(50);

  if (ciErr) throw ciErr;

  return (
    (ciRows || []).find(
      (row) => String(row.username || '').trim().toLowerCase() === normalized
    ) || null
  );
}

/**
 * Exact case-insensitive email lookup in public.users (avoids ILIKE wildcard false positives).
 */
async function findUserByEmailExact(supabase, normalizedEmail, selectCols = 'id, email') {
  const { data: exactRows, error: exactErr } = await supabase
    .from('users')
    .select(selectCols)
    .eq('email', normalizedEmail)
    .limit(5);

  if (exactErr) throw exactErr;

  const exactHit = (exactRows || []).find(
    (row) => String(row.email || '').trim().toLowerCase() === normalizedEmail
  );
  if (exactHit) return exactHit;

  const { data: ciRows, error: ciErr } = await supabase
    .from('users')
    .select(selectCols)
    .ilike('email', normalizedEmail)
    .limit(50);

  if (ciErr) throw ciErr;

  return (
    (ciRows || []).find(
      (row) => String(row.email || '').trim().toLowerCase() === normalizedEmail
    ) || null
  );
}

/**
 * Choose the profile display name (user's saved username, never email address).
 */
function getDisplayName(user) {
  if (!user) return 'Traveler';
  const name = String(user.name || '').trim();
  const username = String(user.username || '').trim();
  if (name && !name.includes('@')) return name;
  if (username) return username;
  return 'Traveler';
}

/**
 * Map Supabase/PostgreSQL errors into accurate HTTP status and messages.
 */
function mapSignupDatabaseError(error, displayUsername) {
  const code = error?.code || null;
  const details = String(error?.details || '');
  const message = String(error?.message || 'Database error during registration.');

  if (code === '23505') {
    const isUsernameConflict =
      /key\s*\(\s*(?:lower\s*\(\s*)?username\s*\)?\s*\)/i.test(details) ||
      /idx_users_username|users_username_key|users_username_unique/i.test(message);

    if (isUsernameConflict) {
      return {
        statusCode: 409,
        message: `The username "${displayUsername}" is already taken. Please choose a different username.`,
      };
    }

    const isEmailConflict =
      /key\s*\(\s*(?:lower\s*\(\s*)?email\s*\)?\s*\)/i.test(details) ||
      /users_email_key|users_email_unique|idx_users_email/i.test(message);

    if (isEmailConflict) {
      return {
        statusCode: 409,
        message: 'An account with this email already exists. Please log in instead.',
      };
    }

    return {
      statusCode: 409,
      message: `Signup conflict (${code}): ${details || message}`,
    };
  }

  if (code === '23514' || code === '23502') {
    return {
      statusCode: 400,
      message: `Signup validation error (${code}): ${details || message}`,
    };
  }

  return {
    statusCode: 500,
    message: code ? `Supabase error (${code}): ${message}` : message,
  };
}

// GET /api/auth/check-username?username=...
router.get(
  '/check-username',
  asyncHandler(async (req, res) => {
    const parsed = usernameField.safeParse(req.query.username);
    if (!parsed.success) {
      return res.json({
        success: true,
        valid: false,
        available: false,
        message: parsed.error.issues[0].message,
      });
    }

    const displayUsername = parsed.data;
    const supabase = getSupabaseAdmin();
    const existing = await findUserByUsernameExact(supabase, displayUsername);

    return res.json({
      success: true,
      valid: true,
      available: !existing,
      username: displayUsername,
      message: existing
        ? `The username "${displayUsername}" is already taken.`
        : `${displayUsername} is available!`,
    });
  })
);

// POST /api/auth/register
// Creates an account with user-chosen unique Username, Email, and Password.
// Never auto-generates usernames from email addresses.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    // Fail fast before inserting if JWT_SECRET is missing (prevents partial/orphaned rows)
    assertJwtSecret();

    const displayUsername = parsed.data.username;
    const normalizedUsername = displayUsername.toLowerCase();
    const { email, password } = parsed.data;
    const supabase = getSupabaseAdmin();

    // 1. Validate unique username (case-insensitive)
    const existingUsername = await findUserByUsernameExact(supabase, normalizedUsername);
    if (existingUsername) {
      return res.status(409).json({
        success: false,
        code: 'USERNAME_EXISTS',
        message: `The username "${displayUsername}" is already taken. Please choose a different username.`,
      });
    }

    // 2. Validate unique email (exact case-insensitive)
    const existingEmail = await findUserByEmailExact(supabase, email, 'id, email');
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists. Please log in instead.',
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    // Store lowercase username to satisfy existing DB CHECK constraint (^[a-z0-9_.-]{3,30}$),
    // and store user's exact casing (e.g. "Nitin26") in name so profile/welcome preserves it.
    const { data: newUser, error } = await supabase
      .from('users')
      .insert({
        username: normalizedUsername,
        name: displayUsername,
        email,
        contact_number: '0000000000',
        password_hash,
        role: 'user',
      })
      .select('id, username, name, email, contact_number, role, created_at')
      .single();

    if (error) {
      console.error('[auth/register] Supabase insert failed:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });

      const mapped = mapSignupDatabaseError(error, displayUsername);
      return res.status(mapped.statusCode).json({
        success: false,
        code: error.code || 'SUPABASE_ERROR',
        message: mapped.message,
      });
    }

    setAuthCookie(res, newUser);
    const welcomeName = getDisplayName(newUser);

    return res.status(201).json({
      success: true,
      message: `Welcome, ${welcomeName}! Your account has been created.`,
      user: sanitizeUser(newUser),
    });
  })
);

// POST /api/auth/login
// Standard Email + Password login; welcomes user with saved username.
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    assertJwtSecret();

    const { email, password } = parsed.data;
    const supabase = getSupabaseAdmin();

    const user = await findUserByEmailExact(
      supabase,
      email,
      'id, username, name, email, contact_number, password_hash, role, created_at'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    setAuthCookie(res, user);
    const displayName = getDisplayName(user);

    return res.json({
      success: true,
      message: `Welcome back, ${displayName}`,
      user: sanitizeUser(user),
    });
  })
);

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  return res.json({
    success: true,
    message: 'You have been logged out successfully.',
  });
});

// GET /api/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    return res.json({
      success: true,
      user: req.user,
    });
  })
);

module.exports = router;
