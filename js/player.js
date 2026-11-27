// Player: fragt Spotify alle paar Sekunden nach dem Status und steuert die Wiedergabe.
import { api, ApiError } from './api.js';
import { S, rememberDevice } from './store.js';
import { POLL_MS } from './config.js';
import { $, fmt, toast, sleep, isEpisode, imagesOf, pickImg, subOf, dominant, applyPalette, esc } from './util.js';
import { ic } from './icons.js';
import { go, isVisible } from './nav.js';
import { logout, login } from './auth.js';
import { W, webDeviceId, canUseWebPlayer, activateWebPlayer } from './webplayer.js';
import { initPull } from './pull.js';

let pollTimer = null;
let lastItemId = '__none__';
let liked = false;
let dragging = false;
let volTimer = null;

// Andere Teile (Mini-Player, Podcast-Listen) hören auf Änderungen und auf den Sekundentakt.
const changeListeners = [];
const tickListeners = [];
export const onPlayerChange = fn => { changeListeners.push(fn); };
export const onTick = fn => { tickListeners.push(fn); };
const changed = () => changeListeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

// ---------- Position ----------
export function curPos() {
  const p = S.player;
  if (!p || !p.item) return 0;
  let pos = p.progress_ms || 0;
  if (p.is_playing) pos += performance.now() - S.fetchedAt;
  return Math.min(pos, p.item.duration_ms || pos);
}

function setPos(ms) {
  if (!S.player) return;
  S.player.progress_ms = ms;
  S.fetchedAt = performance.now();
}

// ---------- Abfrage ----------
export function startPolling() {
  poll();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  setInterval(tick, 250);
}

export async function poll() {
  clearTimeout(pollTimer);
  if (!document.hidden) {
    try {
      const p = await api('/me/player', { query: { additional_types: 'episode' } });
      // Manchmal meldet Spotify bei Folgen "episode", aber ohne Inhalt. Dann hilft die zweite Abfrage.
      if (p && !p.item && p.currently_playing_type === 'episode') {
        try {
          const c = await api('/me/player/currently-playing', { query: { additional_types: 'episode' } });
          if (c && c.item) p.item = c.item;
        } catch { /* bleibt ohne Titel */ }
      }
      setPlayer(p);
    } catch (e) {
      handlePollError(e);
    }
  }
  pollTimer = setTimeout(poll, POLL_MS);
}

function setPlayer(p) {
  S.player = p;
  S.fetchedAt = performance.now();
  if (p && p.device) rememberDevice(p.device);
  render();
}

function handlePollError(e) {
  console.error('Lorufy: Abfrage fehlgeschlagen', e);
  // Der Fehler wird sichtbar gemacht, solange der Player noch keinen Titel hat.
  const detail = e instanceof ApiError ? e.status + ' ' + (e.reason || e.message) : String((e && e.message) || e);
  if (!S.player) $('#pl-sub').textContent = 'Fehler beim Abfragen: ' + detail;
  if (!(e instanceof ApiError)) return; // kein Netz oder Programmfehler: beim nächsten Mal wieder versuchen
  if (e.status === 401) { logout(); go('login'); return; }
  if (e.status === 403 && e.reason !== 'PREMIUM_REQUIRED') { go('blocked'); return; }
  if (e.status === 429) { clearTimeout(pollTimer); pollTimer = setTimeout(poll, Math.max(e.retryAfter, 5) * 1000); }
}

// ---------- Befehle ----------
export const NO_DEVICE_HINT = 'Kein Spotify-Gerät gefunden. Öffne kurz die Spotify-App auf dem iPhone, komm zurück und tippe nochmal.';

