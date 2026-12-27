---
activityId: act-2026-12-28-deckbibliothek-kostensortierung
status: inbox
kind: fix
area: ui
priority: normal
primaryAgent: small-adjustments-agent
requiresImplementation: true
createdAt: 2026-12-28
startedAt:
completedAt:
branch:
releaseTarget:
blockedBy: []
resultArtifacts: []
checks: []
---

# Kartenbibliothek nach Kosten sortieren

## Ziel

Beim Deckbau nach einem Typ filtern und die günstigsten Karten direkt vergleichen können.

## Kontext und Quellen

Spieltest vom 28.12.2026 im Sealed-Deckbau mit ICE. Die Bibliothek in `apps/web/features/decks/DeckEditorPanel.tsx` sortiert derzeit nach Gruppe und lokalisiertem Titel. Die Stapelsortierung betrifft einen anderen Bereich.

## Scope

In der Ansicht der gemeinsamen Kartenbibliothek die bisherige Reihenfolge und Kosten aufsteigend oder absteigend zur Wahl stellen. Sealed und persönliche Decks berücksichtigen.

## Nicht im Scope

Keine Änderung an Stapelreihenfolge, Deckinhalt, Spielkostenberechnung oder Kartentexten.

## Akzeptanzkriterien

- [ ] Bei aktivem ICE-Filter liefert die aufsteigende Sortierung beispielsweise Kosten von 0, 2, 7 und 10 in genau dieser Reihenfolge, auch über ICE-Untertypen hinweg. Absteigend kehrt sich die numerische Reihenfolge um.
- [ ] Bei gleichen Kosten stabil nach angezeigtem Namen sortieren. Kosten von null von fehlenden oder variablen Werten unterscheiden. Letztere in beiden Richtungen am Ende gruppieren.
- [ ] Suche, Typfilter und Sealed-Restbestandsfilter bleiben erhalten. Bei einer Bestandsänderung aktualisiert sich die sortierte Trefferliste sofort.
- [ ] Die bisherige Reihenfolge bleibt als Standard wählbar. Auswahl und Beschriftung in DE/EN/FR prüfen.

## Umsetzungshinweise

Die auf der Karte ausgewiesenen Grundkosten aus dem Katalog verwenden, bei ICE die Aktivierungskosten. Die Zuordnung zu den Katalogdaten vor der Umsetzung bestätigen. Die Anzeige der Kosten und die Sortierung müssen dieselbe Größe verwenden.

## Ergebnisnotiz

Noch offen.
