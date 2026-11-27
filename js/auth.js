// Spotify-Login mit PKCE, komplett im Browser. Es gibt kein Client Secret.
import { CLIENT_ID, SCOPES } from './config.js';

const KEY = 'lorufy.auth';
const PKCE = 'lorufy.pkce';
let refreshing = null;

// Die Adresse der App, genau so muss sie im Spotify Dashboard als Redirect URI stehen.
export function redirectUri() {
  const u = new URL('./', location.href);
  return u.origin + u.pathname;
}

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function rand(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64(a).slice(0, n);
}

function saved() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

function save(t, old) {
  const next = {
    access: t.access_token,
    refresh: t.refresh_token || (old && old.refresh),
    expires: Date.now() + (t.expires_in || 3600) * 1000,
    scope: t.scope || (old && old.scope) || ''
  };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export const hasSession = () => !!(saved() && saved().refresh);

// Ob das Login eine bestimmte Berechtigung enthält. Ältere Logins ohne gespeicherte Liste zählen als "nein".
export const hasScope = name => ((saved() && saved().scope) || '').split(' ').includes(name);

export function logout() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(PKCE); } catch { /* egal */ }
}

export async function login() {
  const verifier = rand(96), state = rand(16);
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  localStorage.setItem(PKCE, JSON.stringify({ verifier, state }));
  const p = new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, scope: SCOPES, redirect_uri: redirectUri(),
    code_challenge_method: 'S256', code_challenge: challenge, state
  });
  location.href = 'https://accounts.spotify.com/authorize?' + p;
}

async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...params })
  });
  if (!r.ok) throw new Error('token ' + r.status);
  return r.json();
}

// Beim Start aufrufen: verarbeitet die Rückkehr von Spotify (?code=...). Gibt 'ok', 'error' oder null zurück.
export async function handleCallback() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return null;
  history.replaceState(null, '', redirectUri());
  let pk = null;
  try { pk = JSON.parse(localStorage.getItem(PKCE)); localStorage.removeItem(PKCE); } catch { /* egal */ }
  if (q.has('error') || !pk || q.get('state') !== pk.state) return 'error';
  try {
    save(await tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: pk.verifier }));
    return 'ok';
  } catch { return 'error'; }
}

export function refresh(force = false) {
  const cur = saved();
  if (!cur || !cur.refresh) return Promise.resolve(null);
  if (!force && cur.expires - Date.now() > 60000) return Promise.resolve(cur.access);
  if (!refreshing) {
    refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: cur.refresh })
      .then(t => save(t, cur).access)
      .catch(e => {
        // Nur bei einer echten Ablehnung abmelden, nicht bei einem Netzwerkfehler.
        if (/token 4\d\d/.test(String(e.message))) logout();
        return null;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export const getToken = () => refresh(false);
