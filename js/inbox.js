// Daten für den Posteingang: deine Sendungen und je Sendung die neuesten Folgen.
// Spotify kennt keine Sammelabfrage mehr, also eine Abfrage pro Sendung. Das Ergebnis liegt zusätzlich
// im Gerätespeicher, damit die Liste beim Öffnen sofort da ist und danach im Hintergrund erneuert wird.
import { api } from './api.js';

const CACHE_KEY = 'lorufy.inbox.v1';
const HID_KEY = 'lorufy.hidden';
const FIL_KEY = 'lorufy.filter';
export const DAYS = 30;          // so weit zurück reicht "Neue Folgen"
const PER_SHOW = 20;             // so viele Folgen pro Sendung werden geladen
const MAX_AGE = 5 * 60000;       // danach wird beim Öffnen neu geladen
const DESC_MAX = 2000;
const DAY = 86400000;

function load(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch { return fallback; }
}
function save(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* Speicher voll oder gesperrt: ohne weiter */ }
}

// ---------- Zustand ----------
export const D = { shows: [], eps: [], at: 0, error: false, loading: null };
const cached = load(CACHE_KEY, null);
if (cached && Array.isArray(cached.shows)) Object.assign(D, { shows: cached.shows, eps: cached.eps || [], at: cached.at || 0 });

// Ausgeblendete Folgen: id -> Zeitpunkt. Einträge älter als 120 Tage fallen weg.
const hidden = load(HID_KEY, {});
Object.keys(hidden).forEach(id => { if (Date.now() - hidden[id] > 120 * DAY) delete hidden[id]; });
export const isHidden = id => !!hidden[id];
export function setHidden(id, on) {
  if (on) hidden[id] = Date.now(); else delete hidden[id];
  save(HID_KEY, hidden);
}

// Filter nach Sendung (Mehrfachauswahl), leer = alle.
export const filter = new Set(load(FIL_KEY, []));
export function toggleFilter(id) {
  if (filter.has(id)) filter.delete(id); else filter.add(id);
  save(FIL_KEY, [...filter]);
}
export function clearFilter() {
  filter.clear();
  save(FIL_KEY, []);
}

// Favoriten (Sendungs-ids) und der Chip "Favoriten" im Tab Neu.
const FAV_KEY = 'lorufy.favs';
const FAVONLY_KEY = 'lorufy.favonly';
const favs = new Set(load(FAV_KEY, []));
export const isFav = id => favs.has(id);
export const favCount = () => favs.size;
export function toggleFav(id) {
  if (favs.has(id)) favs.delete(id); else favs.add(id);
  save(FAV_KEY, [...favs]);
  return favs.has(id);
}
export let favOnly = !!load(FAVONLY_KEY, false);
export function setFavOnly(on) {
  favOnly = !!on;
  save(FAVONLY_KEY, favOnly);
}

// Eigene Reihenfolge der Sendungen (Liste von ids), leer = nach neuester Folge.
const ORD_KEY = 'lorufy.showorder';
let order = load(ORD_KEY, []);
export const hasOrder = () => order.length > 0;
export function setOrder(ids) {
  order = ids.slice();
  save(ORD_KEY, order);
}
export function resetOrder() {
  order = [];
  save(ORD_KEY, []);
}

// ---------- Folgen-Helfer ----------
export const resumeOf = e => (e && e.resume_point) || { resume_position_ms: 0, fully_played: false };
export const isDone = e => !!resumeOf(e).fully_played;
export const isStarted = e => resumeOf(e).resume_position_ms > 0 && !isDone(e);
export const leftMs = e => Math.max(0, (e.duration_ms || 0) - resumeOf(e).resume_position_ms);

// Tage seit Erscheinen (0 = heute). release_date kann auch nur "2026" oder "2026-11" sein.
export function ageDays(d) {
  if (!d) return 9999;
  const [y, m = '01', dd = '01'] = d.split('-');
  const rel = new Date(Number(y), Number(m) - 1, Number(dd));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((today - rel) / DAY);
}

export function dayGroup(days) {
  if (days <= 0) return 'Heute';
  if (days === 1) return 'Gestern';
  if (days < 7) return 'Diese Woche';
  return 'Früher';
}

export function relDay(days) {
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  if (days < 60) return 'vor ' + days + ' Tagen';
  return 'vor ' + Math.round(days / 30) + ' Monaten';
}

const byNewest = (a, b) => (b.release_date || '').localeCompare(a.release_date || '');

// ---------- Laden ----------
const slimShow = s => ({ id: s.id, uri: s.uri, type: 'show', name: s.name, images: s.images || [] });

