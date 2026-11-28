const { createClient } = require('@supabase/supabase-js');
const { env, isSupabaseConfigured } = require('./env');

function createAnonSupabaseClient() {
  if (!isSupabaseConfigured()) {
    const error = new Error('Supabase credentials are not configured on the server.');
    error.statusCode = 503;
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

function createUserSupabaseClient(accessToken) {
  if (!isSupabaseConfigured()) {
    const error = new Error('Supabase credentials are not configured on the server.');
    error.statusCode = 503;
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

module.exports = {
  createAnonSupabaseClient,
  createUserSupabaseClient
};
