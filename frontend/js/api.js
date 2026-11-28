import { CONFIG } from './config.js';
import { getAccessToken } from './supabaseClient.js';

export async function apiRequest(path, { method = 'GET', body = null, auth = true } = {}) {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (auth) {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('You must be signed in to perform this action.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = data?.error?.message || `Request failed (${response.status}).`;
    const err = new Error(msg);
    err.status = response.status;
    err.code = data?.error?.code;
    throw err;
  }

  return data;
}
