---
activityId: act-2026-12-06-corp-agenda-risk-03-defense-setup
status: done
kind: fix
area: ai
priority: high
primaryAgent: release-implementation-agent
requiresImplementation: true
createdAt: 2026-12-06
startedAt: 2026-12-06
completedAt: 2026-12-06
branch: codex/corp-agenda-risk-20261206
claimOwner: corp-agenda-risk-20261206-root-8f1c
releaseTarget: V1 private KI – situationsabhängiges Agenda-Risiko
blockedBy:
  - act-2026-12-06-corp-agenda-risk-02-admission
resultArtifacts:
  - packages/ai/src/corp/score/agenda-remote-preparation.native.test.ts
  - packages/ai/src/corp/score/corp-score-defense-continuity.ts
  - docs/architecture/ai/corp-agenda-risk-projection.md
checks:
  - 'Native Aufbaufolge und angrenzende Kontinuität: 9 Tests grün'
  - 'Native Aufbaufolge mit zusätzlichen Source-/Route-Bindungen: grün'
  - 'AI-Typecheck grün'
  - 'git diff --check'
---

# P3 – Konkreten Rush-Schutz aus HQ bis zur Agenda fortsetzen

## Ziel

Agenda und wirksames ICE in HQ erzeugen eine finanzierbare Scorekampagne,
deren aktueller Defense-Aufbaukopf in einen neuen oder bestehenden Remote führt.

## Kontext und Quellen

- [Gemeinsamer Umsetzungsplan und Ownergrenzen](../corp-agenda-risk-implementation-plan.md)
- packages/ai/src/corp/defense/corp-defense-turn-planning.ts
- packages/ai/src/corp/defense/corp-central-defense-allocation.ts
- packages/ai/src/corp/defense/corp-server-protection-reserve.ts
- packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts
- packages/ai/src/corp/score/score-discovery.ts
- packages/ai/src/runtime/corp-funded-score-protection.ts

## Scope

- Score veröffentlicht den konkreten Bedarf für Agenda, Frist und Ziel;
  Defense bewertet aktuelle ICE-Install-Varianten gegen ihre alternative
  Verwendung für HQ, R&D und bestehende exponierte Ziele.
- Genau einen legalen Aufbaukopf mit vollständiger Installations-, Post-Install-
  Rez- und Fort-Runquote zulassen. Gesamte Score- und nötige Zentralreserven
  sowie die verbleibende Zeit bis zum Abschluss berücksichtigen.
- new_remote nach dem tatsächlichen Engine-Event an die reale Remote-ID
  binden. Bedarf, Scoreparent und Executor-Lease erhalten, anschließend
  Agenda-Installation aus frischen LegalActions materialisieren.
- Erkennen, wann ein vorhandener geschützter Ein-ICE-Remote bereits genügt;
  kein zweites ICE nur zur Erfüllung einer historischen Reifezahl anfordern.

## Nicht im Scope

- Automatisches Verschieben installierter HQ-ICE, erfundene zukünftige
  Action-IDs oder eine zweite ICE-Auswahl im Score-/Remote-Owner.
- Beliebige neue Remotes ohne konkrete Agenda und ohne gebundenen Bedarf.

## Akzeptanzkriterien

- [x] Native Folge: ICE aus HQ installieren, tatsächlichen Remote binden, Agenda einbauen, nötigen Rez durch Defense ausführen und rechtzeitig werten.
- [x] Die Wirkung desselben ICE an HQ und am Remote wird mit den nach dem Präfix verbleibenden Agenden verglichen.
- [x] Der letzte finanzierbare Schutz einer anderen unmittelbar bedrohten Agenda wird nicht doppelt für die neue Linie beansprucht.
- [x] Fehlt eine legale Verschiebeaktion, bleibt bereits installiertes HQ-ICE an seinem Ort.
- [x] Installation, Rez und Entwicklungen teilen Bank und Frist korrekt; rein gestagter Schutz wird nicht als finanziert ausgegeben.
- [x] parentInstanceId, Need, Provider, reale Ziel-ID und StateVersion bleiben über die Beobachtungsgrenze erhalten.

## Umsetzungshinweise

Bestehenden Score-Support und vorhandene On-Demand-Remote-Bindung erweitern.
Die aktuelle Zuglinie benötigt keinen erfundenen Agenda-Head, bevor das Fort
existiert; sie benötigt einen belegten Defense-Head desselben Parents.
Native Regression: corp/score/agenda-remote-preparation.native.test.ts.
Direkter Gegencheck: corp/score/protected-fort-score-handoff.native.test.ts.

Lokaler Paketcommit: feat(ai): preserve agenda rush setup through defense.
Danach [P4](act-2026-12-06-corp-agenda-risk-04-turn-comparison.md).

## Ergebnisnotiz

Vorhandenen produktiven Defense-Provider verwendet und dessen Zielbindung berichtigt: Ursprüngliche Projektidentität bleibt beim Übergang new_remote zur realen Fort-ID erhalten, auch nach Agendaeinbau und Runner-Responses. Die Agendaquelle wird nicht mehr aus einem dedupeKey hergeleitet. Bestehende Kampagnen liefern nur die Identität; Zulassung, Mittel und Quotes werden neu geprüft. Native Folge hält dasselbe Score-Root bis zur Wertung, nutzt ein Hand-ICE trotz legaler HQ-Alternative und erhält das bereits installierte HQ-ICE. Die zusätzliche Gewichtung offener HQ-/Remote-Risiken folgt in P4.
