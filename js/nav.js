// Navigation. Auf dem iPhone ist immer genau eine Ansicht sichtbar.
// Auf breiten Bildschirmen (ab 900 px) gibt es zwei Bereiche: links Podcasts, rechts Player samt Unterseiten.
import { $ } from './util.js';

const FULL = ['login', 'blocked'];
const LEFT = ['new', 'shows', 'show'];
const RIGHT = ['player', 'queue', 'add', 'devices', 'info'];
const ALL = [...FULL, ...LEFT, ...RIGHT];
const WITH_TABS = new Set(['new', 'shows', 'show', 'player']);
const TAB_OF = { new: 'new', shows: 'shows', show: 'shows', player: 'player' };
const BACK = { queue: 'player', devices: 'player', info: 'player', add: 'queue', show: 'shows' };

const openers = {};
const listeners = [];
const cur = { left: 'new', right: 'player', last: null };
const mq = matchMedia('(min-width: 900px)');
let inApp = false;

export const register = (name, fn) => { openers[name] = fn; };
export const onNav = fn => { listeners.push(fn); };
export const isSplit = () => inApp && mq.matches;
export const isVisible = name => { const v = $('#v-' + name); return !!v && !v.hidden; };
export const currentView = () => cur.last;

// from: die Ansicht, in der "Zurück" angetippt wurde.
export function goBack(from) {
  const f = from || cur.last;
  go(BACK[f] || (LEFT.includes(f) ? 'new' : 'player'));
}

function layout() {
  const split = isSplit();
  document.documentElement.classList.toggle('split', split);
  const show = !inApp ? new Set([cur.last]) : split ? new Set([cur.left, cur.right]) : new Set([cur.last]);
  ALL.forEach(v => { $('#v-' + v).hidden = !show.has(v); });
  $('#tabbar').hidden = !inApp || !(split || WITH_TABS.has(cur.last));
  const tab = TAB_OF[split ? cur.left : cur.last];
  document.querySelectorAll('#tabbar [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  listeners.forEach(fn => fn());
}

export function go(name, arg) {
  cur.last = name;
  if (FULL.includes(name)) {
    inApp = false;
  } else {
    inApp = true;
    if (LEFT.includes(name)) cur.left = name; else cur.right = name;
  }
  layout();
  $('#v-' + name).scrollTop = 0;
  if (openers[name]) openers[name](arg);
}

// Fenster wird breiter oder schmaler: Aufteilung neu setzen, die andere Seite bei Bedarf füllen.
mq.addEventListener('change', () => {
  if (!inApp) return;
  layout();
  if (mq.matches) {
    const other = LEFT.includes(cur.last) ? cur.right : cur.left;
    if (openers[other]) openers[other]();
  }
});
