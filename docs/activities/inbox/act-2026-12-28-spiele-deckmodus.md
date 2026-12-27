---
activityId: act-2026-12-28-spiele-deckmodus
status: inbox
kind: fix
area: ui
priority: normal
primaryAgent: release-implementation-agent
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

# Sealed und Constructed in abgeschlossenen Spielen unterscheiden

## Ziel

Den Deckmodus bereits in der eingeklappten Ergebniszeile erkennen und in den Details ausdrücklich lesen können.

## Kontext und Quellen

Der Screenshot vom 28.12.2026 um 00:10 zeigt „Abgeschlossene Spiele“ mit 3 zu 10 Matchpunkten. Die Details nennen Gegnerart, Einzelspiel und Karten-Sets. Daraus lässt sich der Deckmodus nicht bestimmen.

Die Darstellung entspricht `apps/web/features/games/PublicGamesPanel.tsx`. Der Sealed-Start in `apps/server/src/http-server.ts` setzt die Begegnung auf privat. `publicMatchListStatus` in `apps/server/src/multiplayer.ts` verlangt öffentliche Spiele. Die Herkunft der konkreten Zeile ist daher zu prüfen. Für eigene Ergebnisse ist auch `apps/web/features/recent/RecentGamesPanel.tsx` relevant.

## Scope

- Den Datenweg für die abgebildete Übersicht und die persönlichen Ergebnisse vom Match bis zur Anzeige verfolgen. Die Modusangabe für bereits sichtbare Einträge aus der verbindlichen Deckherkunft gewinnen.
- Je ein gut unterscheidbares Symbol mit verständlicher Beschriftung für Sealed und Constructed vorsehen, beispielsweise Paket und Kartenstapel. In den Details den Modus neben der Spielart hervorheben.

## Nicht im Scope

Keine Freigabe privater Spiele, Einladungen, Pools, Decklisten oder Sitzungskennungen. Keine Änderung der Replayrechte, Wertung, Engine oder des StateHash.

## Akzeptanzkriterien

- [ ] Ein nachweisliches Sealed-Spiel und ein Constructed-Spiel mit gleicher Set-Auswahl in der jeweils berechtigten Ansicht korrekt kennzeichnen. Einzelspiele und Serien sowie Bot- und Menschpartien abdecken.
- [ ] In der kompakten Zeile bleiben Ergebnis, Datum und Aufklappfunktion auf Desktop und Mobilgeräten lesbar. Das Symbol hat einen zugänglichen Namen. Der Modus ist in den Details in DE/EN/FR ausgeschrieben.
- [ ] Eine private Sealed-Partie bleibt aus der öffentlichen Liste ausgeschlossen und in den eigenen Ergebnissen erkennbar. Ungeklärte Datensätze erhalten keine erfundene Zuordnung.
- [ ] Die Anzeige nach Neuladen und beim Abruf gespeicherter Ergebnisse prüfen. Falls die Beispielzeile tatsächlich öffentliches Sealed zeigt, die Abweichung vom Sichtbarkeitsvertrag gesondert klären.

## Umsetzungshinweise

`ApiPublicMatchListEntry` und die persönlichen Ergebnisverträge in `packages/shared/src/api-contracts.ts` prüfen. Falls nötig, nur den belegten Deckmodus projizieren. Kartensets, Gegnerart, Deckname und Punkte sind keine zuverlässigen Erkennungsmerkmale.

## Ergebnisnotiz

Noch offen.