export async function wake() {
  // Am Desktop ist der Browser-Player das naheliegende Gerät.
  let id = webDeviceId();
  if (!id) {
    // Sonst ein Gerät aus der Liste von Spotify: zuerst das zuletzt benutzte, dann ein Smartphone
    // (das iPhone erscheint dort, solange die Spotify-App offen oder im Hintergrund wach ist), dann irgendeins.
    let list = [];
    try { list = (((await api('/me/player/devices')) || {}).devices || []).filter(d => d.id && !d.is_restricted); } catch { list = []; }
    const last = S.lastDevice && list.find(d => d.id === S.lastDevice.id);
    const pick = last || list.find(d => d.type === 'Smartphone') || list[0];
    if (!pick) return false;
    id = pick.id;
    rememberDevice(pick);
  }
  try {
    await api('/me/player', { method: 'PUT', body: { device_ids: [id], play: false } });
    await sleep(700);
    return true;
  } catch { return false; }
}

// War der letzte Fehler «kein aktives Gerät»?
export const noDeviceError = () => !!(S.lastError && S.lastError.status === 404);

// Führt einen Befehl aus. Bei "kein Gerät" wird einmal versucht, das letzte Gerät zu wecken.
export async function cmd(fn, { quiet = false } = {}) {
  S.lastError = null;
  try {
    await fn();
    setTimeout(poll, 450);
    return true;
  } catch (e) {
    S.lastError = e instanceof ApiError
      ? { status: e.status, reason: e.reason, message: e.message }
      : { status: 0, reason: '', message: String((e && e.message) || e) };
    console.error('Lorufy: Befehl fehlgeschlagen', S.lastError);
    if (e instanceof ApiError) {
      if (e.status === 404 && (e.reason === 'NO_ACTIVE_DEVICE' || !e.reason)) {
        if (await wake()) {
          try { await fn(); setTimeout(poll, 450); return true; } catch { /* fällt unten durch */ }
        }
        setPlayer(null);
        if (!quiet) toast(NO_DEVICE_HINT, 8000);
        return false;
      }
      if (e.status === 403 && e.reason === 'PREMIUM_REQUIRED') {
        S.premium = false;
        render();
        toast('Die Steuerung braucht Premium');
        return false;
      }
      if (e.status === 429) { toast('Spotify bremst gerade. Gleich nochmal.'); return false; }
    }
    if (!quiet) toast('Das hat nicht geklappt' + errDetail(), 6000);
    return false;
  }
}

// Prüft nach einem Startbefehl, ob das Gerät wirklich spielt. Das iPhone nimmt Befehle manchmal an und tut dann nichts.
export async function confirmPlaying() {
  for (let i = 0; i < 4; i++) {
    await sleep(900);
    await poll();
    if (S.player && S.player.item && S.player.is_playing) return true;
  }
  return false;
}

// Kurze technische Angabe zum letzten Fehler, z. B. " (404 NO_ACTIVE_DEVICE)".
export function errDetail() {
  const e = S.lastError;
  if (!e) return '';
  const what = e.reason || e.message;
  return ' (' + [e.status || 'Netz', what].filter(Boolean).join(' ') + ')';
}

const put = (path, query) => api(path, { method: 'PUT', query });
const post = (path, query) => api(path, { method: 'POST', query });

export function togglePlay() {
  const p = S.player;
  if (!p) return;
  activateWebPlayer();
  const playing = !!p.is_playing;
  setPos(curPos());
  p.is_playing = !playing;
  render();
  cmd(() => put(playing ? '/me/player/pause' : '/me/player/play'));
}

export function skip(dir) {
  const p = S.player;
  if (!p || !p.item) return;
  const pos = curPos();
  if (isEpisode(p.item)) {
    seek(Math.min(Math.max(0, pos + (dir > 0 ? 30000 : -15000)), p.item.duration_ms));
  } else if (dir < 0 && pos > 3000) {
    seek(0);
  } else {
    cmd(() => post(dir > 0 ? '/me/player/next' : '/me/player/previous'));
  }
}

function seek(ms) {
  ms = Math.round(ms);
  setPos(ms);
  tick();
  cmd(() => put('/me/player/seek', { position_ms: ms }));
}

