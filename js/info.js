// Song-Infos: nur, was die Spotify-API hergibt (Credits und Follower gibt es dort nicht).
import { S } from './store.js';
import { $, esc, fmt, thumb, subOf, isEpisode, dateDe } from './util.js';
import { pageHead, emptyMsg } from './ui.js';

const row = (k, val) => '<div class="cr"><span>' + esc(k) + '</span><b>' + esc(val) + '</b></div>';

export function openInfo() {
  const v = $('#v-info');
  const item = S.player && S.player.item;
  if (!item) { v.innerHTML = pageHead('Song-Infos') + emptyMsg('Gerade läuft nichts.'); return; }

  let h = pageHead(isEpisode(item) ? 'Folgen-Infos' : 'Song-Infos');
  h += '<div class="hero"><div class="th">' + thumb(item, 200) + '</div><div><h3>' + esc(item.name) + '</h3><p>' + esc(subOf(item)) + '</p></div></div><div class="stack">';
  let link;
  if (isEpisode(item)) {
    h += row('Sendung', (item.show && item.show.name) || '') + row('Erschienen', dateDe(item.release_date)) + row('Dauer', fmt(item.duration_ms));
    link = { href: item.external_urls && item.external_urls.spotify, text: 'Folge in Spotify öffnen' };
  } else {
    const al = item.album || {};
    h += row('Album', al.name || '') + row('Jahr', (al.release_date || '').slice(0, 4)) +
      row('Titelnummer', item.track_number ? item.track_number + (al.total_tracks ? ' von ' + al.total_tracks : '') : '') + row('Dauer', fmt(item.duration_ms));
    link = { href: al.external_urls && al.external_urls.spotify, text: 'Zum Album in Spotify' };
  }
  h += '</div><div class="spacer"></div>';
  if (link.href) h += '<a class="btn" href="' + esc(link.href) + '" target="_blank" rel="noopener">' + esc(link.text) + '</a>';
  v.innerHTML = h;
}
