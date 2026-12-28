## 1.18.0

- Neue optionale Variable `GROUP_BY`: `series`, `author` oder `folder` fasst Hörspiele ab zwei Titeln nach Serie, Autor oder Ordner zu einem Coverstapel zusammen. Mit mehreren Serien oder Autoren liegt ein Hörspiel in jedem dieser Stapel. Antippen öffnet den Stapel in der richtigen Reihenfolge, und läuft ein Hörspiel daraus, zeigt der Stapel dessen Fortschritt. Standard ist `off`, also alle Cover einzeln wie bisher.
- Neue optionale Variable `ALPHABET`: alphabetische Unterteilung mit Buchstabenleiste zum Springen, als Karteireiter (`tabs`) oder als Abschnitte mit Linie (`sections`). Standard ist `off`.
- Neue optionale Variable `STACK_NAMES`: zeigt die Namen unter den Stapeln und im geöffneten Stapel. Standard ist `false`.
- Ganze Stapel lassen sich wie einzelne Hörspiele durch langes Drücken als Favorit speichern.
- Einheitliche Gestaltung: Knöpfe, Gute-Nacht-Fenster und Texte haben überall dieselben Farben und Umrandungen, am Tag hell und im Nachtmodus gedimmt. Der Mondknopf hat jetzt die Größe der Buchstabenknöpfe.
- Die Überschrift „Alle Hörspiele“ erscheint nur noch, wenn darüber Lieblinge stehen.
- Weiche Ränder zeigen beim Scrollen, wo es weitergeht: in der Übersicht, bei den Lieblingen, in der Buchstabenleiste und im CoverFlow. Überschriften, Leisten und Mondknopf schließen bündig mit den Covern ab.
- Behoben: Nach langem Drücken konnte das Loslassen auf Touchgeräten als Antippen zählen und das Hörspiel starten.

## 1.17.1

- Favoritenleiste: Ein neuer Liebling an erster Stelle ist sofort ganz zu sehen und rutscht nicht mehr links aus dem Bild.
- Persönliche Überschrift: Bei Namen auf s, ß oder z heißt es jetzt „Hörspielbox von Johannes!“, auf Englisch bei Namen auf s „Story Box for Johannes!“.

## 1.17.0

- Oberfläche und Docker-Logs wahlweise auf Deutsch oder Englisch über die neue optionale Variable `UI_LANGUAGE` (`de` oder `en`, Standard `de`).
- Sicherheitsupdate der Coververarbeitung: `sharp` von 0.34.5 auf 0.35.5 (behebt gemeldete Lücken in libvips, libheif und librsvg).
- README: Installation mit dem fertigen Docker Image beschrieben, Hinweise zu Zugriffsschutz, mehreren Geräten, Bildschirmabschaltung und ARM ergänzt.

## 1.16.0

- Optionaler Lautstärkeausgleich mit `LOUDNESS=true`: Der Server misst jedes Hörspiel einmal im Hintergrund, speichert den Wert unter `/data/loudness.json` und senkt zu laute Hörspiele beim Abspielen auf `LOUDNESS_TARGET` ab. Die Audiodateien bleiben unverändert, der Einschlaftimer blendet weiterhin sanft aus.
- Das Docker Image enthält dafür zusätzlich `ffmpeg`.

## 1.15.0

- Neue Hörspiele, geänderte Cover und Favoriten anderer Geräte erscheinen automatisch, standardmäßig alle 5 Minuten statt stündlich. Abstand über die neue optionale Variable `REFRESH_MINUTES` einstellbar, `0` schaltet die Aktualisierung ab.
- Während der Wiedergabe, der Bedienung, im Nachtmodus und bei abgedunkeltem Bildschirm wird nicht aktualisiert, sondern danach nachgeholt.
- Die Favoritenleiste behält beim Aktualisieren ihre Scrollposition.

## 1.14.0

