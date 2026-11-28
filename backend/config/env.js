const dotenv = require('dotenv');

dotenv.config();

function getAllowedOrigins() {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5500,http://127.0.0.1:5500,http://localhost:3000';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  allowedOrigins: getAllowedOrigins(),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash'
};

function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
    env.supabaseAnonKey &&
    !env.supabaseUrl.includes('your-project-id') &&
    !env.supabaseAnonKey.includes('your-supabase-anon-key')
  );
}

function isGeminiConfigured() {
  return Boolean(
    env.geminiApiKey &&
    !env.geminiApiKey.includes('your-gemini-api-key')
  );
}

module.exports = {
  env,
  isSupabaseConfigured,
  isGeminiConfigured
};
