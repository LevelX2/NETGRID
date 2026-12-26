# Start des Chronik-Reworks

Nach dem gewünschten Release in einem neuen Codex-Chat im Projekt NETGRID den folgenden Text vollständig einfügen. Der Start legt den dann aktuellen lokalen main als Basis fest. Falls genau ein bestimmter Release-Commit gemeint ist, diesen im Auftrag ausdrücklich als Basis nennen.

```text
/Goal Setze den gesamten NETGRID-Chronik-Rework in einem fortlaufenden Zielauftrag bis zur geprüften Gesamtabnahme um. Lege dafür ein persistentes Goal an, falls noch keines für diesen Auftrag aktiv ist.

Lies zuerst docs/architecture/localization/chronik-rework/Umsetzungsplan.md, das dort verlinkte Projektblatt und alle drei Reviews. Nutze den Skill paketprozess-worktree-goal und die aktuellen NETGRID-Projektregeln.

Ich beauftrage CHR-01 bis CHR-15 einschließlich aller für die vollständige Chronik nötigen Teilpakete. Arbeite direkt in genau einem eigenen Worktree auf codex/chronik-rework ab dem beim Start aktuellen lokalen main. Übernimm dort gezielt die passenden Produktänderungen aus DOT-005 D samt Vorstufen. Entscheide technische Details anhand der Gegenproben und Reviews selbst.

Setze nach jedem fachlichen Schritt und jedem Teilpaket einen neuen unabhängigen, rein lesenden Subagenten als Reviewer ein. Prüfe Befunde, behebe bestätigte Mängel und lasse die geänderte Fassung nachprüfen. Teste gezielt, committe jedes abgenommene Paket lokal und sichere den Fortschritt. Arbeite ohne Zwischenfreigaben weiter, bis alle Pfade abgedeckt und das unabhängige Abschlussreview bestanden sind. Bei einem echten Blocker zuerst unabhängige Arbeiten fortsetzen.

Kein Merge nach main, kein Push, keine PR-Änderung, keine Dot-Aufträge, keine großen Test- oder CI-Läufe, kein Release oder Deployment. Erhalte Worktree und Branch zur späteren Übernahme.
```

Der [Umsetzungsplan](Umsetzungsplan.md), das [Projektblatt](Projektblatt.md), die drei Reviews und die [Fortschrittsvorlage](Fortschritt-Vorlage.md) sind Teil der Projektdokumentation. Erst der ausdrückliche Auftrag im neuen Chat startet den Lauf.
