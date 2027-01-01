// Programmfehler sichtbar machen, statt still leer zu bleiben.
(function () {
  function show(msg) {
    var b = document.getElementById('errbox');
    if (!b) { b = document.createElement('pre'); b.id = 'errbox'; document.body.appendChild(b); }
    b.textContent += (b.textContent ? '\n' : '') + msg;
  }
  addEventListener('error', function (e) { show('Fehler: ' + e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  addEventListener('unhandledrejection', function (e) { var r = e.reason; show('Fehler: ' + (r && (r.stack || r.message) || r)); });
})();
