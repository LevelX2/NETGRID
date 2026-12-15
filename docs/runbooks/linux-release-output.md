# Linux-Paket für den privaten NETGRID-Server

Das Archiv enthält den Next.js-Webclient, den Spielserver mit KI-Worker,
die Konten- und SQLite-Werkzeuge und native Bildbibliotheken für Linux x64
mit glibc. Es benötigt Node 24. Zum Betrieb sind weder pnpm noch Git oder
ein Checkout erforderlich. Der Windows-Start über `scripts/start-netgrid.ps1`
und der Windows-Release verwenden weiter ihre eigenen Befehle.

## Aus einem Commit bauen

Der Export verwendet ausschließlich Dateien aus dem aktuellen Commit und
benötigt die vollständige lokale Git-Historie für die Buildnummer.
Änderungen vor dem Export prüfen und im Arbeitszweig committen. Unter
PowerShell ab 7.4 die Binärausgabe direkt in eine neue Datei umleiten.

```powershell
node --test scripts/linux/runtime.test.mjs
corepack pnpm check:release-boundary
corepack pnpm check:release-card-index
corepack pnpm check:windows-release-output:selftest
New-Item -ItemType Directory -Force -Path output | Out-Null
node scripts/linux/export.mjs > output/netgrid-source.tar.gz
```

Das Quellarchiv enthält die erforderlichen Programme, Webdateien und
versionierten JSON-Eingaben. Es gehört in einen privaten Buildordner.
Git-Historie, lokale Daten, persönliche Bilder und Zugangsdaten bleiben auf
dem Entwicklungsrechner. Der Export lässt die lokale Tutorialseite aus.
Der Release-Kartenindex und die Release-Deckdaten ersetzen die
Entwicklungsbestände. Die KI-Simulation wertet für ihre Statistik nur die
Holdout-Liste aus. Der Serverbuild prüft die tatsächlichen Eingabedateien.

Auf Linux als unprivilegierter Benutzer in einem neuen privaten Verzeichnis
mit Node 24, Corepack, GNU tar und dem Quellarchiv arbeiten. Corepack liest
die pnpm-Version aus `package.json`. Nur für den Build werden die Pakete aus
dem Lockfile benötigt.

```bash
set -euo pipefail
umask 077
mkdir src probe
tar -xzf netgrid-source.tar.gz -C src
cd src
corepack pnpm install --frozen-lockfile
NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=6200 corepack pnpm build:linux-release-output
(cd output && sha256sum netgrid-*.tar.gz > SHA256SUMS && sha256sum -c SHA256SUMS)
tar -xzf output/netgrid-*.tar.gz -C ../probe
node ../probe/netgrid-*/runtime.mjs check
corepack pnpm smoke:linux-release-output ../probe/netgrid-*
```

Den Testordner außerhalb des Quellbaums halten, damit Node fehlende
Bibliotheken nicht aus dem Buildverzeichnis laden kann. Der Test verwendet
freie Loopback-Ports, eine neue temporäre Datenbank und eine synthetische
Konfiguration. Er prüft unter anderem Buildkennung, Katalog, die Bildvorschau
mit einer synthetischen WebP-Datei, Worker-Start, Replay und identische
StateHashes bei wiederholter Simulation, HTTP- und WebSocket-Origin, gesperrte Wartung und das
Rücksichern einer SQLite-Sicherung in ein separates Verzeichnis.
Der Kontotest verwendet einen Testadministrator und drei Einmalcodes.
Er prüft die zweite Einlösung, eine falsche Anmeldung, parallele Verbindungen,
den Wechsel der Sitzung und die Abmeldung mit anderen aktiven Konten.
Er beendet seine Dienste und entfernt seine Testdaten. Nach erfolgreicher
Prüfung das Archiv und die Prüfsumme getrennt vom Buildordner aufbewahren.

## Laufzeit

Das Archiv als unprivilegierter Nutzer mit intakten relativen Linux-Links
entpacken. Im entpackten Verzeichnis zuerst `node runtime.mjs check` ausführen.
Die Startbefehle lesen ihre Konfiguration aus der Prozessumgebung.

| Aufruf                                                          | Benötigte Eingaben                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| `node runtime.mjs web`                                          | `PORT` für Next.js                                                |
| `node runtime.mjs server`                                       | `NETGRID_SERVER_PORT` und `NETGRID_TOKEN_SALT`                    |
| `node runtime.mjs storage-admin inspect`                        | wie Spielserver                                                   |
| `node runtime.mjs account-auth bootstrap <Login> <Anzeigename>` | wie Spielserver und einmalig `NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD` |

