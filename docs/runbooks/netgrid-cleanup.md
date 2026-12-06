# Geprüfte lokale NETGRID-Bereinigung

## Wiederverwendbare Bestandsaufnahme

`scripts/cleanup-netgrid-workspace.ps1` erfasst den Hauptcheckout, alle aktuell
registrierten NETGRID-Worktrees, deren ignorierte Build-/Testausgaben und
temporäre Arbeitsdateien. Es berücksichtigt außerdem direkte `netgrid`- und
`netgrid-*`-Einträge im aktuellen Benutzer-TEMP sowie Einträge unter
`%LOCALAPPDATA%/NETGRID/tmp`, `workspace-cleanup` und `retired-worktrees`.
Andere Projekte werden im Benutzer-TEMP nicht durchsucht. Nicht registrierte
NETGRID-Unterverzeichnisse in den erkannten Codex-Worktree-Verzeichnissen
erscheinen als geschützte Prüffälle.

Ohne `-Execute` wird nichts gelöscht. Die vollständige Übersicht steht in
`%LOCALAPPDATA%/NETGRID/workspace-cleanup/inventory/plan.csv`; die zugehörige
JSON-Prüfliste liegt als `plan.json` daneben. Die Konsole zeigt die Anzahl
aller Fälle und höchstens 15 bereite Einträge. Neue Bestandsaufnahmen ersetzen
diese beiden Übersichten. `-PlanPath` erlaubt eine andere Ablage außerhalb der
Löschkandidaten; beim Ausführen muss derselbe Pfad angegeben werden.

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

Standardmäßig bleiben innerhalb der letzten drei Tage veränderte Dateien und
kürzlich verwendete Worktrees geschützt. `-MinimumAgeDays` ändert diese Frist
bei der Bestandsaufnahme; Alter allein macht einen Eintrag nicht löschbar.
Die Ausführung verwendet die in der Prüfliste festgelegte Frist.
SHA-256 bindet Inhalt und Dateibestand einschließlich Änderungszeiten.
Vor jeder Löschung werden Kandidatenbereich, Prozessbezüge, aktuelle Verweise
aus versionierter und neuer Arbeit in `main` sowie der gebundene Stand erneut
geprüft. Ein geänderter Stand wird mit Diagnose übersprungen.

Worktrees müssen sauber und vollständig in `main` integriert sein. Unbekannte
ignorierte Zusatzdateien, Berichte, Runtime-Daten, Git-Sperren, verschachtelte
Worktrees oder eingehende Abhängigkeitslinks verhindern die Entfernung.
Entfernt wird ausschließlich über `git worktree remove` ohne Force; lokale
und entfernte Branches bleiben erhalten. Verzeichnisreste werden ausgewiesen.
`node_modules` wird weder pauschal gelöscht noch durchlaufen, um Dateien zu
entfernen. Die separate, lesende Linkprüfung verwendet den gemeinsamen
Helper des bisherigen Bereinigungswerkzeugs.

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
Verbliebene Worktree-Verzeichnisse benötigen eine eigene Inhaltsprüfung und
gebundene Prüfliste. Diese kann einzeln geprüfte `node_modules`-Junctions mit
festem Ziel enthalten. Nur der Link wird entfernt; sein Ziel wird weder
durchlaufen noch verändert. Eingehende Abhängigkeitslinks anderer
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
`-IncludeBranches` die Löschung der geprüften Branches. Es gelten weiterhin
Ancestor-Prüfung, unveränderter Commit, mindestens drei Tage seit der letzten
protokollierten Git-Nutzung, kein ausgecheckter Worktree und kein Upstream.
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