- Covercache: Das UTC-Tagesfenster greift nur noch, wenn ABS weder `updatedAt` noch `media.coverPath` liefert. Cover werden nicht mehr täglich neu geladen und mehrfach gespeichert.
- Cachebereinigung entfernt nur noch veraltete Coverversionen; aktuelle Cover bleiben auch nach sieben Tagen erhalten.
- Neue Cover werden nur für die aktuelle Version erzeugt; veraltete oder unbekannte Versionsparameter werden auf die aktuelle Version umgeleitet.
- Persönliche Überschrift mit typografischem Apostroph: „Timo’s Hörspielbox!“, bei Namen auf s oder ß ohne Zusatz „Johannes Hörspielbox!“.
- README: `SLEEP_SCREEN_END` in der Konfigurationstabelle ergänzt, Hinweis zu den Beispielcovern klarer formuliert; Erstinstallation auf Unraid beschrieben.
- Bibliothek wird beim Start ohne Verbindung automatisch erneut geladen (nach 5, 10, 30 und dann alle 60 Sekunden sowie bei wiederhergestellter Netzwerkverbindung).
- Neue Hörspiele und Favoriten anderer Geräte werden stündlich im Hintergrund übernommen, solange nichts abgespielt wird. Scrollposition, aktives Cover und CoverFlow-Reihen bleiben erhalten.
- Nach einem Audiofehler oder Serverneustart startet erneutes Antippen des Covers (oder der Neustartknopf) eine neue Hörsession, statt auf der ungültigen alten Session hängen zu bleiben.
- Server beendet sich bei `docker stop` sofort sauber, statt nach zehn Sekunden hart beendet zu werden; ein laufender Favoriten-Schreibvorgang wird noch abgeschlossen.
- Container legt `/data` beim Start selbst an und setzt die Rechte; manuelles `mkdir`/`chown`/`chmod` auf dem Host entfällt. Neue optionale Variablen `PUID` und `PGID` (Standard `1000`). Die Hörspielbox läuft danach weiterhin ohne Root-Rechte.
- CoverFlow: Reihen füllen den Bildschirm auch bei kleinen Bibliotheken und breiten Displays ohne Lücke, ebenso nach dem Drehen des Geräts.
- Beispielbibliothek unter `demo` mit eigenen Covern zum Ausprobieren ohne Audiobookshelf; Screenshots damit neu erstellt.
- `docker-compose.yml` und `.env.example` für die Installation ohne Unraid ergänzt.

## 1.13.1

- Optionale Docker-Variable `CHILD_NAME` für Seitentitel, Überschrift und Gute-Nacht-Gruß.
- Standardtexte ohne Namen: „(M)eine Hörspielbox!“ und „Gute Nacht!“.
- Personalisierter Titel und Überschrift mit Apostroph und Ausrufezeichen, beispielsweise „Alex's Hörspielbox!“.
- Sonderzeichen im Namen werden als Text ausgegeben.

## 1.13.0

- Stable auf Basis von RC 3.
- Copyright-Hinweis in der Fußzeile ergänzt.
- Hörspielbox License (HBL) v1.0 eingeführt; Lizenzhinweise in README und Paketmetadaten ergänzt.
- Keine Änderungen an der Wiedergabelogik.

## 1.13.0-rc.3

- Klickschutz nach langem Favoriten-Halten erst beim Ende der Haltegeste auslaufen lassen.
- Alte Reset-Timer bei einer neuen Geste oder abgefangenem Klick entfernen.

## 1.13.0-rc.2

- Ladezustand beim Medienereignis `playing` auch bei zwischenzeitlich gesunkenem `readyState` beenden.
- Schutz vor ausstehenden Wiedergabeaufträgen und pausierten Playern unverändert lassen.

## 1.13.0-rc.1

- Erster Release Candidate auf Basis der im Praxistest bestätigten Beta 14.
- Keine funktionalen Änderungen; ausschließlich Versionsnummer und Changelog aktualisiert.
- Abschließender Alltagstest vor der Stable-Freigabe.

## 1.13.0-beta.14

- Bewusstes Abbrechen des Ladens durch erneutes Antippen des aktiven Covers oder Ausblenden der Seite invalidiert ausstehende Wiedergabeauftraege und Metadaten-Callbacks.
- Ladehinweis und Ring gemeinsam zuruecksetzen; verspaetete Fehler verworfener Auftraege neutral protokollieren.
- Keine Aenderung an der Fortschrittssynchronisierung.

