<p align="center">
  <img src="docs/social-preview.jpeg" alt="(M)eine Hörspielbox – kindgerechter Hörspielplayer für Audiobookshelf" width="100%">
</p>

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Unterst%C3%BCtze%20das%20Projekt-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/hoerspielbox)
# 🌈 (M)eine Hörspielbox!

**Eine eigene Hörspielbox für Kinder, mit Audiobookshelf als Bibliothek.**

Die Hörspielbox bietet eine kindgerechte Oberfläche mit großen Hörspielcovern und wenigen Bedienelementen. Sie ist für Touchscreens und den Einsatz im Kioskmodus gedacht, etwa auf einem Tablet oder einem geeigneten Echo Show. Die Hörspiele werden aus einer bestehenden Audiobookshelf-Bibliothek geladen. Die Anwendung läuft als eigener Docker-Container.

## Einblick

<div align="center">
<table>
  <tr>
    <td align="center" colspan="6">
      <img src="docs/screenshots/classic.webp" alt="Classic-Bibliothek der Hörspielbox" width="720"><br>
      <strong>Classic-Ansicht</strong><br>
      <sub>Lieblinge oben, darunter alle Hörspiele</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/classic-playing.webp" alt="Aktives Hörspiel im Classic Mode" width="350"><br>
      <strong>Wiedergabe</strong><br>
      <sub>Goldener Ring zeigt den Fortschritt</sub>
    </td>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/classic-night.webp" alt="Classic Mode mit Sternenhimmel" width="350"><br>
      <strong>Nachtmodus</strong><br>
      <sub>Gedimmte Cover vor Sternenhimmel</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/classic-night-playing.webp" alt="Aktives Hörspiel im Nachtmodus" width="350"><br>
      <strong>Wiedergabe im Nachtmodus</strong><br>
      <sub>Restzeit des Timers oben rechts</sub>
    </td>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/sleep-timer.webp" alt="Einschlaftimer und Mondmenü" width="350"><br>
      <strong>Einschlaftimer</strong><br>
      <sub>15, 30, 45 Minuten oder bis Hörspielende</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/stacks.webp" alt="Hörspiele als Coverstapel nach Autor" width="350"><br>
      <strong>Stapel</strong><br>
      <sub>Optional nach Serie, Autor oder Ordner zusammengefasst</sub>
    </td>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/stacks-playing.webp" alt="Coverstapel mit laufendem Hörspiel" width="350"><br>
      <strong>Stapel bei der Wiedergabe</strong><br>
      <sub>Goldener Ring zeigt, in welchem Stapel etwas läuft</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="2" width="33%">
      <img src="docs/screenshots/alphabet-off.webp" alt="Übersicht ohne alphabetische Unterteilung" width="225"><br>
      <strong>Ohne Alphabet</strong><br>
      <sub>Standard, ALPHABET=off</sub>
    </td>
    <td align="center" valign="top" colspan="2" width="33%">
      <img src="docs/screenshots/alphabet-tabs.webp" alt="Übersicht mit Buchstabenleiste und Karteireitern" width="225"><br>
      <strong>Alphabet mit Karteireitern</strong><br>
      <sub>Optional, ALPHABET=tabs</sub>
    </td>
    <td align="center" valign="top" colspan="2" width="33%">
      <img src="docs/screenshots/alphabet-sections.webp" alt="Übersicht mit Buchstabenleiste und Abschnitten" width="225"><br>
      <strong>Alphabet mit Abschnitten</strong><br>
      <sub>Optional, ALPHABET=sections</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/coverflow.webp" alt="CoverFlow mit ausgewähltem Hörspiel" width="350"><br>
      <strong>CoverFlow</strong><br>
      <sub>Drei Reihen, die sanft vorbeiziehen</sub>
    </td>
    <td align="center" valign="top" colspan="3" width="50%">
      <img src="docs/screenshots/coverflow-night.webp" alt="CoverFlow mit Sternen" width="350"><br>
      <strong>CoverFlow im Nachtmodus</strong><br>
      <sub>Dieselbe Ansicht, abgedunkelt</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="6">
      <img src="docs/screenshots/starfield.webp" alt="Sternenhimmel mit Sternschnuppe" width="720"><br>
      <strong>Sternenhimmel</strong><br>
      <sub>Erscheint nachts nach 30 Sekunden Ruhe, mit gelegentlichen Sternschnuppen</sub>
    </td>
  </tr>
