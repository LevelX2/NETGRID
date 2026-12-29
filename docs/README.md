# NETGRID-Dokumentation

Stand 27.12.2026

`docs/` enthält ausschließlich die aktuell relevante Projektdokumentation.
Historische Arbeitsstände, abgeschlossene Releasepakete und Reviews bleiben
über die Git-Historie zugänglich, soweit sie versioniert waren.

## Engine und Spieler

Die technischen Grundlagen von Project Lion sind in zwei Dokumenten beschrieben.

- [Spielerisolation – was Mensch und KI sehen und entscheiden dürfen](architecture/engine/player-contract.md)
- [Stapelverarbeitung – wie die Engine unterbrochene Aktionen fortsetzt](architecture/engine/execution-stack.md)

## Technische Leitfäden

Den [aktuellen Stand und die nächsten Entscheidungen](codex/CODEX_STATUS.md)
ergänzen fünf englische Leitfäden.

| Thema | Inhalt |
| --- | --- |
| [Oberfläche, Karten und Tooltips](architecture/localization/translatable-ui.md) | Sprachwahl, sichtbare Informationen, Aktionsmenüs und Decknamen |
| [Deckbau und Decklabor](architecture/deck-library/deckbuilding.md) | Deckzweck, Kosten, Erfolgsbeobachtung und Vergleich |
| [Chrysalid Matrix und Repeat Intrusion Patterns](runbooks/imported-expansion-cards.md) | Quellen, Kartenkennungen, Regelauslegung und [Galerie](set-design/expansion-gallery.md) |
| [Maintenance Window · Wartungsfenster](set-design/sets/maintenance-window/brief.md) | Setidee, Spielmechaniken, Grenzen und Bildsprache |
| [Kartenbildverwaltung](architecture/card-images/README.md) | Bildquellen, Produktion und [Paketverwaltung](architecture/card-images/netgrid-asset-management.md) einschließlich Wiederherstellung |

## Aktive Projekte

- [First Blood – Strategische Deckanalyse](architecture/deck-library/projekt-first-blood-phase-2.md)
  beschreibt Fähigkeiten, Partner und Engpässe der eigenen Deckliste.
- [Chronik-Rework](architecture/localization/chronik-rework/Projektblatt.md)
  beschreibt die geplante gemeinsame Darstellung für Live-Spiel und Replay.
- [Projekt Meister – Oldboy Bot und Maestro Bot](architecture/ai/projekt-meister.md)
  bündelt die gemeinsame Corp-Planung, die Weiterentwicklung von Maestro
  und die noch offenen Fragen zur Spielstärke.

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

Paarungs-, Metaserien- und Selbstspielberichte sowie zugehörige Korrekturberichte liegen lokal unter `docs/Berichte/`. Für große generierte Rohdaten gelten die jeweiligen Runbooks.

## Current-State-Regel

Ein Dokument bleibt im Arbeitsbaum, wenn es heute mindestens eine konkrete Funktion besitzt:

- aktueller Architektur- oder Schnittstellenvertrag;
- aktive Requirement, Roadmap, Gate- oder Releasegrundlage;
- aktuelle Entscheidungs- oder Removal-Condition-Evidence;
- aktive Quelle oder Runbook;
- offenes oder laufendes Arbeitspaket.

Abgeschlossene Prozess-, Implementierungs-, Audit-, Benchmark-, Replay-, Trace-, Zwischenstands- und Migrationsartefakte werden nach Referenzprüfung entfernt, sobald ihr aktueller Erkenntniswert in führenden Dokumenten, Code, Tests oder Gates steckt. Sie werden nicht vorsorglich in einen Archivordner verschoben.

Führende Retention-Entscheidung: `docs/decisions/docs-retention-current-state-policy-2026-07-08.md`.
