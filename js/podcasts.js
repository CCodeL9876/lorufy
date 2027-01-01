// Podcasts: Tab "Neu" (Posteingang), Tab "Sendungen", Folgenliste einer Sendung, Folgen-Detail, Abspielen.
import { api } from './api.js';
import { S } from './store.js';
import { cmd, curPos, errDetail, confirmPlaying, onPlayerChange, noDeviceError, NO_DEVICE_HINT } from './player.js';
import { webDeviceId, activateWebPlayer } from './webplayer.js';
import { initPull } from './pull.js';
import { $, esc, mins, dateDe, isEpisode, pickImg, imagesOf, toast } from './util.js';
import { ic } from './icons.js';
import { go, isVisible } from './nav.js';
import { pageHead, skeleton, emptyMsg } from './ui.js';
import {
  D, DAYS, refresh, build, slimEp, isHidden, setHidden, filter, toggleFilter, clearFilter,
  resumeOf, isStarted, isDone, leftMs, ageDays, dayGroup, relDay, hasOrder, setOrder, resetOrder,
  isFav, toggleFav, favCount, favOnly, setFavOnly
} from './inbox.js';

// Alle bekannten Folgen nach id, für Detail, Abspielen und "Als Nächstes".
const eps = new Map();
const remember = list => list.forEach(e => { if (e && e.id) eps.set(e.id, e); });

let showHiddenList = false;
let lastNow = null;

// ---------- Bausteine ----------
const disc = (item, size, cls = '') => {
  const u = pickImg(imagesOf(item), Math.min(640, size * 2));
  return '<span class="dsc ' + cls + '" style="--s:' + size + 'px"><i>' + (u ? '<img alt="" loading="lazy" src="' + esc(u) + '">' : '') + '</i></span>';
};
const pbar = f => '<span class="pbar"><i style="width:' + Math.round(Math.min(1, Math.max(0, f)) * 100) + '%"></i></span>';
const nowPlaying = () => {
  const it = S.player && S.player.item;
  return isEpisode(it) ? { id: it.id, pos: curPos() } : null;
};
const head = (title, count, refreshBtn) =>
  '<p class="tp">Podcasts</p><div class="big"><h1>' + esc(title) + '</h1><small>' + esc(count) + '</small>' +
  (refreshBtn ? '<button class="ib" type="button" data-refresh aria-label="Aktualisieren">' + ic('refresh', 20) + '</button>' : '') + '</div>';

function card(e, { hiddenCard = false } = {}) {
  const now = lastNow === e.id;
  return '<article class="card' + (now ? ' now' : '') + '" data-open="' + esc(e.id) + '">' +
    '<div class="ctop">' + disc(e, 44) + '<span class="s">' + esc(e.show.name) + '</span>' + (now ? '<span class="tag">Läuft</span>' : '') + '</div>' +
    '<h3>' + esc(e.name) + '</h3>' +
    (e.description ? '<p class="d">' + esc(e.description) + '</p>' : '') +
    '<div class="cbt">' +
    (hiddenCard
      ? '<button class="pill" type="button" data-unhide="' + esc(e.id) + '">' + ic('eye', 16) + 'Einblenden</button>'
      : '<button class="rb" type="button" data-play="' + esc(e.id) + '" aria-label="Abspielen">' + ic('play', 18) + '</button>' +
        '<button class="pill" type="button" data-next="' + esc(e.id) + '">Als Nächstes</button>') +
    '<span class="du">' + mins(e.duration_ms) + ' Min.</span></div></article>';
}

function contCard(e) {
  const r = resumeOf(e);
  return '<button class="cc" type="button" data-play="' + esc(e.id) + '" aria-label="Weiterhören: ' + esc(e.name) + '">' + disc(e, 56) +
    '<span class="tx"><b>' + esc(e.name) + '</b><span class="s">' + esc(e.show.name) + ' · noch ' + mins(leftMs(e)) + ' Min.</span>' +
    pbar(r.resume_position_ms / (e.duration_ms || 1)) + '</span></button>';
}

function keepScroll(v, html) {
  const top = v.scrollTop;
  v.innerHTML = html;
  v.scrollTop = top;
}

function loadingOrError(v, title) {
  if (D.error) {
    v.innerHTML = head(title, '', false) + emptyMsg('Die Podcasts lassen sich gerade nicht laden.') +
      '<button class="btn" type="button" data-refresh>Nochmal versuchen</button>';
  } else {
    v.innerHTML = head(title, '', false) + '<div class="stack">' + skeleton(4) + '</div>';
  }
}

