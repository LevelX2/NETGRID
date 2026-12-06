---
activityId: act-2026-12-06-corp-agenda-risk-04-turn-comparison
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
  - act-2026-12-06-corp-agenda-risk-03-defense-setup
resultArtifacts:
  - packages/engine/src/game/view/corp-action-risk-projection.ts
  - packages/ai/src/corp/defense/corp-agenda-window-risk.ts
  - packages/ai/src/corp/score/score-agenda-window-comparison.ts
  - packages/ai/src/corp/score/agenda-line-window-facts.ts
  - packages/ai/src/corp/score/agenda-risk-turn-lines.native.test.ts
  - docs/architecture/ai/corp-agenda-risk-projection.md
checks:
  - 105 fokussierte Tests für Risiko, Zuglinien, Pflichtbedarfe, Projektion und Restzugsuche grün
  - paketübergreifende native Auswahl zuvor 66 Tests grün
  - AI-, Shared- und Engine-Typecheck grün
  - AI-Struktur und Reachability grün; Engine-Struktur grün
---

# P4 – HQ-Verbleib, Rush und Vorbereitung als vollständige Wege vergleichen

## Ziel

Die Corp nutzt das bessere reale Wertungsfenster mit begründetem Restrisiko,
statt eine Agenda allein wegen fester Aufbau- oder Risikoschwellen festzuhalten.

## Kontext und Quellen

- [Gemeinsamer Umsetzungsplan: Default für Risikobereitschaft](../corp-agenda-risk-implementation-plan.md)
- packages/ai/src/corp/score/corp-agenda-turn-planning.ts
- packages/ai/src/corp/score/score-route-risk.ts
- packages/ai/src/corp/score/score-plan-module.ts
- packages/ai/src/plans/corp-turn-planner-shadow.ts
- packages/ai/src/plans/corp-turn-planner-cutover.ts
- packages/ai/src/plans/plan-scheduler.ts
- packages/ai/src/plans/corp-agenda-turn-planning.test.ts
- docs/architecture/ai/turn-campaign-planner.md

## Scope

- Bestehende pure_rush-, combined_rush-, safe_setup-, fund_setup- und
  Fortsetzungslinien mit einem vergleichbaren Horizont und den Fakten aus P1
  bewerten. Risiko des Wartens in HQ statt pauschal 0 oder 4 ansetzen.
- Kandidaten für begründetes Restrisiko vor dem endgültigen Pruning in den
  Ownervergleich bringen. Keine nachträgliche Override- oder Ersatzaction.
- Die bestehende Hierarchie aus TurnPlanner, residenter Scorekampagne und
  gebundenem Defense-/Economy-Support verwenden. Neue Risikofakten erzeugen
  weder eine zusätzliche Planinstanz noch einen übergeordneten Selector.
- Vermeidbare unmittelbare Niederlage, echte aktuelle Siege und nichtterminale
  Punkte unterscheiden. Dominierte Wege verwerfen; echte Zielkonflikte mit
  vollständigen Zeit-, Ressourcen- und Agendaexpositionskosten bewerten.
- Eine erreichbare positive Scorelinie bei überall gefährdeter Lage nicht
  allein wegen nichtnull Risiko sperren. Punkterückstand oder verstrichene
  Wartezeit erzeugen keinen unbelegten Aggressivitätsbonus.
- Schutz, Funding und Scorewert über vorhandene Value-Claims jeweils einmal
  anrechnen. Portfolioassessment und Zuglinie lesen dieselben Risikofakten.
- Nach Breakerinstallation, Ressourcen- oder Brettänderung neu quotieren und
  bestehenden Scoreparent weiterführen, umplanen oder begründet aufgeben.
- Diagnose um vergleichbare HQ-/Remote-Fakten, Fenster, gemeinsame Reserven,
  Unsicherheiten und den wirklichen Auswahl-/Ablehnungsgrund erweitern.

## Nicht im Scope

- Neuer Scheduler, separater Risikomanager, zusätzlicher Chooser,
  Benutzerregler, pauschale Prozentfreigabe oder neue Zufallsquelle.
- Allgemeine Gegner-Handsimulation oder unbegrenzte Mehrzug-/Kombinationssuche.

## Akzeptanzkriterien

- [x] Offenes agendaexponiertes HQ kann die finanzierte Installation hinter wirksamem Ein-ICE-Schutz bevorzugen.
- [x] Sicheres HQ und erreichbarer Remote können eine konkrete Vorbereitung bevorzugen.
- [x] Vorbereitungswege tragen ihre währenddessen verbleibende HQ-Gefahr und tatsächliche Verzögerung.
- [x] Native Anschlussprüfung zeigt Rush- und Vorbereitungs-Heads im selben bestehenden Vergleich vor der Wahl des Leaf-Executors; anschließend erfolgt die autoritative Rematerialisierung.
- [x] Ein terminal gefährlicher Weg verliert gegen eine belegte sichere oder unmittelbar gewinnende Alternative.
- [x] Ein realer Gewinnversuch bleibt in einer nachweislich sonst verlorenen Lage konkurrenzfähig.
- [x] Mehrfachangriffe verwenden ein gemeinsames Runnerbudget; Risiko-, Schutz- und Fundingbeiträge werden nicht doppelt gebucht.
- [x] Ein öffentlich geänderter Breaker oder Finanzierungsstand ändert Quote und gegebenenfalls Route; Executor und Parent bleiben korrekt gebunden.
- [x] Trace erklärt die gewählte Linie aus denselben entscheidungswirksamen Fakten und enthält keine gegnerischen Privatdaten.

## Umsetzungshinweise

Lokale Ownerbewertung und den vorhandenen TurnPlanner-Anschluss erweitern.
Native Szenarien: corp/score/agenda-risk-turn-lines.native.test.ts, ergänzt
durch den vorhandenen Agenda-Zugplanungstest. Die Schwellen kalibriert die
Paarung aus positivem und negativem Grenzfall; ausgewiesene Modellunsicherheit
wird nicht in eine scheinbar exakte Gewinnwahrscheinlichkeit umetikettiert.

Lokaler Paketcommit: feat(ai): compare scoring tempo with hq exposure.
Danach [P5](act-2026-12-06-corp-agenda-risk-05-native-verification.md).

## Ergebnisnotiz

Umgesetzt: native Installations- und Runnerfensterfakten, vollständige ICE-/Credit-plus-Agenda-Präfixe, gemeinsame Angriffsbudgets, optionale Supportverbesserung und exklusive Ziel-/Expositionsclaims. Sofortiger Abschluss und späterer Versuch sind im vorhandenen TurnPlanner getrennt. Aktuelle Quotes enden an einer Beobachtungsgrenze und werden frisch rematerialisiert. Native Fälle belegen offenen HQ-Rush, sicheres HQ, finanzierten Restrisikoversuch und sichere Vorbereitung bis zur Wertung mit demselben Parent. Kombinierte weitere Suffixe und gelockerte Mehrfachressourcen sind sichtbar begrenzt. Der alte JSON-Checkpoint im selected-head-Test scheitert vor KI-Aufruf am fehlenden corpDevelopment-Record; P5 ersetzt die betroffene Testposition durch eine aktuelle native Fixture.