function setVolume(v) {
  clearTimeout(volTimer);
  volTimer = setTimeout(() => cmd(() => put('/me/player/volume', { volume_percent: v }), { quiet: true }), 150);
}

async function toggleLike() {
  const item = S.player && S.player.item;
  if (!item || !item.uri) return;
  const was = liked;
  liked = !was;
  renderLike();
  try {
    await api('/me/library', { method: was ? 'DELETE' : 'PUT', query: { uris: item.uri } });
    toast(was ? 'Aus der Bibliothek entfernt' : 'In der Bibliothek gespeichert');
  } catch {
    liked = was;
    renderLike();
    toast('Das hat nicht geklappt');
  }
}

async function loadLike(item) {
  liked = false;
  renderLike();
  if (!item || !item.uri) return;
  try {
    const r = await api('/me/library/contains', { query: { uris: item.uri } });
    if (S.player && S.player.item && S.player.item.uri === item.uri) { liked = !!(r && r[0]); renderLike(); }
  } catch { /* Herz bleibt leer */ }
}

// ---------- Darstellung ----------
function renderLike() {
  $('#c-like').classList.toggle('liked', liked);
}

function setCover(item) {
  const url = pickImg(imagesOf(item), 400);
  $('#pl-cover').innerHTML = url ? '<img alt="" src="' + esc(url) + '">' : '';
  if (url) dominant(url).then(rgb => { if (lastItemId === item.id) applyPalette(rgb); });
  else applyPalette(null);
}

function render() {
  const p = S.player;
  const noDev = !p || !p.device;
  $('#pl-main').hidden = noDev;
  $('#pl-nodev').hidden = !noDev;

  if (noDev) {
    const d = S.lastDevice;
    const wakeBtn = $('#nd-wake');
    wakeBtn.hidden = !d;
    if (d) wakeBtn.innerHTML = ic('speaker', 18) + esc(d.name) + ' aufwecken';
    renderWebButton();
    $('#v-player').classList.remove('playing');
    changed();
    return;
  }

  const item = p.item;
  const id = item ? item.id : (p.currently_playing_type === 'ad' ? '__ad__' : '__idle__');
  if (id !== lastItemId) {
    lastItemId = id;
    if (item) {
      $('#pl-title').textContent = item.name;
      $('#pl-sub').textContent = subOf(item);
      $('#pl-dur').textContent = fmt(item.duration_ms);
      setCover(item);
      loadLike(item);
    } else {
      $('#pl-title').textContent = id === '__ad__' ? 'Werbung' : 'Nichts läuft';
      $('#pl-sub').textContent = '';
      $('#pl-dur').textContent = '0:00';
      $('#pl-cover').innerHTML = '';
      applyPalette(null);
      loadLike(null);
    }
    renderControls(item);
  }

  // Ohne Titel ist auf dem Gerät nichts geladen. Wir sagen das und bieten an, Spotify dort zu öffnen.
  $('#pl-open').hidden = !!item || !!p.is_playing;
  if (!item) {
    $('#pl-sub').textContent = 'Auf ' + (p.device.name || 'dem Gerät') + ' ist nichts geladen. Starte etwas in Lorufy oder öffne Spotify.';
  }

  $('#v-player').classList.toggle('playing', !!p.is_playing);
  $('#c-play').innerHTML = ic(p.is_playing ? 'pause' : 'play', 26);
  $('#c-play').setAttribute('aria-label', p.is_playing ? 'Pause' : 'Abspielen');

  const canVol = !!p.device.supports_volume && p.device.volume_percent != null;
  $('#pl-volwrap').hidden = !canVol;
  if (canVol && document.activeElement !== $('#pl-vol')) $('#pl-vol').value = p.device.volume_percent;

  const view = !S.premium;
  $('#pl-ctl').classList.toggle('off', view);
  $('#pl-foot').hidden = view;
  $('#pl-banner').hidden = !view;
  tick();
  changed();
}