// ---------- Tab "Neu" ----------
function renderNew() {
  const v = $('#v-new');
  if (!D.at) { loadingOrError(v, 'Neu'); return; }
  const b = build(nowPlaying());
  remember(D.eps);
  if (!D.shows.length) {
    v.innerHTML = head('Neu', '', true) + emptyMsg('Du folgst noch keinen Podcasts. Folge einer Sendung in Spotify, dann erscheinen hier ihre neuen Folgen.');
    return;
  }

  // Chips: Sendungen mit ungehörten Folgen, dazu ausgewählte (damit man sie wieder abwählen kann).
  const chipShows = b.shows.filter(s => s.unheard > 0 || filter.has(s.id));
  // Favoriten-Chip: zeigt nur Folgen deiner Favoriten. Er schliesst die Auswahl einzelner Sendungen aus.
  const favs = favCount() > 0;
  const favMode = favs && favOnly;
  const active = favMode ? new Set() : new Set([...filter].filter(id => chipShows.some(s => s.id === id)));
  const inF = e => favMode ? isFav(e.show.id) : (!active.size || active.has(e.show.id));
  const nw = b.newEps.filter(inF), co = b.cont.filter(inF), hd = b.hiddenEps.filter(inF);
  const all = !active.size && !favMode;

  let h = head('Neu', nw.length === 1 ? '1 ungehört' : nw.length + ' ungehört', true);
  if (chipShows.length > 1 || !all) {
    h += '<div class="chips" role="group" aria-label="Nach Sendung filtern">' +
      '<button class="chip' + (all ? ' on' : '') + '" type="button" data-chip="" aria-pressed="' + all + '"><span class="dsc" style="--s:52px"><i class="all">Alle</i></span>Alle</button>' +
      (favs ? '<button class="chip' + (favMode ? ' on' : '') + '" type="button" data-favchip aria-pressed="' + favMode + '"><span class="dsc" style="--s:52px"><i class="all fav">' + ic('star', 22) + '</i></span>Favoriten</button>' : '') +
      chipShows.map(s => '<button class="chip' + (active.has(s.id) ? ' on' : '') + '" type="button" data-chip="' + esc(s.id) + '" aria-pressed="' + active.has(s.id) + '">' +
        '<span class="cwrap">' + disc(s, 52) + (s.unheard ? '<span class="n">' + s.unheard + '</span>' : '') + '</span><span class="cn">' + esc(s.name) + '</span></button>').join('') +
      '</div>';
  }
  if (co.length) h += '<p class="sec">Weiterhören</p><div class="cont">' + co.slice(0, 10).map(contCard).join('') + '</div>';

  if (nw.length) {
    let group = null;
    nw.forEach(e => {
      const g = dayGroup(ageDays(e.release_date));
      if (g !== group) { h += (group ? '</div>' : '') + '<p class="day">' + g + '</p><div class="cards">'; group = g; }
      h += card(e);
    });
    h += '</div>';
  } else {
    h += emptyMsg(favMode ? 'Keine ungehörten Folgen deiner Favoriten aus den letzten ' + DAYS + ' Tagen.' : active.size ? 'Keine ungehörten Folgen dieser Sendungen aus den letzten ' + DAYS + ' Tagen.' : 'Alles gehört. Neue Folgen der letzten ' + DAYS + ' Tage erscheinen hier.');
  }

  if (hd.length) {
    h += '<button class="hid" type="button" data-toggle-hidden>' + (showHiddenList ? 'Ausgeblendete verbergen' : 'Ausgeblendete anzeigen (' + hd.length + ')') + '</button>';
    if (showHiddenList) h += '<div class="cards faded">' + hd.map(e => card(e, { hiddenCard: true })).join('') + '</div>';
  }
  if (D.error) h += '<p class="note c">Spotify war gerade nicht erreichbar. Du siehst den letzten Stand.</p>';
  keepScroll(v, h);
}

export function openNew() {
  renderNew();
  refresh().then(() => { if (isVisible('new')) renderNew(); });
}