## 1.13.0-beta.13

- Ladehinweis und Fortschrittsring unmittelbar beim Coverwechsel gemeinsam aktivieren, noch vor dem Speichern der alten Position.
- Während des Sessionwechsels keine Bedienung der alten Session über das neue Cover zulassen.
- Keine Änderung an der Fortschrittssynchronisierung oder Fehlerbehandlung.

## 1.13.0-beta.12

- Überholte Wiedergabeversuche bei schnellen Coverwechseln dürfen keine Fehlermeldung oder Änderungen am aktuellen Ladezustand auslösen.
- Abgebrochene play()-Aufrufe neutral als resume-discarded protokollieren; echte Fehler weiterhin anzeigen.
- Keine Änderung an Synchronisierung oder WLAN-Wiederherstellung.

## 1.13.0-beta.11

- Ladehinweis und heller Ladering bleiben bis zum Medienereignis `playing` sichtbar; bei Fehler oder Abbruch wird der Ladezustand beendet.
- Keine Änderung an Synchronisierung oder WLAN-Wiederherstellung.

## 1.13.0-beta.10

- Statusmeldungen wie „Lade Hörspiel …“ oben mittig im selben Stil wie Fehlerhinweise anzeigen, ohne das Layout zu verschieben. Fehlerhinweise haben Vorrang.
- Basis ist Beta 8; keine Änderungen an Wiedergabe, Synchronisierung oder WLAN-Wiederherstellung.

## 1.13.0-beta.8

- Nach HTTP 404 und erfolgreichem Fortschritts-Fallback diesen pro Session beibehalten und einmalig protokollieren.
- Header-Timeouts und clientseitige Streamabbrüche in DEBUG unterscheiden.
- Chromium-Hauptversion über User-Agent Client Hints oder User-Agent erkennen, unbekannte Version nicht als 0 melden.
- Keine Änderung an WLAN-Wiederherstellung, Covercache oder Oberfläche.

## 1.13.0-beta.7

- Covercache mit versionierten URLs und zeitlichem Fallback.
- Optionaler DEBUG-Modus für Server und Browser mit begrenzter Ereigniswarteschlange.
- Keine Änderung der WLAN-Wiederherstellung oder Wiedergabelogik.

## 1.13.0-beta.6

- Die schwarze SleepFade-Ebene aus dem `main`-Stacking-Context direkt unter `body` verschoben. Damit liegt sie auch bei aktivem Vollbild-Sternen-Screensaver ueber den Sternen und dunkelt sie bei `SLEEP_SCREEN_END=off` kontinuierlich mit ab.
- `keep`, Sternenanimationen und die Timerberechnung unveraendert.

## 1.13.0-beta.5

- Bei `SLEEP_SCREEN_END=off` den Bildschirm waehrend der letzten fuenf Minuten wieder synchron zum SleepFade abdunkeln, statt erst am Timerende abrupt auf Schwarz zu wechseln.
- Bei `SLEEP_SCREEN_END=keep` die Sternenhelligkeit unveraendert lassen.
- Benutzerinteraktionen unterbrechen weiterhin Lautstaerke- und Bildschirmfade; der schwarze Endzustand und die bereits korrigierten Uebergaenge bleiben erhalten.
- Keine Performance- oder CoverFlow-Aenderungen.

## 1.13.0-beta.4

- Nicht mehr verwendeten alten Idle-Screensaver samt HTML, CSS, Event-Listenern und Aufrufen entfernt.
- Aktivitaetserkennung und automatischen Sternen-Screensaver unveraendert beibehalten.
- Keine Aenderungen an Wiedergabe, CoverFlow, SleepFade oder Sternenanimationen.

## 1.13.0-beta.3

- Wiedergabestatus in `update()` nur einmal pro Aktualisierung berechnen.
- Favoriten ohne kompletten Neuaufbau des Hoerspielrasters aktualisieren; vorhandene Favoritenkarten und ihre Reihenfolge beibehalten.
- Doppelte Favoritenanfragen fuer dasselbe Hoerspiel waehrend einer laufenden Anfrage verhindern.
- Keine Aenderungen an Sternenhimmel, SleepFade oder CoverFlow.

