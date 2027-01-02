# Geprüfte lokale NETGRID-Bereinigung

## Automatische Spielbereinigung im Backend

Die Einstellung unter Maintenance → Status → Cleanup gehört zur jeweiligen
Spiel-Datenbank. Sie wird beim ersten Einrichten initialisiert und danach
über „Speichern“ geändert. Der Schalter erscheint, sobald der Server die
gespeicherte Einstellung geliefert hat. Eine beschädigte Richtlinie stoppt
die Bereinigung mit `storage_config_invalid`. Ein fehlender Aktivierungsstatus
im Speicherauftrag führt zu `cleanup_policy_invalid`.

Der Server prüft in `local`, `private_lan` und `private_internet` beim Start
und stündlich die gespeicherte Richtlinie. Die Aufbewahrung zählt ab
`matches.updated_at` in vollen 24-Stunden-Zeiträumen. Erst nach Filterung
nach Zustand, Alter und Schutz gilt das eingestellte Limit, älteste zuerst.
Automatisch sind nur `cancelled`, `abandoned`, `forfeited` und `finished`
zulässig. Die zugehörigen Replays, Spieljournale und Snapshots entfallen.
Persönliche Statistiken bleiben erhalten.

Bewusst gespeicherte Partien bleiben während ihrer vereinbarten Frist
(standardmäßig 100 Tage) aktiv und sind vom automatischen Cleanup ausgenommen.
Für geschützte Replays gilt weiterhin der Ausschluss, solange
`includeProtected` ausgeschaltet ist.

Bei Partien mit Deckmessung versucht der Server vor der Löschung, die Messung
in der lokalen Registry oder der VPS-Messdatei abzugleichen und bei Bedarf
nachzuholen. Leere, abgebrochene Lobbys und Partien ohne Herkunftsvermerk
sind ausgenommen. Scheitert die Messung, etwa weil sich seit Spielende
die Kartenregeln und damit die Prüfsumme geändert haben, protokolliert der
Server den Fehler unter `deck-performance` und löscht auch diese Partie.
Eine fehlende Messung kann danach aus der Spiel-Datenbank nicht mehr
nachgeholt werden. Die übrigen Messungen laufen weiter. Ein Fehler beim
Löschen selbst setzt die gesamte Löschtransaktion zurück.

Die optionale automatische Komprimierung prüft auch ohne neue Löschungen
erneut, ob alle Partien beendet sind. SQLite führt `VACUUM` ab 1 MiB
freien Seiten aus, wenn mindestens 10 Prozent der Seiten oder 64 MiB frei
sind. Während der Komprimierung kann ein neuer Spielstart warten. Kleinere
freie Bereiche kann SQLite direkt wiederverwenden. Bei einer Prüfung sind
der aktuelle Datenbankpfad, der gespeicherte
Status und der letzte Lauf maßgeblich. Eine Prüfung ohne fällige Partien trägt
`no_matches` ein. Die Spielbereinigung erfasst keine Git-Worktrees.

## Abschluss und integrierte Worktrees

Vor jeder Löschung die ausdrückliche Bestätigung für den betroffenen Umfang
prüfen. Erst nach Wissensrückführung und Referenzprüfung bereinigen. Git hält
die Historie. Aktive Dateien, dynamische Consumer, Gates, lokale Daten und
benötigte Nachweise schützen. Unversionierte oder fremde Arbeit bei Unsicherheit
erhalten. Laufende Server, ihre Builds, private Kartenquellen, Werkzeuge und
Secrets schützen.

Eigene temporäre Screenshots, Videos, Playwright-Traces und vergleichbare
Testausgaben einschließlich aller Kopien auch außerhalb des Worktrees prüfen.
Nur bei einem konkreten fachlichen Bedarf über den Abschluss hinaus um
Aufbewahrung bitten. Dabei die Dateien und den Grund nennen, etwa einen
offenen Darstellungsfehler, der sich nur anhand der Aufnahme nachvollziehen
lässt. Ein Chatlink oder die eigene Einstufung als Nachweis genügt dafür nicht.

Nur ausdrücklich vom Nutzer für diesen Zweck freigegebene Dateien aufbewahren.
Bei `Ende` die übrigen eigenen temporären Ausgaben und Zwischenstände des
Auftrags im bestätigten Umfang entfernen. Fehlt für eine Löschung die
Bestätigung, diese gezielt einholen.

Nach Integration und bei der täglichen Bereinigung beide Worktree-Orte prüfen
(`C:\Users\Lui\.codex\worktrees` und `C:\Projekte\NETGRID-worktrees`).
Nur saubere, integrierte Worktrees entfernen, die zur eigenen Arbeit gehören
oder eindeutig abgeschlossen sind. Zuvor Chats, Sperren, Prozesse, Daten und
Links prüfen. Verschachtelte Worktrees von innen nach außen über Git entfernen.
Danach Abmeldung, Restpfad und pnpm-Links prüfen. Entbehrliche, saubere und
integrierte Arbeitszweige anschließend mit `git branch -d` entfernen.

Bei abgeschlossenen, integrierten KI-Analysen zuerst die Übernahme der
Ergebnisse in die zentrale Evidence-Registry und ihr Backup sowie die lokale
Berichtssicherung unter `docs/Berichte/` prüfen. Registry, Backups, benötigte
Baselines, offene Nachweise und finale Berichte erhalten. Duplikate erst nach
Inhaltsprüfung entfernen. Danach entbehrliche Spiel- und Trace-Exporte,
Registry-JSON-Snapshots und temporäre Baseline-Quellkopien oder -archive
im bestätigten Umfang bereinigen.

