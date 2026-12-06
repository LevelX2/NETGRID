---
activityId: act-2026-12-06-corp-agenda-risk-02-admission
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
  - act-2026-12-06-corp-agenda-risk-01-facts
resultArtifacts:
  - packages/ai/src/corp/score/single-ice-score-admission.native.test.ts
  - docs/architecture/ai/corp-agenda-risk-projection.md
checks:
  - 'Ein-ICE-Zulassung und direkte Fort-Fortsetzung: 5 Tests grün'
  - 'AI-Typecheck grün'
  - 'AI-Struktur und Reachability grün; null Zyklen'
  - 'Engine-Struktur grün; null Zyklen'
  - 'git diff --check'
---

# P2 – Agenda-Installation nach wirksamem Schutz zulassen

## Ziel

Ein vollständig finanzierter, gequotet geschützter Ein-ICE-Remote darf ein
konkretes Wertungsfenster öffnen, auch nahe der Runner-Siegschwelle.

## Kontext und Quellen

- [Gemeinsamer Umsetzungsplan und Risikopolitik](../corp-agenda-risk-implementation-plan.md)
- packages/ai/src/corp/score/score-project-signals.ts
- packages/ai/src/corp/score/score-protection-needs.ts
- packages/ai/src/corp/score/score-route-risk.ts
- packages/ai/src/plans/corp-score-contracts.ts
- packages/ai/src/runtime/corp-score-rush-risk.ts

## Scope

- remoteRequiresNearMatchpointMaturity als pauschale Schichtzahlsperre durch
  eine gebundene fachliche Zulassung anhand aktueller finanzierter Wirkung,
  Gesamtgefährdung und realistischem Scorehorizont ersetzen.
- Die 0-/1/4-/1/2-Politik auf weitere Schichtzahl-Proxys prüfen und diese durch
  dieselben fachlichen Risikofakten ersetzen. Keine neue Prozentpauschale.
- Zulassung, aktuelle Ausführbarkeit und noch abzuwägendes Restrisiko typisiert
  unterscheiden. Ein nicht abschließend bewerteter Weg wird nicht ausgeführt.
- Den Anschluss an die vorhandene Planning-Head-Enumeration belegen: Ein
  finanzierbarer legaler Head bleibt für die anstehende Risikoabwägung sichtbar;
  ein benötigter Schutz-/Fundingkopf bleibt exakt an seinen Provider gebunden.
  signal.feasible nicht pauschal auf true setzen, um die Prüfung zu umgehen.
- Bisherige Same-Turn-, Last-Click-, Flood-, Discard- und Survival-Fälle nach
  ihrer fachlichen Begründung erhalten; konkurrierende Ausnahmen nicht addieren.
- Ebenfalls consumers von scoreHorizonCertification und Remote-Reife prüfen.
  Ein Zwei-Schichten-Nachweis darf als spezifischer Beleg erhalten bleiben,
  aber keine allgemeine neue Mindestschichtzahl begründen.

## Nicht im Scope

- Beliebige riskante Installationen ohne Vergleich freigeben.
- Neues Remote eigenmächtig durch Score mit ICE bestücken; das besitzt P3.
- Globalen TurnPlanner oder Resolver zur Umgehung einer blockierten Route ändern.

## Akzeptanzkriterien

- [x] Ein bezahlbarer wirksamer Ein-ICE-Schutz mit erreichbarem Abschluss wird nativ installiert und gewertet.
- [x] Derselbe Fall bleibt bei erreichbarem passenden Breaker ausdrücklich exponiert; keine Schichtzählung erklärt ihn für sicher.
- [x] Zwei überwindbare ICE liefern keinen Schutzbeweis.
- [x] Fehlende Rez-/Scorefinanzierung oder technische Quote lässt keinen ungesicherten Installationskopf durch.
- [x] Der fachlich zu vergleichende Head erreicht den vorhandenen Planungsweg vor der Executorwahl, ohne zusätzliche Autorität oder erfundene Bereitschaft.
- [x] Tatsächlicher Same-Turn-Sieg und geschützter letzter Installationsklick bleiben ausführbar.
- [x] Plan, Step, Route, Executor, Action-ID und StateVersion sind im nativen Nachweis gebunden.

## Umsetzungshinweise

Die Risikoabwägung bleibt im bestehenden Score-Owner. Für erste native
Regressionsfälle bietet sich corp/score/single-ice-score-admission.native.test.ts
an; geschützte Fort-Fortsetzung und aktueller Rush-Risikotest sind direkte
Nachbarfälle. Nichtnull Restrisiko gewinnt seine finale Zuglinienabwägung
erst in P4; bis dahin keine neue ungebundene Freigabe.

Lokaler Paketcommit: fix(ai): admit effective single-ice scoring windows.
Danach [P3](act-2026-12-06-corp-agenda-risk-03-defense-setup.md).

## Ergebnisnotiz

Zwei-ICE-Sperre entfernt. Schutz wird separat im nativen Agenda-Folgezustand mit vollständigen Reserven geprüft; das aktuelle Defense-Providerbudget bleibt unverändert gebunden. Ein-ICE-Wertung, unzureichende Finanzierung und real installierte Breaker gegen eine/zwei Mauern sind nativ geprüft. Offene Zentralen können weiterhin die Zugwahl bestimmen; deren Vergleich gehört zu P3/P4. Nichtnull Risiko wird hier noch nicht eigenständig freigegeben.