</table>
</div>

Die Screenshots zeigen die mitgelieferte Beispielbibliothek. Titel und Cover sind frei erfunden und eigens für dieses Projekt gezeichnet. Echte Hörspiele sind nicht enthalten.

## Funktionen

* Große Cover und eine einfache Bedienung per Touchscreen.
* Classic Mode und animierter CoverFlow.
* Favoriten durch langes Drücken auf ein Cover oder einen ganzen Stapel.
* Optionale Stapel nach Serie, Autor oder Ordner (`GROUP_BY`) und alphabetische Unterteilung mit Buchstabenleiste (`ALPHABET`).
* Wiedergabe, Pause und Neustart eines Hörspiels.
* Nachtmodus mit einstellbaren Sternen und Sternschnuppen.
* Einschlaftimer mit 15, 30 oder 45 Minuten sowie Hörspielende.
* Sanfte Lautstärkereduzierung zum Timerende (SleepFade).
* Persönliche Ansprache über die optionale Variable `CHILD_NAME`.
* Oberfläche auf Deutsch oder Englisch über die Variable `UI_LANGUAGE`.
* Lokaler Covercache und optionale Diagnoseprotokolle.
* Selbstheilend im Kioskbetrieb: automatisches Nachladen bei fehlender Verbindung, automatische Bibliotheksaktualisierung und neue Hörsession nach Audiofehlern.

## Ausprobieren ohne Audiobookshelf

Im Ordner [`demo`](demo) liegt eine kleine Beispielbibliothek mit zwölf Covern und einer erzeugten Spieluhrmelodie. Damit lässt sich die Oberfläche ohne eigenen Server ansehen:

```sh
docker compose -f demo/docker-compose.yml up --build
```

Danach <http://localhost:3081> öffnen.

## Voraussetzungen

* Ein erreichbarer Audiobookshelf-Server mit einer Hörspielbibliothek und einem API-Schlüssel.
* Ein Host mit Docker, beispielsweise Unraid. Das fertige Image gibt es für `linux/amd64`. Auf ARM-Geräten wie einem Raspberry Pi muss das Image selbst gebaut werden.
* Ein Browser auf dem gewünschten Anzeigegerät; für den Kioskmodus kann beispielsweise Fully Kiosk Browser oder FreeKiosk Browser genutzt werden.
* Ein persistentes Datenverzeichnis für `/data`. Ordner und Rechte legt der Container beim Start selbst an.

Die aktuelle Version steht zentral in `package.json`.

## Bedienung

* Cover antippen: Hörspiel starten oder pausieren.
* Cover oder Stapel drei Sekunden gedrückt halten: Favorit hinzufügen oder entfernen (nur in der Classic-Ansicht, nicht im CoverFlow).
* Neustartknopf auf dem aktiven Cover: Hörspiel von Anfang an starten.
* Mondmenü: Nachtmodus, Einschlaftimer, Display abdunkeln und Wechsel zwischen Classic und CoverFlow.

**Bildschirm anlassen:** Wird die Seite unsichtbar, etwa durch einen App-Wechsel oder ein ausgeschaltetes Display, pausiert das Hörspiel. Im Kioskbrowser deshalb den Bildschirm eingeschaltet lassen. Zum Einschlafen dient „Display ausschalten“ im Mondmenü: Es zeigt nur eine schwarze Fläche, das Hörspiel läuft weiter.

**Mehrere Geräte:** Alle Geräte einer Hörspielbox nutzen denselben Audiobookshelf-Benutzer und teilen sich Favoriten und Hörpositionen. Sie können gleichzeitig verschiedene Hörspiele abspielen. Die Hörzeit in der Audiobookshelf-Statistik ist dann aber unvollständig, weil Audiobookshelf alle als ein Gerät zählt. Für getrennte Hörstände je Kind einen eigenen Container mit eigenem Audiobookshelf-Benutzer und eigenem Datenverzeichnis verwenden.

