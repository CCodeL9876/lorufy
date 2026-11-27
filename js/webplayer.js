// Player im Desktop-Browser (Spotify Web Playback SDK). Lorufy erscheint dann als Gerät "Lorufy (Browser)".
// Auf dem iPhone läuft das SDK nicht, dort bleibt Lorufy eine Fernbedienung.
import { DEMO } from './config.js';
import { getToken, hasScope } from './auth.js';

// state: off (nicht verfügbar) | loading | ready | noscope (neu anmelden nötig) | error
export const W = { state: 'off', id: null };

let player = null;
let onChange = () => {};

export const canUseWebPlayer = () =>
  !DEMO && matchMedia('(min-width: 900px)').matches && !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export const webDeviceId = () => (W.state === 'ready' ? W.id : null);

function set(state, id) {
  W.state = state;
  if (id !== undefined) W.id = id;
  onChange();
}

export function initWebPlayer(changed) {
  if (changed) onChange = changed;
  if (!canUseWebPlayer() || player || W.state === 'loading') return;
  if (!hasScope('streaming')) { set('noscope'); return; }
  set('loading');

  window.onSpotifyWebPlaybackSDKReady = () => {
    player = new window.Spotify.Player({
      name: 'Lorufy (Browser)',
      getOAuthToken: cb => { getToken().then(t => t && cb(t)); },
      volume: 0.8
    });
    player.addListener('ready', ({ device_id }) => set('ready', device_id));
    player.addListener('not_ready', () => set('loading'));
    player.addListener('authentication_error', () => set('noscope'));
    player.addListener('account_error', () => set('error'));
    player.addListener('initialization_error', () => set('error'));
    player.addListener('player_state_changed', () => onChange('state'));
    player.connect();
  };
  const s = document.createElement('script');
  s.src = 'https://sdk.scdn.co/spotify-player.js';
  s.onerror = () => set('error');
  document.head.appendChild(s);
}

// Muss bei einem Klick aufgerufen werden, sonst blockiert der Browser die Tonausgabe.
export function activateWebPlayer() {
  try { if (player && player.activateElement) player.activateElement(); } catch { /* egal */ }
}
