// Geräte: anzeigen, Wiedergabe auf ein anderes Gerät legen, Lautstärke des aktiven Geräts.
import { api } from './api.js';
import { S, rememberDevice } from './store.js';
import { cmd, poll } from './player.js';
import { $, esc, toast, sleep } from './util.js';
import { ic } from './icons.js';
import { goBack } from './nav.js';
import { pageHead, skeleton, emptyMsg } from './ui.js';
import { W, canUseWebPlayer } from './webplayer.js';
import { login } from './auth.js';

const ICON = { Smartphone: 'phone', Tablet: 'phone', Computer: 'laptop' };
const KIND = { Smartphone: 'Handy', Tablet: 'Tablet', Computer: 'Computer', Speaker: 'Lautsprecher', TV: 'TV', CastVideo: 'Cast', CastAudio: 'Cast', AVR: 'Receiver', STB: 'Box', AudioDongle: 'Dongle', GameConsole: 'Konsole', Automobile: 'Auto' };

export async function openDevices() {
  const v = $('#v-devices');
  v.innerHTML = pageHead('Wiedergabe auf') + skeleton(3);
  let devices;
  try {
    devices = ((await api('/me/player/devices')) || {}).devices || [];
  } catch {
    v.innerHTML = pageHead('Wiedergabe auf') + emptyMsg('Die Geräte lassen sich gerade nicht laden.');
    return;
  }
  devices = devices.filter(d => d.id);
  let h = pageHead('Wiedergabe auf');
  if (!devices.length) {
    h += emptyMsg('Kein Gerät gefunden. Öffne Spotify auf einem Gerät und komm dann zurück.');
  } else {
    h += devices.map(d =>
      '<button class="dev' + (d.is_active ? ' on' : '') + '" type="button" data-id="' + esc(d.id) + '" data-name="' + esc(d.name) + '">' +
      ic(ICON[d.type] || 'speaker', 26) + '<div class="tx"><b>' + esc(d.name) + '</b><span class="s">' +
      (d.is_active ? 'Aktiv' : 'Verfügbar') + ' · ' + esc(KIND[d.type] || d.type) + '</span></div>' + (d.is_active ? ic('eq', 18) : '') + '</button>'
    ).join('');
  }
  if (canUseWebPlayer() && W.state === 'noscope') {
    h += '<button class="btn ghost" id="dv-relogin" type="button">' + ic('lock', 18) + 'Browser als Gerät freischalten (neu anmelden)</button>';
  }
  h += '<p class="note">' + (canUseWebPlayer()
    ? 'Am Computer kann Lorufy selbst abspielen („Lorufy (Browser)“) oder ein anderes Gerät steuern.'
    : 'Das iPhone steuert nur. Der Ton kommt vom gewählten Gerät.') + '</p><div class="spacer"></div>';
  const active = devices.find(d => d.is_active && d.supports_volume && d.volume_percent != null);
  if (active) h += '<div class="volrow">' + ic('vol', 20) + '<input type="range" id="dv-vol" min="0" max="100" value="' + Number(active.volume_percent) + '" aria-label="Lautstärke"></div>';
  v.innerHTML = h;

  const rl = $('#dv-relogin', v);
  if (rl) rl.onclick = () => login();
  v.querySelectorAll('.dev').forEach(b => b.addEventListener('click', () => transfer(b.dataset.id, b.dataset.name)));
  const vol = $('#dv-vol', v);
  if (vol) {
    let t;
    vol.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => cmd(() => api('/me/player/volume', { method: 'PUT', query: { volume_percent: vol.value, device_id: active.id } }), { quiet: true }), 150);
    });
  }
}

async function transfer(id, name) {
  const ok = await cmd(() => api('/me/player', { method: 'PUT', body: { device_ids: [id], play: !!(S.player && S.player.is_playing) } }));
  if (!ok) return;
  rememberDevice({ id, name });
  toast('Wiedergabe auf ' + name);
  await sleep(900);
  await poll();
  goBack();
}
