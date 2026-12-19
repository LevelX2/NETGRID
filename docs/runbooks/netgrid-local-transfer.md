# NETGRID-Rechnerwechsel und lokale Nicht-Git-Daten

Stand: 2026-06-09

## Zweck

Dieses Runbook beschreibt den Transfer eines lokalen NETGRID-Entwicklungsstands auf einen anderen Rechner. GitHub bleibt die Quelle für versionierte Repository-Daten. Private, lokale und bewusst nicht versionierte Dateien werden separat in ein lokales Transferarchiv gepackt.

Für abgegrenzte Entwicklungsaufträge auf einem Cloud-Rechner gilt
[Cloud-Entwicklung](cloud-development.md). Das hier beschriebene vollständige
Transferarchiv enthält auch Secrets und private Originalscans und ist dafür
kein geeigneter Standardweg.

## Enthaltene lokale Daten

Das Export-Script `scripts/export-local-transfer.ps1` sammelt kuratiert:

- `AGENTS.local.md`, falls vorhanden.
- `.env` und `.env.*`, außer `.env.example`.
- ein validiertes SQLite-Storage-Backup über `corepack pnpm storage:backup`.
- persönliche bearbeitbare Decks aus `%APPDATA%\NetGrid\Decks` oder `NETGRID_DECK_LIBRARY_PATH`.
- `data/local/`.
- `data/local-assets/`.
- `docs/source/PrivateScans/`.

Nicht enthalten sind `node_modules/`, `.next/`, Build-Artefakte, Testreports, Logs, `data/runtime/logs/`, pnpm-Store und sonstige Caches.

## Export auf dem Quellrechner

Vorher sicherstellen, dass der versionierte Stand in Git sauber und nach GitHub gepusht ist:

```powershell
cd C:\Projekte\NETGRID
git status --short --branch
git push origin main
```

Dann das lokale Transferarchiv erzeugen:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\export-local-transfer.ps1
```

Das Script stoppt standardmäßig lokale NETGRID-Prozesse, erzeugt ein SQLite-Backup und schreibt das Archiv nach:

```text
data/runtime/transfer-packages/netgrid-local-transfer-YYYYMMDD-HHMMSS.zip
```

Dieses Archiv ist privat zu behandeln. Es kann Decks, private Scans, SQLite-Backups und lokale Secrets aus `.env` enthalten. Nicht nach GitHub hochladen.

## Import auf dem Zielrechner

Zuerst das Repository aus GitHub herstellen und Abhängigkeiten installieren:

```powershell
git clone https://github.com/LevelX2/NETGRID.git C:\Projekte\NETGRID
cd C:\Projekte\NETGRID
corepack enable
corepack pnpm install
```

Dann das Transferarchiv importieren:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\import-local-transfer.ps1 -ArchivePath "D:\Transfer\netgrid-local-transfer-YYYYMMDD-HHMMSS.zip"
```

Danach prüfen und starten:

```powershell
corepack pnpm storage:inspect
corepack pnpm typecheck
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
```

## IP-Wechsel beim lokalen Entwicklungsstart

`scripts/start-netgrid.ps1` prüft vor Wiederverwendung eines erreichbaren
Servers dessen Freigabe für die aktuelle Browser-Origin. Ein erreichbarer
Webclient muss außerdem die aktuelle Serveradresse im HTML ausliefern.
Dieselben Prüfungen gelten vor dem abschließenden Öffnen des Browsers.
Bei einer alten LAN-Freigabe erklärt ein Dialog den anstehenden Neustart.
Nach **OK** setzt derselbe reguläre Startlauf `RestartServer` und `RestartWeb`
und führt die vorhandenen Stopp-, Start- und Bereitschaftsprüfungen aus.
Bei ausschließlich veralteter Webbindung wird nur der Webclient neu gestartet.
Zielseite und Servermodus bleiben erhalten. Ein manueller Shell-Aufruf ist
nicht erforderlich. **Abbrechen** oder Schließen des Dialogs beendet den
Startversuch ohne den angekündigten Neustart. Der Dialog weist darauf hin,
dass beim Serverneustart laufende Verbindungen getrennt werden.

