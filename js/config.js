// Spotify Client-ID aus dem Developer Dashboard. Sie ist kein Geheimnis (Login per PKCE, ohne Client Secret).
export const CLIENT_ID = 'a7cde54a2e52499a8a2db5cb65ea6293';

export const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'user-read-recently-played',
  'user-read-playback-position',
  'user-library-read',
  'user-library-modify',
  'playlist-modify-private',
  // Für den Player im Desktop-Browser (Web Playback SDK)
  'streaming',
  'user-read-email',
  'user-read-private'
].join(' ');

// Wie oft der Player Spotify nachfragt, solange die App offen ist.
export const POLL_MS = 4000;

// ?demo=track | episode | nodevice | free  zeigt die App mit Beispieldaten, ohne Spotify.
const q = new URLSearchParams(location.search);
export const DEMO = q.has('demo') ? (q.get('demo') || 'track') : null;
