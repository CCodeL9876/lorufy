// Herunterziehen zum Aktualisieren. Die App läuft auf dem iPhone ohne Safari-Leiste, dort gibt es das nicht von selbst.
// Ziehen am oberen Ende einer Ansicht zeigt oben einen Pfeil; weit genug gezogen und losgelassen lädt sie neu.

const THRESHOLD = 64;   // so weit (nach Dämpfung) muss gezogen werden
const MAX = 90;

let ind = null;
function indicator() {
  if (ind) return ind;
  ind = document.createElement('div');
  ind.id = 'pull';
  ind.setAttribute('aria-hidden', 'true');
  ind.textContent = '↓';
  document.body.appendChild(ind);
  return ind;
}

export function initPull(view, onRefresh) {
  if (!view) return;
  let startY = null;
  let dist = 0;
  let busy = false;

  view.addEventListener('touchstart', (e) => {
    if (busy || e.touches.length !== 1 || view.scrollTop > 0) { startY = null; return; }
    // Nicht, wenn gerade ein Blatt offen ist oder in einer waagrecht scrollenden Leiste gezogen wird.
    const sheet = document.getElementById('sheet');
    if (sheet && !sheet.hidden) { startY = null; return; }
    startY = e.touches[0].clientY;
    dist = 0;
  }, { passive: true });

  view.addEventListener('touchmove', (e) => {
    if (startY === null || busy) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0 || view.scrollTop > 0) { dist = 0; hide(); return; }
    dist = Math.min(MAX, dy * 0.5);
    const el = indicator();
    el.classList.add('show');
    el.classList.toggle('ready', dist >= THRESHOLD);
    el.style.transform = `translate(-50%, ${dist - 44}px)`;
  }, { passive: true });

  view.addEventListener('touchend', async () => {
    if (startY === null || busy) return;
    startY = null;
    if (dist < THRESHOLD) { hide(); return; }
    busy = true;
    const el = indicator();
    el.classList.remove('ready');
    el.classList.add('busy');
    el.textContent = '↻';
    el.style.transform = `translate(-50%, ${THRESHOLD - 44}px)`;
    try { await onRefresh(); } catch { /* Fehler meldet onRefresh selbst */ }
    busy = false;
    hide();
  });

  function hide() {
    if (!ind) return;
    ind.classList.remove('show', 'ready', 'busy');
    ind.textContent = '↓';
    ind.style.transform = '';
  }
}