## 1.13.0-beta.2

- CSS `:has()` durch kompatible Klassen auf `<html>` und eine gezielte Cover-Druckklasse ersetzt.
- CoverFlow-Scrollsperre und Nachtmodus-Hintergrund auch fuer aeltere Android WebViews abgesichert.
- Wiederherstellung der gespeicherten CoverFlow-Ansicht nach dem ersten erfolgreichen Bibliotheksladen statt Polling.
- Keine Aenderungen an Sternenhimmel, SleepFade oder Wiedergabe.

## 1.13.0-beta.1

- Funktionsumfang aus Alpha 18 fuer den Betatest eingefroren.
- Sternenhimmel, Sternschnuppen, Screensaver und Einschlaftimer bleiben unveraendert.
- Weitere Aenderungen in 1.13 nur fuer Fehlerbehebungen und Stabilitaet.

## 1.13.0-alpha.17

- Sternschnuppen vergluehen jetzt zufaellig auch mitten auf dem Bildschirm statt immer erst am Rand.
- Flugrichtung, Lichtschweif und bisherige Konfiguration bleiben erhalten.

## 1.13.0-alpha.15

- Audiofehler loesen blockierte Lade-, Kapitelwechsel- und Neustartzustaende auf und zeigen einen Hinweis.
- Ein nach Timerende beibehaltener Sternenhimmel wird durch spaete Timer-Bereinigung nicht ausgeblendet.

## 1.13.0-alpha.14

- Veraltete `loadedmetadata`-Seek-Listener bei Hörspielwechsel, Kapitelwechsel und Neustart entfernen.
- Seek-Callbacks zusätzlich gegen überholte Wiedergabeanforderungen absichern.

## 1.13.0-alpha.13

- Fix: Sternenhimmel nach Sleep-Timer-Ende mit `SLEEP_SCREEN_END=keep` durch Beruehrung wieder schliessbar.
- Keine Aenderung an SleepFade, Timerende oder Audio-Wiedergabe.

## 1.13.0 Alpha 12

- Sternschnuppen: Flugstrecken werden in Pixeln relativ zur tatsaechlichen Sternenebene berechnet, auch im CoverFlow.
- Fallback-Timer fuer WebViews, die kein `animationend` ausloesen; Sternschnuppen koennen nicht mehr durch eine ausbleibende Eventmeldung dauerhaft blockieren.
- Sternschnuppen ueber normalen Sternen innerhalb derselben Ebene.
- Einschlaflogik und Screensaver unveraendert.

## 1.13.0 Alpha 11

- Nachtmodus: nach 30 Sekunden ohne Bedienung erscheint in Classic und CoverFlow derselbe Sternenhimmel als Vollbild, mit sanfter Einblendung. Beruehrung bringt die Ansicht zurueck.
- Einschlaftimer: SleepFade, Timerablauf und Wiedergabe bleiben unveraendert; der Sternenhimmel ersetzt nur die bisherige visuelle Abdunklung.
- Neue Docker-Variable `SLEEP_SCREEN_END`: `off` (Standard, schwarzer Bildschirm am Timerende) oder `keep` (Sternenhimmel bleibt sichtbar).
- Sternenparameter und Sternschnuppen aus Alpha 10 bleiben erhalten.

## 1.13.0-alpha.10

- `STAR_SIZE` als Größenfaktor für Sterne ergänzt; leer oder 0 nutzt Standardgröße.
- Optional gelegentliche Sternschnuppen mit zufälligen Flugrichtungen und konfigurierbarer Pause (`STAR_SHOOTING`, `STAR_SHOOTING_MIN`, `STAR_SHOOTING_MAX`).
- Sternschnuppen werden bei ausgeschaltetem Nachtmodus oder verstecktem Browser gestoppt und bleiben in derselben Ebene hinter den Covern.
- `STAR_BRIGHTNESS=0` deaktiviert Sterne und Sternschnuppen; leere oder ungültige Werte nutzen Standardwerte.
- Classic- und CoverFlow-Ebenen sowie Wiedergabelogik unverändert.

