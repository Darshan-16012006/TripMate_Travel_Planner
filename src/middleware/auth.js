/**
 * Authentication & Role-Based Authorization Middleware
 * Uses HttpOnly signed JWT cookie (no LocalStorage token storage).
 */
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { getSupabaseAdmin } = require('../config/supabase');
const { sanitizeUser } = require('../utils/helpers');

function getTokenFromRequest(req) {
  if (req.cookies && req.cookies[env.COOKIE_NAME]) {
    return req.cookies[env.COOKIE_NAME];
  }
  return null;
}

function assertJwtSecret() {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    const err = new Error(
      'Server authentication is not configured properly (missing JWT_SECRET). Please set JWT_SECRET in .env (local) or Vercel Environment Variables and restart the server.'
    );
    err.statusCode = 503;
    throw err;
  }
}

function setAuthCookie(res, user) {
  assertJwtSecret();

  let token;
  try {
    token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    );
  } catch (err) {
    const signErr = new Error('Failed to create authentication session token.');
    signErr.statusCode = 500;
    throw signErr;
  }

  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.IS_PROD,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.IS_PROD,
    sameSite: 'lax',
    path: '/',
  });
}

/**
 * Attach req.user if a valid auth cookie is present; otherwise leave null.
 */
async function optionalAuth(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token || !env.JWT_SECRET) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);
    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, name, email, contact_number, role, created_at')
      .eq('id', decoded.sub)
      .maybeSingle();

    if (error || !user) {
      req.user = null;
      return next();
    }

    req.user = sanitizeUser(user);
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

/**
 * Require any authenticated user (user or admin).
 */
async function requireAuth(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.',
      });
    }

    if (!env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication secret is not configured.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      clearAuthCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }

    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, name, email, contact_number, role, created_at')
      .eq('id', decoded.sub)
      .maybeSingle();

    if (error || !user) {
      clearAuthCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Account not found. Please log in again.',
      });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Require Admin role. Always use after or instead of requireAuth.
 */
async function requireAdmin(req, res, next) {
  await requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges are required.',
      });
    }
    return next();
  });
}

module.exports = {
  assertJwtSecret,
  setAuthCookie,
  clearAuthCookie,
  optionalAuth,
  requireAuth,
  requireAdmin,
};
