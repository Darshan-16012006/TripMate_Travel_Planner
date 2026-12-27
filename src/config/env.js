/**
 * Centralized Environment Configuration
 * NOTE: Never import this file in frontend code.
 */
const env = {
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: (process.env.NODE_ENV || 'development').trim(),
  IS_PROD: (process.env.NODE_ENV || '').trim() === 'production',
  APP_URL: (process.env.APP_URL || 'http://localhost:3000').trim(),

  SUPABASE_URL: (process.env.SUPABASE_URL || '').trim(),
  SUPABASE_SERVICE_ROLE_KEY: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  SUPABASE_STORAGE_BUCKET: (process.env.SUPABASE_STORAGE_BUCKET || 'destination-images').trim(),

  JWT_SECRET: (process.env.JWT_SECRET || '').trim(),
  JWT_EXPIRES_IN: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  COOKIE_NAME: 'tripmate_token',
};

function assertRequiredEnv() {
  const missing = [];
  if (!env.SUPABASE_URL) missing.push('SUPABASE_URL');
  if (!env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.JWT_SECRET) missing.push('JWT_SECRET');
  if (missing.length > 0) {
    console.warn(
      `⚠️  TripMate Warning: Missing environment variables: ${missing.join(', ')}. Database and auth requests will fail until configured in .env or Vercel.`
    );
  }
}

module.exports = { env, assertRequiredEnv };
