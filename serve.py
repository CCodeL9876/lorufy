#!/usr/bin/env python3
"""Lokaler Testserver für Lorufy. Schaltet das Zwischenspeichern aus, damit Änderungen sofort sichtbar sind.

Start:  python3 serve.py          (Port 8081)
        python3 serve.py 9000     (anderer Port, dann muss er auch im Spotify Dashboard als Redirect URI stehen)
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8081
    print(f'Lorufy läuft auf http://127.0.0.1:{port}/  (Beenden mit Ctrl+C)')
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