// "Kein Gerät aktiv" am Desktop: im Browser abspielen oder dafür neu anmelden.
export function renderWebButton() {
  const b = $('#nd-web');
  const st = canUseWebPlayer() ? W.state : 'off';
  b.hidden = !(st === 'ready' || st === 'noscope');
  b.innerHTML = st === 'ready' ? ic('laptop', 18) + 'Hier im Browser abspielen' : ic('lock', 18) + 'Browser-Player freischalten (neu anmelden)';
  $('#nd-text').textContent = canUseWebPlayer()
    ? 'Spiel hier im Browser ab oder wecke ein anderes Gerät.'
    : 'Öffne Spotify auf deinem iPhone oder wecke ein Gerät aus der Liste.';
}

async function playHere() {
  if (W.state === 'noscope') { login(); return; }
  activateWebPlayer();
  try {
    await api('/me/player', { method: 'PUT', body: { device_ids: [W.id], play: false } });
    await sleep(600);
    await poll();
  } catch { toast('Der Browser-Player reagiert nicht'); }
}

function renderControls(item) {
  const ep = isEpisode(item);
  const prev = $('#c-prev'), next = $('#c-next');
  prev.classList.toggle('txt', ep);
  next.classList.toggle('txt', ep);
  prev.innerHTML = ep ? '−15' : ic('prev', 20);
  next.innerHTML = ep ? '+30' : ic('next', 20);
  prev.setAttribute('aria-label', ep ? '15 Sekunden zurück' : 'Vorheriger Titel');
  next.setAttribute('aria-label', ep ? '30 Sekunden vor' : 'Nächster Titel');
}

export function tick() {
  tickListeners.forEach(fn => fn());
  if (dragging || !isVisible('player')) return;
  const p = S.player;
  const dur = p && p.item ? p.item.duration_ms : 0;
  const pos = curPos();
  $('#pl-pos').textContent = fmt(pos);
  $('#pl-fill').style.width = (dur ? Math.min(100, (pos / dur) * 100) : 0) + '%';
}

// ---------- Bedienelemente anschliessen ----------
export function initPlayer() {
  initPull($('#v-player'), () => poll());
  $('#c-play').addEventListener('click', togglePlay);
  $('#c-prev').addEventListener('click', () => skip(-1));
  $('#c-next').addEventListener('click', () => skip(1));
  $('#c-like').addEventListener('click', toggleLike);
  $('#pl-vol').addEventListener('input', e => setVolume(Number(e.target.value)));

  $('#nd-wake').addEventListener('click', async () => {
    const ok = await wake();
    if (ok) { await poll(); if (!S.player) toast('Das Gerät reagiert nicht. Öffne Spotify einmal.'); }
    else toast('Das Gerät reagiert nicht. Öffne Spotify einmal.');
  });
  $('#nd-devs').addEventListener('click', () => go('devices'));
  $('#nd-web').addEventListener('click', playHere);
  renderWebButton();

  const bar = $('#pl-bar');
  const frac = e => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const dur = () => (S.player && S.player.item ? S.player.item.duration_ms : 0);
  bar.addEventListener('pointerdown', e => {
    if (!S.premium || !dur()) return;
    dragging = true;
    bar.setPointerCapture(e.pointerId);
    $('#pl-fill').style.width = frac(e) * 100 + '%';
    $('#pl-pos').textContent = fmt(frac(e) * dur());
  });
  bar.addEventListener('pointermove', e => {
    if (!dragging) return;
    $('#pl-fill').style.width = frac(e) * 100 + '%';
    $('#pl-pos').textContent = fmt(frac(e) * dur());
  });
  const end = e => {
    if (!dragging) return;
    dragging = false;
    seek(frac(e) * dur());
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', () => { dragging = false; });
}