## 1.13.0-alpha.9

- Sternenhimmel per Docker-Umgebungsvariablen konfigurierbar: STAR_COUNT, STAR_COUNT_MIN, STAR_COUNT_MAX und STAR_BRIGHTNESS (1 bis 10).
- Zufällige Sternenzahl und neue Positionen bei jedem Einschalten des Nachtmodus bleiben erhalten.
- Classic und CoverFlow-Ebenen unverändert.

## 1.13.0-alpha.8

- CoverFlow: Sternenhimmel innerhalb der CoverFlow-Ebene hinter den Coverreihen positioniert.
- Nachtmodus-Hintergrund in CoverFlow und auf der HTML-Wurzel einheitlich dunkel.
- Classic und zufaellige Sternanzahl von 30 bis 60 beibehalten.

## 1.13.0-alpha.7

- Sterne in Classic und CoverFlow hinter den Covern und Bedienelementen angeordnet, ohne deren Darstellung zu verdecken.
- Beim erneuten Aktivieren des Nachtmodus werden 30 bis 60 Sterne zufällig neu verteilt.
- Wiedergabe, Timer und CoverFlow-Gesten unverändert.

## 1.13.0-alpha.5

- Sterne im Nachtmodus sichtbar gemacht: Helligkeit, Größe und Leuchteffekt erhöht. 46 unregelmäßig verteilte Sterne funkeln ruhig.
- Keine Änderungen an Wiedergabe, Timern, Classic oder CoverFlow Bedienung.

## 1.13.0-alpha.4

- Dezenter warmgelber Sternenhimmel mit unabhängigem, langsamem Funkeln im Nachtmodus für Classic und CoverFlow. Keine zusätzlichen JavaScript-Timer; Animation berücksichtigt reduzierte Bewegung.

## 1.13.0-alpha.3

- Fortschrittsring in Classic auf die gleiche sichtbare Stärke wie in CoverFlow vereinheitlicht (innerer Abstand von 3 px entfernt).

## 1.13.0-alpha.2

- Classic: Beim Drücken eines Covers verkleinern sich Cover und Fortschrittsring gemeinsam. CoverFlow bleibt unverändert.

## 1.13.0-alpha.1

- Automatischen 30-Sekunden-Screensaver in der Classic-Ansicht entfernt. Manueller Nachtmodus und CoverFlow bleiben unverändert.

## 1.12.0 Beta 9

* CoverFlow zeigt jetzt alle Hörspiele mit Cover statt maximal 36 Titeln. Die drei Reihen behalten ihre zufällige Anordnung beim Ansichtswechsel.
* CoverFlow verwendet denselben Hintergrundfarbton wie die normale Ansicht, auch im Nachtmodus.
* Keine Änderungen an Wiedergabe, Gesten, Animationen oder Screensaver. Ideen für 1.13 bleiben zurückgestellt.

## 1.12.0 Beta 8

* CoverFlow blendet die klassische Bibliothek aus und sperrt den Seiten-Scrollbalken.
* CoverFlow-Reihen bleiben beim Ansichtswechsel im DOM erhalten; klassische Scrollposition wird wiederhergestellt.
* Aktive Cover gleiten weich zur Mitte, auch nach erneutem Start aus einer Pause.

## 1.12.0-beta.6

* Nachtmodus dimmt jetzt auch CoverFlow-Cover auf 48 %, bei laufender Wiedergabe die übrigen Cover auf 30 %.
* Keine Änderungen an Wiedergabe, Gesten oder Timern.

## 1.12.0-beta.5

* Neustart hält den Wiedergabefokus auch während Pause, Synchronisierung und Titelwechsel stabil.
* Fortschrittsring springt beim Neustart auf null, ohne den Fokus kurz aufzuheben.
* Übergangszustand wird bei erfolgreicher Wiedergabe oder Wiedergabefehler zurückgesetzt.

## 1.12.0-beta.4

