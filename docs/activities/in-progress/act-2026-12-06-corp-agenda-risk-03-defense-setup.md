---
activityId: act-2026-12-06-corp-agenda-risk-03-defense-setup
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
  - act-2026-12-06-corp-agenda-risk-02-admission
resultArtifacts: []
checks: []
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

- [ ] Native Folge: ICE aus HQ installieren, tatsächlichen Remote binden, Agenda einbauen, nötigen Rez durch Defense ausführen und rechtzeitig werten.
- [ ] Die Wirkung desselben ICE an HQ und am Remote wird mit den nach dem Präfix verbleibenden Agenden verglichen.
- [ ] Der letzte finanzierbare Schutz einer anderen unmittelbar bedrohten Agenda wird nicht doppelt für die neue Linie beansprucht.
- [ ] Fehlt eine legale Verschiebeaktion, bleibt bereits installiertes HQ-ICE an seinem Ort.
- [ ] Installation, Rez und Entwicklungen teilen Bank und Frist korrekt; rein gestagter Schutz wird nicht als finanziert ausgegeben.
- [ ] parentInstanceId, Need, Provider, reale Ziel-ID und StateVersion bleiben über die Beobachtungsgrenze erhalten.

## Umsetzungshinweise

Bestehenden Score-Support und vorhandene On-Demand-Remote-Bindung erweitern.
Die aktuelle Zuglinie benötigt keinen erfundenen Agenda-Head, bevor das Fort
existiert; sie benötigt einen belegten Defense-Head desselben Parents.
Native Regression: corp/score/agenda-remote-preparation.native.test.ts.
Direkter Gegencheck: corp/score/protected-fort-score-handoff.native.test.ts.

Lokaler Paketcommit: feat(ai): preserve agenda rush setup through defense.
Danach [P4](act-2026-12-06-corp-agenda-risk-04-turn-comparison.md).

## Ergebnisnotiz

Geplant, wartet auf P2.
