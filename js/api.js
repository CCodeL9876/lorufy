// Dünne Hülle um die Spotify Web API. Im Demo-Modus antwortet js/demo.js statt Spotify.
import { DEMO } from './config.js';
import { getToken, refresh } from './auth.js';
import { demoApi } from './demo.js';

export class ApiError extends Error {
  constructor(status, reason, message, retryAfter) {
    super(message || reason || String(status));
    this.status = status;
    this.reason = reason || '';
    this.retryAfter = retryAfter || 0;
  }
}

const BASE = 'https://api.spotify.com/v1';

export async function api(path, { method = 'GET', query, body } = {}) {
  if (DEMO) return demoApi(path, { method, query, body });

  let url = BASE + path;
  if (query) {
    const p = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => { if (v != null && v !== '') p.set(k, v); });
    const s = p.toString();
    if (s) url += '?' + s;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getToken();
    if (!token) throw new ApiError(401, 'NO_TOKEN');
    const res = await fetch(url, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 401 && attempt === 0) { await refresh(true); continue; }
    if (res.status === 204) return null;
    let data = null;
    try { data = await res.json(); } catch { /* manche Antworten sind leer */ }
    if (!res.ok) {
      const e = data && data.error;
      throw new ApiError(res.status, e && e.reason, e && e.message, Number(res.headers.get('Retry-After')) || 0);
    }
    return data;
  }
  throw new ApiError(401, 'NO_TOKEN');
}
