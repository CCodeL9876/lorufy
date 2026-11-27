// Titel zur Warteschlange hinzufügen: Suche (max. 10 Treffer) und "Zuletzt gespielt".
import { api } from './api.js';
import { cmd } from './player.js';
import { $, esc, toast, thumb, subOf } from './util.js';
import { ic } from './icons.js';
import { pageHead, skeleton, emptyMsg } from './ui.js';

let seq = 0;
let timer = null;

function row(item) {
  return '<button class="li" type="button" data-uri="' + esc(item.uri) + '"><div class="th">' + thumb(item) + '</div><div class="tx"><b>' + esc(item.name) +
    '</b><span class="s">' + esc(subOf(item)) + '</span></div><span class="plus">' + ic('plus', 16) + '</span></button>';
}

function section(label, items) {
  return items.length ? '<div class="sec"><span>' + esc(label) + '</span></div>' + items.map(row).join('') : '';
}

export function openAdd() {
  const v = $('#v-add');
  v.innerHTML = pageHead('Titel hinzufügen') +
    '<label class="sf">' + ic('search', 18) + '<input id="add-q" type="search" placeholder="Titel oder Folge suchen" autocomplete="off" autocapitalize="off" enterkeyhint="search"></label>' +
    '<div id="add-list">' + skeleton(5) + '</div>' +
    '<p class="note">Die Suche zeigt bis zu 10 Treffer. Antippen hängt den Titel an die Warteschlange an.</p>';

  const input = $('#add-q');
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    timer = setTimeout(() => (q.length >= 2 ? search(q) : showRecent()), 350);
  });
  $('#add-list').addEventListener('click', onAdd);
  showRecent();
}

async function showRecent() {
  const my = ++seq;
  const list = $('#add-list');
  try {
    const r = await api('/me/player/recently-played', { query: { limit: 30 } });
    if (my !== seq) return;
    const seen = new Set();
    const items = ((r && r.items) || []).map(i => i.track).filter(t => t && !seen.has(t.id) && seen.add(t.id));
    list.innerHTML = items.length ? section('Zuletzt gespielt', items) : emptyMsg('Noch nichts gespielt. Nutze die Suche.');
  } catch {
    if (my === seq) list.innerHTML = emptyMsg('Zuletzt gespielt lässt sich gerade nicht laden.');
  }
}

async function search(q) {
  const my = ++seq;
  const list = $('#add-list');
  list.innerHTML = skeleton(4);
  try {
    const r = await api('/search', { query: { q, type: 'track,episode', limit: 10 } });
    if (my !== seq) return;
    const tracks = ((r && r.tracks && r.tracks.items) || []).filter(Boolean);
    const eps = ((r && r.episodes && r.episodes.items) || []).filter(Boolean);
    list.innerHTML = tracks.length || eps.length ? section('Titel', tracks) + section('Folgen', eps) : emptyMsg('Nichts gefunden.');
  } catch {
    if (my === seq) list.innerHTML = emptyMsg('Die Suche klappt gerade nicht.');
  }
}

async function onAdd(e) {
  const btn = e.target.closest('[data-uri]');
  if (!btn || btn.dataset.busy) return;
  btn.dataset.busy = '1';
  const ok = await cmd(() => api('/me/player/queue', { method: 'POST', query: { uri: btn.dataset.uri } }), { quiet: false });
  delete btn.dataset.busy;
  if (ok) {
    const plus = btn.querySelector('.plus');
    plus.classList.add('done');
    plus.innerHTML = ic('check', 16);
    toast('Zur Warteschlange hinzugefügt');
  }
}
