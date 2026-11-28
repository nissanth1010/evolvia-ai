const { createAnonSupabaseClient, createUserSupabaseClient } = require('../config/supabase');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid Authorization header.'
        }
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token is empty.'
        }
      });
    }

    const anonClient = createAnonSupabaseClient();
    const { data, error } = await anonClient.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Your session is invalid or has expired. Please sign in again.'
        }
      });
    }

    req.user = {
      id: data.user.id,
      email: data.user.email
    };
    req.accessToken = token;
    req.supabase = createUserSupabaseClient(token);

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };
