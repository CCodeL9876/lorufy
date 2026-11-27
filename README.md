# Lorufy

Ein ruhiger, schneller Spotify-Player als PWA, mit Schwerpunkt Podcasts. Auf dem iPhone ist Lorufy die Fernbedienung,
der Ton kommt aus der Spotify-App oder einem anderen Spotify-Gerät. Am Computer (ab 900 px Breite) spielt Lorufy auf Wunsch
selbst im Browser ab. Reines HTML, CSS und JavaScript, kein Build-Schritt, kein Server.

## Funktionen

- Player mit drehender Scheibe, Farbe folgt dem Cover, Play/Pause, Titelsprung, Position, Lautstärke (wenn das Gerät es kann)
- Warteschlange anzeigen, Titel per Suche oder "Zuletzt gespielt" anhängen, Queue als Playlist sichern
- Geräte anzeigen und wechseln, "Kein Gerät aktiv" mit Wecken des letzten Geräts
- Song-Infos (Album, Jahr, Titelnummer, Dauer)
- **Tab Neu:** Weiterhören (angefangene Folgen) und alle ungehörten Folgen der letzten 30 Tage aus deinen Sendungen,
  nach Tag gruppiert, neueste zuerst. Filter nach Sendung (Mehrfachauswahl), Abspielen, „Als Nächstes“, Ausblenden
  (nur auf diesem Gerät gespeichert), ausgeblendete wieder anzeigen
- **Tab Sendungen:** sortiert nach neuester Folge, mit Zahl ungehörter Folgen, Folgenliste mit Fortschritt
- **Folgen-Detail:** Beschreibung, Dauer, Restzeit, Abspielen / Als Nächstes / Ausblenden
- Mini-Player über den Tabs, −15 s / +30 s bei Folgen
- Am Computer: zweispaltig (links Podcasts, rechts Player), Lorufy als eigenes Gerät „Lorufy (Browser)“
- Ohne Premium: reine Ansicht mit Hinweis

Was Spotify nicht hergibt und deshalb fehlt: Queue umsortieren oder leeren, Credits, Follower-Zahlen, Abspielgeschwindigkeit,
automatisch die nächste Folge aus dem Posteingang.

## Spotify einrichten (einmalig, durch den App-Besitzer mit Premium-Konto)

1. Auf <https://developer.spotify.com/dashboard> anmelden und **Create app** wählen.
2. Name `Lorufy`, beliebige Beschreibung. Unter **Redirect URIs** beide Adressen eintragen:
   - `https://ccodel9876.github.io/lorufy/` (die App im Netz)
   - `http://127.0.0.1:8081/` (zum Testen auf dem Mac)
3. Bei **Which API/SDKs are you planning to use?** **Web API** und **Web Playback SDK** ankreuzen, Bedingungen akzeptieren, speichern.
   Bei einer bestehenden App unter **Settings → Edit** das Web Playback SDK nachträglich ankreuzen.
4. In der App unter **Settings** die **Client ID** kopieren und in `js/config.js` bei `CLIENT_ID` einfügen.
   Die Client-ID ist kein Geheimnis. Ein Client Secret braucht Lorufy nicht und er gehört nirgends hinein.
5. Unter **Settings → User Management** jede Person eintragen, die Lorufy nutzen soll (Name und E-Mail-Adresse des Spotify-Kontos).
   Im Entwicklermodus sind höchstens **5 Personen** möglich, den Besitzer eingerechnet. Alle anderen bekommen einen Fehler.

Hinweise zum Entwicklermodus (Stand der Spotify-Doku, Februar bis Juli 2026):
- Der Besitzer der App braucht aktives Spotify Premium. Läuft es ab, funktioniert Lorufy für alle nicht mehr.
- Wer steuern will, braucht ebenfalls Premium. Ohne Premium zeigt Lorufy nur an.

Der Browser-Player braucht die Berechtigung `streaming`. Wer sich vor dem Podcast-Ausbau angemeldet hat, meldet sich
einmal neu an (Lorufy bietet dafür am Computer unter „Kein Gerät aktiv“ und in der Geräteliste einen Knopf an).

## Lokal testen

```
cd lorufy
python3 serve.py
```

Dann <http://127.0.0.1:8081/> öffnen (nicht `localhost`, Spotify lässt dort keine Weiterleitung zu).

**Demo ohne Spotify:** `http://127.0.0.1:8081/?demo=track`. Weitere Varianten: `?demo=episode`, `?demo=nodevice`, `?demo=free`.
Alle Daten sind erfunden. Im Demo-Modus öffnet `&view=new|shows|show|player|queue|add|devices|info&arg=s0` direkt eine Ansicht.

## Auf GitHub Pages

Repo `lorufy`, Branch `main`, Ordner `/ (root)`. Die App liegt dann unter `https://ccodel9876.github.io/lorufy/`.
Auf dem iPhone in Safari öffnen, **Teilen → Zum Home-Bildschirm**.

Wenn sich Dateien ändern, in `sw.js` die Zahl bei `CACHE` erhöhen, damit die App die neue Version lädt.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/config.js` | Client-ID, Berechtigungen, Abfrage-Takt, Demo-Schalter |
| `js/auth.js` | Login mit PKCE, Token erneuern |
| `js/api.js` | Zugriff auf die Spotify Web API |
| `js/player.js` | Status abfragen, Steuerung, Fehlerfälle (kein Gerät, kein Premium) |
| `js/nav.js` | Ansichten wechseln, am Computer zweispaltig |
| `js/inbox.js` | Podcast-Daten: Sendungen und neueste Folgen laden, Neu/Weiterhören/Zähler berechnen, Ausblenden, Filter |
| `js/podcasts.js` | Tabs Neu und Sendungen, Folgenliste, Folgen-Detail, Abspielen |
| `js/mini.js` | Mini-Player über den Tabs |
| `js/webplayer.js` | Abspielen im Desktop-Browser (Web Playback SDK) |
| `js/queue.js`, `add.js`, `devices.js`, `info.js` | Unterseiten des Players |
| `js/demo.js` | Beispieldaten für den Demo-Modus |
| `sw.js` | Offline-Hülle der App-Dateien, nie von Spotify-Anfragen |

## Später geplant

Hörverlauf und Statistiken (Mitprotokollieren per Supabase), eigene umsortierbare Queue, Bibliothek, Visualisierungen.
Für das Mitprotokollieren müssten die Spotify-Zugangsdaten der Nutzer serverseitig liegen. Das wird vorher gesondert besprochen.