// ---------- Tab "Sendungen" ----------
function renderShows() {
  const v = $('#v-shows');
  if (!D.at) { loadingOrError(v, 'Sendungen'); return; }
  const b = build(nowPlaying());
  let h = head('Sendungen', String(b.shows.length), !sorting);
  if (b.shows.length > 1) {
    h += sorting
      ? '<div class="sortbar"><span>Zum Verschieben am Griff ziehen</span>' +
        (hasOrder() ? '<button class="pill" type="button" data-sort-reset>Zurücksetzen</button>' : '') +
        '<button class="pill go" type="button" data-sort-done>Fertig</button></div>'
      : '<div class="sortbar"><span>' + (hasOrder() ? 'Eigene Reihenfolge' : 'Nach neuester Folge') + '</span>' +
        '<button class="pill" type="button" data-sort-start>Sortieren</button></div>';
  }
  const meta = s => (s.unheard ? s.unheard + ' ungehört · ' : '') + (s.newest < 9999 ? 'neueste Folge ' + relDay(s.newest) : 'keine Folgen geladen');
  const row = s => sorting
    ? '<div class="srow" data-id="' + esc(s.id) + '">' + disc(s, 56, 'out') +
      '<span class="tx"><b>' + esc(s.name) + '</b><span class="s">' + meta(s) + '</span></span>' +
      '<button class="grip" type="button" aria-label="' + esc(s.name) + ' verschieben (Pfeiltasten)">' + ic('grip', 20) + '</button></div>'
    : '<div class="srow" data-id="' + esc(s.id) + '"><button class="sopen" type="button" data-show-open="' + esc(s.id) + '">' + disc(s, 56, 'out') +
      '<span class="tx"><b>' + esc(s.name) + '</b><span class="s">' + meta(s) + '</span></span>' +
      (s.unheard ? '<span class="badge">' + s.unheard + '</span>' : '') + '</button>' +
      '<button class="star' + (s.fav ? ' on' : '') + '" type="button" data-fav="' + esc(s.id) + '" aria-pressed="' + s.fav + '" aria-label="' + esc(s.name) + (s.fav ? ' aus den Favoriten entfernen' : ' als Favorit markieren') + '">' + ic('star', 20) + '</button></div>';
  const fav = b.shows.filter(s => s.fav), rest = b.shows.filter(s => !s.fav);
  const list = (items, id) => '<div class="stack showlist' + (sorting ? ' sorting' : '') + '" id="' + id + '">' + items.map(row).join('') + '</div>';
  if (!b.shows.length) {
    h += emptyMsg('Du folgst noch keinen Podcasts. Folge einer Sendung in Spotify, dann erscheint sie hier.');
  } else if (fav.length) {
    h += '<p class="sec">Favoriten</p>' + list(fav, 'show-list-fav') + (rest.length ? '<p class="sec">Weitere Sendungen</p>' + list(rest, 'show-list') : '');
  } else {
    h += '<p class="note">Tipp: Mit dem Stern markierst du Favoriten. Sie stehen dann oben und lassen sich in „Neu“ gemeinsam filtern.</p>' + list(rest, 'show-list');
  }
  keepScroll(v, h);
}

// ---------- Eigene Reihenfolge: am Griff ziehen (oder Pfeiltasten am Griff) ----------
let sorting = false;
let drag = null;

const saveDomOrder = () => setOrder([...document.querySelectorAll('#v-shows .showlist .srow')].map(r => r.dataset.id));