Alle vier Aufrufe benötigen die gemeinsame, kanonische HTTPS-Origin in
`NETGRID_WEB_BASE_URL` ohne Pfad oder abschließenden Schrägstrich und ein
existierendes, absolutes `NETGRID_DATA_ROOT` außerhalb des Programms.
Web und Spielserver erhalten unterschiedliche Ports über 1023 und binden an
`127.0.0.1`. Beide laufen mit `release` und `private_internet`. Wartung ist
deaktiviert. Einen eigenen zufälligen, dauerhaften Token-Salt mit mindestens
32 Zeichen nur für die benötigten Prozesse bereitstellen. Geheimnisse
gehören weder in Befehlsargumente noch ins Archiv oder Git.

Die gemeinsame SQLite-Datei für Konten und Spiele liegt unter
`runtime/multiplayer/netgrid.sqlite` im Datenverzeichnis. Für ein Backup
`node runtime.mjs storage-admin backup` verwenden. Eine Wiederherstellung
mit `node runtime.mjs storage-admin restore <Backupverzeichnis>` nur offline
in ein geprüftes Ziel durchführen. Weitere Inhalte des Datenverzeichnisses
separat sichern. Bilddateien sind ein eigener Bestand. Die Paketprüfung
setzt keine persönlichen Kartenbilder voraus. Freigegebene Bilder liegen
unter `card-images/` und lokalisierte deutsche Bilder unter
`card-assets/localized/de/` im Datenverzeichnis.

## Grenzen des Tests

Die HTTPS-Origin im Test ist ein Konfigurationswert. Der Test spricht die
beiden internen HTTP-Dienste direkt an. Es gibt keine öffentliche Freigabe.
Vor dem Browserbetrieb eine gemeinsame HTTPS-Adresse mit zutreffender
Aufteilung der Web- und Spielserverrouten sowie WebSocket-Upgrade für
`/ws` prüfen. Für den ersten privaten Test den Zugang auf den Betreiber
beschränken. `invite_only` schützt die Kontoregistrierung. Gastzugriff,
privilegierte KI-Diagnosen und die gemeinsame Deckbibliothek müssen vor
einer Öffnung für weitere Personen gesondert abgesichert werden.

## Privater Dauerbetrieb auf dem Ubuntu-VPS

Die Erstinstallation verwendet Build `11717` aus `3bd8095af`. Der reguläre
Windows-Start und die lokale Entwicklungsdatenbank bleiben unabhängig.

1. Im persönlichen Windows-Startmenü **NETGRID Privatserver** wählen.
   Der Starter verwendet den vorhandenen Windows-SSH-Agent, prüft den
   bekannten Server und öffnet nach HTTPS-Prüfung Edge unter
   `https://127.0.0.1:18443/`. Er kann einen laufenden Tunnel wiederverwenden.
2. **NETGRID Verbindung trennen** schließt den zugehörigen Tunnel.
   Das Schließen des Browsers allein lässt ihn geöffnet. Andere Programme
   auf demselben PC können die Loopback-Adresse währenddessen erreichen.
   Die SSH-Anmeldung und die erforderliche Anmeldung im Spiel sind getrennt.
3. Der lokale Starter und das öffentliche Zertifikat liegen unter
   `%LOCALAPPDATA%\NETGRID\VPS`. Die Verknüpfungen verwenden
   `Privatserver.ps1` zum Öffnen und `Privatserver.ps1 -Disconnect` zum
   Trennen. Mit `-CheckOnly` verbindet der Starter ohne Browserstart.
   Bei Zertifikatswechsel vor Ablauf auch den Fingerabdruck im Starter
   und den Vertrauenseintrag im Windows-Benutzerkonto prüfen und erneuern.
   Keine Zertifikatswarnung übergehen.

| Dienst                   | Bindung auf dem VPS | Aufgabe                                                       |
| ------------------------ | ------------------- | ------------------------------------------------------------- |
| `nginx.service`          | `127.0.0.1:18443`   | HTTPS und WebSocket-Upgrade über die lokale SSH-Weiterleitung |
| `netgrid-web.service`    | `127.0.0.1:19124`   | Next.js, Kartenkatalog, Kartenbilder und Deckeditor           |
| `netgrid-server.service` | `127.0.0.1:19125`   | Spiel, Konten, Standarddecks, Replays und `/ws`               |

Alle drei Dienste starten über systemd. Das nginx-Drop-in
`/etc/systemd/system/nginx.service.d/netgrid.conf` wählt ausdrücklich
`/etc/netgrid/nginx.conf` aus. Diese Konfiguration blockiert fremde
Origins und Wartung. Bei neuen API-Routen die Zuordnung prüfen.
Die Firewall benötigt für diesen Zugriff nur den bestehenden SSH-Zugang.

Unter `/opt/netgrid` zeigen `current` und `node` auf versionierte
Programmverzeichnisse. Die zum Build gehörenden WebP-Dateien liegen
schreibgeschützt in `images-11717`. Die Laufzeitdaten unter
`/var/lib/netgrid` gehören dem Dienstkonto `netgrid`. Der Spielserver
erhält den beständigen Token-Salt aus der nur für root lesbaren Datei
`/etc/netgrid/server.env`. Ein Update muss die Laufzeitdaten und
diesen Wert erhalten. Das Programmarchiv enthält keine Spielstände.
Die automatische externe Sicherung umfasst ausschließlich Spielerdaten.

### Versionswechsel

Für Build `11721` gehören das Programmverzeichnis aus `c52e2c66d` und
`/opt/netgrid/private-access-11721` zusammen. Für die Rückkehr bleiben
Build `11717` und `/opt/netgrid/private-access-11717` erhalten.
Die zugehörigen Archive mit SHA-256-Prüfsummen liegen unter
`/home/ubuntu/netgrid-packages/`.

Vor einem Wechsel den Abschluss aller offenen Partien und das Ende
aktiver Spielverbindungen abwarten. Bei freien Diensten die Zugangsschicht
der Zielversion installieren, die nginx-Konfiguration prüfen und
`current` atomar auf das zugehörige Release umstellen. Beide NETGRID-Dienste
neu starten und nginx neu laden. Anschließend die Buildkennung beider
Dienste, HTTPS und die Zugriffssperren prüfen. Bei einem Fehler den
vorherigen Stand für Anwendung und Zugangsschicht gemeinsam aktivieren.
Die Datenbank und die Konfiguration der Dienstkonten bleiben erhalten.

### Betrieb prüfen

```bash
systemctl is-enabled nginx netgrid-web netgrid-server
systemctl is-active nginx netgrid-web netgrid-server
sudo nginx -t -c /etc/netgrid/nginx.conf
sudo curl -fsS --cacert /etc/netgrid/loopback.crt https://127.0.0.1:18443/health
sudo openssl x509 -in /etc/netgrid/loopback.crt -noout -dates -fingerprint -sha256
ss -ltn
```

Der Healthcheck muss `private_internet`, die erwartete Buildkennung
und einen betriebsbereiten SQLite-Speicher melden. Nach einem Update
auch den Browser über den Tunnel, ein Kartenbild, die Deckrouten und
`wss://127.0.0.1:18443/ws` prüfen. Bei Zugriffsproblemen die
Loopback-Bindung beibehalten.

### Anmeldung und Einladungen

Die Dateien in `scripts/linux/private-access/` gehören auf dem VPS nach
`/opt/netgrid/private-access/`. Die dortige `nginx.conf` wird als
`/etc/netgrid/nginx.conf` eingesetzt. Vor dem Neuladen mit
`sudo nginx -t -c /etc/netgrid/nginx.conf` prüfen. Nur die private
Loopback-Origin ist konfiguriert. Die internen Dienste benötigen diese
Zugangsschicht. Sie bleiben auf Loopback und dürfen nicht direkt
weitergeleitet werden.

Ohne Sitzung zeigt die Startseite die Anmeldung. Auch die Annahme eines
Einladungs- oder Rücksetzcodes und der reduzierte Healthcheck für den
Starter sind ohne Sitzung erreichbar. nginx prüft die Sitzung über
`/api/account/session` vor der Spieloberfläche, den Spieldaten und dem
WebSocket-Upgrade. Die Anwendung prüft weiterhin Rollen, CSRF und
Matchberechtigungen. Die gemeinsame Gastbibliothek, Wartung und
`ai-decision-debug` bleiben am Proxy gesperrt. Die Anmeldung lädt das
NETGRID-Logo und die vorhandene Startgrafik über eigene Bildpfade.

Ab Build `11721` ersetzt eine erfolgreiche Passwortanmeldung im Profil
`private_internet` die bisherigen Sitzungen desselben Spielerkontos.
Eine falsche Eingabe lässt bestehende Sitzungen unverändert. Tabs im selben
Browserprofil teilen sich das Cookie. Die Abmeldung im Profil führt zur
Anmeldeseite und benachrichtigt andere Tabs. Offene Seiten prüfen die
Sitzung auch bei Fokus und alle 15 Sekunden. Hintergrundtabs können
durch den Browser verzögert werden.

Der Spielserver bindet WebSockets beim Aufbau an eine Kontositzung.
Er prüft diese vor eingehenden Nachrichten, bei einem Widerruf und alle
15 Sekunden. Ein Widerruf schließt betroffene Verbindungen mit Code 4001.
Die Anmeldung allein setzt eine Partie am neuen Gerät nicht fort. Vor einer
Öffnung für weitere Spieler die Trennung zweier Spielerkonten einschließlich
Decks, Match und Reconnect separat prüfen. Der lokale Windows-Start
behält seinen bisherigen Kontomodus.