Anschließend bereits offene Browserseiten neu laden. Der Startweg für den
installierten LAN-Betrieb ist im
[Windows-Produktvertrag](../architecture/windows/windows-installer-product-contract.md#netzwerkprüfung-beim-launcherstart)
beschrieben; dort wird eine eindeutige neue Adresse beim Prozessstart in die
Laufzeitkonfiguration übernommen.

## Build-Wechsel beim lokalen Entwicklungsstart

Bei jedem Aufruf von `scripts/start-netgrid.ps1` vergleicht der Starter die
unter `/health` gemeldete Produktversion, Buildnummer und Commitkennung des
laufenden Servers mit der Kennung im HTML des Webclients. Bei abweichender
oder fehlender Webkennung startet er den Webclient automatisch neu. Das
gilt auch für den normalen Aufruf ohne `-RestartWeb`, nachdem der Server
bereits auf einen anderen Build gewechselt hat. Stimmen die Kennungen
überein, kann der laufende Webclient weiterverwendet werden.

Vor der Browserfreigabe liest der Starter den aktuellen Git-Stand erneut.
Wechselt etwa `main` zwischen Server- und Webstart, vergleicht er beide
Buildkennungen mit dem neuen Stand. Er startet nur die jeweils veralteten
Dienste erneut. Das gilt auch, wenn beide Dienste noch dieselbe alte Version
melden. Das Startfenster nennt die betroffenen Dienste. Der Abgleich während
des Starts erfordert keinen weiteren Klick. Die Bestätigung vor dem
ursprünglichen Neustart eines bereits laufenden alten Servers bleibt erhalten.

Nach jeder Aktualisierung werden LAN, Zielseite, Browserfreigabe und die drei
Versionen erneut geprüft. Bei anhaltender Abweichung endet der Start nach
zwei automatischen Aktualisierungen mit allen drei Kennungen. Für einen
abweichenden Server gilt `startup_checkout_build_mismatch`, für einen
abweichenden Webclient `startup_build_mismatch`. Fehlende Buildkennungen
oder eine ungültige Browserbindung lösen keine Wiederholung dieser
Abschlussprüfung aus. Der Browser öffnet sich nur bei übereinstimmenden
Versionen und gültiger Verbindung.

Server, Webclient und Releasebuild lesen das Commitdatum mit
`git log -1 --format=%cI HEAD`. Diese reine Metadatenabfrage bleibt auch bei
Zusammenführungscommits mit vielen Elternständen schnell; `git show` kann
dabei unnötige Mergevergleiche auslösen und den Start blockieren.
Fehlt die Buildkennung, meldet der Starter
`startup_server_build_unavailable` auch dann, wenn der lokale Server erst
nach Ablauf der LAN-Bereitschaftsprüfung antwortet. Ein lokal antwortender
Prozess allein begründet keinen Hinweis auf eine störende alte Instanz.

## Gebündelter lokaler Spielserver

Beim normalen Serverstart baut `scripts/build-local-server.mjs` aus
`apps/server/src/index.ts` ein neues JavaScript-Modul. Der Spielserver und
sein KI-Worker laden beide `apps/server/dist/local-server.mjs`. Der Starter
wartet weiterhin auf die KI-Bereitschaft. Die native Bildbibliothek `sharp`
wird aus dem Paket `@netgrid/card-images` geladen. Arbeitsverzeichnis des
Servers bleibt `apps/server`. Benötigt werden Node 24 und die installierten
Workspace-Abhängigkeiten.

Jeder tatsächliche Serverneustart bündelt die aktuellen lokalen Quellen neu,
auch bei unveränderter Commitkennung. Für Änderungen am laufenden Server
`scripts/start-netgrid.ps1 -RestartServer` verwenden. Der Watch-Modus behält
den TypeScript-Start mit Dateiüberwachung bei. Der Windows-Releasebuild
bleibt ein eigener Ablauf.

Das generierte Modul liegt im ignorierten `dist`-Ordner. Schlägt das
Bündeln fehl, bricht der Start ab. Das letzte Modul wird in diesem Fall
nicht ausgeführt. Das [Protokollverzeichnis](netgrid-cleanup.md#builds-caches-und-diagnoseausgaben)
ist unter `diagnostics` in der Ausgabe von `node scripts/netgrid-work.mjs dev`
zu finden. Ohne konfigurierten Arbeitsordner gilt `%TEMP%\netgrid`.
In `server.log` steht die Buildzeit
(`local_server_built ms=…`) oder der Fehler (`local_server_build_failed`).

## Bereitschaft beim lokalen Entwicklungsstart

Ein eigenes Startfenster zeigt die aktuelle Phase und die gesamte Laufzeit,
bei Start, Neustart, Watch und Maintenance. Die Desktop-Verknüpfungen starten
PowerShell im normalen Fenster. Der gemeinsame Starter wartet vor dem ersten
Bereitschaftstest auf das sichtbare Statusfenster. Die Meldungen
stehen zusätzlich in der Konsole und mit Zeitstempel in `launcher.log` im selben Protokollverzeichnis.
Der Starter wartet für Spielserver und Webclient jeweils bis zu 180 Sekunden.
Etwa alle 30 Sekunden zeigt er die Wartezeit für den aktuellen Dienst an.
An der Zeitgrenze sendet er eine letzte Anfrage an dieselbe Adresse. Das gilt
auch, wenn die vorherige Anfrage die Frist überschritten hat. Die Zielseite
behält zehn Sekunden Prüffrist. Einzelne HTTP-Anfragen können jeweils bis zu
vier Sekunden zusätzlich dauern. Antwortet ein Dienst früher, geht es sofort
weiter. Beendet sich ein vom Starter gestarteter Prozess vorzeitig, meldet
der Starter den Exitcode und beendet die Wartephase.

Eine Antwort über Loopback dient bei fehlender LAN-Bereitschaft nur der
Diagnose. Vor dem Öffnen des Browsers müssen Server, Webclient und Checkout
denselben Build melden und die Browser-Origin sowie die Serverbindung stimmen.

## Neustart des Webclients

`scripts/start-netgrid.ps1 -RestartWeb` beendet vor dem erneuten Start den
gesamten Webprozessbaum auf dem reservierten Hauptport 3100. Dazu gehören
auch verbliebene `cmd.exe`-Starter ohne Listener: Nach einem abgebrochenen
Batch können sie auf „Batchvorgang abbrechen?“ warten und `web.log` weiter
zum Schreiben sperren. Nur den Listener zu beenden reicht dann nicht;
der neue Prozess kann seine Logumleitung nicht öffnen und startet nicht.
Worktree-Webclients auf anderen Ports bleiben unberührt.

## Hinweise

- Die SQLite-Runtime ist nicht mergebar. Für einen Rechnerwechsel ist ein einmaliger Transfer sinnvoll; parallele Runtime-Fortschritte auf zwei Rechnern sollten nicht zusammengeführt werden.
- Persönliche bearbeitbare Decks liegen nicht in `data/decks/`, sondern in der lokalen Datei-Deckbibliothek. `data/decks/` enthält versionierte Demo-, Template- und Snapshot-Daten und kommt über Git.
- Match-Snapshots bereits gestarteter Matches liegen in SQLite und werden über `storage:backup` beziehungsweise `storage:restore` übertragen.
- Das Import-Script erstellt vor Überschreiben vorhandener Zielpfade ein lokales Sicherungsverzeichnis unter `data/runtime/transfer-restore-backups/`, sofern `-SkipExistingBackup` nicht gesetzt ist.