function initSort() {
  const v = $('#v-shows');
  // Ziehen am Griff soll weder scrollen noch "Herunterziehen zum Aktualisieren" auslösen.
  ['touchstart', 'touchmove'].forEach(t => v.addEventListener(t, e => { if (e.target.closest('.grip')) e.stopPropagation(); }, { passive: true, capture: true }));

  v.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip');
    if (!g) return;
    e.preventDefault();
    g.setPointerCapture(e.pointerId);
    const row = g.closest('.srow');
    drag = { row, y: e.clientY, gap: parseFloat(getComputedStyle(row.parentElement).rowGap) || 12 };
    row.classList.add('drag');
  });
  v.addEventListener('pointermove', e => {
    if (!drag) return;
    const { row, gap } = drag;
    // Am Rand der Ansicht mitscrollen
    const r = v.getBoundingClientRect();
    if (e.clientY < r.top + 70) { v.scrollTop -= 10; drag.y += 10; }
    else if (e.clientY > r.bottom - 90) { v.scrollTop += 10; drag.y -= 10; }
    let dy = e.clientY - drag.y;
    const next = row.nextElementSibling, prev = row.previousElementSibling;
    if (next && dy > (next.offsetHeight + gap) / 2) {
      row.parentElement.insertBefore(next, row);
      drag.y += next.offsetHeight + gap;
    } else if (prev && dy < -(prev.offsetHeight + gap) / 2) {
      row.parentElement.insertBefore(row, prev);
      drag.y -= prev.offsetHeight + gap;
    }
    dy = e.clientY - drag.y;
    row.style.transform = 'translateY(' + dy + 'px)';
  });
  const end = () => {
    if (!drag) return;
    drag.row.classList.remove('drag');
    drag.row.style.transform = '';
    drag = null;
    saveDomOrder();
  };
  v.addEventListener('pointerup', end);
  v.addEventListener('pointercancel', end);

  v.addEventListener('keydown', e => {
    const g = e.target.closest('.grip');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const row = g.closest('.srow');
    if (e.key === 'ArrowUp' && row.previousElementSibling) row.parentElement.insertBefore(row, row.previousElementSibling);
    else if (e.key === 'ArrowDown' && row.nextElementSibling) row.parentElement.insertBefore(row.nextElementSibling, row);
    g.focus();
    saveDomOrder();
  });
}

export function openShows() {
  sorting = false;
  renderShows();
  refresh().then(() => { if (isVisible('shows')) renderShows(); });
}

// ---------- Folgenliste einer Sendung ----------
let showState = null;

function epRow(e) {
  const r = resumeOf(e), done = isDone(e), started = isStarted(e), hid = isHidden(e.id);
  const meta = [dateDe(e.release_date), mins(e.duration_ms) + ' Min.', done ? 'gehört' : started ? 'noch ' + mins(leftMs(e)) + ' Min.' : '', hid ? 'ausgeblendet' : '']
    .filter(Boolean).join(' · ');
  return '<div class="ep' + (done ? ' done' : '') + (lastNow === e.id ? ' now' : '') + '" data-open="' + esc(e.id) + '"><div class="tx"><b>' + esc(e.name) + '</b>' +
    '<span class="s">' + esc(meta) + '</span>' + (started ? pbar(r.resume_position_ms / (e.duration_ms || 1)) : '') + '</div>' +
    '<button class="rb sm" type="button" data-play="' + esc(e.id) + '" aria-label="Abspielen">' + ic(done ? 'check' : 'play', 15) + '</button></div>';
}

function renderShow() {
  const v = $('#v-show');
  const { show, items, total } = showState;
  keepScroll(v, pageHead('') +
    '<div class="hero">' + disc(show, 96, 'out') + '<div><h3>' + esc(show.name) + '</h3><p>' + Number(show.total_episodes || total || 0) + ' Folgen</p>' +
    '<button class="pill star' + (isFav(show.id) ? ' on' : '') + '" type="button" data-fav="' + esc(show.id) + '" aria-pressed="' + isFav(show.id) + '">' + ic('star', 16) + (isFav(show.id) ? 'Favorit' : 'Als Favorit') + '</button></div></div>' +
    '<p class="sec">Folgen, neueste zuerst</p><div id="ep-list">' + items.map(epRow).join('') + '</div>' +
    (items.length < total ? '<button class="btn ghost" id="ep-more" type="button">Mehr laden</button>' : ''));
  const more = $('#ep-more');
  if (more) more.onclick = loadMore;
}

export async function openShow(id) {
  const v = $('#v-show');
  if (!id && showState) { renderShow(); return; }
  v.innerHTML = pageHead('') + '<div class="stack">' + skeleton(5) + '</div>';
  let show, page;
  try {
    [show, page] = await Promise.all([api('/shows/' + id), api('/shows/' + id + '/episodes', { query: { limit: 20 } })]);
  } catch {
    v.innerHTML = pageHead('') + emptyMsg('Die Sendung lässt sich gerade nicht laden.');
    return;
  }
  const items = (page.items || []).filter(e => e && e.id).map(e => slimEp(e, show));
  remember(items);
  showState = { id, show, items, total: page.total || items.length };
  renderShow();
}

