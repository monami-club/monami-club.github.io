# Mon'Ami Club – Kunden-App & Team-App

Web-App (PWA) für die Mon'Ami Hookah · Lounge · Bar, Gütersloh. Läuft im Browser, kein App-Store, 0 € Betriebskosten.

| Teil | Datei | Für wen |
|---|---|---|
| Kunden-App | `index.html` | Gäste: Anmeldung, Punkte, Club-Karte (QR), Prämien, Getränkekarte, Profil |
| Team-/Admin-App | `admin.html` | Personal: QR scannen, Punkte vergeben, Prämien einlösen, Anfragen prüfen. Admin: Übersicht, Mitglieder, Prämien, Regeln, Events, Karte, Infos, Team |
| Datenbank | `supabase/schema.sql`, `supabase/seed.sql`, `supabase/lotto.sql`, `supabase/gluecksrad.sql`, `supabase/karte.sql` (in dieser Reihenfolge) | Supabase (Frankfurt), Free Tier |

## Technik
- Reines HTML/CSS/JS, nur die 3D-Bühne wird gebündelt. Schriften & Bibliotheken lokal (kein Google-Fonts-Tracking).
- Supabase Postgres: alle Tabellen per RLS gesperrt, Zugriff nur über geprüfte Server-Funktionen (`m_*` Gast, `s_*` Team, `a_*` Admin). Passwörter/PINs als bcrypt-Hash, Sperre nach 5 Fehlversuchen.
- Punkte nur für von Mon'Ami definierte Aktionen (keine Kasse, keine Umsätze). Sperrzeiten pro Regel serverseitig.
- Empfehlung: Werber bekommt Punkte erst beim ersten bestätigten Besuch des Geworbenen.

## Glücksrad
- Kostenlos, ein Dreh pro Mitglied und Woche (einstellbar). Den Gewinn bestimmt Postgres per Krypto-Zufall (`m_wheel_spin`), das Rad zeigt ihn nur an.
- Gewinne und Chancen: Team-App, Verwalten, Glücksrad. Tabak/Shisha (§ 20b TabakerzG) und Geld lehnt der Server ab.
- Das frühere Lotto ist abgeschaltet, seine Tabellen bleiben für offene Gutscheine erhalten.

## Design und 3D
- `assets/app.css` Design-System, `assets/malen.js` Clubkarte und Rad als Zeichnung, `assets/rad.js` Glücksrad.
- 3D-Bühne: `app-src/` + `website-src/modelle.js` -> `assets/vendor/buehne.js` (three.js, GSAP). Bauen: `python3 app-src/bauen.py`, mit `bilder` auch die Standbilder in `assets/img/d/`.
- Emojis in der Verwaltung wählen das 3D-Bild (Zuordnung `BILD` in `assets/core.js`). Ohne WebGL zeigt die App gezeichnete Karte, Rad und Bilder.
- Bei Änderungen `?v=` in den HTML-Dateien, in `core.js` und `V` in `sw.js` erhöhen.

## Erster Start
1. `admin.html` öffnen → Inhaber-Zugang (Name + PIN) anlegen. Danach ist die Ersteinrichtung gesperrt.
2. Unter **Verwalten → Team** Mitarbeiter mit eigener PIN anlegen.
3. In der **Übersicht** den QR-Code für Tische/Theke laden.

## Hinweis Free Tier
Supabase pausiert Free-Projekte nach 7 Tagen ohne Aufrufe – bei täglicher Nutzung kein Thema.

## Website (Neuauflage monami-gt.de)
- Vorschau: `/website/` · Quelle: `website-src/`
- Preise und Karte in `website-src/karte.py` ändern, Öffnungszeiten in `skript.js` und `build.py`, dann `python3 build.py` (braucht `pip install segno`).
- 3D: `website-src/szene.js` (three.js, alle Modelle selbst gebaut). `build.py` bündelt es mit esbuild; dafür einmal `npm i three lenis esbuild` in `/tmp/v` (Pfad `NODE` in `build.py`). Ohne WebGL zeigt die Seite Fotos und dieselbe Karte.
- `build.py` erzeugt die Vorschau und eine ZIP für Strato. Alte Adressen wie `shisha.html` leiten zur passenden Stelle weiter, damit gedruckte QR-Codes weiter funktionieren.
