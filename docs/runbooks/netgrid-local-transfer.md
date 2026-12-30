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

Die [private Dokumentation](../decisions/documentation-structure.md#private-dokumentation)
unter `docs/local/` ist separat zu sichern und beim Rechnerwechsel aus der
geprüften lokalen Kopie wiederherzustellen. Sie fehlt im Transferarchiv.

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

Zuerst das Repository aus GitHub herstellen und Abhängigkeiten installieren.
Für den vollständigen Rechnerwechsel gilt weiterhin der vollständige Checkout;
für einen neuen Arbeitsrechner mit gezieltem Datenbedarf steht zusätzlich der
[Partial Clone mit Profilen](#neuer-partial-clone-mit-profilen) zur Verfügung.
Ein Partial Clone ersetzt weder dieses private Transferarchiv noch eine
Offline-Sicherung von Git-Objekten.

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
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
```

Für zusätzliche [TypeScript-Prüfungen](testing.md#typescript-prüfungen)
gelten die projektweiten Testregeln.

## Neuer Partial Clone mit Profilen

Nur in einem **neuen, noch nicht vorhandenen Zielverzeichnis** beginnen.
Dieser Weg ändert weder den bisherigen Hauptcheckout noch vorhandene Worktrees.
Vorher Node und Git (mit Partial Clone und Sparse Checkout) bereitstellen.
Die führende Profilauswahl ist `scripts/netgrid-worktree.mjs`: der lesende
Modus `rules` gibt exakt dieselben Muster wie die Worktree-Anlage aus. Er
braucht keine Codex-Thread-ID, schreibt nichts und setzt keine Git-Konfiguration.
Er steht ab dem Commit zur Verfügung, der diese Anleitung einführt. Für
ältere Stände die Profilquelle von diesem eingeführten Commit ausdrücklich
binden; keine eigenen Musterlisten nachbauen.

In PowerShell (für die Erstübertragung aus einem erreichbaren Repository):

```powershell
$Ziel = 'C:\Projekte\NETGRID-partial'
if (Test-Path -LiteralPath $Ziel) { throw 'Ziel existiert bereits' }
git clone --filter=blob:none --no-checkout --single-branch --branch main --no-tags https://github.com/LevelX2/NETGRID.git $Ziel
if ($LASTEXITCODE -ne 0) { throw 'Partial Clone fehlgeschlagen' }
Set-Location -LiteralPath $Ziel
$Basis = git rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Basis fehlt' }
$ProfilBasis = $Basis
function Get-ProfileRules([string] $Profil) {
    $Quelle = git show "${ProfilBasis}:scripts/netgrid-worktree.mjs"
    if ($LASTEXITCODE -ne 0) { throw 'Profilquelle fehlt' }
    $Regeln = $Quelle | node --input-type=module - rules $Profil
    if ($LASTEXITCODE -ne 0 -or -not $Regeln) { throw 'Profilregeln fehlen' }
    $Regeln
}
$Regeln = Get-ProfileRules standard
$Regeln | git sparse-checkout set --no-cone --no-sparse-index --stdin
if ($LASTEXITCODE -ne 0) { throw 'Standard-Profil nicht gesetzt' }
# Jetzt erst die ausgewählten Dateien des bereits gebundenen HEAD auschecken.
git read-tree -mu HEAD
if ($LASTEXITCODE -ne 0) { throw 'Checkout fehlgeschlagen' }
git rev-parse HEAD
git rev-parse --is-shallow-repository
git rev-list --count HEAD
git status --short
git sparse-checkout list
```

Das Ergebnis muss dieselbe Commitkennung und dieselbe Commitanzahl wie der
vollständige Referenzcheckout an **diesem Commit** liefern und
`is-shallow-repository=false` zeigen. `--single-branch --no-tags` spart
weitere Referenzen, aber nicht die für die Buildnummer maßgebliche
`main`-Abstammung. Nicht mit `--depth` oder `--shallow-since` kombinieren.
Bei einem alten Vergleichscommit die Basis der Referenz und des neuen Klons
explizit gleichsetzen; eine andere HEAD-Kennung ist kein Größenvergleich.
Für einen normalen neuen Main-Checkout ist `git read-tree -mu HEAD` der
erste Checkout im gewählten Profil. Bei einem älteren Vergleichscommit
nach dem Setzen des Profils stattdessen `git switch --detach <Commit>`
verwenden. Vor dem Lesen der Regeln `$ProfilBasis` auf den ausdrücklich
gebundenen Commit mit der gemeinsamen `rules`-Schnittstelle setzen, falls der
Vergleichscommit diese noch nicht kennt. Keine historische oder fremde
Arbeitskopie umstellen.

### Bildspeicher und Offline-Arbeit

Die aktiven Kartenbilder und Produktionsquellen kommen aus den fest
gebundenen Releases. Auch ein vollständiger Clone enthält sie im aktuellen
Arbeitsbaum nicht. Nach der Installation der Abhängigkeiten im Ziel
`corepack pnpm assets:prepare web` für das Spiel oder
`corepack pnpm assets:prepare full` für beide Bestände ausführen.
Für die Produktion vor Änderungen `corepack pnpm assets:prepare draft` wählen.
Vor einem Offline-Umzug die benötigten ZIPs und Indizes aus dem
[gemeinsamen Cache](card-asset-workspaces.md) mitnehmen und den erneuten
Bezug ohne Netz prüfen. Rechnergebundene Konfigurationen nicht kopieren.

### Profile ergänzen

`Standard` enthält Code, die Manifeste und Dokumentation; Bilder und
KI-Checkpoints gemäß [Worktree-Profilvertrag](netgrid-cleanup.md#worktree-profile)
fehlen bewusst. Vor jeder Erweiterung die Commitkennung, das bestehende
Profil (`git sparse-checkout list`) und `git status --short` prüfen.
Nur in einer sauberen Arbeitskopie ohne ausstehende Änderungen fortfahren.
Keine Auswahl verkleinern; `AI` und `Web` zusammen benötigen `Full`.
Im neuen Partial Clone von `Standard` zu `Web`:

```powershell
$Regeln = Get-ProfileRules web
$Regeln | git sparse-checkout set --no-cone --no-sparse-index --stdin
if ($LASTEXITCODE -ne 0) { throw 'Web-Profil fehlgeschlagen' }
git sparse-checkout list
git rev-parse --is-shallow-repository
git rev-list --count HEAD
git status --short
```

Für KI-Checkpoint-Arbeit statt Web aus Standard `Get-ProfileRules ai`
verwenden. Für Bildproduktion, Studio, Prüfungen aller Originaldateien oder
kombinierten AI-/Web-Bedarf aus der sauberen Arbeitskopie auf Full ergänzen:

```powershell
$Regeln = Get-ProfileRules full
$Regeln | git sparse-checkout set --no-cone --no-sparse-index --stdin
if ($LASTEXITCODE -ne 0) { throw 'Full-Profil fehlgeschlagen' }
git rev-parse --is-shallow-repository
git rev-list --count HEAD
git status --short
```

Erst danach alle für die konkrete Arbeit benötigten Paketabhängigkeiten und
Werkzeuge bereitstellen und die betroffenen Prüfungen starten. Die Auswahl
nennt vorhandene Dateien, nicht erlaubte Änderungen an Regeln, Bildern oder
externen Daten. **Verknüpfte Codex-Worktrees** erweitern weiterhin über den
bestehenden eigentümergebundenen `new-netgrid-worktree.ps1`-Weg und nicht
über diese manuelle Anleitung für einen eigenständigen Klon.

### Messung und Offline-Bedarf

Die Größe der gespeicherten `*.pack`-Dateien nach jedem Schritt erfassen:

```powershell
$PackBytes = (Get-ChildItem -LiteralPath .git/objects/pack -Filter '*.pack' -File | Measure-Object Length -Sum).Sum
$Materialisiert = @(git ls-files -t | Where-Object { $_ -like 'H *' }).Count
[pscustomobject]@{ PackBytes = $PackBytes; Materialisiert = $Materialisiert }
```

Diese Messung direkt nach `git clone` (vor dem Lesen des Profilskripts),
nach dem Lesen der Profilquelle, nach Setzen der Regeln und nach jeder
Materialisierung ausführen. Für vorhandene Dateien zusätzlich einen
Existenzabgleich mit `git ls-files -t` vornehmen, damit ein manuell
gelöschter Arbeitsdateipfad nicht fälschlich mitgezählt wird. Die Differenz der
Packgrößen ist weder die exakte Netzwerkübertragung noch die gesamte
Datenträgerbelegung (Indexdateien, Arbeitsdateien und ältere Pakete zählen
separat). Bei einem stabilen Profil nicht unterstellen, dass alle Git-Blobs
vor Ort vorhanden sind. `Full` lässt historische Bildverzeichnisse teilweise aus.
Ältere Dateiobjekte, andere Referenzen, private Quellen, pnpm-Pakete und
externe Werkzeuge werden dadurch nicht vollständig offline verfügbar.
Der Promisor-Remote (`git config --get remote.origin.promisor`) lädt
fehlende Objekte bei Bedarf; für Offline-Arbeit die konkret benötigten
aktuellen und historischen Inhalte **vor** dem Trennen der Verbindung
nachladen und die tatsächlichen lokalen Prüfungen durchführen. Eine
fehlende historische Datei lässt sich in neuerem Git ohne Nachladen z. B.
mit `git --no-lazy-fetch cat-file -e <Commit>:<Datei>` erkennen. Vollständige
Offline-Historienarbeit erfordert einen vollständig materialisierten
Git-Objektbestand bzw. eine dafür geprüfte separate Sicherung, nicht nur
`Full`. Lokale Secrets, private Originalscans und nicht versionierte Daten
bleiben im separaten Transfer-/Sicherungsweg. Keine Bereinigung ableiten.

**Gemessene Profilprobe (Referenz 24.12.2026, `75aaca6038014f7778385c1ba960843a106392d9`):**
Codex meldete bei einem anonymen GitHub-Klon mit den obigen Klonoptionen
Paketzuwächse je Schritt: Anfang 16.850.830 B, Standard 188.262.394 B,
Web 3.306.960.236 B, Full 3.417.966.527 B. Standard 10.439, Web 16.352,
Full 19.584 Dateien. Web enthielt 5.913 zusätzliche Bilder, deren SHA-256
mit der lokalen Referenz übereinstimmten. Alle Profile hatten 12.937 Commits
und `is-shallow-repository=false`. Das sind lokale Vergleichswerte, keine
Testkonstanten; Git-Packformat, vorhandene Objekte und Serverantworten
beeinflussen die Größen. Eine unabhängige Cloud-Probe am gleichen Commit
mit neuem Standard-Bootstrap ergab 16.852.094 B Initialpakete, 1.930 B
zusätzliche Profilquelle, 0 B zusätzlich beim bloßen Setzen der Regeln,
205.114.520 B kumuliert nach Standard; 10.439 tatsächlich vorhandene
Dateien (532.403.186 logische Arbeitsdateibytes ohne Git), 9.145 ausgelassene
Pfade ohne lokale Datei, 12.937 Commits, nicht shallow. Keine vollständigen
Web-/Full-Bilddownloads in dieser Cloud-Probe, wegen begrenztem Platz;
die native kleine Partial-Clone-Gegenprobe prüft alle drei Profilwechsel,
die unveränderte Historie und weiterhin fehlende historische Blobs mit
`node --test scripts/test-netgrid-partial-clone.mjs`.

## IP-Wechsel beim lokalen Entwicklungsstart

`scripts/start-netgrid.ps1` prüft vor Wiederverwendung eines erreichbaren
Servers dessen Freigabe für die aktuelle Browser-Origin. Ein erreichbarer
Webclient muss außerdem die aktuelle Serveradresse im HTML ausliefern.
Dieselben Prüfungen gelten vor dem abschließenden Öffnen des Browsers.
Bei einer alten LAN-Freigabe erklärt das Startfenster den anstehenden Neustart.
Nach **Neu starten** setzt derselbe reguläre Startlauf `RestartServer` und `RestartWeb`
und führt die vorhandenen Stopp-, Start- und Bereitschaftsprüfungen aus.
Bei ausschließlich veralteter Webbindung wird nur der Webclient neu gestartet.
Zielseite und Servermodus bleiben erhalten. Ein manueller Shell-Aufruf ist
nicht erforderlich. Das Startfenster weist darauf hin, dass beim
Serverneustart laufende Verbindungen getrennt werden.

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

Das kleine Startfenster zeigt bei Start und Neustart die aktuelle Phase und
die bisherige Laufzeit. Die Desktop-Verknüpfungen „NETGRID starten“,
„NETGRID Watch starten“ und „NETGRID Maintenance“ verwenden die Einstellung
„Ausführen“ → „Minimiert“ und die PowerShell-Option `-WindowStyle Hidden`
vor `-File`. So bleibt die Konsole im Hintergrund. Bei abweichendem oder
unbekanntem Serverstand, geänderter LAN-Freigabe oder veralteter Serveradresse
im Webclient vergrößert sich das Startfenster für die Rückfrage. Nach
**Neu starten** zeigt es wieder den Fortschrittsbalken in der ursprünglichen
Fenstergröße. **Abbrechen**, **Esc** oder das Schließen des Fensters beenden
den Startversuch ohne den angekündigten Neustart. Fehlermeldungen erscheinen
weiterhin in eigenen Dialogen.

Der gemeinsame Starter wartet vor dem ersten Bereitschaftstest auf das
sichtbare Startfenster. Er protokolliert die Meldungen mit Zeitstempel in
`launcher.log` im selben Protokollverzeichnis. Beim direkten Aufruf aus
PowerShell sind sie auch in der Konsole zu sehen.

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
