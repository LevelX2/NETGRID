---
activityId: act-2026-12-06-corp-agenda-risk-01-facts
status: done
kind: architecture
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
blockedBy: []
resultArtifacts:
  - docs/architecture/ai/corp-agenda-risk-projection.md
  - packages/engine/src/game/view/corp-agenda-install-risk-quote.ts
  - packages/ai/src/corp/score/agenda-risk-facts.native.test.ts
checks:
  - 'Native Risikofakten: 6 Tests grün'
  - 'Shared- und Engine-Typecheck grün'
  - 'AI-Typecheck nach Fixture-Typkorrektur grün'
  - 'git diff --check'
---

# P1 – Aktuelle Risikofakten für HQ, Remote und Scorefenster

## Ziel

Die bestehenden Owner erhalten dieselben korrekt gebundenen Fakten für eine
Agenda-Installation und für den Verbleib dieser Agenda in HQ während einer
konkreten Vorbereitung. Dieses Paket ändert noch keine Risikobereitschaft.

## Kontext und Quellen

- [Gemeinsamer Umsetzungsplan und Abnahmematrix](../corp-agenda-risk-implementation-plan.md)
- packages/ai/src/corp/score/score-route-risk.ts
- packages/ai/src/corp/score/score-protection-needs.ts
- packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts
- packages/ai/src/runtime/corp-funded-score-protection.ts
- packages/engine/src/game/turn/corp-install-actions.ts
- packages/engine/src/game/view/corp-central-access-quotes.ts
- packages/engine/src/game/hidden-zone/corp-zone-transition-projection.ts

## Scope

- Einen lokalen typisierten Faktenvertrag an Agenda, Ziel, Projekt, aktuelle
  Action, Präfixannahme, Horizont und StateVersion binden. Bestehende passende
  Quotes und Typen erweitern; keine parallele Bewertungsautorität.
- Kostenreihenfolge, Score- und Zentralreserven, endliche Creditpools sowie
  eigene Punktkosten vollständig erfassen. Späteres Einkommen zahlt keinen
  früheren Preis; dieselbe Reserve und dieselbe Quelle nicht doppelt zählen.
- HQ-Inventar nach dem exakten Abgang neu bestimmen. Andere Agenden,
  veränderte Handgröße, Multiaccess und Root-Austausch berücksichtigen.
- Wiederverwendung einer Ausgangsquote nur bei belegter Invarianz. Veränderte
  passive Quellen und ICE-Pfade durch native Engine-Projektion neu ableiten.
- Modellierte öffentliche Runner-Vorbereitung und fehlende technische Fakten
  von legitimer verdeckter Unsicherheit trennen. Zugriff ist nicht automatisch
  Steal, Zielwahl oder Scorewahrscheinlichkeit.

## Nicht im Scope

- Zweischichtsperre entfernen, ICE verteilen oder finale Zuglinien wählen.
- Allgemeiner Risikomanager, neue Engine-Regeln, Karten-IDs als Heuristik,
  konkrete Annahmen über verdeckte Runnerkarten oder Legacy-Dualformate.

## Akzeptanzkriterien

- [x] Native Vorher-/Nachherfälle belegen korrekte HQ-Population und alle verbleibenden Agenden.
- [x] Aktuelle Rezkosten, Scorekosten und gemeinsame Reserven bleiben zusammen finanzierbar oder zeigen den tatsächlichen Gap.
- [x] Veränderte Quelle / Ziel / StateVersion / Präfixannahme entwertet die Quote.
- [x] Pflichtfakten fehlen sichtbar; verdeckte Karten bleiben ausdrücklich unbekannt ohne erfundene Prozentzahl.
- [x] Mehrere Angriffe teilen ihr tatsächliches Ressourcenbudget; keine unabhängige Addition von Siegchancen.
- [x] Neue Fakten bleiben im berechtigten Corp-/privaten KI-Pfad und überleben den produktiven AI-DTO unverändert.
- [x] Native Regression, betroffene Typprüfungen und Diffprüfung sind dokumentiert.

## Umsetzungshinweise

Neue Engine-Fakten nur für nachweislich fehlende Größen ergänzen, über
bestehende Installations-/Zonenwechsel- und Quote-Owner. Die KI erhält keinen
GameState. Vorschlag für fokussierten Nachweis:
corp/score/agenda-risk-facts.native.test.ts; bei Engine-Erweiterung die
betroffene bestehende Quote-Datei als direkten Gegencheck auswählen.

Lokaler Paketcommit: feat(ai): bind agenda risk facts to scoring routes.
Danach [P2](act-2026-12-06-corp-agenda-risk-02-admission.md).

## Ergebnisnotiz

Native bedingte Installation, private DTO-Projektion und gebundener Defense-Leser umgesetzt. Nachherfakten stammen aus applyAction; offene Auflösung, Zufall und verdeckte R&D-Änderung bleiben explizite Grenzen. Die Quote führt ein gemeinsames Runnerbudget und behauptet keine unabhängigen Mehrfachangriffe. Noch keine Risiko- oder Aktionswahl geändert.
