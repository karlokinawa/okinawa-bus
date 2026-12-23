# Okinawa Bus 1.0 — Friends Edition

Kostenlose statische Web-App für Okinawa. Kein kostenpflichtiger KI-Dienst, keine Werbung, keine Zahlungsfunktion. Deutsch, Englisch, Japanisch, brasilianisches Portugiesisch, Spanisch und Chinesisch (traditionell und vereinfacht).

## Testen
Alle Dateien gemeinsam entpacken. `index.html` öffnen. Für GPS, Cloud und Home-Bildschirm-Installation die Dateien über HTTPS hosten (z. B. GitHub Pages). Lokal zum Test: `python3 -m http.server 8000` im entpackten Verzeichnis, dann http://localhost:8000. Die Oberfläche speichert Favoriten lokal; die Cloud-Wahl ist optional.

## BusNavi
Vier bereits bekannte Direktlinks sind als öffentliche Streckenvorlagen enthalten. Die eigenen Favoriten starten leer. Links sind übernommen und keine garantiert aktuellen Live-Prognosen. Das offizielle BusNavi zeigt die tatsächlichen Zeiten. Bei unbekannten Strecken wird die offizielle Suchmaske geöffnet. Nach der Suche kann der vollständige Ergebnislink manuell übernommen und mit drei Schreibweisen sowie Fahrtrichtung gespeichert werden. Die App verifiziert die URL-Struktur, nicht die Fahrtrichtung oder die tatsächlichen Live-Daten. Die Browser-Geolokalisierung zeigt eine freiwillige Suche nach Haltestellen auf Google Maps; die richtige Abfahrtshaltestelle wird anschließend vom Benutzer eingegeben. Keine GPS-Koordinaten werden in der App gespeichert. Keine Live-Daten werden erfunden.

## Supabase
Das getrennte kostenlose Projekt „Okinawa Bus“ wurde eingerichtet. Das Schema mit Row Level Security ist bereits angewendet (siehe schema.sql). config.js enthält lediglich die öffentliche Projekt-URL und den Publishable Key, keine Admin-Schlüssel. Daten liegen in `bus_profiles`, pro Supabase-Auth-ID eine Zeile; RLS schützt SELECT, INSERT, UPDATE und DELETE. Anonymous Sign-ins müssen im Supabase Dashboard (Authentication → Providers / Sign In → Anonymous Sign-ins) aktiviert sein, bevor die Cloud-Anmeldung funktioniert. Empfehlenswert: bei öffentlichem Zugang einen Schutz gegen Anmelde-Missbrauch (CAPTCHA/Turnstile) vor Freigabe konfigurieren und testen. Eine Gast-ID ist nicht auf einem anderen Browser wiederherstellbar; JSON-Export verwenden. Das Abschalten der Cloud beendet weitere Synchronisation, löscht aber die bereits gespeicherten Cloud-Daten nicht. Vollständige Authentifizierungs-/Cloud-Integration muss nach Aktivierung noch im gehosteten Browser getestet werden.

## GitHub Pages
1. Im GitHub-Konto karlokinawa ein öffentliches Repository `okinawa-bus` erstellen.
2. Den Inhalt dieses Verzeichnisses in das Repository hochladen. `index.html` muss im Root liegen.
3. Unter Settings → Pages als Quelle „Deploy from a branch“, Branch main und /(root) auswählen.
4. Den von GitHub angezeigten HTTPS-Link öffnen. Safari → Teilen → „Zum Home-Bildschirm“.
5. Die App ist unabhängig von ChatGPT benutzbar. Keine Gebühren oder Tarif-Upgrades aktivieren.

GitHub Pages und Supabase Free unterliegen ihren jeweiligen Limits. BusNavi-Integration beschränkt sich auf reguläre öffentliche Website-Links; eine freigegebene automatische Live-Schnittstelle ist nicht verifiziert. Auf GitHub Pages ausschließlich öffentliche Konfiguration veröffentlichen, niemals Secret/Service-Role-Schlüssel oder private Exportdaten.