* Einheitliches Pushfeedback für Hörspielcover und Neustartbuttons in der normalen Ansicht und CoverFlow.
* CoverFlow erkennt die Berührung des Neustartbuttons weiterhin über seine Koordinaten; Wischen und Momentum bleiben unverändert.
* Android Touch-Highlight für die betroffenen Bedienelemente deaktiviert.

## 1.12.0 Beta 2

* Kapitelwechsel: Wiedergabefokus und Fortschrittsring bleiben während des Quellenwechsels sichtbar.
* CoverFlow: Neustartknopf am aktiven Cover, mit derselben Neustartfunktion wie in der normalen Ansicht.
* Bestehende Coverpositionen und Reihenverteilung bleiben erhalten.

## 1.12.0-beta.1

* CoverFlow: Reihenbelegung bleibt beim Wechsel zwischen den Ansichten erhalten. Das aktive Hörspiel springt nicht mehr in eine andere Reihe.
* Kapitelwechsel: Wiedergabefokus und goldener Fortschrittsring bleiben während des kurzen Quellenwechsels sichtbar.
* Feature Freeze: keine neuen Funktionen.

## 1.12.0-alpha.8

* CoverFlow: Auch in der laufenden, gegen Wischen gesperrten Reihe lassen sich andere Hörspiele direkt antippen und starten.
* CoverFlow: Horizontaler Coverabstand auf 6 px, Reihenabstand auf 8 px und vertikale Bildschirmränder leicht reduziert.
* Player, Timer, Momentum und Fokusdarstellung bleiben unverändert.

## 1.12.0-alpha.7

* Normale Ansicht: Hörspielcover ohne Titelzeile und ohne dunklen Kachelhintergrund, passend zu CoverFlow.
* Bestehendes Raster, Favoritenstern, Neustartknopf, Fortschrittsring und Wiedergabelogik bleiben erhalten.

## 1.12.0-alpha.6

- Einheitlicher Helligkeitsfokus in klassischer Ansicht und CoverFlow: während der Wiedergabe ist das aktive Cover hell und andere Cover sind abgedunkelt.
- Bei Pause oder Wiedergabeende werden alle Cover wieder normal hell.
- Goldener Fortschrittsring und bisherige Sperr- und Timerlogik bleiben unverändert.

## 1.12.0-alpha.5

- CoverFlow: aktuell ausgewähltes Hörspiel ist in der Coverauswahl immer enthalten.
- Beim Öffnen oder erneuten Wechsel zu CoverFlow wird das aktive Cover mittig positioniert.
- Während der Wiedergabe bleibt die betroffene Reihe gesperrt und zeigt den goldenen Fortschritt.
- Zentrierung erfolgt nicht bei jedem Fortschrittsupdate.

## 1.12.0-alpha.4

- CoverFlow: wieder drei größere Coverreihen mit zusätzlichem Abstand oben.
- CoverFlow: natürliches Momentum beim Wischen, mit sanfter Abbremsung und begrenzter Geschwindigkeit.
- Aktive Wiedergabe stoppt den Nachlauf sofort; nach Pausieren wird die Reihe wieder freigegeben.
- Normale Ansicht: natives Touch-Scrolling beibehalten und auf älteren WebViews unterstützen.

## 1.12.0-alpha.3

* CoverFlow: goldener Fortschrittsring am aktiven Cover, auch bei Pause sichtbar.
* Während der Wiedergabe bleibt die betroffene Reihe stehen und ist gegen Wischen gesperrt.
* Beim Pausieren wird die Reihe freigegeben und läuft nach zehn Sekunden ohne Interaktion weiter.
* Fortsetzen hält die zugehörige Reihe erneut an. Antippen des aktiven Covers schaltet Play/Pause.
* Keine zusätzliche schwebende Wiedergabeleiste.

## 1.12.0-alpha.2

- CoverFlow: vier Coverreihen lassen sich per Finger horizontal verschieben.
- Kurzes Antippen eines Covers startet das zugehörige Hörspiel über den vorhandenen Player.
- Nach 10 Sekunden ohne Interaktion bewegt sich die berührte Reihe wieder automatisch.
- Mondmenü, schwarzer Screensaver und vorhandene Einschlaffunktionen bleiben erhalten.

