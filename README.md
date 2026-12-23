# Okinawa Bus 1.1 — Friends Edition

Kostenlose statische Web-App für Okinawa. Kein kostenpflichtiger KI-Dienst, keine Werbung, keine Zahlungsfunktion. Deutsch, Englisch, Japanisch, brasilianisches Portugiesisch, Spanisch und Chinesisch (traditionell und vereinfacht).

## Testen
Alle Dateien gemeinsam entpacken. `index.html` öffnen. Für GPS, Cloud und Home-Bildschirm-Installation die Dateien über HTTPS hosten (z. B. GitHub Pages). Lokal zum Test: `python3 -m http.server 8000` im entpackten Verzeichnis, dann http://localhost:8000. Die Oberfläche speichert Zuhause und Favoriten lokal; die Cloud-Wahl für Favoriten ist optional.

## Zuhause und automatische Suche (Version 1.1)
Das eigene Zuhause besteht aus einer Wohnadresse und/oder bewusst erfassten GPS-Koordinaten. Bestehende Haltestellen-Zuhause bleiben als Fallback erhalten, bis ein neues Zuhause gespeichert wird. Adressdaten und genaue Position bleiben lokal auf dem Gerät; diese Daten werden nicht an Supabase oder GitHub übertragen. Bei einer Adresse in japanischer Schreibweise mit Stadt, Ortsteil und Hausnummer versucht die App, einen Referenzpunkt mit Geolonia zu finden. Dazu werden öffentliche Adressbereichsdateien geladen; die komplette Adresse/Hausnummer wird nicht an Geolonia gesendet. Nicht auflösbare Adressen werden trotzdem als Text gespeichert; GPS oder die externe Kartensuche steht dann zur Verfügung. Bei Öffnen eines Google-Maps-Links werden Start und Ziel bzw. GPS-Koordinaten an den Kartenanbieter übermittelt.

Die App berechnet direkte Fahrplanverbindungen anhand der Haltestellenkoordinaten, Stoppreihenfolgen, Ein-/Ausstiegsregeln und Servicekalender der unten angegebenen GTFS-Datensätze. Die Suche berücksichtigt Haltestellen bis ca. 1.1 km Luftlinie, bevorzugt frühere geschätzte Ankunft und weniger Fußweg. Fußwege werden nicht als gemessene Straßenentfernung ausgegeben; bei der Fahrplanfilterung wird eine konservative Schätzung genutzt (65 m/min, 1.4× Luftlinie plus 2 min). Eine Google-Maps-Verknüpfung öffnet einen tatsächlichen Fußweg zur ausgewählten Straßenseite. Die Fahrplanzeiten sind ausdrücklich keine Live-Prognosen. Die Daten umfassen nur Okinawa Bus und Tōyō Bus; Ryūkyū Bus und Naha Bus sowie Umsteigeverbindungen werden in der eingebauten Suche derzeit nicht berücksichtigt. Für solche Fälle und frei formulierte Ziele/Geschäfte steht die externe Google-Maps-ÖPNV-Suche und die offizielle BusNavi-Suchmaske bereit. Eine genaue Adresse kann manchmal nicht geocodiert werden. GPS wird nur auf Benutzeraktion gespeichert. GPS-Speicherung des Zuhauses und die lokale Favoritenliste funktionieren auch ohne Cloud.

## BusNavi
Vier bekannte Direktlinks bleiben als Streckenvorlagen verfügbar. Bei einer passenden Haltestellenkombination werden diese als vorhandene Links angezeigt (bitte Richtung/Straßenseite prüfen). Die App erfindet keine neuen Link-Parameter oder Live-Zeiten, liest die Live-Daten nicht automatisch aus und verifiziert beim Import nur die URL-Struktur. Bei einer neuen Strecke kann man die BusNavi-Suche öffnen und den überprüften Ergebnislink manuell übernehmen. Die Website zeigt die aktuellen Live-Zeiten. Lasst den Ort/Bussteig vor Abfahrt verifizieren.

## Datenquellen und Aktualisierung
- GTFS-Schedule, heruntergeladen am **23.12.2026**: [OTTOP](https://www.ottop.org/gtfs-opendata), Okinawa Bus (gültig 02.12.2026–31.03.2027) und Tōyō Bus (gültig 04.11.2026–31.03.2027), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Die Datensätze wurden komprimiert, reduziert und um automatisch erzeugte, nicht verifizierte Lesungen (Kennzeichnung *) ergänzt.
- [Geolonia Japanese Addresses v2](https://github.com/geolonia/japanese-addresses-v2), basierend auf dem Address Base Registry der Digital Agency Japan, CC BY 4.0. Öffentliche Adressbereiche, Referenzpunkte (GPS bevorzugt für präzise Positionen).
- [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) für externe Wegsuche; keine kostenpflichtige Maps API.
- Fahrplan-Updates erfolgen derzeit manuell. Nach Ablauf der Gültigkeitsdaten zeigt die App keine abgelaufenen Zeiten. Neue GTFS-Dateien laden und mit `python tools/build_gtfs.py /path/to/zips .` (benötigt pykakasi) neu erzeugen. Statische komprimierte Dateien `gtfs-*.json.gz` veröffentlichen. Keine regelmäßigen unbeaufsichtigten Abrufe eingerichtet.

## Supabase
Das getrennte kostenlose Projekt „Okinawa Bus“ wurde eingerichtet. Das Schema mit Row Level Security ist bereits angewendet (siehe schema.sql). config.js enthält lediglich die öffentliche Projekt-URL und den Publishable Key, keine Admin-Schlüssel. Daten liegen in `bus_profiles`, pro Supabase-Auth-ID eine Zeile; genaue Wohnadresse/GPS werden nicht übertragen; RLS schützt SELECT, INSERT, UPDATE und DELETE. Anonymous Sign-ins müssen im Supabase Dashboard (Authentication → Providers / Sign In → Anonymous Sign-ins) aktiviert sein, bevor die Cloud-Anmeldung funktioniert. Empfehlenswert: bei öffentlichem Zugang einen Schutz gegen Anmelde-Missbrauch (CAPTCHA/Turnstile) vor Freigabe konfigurieren und testen. Eine Gast-ID ist nicht auf einem anderen Browser wiederherstellbar; JSON-Export verwenden. Das Abschalten der Cloud beendet weitere Synchronisation, löscht aber die bereits gespeicherten Cloud-Daten nicht. Vollständige Authentifizierungs-/Cloud-Integration muss nach Aktivierung noch im gehosteten Browser getestet werden.

## GitHub Pages
1. Im GitHub-Konto karlokinawa ein öffentliches Repository `okinawa-bus` erstellen.
2. Den Inhalt dieses Verzeichnisses in das Repository hochladen. `index.html` muss im Root liegen.
3. Unter Settings → Pages als Quelle „Deploy from a branch“, Branch main und /(root) auswählen.
4. Den von GitHub angezeigten HTTPS-Link öffnen. Safari → Teilen → „Zum Home-Bildschirm“.
5. Die App ist unabhängig von ChatGPT benutzbar. Keine Gebühren oder Tarif-Upgrades aktivieren.

GitHub Pages und Supabase Free unterliegen ihren jeweiligen Limits. BusNavi-Integration beschränkt sich auf reguläre öffentliche Website-Links; eine freigegebene automatische Live-Schnittstelle ist nicht verifiziert. Auf GitHub Pages ausschließlich öffentliche Konfiguration veröffentlichen, niemals Secret/Service-Role-Schlüssel oder private Exportdaten.
