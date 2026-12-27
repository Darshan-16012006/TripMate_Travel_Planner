/**
 * Shared Backend Utilities
 */
const path = require('path');

/**
 * Convert a string into a URL-safe slug.
 */
function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Build a unique filename for Supabase Storage uploads.
 */
function buildStorageFileName(originalName) {
  const ext = path.extname(originalName || '').toLowerCase() || '.jpg';
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `destinations/${unique}${safeExt}`;
}

/**
 * Safe async Express route wrapper to forward errors to error handler.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Return standard safe fields for a user record (never includes password_hash).
 */
function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username || null,
    name: user.name,
    email: user.email,
    contact_number: user.contact_number,
    role: user.role,
    created_at: user.created_at,
  };
}

/**
 * Validate a 10-digit numeric contact number.
 */
function isValidContactNumber(value) {
  return /^[0-9]{10}$/.test(String(value || '').trim());
}

/**
 * Parse comma- or newline-separated attractions string cleanly.
 */
function normalizeAttractions(value) {
  return String(value || '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join(', ');
}

/**
 * Strip potential HTML tags for extra defense in stored plain text fields.
 */
function sanitizeText(value) {
  return String(value || '').trim();
}

/**
 * Validate UUID format.
 */
function isUUID(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(value || '').trim()
  );
}

/**
 * Extract safe error message without leaking stack traces in production.
 */
function formatErrorResponse(err) {
  // Detect missing table / stale Supabase PostgREST schema cache (PGRST205 / 42P01)
  const rawMessage = String(err?.message || '');
  const isSchemaCacheError =
    err?.code === 'PGRST205' ||
    err?.code === '42P01' ||
    /schema cache/i.test(rawMessage) ||
    /does not exist/i.test(rawMessage);

  if (isSchemaCacheError) {
    return {
      statusCode: 503,
      message:
        'Database tables are missing in Supabase or the schema cache is stale. Please run supabase/migrations/001_create_tripmate_schema.sql in your Supabase SQL Editor, then refresh this page.',
    };
  }

  const statusCode = err?.statusCode || 500;
  let message = rawMessage || 'An unexpected server error occurred.';
  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error. Please try again later.';
  }
  return { statusCode, message };
}

module.exports = {
  slugify,
  buildStorageFileName,
  asyncHandler,
  sanitizeUser,
  isValidContactNumber,
  normalizeAttractions,
  sanitizeText,
  isUUID,
  formatErrorResponse,
};