async function loadMore() {
  const btn = $('#ep-more');
  btn.disabled = true;
  try {
    const r = await api('/shows/' + showState.id + '/episodes', { query: { limit: 20, offset: showState.items.length } });
    const items = (r.items || []).filter(e => e && e.id).map(e => slimEp(e, showState.show));
    remember(items);
    showState.items.push(...items);
    if (!items.length) showState.total = showState.items.length;
    renderShow();
  } catch {
    toast('Das hat nicht geklappt');
    btn.disabled = false;
  }
}

// ---------- Folgen-Detail (Blatt von unten, am Desktop als Fenster) ----------
let sheetId = null;

function renderSheet() {
  const e = eps.get(sheetId);
  if (!e) return;
  const r = resumeOf(e), started = isStarted(e), hid = isHidden(e.id);
  const state = isDone(e) ? 'gehört' : started ? 'noch ' + mins(leftMs(e)) + ' Min.' : 'ungehört';
  $('#sh-body').innerHTML =
    disc(e, 170, 'out') +
    '<h2 id="sh-title">' + esc(e.name) + '</h2>' +
    '<p class="s">' + esc([e.show.name, dateDe(e.release_date), mins(e.duration_ms) + ' Min.', state].join(' · ')) + '</p>' +
    (started ? pbar(r.resume_position_ms / (e.duration_ms || 1)) : '') +
    '<div class="acts">' +
    '<div class="act"><button class="rb" type="button" data-next="' + esc(e.id) + '" aria-label="Als Nächstes">' + ic('qadd', 20) + '</button><span>Als Nächstes</span></div>' +
    '<div class="act"><button class="rb main" type="button" data-play="' + esc(e.id) + '" aria-label="Abspielen">' + ic('play', 26) + '</button><span>' + (started ? 'Weiterhören' : 'Abspielen') + '</span></div>' +
    '<div class="act"><button class="rb" type="button" ' + (hid ? 'data-unhide' : 'data-hide') + '="' + esc(e.id) + '" aria-label="' + (hid ? 'Einblenden' : 'Ausblenden') + '">' + ic(hid ? 'eye' : 'eyeoff', 20) + '</button><span>' + (hid ? 'Einblenden' : 'Ausblenden') + '</span></div>' +
    '</div>' +
    '<p class="desc">' + esc(e.description || 'Keine Beschreibung vorhanden.') + '</p>' +
    '<button class="pill" type="button" data-show-open="' + esc(e.show.id) + '">Zur Sendung' + ic('chev', 16) + '</button>';
}

function openSheet(id) {
  if (!eps.has(id)) return;
  sheetId = id;
  renderSheet();
  const sh = $('#sheet');
  sh.hidden = false;
  $('#sh-panel').scrollTop = 0;
  requestAnimationFrame(() => sh.classList.add('open'));
  $('#sh-panel').focus({ preventScroll: true });
}

function closeSheet() {
  const sh = $('#sheet');
  if (sh.hidden) return;
  sh.classList.remove('open');
  $('#sh-panel').style.transform = '';
  setTimeout(() => { if (!sh.classList.contains('open')) sh.hidden = true; }, 220);
  sheetId = null;
}

// Nach unten wischen schliesst das Blatt.
function initSwipe() {
  const panel = $('#sh-panel');
  let y0 = null, dy = 0;
  panel.addEventListener('touchstart', e => { y0 = panel.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 0) panel.style.transform = 'translateY(' + dy + 'px)';
  }, { passive: true });
  panel.addEventListener('touchend', () => {
    if (y0 == null) return;
    y0 = null;
    if (dy > 110) closeSheet(); else panel.style.transform = '';
  });
}

// ---------- Abspielen, Als Nächstes, Ausblenden ----------
function rerender() {
  if (isVisible('new')) renderNew();
  if (isVisible('shows')) renderShows();
  if (isVisible('show') && showState) renderShow();
  if (sheetId) renderSheet();
}

