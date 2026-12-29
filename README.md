# Mon'Ami Club – Kunden-App & Team-App

Web-App (PWA) für die Mon'Ami Hookah · Lounge · Bar, Gütersloh. Läuft im Browser, kein App-Store, 0 € Betriebskosten.

| Teil | Datei | Für wen |
|---|---|---|
| Kunden-App | `index.html` | Gäste: Anmeldung, Punkte, Club-Karte (QR), Prämien, Getränkekarte, Profil |
| Team-/Admin-App | `admin.html` | Personal: QR scannen, Punkte vergeben, Prämien einlösen, Anfragen prüfen. Admin: Übersicht, Mitglieder, Prämien, Regeln, Events, Karte, Infos, Team |
| TV-Ziehung | `lotto-live.html` | Fernseher in der Lounge: 3D-Lostrommel, startet automatisch mit der Ziehung (`?probe=1` = Probelauf) |
| Datenbank | `supabase/schema.sql`, `supabase/seed.sql`, `supabase/lotto.sql` | Supabase (Frankfurt), Free Tier |

## Technik
- Reines HTML/CSS/JS, keine Build-Tools. Schriften & Bibliotheken lokal (kein Google-Fonts-Tracking).
- Supabase Postgres: alle Tabellen per RLS gesperrt, Zugriff nur über geprüfte Server-Funktionen (`m_*` Gast, `s_*` Team, `a_*` Admin). Passwörter/PINs als bcrypt-Hash, Sperre nach 5 Fehlversuchen.
- Punkte nur für von Mon'Ami definierte Aktionen (keine Kasse, keine Umsätze). Sperrzeiten pro Regel serverseitig.
- Empfehlung: Werber bekommt Punkte erst beim ersten bestätigten Besuch des Geworbenen.

## Mon'Ami Lotto
- Kostenlos, 1 Tipp pro Mitglied und Ziehung. Zahlen entstehen erst bei der Ziehung per Krypto-Zufall in Postgres (`_lotto_run`).
- Automatische Ziehung läuft, sobald nach dem Termin eine App- oder TV-Seite geöffnet ist.
- 3D-Bühne: `assets/vendor/lotto3d.js`, gebaut mit esbuild aus `src/lotto3d.js` und three.js (MIT).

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