Bei einer eigenen Spiel-Datenbank vor dem Entfernen des Worktrees den
[Abgleich der Deckmessung](ai-selfplay-evidence-registry.md#abschluss-eines-lokalen-jobs)
mit dieser Quelle prüfen. Offene Fehler, fehlende Partien oder eine noch
ausstehende private Übergabe erfordern den Erhalt der Quelle. Die zentrale
Registry und `deck-performance.sqlite` auf dem VPS gehören nicht zum
temporären Bestand.

Ergebnis mit der Löschliste abgleichen. Blockierte Reste vor Abschluss an
die zentrale Liste für die tägliche Nachprüfung übergeben. Schutzgrenzen und
abgelehnte Freigaben bleiben wirksam. Referenzen und Diff prüfen, entfernte
Dateien und gewonnene Regeln knapp nennen. Tests nur bei betroffenen
ausführbaren Quellen, Fixtures, Consumern oder deren Verträgen ausführen.

## Direktes Löschen unter Windows

1. Vor dem Löschen den absoluten Zielpfad auflösen und Bereich, Eigentümer,
   Nutzung, Inhalt und Verknüpfungen prüfen. Verborgene Einträge bei Bedarf
   mit `Get-ChildItem -Force` im separaten Leseaufruf erfassen.
2. Den bestätigten Pfad wörtlich in einen eigenen PowerShell-Aufruf
   einsetzen. Für Dateien und leere Ordner lautet der vollständige Befehl
   `Remove-Item -LiteralPath '<geprüfter absoluter Zielpfad>' -ErrorAction Stop`.
   Nur wenn der gesamte geprüfte Verzeichnisbaum entfallen darf, `-Recurse`
   ergänzen. Der Löschbefehl steht allein und verwendet kein
   `-Force`.
3. Das Ergebnis in einem weiteren Aufruf mit
   `Test-Path -LiteralPath '<geprüfter absoluter Zielpfad>' -ErrorAction Stop`
   prüfen. Bei `$false` einen vorhandenen Eintrag für genau dieses Ziel aus der
   Löschliste austragen. Bei einem verbliebenen Rest oder einem Prüffehler den
   Pfad mit dem beobachteten Blocker eintragen oder den vorhandenen Eintrag
   aktualisieren. Einen ebenfalls entbehrlichen Elternordner erst nach
   gesonderter Prüfung auf Leerstand entfernen.

## pnpm-Reste nach der Worktree-Entfernung

1. Nach jedem `git worktree remove` mit `git worktree list --porcelain` die
   Abmeldung und mit `Test-Path -LiteralPath` den zuvor geprüften absoluten
   Worktree-Pfad kontrollieren. Auch ein erfolgreicher Git-Aufruf kann
   pnpm-Verknüpfungen zurücklassen. Die Werkzeugmeldung
   `removed_with_remainders` löst dieselbe Prüfung aus.
2. Ist der Worktree abgemeldet und der Pfad noch vorhanden, prüfen, dass er
   selbst ein gewöhnliches Verzeichnis ist. Auch verborgene Einträge erfassen,
   ohne Junctions oder symbolischen Links zu folgen. Für jeden pnpm-Link in oder
   an `node_modules` das gespeicherte Ziel normalisieren. Relative Ziele
   vom Elternverzeichnis des Links aus auflösen. Auch bei inzwischen fehlenden
   Zielen anhand der Pfadkomponenten prüfen, ob sie im ehemaligen Worktree liegen.
   Eingehende Abhängigkeitslinks anderer Arbeitsbereiche mitprüfen.
3. Zeigt ein pnpm-Link in einen anderen Worktree, dessen Git-Abmeldung und
   das Fehlen des ehemaligen Worktree-Verzeichnisses und des Linkziels prüfen.
   Gehört der Link zu einem entbehrlichen Rest, für den keine laufende Nutzung
   oder eingehende Abhängigkeit festgestellt wurde, seinen Eintrag einzeln mit
   `Remove-Item -LiteralPath '<geprüfter absoluter Linkpfad>' -ErrorAction Stop`
   ohne `-Force` entfernen. Anschließend das Elternverzeichnis auflisten und
   prüfen, ob der Linkeintrag verschwunden ist. `Test-Path` kann bei einem
   verwaisten Link bereits vor dem Löschen `$false` liefern.
4. Besteht der verbleibende Baum ausschließlich aus Verzeichnissen und
   internen pnpm-Verknüpfungen und verweist kein anderer Arbeitsbereich darauf,
   den Rest bis zum ehemaligen Worktree-Pfad im selben Arbeitsgang entfernen.
   Dafür gilt [direktes Löschen unter Windows](#direktes-löschen-unter-windows) mit
   `Remove-Item -LiteralPath` ohne `-Force`. Anschließend das Fehlen des
   Worktree-Pfads prüfen und die Löschliste abgleichen.
5. Bei regulären Dateien, vorhandenen externen oder unklaren Linkzielen sowie
   eingehenden Verknüpfungen anderer Arbeitsbereiche den Rest gesondert prüfen.
   Bleibt ein nachweislich entbehrlicher Link oder Restordner blockiert, seinen
   absoluten Pfad und den konkreten Blocker in
   `data/local/workspace-cleanup/pending-deletions.txt` eintragen oder den
   vorhandenen Eintrag aktualisieren.

## Codex-Ablehnung vor dem Prozessstart

`CreateProcess ... Rejected(... blocked by policy)` bezeichnet eine
Befehlsablehnung vor der Ausführung. Daraus folgt keine Diagnose einer
Windows-Dateisperre, fehlender Dateirechte oder einer Defender-Blockierung.

Codex stuft unter Windows `Remove-Item` und seine Löschaliase mit `-Force`
als gefährliche Befehle ein; `-Recurse` ist dafür nicht erforderlich. Der
[Windows-Checker und seine Gegenfälle](https://github.com/openai/codex/blob/cf8dc497b7ccf4fa6c78287ec471bebd935e51e6/codex-rs/shell-command/src/command_safety/windows_dangerous_commands.rs#L291)
belegen auch die unterschiedliche Behandlung ohne `-Force`.
Bei `approval_policy = "never"` wird aus diesem Prüfbedarf eine Ablehnung
statt einer Rückfrage. Diese Prüfung liegt vor der gewöhnlichen
Sandboxfreigabe; Vollzugriff hebt sie nicht auf. Den Ablauf führt die
[Befehlsentscheidung](https://github.com/openai/codex/blob/cf8dc497b7ccf4fa6c78287ec471bebd935e51e6/codex-rs/core/src/exec_policy.rs#L891).

Diese Meldung allein belegt kein modellgestütztes Auto-review. Das
[dokumentierte Auto-review](https://learn.chatgpt.com/docs/sandboxing/auto-review)
benötigt interaktive Freigaben und den entsprechenden Reviewer. Bei der
Diagnose effektive Chatberechtigungen, Befehlsregeln und den konkreten
Aufruf prüfen; eine zusätzliche Nutzerfreigabe im Chat verändert nicht
automatisch die technische Freigabepolicy.

Eine Löschung mit `-Force` setzt einen konkreten Bedarf und die Freigabe
für diesen Fall voraus.

## Wiederverwendbare Bestandsaufnahme

`scripts/cleanup-netgrid-workspace.ps1` erfasst den Hauptcheckout, alle aktuell
registrierten NETGRID-Worktrees, deren ignorierte Build-/Testausgaben und
temporäre Arbeitsdateien. Es berücksichtigt außerdem direkte `netgrid`- und
`netgrid-*`-Einträge im aktuellen Benutzer-TEMP sowie Einträge unter
`%LOCALAPPDATA%/NETGRID/tmp`, `workspace-cleanup` und `retired-worktrees`.
Andere Projekte werden im Benutzer-TEMP nicht durchsucht. Nicht registrierte
NETGRID-Unterverzeichnisse im Codex-Standardordner (auch nach Abmeldung
des letzten Worktrees), in weiteren registrierten Codex-Worktree-Verzeichnissen
und nicht registrierte direkte Unterordner von `C:/Projekte/NETGRID-worktrees`
erscheinen als geschützte Prüffälle. Ein solcher Ordner ist kein Nachweis
eines noch bestehenden Git-Worktrees: Nach einer Git-Entfernung können
Abhängigkeitslinks und leere Verzeichnisse zurückbleiben. Diese Reste werden
nach Inhalts-, Prozess- und Verwendungsprüfung einschließlich eingehender
Abhängigkeitslinks gebunden entfernt; Linkziele bleiben erhalten.

Ohne `-Execute` wird nichts gelöscht. Die vollständige Übersicht steht in
`%LOCALAPPDATA%/NETGRID/workspace-cleanup/inventory/plan.csv`; die zugehörige
JSON-Prüfliste liegt als `plan.json` daneben. Die Konsole zeigt die Anzahl
aller Fälle und höchstens 15 bereite Einträge. Neue Bestandsaufnahmen ersetzen
diese beiden Übersichten. `-PlanPath` erlaubt eine andere Ablage außerhalb der
Löschkandidaten; beim Ausführen muss derselbe Pfad angegeben werden.

Ausdrückliche Löschvormerkungen abgeschlossener NETGRID-Aufträge
(KI-Testpflege und Studio-Kartenabschluss) liegen
zusätzlich unter `%LOCALAPPDATA%/NETGRID/workspace-cleanup/inventory/ai-test-remnants.json`.
Die Vormerkungen sind auch in `plan.json` und `plan.csv`
eingetragen. Die zusätzliche Liste erhält den Auftrag über eine neue
Bestandsaufnahme hinaus; sie wird vor der tatsächlichen Bereinigung manuell
mit der aktuellen Übersicht abgeglichen und nach erledigter Löschung gepflegt.

```powershell
# Liste erzeugen und öffnen:
& C:\Projekte\NETGRID\scripts\cleanup-netgrid-workspace.ps1
Invoke-Item "$env:LOCALAPPDATA\NETGRID\workspace-cleanup\inventory\plan.csv"

# Alle bereiten Build-/Testausgaben zunächst nur probeweise löschen:
& C:\Projekte\NETGRID\scripts\cleanup-netgrid-workspace.ps1 -Execute -AllReady -WhatIf

# Dieselbe Auswahl tatsächlich löschen:
& C:\Projekte\NETGRID\scripts\cleanup-netgrid-workspace.ps1 -Execute -AllReady

# Einzelne IDs aus der Liste auswählen, auch bei Worktrees:
& C:\Projekte\NETGRID\scripts\cleanup-netgrid-workspace.ps1 -Execute -Id 'B-0123456789','W-0123456789' -WhatIf

# Unklare temporäre Inhalte nach eigener Inhalts-/Verwendungsprüfung auswählen:
& C:\Projekte\NETGRID\scripts\cleanup-netgrid-workspace.ps1 -Execute -Id 'T-0123456789' -ReviewConfirmed
```

Die Beispiel-IDs sind durch tatsächliche IDs aus der Übersicht zu ersetzen.
`ready` bedeutet technisch löschbar, `review` verlangt eine eigene Prüfung von
Inhalt und aktuellem Bedarf, `blocked` nennt einen konkreten Schutzgrund.
`-AllReady` umfasst ausschließlich neu erzeugbare Build-/Testausgaben.
Worktrees erfordern einzelne IDs; ihre Auswahl bestätigt, dass sie nicht mehr
gebraucht werden. `-ReviewConfirmed` bestätigt für ausgewählte temporäre
Inhalte, dass ihre Verwendung geprüft ist und benötigte Ergebnisse bereits
gesichert sind. Es gibt keinen Schalter zum Übergehen geschützter Einträge.

### Aktive oder pausierte Arbeit ausdrücklich schützen

Prozessbezüge, offene Änderungen und fehlende Integration schützen laufende
Arbeit technisch. Sie erkennen aber keinen weiterhin benötigten, gerade
pausierten Auftrag, dessen Worktree sauber aussieht. Die Bereinigung liest
deshalb zusätzlich `data/local/workspace-cleanup/protected-paths.json` im
primären Checkout. Diese lokale Datei wird nicht versioniert. Jeder Eintrag
enthält einen absoluten `path` und einen konkreten `reason`, optional die
zugehörige `ownerThreadId`:

```json
{
  "schemaVersion": 1,
  "paths": [
    {
      "path": "C:/Users/Lui/.codex/worktrees/mein-aktiver-auftrag/NETGRID",
      "reason": "Auftrag läuft weiter; Worktree und Arbeitsdateien werden benötigt."
    }
  ]
}
```

Der Schutz umfasst den ganzen Teilbaum, seine Build-/Test-/Tempdateien und
übergeordnete Löschkandidaten, die ihn mit entfernen würden. Er hat kein
Ablaufdatum und wird vor jedem Löschschritt erneut eingelesen. Auch eine vor
der Registrierung erzeugte Prüfliste kann ihn nicht übergehen. Defekte oder
unlesbare Schutzdateien brechen die Bestandsaufnahme sichtbar ab; eine noch
nicht angelegte Datei bedeutet, dass keine manuellen Ausnahmen registriert sind.
Die Datei wird nach dem tatsächlichen Abschluss des Auftrags gezielt gepflegt;
ein fehlender Prozess oder hohes Alter hebt den Schutz nicht auf.

Bereits vorhandene `git worktree lock`-Sperren schützen ebenfalls den gesamten
Arbeitsbereich einschließlich seiner Build- und Tempdateien. Für die drei am
06.12.2026 geprüften aktiven Chats wurden nur Cleanup-Ausnahmen eingetragen:
Studio einschließlich Produktionscheckouts und Integrationswerkzeugen,
klassische Spielformate einschließlich Baseline sowie der aktuelle
Wartungsfenster-Kartennachtest. Die laufenden Jobs erhalten keine zusätzlichen
Git-Sperren, damit ihre eigene Integration und ihr reguläres Aufräumen
weiter funktionieren. Das Werkzeug ruft die Codex-App nicht selbst auf;
neue oder verschobene aktive Arbeitsbereiche werden in der Schutzdatei ergänzt.

Standardmäßig bleiben innerhalb der letzten drei Tage veränderte Dateien und
kürzlich verwendete Worktrees geschützt. `-MinimumAgeDays` ändert diese Frist
bei der Bestandsaufnahme; Alter allein macht einen Eintrag nicht löschbar.
Die Ausführung verwendet die in der Prüfliste festgelegte Frist.
SHA-256 bindet Inhalt und Dateibestand einschließlich Änderungszeiten.
Vor jeder Löschung werden Kandidatenbereich, Prozessbezüge, aktuelle Verweise
aus versionierter und neuer Arbeit in `main` und dem betroffenen Worktree
sowie der gebundene Stand erneut
geprüft. Ein geänderter Stand wird mit Diagnose übersprungen.

Worktrees müssen sauber und vollständig in `main` integriert sein. Unbekannte
ignorierte Zusatzdateien, Berichte, Runtime-Daten, Git-Sperren, verschachtelte
Worktrees oder eingehende Abhängigkeitslinks verhindern die Entfernung.
Entfernt wird ausschließlich über `git worktree remove` ohne Force; lokale
und entfernte Branches bleiben erhalten. Verzeichnisreste werden ausgewiesen.

Bei einem ausdrücklich beauftragten Quellenabgleich werden Index und
Arbeitskopie getrennt mit dem aktuellen, committeten `main` verglichen.
Abweichende Dateien aus einem früheren Eingabesnapshot sind nicht automatisch
fehlende Produktänderungen: gemeinsame Owner, verschobene native Regressionen,
aktuelle Bildmanifestbindungen und inzwischen behobene Befunde mitprüfen.
Überholte Zwischenstände erst nach dieser Inhaltsprüfung verwerfen. Ein reiner
Historienabgleich bereits übernommener Änderungen muss denselben Git-Baum wie
sein aktueller Main-Eingang ergeben; offene fremde Arbeitsdateien werden vor
und nach der Integration auf Unverändertheit geprüft. Konflikte werden anhand
der jeweiligen Änderungsabsicht aufgelöst, nicht pauschal durch eine Branchseite.

Ein alter, in einem Entwicklungs-Worktree enthaltener Studio-Betriebsbestand
benötigt eine eigene Abschlussprüfung. Sind alle Aufträge abgeschlossen oder
ersetzt, die freigegebenen Karten exakt an die aktuellen CardSpecs gebunden
und ihre benötigten Originalbilder außerhalb des Worktrees hashgeprüft
erhalten, können die nicht mehr benötigten alten Prozessdaten und Caches mit
diesem Worktree entfernt werden. Offene Entwürfe, einzigartige benötigte
Quellen und die dauerhafte aktive Studio-Datenbank bleiben geschützt.

Bei gemeinsamer Auswahl eines Worktrees und seiner Builddateien deckt die
Worktree-Entfernung diese Dateien ab; sie werden nicht vorab einzeln gelöscht.
`node_modules` wird nicht als einzelner Löschkandidat angeboten. Nach der
Git-Entfernung prüft der ausführende Job den ehemaligen Worktree-Pfad auf
[pnpm-Reste](#pnpm-reste-nach-der-worktree-entfernung). Verknüpfungen zwischen
Worktrees erfasst `scripts/lib/netgrid-cleanup-links.mjs`.

Runtime-/SQLite-Daten, Secrets, private Quellen, Registry, Baselines,
Sicherungen und Patchdateien bleiben geschützt. Verknüpfungen werden bei
Artefakten nicht durchlaufen. Prozessschutz beruht auf aktuellen
Windows-Prozesskommandozeilen; eine unbekannte Verwendung lässt sich daraus
nicht ausschließen und ist Teil der eigenen Inhaltsprüfung. Das Skript
stoppt keine Prozesse und verändert keine ACLs. Größen sind logische
Dateigrößen, keine freigegebenen Datenträgerblöcke; nicht sicher ermittelte
Größen und Worktree-Gesamtgrößen bleiben leer.

Das Werkzeug benötigt das vorhandene Git und Node. Die Tests erzeugen eigene
Repositories und temporäre Verzeichnisse; echte Projektdaten bleiben erhalten:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\Projekte\NETGRID\scripts\test-cleanup-netgrid-workspace.ps1
```

## Bereits einzeln geprüfte Bereinigungswelle

Das Werkzeug `scripts/cleanup-netgrid-obsolete.ps1` führt ausschließlich die
konkrete Prüfliste `scripts/cleanup-netgrid-obsolete.plan.json` aus. Ein Aufruf
ohne `-Execute` ist eine Vorschau und verändert keine Projektdaten.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\Projekte\NETGRID\scripts\cleanup-netgrid-obsolete.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\Projekte\NETGRID\scripts\cleanup-netgrid-obsolete.ps1 -Execute -WhatIf
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\Projekte\NETGRID\scripts\cleanup-netgrid-obsolete.ps1 -Execute
```

Die Fassung vom 02.12.2026 enthält 17 abgeschlossene Worktrees mit rund
20,7 GiB Quelldateien ohne Abhängigkeiten, 153 ersetzte eigene Vollkartenbilder
und drei alte Build-/Browser-Testausgaben. Hinzu kommen 17 einzeln geprüfte,
zur Löschung bestätigte Entwicklungs-, Übergabe-, Prüf- und Korrekturberichte.
Die Dateigrößen sind keine Messung tatsächlich freigegebener
Datenträgerblöcke. Die Prüfung geteilter
Abhängigkeiten kann ungefähr eine Minute dauern. Node und Git werden aus
dem vorhandenen NETGRID-Werkzeugbestand verwendet.

Die Worktree-Liste für Node und die Suchmuster für Git werden über eigens
angelegte temporäre Dateien in UTF-8 ohne BOM übergeben. Die Dateien werden
nach dem jeweiligen Aufruf wieder entfernt. Damit beeinflussen weder
`$OutputEncoding` noch die Konsolenkodierungen das JSON oder das erste
Suchmuster. Die Kodierungseinstellungen des Aufrufers bleiben unverändert.

Ergänzende TEMP-Prüflisten berücksichtigen die absichtlich geschützten ACLs
von `netgrid-runtime-config-test-<GUID>`. Bei einzeln gebundenen, unveränderten
und vollständig dateilosen Fixtures darf die Ausführung dem aktuellen
Eigentümer das Löschrecht auf geschützte Unterordner ergänzen. Andere
Eigentümer und explizite Verbote führen zu einer sichtbaren Ablehnung.
Gruppenrechte, Eigentümer, fremde Pfade und echte Runtime-Konfigurationen
werden dafür nicht geändert. Die Vorschau und `-WhatIf` verändern keine ACLs.
Die ACL-Änderung schreibt ausschließlich die DACL über die passende
.NET-Dateisystem-API; `Set-Acl` verlangt bei den eingeschränkten Fixtures unter
Windows PowerShell unnötigerweise `SeSecurityPrivilege`.

Nach einem Teilabbruch werden bereits entfernte Ziele als solche ausgewiesen.
Geänderte Struktur-Fingerprints werden nicht automatisch neu akzeptiert.
Für Reste, die das Skript dieser Bereinigungswelle entfernen soll, wird
die Inhaltsprüfung in einer eigenen Prüfliste festgehalten. Diese kann
einzeln geprüfte `node_modules`-Junctions mit festem Ziel enthalten.
Das Skript entfernt den Linkeintrag und lässt den Zielordner unangetastet.
Eingehende Abhängigkeitslinks anderer
Arbeitsbereiche verhindern die Entfernung auch nach der Git-Abmeldung.
Die Referenzprüfung zusätzlicher Prüflisten übernimmt die ausdrücklich
gebundenen `referenceExceptions` des Hauptwerkzeugs. So zählen die eigene
Löschliste, ihre Werkzeugtests und ihr Runbook nicht als aktive Nutzung der
aufgelisteten Ziele; andere Quellen werden weiterhin geprüft.

Jeder Worktree benötigt weiterhin denselben Branch und Commit, eine saubere
Git-Arbeitskopie, vollständige Integration in `main` und unveränderte,
einzeln gebundene ignorierte Zusatzdateien. Laufende Prozesse, Sperren,
verschachtelte Worktrees und eingehende Abhängigkeitslinks verhindern die
Entfernung. Git entfernt die Worktrees ohne `--force`. Meldet Git Erfolg,
lässt aber Verzeichnisreste zurück, weist das Ergebnis diese ausdrücklich
aus; das Werkzeug löscht solche Reste nicht pauschal.

Alte Vollkartenbilder sind nur löschbar, wenn die geprüfte aktuelle Fassung
weiterhin im Manifest gebunden ist und ihr Dateiinhalt stimmt. Neue Referenzen,
geänderte Dateien, zusätzliche lokale Daten und veränderte Branchstände
werden sichtbar übersprungen. Pfade außerhalb der ausdrücklich gebundenen
Verzeichnisse und Reparse-Points in Artefaktpfaden werden abgewiesen.

Lokale Branches bleiben standardmäßig erhalten. Optional ergänzt
`-IncludeBranches` die Löschung der geprüften Branches ohne Wartefrist.
Der geprüfte Commit muss unverändert und vollständig in `main` enthalten sein.
Der Branch darf in keinem Worktree ausgecheckt sein und keinen Upstream haben.
Ein gleichnamiger Remote-Branch verhindert die Löschung; Remote-Branches
werden nie gelöscht. Diese Option liest die aktuellen Branchköpfe von
`origin` und benötigt dessen Erreichbarkeit.

Die üblichen 40er-Paarungsberichte bleiben erhalten. Die Freigabe vom
02.12.2026 betrifft abgeschlossene Entwicklungs- und Umstellungsberichte,
deren gültige Ergebnisse bereits im aktuellen Stand liegen. Dazu gehören die
Engine-Dateiprüfung vom 24.11., die abgeschlossenen Einzelpartie-Korrekturen
vom 28./29.11. und historische Implementierungsübergaben inzwischen ersetzter
Prototypstände. Sie gibt keine pauschale Löschung des Berichtsordners frei.
Beim Fachreview vom 18.10. bleibt der noch relevante Escape-Punkt als
`docs/activities/inbox/act-2026-12-02-card-menu-escape.md` erhalten. Das Skript
verlangt diese gebundene Sicherung vor der Löschung des Reviews.

Berichte werden nur als einzelne unveränderte Dateien entfernt; die Prüfliste
bindet dafür Quellcheckout, Dateipfad und Inhaltsfingerprint. Ein erkannter
40er-Bericht, ein aktueller Verbraucher, ein veränderter oder wieder
bearbeiteter Quellstand oder eine fehlende Sicherung offener Punkte
verhindert die Löschung. Andere Berichte
bleiben außerhalb dieser Bereinigungswelle. Unklarer Bedarf wird anhand des
konkreten Inhalts mit Lui geklärt.

Registry und Backups, benötigte Vergleichsdaten,
Runtime-/SQLite-Daten, private Kartenquellen, Werkzeuginstallationen und
unbekannte Sicherungen sind nicht pauschal freigegeben. Insbesondere bleiben
die laufende Wartungsfenster-KI-Arbeit und ihr separater Serien-Worktree erhalten.

Die eng begrenzten Werkzeugtests erzeugen eigene kleine Git-Repositories
unter TEMP. Sie prüfen echte Löschungen ausschließlich in diesen Fixtures:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\Projekte\NETGRID\scripts\test-cleanup-netgrid-obsolete.ps1
```

Die 15 Prüfgruppen wurden unter Windows PowerShell 5.1 und PowerShell 7.6
ausgeführt. Sie decken Vorschau und Löschung, Pfadgrenzen, veränderte Dateien,
uncommittete und ignorierte Arbeit, geteilte Abhängigkeiten, Kartenbildbindungen,
Branchschutz sowie die Berichtsauswahl und gesicherte Restpunkte ab. Die
native Übergabe wird auch mit einer BOM-erzeugenden Aufruferkodierung und
allen vier Kombinationen von Konsolenein- und -ausgabe mit beziehungsweise
ohne UTF-8-BOM geprüft. Der aufrufende PowerShell-Prozess behält seine
Einstellungen.

Nach vollständiger Ausführung wird die einmalige Prüfliste erneut bewertet
und als erledigte Aufgabe entfernt, sobald sie keine aktuelle Funktion mehr
hat. Für neue Kandidaten ist eine neue Inhalts- und Referenzprüfung erforderlich.

## Lokale Arbeitsverzeichnisse für Entwicklungsjobs

Der primäre Checkout und alle verknüpften Worktrees lesen den gemeinsamen
Git-Eintrag `netgrid.workRoot` aus der lokalen Repositorykonfiguration.
Der Wert bleibt auf dem Rechner. Er beeinflusst weder andere Klone noch
das Windows-Setup, den Linux-Server oder die globalen TEMP-/TMP-Variablen.

Den vorhandenen absoluten Pfad eines eigenen Arbeitsordners außerhalb
aller Checkouts in PowerShell einmalig setzen. `$Arbeitsordner` steht
für den gewählten lokalen Ordner. Vor einer Änderung die aktuelle
Einstellung mit `git config --local --get netgrid.workRoot` prüfen.

```powershell
git config --local netgrid.workRoot "$Arbeitsordner"
node scripts/netgrid-work.mjs init
node scripts/netgrid-work.mjs check
node scripts/netgrid-work.mjs usage
```

`init` legt fehlende Unterordner an und erhält deren Inhalt.
`check` liest die Zuordnung als JSON und prüft die Verzeichnisse ohne
Schreibvorgang. Ein fehlender oder mehrdeutiger Eintrag, ein fehlendes
Laufwerk, Verknüpfungen und Überschneidungen mit Worktrees führen zum
Abbruch. Ein Wechsel des Eintrags verschiebt keine vorhandenen Daten.

Für einen neuen Job reserviert `node scripts/netgrid-work.mjs create Tests`
ein eigenes Verzeichnis und gibt dessen absoluten Pfad aus. Node-Skripte
können dafür `createJobDirectory("Tests")` aus demselben Modul importieren.
Ein Job behält den zurückgegebenen Pfad für seine gesamte Laufzeit.
Die Bereiche sind `Temp`, `Selfplay`, `Tests`, `Builds`, `Releases`,
`Playwright`, `Diagnostics` und `ImageProcessing`. In `Releases` gehören
nur Zwischenstände der Paketierung.

`workDirectories()` liefert zusätzlich die getrennten Sicherungsziele
`backups.aiEvidence` und `backups.runtime` unter `Backups`. Sie sind
keine Jobverzeichnisse. Eine pauschale Bereinigung des Arbeitsordners
ist unzulässig. Die [Testpfade](testing.md#temporäre-sqlite--und-testpfade) und
[neuen Selbstspielserver](ai-selfplay-evidence-registry.md#neue-isolierte-selbstspielserver)
verwenden diese Zuordnung. Laufende Jobs, bestehende Daten, die zentrale
Registry und vorhandene Sicherungen behalten ihren Platz. Die tägliche
Speicherprüfung berücksichtigt auch den konfigurierten Arbeitsordner.

### Speicherbelegung und Schutz der Sicherungen

`node scripts/netgrid-work.mjs usage` liest die Größen der Dateien unter
den acht Arbeitsbereichen und beiden Sicherungszielen. Es meldet freie
Bytes auf dem Laufwerk, logische Dateigrößen, die Anzahl der Dateien und
übersprungene Verknüpfungen. Während der Aufnahme verschwundene Pfade
werden gezählt. Die Größen sind eine Momentaufnahme. Gemeinsame physische
Blöcke, etwa bei Hardlinks, können mehrfach gezählt werden.

Die JSON-Prüfliste von `scripts/cleanup-netgrid-workspace.ps1` enthält
dieselbe Übersicht unter `workStorage`. In der CSV stehen weiterhin die
einzeln prüfbaren Kandidaten. Der gesamte Sicherungsbereich, Selbstspiele,
Protokolle, dauerhafte Temp-Ordner und Build-Caches bleiben geschützt.
Ausschließlich bekannte einzelne Jobordner unter `Playwright`, `Tests`,
`Releases` und `ImageProcessing` kommen für eine manuelle Prüfung infrage.
Sie gehören nie zu `-AllReady`. Laufende Prozesse, Alter, sensible Inhalte,
Verweise, Schutzlisten und erneute Fingerabdrücke werden wie bei anderen
temporären Dateien geprüft. Auch ein Eintrag mit Status `review` ist keine
Löschfreigabe. Einzellöschungen benötigen eine aktuelle Auswahl per ID,
Inhaltsprüfung und ausdrückliche Bestätigung.

[KI-Sicherungen](ai-selfplay-evidence-registry.md#bericht-und-sicherung) und
[Spielersicherungen](account-alpha-operations.md#backup-und-wiederherstellung)
sind von der Bereinigung ausgeschlossen. Bei der Übernahme älterer Sicherungen
in einen neuen Archivordner die Quellstruktur samt SQLite-Begleitdateien
erhalten. Keine laufende Datenbank kopieren. Für eine aktive Datenbank den
jeweiligen Online-Sicherungsbefehl verwenden. Vor jeder gesondert bestätigten
Entfernung die unveränderte Quelle, die Prüfsummen aller Kopien, die
Lesbarkeit mit SQLite und die Verwendung in Berichten und laufenden Jobs
prüfen. Bei Abweichungen die zusammengehörigen Dateien erhalten.
Bei ausdrücklich freigegebenen vollständigen Berichtsordnern unter
`docs/Berichte/` kann eine Windows-Verzeichnisverknüpfung (Junction) den
bisherigen Pfad erhalten. Als Ziel einen eigenen Ordner unter
`backups.aiEvidence` verwenden. Die Freigabe für eine einzelne SQLite-Datei
umfasst keine weiteren Dateien im selben Ordner. Originalordner nach dem
Kopieren separat auf dem Quelllaufwerk zurückhalten. Für jede Verknüpfung
Ziel, vollständigen relativen Dateibestand und SQLite-Zugriff über den
bisherigen Pfad prüfen. Erst dann die geprüften Originale aus der
Zwischenablage entfernen. Bei der Bereinigung keine Junction verfolgen.
Die Berichte sind nur bei verfügbarem Ziellaufwerk erreichbar.

Die zweite SSD schützt nicht vor Verlust des gesamten Rechners.

### Builds, Caches und Diagnoseausgaben

`node scripts/netgrid-work.mjs dev` legt bei konfiguriertem Arbeitsordner
die wiederverwendbaren Verzeichnisse dieses Checkouts an und zeigt sie an.
Der absolute Checkout-Pfad bestimmt die gemeinsame Kennung. Jeder Worktree
erhält eigene Ordner. Ohne Git-Eintrag gibt der Befehl `{}` aus.

| Bereich               | Verwendung                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Builds/node-…`       | Node-Cache für `corepack pnpm build` und die Prozesse des lokalen Entwicklungsstarts                                               |
| `Builds/webpack-…`    | Webpack-Cache des mit `scripts/start-netgrid.ps1` gestarteten Webclients                                                           |
| `Builds/.ai-shards-…` | Bündel, Manifest und Compile-Cache eines einzelnen KI-Testlaufs                                                                    |
| `Temp/dev-…`          | Temporäre Dateien der Prozesse des Workspace-Builds und des Entwicklungsstarts                                                     |
| `Diagnostics/dev-…`   | Protokolle von Launcher, Spielserver und Webclient, auch beim Stoppen                                                              |
| `Playwright/e2e-…`    | HTML-Bericht und Testergebnisse des E2E-Starters einschließlich Screenshots, Videos und Traces                                     |
| `Releases`            | Temporäre Ordner für die Prüfung des Windows-Releaseoutputs und die Smoke-Tests von Release, Launcher, Ersteinrichtung und Updater |
| `ImageProcessing`     | Zwischenbilder und Snapshot der lokalen Produktion mit `render-chrysalid-matrix-card-assets.mjs`                                   |

Die Entwicklungsprozesse verwenden diese Verzeichnisse ab ihrem nächsten
regulären Start. Die Umgebungsvariablen gelten nur für die gestarteten
Prozesse. Der Starter übergibt Pfade über `cmd.exe`. Arbeitsordner mit
`%` oder `!` im Namen sind dafür ungeeignet.

Im Checkout bleiben das ausführbare Servermodul in `apps/server/dist`
mit seinem Bezug zum Quellbaum und die Next.js-Ausgaben einschließlich
der Turbopack-Dateien. Der Workspace-Build behält seinen bisherigen Bundler.
Installationsmedien, der Linux-Export, die MSI-Extraktion mit kurzer
Pfadvorgabe und die Laufzeitpfade installierter Versionen bleiben unverändert.
Frühere Caches und Protokolle werden weder verschoben noch gelöscht.
Vor einer Bereinigung auch außerhalb der Checkouts die laufenden Prozesse,
benötigten Nachweise und die Freigabe prüfen.

## Worktree-Profile

Für einen neuen eigenständigen Klon mit reduziertem Anfangsabruf gilt die
[Partial-Clone-Anleitung](netgrid-local-transfer.md#neuer-partial-clone-mit-profilen).
Die lesende `rules`-Ausgabe von `scripts/netgrid-worktree.mjs` übernimmt
exakt die hier verwendete Auswahl vor dem ersten Checkout. Bestehende
Hauptcheckouts, vorhandene Worktrees und deren eigentümergebundener
Erweiterungsweg bleiben dabei unverändert. Partial Clone spart zunächst
Git-Objekte, Sparse Checkout die Arbeitsdateien; kein ausgelassener Pfad
ist dadurch ein Löschkandidat. `Full` materialisiert nicht automatisch
alle älteren Dateiobjekte für Offline-Historienarbeit.

Neue Arbeitsbereiche aus dem primären Checkout anlegen. Das Skript benötigt
Node, Git mit `extensions.worktreeConfig=true` im Repository und die
`CODEX_THREAD_ID` des Ursprungschats. Es ändert keine gemeinsame Git-Konfiguration.
Der Name ist ein einzelner Verzeichnisname aus Buchstaben, Ziffern, Bindestrich
und Unterstrich mit Buchstabe oder Ziffer am Anfang.

```powershell
./scripts/new-netgrid-worktree.ps1 -Name decklabor-pruefung
```

Der neue Branch heißt `codex/decklabor-pruefung`. Die Basis ist der lokale
Commit von `main`, alternativ ein mit `-Base` angegebener Branch oder Commit.
Das Skript registriert den Chat nach `git worktree add --no-checkout` und
setzt die Auswahl vor dem ersten Auschecken. Bei einem Abbruch nach der
Anlage den gemeldeten Arbeitsbereich und Branch prüfen. Bestehende Ziele
werden nicht überschrieben.

| `-Profile`           | Einsatz und Umfang                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Standard` (Vorgabe) | Code, Dokumentation und Manifeste. Spart die KI-Checkpoints und Rasterbilder in den drei großen Bildverzeichnissen aus.               |
| `AI`                 | Zusätzlich alle Dateien unter `data/scenarios/ai-decision-checkpoints`, auch für Engine-Tests mit direkten oder dynamischen Importen. |
| `Web`                | UI-Ressourcen und Kartenmanifeste. Spielbilder mit `corepack pnpm assets:prepare web` beziehen.     |
| `Full`               | KI-Checkpoints und Produktionsdateien. `assets:prepare full` für die Prüfung oder `assets:prepare draft` zum Rendern.           |

Die Bildregeln betreffen WebP, PNG, JPG und JPEG unter `data/local-assets`,
`data/card-assets` und `docs/ui-designsets`. Die verwalteten Kartenbilder und ihre Basisillustrationen
liegen außerhalb von Git. Vor dem Bearbeiten dieser Dateien oder vor Tests, die
sie lesen, im neu angelegten Worktree das passende Profil ergänzen.

```powershell
./scripts/new-netgrid-worktree.ps1 -Expand -Profile Web
```

Erweiterungen gelten für das aktuelle Arbeitsverzeichnis des Ursprungschats.
Der Checkout muss sauber sein und die ursprünglichen Profilregeln verwenden.
`AI` und `Web` zusammen ergeben `Full`. Ein kleineres Profil entfernt keine
Dateien. Frühere Worktrees ohne Profil und der Hauptcheckout bleiben außen vor.
Für eine gezielte Prüfung mit einem isolierten Git-Repository unter Windows
`node --test scripts/test-netgrid-worktree.mjs` verwenden.

Neue Worktrees verwenden die Paketquelle automatisch. Der gemeinsame
Bildspeicher gehört zu keinem einzelnen Worktree und bleibt bei dessen
Bereinigung erhalten. Siehe [Bildauswahl](card-asset-workspaces.md).

## Große Selbstspiel-Datenbanken und tägliche Speicherprüfung

Bei der Bestandsaufnahme alle registrierten NETGRID-Worktrees berücksichtigen.
Bei der Übernahme in `main` den Abschluss und die weitere Verwendung prüfen.
Entbehrliche Worktrees nach obiger Prüfung über Git entfernen, anschließend
den integrierten Arbeitszweig mit `git branch -d` löschen. Sperren, aktive
Aufträge und dauerhaft benötigte Produktions-Worktrees bleiben erhalten.
Im gemeinsam genutzten Codex-Stamm nur NETGRID zugeordnete Pfade prüfen.
Auch frühere Worktree-Verzeichnisse prüfen sowie
`%LOCALAPPDATA%\NETGRID\selfplay-jobs`, `selfplay` und `retired-worktrees`.
Abgeschlossene 40er- und 100er-Serien können große Matchdatenbanken und
Registry-JSON-Exporte in ihren eigenen `data/local`- oder Runtime-Verzeichnissen
zurücklassen. Eine Prüfung nur des Hauptcheckouts erfasst diese Bestände nicht.

Bei NTFS-Kompression werden logische Dateigröße und tatsächlich belegter
Speicher getrennt ausgewiesen. `compact.exe /Q <Datei>` liest den
Kompressionsstand. Nicht verwendete Testdatenbanken und Diagnoseexporte lassen
sich nach Prüfung auf aktive Prozesse verlustfrei komprimieren; das ersetzt
keine Prüfung vor einer späteren Löschung. Laufende Datenbanken und die
kanonische Evidence-Registry bleiben dabei unangetastet.

Für die Löschung großer Laufzeitdatenbanken gilt der
[Evidence-Vertrag](ai-selfplay-evidence-registry.md): Ergebnisse in Registry
und Backup, benötigte lokale Berichte und vollständige datenbankfreie
Replay-Nachweise müssen erhalten und geprüft sein. WAL-/SHM-Dateien gehören
zur jeweiligen Datenbank und werden nur zusammen mit deren geprüftem
abgeschlossenem Bestand entfernt. Unklare Studio-Datenbanken sind kein
allgemeiner temporärer Bestand.

Im neuen Worktree hinterlegt `node scripts/register-netgrid-worktree.mjs`
die Codex-Chat-ID in der privaten Git-Verwaltung dieses Checkouts. Eine
abweichende Zuordnung wird abgewiesen. Die Bestandsaufnahme führt
`ownerThreadId` für den Worktree und zugehörige Arbeitsdateien einschließlich
der Trace- und Debugausgaben unter `tmp*` und `output`. Beim Entfernen des
Worktrees über Git entfällt die Zuordnung mit dessen Verwaltungsverzeichnis.

### Offene Löschziele prüfen

Die Bestandsaufnahme läuft ohne `-Execute`. Weder ein Inventarfund noch
die Archivierung eines Chats oder ein Listeneintrag erteilt eine
Löschfreigabe. Vor jeder Entfernung den ausdrücklich bestätigten Umfang,
Herkunft, Inhalt, Pfad, Nutzung, Verweise, Sperren, Links und Nachweisbedarf
prüfen. Bei Zweifeln den Bestand erhalten.

Die lokale Übergabeliste `data/local/workspace-cleanup/pending-deletions.txt`
enthält je Ziel Status, absoluten Pfad, Herkunft, Entbehrlichkeitsgrund,
Blocker und Folgeprüfung. Hinterlegte SHA256-Werte binden einzelne
Hilfsdateien. Veränderte Inhalte und neu belegte Pfade erfordern eine
neue Bewertung. Verzeichnisse erst nach den einzeln gebundenen Dateien
und nur leer entfernen.

Das Ergebnis für jedes Ziel prüfen. Nachweislich entfernte oder bereits
fehlende Ziele austragen. Bei Zugriffsfehlern oder neu belegten Pfaden
den Eintrag offen lassen und Prüfdatum, Blocker und nächste Prüfung
aktualisieren. Die Liste samt Kopf, parallele Ergänzungen, andere offene
Einträge und benötigte Inventare, Quellabgleich- und Replay-Nachweise erhalten.

### Gebundene Einzelentfernung im lokalen Tagesauftrag

Bei einer Übergabe für den täglichen NETGRID-Auftrag die maschinenbezogenen
Vorgaben im Hauptcheckout unter `docs/local/runbooks/netgrid-cleanup.md`
beachten. Den Eintrag beim Abschluss an die ursprüngliche Windows-Identität
binden. Der lokal installierte Stand von `scripts/cleanup-pending-deletions.ps1`
prüft jeweils ein ausdrücklich genanntes Ziel. Der Auftrag vergleicht zuvor
die installierte Version mit der freigegebenen SHA256. Änderungen am Quelltext
aktualisieren weder die Installation noch deren Freigabe.

Die versionierte PowerShell-Datei ist eine Vorlage. Für die lokale Kopie
ausschließlich den wörtlichen Platzhalter `%USERPROFILE%` durch den geprüften
absoluten Windows-Profilpfad ersetzen. UTF-8 ohne BOM und LF verwenden.
Die Vorlage selbst erlaubt keine absoluten Löschziele. Vor dem Einsatz
den erzeugten Stand gegen die lokal hinterlegte SHA256 prüfen.

Bei geeigneten leeren, abgemeldeten Worktree-Resten, leeren temporären
Jobordnern und SHA256-gebundenen temporären Hilfsdateien liefert die Vorschau
mit `-Target` die Identität und einen Prüfwert. Erst nach den vollständigen
Einzelprüfungen im Tagesauftrag denselben Eintrag mit `-Execute -ReviewHash`
verwenden. Der Windows-Aufruf entfernt nur das geprüfte Objekt über sein
offenes Handle. Die gesonderte Ergebnisprüfung und die Pflege der Liste
verbleiben beim Auftrag. Bei einer Ablehnung erhalten. Für andere Fälle
gelten die jeweiligen bisherigen Verfahren.

Gezielte Windows-Prüfung mit `scripts/test-cleanup-pending-deletions.ps1`.
Sie verwendet eine eigene Liste, synthetische Reste und temporäre Pfade.
