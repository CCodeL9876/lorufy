// Mini-Player über der Tab-Leiste (nur iPhone-Ansicht, in den Podcast-Tabs).
import { S } from './store.js';
import { curPos, togglePlay, skip, onPlayerChange, onTick } from './player.js';
import { $, esc, isEpisode, pickImg, imagesOf, subOf } from './util.js';
import { ic } from './icons.js';
import { go, onNav, isSplit, isVisible } from './nav.js';

let el, lastId = null;

function render() {
  const p = S.player, it = p && p.item;
  const on = !!it && !isSplit() && ['new', 'shows', 'show'].some(isVisible);
  el.hidden = !on;
  document.documentElement.classList.toggle('mini-on', on);
  if (!on) return;
  if (it.id !== lastId) {
    lastId = it.id;
    const u = pickImg(imagesOf(it), 100);
    const ep = isEpisode(it);
    $('#mi-cover').innerHTML = u ? '<img alt="" src="' + esc(u) + '">' : '';
    $('#mi-title').textContent = it.name;
    $('#mi-sub').textContent = subOf(it);
    $('#mi-prev').innerHTML = ep ? '−15' : ic('prev', 16);
    $('#mi-next').innerHTML = ep ? '+30' : ic('next', 16);
    $('#mi-prev').setAttribute('aria-label', ep ? '15 Sekunden zurück' : 'Vorheriger Titel');
    $('#mi-next').setAttribute('aria-label', ep ? '30 Sekunden vor' : 'Nächster Titel');
  }
  $('#mi-play').innerHTML = ic(p.is_playing ? 'pause' : 'play', 18);
  $('#mi-play').setAttribute('aria-label', p.is_playing ? 'Pause' : 'Abspielen');
  el.classList.toggle('off', !S.premium);
  tick();
}

function tick() {
  if (!el || el.hidden) return;
  const it = S.player && S.player.item;
  const dur = it ? it.duration_ms : 0;
  $('#mi-fill').style.width = (dur ? Math.min(100, (curPos() / dur) * 100) : 0) + '%';
}

export function initMini() {
  el = $('#mini');
  $('#mi-play').addEventListener('click', togglePlay);
  $('#mi-prev').addEventListener('click', () => skip(-1));
  $('#mi-next').addEventListener('click', () => skip(1));
  $('#mi-open').addEventListener('click', () => go('player'));
  onPlayerChange(render);
  onNav(render);
  onTick(tick);
}
