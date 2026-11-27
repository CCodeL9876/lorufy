export const $ = (sel, root = document) => root.querySelector(sel);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmt(ms) {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const two = n => String(n).padStart(2, '0');
  return h ? h + ':' + two(m) + ':' + two(r) : m + ':' + two(r);
}

export const mins = ms => Math.max(1, Math.round((ms || 0) / 60000));

export function dateDe(d) {
  if (!d) return '';
  if (d.length < 10) return d.slice(0, 4);
  const dt = new Date(d + 'T12:00:00');
  const same = dt.getFullYear() === new Date().getFullYear();
  return dt.toLocaleDateString('de-CH', { day: 'numeric', month: 'short', ...(same ? {} : { year: 'numeric' }) });
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Item-Helfer (Titel oder Folge) ----------
export const isEpisode = item => !!item && item.type === 'episode';

export function imagesOf(item) {
  if (!item) return [];
  return item.album?.images || item.images || item.show?.images || [];
}

// Kleinstes Bild, das mindestens minW breit ist, sonst das grösste.
export function pickImg(images, minW = 300) {
  if (!images || !images.length) return '';
  const sorted = [...images].sort((a, b) => (a.width || 0) - (b.width || 0));
  return (sorted.find(i => (i.width || 0) >= minW) || sorted[sorted.length - 1]).url;
}

export function subOf(item) {
  if (!item) return '';
  if (isEpisode(item)) return item.show?.name || '';
  return (item.artists || []).map(a => a.name).join(', ');
}

export function thumb(item, w = 100) {
  const u = pickImg(imagesOf(item), w);
  return u ? '<img alt="" loading="lazy" src="' + esc(u) + '">' : '';
}

// ---------- Farbe aus dem Cover ----------
const cache = new Map();

export function dominant(url) {
  if (!url) return Promise.resolve(null);
  if (cache.has(url)) return cache.get(url);
  const p = new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data;
        let r = 0, gr = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const wt = 0.15 + (mx - mn) / 255; // farbige Pixel zählen mehr als graue
          r += d[i] * wt; gr += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
        }
        resolve([r / w, gr / w, b / w]);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  cache.set(url, p);
  return p;
}

function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Setzt die Farb-Variablen. rgb = null stellt das Standard-Teal wieder her.
export function applyPalette(rgb) {
  const root = document.documentElement.style;
  const set = (o) => Object.entries(o).forEach(([k, v]) => root.setProperty(k, v));
  let bg;
  if (!rgb) {
    set({ '--vbg': '#0f3f3e', '--vfg': '#e8f4f1', '--vmut': '#8fb8b2', '--vline': 'rgba(255,255,255,.1)', '--vcard': 'rgba(255,255,255,.06)',
      '--vacc': '#7fe0c8', '--vonacc': '#0f3f3e', '--hi': 'rgba(255,255,255,.07)', '--lo': 'rgba(0,0,0,.38)' });
    bg = '#0f3f3e';
  } else {
    const { h, s, l } = toHsl(rgb);
    const hh = Math.round(h);
    if (l > 0.55 && s > 0.3) { // helle, kräftige Cover: helle Fläche mit dunkler Schrift
      const ss = Math.round(clamp(s, 0.4, 0.75) * 100);
      bg = 'hsl(' + hh + ',' + ss + '%,56%)';
      set({ '--vbg': bg, '--vfg': 'hsl(' + hh + ',70%,10%)', '--vmut': 'hsl(' + hh + ',55%,22%)', '--vline': 'rgba(0,0,0,.14)', '--vcard': 'rgba(255,255,255,.22)',
        '--vacc': 'hsl(' + hh + ',70%,10%)', '--vonacc': bg, '--hi': 'rgba(255,255,255,.4)', '--lo': 'hsla(' + hh + ',60%,18%,.35)' });
    } else { // sonst dunkle Fläche in der Farbe des Covers
      const ss = Math.round(clamp(s, 0.25, 0.55) * 100);
      bg = 'hsl(' + hh + ',' + ss + '%,20%)';
      set({ '--vbg': bg, '--vfg': 'hsl(' + hh + ',30%,93%)', '--vmut': 'hsl(' + hh + ',22%,72%)', '--vline': 'rgba(255,255,255,.1)', '--vcard': 'rgba(255,255,255,.06)',
        '--vacc': 'hsl(' + hh + ',70%,74%)', '--vonacc': bg, '--hi': 'rgba(255,255,255,.07)', '--lo': 'rgba(0,0,0,.38)' });
    }
  }
  const meta = document.getElementById('theme-color');
  if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--vbg').trim() || '#0f3f3e');
}
