---
activityId: act-2026-12-06-corp-agenda-risk-05-native-verification
status: in_progress
kind: fix
area: ai
priority: high
primaryAgent: release-implementation-agent
requiresImplementation: true
createdAt: 2026-12-06
startedAt: 2026-12-06
completedAt:
branch: codex/corp-agenda-risk-20261206
claimOwner: corp-agenda-risk-20261206-root-8f1c
releaseTarget: V1 private KI – situationsabhängiges Agenda-Risiko
blockedBy:
  - act-2026-12-06-corp-agenda-risk-04-turn-comparison
resultArtifacts: []
checks: []
---

# P5 – Risikoentscheidungen nativ abnehmen und Verträge abschließen

## Ziel

Die paketübergreifende Abnahmematrix belegt flexibles, legal finanziertes
Scoreverhalten und seine relevanten Gegenfälle. Gute Einzelentscheidungen
werden nicht als gemessener allgemeiner Spielstärkegewinn ausgegeben.

## Kontext und Quellen

- [Vollständige Abnahmematrix und Integrationsregeln](../corp-agenda-risk-implementation-plan.md)
- packages/ai/src/corp/score/ und dortige native Regressionen aus P1 bis P4
- packages/ai/src/corp/score/score-flood-multi-remote-exposure.real-engine.test.ts
- packages/ai/src/corp/score/protected-last-click-matchpoint-install.test.ts
- packages/ai/src/corp/score/protected-terminal-progress.native.test.ts
- docs/runbooks/maintenance-control-plane.md

## Scope

- Gemeinsame native Matrix über Installationsbeginn, Defense-Rez, Gegnerzug,
  Fortsetzung und tatsächliche Wertung vervollständigen. Jede Zwischenaktion
  stammt aus frisch abgeleiteten LegalActions und wird durch applyAction angewandt.
- Kostenknappheit, mehrere verbleibende HQ-Agenden, Multiaccess, kombinierte
  terminale Angriffe, öffentliche Breakervorbereitung und geänderte Quellen prüfen.
- Durch denselben side-sicheren Input bei unterschiedlichen verdeckten
  Runnerhänden Datenunabhängigkeit prüfen; Replay und StateHash vergleichen.
- Historischen Corp-Prüffall match_0c6031cf6b8baaba D86 bei verfügbarer
  capture-fähiger API-Provenance als Kontrollpunkt aufnehmen. Keine SQLite-
  oder rekonstruierte Zustandsersatzquelle verwenden. Bei API-Lücke den
  historischen Kontrollpunkt konkret als offen melden; native Leitfälle
  können unabhängig davon den neuen allgemeinen Vertrag belegen.
- Aktuelle Corp- und Zugplanverträge nachziehen, historische Ausnahmen auf
  widersprüchliche Schichtzahlannahmen prüfen und nicht mehr genutzte lokale
  Heuristikpfade samt aktiven Verweisen entfernen.

## Nicht im Scope

- Neue Metaserie, allgemeiner KI-Benchmark, Browserarbeit, Serverneustart,
  Datenmigration, Änderungen historischer Matchdaten oder automatischer Versand.
- Historisches D86 zwingend zum Agendaeinbau bringen oder Gegnerinformationen
  aus späteren Events für die frühere Entscheidung benutzen.

## Akzeptanzkriterien

- [ ] Alle Fälle der gemeinsamen Matrix sind einem real ausgeführten Test oder einer präzisen offenen Quellenlücke zugeordnet.
- [ ] Native Positiv- und Gegenfälle belegen Plan, Step, Route, Executor, Parent, Action-ID und StateVersion bis zum Ergebnis.
- [ ] Fehlende oder veraltete Pflichtfakten führen zu strukturierter Diagnose ohne Fallbackaction.
- [ ] Side-Safety, deterministisches Replay und StateHash sind geprüft.
- [ ] Fokussierte Tests und durch tatsächlich geänderte Verträge erforderliche Typ-/Strukturgates sind grün oder unabhängige Fehler getrennt belegt.
- [ ] Aktuelle Architekturverträge beschreiben das tatsächliche Verhalten; Spielstärkezuwachs bleibt ohne zusätzliche Messung offen.
- [ ] Saubere Paketcommits sind lokal integriert; fremde Änderungen bleiben erhalten, eigener Worktree und vollständig gemergter Branch sind geprüft aufgeräumt.

## Umsetzungshinweise

Nicht alle Corp-Tests als Diagnoseersatz starten. Die engste thematische
Auswahl folgt den tatsächlich geänderten Pfaden und der Matrix. Breite Gates
erst am bewussten Integrationspunkt nach Projektvertrag bestimmen.
Ein erneuter echter Matchanalysebericht gehört lokal nach docs/Berichte/;
Registry und Backup dann über den vorhandenen Nachweisprozess aktualisieren.
Reine native Featuretests werden nicht als neue Partien in die Registry eingetragen.

Lokaler Paketcommit: test(ai): verify contextual agenda risk decisions.
Nach Übertragung gültiger Regeln und Ergebnisnachweise die erledigten
Activities und den aktiven Umsetzungsplan nach Referenzprüfung entfernen.

## Ergebnisnotiz

Geplant, wartet auf P4.
