// Linien-Symbole (24er Raster). prev, next, play und pause sind gefüllt.
const P = {
  down: '<path d="M6 9l6 6 6-6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  queue: '<path d="M4 7h11M4 12h11M4 17h6"/><circle cx="18" cy="17" r="2"/><path d="M20 17V9"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7" r="1"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  vol: '<path d="M4 10v4h4l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6"/>',
  eq: '<path d="M6 18V10M10 18V5M14 18V12M18 18V8"/>',
  save: '<path d="M6 3h10l3 3v15H6z"/><path d="M9 3v5h6V3M9 21v-7h6v7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  inbox: '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13l3-8h10l3 8v6H4z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  qadd: '<path d="M4 6h12M4 12h12M4 18h7M17 15v6M14 18h6"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 22 12a13 13 0 0 1-2.2 3M6.6 6.6A13 13 0 0 0 2 12s4 7 10 7a9 9 0 0 0 5.4-1.6"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  grip: '<path d="M5 9h14M5 15h14"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const FILL = {
  prev: '<path d="M6 5v14" stroke-width="2"/><path d="M19 5l-10 7 10 7z"/>',
  next: '<path d="M18 5v14" stroke-width="2"/><path d="M5 5l10 7-10 7z"/>',
  play: '<path d="M8.5 5.2v13.6a.8.8 0 0 0 1.2.7l10.3-6.8a.8.8 0 0 0 0-1.4L9.7 4.5a.8.8 0 0 0-1.2.7z"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
};

export function ic(name, size = 22, width = 1.7) {
  const f = FILL[name];
  return '<span class="ico"><svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="' + (f ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (f || P[name] || '') + '</svg></span>';
}

// Ersetzt alle <span data-ic="name" data-s="22"> im Dokument durch das Symbol.
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-ic]').forEach(el => {
    el.outerHTML = ic(el.dataset.ic, Number(el.dataset.s) || 22);
  });
}
