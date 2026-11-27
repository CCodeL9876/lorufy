// Start der App: Login prüfen, Ansichten anmelden, Player starten.
import { CLIENT_ID, DEMO } from './config.js';
import { handleCallback, login, logout, hasSession } from './auth.js';
import { rememberDevice } from './store.js';
import { $, toast } from './util.js';
import { hydrateIcons } from './icons.js';
import { go, goBack, register } from './nav.js';
import { initPlayer, startPolling, tick, poll, renderWebButton } from './player.js';
import { openQueue } from './queue.js';
import { openAdd } from './add.js';
import { openDevices } from './devices.js';
import { openInfo } from './info.js';
import { openNew, openShows, openShow, initPodcasts } from './podcasts.js';
import { initMini } from './mini.js';
import { initWebPlayer } from './webplayer.js';

function showLogin() {
  go('login');
  const btn = $('#btn-login');
  if (!CLIENT_ID) {
    btn.disabled = true;
    $('#login-note').textContent = 'Die Client-ID fehlt noch in js/config.js. Die Anleitung steht in der README.';
    return;
  }
  btn.onclick = () => login().catch(() => toast('Die Anmeldung hat nicht geklappt'));
}

function start() {
  initPlayer();
  initPodcasts();
  initMini();
  initWebPlayer(what => { renderWebButton(); if (what === 'state') setTimeout(poll, 300); });
  go('player');
  go('new');
  startPolling();
}

async function boot() {
  hydrateIcons();
  register('player', tick);
  register('queue', openQueue);
  register('add', openAdd);
  register('devices', openDevices);
  register('info', openInfo);
  register('new', openNew);
  register('shows', openShows);
  register('show', openShow);

  document.addEventListener('click', e => {
    const to = e.target.closest('[data-go]');
    if (to) { go(to.dataset.go); return; }
    if (e.target.closest('[data-back]')) {
      const v = e.target.closest('.view');
      goBack(v ? v.id.slice(2) : undefined);
    }
  });
  $('#btn-logout-blocked').addEventListener('click', () => { logout(); location.reload(); });

  if (DEMO) {
    if (DEMO === 'nodevice') rememberDevice({ id: 'd1', name: 'Wohnzimmer' });
    start();
    // Nur Demo: ?view=new|shows|show|player|queue|add|devices|info&arg=s0 öffnet direkt diese Ansicht.
    const q = new URLSearchParams(location.search);
    if (q.get('view')) setTimeout(() => go(q.get('view'), q.get('arg') || undefined), 700);
    return;
  }

  if ('serviceWorker' in navigator && !['127.0.0.1', 'localhost'].includes(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* ohne Offline-Hülle weiter */ });
  }

  const result = await handleCallback();
  if (result === 'error') toast('Die Anmeldung hat nicht geklappt');
  if (!hasSession()) { showLogin(); return; }
  start();
}

boot();
