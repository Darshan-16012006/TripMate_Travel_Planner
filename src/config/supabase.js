/**
 * Supabase Server-Side Client (Service Role Key)
 * NEVER expose this client or the service role key to frontend code.
 * All database and storage operations go through Express route handlers
 * after validating HttpOnly JWT auth cookies, roles, and ownership.
 */
const { createClient } = require('@supabase/supabase-js');
const { env } = require('./env');

let supabaseAdmin = null;

function getSupabaseAdmin() {
  if (supabaseAdmin) return supabaseAdmin;

  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    const err = new Error(
      'Supabase is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.'
    );
    err.statusCode = 500;
    throw err;
  }

  supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return supabaseAdmin;
}

module.exports = { getSupabaseAdmin };