## 1.12.0-alpha.1

* CoverFlow als eigenstaendige Ansicht mit vier animierten Coverreihen.
* Wechsel zwischen klassischer Ansicht und CoverFlow ueber den immer sichtbaren Mondbutton.
* Klassische Ansicht: schwarzer, rein visueller Screensaver nach 30 Sekunden ohne Bedienung.
* CoverFlow: keine automatische Bildschirmsperre, die Animation laeuft dauerhaft.
* Letzte Ansicht wird lokal gespeichert und nach dem Laden wiederhergestellt.
* Player, Nachtmodus, Einschlaftimer, SleepFade und SleepGlow bleiben gemeinsam nutzbar.
* Wischgesten, Coverauswahl und Mini-Player sind fuer die naechsten Alpha-Versionen vorgesehen.

## 1.11.0-beta.4

* Cover-Screensaver mischt bei jedem Start die Cover aus der gesamten Bibliothek.
* Vier statt drei gegenlaeufige Coverreihen fuellen den Bildschirm besser aus.
* Bis zu 48 unterschiedliche Cover pro Durchlauf, sofern genuegend vorhanden sind.
* Laufbandabstaende fuer nahtlose Animation angepasst.
* Automatischer Start nach 30 Sekunden, manueller Start, Wiedergabe und Einschlaftimer unveraendert.

## 1.11.0-beta.3

* Cover-Screensaver startet automatisch nach 30 Sekunden ohne Bedienung.
* Der manuelle Start im Mondmenü bleibt erhalten.
* Während das Mondmenü geöffnet ist, bei schwarzem Nachtbildschirm oder bei inaktivem Browserfenster startet er nicht automatisch.
* Eine Berührung beendet den Screensaver und startet die 30 Sekunden erneut. Der Klickschutz verhindert unbeabsichtigte Wiedergabe.
* Wiedergabe, SleepFade, SleepGlow und Einschlaftimer bleiben unverändert.

## 1.11.0-beta.2

* Mondbutton: Android-Touch-Markierung entfernt und dezentes Push-Feedback ergänzt.
* Cover-Screensaver als manuell startbare Option im Mondmenü: drei langsam gegenläufige Reihen aus vorhandenen Hörspielcovern.
* Screensaver ist rein visuell. Wiedergabe und Einschlaftimer laufen weiter; eine Berührung beendet ihn. Bei Ablauf des Einschlaftimers hat der schwarze Nachtbildschirm Vorrang.
* Noch kein automatischer Start nach Inaktivität.

## 1.11.0-beta.1

* Mondbutton bleibt beim Scrollen rechts oben sichtbar.
* Geöffnetes Mondmenü aktualisiert die Restlaufzeit von „Hörspielende“ und die Verfügbarkeit der festen Timer jede Sekunde, auch wenn kein Einschlaftimer aktiv ist.
* Screensaver, Musikautomatik und weitere Funktionen bleiben für spätere Schritte vorgesehen.

## 1.10.0

* Stable-Freigabe nach erfolgreichem 48-Stunden-Praxistest von Beta 3.10.
* Keine funktionalen Änderungen gegenüber Beta 3.10.

# Änderungsverlauf der Hörspielbox

Die Einträge für V1.8 bis V1.8.7 wurden aus den ursprünglichen Installationshinweisen übernommen. Für die späteren Betas sind nur die Änderungen aufgeführt, die sich aus den vorhandenen Projektdateien und der dokumentierten Entwicklung nachvollziehen lassen. Fehlende Zwischenversionen wurden nicht nachträglich erfunden.

## 1.10.0-beta.3.10

* `package-lock.json` ergänzt, um die aufgelösten npm-Abhängigkeiten einschließlich Integritätsprüfsummen festzuhalten.
* Dockerfile auf `npm ci --omit=dev --no-audit --no-fund` umgestellt, damit Installationen die Lockdatei verbindlich verwenden.
* Release-Skript aktualisiert jetzt `package.json`, die Hauptversion der `package-lock.json` und `packages[""].version` gemeinsam. Bei einem Fehler werden beide Versionsdateien auf ihren vorherigen Stand zurückgesetzt.
* `check:version` prüft zusätzlich die Übereinstimmung dieser drei Versionsangaben.
* Keine beabsichtigten Änderungen an Wiedergabe, Nachtmodus oder Oberfläche.

