# Geprüfte lokale NETGRID-Bereinigung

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

Die 14 Prüfgruppen wurden unter Windows PowerShell 5.1 und PowerShell 7.6
ausgeführt. Sie decken Vorschau und Löschung, Pfadgrenzen, veränderte Dateien,
uncommittete und ignorierte Arbeit, geteilte Abhängigkeiten, Kartenbildbindungen,
Branchschutz sowie die Berichtsauswahl und gesicherte Restpunkte ab.

Nach vollständiger Ausführung wird die einmalige Prüfliste erneut bewertet
und als erledigte Aufgabe entfernt, sobald sie keine aktuelle Funktion mehr
hat. Für neue Kandidaten ist eine neue Inhalts- und Referenzprüfung erforderlich.
