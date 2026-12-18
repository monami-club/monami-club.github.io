# Mon'Ami Club – Kunden-App & Team-App

Web-App (PWA) für die Mon'Ami Hookah · Lounge · Bar, Gütersloh. Läuft im Browser, kein App-Store, 0 € Betriebskosten.

| Teil | Datei | Für wen |
|---|---|---|
| Kunden-App | `index.html` | Gäste: Anmeldung, Punkte, Club-Karte (QR), Prämien, Getränkekarte, Profil |
| Team-/Admin-App | `admin.html` | Personal: QR scannen, Punkte vergeben, Prämien einlösen, Anfragen prüfen. Admin: Übersicht, Mitglieder, Prämien, Regeln, Events, Karte, Infos, Team |
| Datenbank | `supabase/schema.sql`, `supabase/seed.sql` | Supabase (Frankfurt), Free Tier |

## Technik
- Reines HTML/CSS/JS, keine Build-Tools. Schriften & Bibliotheken lokal (kein Google-Fonts-Tracking).
- Supabase Postgres: alle Tabellen per RLS gesperrt, Zugriff nur über geprüfte Server-Funktionen (`m_*` Gast, `s_*` Team, `a_*` Admin). Passwörter/PINs als bcrypt-Hash, Sperre nach 5 Fehlversuchen.
- Punkte nur für von Mon'Ami definierte Aktionen (keine Kasse, keine Umsätze). Sperrzeiten pro Regel serverseitig.
- Empfehlung: Werber bekommt Punkte erst beim ersten bestätigten Besuch des Geworbenen.

## Erster Start
1. `admin.html` öffnen → Inhaber-Zugang (Name + PIN) anlegen. Danach ist die Ersteinrichtung gesperrt.
2. Unter **Verwalten → Team** Mitarbeiter mit eigener PIN anlegen.
3. In der **Übersicht** den QR-Code für Tische/Theke laden.

## Hinweis Free Tier
Supabase pausiert Free-Projekte nach 7 Tagen ohne Aufrufe – bei täglicher Nutzung kein Thema.
