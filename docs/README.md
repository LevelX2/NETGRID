# NETGRID-Dokumentation

Stand: 2026-12-26

`docs/` enthält ausschließlich den aktuell relevanten Dokumentationsstand des Projekts. Historische Arbeitsstände, abgeschlossene Releasepakete und Reviews werden nicht zusätzlich im Arbeitsbaum archiviert; dafür reicht die Git-Historie.

## Aktive Projekte

- [Project Lion 2 – Unterbrochene Spielaktionen zuverlässig fortsetzen](architecture/engine/project-lion-2.md)
  dokumentiert die lokal integrierte Markerfolge beim Run-Beginn und die Teilabnahme LION-18a.
- [Project Lion – Kapselung und Ausführungsstapel der Engine](architecture/engine/project-lion.md)
  dokumentiert die abgeschlossenen Schritte bis LION-11 und ihre Abnahme.
- [Projekt Meister – Bessere Entscheidungen für die Corp-KI](architecture/ai/projekt-meister.md)
  legt die Schritte und Abnahmekriterien für Diagnose, Planwahl und Spielstärkenvergleich fest.

## Bereiche

- [Vollständige Spoilerlisten der sechs Sets](spoiler/README.md) mit Regeltexten, Kartenwerten, Spielbarkeit und Quellen.
- [Quellen](source/README.md) mit historischen Spoilern, Regelreferenzen und weiteren Primärquellen.
- `activities/`: operatives Arbeitsboard für offene und laufende kleine Pakete. `done/` ist nur ein kurzlebiger Abschluss-Slot, kein Archiv.
- `architecture/`: aktuelle releaseübergreifende Architektur-, Vertrags- und Schichtdokumente.
- `decisions/`: dauerhafte Projekt-, Produkt-, Git- und Dokumentationsentscheidungen.
- `runbooks/`: wiederholbare lokale Betriebs-, Diagnose- und Wartungsabläufe.
- `codex/`: kompakter technischer Current-State-Einstieg.
- `ui-designsets/`: aktuelle Branding-Referenzen; historische UI-Mockups sind entfernt.
- `derived/`: reiner Übergangsbereich; hier sollen keine neuen Dokumente entstehen.

## Release- und Review-Evidence

Releasepläne, Final Reviews, Audits, Benchmarks und Migrationsnachweise bleiben nur so lange im Arbeitsbaum, wie sie eine aktuelle Steuerungs-, Gate- oder Vertragsfunktion besitzen. Nach Abschluss und Rückführung des Ergebnisses in Code, Tests, Architektur, Entscheidung oder Status werden sie entfernt.

Neue größere Release- oder Migrationsvorhaben dürfen für ihre Laufzeit einen expliziten Plan erhalten. Ein dauerhaftes Releasearchiv oder eine parallele Statuschronik wird daraus nicht aufgebaut.

Große generierte Rohreports und lokale Analyseausgaben gehören nach `data/local/` oder werden reproduzierbar neu erzeugt.

## Current-State-Regel

Ein Dokument bleibt im Arbeitsbaum, wenn es heute mindestens eine konkrete Funktion besitzt:

- aktueller Architektur- oder Schnittstellenvertrag;
- aktive Requirement, Roadmap, Gate- oder Releasegrundlage;
- aktuelle Entscheidungs- oder Removal-Condition-Evidence;
- aktive Quelle oder Runbook;
- offenes oder laufendes Arbeitspaket.

Abgeschlossene Prozess-, Implementierungs-, Audit-, Benchmark-, Replay-, Trace-, Zwischenstands- und Migrationsartefakte werden nach Referenzprüfung entfernt, sobald ihr aktueller Erkenntniswert in führenden Dokumenten, Code, Tests oder Gates steckt. Sie werden nicht vorsorglich in einen Archivordner verschoben.

Führende Retention-Entscheidung: `docs/decisions/docs-retention-current-state-policy-2026-07-08.md`.
