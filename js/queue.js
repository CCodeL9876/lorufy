// Warteschlange: anzeigen und als Playlist sichern. (Spotify erlaubt kein Umsortieren oder Leeren.)
import { api } from './api.js';
import { $, fmt, toast } from './util.js';
import { ic } from './icons.js';
import { go } from './nav.js';
import { pageHead, skeleton, emptyMsg, itemRow } from './ui.js';

export async function openQueue() {
  const v = $('#v-queue');
  v.innerHTML = pageHead('Warteschlange') + skeleton(4);
  let q;
  try {
    q = await api('/me/player/queue');
  } catch {
    v.innerHTML = pageHead('Warteschlange') + emptyMsg('Die Warteschlange lässt sich gerade nicht laden.');
    return;
  }
  const now = q && q.currently_playing;
  const list = ((q && q.queue) || []).filter(Boolean).slice(0, 30);
  let h = pageHead('Warteschlange', list.length ? list.length + ' Titel' : '');
  if (now) h += itemRow(now, { cls: 'now', trailing: ic('eq', 18) });
  h += '<div class="sec"><span>Als Nächstes</span></div>';
  h += list.length
    ? list.map(t => itemRow(t, { trailing: '<span class="d">' + fmt(t.duration_ms) + '</span>' })).join('')
    : emptyMsg('Die Warteschlange ist leer.');
  h += '<div class="spacer"></div>' +
    '<button class="btn" id="q-add" type="button">' + ic('plus', 18) + 'Titel hinzufügen</button>' +
    '<button class="btn ghost" id="q-save" type="button">' + ic('save', 18) + 'Als Playlist sichern</button>';
  v.innerHTML = h;
  $('#q-add').onclick = () => go('add');
  $('#q-save').onclick = () => savePlaylist(q);
}

async function savePlaylist(q) {
  const uris = [q.currently_playing, ...(q.queue || [])]
    .filter(i => i && (i.type === 'track' || i.type === 'episode') && i.uri)
    .map(i => i.uri)
    .slice(0, 100);
  if (!uris.length) { toast('Es gibt nichts zu sichern'); return; }
  const btn = $('#q-save');
  btn.disabled = true;
  try {
    const d = new Date();
    const name = 'Lorufy · ' + d.toLocaleDateString('de-CH', { day: 'numeric', month: 'long' }) + ', ' +
      d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
    const pl = await api('/me/playlists', { method: 'POST', body: { name, public: false, description: 'Gesichert aus der Lorufy-Warteschlange' } });
    await api('/playlists/' + pl.id + '/items', { method: 'POST', body: { uris } });
    toast('Playlist gespeichert');
  } catch {
    toast('Das hat nicht geklappt');
  } finally {
    btn.disabled = false;
  }
}
