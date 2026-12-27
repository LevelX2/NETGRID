---
activityId: act-2026-12-28-decktisch-stapelzahl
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

# Kartenanzahl im Kopf jedes Deckstapels anzeigen

## Ziel

Die Verteilung der Karten über die Stapel direkt auf dem Deck-Tisch ablesen.

## Kontext und Quellen

Im Spieltest vom 28.12.2026 fehlte neben den Symbolen von „Stapel 1“, „Stapel 2“ usw. die sichtbare Anzahl. `DeckTablePileView` in `apps/web/features/decks/DeckTableBoard.tsx` berechnet bereits `cardCount` für die barrierefreie Beschriftung.

## Scope

Den vorhandenen Wert als gut lesbare Zahl neben den Bedienelementen jedes Stapelkopfs im persönlichen und im Sealed-Editor anzeigen.

## Nicht im Scope

Keine Änderungen an Deckgröße, Kartenmengen, Validierung oder gespeicherter Stapelstruktur.

## Akzeptanzkriterien

- [ ] Auch benannte und leere Stapel zeigen die korrekte Anzahl. Drei Exemplare desselben Titels zählen als drei Karten.
- [ ] Beim Verschieben einer Karte von einem Stapel mit 13 auf einen mit 6 Karten wechseln die Zahlen sofort auf 12 und 7. Die Decksumme bleibt gleich.
- [ ] Hinzufügen, Entfernen und Sortieren halten die Zahlen aktuell. Bei schmalen Stapeln bleiben Name, Zahl und Symbole lesbar und die Bedienelemente erreichbar.

## Umsetzungshinweise

Denselben berechneten Wert für sichtbare und zugängliche Beschriftung nutzen. Den Zähler optisch von der Stapelnummer absetzen.

## Ergebnisnotiz

Noch offen.
