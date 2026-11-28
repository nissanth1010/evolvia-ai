const runtime = window.__EVOLVIA_CONFIG__ || {};

export const CONFIG = {
  SUPABASE_URL: runtime.SUPABASE_URL || '',
  SUPABASE_ANON_KEY: runtime.SUPABASE_ANON_KEY || '',
  API_BASE_URL: (runtime.API_BASE_URL || 'https://evolvia-ai-backend.onrender.com/api').replace(/\/$/, '')
};

export function isSupabaseConfigured() {
  return Boolean(
    CONFIG.SUPABASE_URL &&
    CONFIG.SUPABASE_ANON_KEY &&
    !CONFIG.SUPABASE_URL.includes('your-project-id') &&
    !CONFIG.SUPABASE_ANON_KEY.includes('your-supabase-anon-key')
  );
}