Unter **Account → Administration → Account einladen** Anmeldenamen und
Anzeigenamen reservieren und **Einladungslink erzeugen** wählen. Nur an
die beabsichtigte Person geben. Der Link enthält den Code. Die erste
erfolgreiche Einlösung legt das Passwort fest und aktiviert ein normales
Spielerkonto. Die Gültigkeit beträgt standardmäßig 72 Stunden. Der Code
weist den Besitz des Links nach. Weitergabe vor dem Einlösen ist möglich.

Die Adresse `127.0.0.1` verweist auf den jeweiligen Rechner. Ein
Einladungslink vom privaten Starter vermittelt daher keinen Netzwerkzugang.
Keine SSH-Administrationsdaten weitergeben. Vor einer externen Einladung
braucht es einen getrennten privaten Zugangsweg oder eine ausdrücklich
freigegebene gemeinsame HTTPS-Origin mit passender Proxy-Konfiguration.
Die Spieleranmeldung bleibt auch dort erforderlich.

### Spielerdaten sichern und zurückspielen

Die Windows-Aufgabe **NETGRID - Spielerdaten in privates OneDrive** läuft um
20 Uhr und zwei Minuten nach der Benutzeranmeldung. Sie benötigt das
angemeldete Windows-Konto mit SSH-Agent, eine Verbindung zum VPS und den
privaten OneDrive-Client. Der Browser und der Spieltunnel müssen nicht
laufen. Nach einem Fehler versucht die Aufgabe es bis zu fünfmal im
Abstand von 20 Minuten erneut. Beim ersten erfolgreichen Lauf eines Tages
entsteht eine Datei. Weitere Läufe prüfen die jüngste Sicherung des Tages.
Mit `Spielersicherung.ps1 -Jetzt` entsteht eine zusätzliche Sicherung mit
Uhrzeit im Dateinamen. Es gibt keine automatische Löschung. Eine versäumte Sicherung kann nur
den Stand zum nächsten erfolgreichen Abruf enthalten.

- Ziel ist `%OneDriveConsumer%\Backups\NETGRID\VPS-Spieler\Spieler-JJJJ-MM-TT.ngbak`.
- Die Windows-Dateien liegen unter `%LOCALAPPDATA%\NETGRID\VPS`.
  `Spielersicherung.ps1` ruft `spielerbackup.py` mit Python 3.11 und
  `cryptography` auf. `Spielersicherung.status` und die Aufgabenplanung
  zeigen das letzte lokale Ergebnis. Den OneDrive-Synchronisierungsstatus
  getrennt prüfen.
- Der Export liest das SQLite-Schema 13 in einer Transaktion und baut im
  Arbeitsspeicher eine neue Datenbank aus fünf Tabellen auf. Sie enthält
  bestehende Passwortkonten samt Rollen, Passwortprüfwerten, persönlichen
  Decks, Start- und Oberflächeneinstellungen. Ausstehende Einladungen,
  gelöschte Datensätze, Sitzungen, Reset-Codes, Gastdecks, Spielergebnisse,
  Partien, Replays und Debugdaten sind ausgeschlossen.
- Die Dateien verwenden AES-256-GCM. Der zufällige Schlüssel liegt lokal in
  `Spielerbackup.dpapi`, geschützt für das Windows-Benutzerkonto. Für einen
  neuen PC den separat im Passwortmanager gesicherten Schlüssel verwenden.
  Weder der Schlüssel noch eine entschlüsselte Datenbank gehören in OneDrive.

Das Werkzeug [spielerbackup.py](../../scripts/linux/player-backup/spielerbackup.py)
liest den Wiederherstellungsschlüssel bei `verify` und `restore` verdeckt
vom Terminal. Zum Prüfen genügt die Sicherungsdatei. `verify` prüft auch
die referenzielle Integrität und vergleicht eine Rücksicherung im Speicher
mit allen gesicherten Zeilen.

```powershell
python -I -B .\spielerbackup.py verify "D:\Sicherung\Spieler-JJJJ-MM-TT.ngbak"
python -I -B .\spielerbackup.py restore "D:\Sicherung\Spieler-JJJJ-MM-TT.ngbak" --target "D:\Offline\netgrid.sqlite"
```

Eine echte Rücksicherung ausschließlich offline in eine frisch durch den
passenden NETGRID-Build initialisierte leere Datenbank vornehmen. Das
Werkzeug verweigert ein belegtes Ziel. Vor Inbetriebnahme Kontoanmeldung,
Decks und Einstellungen prüfen. Eine neue Anmeldung ist erforderlich.
Der Spielerdatenexport ersetzt keine Systemsicherung des VPS.
