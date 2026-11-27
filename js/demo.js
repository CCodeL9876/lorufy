// Demo-Modus (?demo=track|episode|nodevice|free): Beispieldaten statt Spotify, nur zum Ansehen und Testen.
// Alle Titel, Künstler und Sendungen sind erfunden.
import { DEMO } from './config.js';
import { ApiError } from './api.js';

const svg = body => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + body + '</svg>');
const COVERS = [
  svg('<rect width="100" height="100" fill="#0c2a2b"/>' + [0, 1, 2, 3, 4, 5, 6].map(k => '<ellipse cx="50" cy="52" rx="' + (10 + k * 6.5) + '" ry="' + (8 + k * 5.6) + '" fill="none" stroke="#9fd8cf" stroke-opacity="' + (0.9 - k * 0.11) + '" stroke-width="1.4"/>').join('') + '<circle cx="50" cy="52" r="6" fill="#d7f3ec"/>'),
  svg('<rect width="100" height="100" fill="#1b1f4d"/><circle cx="62" cy="38" r="17" fill="#f2c14e"/>' + [60, 68, 76, 84, 92].map(y => '<path d="M0 ' + y + ' q12.5 -6 25 0 t25 0 t25 0 t25 0" fill="none" stroke="#8d93e8" stroke-width="1.6"/>').join('')),
  svg('<rect width="100" height="100" fill="#e8b130"/><circle cx="38" cy="46" r="24" fill="#b3261e"/><rect x="48" y="40" width="34" height="42" fill="#1c3a8a"/>'),
  svg('<rect width="100" height="100" fill="#c9ced6"/>' + [20, 40, 60, 80].map(k => '<path d="M' + k + ' 0V100M0 ' + k + 'H100" stroke="#16181d" stroke-width="1.4"/>').join('') + '<rect x="40" y="60" width="20" height="20" fill="#e5561e"/>'),
  svg('<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1c9a0"/><stop offset="1" stop-color="#5f8f89"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="66" r="20" fill="#fff4de"/><rect y="74" width="100" height="26" fill="#3f6b66"/>'),
  svg('<rect width="100" height="100" fill="#26272c"/>' + [-4, -2, 0, 2, 4, 6, 8].map(k => '<path d="M' + k * 14 + ' 100L' + (k * 14 + 40) + ' 0" stroke="#f1f1f1" stroke-width="3"/>').join(''))
];
const img = c => [{ url: COVERS[c], width: 640, height: 640 }];

const TRACKS = [
  ['Salzwind', 'Mara Veil', 228000, 0], ['Nachtfähre', 'Mara Veil', 252000, 1], ['Kupfer', 'Oskar Brandt', 177000, 2],
  ['Gläserne Stadt', 'Halde', 303000, 3], ['Morgenlicht, leise', 'Ines Aalto', 211000, 4], ['Flut', 'Halde', 260000, 5]
];
const track = i => ({
  id: 't' + i, uri: 'spotify:track:t' + i, type: 'track', name: TRACKS[i][0], artists: [{ name: TRACKS[i][1] }], duration_ms: TRACKS[i][2], track_number: i + 1,
  album: { name: 'Tiefland', release_date: '2024-03-15', total_tracks: 10, images: img(TRACKS[i][3]), external_urls: { spotify: 'https://open.spotify.com' } }
});

const SHOWS = [['Nachtschicht Wissen', 4], ['Küchenlatein', 2], ['Stadt Land Funk', 3], ['Halbzeit', 5], ['Leise Geschichten', 1], ['Tiefland FM', 0]];
const show = i => ({ id: 's' + i, uri: 'spotify:show:s' + i, type: 'show', name: SHOWS[i][0], images: img(SHOWS[i][1]), total_episodes: 24 });
const EP_NAMES = ['Wie tief ist das Meer wirklich?', 'Salz, Eis und Strömungen', 'Der lauteste Ort der Erde', 'Warum Wasser sich nichts merkt', 'Fragen aus dem Hörerpostfach',
  'Die Geschichte der Kartoffel', 'Brot backen ohne Hefe', 'Was Tauben über Städte wissen', 'Ein Abend im Nachtzug', 'Das Rätsel der Moore', 'Kleine Geschichte des Pfeffers'];
const EP_DESC = [
  'Wir tauchen ab in die Tiefsee und fragen eine Ozeanografin, was wir dort unten noch nicht verstehen.\n\nIm zweiten Teil: Hörerfragen zu Gezeiten und Wellen.',
  'Warum ist das Meer salzig, und was passiert, wenn das Eis schmilzt? Eine Folge über Strömungen, die das Klima steuern.',
  'Vom Vulkanausbruch bis zur Startbahn: Wir messen, vergleichen und hören genau hin.',
  'Ein Mythos aus der Esoterik, freundlich auseinandergenommen. Mit einem Chemiker im Studio.',
  'Ihr fragt, wir antworten: von schiefen Kuchen bis zu lauten Nachbarn.'
];
// Tage vor heute als JJJJ-MM-TT (Ortszeit), damit die Demo immer frische Folgen hat.
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const RESUME = { '0_0': 810000, '1_5': 1260000, '2_3': 300000 };
const DONE = new Set(['0_1', '1_1', '2_1', '3_0', '3_2']);
const episode = (si, j) => ({
  id: 'e' + si + '_' + j, uri: 'spotify:episode:e' + si + '_' + j, type: 'episode', name: EP_NAMES[(si * 3 + j) % EP_NAMES.length], duration_ms: (28 + ((si * 7 + j * 5) % 26)) * 60000,
  description: EP_DESC[(si + j) % EP_DESC.length],
  release_date: daysAgo(si >= 4 ? 20 + si + j * 9 : si + j * (3 + si)), images: img(SHOWS[si][1]), show: show(si), external_urls: { spotify: 'https://open.spotify.com' },
  resume_point: { fully_played: DONE.has(si + '_' + j), resume_position_ms: RESUME[si + '_' + j] || 0 }
});

