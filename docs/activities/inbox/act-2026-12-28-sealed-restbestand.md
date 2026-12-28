---
activityId: act-2026-12-28-sealed-restbestand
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

# Sealed-Kartenbibliothek nach Restbestand filtern

## Ziel

Beim Bauen sofort erkennen, welche Karten noch ins aktuelle Deck passen.

## Kontext und Quellen

Beim Spieltest am 28.12.2026 blieben ausgeschöpfte Karten im Sealed-Pool sichtbar. Die kleine Mengenanzeige rechts unten verdeckte bei ICE Kosten oder Symbole. Die zuletzt bevorzugte Position ist mittig auf der Karte. In `DeckBuilderCards.tsx` zeigt `PoolCount` bisher die Deckmenge im Verhältnis zum Gesamtbestand. `deck-editor.css` setzt dafür im Tisch 11 px an.

## Scope

- In der Ansicht der Sealed-Kartenbibliothek den Schalter „Nur verfügbare Karten“ anbieten und standardmäßig einschalten.
- Die Restmenge je Kartentitel aus dem eigenen Pool und allen Exemplaren im aktuell bearbeiteten Deck bestimmen. Die Anzeige größer und gut lesbar auf einem halbtransparenten Feld mittig platzieren.

## Nicht im Scope

Keine Änderung an Besitzregeln, Kartengrafiken, persönlicher Bibliothek oder Deckgröße. Andere Deckentwürfe verbrauchen keine Exemplare.

## Akzeptanzkriterien

- [ ] Bei zwei Exemplaren im Pool führt das Hinzufügen von einem zu „1 von 2“. Nach dem zweiten verschwindet der Titel aus der Bibliothek. Beim Entfernen erscheint er sofort wieder, sofern er den übrigen Filtern entspricht.
- [ ] Bei ausgeschaltetem Filter bleibt der ausgeschöpfte Titel mit „0 von 2“ sichtbar, klar schraffiert und für weitere Zugänge gesperrt. Die Detailansicht bleibt erreichbar. Der Zustand ist auch ohne Farberkennung verständlich.
- [ ] Ziehen, Plus/Minus, Änderungen in mehreren Stapeln und der Wechsel zwischen Entwürfen liefern denselben Bestand. Das Verschieben im Deck ändert ihn nicht. Die letzte Kopie lässt sich weiterhin aus dem Deck entfernen.
- [ ] Die Darstellung an Wall und Code Gate bei kleinen Karten und überlappender Anzeige prüfen. Kosten und Ecksymbole bleiben frei. Die Mengenanzeige fängt keine Zeigerereignisse ab. Auch der sichtbare Kartenzähler stimmt.

## Umsetzungshinweise

Die Bibliothek in `apps/web/features/decks/DeckEditorPanel.tsx` vom Deck selbst unterscheiden. Für die Bibliothek „noch verfügbar von insgesamt“ eindeutig beschriften. Verwendete Mengen im Deck behalten ihre bisherige Bedeutung. Nur den eigenen Pool auswerten. Beschriftungen in DE/EN/FR prüfen.

## Ergebnisnotiz

Noch offen.