async function playEpisode(id) {
  const e = eps.get(id);
  if (!e) return;
  activateWebPlayer();
  // Läuft nichts, spielt am Desktop der Browser selbst.
  const dev = (S.player && S.player.device && S.player.device.id) || webDeviceId();
  const query = dev ? { device_id: dev } : undefined;
  // Zuerst direkt als Folge. Falls Spotify das ablehnt, über die Sendung als Kontext.
  let ok = await cmd(() => api('/me/player/play', { method: 'PUT', query, body: { uris: [e.uri] } }), { quiet: true });
  // Kein Gerät erreichbar: nicht noch einen zweiten Weg versuchen, sondern sagen, was zu tun ist.
  if (!ok && noDeviceError()) { toast(NO_DEVICE_HINT, 9000); return; }
  const first = errDetail();
  if (!ok && S.premium) {
    ok = await cmd(() => api('/me/player/play', { method: 'PUT', query, body: { context_uri: 'spotify:show:' + e.show.id, offset: { uri: e.uri } } }), { quiet: true });
    if (!ok && S.premium) toast('Die Folge startet nicht' + errDetail() + (first ? ' · davor' + first : ''), 9000);
  }
  if (!ok) return;
  // Sofort als angefangen zeigen, Spotify liefert den echten Stand beim nächsten Laden.
  if (!isStarted(e) && !isDone(e)) e.resume_point = { resume_position_ms: 1, fully_played: false };
  closeSheet();
  if (!(await confirmPlaying())) {
    toast('Das Gerät reagiert nicht. Öffne Spotify dort einmal und tippe die Folge nochmal an.', 9000);
  }
}

async function queueNext(id) {
  const e = eps.get(id);
  if (!e) return;
  const ok = await cmd(() => api('/me/player/queue', { method: 'POST', query: { uri: e.uri } }));
  if (ok) toast('Kommt als Nächstes');
}

function hide(id, on) {
  setHidden(id, on);
  if (on) closeSheet();
  toast(on ? 'Ausgeblendet' : 'Wieder eingeblendet');
  rerender();
}

// ---------- Klicks ----------
function onClick(e) {
  const t = e.target;
  let el;
  if ((el = t.closest('[data-play]'))) { playEpisode(el.dataset.play); return; }
  if ((el = t.closest('[data-next]'))) { queueNext(el.dataset.next); return; }
  if ((el = t.closest('[data-hide]'))) { hide(el.dataset.hide, true); return; }
  if ((el = t.closest('[data-unhide]'))) { hide(el.dataset.unhide, false); return; }
  if ((el = t.closest('[data-chip]'))) {
    if (el.dataset.chip) toggleFilter(el.dataset.chip); else clearFilter();
    setFavOnly(false);
    renderNew();
    return;
  }
  if (t.closest('[data-favchip]')) {
    setFavOnly(!favOnly);
    if (favOnly) clearFilter();
    renderNew();
    return;
  }
  if ((el = t.closest('[data-fav]'))) {
    const on = toggleFav(el.dataset.fav);
    toast(on ? 'Zu den Favoriten' : 'Aus den Favoriten entfernt');
    rerender();
    return;
  }
  if (t.closest('[data-toggle-hidden]')) { showHiddenList = !showHiddenList; renderNew(); return; }
  if (t.closest('[data-sort-start]')) { sorting = true; renderShows(); return; }
  if (t.closest('[data-sort-done]')) { sorting = false; renderShows(); return; }
  if (t.closest('[data-sort-reset]')) { resetOrder(); renderShows(); toast('Wieder nach neuester Folge'); return; }
  if (t.closest('[data-refresh]')) {
    D.error = false;
    if (!D.at) rerender();
    refresh(true).then(() => { rerender(); if (D.error) toast('Spotify ist gerade nicht erreichbar'); });
    return;
  }
  if ((el = t.closest('[data-show-open]'))) { closeSheet(); go('show', el.dataset.showOpen); return; }
  if ((el = t.closest('[data-open]'))) { openSheet(el.dataset.open); return; }
  if (t.closest('[data-close]')) closeSheet();
}

export function initPodcasts() {
  ['#v-new', '#v-shows', '#v-show', '#sheet'].forEach(s => $(s).addEventListener('click', onClick));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  initSwipe();
  initSort();
  // Herunterziehen lädt Folgen und Sendungen neu
  const reload = async () => {
    D.error = false;
    await refresh(true);
    rerender();
    if (D.error) toast('Spotify ist gerade nicht erreichbar');
  };
  ['#v-new', '#v-shows', '#v-show'].forEach(s => initPull($(s), reload));

  // Wechselt die laufende Folge, die Listen neu zeichnen ("Läuft", "Weiterhören").
  onPlayerChange(() => {
    const n = nowPlaying();
    const id = n ? n.id : null;
    if (id !== lastNow) { lastNow = id; rerender(); }
  });

  // Zurück in die App nach einer Weile: im Hintergrund neu laden.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (isVisible('new') || isVisible('shows'))) refresh().then(rerender);
  });
}