export const slimEp = (e, show) => ({
  id: e.id, uri: e.uri, type: 'episode', name: e.name,
  description: (e.description || '').slice(0, DESC_MAX),
  duration_ms: e.duration_ms, release_date: e.release_date,
  images: (e.images && e.images.length) ? e.images : (show.images || []), resume_point: e.resume_point || null,
  external_urls: e.external_urls,
  show: { id: show.id, name: show.name, images: show.images || [] }
});

async function followedShows() {
  const out = [];
  for (let offset = 0; offset < 300; offset += 50) {
    const r = await api('/me/shows', { query: { limit: 50, offset } });
    const items = ((r && r.items) || []).map(i => i && i.show).filter(Boolean);
    out.push(...items);
    if (items.length < 50 || !(r && r.next)) break;
  }
  return out.map(slimShow);
}

// Führt fn für alle Einträge aus, höchstens n gleichzeitig. Fehler ergeben null.
async function pool(items, n, fn) {
  const res = new Array(items.length).fill(null);
  let i = 0;
  const worker = async () => {
    while (i < items.length) {
      const k = i++;
      try { res[k] = await fn(items[k]); } catch { res[k] = null; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return res;
}

export function refresh(force = false) {
  if (D.loading) return D.loading;
  if (!force && D.at && Date.now() - D.at < MAX_AGE) return Promise.resolve(D);
  D.loading = (async () => {
    try {
      const shows = await followedShows();
      const lists = await pool(shows, 4, s => api('/shows/' + s.id + '/episodes', { query: { limit: PER_SHOW } }));
      const eps = [];
      lists.forEach((r, k) => {
        if (!r) {
          // Sendung liess sich nicht laden: alte Folgen dieser Sendung behalten.
          eps.push(...D.eps.filter(e => e.show.id === shows[k].id));
          return;
        }
        (r.items || []).filter(e => e && e.id).forEach(e => eps.push(slimEp(e, shows[k])));
      });
      Object.assign(D, { shows, eps, at: Date.now(), error: false });
      save(CACHE_KEY, { shows, eps, at: D.at });
    } catch (e) {
      console.error('Lorufy: Podcasts laden fehlgeschlagen', e);
      D.error = true;
    } finally {
      D.loading = null;
    }
    return D;
  })();
  return D.loading;
}

// ---------- Auswerten ----------
// playing: die Folge, die gerade läuft ({ id, pos }), damit sie sofort unter "Weiterhören" steht.
export function build(playing) {
  const list = D.eps.map(e => (playing && e.id === playing.id && !isDone(e))
    ? { ...e, resume_point: { resume_position_ms: Math.max(1, playing.pos || 0), fully_played: false } }
    : e);
  const fresh = e => ageDays(e.release_date) <= DAYS;

  const newEps = list.filter(e => fresh(e) && !isDone(e) && !isStarted(e) && !isHidden(e.id)).sort(byNewest);
  const cont = list.filter(e => isStarted(e) && !isHidden(e.id)).sort(byNewest);
  if (playing) {
    const i = cont.findIndex(e => e.id === playing.id);
    if (i > 0) cont.unshift(...cont.splice(i, 1));
  }
  const hiddenEps = list.filter(e => isHidden(e.id) && !isDone(e) && (fresh(e) || isStarted(e))).sort(byNewest);

  const unheard = new Map(), newest = new Map();
  newEps.forEach(e => unheard.set(e.show.id, (unheard.get(e.show.id) || 0) + 1));
  list.forEach(e => {
    const a = ageDays(e.release_date);
    if (!newest.has(e.show.id) || a < newest.get(e.show.id)) newest.set(e.show.id, a);
  });
  const shows = D.shows
    .map(s => ({ ...s, unheard: unheard.get(s.id) || 0, newest: newest.has(s.id) ? newest.get(s.id) : 9999 }))
    .sort((a, b) => a.newest - b.newest || a.name.localeCompare(b.name, 'de'));
  // Mit eigener Reihenfolge: neu abonnierte Sendungen (noch ohne Platz) oben, danach wie festgelegt.
  if (order.length) {
    const pos = new Map(order.map((id, i) => [id, i]));
    const rank = s => (pos.has(s.id) ? pos.get(s.id) : -1);
    shows.sort((a, b) => rank(a) - rank(b));   // stabil: Neue bleiben nach neuester Folge sortiert
  }
  // Favoriten zuerst (stabil, die Reihenfolge innerhalb bleibt).
  shows.forEach(s => { s.fav = favs.has(s.id); });
  shows.sort((a, b) => b.fav - a.fav);

  return { list, newEps, cont, hiddenEps, shows };
}
