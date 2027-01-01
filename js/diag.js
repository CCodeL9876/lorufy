// Diagnose-Seite (diag.html)
import { getToken } from './auth.js';

const out = document.getElementById('out');
const lines = [];
const log = s => { lines.push(s); out.textContent = lines.join('\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function call(method, path, { query, body } = {}) {
  const t = await getToken();
  if (!t) return { status: 'kein Token (bitte in Lorufy anmelden)' };
  const url = 'https://api.spotify.com/v1' + path + (query ? '?' + new URLSearchParams(query) : '');
  let r;
  try {
    r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + t, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch (e) { return { status: 'Netzfehler: ' + e.message }; }
  let text = '';
  try { text = await r.text(); } catch { /* leer */ }
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* kein JSON */ }
  return { status: r.status, json, text: text.slice(0, 300) };
}

const short = id => (id ? String(id).slice(0, 6) + '…' : '-');

function describePlayer(p) {
  if (p.status === 204) return 'kein aktives Gerät (204)';
  if (p.status !== 200 || !p.json) return 'Fehler ' + p.status + ' ' + p.text;
  const j = p.json, d = j.device || {};
  return 'Gerät=' + (d.name || '-') + ' (' + (d.type || '-') + ', aktiv=' + d.is_active + ', gesperrt=' + d.is_restricted + ')' +
    ' · spielt=' + j.is_playing + ' · Typ=' + j.currently_playing_type + ' · Titel=' + (j.item ? j.item.name : 'KEINER');
}

async function pollState(label, times = 4) {
  for (let i = 0; i < times; i++) {
    await sleep(1000);
    const p = await call('GET', '/me/player', { query: { additional_types: 'episode' } });
    log('   ' + label + ' nach ' + (i + 1) + ' s: ' + describePlayer(p));
    if (p.json && p.json.is_playing && p.json.item) return true;
  }
  return false;
}

async function loadDevices() {
  const d = await call('GET', '/me/player/devices');
  const list = (d.json && d.json.devices) || [];
  const sel = document.getElementById('dev');
  const cur = sel.value;
  sel.textContent = '';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = 'aktives Gerät';
  sel.appendChild(first);
  list.forEach(x => {
    const o = document.createElement('option');
    o.value = x.id;
    o.textContent = x.name + ' (' + x.type + ')';
    sel.appendChild(o);
  });
  sel.value = cur;
  return list;
}

async function activeDeviceId() {
  const chosen = document.getElementById('dev').value;
  if (chosen) return chosen;
  const list = await loadDevices();
  const a = list.find(x => x.is_active) || list[0];
  return a ? a.id : null;
}

async function showPlayerAndDevices() {
  log('— ' + new Date().toLocaleTimeString('de-CH') + ' · Schritt 1: Status und Geräte');
  const p = await call('GET', '/me/player', { query: { additional_types: 'episode' } });
  log('GET /me/player → ' + p.status + ' · ' + describePlayer(p));
  const d = await call('GET', '/me/player/devices');
  log('GET /me/player/devices → ' + d.status);
  ((d.json && d.json.devices) || []).forEach(x =>
    log('   Gerät: ' + x.name + ' · ' + x.type + ' · aktiv=' + x.is_active + ' · gesperrt=' + x.is_restricted + ' · Lautstärke=' + x.volume_percent + ' · id ' + short(x.id)));
  const q = await call('GET', '/me/player/queue');
  log('GET /me/player/queue → ' + q.status);
}

async function tryTrack() {
  log('— ' + new Date().toLocaleTimeString('de-CH') + ' · Schritt 2: Titel starten (mehrere Varianten, stoppt beim ersten Erfolg)');
  const dev = await activeDeviceId();
  log('Zielgerät id ' + short(dev));
  const r = await call('GET', '/me/player/recently-played', { query: { limit: 1 } });
  const t = r.json && r.json.items && r.json.items[0] && r.json.items[0].track;
  log('zuletzt gespielt → ' + r.status + ' · ' + (t ? t.name : 'nichts gefunden'));
  if (!t) return;
  const variants = [
    ['1 · uris, ohne device_id', () => call('PUT', '/me/player/play', { body: { uris: [t.uri] } })],
    ['2 · uris, mit device_id', () => call('PUT', '/me/player/play', { query: dev ? { device_id: dev } : undefined, body: { uris: [t.uri] } })],
    ['3 · Album als Kontext, Titel als Start', () => call('PUT', '/me/player/play', { query: dev ? { device_id: dev } : undefined, body: { context_uri: t.album.uri, offset: { uri: t.uri } } })],
    ['4 · erst aufs Gerät legen (play:true), dann uris', async () => {
      const x = await call('PUT', '/me/player', { body: { device_ids: [dev], play: true } });
      log('   Übergabe aufs Gerät → ' + x.status + (x.text ? ' · ' + x.text : ''));
      await sleep(1500);
      return call('PUT', '/me/player/play', { body: { uris: [t.uri] } });
    }]
  ];
  for (const [name, fn] of variants) {
    if (name.startsWith('4') && !dev) continue;
    const s = await fn();
    log('Variante ' + name + ' → ' + s.status + (s.text ? ' · ' + s.text : ''));
    if (await pollState('Status', 4)) { log('=> Variante ' + name + ' FUNKTIONIERT.'); return; }
  }
  log('=> Keine Variante startet den Titel auf diesem Gerät.');
}

async function tryEpisode() {
  log('— ' + new Date().toLocaleTimeString('de-CH') + ' · Schritt 3: Folge starten');
  const dev = await activeDeviceId();
  log('Zielgerät id ' + short(dev));
  let ep = null, showId = null;
  const e = await call('GET', '/me/episodes', { query: { limit: 1 } });
  log('GET /me/episodes → ' + e.status);
  if (e.json && e.json.items && e.json.items[0]) { ep = e.json.items[0].episode; showId = ep.show && ep.show.id; }
  if (!ep) {
    const sh = await call('GET', '/me/shows', { query: { limit: 1 } });
    log('GET /me/shows → ' + sh.status);
    const show = sh.json && sh.json.items && sh.json.items[0] && sh.json.items[0].show;
    if (show) {
      showId = show.id;
      const eps = await call('GET', '/shows/' + show.id + '/episodes', { query: { limit: 1 } });
      log('GET /shows/…/episodes → ' + eps.status + (eps.status !== 200 ? ' · ' + eps.text : ''));
      ep = eps.json && eps.json.items && eps.json.items[0];
    }
  }
  if (!ep) { log('Keine Folge gefunden. Folge einem Podcast in Spotify und versuch es nochmal.'); return; }
  log('Folge: ' + ep.name + ' · ' + ep.uri);

  const q = dev ? { device_id: dev } : undefined;
  const a = await call('PUT', '/me/player/play', { query: q, body: { uris: [ep.uri] } });
  log('Versuch A: PUT play {uris:[Folge]} → ' + a.status + (a.text ? ' · ' + a.text : ''));
  let ok = await pollState('A');
  if (!ok && showId) {
    const b = await call('PUT', '/me/player/play', { query: q, body: { context_uri: 'spotify:show:' + showId, offset: { uri: ep.uri } } });
    log('Versuch B: PUT play {context_uri: Sendung, offset: Folge} → ' + b.status + (b.text ? ' · ' + b.text : ''));
    ok = await pollState('B');
  }
  log(ok ? '=> Folge spielt.' : '=> Folge startet NICHT.');
}

async function tryControls() {
  log('— ' + new Date().toLocaleTimeString('de-CH') + ' · Schritt 4: Steuerung testen');
  const dev = await activeDeviceId();
  const q = dev ? { device_id: dev } : undefined;
  let p = await call('GET', '/me/player', { query: { additional_types: 'episode' } });
  log('Start: ' + describePlayer(p));
  if (!(p.json && p.json.is_playing && p.json.item)) { log('=> Es läuft nichts. Spiel in Spotify erst etwas ab (nicht über Lorufy) und starte Schritt 4 nochmal.'); return; }
  const uri = p.json.item.uri;

  const a = await call('PUT', '/me/player/pause', { query: q });
  log('Pause → ' + a.status + (a.text ? ' · ' + a.text : ''));
  await sleep(1800);
  p = await call('GET', '/me/player'); log('   danach: ' + describePlayer(p));

  const b = await call('PUT', '/me/player/play', { query: q });
  log('Weiter (ohne Body) → ' + b.status + (b.text ? ' · ' + b.text : ''));
  await sleep(1800);
  p = await call('GET', '/me/player'); log('   danach: ' + describePlayer(p));

  const c = await call('POST', '/me/player/next', { query: q });
  log('Nächster Titel → ' + c.status + (c.text ? ' · ' + c.text : ''));
  await sleep(2500);
  p = await call('GET', '/me/player'); log('   danach: ' + describePlayer(p));

  const d = await call('PUT', '/me/player/play', { query: q, body: { uris: [uri] } });
  log('Ersten Titel (' + short(uri.split(':').pop()) + ') per uris starten → ' + d.status + (d.text ? ' · ' + d.text : ''));
  const ok = await pollState('uris', 4);
  log(ok ? '=> Start per uris FUNKTIONIERT für diesen Titel.' : '=> Start per uris klappt auch für einen sicher abspielbaren Titel NICHT.');
}

async function readPodcasts() {
  log('— ' + new Date().toLocaleTimeString('de-CH') + ' · Schritt 5: Podcasts lesen');
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem('lorufy.inbox.v1')); } catch { /* egal */ }
  log('Gespeicherter Stand in Lorufy: ' + (cache ? (cache.shows || []).length + ' Sendungen, ' + (cache.eps || []).length + ' Folgen, vom ' + new Date(cache.at).toLocaleString('de-CH') : 'keiner'));
  const sh = await call('GET', '/me/shows', { query: { limit: 50 } });
  log('GET /me/shows → ' + sh.status + (sh.status !== 200 ? ' · ' + sh.text : ''));
  const shows = ((sh.json && sh.json.items) || []).map(i => i && i.show).filter(Boolean);
  log('   ' + shows.length + ' Sendungen' + (sh.json && sh.json.total != null ? ' (total ' + sh.json.total + ')' : '') + (shows.length ? ': ' + shows.slice(0, 8).map(x => x.name).join(', ') : ''));
  for (const x of shows.slice(0, 3)) {
    const r = await call('GET', '/shows/' + x.id + '/episodes', { query: { limit: 20 } });
    const items = ((r.json && r.json.items) || []);
    const ok = items.filter(Boolean);
    const e = ok[0];
    log('GET /shows/' + short(x.id) + '/episodes (' + x.name + ') → ' + r.status + (r.status !== 200 ? ' · ' + r.text : '') +
      ' · ' + ok.length + ' Folgen' + (items.length !== ok.length ? ', ' + (items.length - ok.length) + ' leer' : '') +
      (e ? ' · neueste ' + e.release_date + ' · resume_point ' + (e.resume_point ? 'da' : 'FEHLT') + ' · Bilder ' + ((e.images || []).length) : ''));
  }
  log('=> Schritt 5 fertig.');
}

let busy = false;
const run = fn => async () => {
  if (busy) { log('(Ein Test läuft noch. Bitte warten, bis eine Zeile mit "=>" erscheint.)'); return; }
  busy = true;
  try { await fn(); } catch (e) { log('FEHLER ' + e.message); } finally { busy = false; }
};
document.getElementById('refresh').onclick = run(loadDevices);
document.getElementById('b1').onclick = run(async () => { await showPlayerAndDevices(); await loadDevices(); });
run(loadDevices)();
document.getElementById('b2').onclick = run(tryTrack);
document.getElementById('b3').onclick = run(tryEpisode);
document.getElementById('b4').onclick = run(tryControls);
document.getElementById('b5').onclick = run(readPodcasts);
document.getElementById('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(lines.join('\n')); document.getElementById('copy').textContent = 'Kopiert'; }
  catch { window.getSelection().selectAllChildren(out); }
};