## 1.10.0-beta.3.9

* `render()`, `load()`, `sync()`, `chooseTrack()` und `play()` in `public/app.js` zur besseren Wartbarkeit neu formatiert, ohne beabsichtigte Verhaltensänderung.
* Installationshinweise und aktuelle Einrichtung in `README.md` zusammengeführt.
* Historische Installationsdateien und Betahinweise in diesem Changelog konsolidiert.

## 1.10.0-beta.3.8

* Audio Streaming: Das Zeitlimit von 30 Sekunden gilt beim Streamabruf nur bis zum Eintreffen der HTTP Header. Laufende Audiostreams erhalten kein starres Gesamtlaufzeitlimit mehr.
* Abbruch des Upstream Streams bei geschlossener Clientverbindung bzw. nicht mehr benötigtem Stream vorgesehen.

## 1.10.0-beta.3.7

* Einheitliche Versionsverwaltung mit `package.json` als zentraler Quelle.
* Automatische Verwendung der Version für Audiobookshelf Clientkennung, Frontend Anzeige, Cacheparameter und dynamische `/VERSION.txt`.
* Versionsprüfung und Release Skript eingeführt.
* Keine beabsichtigte Änderung an Wiedergabe, Timer oder SleepGlow.

## 1.10.0 Beta, frühere Zwischenstände

* Nachtmodus mit Einschlaftimer, einschließlich der Option „Hörspielende“.
* SleepFade und SleepGlow für ein sanftes Ausblenden von Lautstärke und Bildschirm.
* Möglichkeit, die Anzeige manuell abzudunkeln.
* Die genauen Zuordnungen dieser Funktionen zu einzelnen frühen Betas sind in den mitgelieferten historischen Textdateien nicht dokumentiert.

## 1.8.7

* Favoritenstern und Neustartknopf verwenden dieselben CSS Regeln.
* Keine Änderung an Wiedergabe, Favoriten oder Backend.

## 1.8.6

* Laufender Favorit erhält einen kräftigen goldenen Rahmen am Favoritenstern.
* Bei HTTP 404 im Audiobookshelf Sync Fallback auf `PATCH /api/me/progress/:itemId`.

## 1.8.5

* Favoritenstern optisch an den Neustartknopf angepasst.

## 1.8.4

* Favoriten erhalten einen Stern oben rechts auf dem Cover.
* Der Stern wird nach langem Drücken sofort aktualisiert.

## 1.8.3

* Audiobookshelf Sync akzeptiert erfolgreiche Textantworten wie `OK`.
* Erwartbare Audioabbrüche beim Titelwechsel werden nicht mehr als Fehler protokolliert.
* Schreibrechte des Datenverzeichnisses werden beim Start geprüft.
* Versionsanzeige am unteren Rand ergänzt.

## 1.8.2

* Hinweise zu Schreibrechten des Containerbenutzers `node` auf `/data`.
* Fortschrittssync wird nur noch in der Browserkonsole protokolliert, nicht auf der Oberfläche.

## 1.8.1

* Touch Ereignisse für langes Drücken ergänzt, statt ausschließlich Pointer Events zu verwenden.

## 1.8

* Kindgerechte Hörspieloberfläche mit optimiertem Covercache.
* Cover antippen zum Starten oder Pausieren; drei Sekunden halten für Favoriten.
* Neustartknopf am aktiven Cover.
* Favoriten werden persistent in `/data/favorites.json` gespeichert, WebP Cover in `/data/covers-v1`.

## Hinweise zur Historie

Für Versionen vor 1.8 und nicht belegte Zwischenversionen liegen in diesem Archiv keine vollständigen Änderungsprotokolle vor. Installationsschritte und Hinweise zum Erhalt von `/data` sind in der aktuellen `README.md` dokumentiert.
