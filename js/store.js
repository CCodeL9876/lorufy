// Gemeinsamer Zustand der App (nur im Arbeitsspeicher, bis auf das zuletzt genutzte Gerät).
function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export const S = {
  player: null,        // Antwort von GET /me/player, null = kein aktives Gerät
  fetchedAt: 0,        // performance.now() zum Zeitpunkt der Antwort
  premium: true,       // wird false, sobald Spotify "PREMIUM_REQUIRED" meldet
  lastDevice: load('lorufy.device') // { id, name }
};

export function rememberDevice(d) {
  if (!d || !d.id) return;
  S.lastDevice = { id: d.id, name: d.name };
  try { localStorage.setItem('lorufy.device', JSON.stringify(S.lastDevice)); } catch { /* ohne Speicher weiter */ }
}