## Installation mit Docker Compose

### Fertiges Image

1. In einem leeren Ordner eine Datei `docker-compose.yml` anlegen und mindestens `ABS_URL` und `ABS_API_KEY` eintragen. `ABS_URL` muss vom Container aus erreichbar sein, `localhost` funktioniert daher nicht.

   ```yaml
   services:
     hoerspielbox:
       image: ghcr.io/timo2488/hoerspielbox:latest
       container_name: hoerspielbox
       environment:
         ABS_URL: http://192.168.1.20:13378
         ABS_API_KEY: hier-den-api-schluessel-eintragen
         UI_LANGUAGE: de
       ports:
         - "3080:3080"
       volumes:
         - ./data:/data
       restart: unless-stopped
   ```

2. Mit `docker compose up -d` starten.
3. `http://<IP-des-Hosts>:3080` auf dem Anzeigegerät öffnen.

Update: `docker compose pull` und danach `docker compose up -d`. Statt `latest` lässt sich auch eine feste Version wie `1.18.0` eintragen.

### Selbst bauen

1. Unter [Releases](https://github.com/Timo2488/Hoerspielbox/releases/latest) die Datei `hoerspielbox-v….zip` herunterladen, entpacken und in den Ordner `hoerspielbox` wechseln.
2. `.env.example` nach `.env` kopieren und mindestens `ABS_URL` und `ABS_API_KEY` eintragen. `ABS_URL` muss vom Container aus erreichbar sein, `localhost` funktioniert daher nicht.
3. Container bauen und starten:

   ```sh
   docker compose up -d --build
   ```

4. `http://<IP-des-Hosts>:3080` auf dem Anzeigegerät öffnen.

Die Datei `.env` enthält den API-Schlüssel und gehört nicht ins Git-Repository. Sie ist in `.gitignore` bereits ausgeschlossen.

## Installation auf Unraid

### Erstinstallation

1. In der Unraid Oberfläche **Docker → Add Container** öffnen und eintragen:

   | Feld | Wert |
   | --- | --- |
   | Name | `hoerspielbox` |
   | Repository | `ghcr.io/timo2488/hoerspielbox:latest` |
   | Network Type | `Bridge` |

2. Über **Add another Path, Port, Variable, Label or Device** hinzufügen:

   | Typ | Im Container | Wert |
   | --- | --- | --- |
   | Port | `3080` | freier Port auf dem Host, z. B. `3080` |
   | Path | `/data` | `/mnt/cache/appdata/hoerspielbox/data` |
   | Variable | `ABS_URL` | Adresse des Audiobookshelf Servers, nicht `localhost` |
   | Variable | `ABS_API_KEY` | API-Schlüssel aus Audiobookshelf |

   Weitere Variablen sind optional, siehe [Konfiguration](#konfiguration).

3. Mit **Apply** starten und `http://<IP-des-Hosts>:3080` auf dem Anzeigegerät öffnen (bei abweichendem Host-Port diesen verwenden).

### Update

**Vor jedem Update das Datenverzeichnis sichern.** Es darf beim Update nicht gelöscht oder überschrieben werden, auch nicht beim Austausch der Programmdateien eines selbst gebauten Images.

In der Unraid Oberfläche unter **Docker** auf **Check for Updates** klicken, das Update der Hörspielbox anwenden und danach die Seite auf dem Anzeigegerät neu laden.

### Image selbst bauen

Nur nötig, wenn das fertige Image nicht verwendet werden soll.

1. Unter [Releases](https://github.com/Timo2488/Hoerspielbox/releases/latest) die Datei `hoerspielbox-v….zip` herunterladen und entpacken. Sie enthält den Ordner `hoerspielbox`.
2. Den **Inhalt** dieses Ordners nach `/mnt/cache/appdata/hoerspielbox` kopieren.
3. Im Unraid Terminal das Docker Image bauen:

   ```sh
   cd /mnt/cache/appdata/hoerspielbox
   docker build -t hoerspielbox:latest .
   ```

4. Den Container wie bei der Erstinstallation anlegen, als Repository aber `hoerspielbox:latest` eintragen.

Update eines selbst gebauten Images:

1. Die neue Version herunterladen und den Inhalt des entpackten Ordners nach `/mnt/cache/appdata/hoerspielbox` kopieren. Bestehendes Datenverzeichnis behalten.
2. Docker Image neu bauen:

   ```sh
   cd /mnt/cache/appdata/hoerspielbox
   docker build -t hoerspielbox:latest .
   ```

3. Den Container in der Unraid Docker Oberfläche über **Edit → Apply** neu erstellen.
4. Browserseite auf dem Anzeigegerät neu laden.

Wechsel zum fertigen Image: unter **Edit** als Repository `ghcr.io/timo2488/hoerspielbox:latest` eintragen und **Apply** wählen. Die Pfadzuordnung für `/data` unverändert lassen, dann bleiben Favoriten und Messwerte erhalten.

## Konfiguration

Die Variablen gelten für alle Installationsarten. Bei Docker Compose werden sie in `.env` eingetragen, auf Unraid in der Containerkonfiguration.

| Umgebungsvariable | Bedeutung |
| --- | --- |
| `ABS_URL` | URL des Audiobookshelf Servers (erforderlich) |
| `ABS_API_KEY` | Audiobookshelf API Schlüssel (erforderlich) |
| `CHILD_NAME` | Optional: Name für den Seitentitel, die Überschrift und den Gute-Nacht-Gruß |
| `UI_LANGUAGE` | Optional: Sprache der Oberfläche und der Docker-Logs, `de` (Standard) oder `en` |
| `LIBRARY_ID` | Optional: auf eine Bibliothek beschränken |
| `DATA_DIR` | Optional: Datenverzeichnis, Standard `/data` |
| `PUID` | Optional: Benutzer-ID, der das Datenverzeichnis gehört und unter der die Hörspielbox läuft, Standard `1000` |
| `PGID` | Optional: Gruppen-ID dazu, Standard `1000` |
| `DEBUG` | Optional: `true` aktiviert Diagnose in Docker-Logs, Standard `false` |
| `PORT` | Optional: interner HTTP Port, Standard `3080` |
| `REFRESH_MINUTES` | Optional: Abstand in ganzen Minuten, in dem Geräte nach neuen Hörspielen und Covern fragen, Standard `5`, Bereich `1` bis `1440`; `0` schaltet die Aktualisierung ab |
| `GROUP_BY` | Optional: Stapel in der Übersicht, `off` (Standard, alle Cover einzeln, `name` bewirkt dasselbe), `series` (Serien als Stapel), `author` (Autoren als Stapel) oder `folder` (Ordner als Stapel) |
| `ALPHABET` | Optional: alphabetische Unterteilung mit Buchstabenleiste, `off` (Standard), `tabs` (Karteireiter über den Covern) oder `sections` (Abschnitte mit Linie) |
| `STACK_NAMES` | Optional: Namen unter den Stapeln und im geöffneten Stapel anzeigen, `true` oder `false`, Standard `false` |
| `LOUDNESS` | Optional: `true` gleicht unterschiedlich laute Hörspiele an, Standard `false` |
| `LOUDNESS_TARGET` | Optional: Ziellautstärke in LUFS, Standard `-23`, Bereich `-40` bis `-10`; kleinere Werte sind leiser |
| `STAR_COUNT` | Optional: feste Sternenzahl von 1 bis 200; `0` oder leer verwendet MIN/MAX |
| `STAR_COUNT_MIN` | Optional: Mindestanzahl, Standard `30` |
| `STAR_COUNT_MAX` | Optional: Höchstanzahl, Standard `60` |
| `STAR_BRIGHTNESS` | Optional: Sternhelligkeit von `1` (schwach) bis `10` (stark), `0` deaktiviert Sterne und Sternschnuppen, Standard `7` |
| `STAR_SIZE` | Optional: Größenfaktor von `0` bis `4`, z. B. `2` für doppelte Größe; `0` oder leer bedeutet Standard `1` |
| `STAR_SHOOTING` | Optional: `true` (Standard) oder `false` für gelegentliche Sternschnuppen |
| `STAR_SHOOTING_MIN` | Optional: Mindestpause in Sekunden, Standard `30`, Bereich `5` bis `3600` |
| `STAR_SHOOTING_MAX` | Optional: Höchstpause in Sekunden, Standard `90`, Bereich `5` bis `3600` |
| `SLEEP_SCREEN_END` | Optional: Verhalten am Ende des Einschlaftimers: `off` (Standard) dunkelt den Bildschirm synchron zum SleepFade bis auf Schwarz ab, `keep` lässt den Sternenhimmel sichtbar |

Beispiele für Unraid unter **Docker → Hörspielbox → Edit → Add another Path, Port, Variable, Label or Device → Variable**:

* Persönliche Ansprache: `CHILD_NAME` als Key und den gewünschten Namen als Value eintragen. Beispielsweise ergibt `CHILD_NAME=Timo` die Überschrift „🌈 Timo’s Hörspielbox!“ und `CHILD_NAME=Johannes` die Überschrift „🌈 Hörspielbox von Johannes!“ (so bei allen Namen auf s, ß oder z). Ohne Namen oder bei einem Wert aus Leerzeichen erscheinen „(M)eine Hörspielbox!“ und „Gute Nacht!“.
* Stapel nach Serie: `GROUP_BY=series`. Ab zwei Folgen wird eine Serie zu einem Coverstapel, einzelne Hörspiele bleiben unverändert. Dafür muss in Audiobookshelf bei jedem Hörspiel das Feld „Serie“ ausgefüllt sein, mit Folgennummer für die richtige Reihenfolge. Folgen ohne Nummer stehen am Ende.
* Stapel nach Autor: `GROUP_BY=author`. Praktisch, wenn die Serien in Audiobookshelf als Autor eingetragen sind.
* Stapel nach Ordner: `GROUP_BY=folder`. Praktisch, wenn die Dateien gut sortiert, Serie und Autor in Audiobookshelf aber nicht gepflegt sind. Es zählt der Ordner direkt über dem Hörspiel: Aus `Nachtgeschichten/01 - Der Mondwal` wird der Stapel „Nachtgeschichten“, sortiert nach Ordner- oder Dateiname. Hörspiele direkt im Hauptordner bleiben einzeln. Gleichnamige Ordner bleiben getrennte Stapel und zeigen den ganzen Pfad.
* Mehrere Serien oder Autoren: Das Hörspiel liegt dann in jedem dieser Stapel. In den Lieblingen und im CoverFlow erscheint es nur einmal. CoverFlow zeigt weiterhin alle Hörspiele einzeln.
* Namen der Stapel: `STACK_NAMES=true` zeigt sie unter den Stapeln und neben dem Zurück-Knopf. Vor allem bei der Gruppierung nach Autor sinnvoll, weil der Autor meist nicht auf dem Cover steht.
* Stapel als Favorit: Neue Folgen sind automatisch dabei. Wird die Serie, der Autor oder der Ordner umbenannt, muss der Stapel neu markiert werden.
* Alphabet: `ALPHABET=sections` für große Bibliotheken, `ALPHABET=tabs` für kleinere. Artikel zählen dabei nicht, „Der Mondwal“ steht unter M.
* Englische Oberfläche: `UI_LANGUAGE=en`. Mit `CHILD_NAME=Timo` lautet die Überschrift dann „🌈 Timo’s Story Box!“, mit `CHILD_NAME=Jonas` „🌈 Story Box for Jonas!“. Auch die Meldungen im Docker-Log sind dann englisch. Titel und Cover kommen unverändert aus Audiobookshelf.
* Feste Anzahl: `STAR_COUNT=100`
* Zufällige Anzahl: `STAR_COUNT_MIN=50` und `STAR_COUNT_MAX=100` (dabei `STAR_COUNT` nicht setzen)
* Deutlich heller: `STAR_BRIGHTNESS=9`
* Größere Sterne für Echo Show: `STAR_SIZE=2`
* Keine Sternschnuppen: `STAR_SHOOTING=false`

Leere oder ungültige Variablen verwenden den jeweiligen Standardwert. `STAR_COUNT_MIN=0` und `STAR_COUNT_MAX=0` deaktivieren feste Sterne, lassen Sternschnuppen aber aktiv. `STAR_BRIGHTNESS=0` deaktiviert beides. Sternschnuppen erscheinen einzeln und nur im sichtbaren Nachtmodus. Bei aktivierter Einstellung beträgt die Pause zwischen den Sternschnuppen standardmäßig 30 bis 90 Sekunden.

Die Sternenzahl und ihre Positionen werden bei jedem erneuten Einschalten des Nachtmodus zufällig bestimmt. Änderungen der Docker-Variablen werden nach **Apply** und anschließendem Neuladen der Hörspielbox-Seite wirksam. Es werden höchstens 200 Sterne erzeugt, um die Geräteperformance zu schützen.

Der Container legt das Datenverzeichnis beim Start selbst an, setzt die Rechte auf `PUID:PGID` (Standard `1000:1000`) und läuft danach ohne Root-Rechte. Manuelles `mkdir`, `chown` oder `chmod` auf dem Host ist nicht nötig, auch nicht nach einem Update oder wenn Unraid die Rechte zurücksetzt.

Wer die Dateien über die Unraid-Freigabe bearbeiten möchte, kann `PUID=99` und `PGID=100` setzen (Unraid-Standard `nobody:users`). Wird der Container mit einer festen `--user`-Angabe gestartet, setzt er keine Rechte; dann muss das Datenverzeichnis für diesen Benutzer beschreibbar sein.

Die Hostverzeichniszuordnung für `/data` muss in der Unraid Containerkonfiguration bestehen bleiben. Favoriten liegen unter `/data/favorites.json`, optimierte WebP Cover unter `/data/covers-v1`, gemessene Lautstärken unter `/data/loudness.json`.

**Sicherheit:** Die Hörspielbox hat keine Anmeldung. Wer sie im Netzwerk erreicht, kann die freigegebene Bibliothek sehen und abspielen sowie Favoriten und Hörpositionen ändern. Der API-Schlüssel bleibt auf dem Server. Am besten einen eigenen Audiobookshelf-Benutzer verwenden, der nur die Kinderhörspiele sieht. Die Anwendung nicht direkt ins Internet stellen, sondern nur in einem vertrauenswürdigen Netzwerk oder hinter einer geeigneten Zugriffskontrolle bereitstellen.

### Automatische Aktualisierung

Neue Hörspiele, geänderte Cover und Favoriten anderer Geräte erscheinen ohne Neuladen der Seite. Der Abstand lässt sich mit `REFRESH_MINUTES` einstellen, beispielsweise `REFRESH_MINUTES=1` für jede Minute.

* Während ein Hörspiel läuft, das Gerät bedient wird, der Nachtmodus aktiv oder der Bildschirm abgedunkelt ist, wird nicht aktualisiert. Die Änderungen werden danach nachgeholt.
* Abgefragt wird nur die Bibliotheksliste von Audiobookshelf, nicht die Hörspieldateien. Cover werden nur geladen, wenn Audiobookshelf eine Änderung meldet.
* Damit Festplatten im Ruhezustand bleiben, sollten die Audiobookshelf-Pfade `/config` und `/metadata` auf einer SSD oder dem Cache liegen.

### Lautstärkeausgleich

Mit `LOUDNESS=true` misst der Server jedes Hörspiel einmal im Hintergrund, immer eines nach dem anderen, und speichert das Ergebnis. Beim Abspielen werden zu laute Hörspiele auf `LOUDNESS_TARGET` abgesenkt. Die Audiodateien werden nie verändert.

* Hörspiele werden nur leiser gemacht, nie lauter. Klingt danach alles zu leise, das Gerät lauter stellen. Hörspiele, die schon leiser als die Ziellautstärke sind, bleiben unverändert; mit einem kleineren Wert wie `LOUDNESS_TARGET=-26` werden die übrigen an sie angeglichen.
* Pro Hörspiel gilt ein Wert für alle Kapitel. Noch nicht gemessene Hörspiele spielen in ihrer ursprünglichen Lautstärke.
* Für die erste Messung wird jedes Hörspiel einmal vollständig gelesen. Bei großen Bibliotheken kann das lange dauern und hält Festplatten so lange wach. Danach werden nur neue oder geänderte Hörspiele gemessen. Der Fortschritt steht im Containerprotokoll.
* iPhone und iPad erlauben Webseiten nicht, die Lautstärke zu ändern. Dort hat der Ausgleich keine Wirkung.

## Versionsverwaltung und Releases

`package.json` ist die **einzige Versionsquelle**. Der Server übernimmt die Versionsnummer für die Audiobookshelf Clientkennung, die HTML Versionsanzeige und den Cacheparameter von `app.js`. `/VERSION.txt` wird zur Laufzeit bereitgestellt und ist keine Datei im Projekt.

Auf einem Entwicklungsrechner mit Node.js (mindestens 22) und `zip`:

```sh
npm run check:version
npm run release -- 1.18.0
```

Das Releaseskript aktualisiert die Version in `package.json`, prüft die Versionsverwendung und erzeugt ein ZIP mit passendem Dateinamen. Die Versionshistorie steht in [`CHANGELOG.md`](CHANGELOG.md). Die Beispielversion oben entspricht diesem Release.

## Diagnose und Covercache

`DEBUG=true` in Unraid setzen, Container neu erstellen und Browserseite neu laden.
`docker logs --timestamps --tail 300 hoerspielbox` zeigt Server- und Browserereignisse.
Browserereignisse werden alle fünf Sekunden gesammelt übertragen; bei fehlender Verbindung bleiben bis zu 100 Ereignisse im Arbeitsspeicher (ein Neuladen verwirft sie). Keine Tokens oder Stream-URLs in den neuen Diagnosemeldungen. Docker-Logrotation separat konfigurieren.

Coverversionen verwenden ABS `updatedAt` und `media.coverPath`. Nur wenn ABS beides nicht liefert, dient ein UTC-Tagesfenster als Fallback. Änderungen werden beim nächsten Laden der Bibliothek erkannt, auf geöffneten Seiten also bei der nächsten automatischen Aktualisierung. Ein Cover, das außerhalb von ABS ersetzt wird, ohne dass ABS den Eintrag aktualisiert, erscheint erst nach einem Bibliotheksscan in ABS. Der Server erzeugt nur die jeweils aktuelle Coverversion; Anfragen mit veralteter Version werden auf die aktuelle umgeleitet. Veraltete versionierte Dateien werden nach sieben Tagen bei einer Cachebereinigung entfernt, aktuelle bleiben erhalten. Bestehende unversionierte Dateien bleiben erhalten.

## ☕ Unterstütze das Projekt

Die Hörspielbox ist ein privates Herzensprojekt. Die private und nichtkommerzielle Nutzung bleibt kostenlos. Wenn dir die Hörspielbox gefällt und du die weitere Entwicklung unterstützen möchtest, kannst du mir gerne einen Kaffee spendieren. Die Unterstützung ist natürlich freiwillig und gewährt keine kommerziellen Nutzungsrechte.

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Unterst%C3%BCtze%20das%20Projekt-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/hoerspielbox)

## Lizenz

Copyright © 2026 Timo Heinsohn.

Die Hörspielbox ist Source Available unter der Hörspielbox License (HBL) v1.0. Private und nichtkommerzielle Nutzung, Veränderung und Weitergabe sind kostenlos gestattet, solange der Copyright-Hinweis erhalten bleibt. Kommerzielle Nutzung bedarf der vorherigen schriftlichen Zustimmung des Urheberrechtsinhabers.

Siehe [LICENSE](LICENSE) (Englisch) und [LICENSE.de.md](LICENSE.de.md) (Deutsch). Drittanbieterkomponenten behalten ihre jeweiligen Lizenzen.