// ---------- Zustand ----------
const DEVICES = [
  { id: 'd1', name: 'Wohnzimmer', type: 'Speaker', is_active: true, supports_volume: true, volume_percent: 62 },
  { id: 'd2', name: 'iPhone', type: 'Smartphone', is_active: false, supports_volume: false, volume_percent: null },
  { id: 'd3', name: 'MacBook', type: 'Computer', is_active: false, supports_volume: true, volume_percent: 40 },
  { id: 'd4', name: 'Küche', type: 'Speaker', is_active: false, supports_volume: true, volume_percent: 30 }
];
const st = {
  item: DEMO === 'episode' ? episode(0, 0) : track(0),
  trackIdx: 0,
  playing: true,
  base: DEMO === 'episode' ? 810000 : 64000,
  since: Date.now(),
  device: DEMO === 'nodevice' ? null : 0,
  volume: 62
};

const pos = () => Math.min(st.item.duration_ms, st.base + (st.playing ? Date.now() - st.since : 0));
const setPos = ms => { st.base = ms; st.since = Date.now(); };
const free = () => { if (DEMO === 'free') throw new ApiError(403, 'PREMIUM_REQUIRED', 'Premium required'); };
const needDevice = () => { if (st.device == null) throw new ApiError(404, 'NO_ACTIVE_DEVICE', 'No active device'); };
const delay = v => new Promise(r => setTimeout(() => r(v), 120));

export async function demoApi(path, { method = 'GET', query = {}, body } = {}) {
  let m;
  if (method === 'GET') {
    if (path === '/me/player') {
      if (st.device == null) return delay(null);
      const d = { ...DEVICES[st.device], is_active: true, volume_percent: DEVICES[st.device].supports_volume ? st.volume : null };
      return delay({ device: d, is_playing: st.playing, progress_ms: pos(), item: st.item, currently_playing_type: st.item.type });
    }
    if (path === '/me/player/queue') return delay({ currently_playing: st.item, queue: [1, 2, 3, 4, 5].map(i => track((st.trackIdx + i) % 6)) });
    if (path === '/me/player/devices') return delay({ devices: DEVICES.map((d, i) => ({ ...d, is_active: i === st.device })) });
    if (path === '/me/player/recently-played') return delay({ items: [3, 2, 5, 4, 1].map(i => ({ track: track(i), played_at: '2026-11-08T20:00:00Z' })) });
    if (path === '/search') {
      const q = (query.q || '').toLowerCase();
      const t = [0, 1, 2, 3, 4, 5].map(track).filter(x => (x.name + x.artists[0].name).toLowerCase().includes(q));
      const e = [0, 1, 2].map(j => episode(0, j)).filter(x => x.name.toLowerCase().includes(q));
      return delay({ tracks: { items: t }, episodes: { items: e } });
    }
    if (path === '/me/library/contains') return delay([false]);
    if (path === '/me/shows') return delay({ items: SHOWS.map((_, i) => ({ show: show(i) })) });
    if (path === '/me/episodes') return delay({ items: [episode(0, 0), episode(1, 5)].map(e => ({ episode: e })) });
    if ((m = path.match(/^\/shows\/s(\d+)\/episodes$/))) {
      const si = Number(m[1]), off = Number(query.offset || 0), lim = Number(query.limit || 20);
      const items = [];
      for (let j = off; j < Math.min(24, off + lim); j++) items.push(episode(si, j));
      return delay({ total: 24, items });
    }
    if ((m = path.match(/^\/shows\/s(\d+)$/))) return delay(show(Number(m[1])));
    return delay(null);
  }

  // Befehle
  if (path === '/me/player' && method === 'PUT') {
    const id = body && body.device_ids && body.device_ids[0];
    const i = DEVICES.findIndex(d => d.id === id);
    if (i >= 0) st.device = i;
    return delay(null);
  }
  free();
  needDevice();
  if (path === '/me/player/pause') { setPos(pos()); st.playing = false; }
  else if (path === '/me/player/play') {
    if (body && body.uris && body.uris[0]) {
      const u = body.uris[0];
      const mm = u.match(/episode:e(\d+)_(\d+)/);
      if (mm) st.item = episode(Number(mm[1]), Number(mm[2]));
      setPos(st.item.resume_point ? st.item.resume_point.resume_position_ms : 0);
    } else setPos(pos());
    st.playing = true;
  }
  else if (path === '/me/player/queue') { /* nur angenommen */ }
  else if (path === '/me/player/seek') setPos(Number(query.position_ms));
  else if (path === '/me/player/volume') st.volume = Number(query.volume_percent);
  else if (path === '/me/player/next' || path === '/me/player/previous') {
    st.trackIdx = (st.trackIdx + (path.endsWith('next') ? 1 : 5)) % 6;
    st.item = track(st.trackIdx);
    setPos(0);
    st.playing = true;
  }
  return delay(null);
}
