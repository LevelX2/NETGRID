# DOT-004: Abschluss mit 72 geprüften Partien

Der Auftraggeber hat am 20.12.2026 um 00:30 MEZ entschieden, bei **72 von 80** Partien abzuschließen. Die Fälle 1–71 stammen aus `c991dbeb3900def7aec3f5f10422a583eb6ed8f8`, Fall 72 aus `ff4ffb7ab78f53bc45e90e0a341fd1872b47affc`. Der zweite Stand repariert den bei Fall 72 reproduzierten Nordkai-Abbruch. Die ersten 71 Partien wurden nicht als vollständiger Wiederholungslauf gewertet; die 72 Ergebnisbelege behalten ihre jeweilige Revision. Daraus folgt kein Nachweis, dass beide Revisionen in allen übrigen Seeds identisch spielen.

Fälle 73–80 (`b5-r3-c1` bis `b5-r4-c4`) fehlen in der Messserie. Separat vorgeprüfte Diagnoseverläufe zählen nicht als registrierte Deckmessungen. Die ersten vier Blöcke (64 Spiele) enthalten alle Paarungen je viermal. Block 5 ergänzt nur zwei Runner-Decks. Deshalb eignen sich **64 ausgewogene Partien** für Deckvergleiche; die zusätzlichen acht sind ergänzende Beobachtungen, keine gleichmäßig verteilte Stichprobe.

**Ergebnis:** Runner 58 Siege (51 über Agendapunkte, 7 aufgrund leerer Corp-F&E), Corp 14 (13 über Agendapunkte, 1 Flatline). Alle 72 sind regulär beendet mit bestätigtem Replay. 0 nicht zugeordnete Credits; acht Corp-Seiten und keine Runner-Seite ohne Tempo-Meilenstein. Eine Runner-Seite hatte keinen messbaren Wirtschaftsquotienten. Die Kennzahlen und Nenner vergleichen Decks nur in diesem Spielplan, nicht als allgemeines Ranking.

## Messdaten und lokaler Probeimport

- Datei: `Deckmessungen.json`; 72 synthetische Spiele, 144 Seiten, Messversion 3, Zweck `reference`. SHA-256: `45b3449a7fb0325d22296fa3299eb3861f50f1e8811dee21a1f74ea319a7f51b`. Paket-Digest: `bcf1da74dc2cae0165b1299d1b244ac7e9950b59ea7e997679a4a223f5129df9`.
- Beide privaten Prüfpakete, alle exakten Case-/Seed-Bindungen und alle ursprünglichen Zeilenbelege wurden geprüft. Jede der fünf Kennzahlen wurde zusätzlich aus den erfassten Zügen nachgerechnet. Das JSON wurde mit der Export-/Validierungslogik des Repositorys und einer auf die acht freigegebenen Decks begrenzten abgeschlossenen Liste erzeugt; rohe Seeds/Spiel-IDs werden gehasht, private Namen und vollständige Spielprotokolle sind nicht enthalten.
- **Nicht als erledigt gewertet:** Der reguläre NETGRID-Probeimport war ohne pnpm/Projektabhängigkeiten in der Cloud nicht ausführbar. Lokal mit zwei Aufrufen prüfen: zuerst 72 eingefügt, dann 0; anschließend 144 Seiten. Dies sind Sollwerte, keine behaupteten Testergebnisse.

```bash
node --import tsx scripts/deck-performance-transfer.mts import-dot --input .dot/004/Deckmessungen.json --db /tmp/netgrid-dot004-probe.sqlite --expected 72
node --import tsx scripts/deck-performance-transfer.mts import-dot --input .dot/004/Deckmessungen.json --db /tmp/netgrid-dot004-probe.sqlite --expected 72
```

Dafür eine frische temporäre Datenbank verwenden. Den Folgejob auf die 72 tatsächlich vorhandenen Fälle einstellen, keinen Ersatzseed und keine Nullzeile für die acht fehlenden Partien verwenden. Für einen formal balancierten Vergleich die vier vollständigen Blöcke vorab fest wählen: Die Datei ist in Spielplanreihenfolge gespeichert (erste 64 Einträge); für einen daraus abgeleiteten eigenen Import ist ein neu gebildetes Paket mit eigenem Digest nötig. Den Originalexport nicht verändern.

## Deckprofile auf den 64 ausgewogenen Partien

Klammern: Anzahl mit bestimmbarer Kennzahl; beim Tempo zählen ausgebliebene Starts für den Median wie eine nicht erreichte Zeit, nicht wie null. Wirksamkeit ist nach Zügen gewichtet. Wirtschaft ist der mittlere bestimmbare Nettoertrag je Wirtschaftsklick. Diese Darstellung wurde direkt aus den bestätigten Messzeilen rekonstruiert.

| Seite | Deck | Partien | Siege | Ohne Start | Wirtschaft | Durchsatz | Tempo | Spielfluss | Wirksamkeit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| runner | Umweg übers Archiv | 16 | 11 | 0 | 1,61 (16) | 0,77 (16) | 2,00 (16) | 78,88 (16) | 3,20 (16) |
| runner | Krashkurs: Clown-Kreditmaschine | 16 | 13 | 0 | 1,42 (15) | 0,68 (16) | 2,00 (16) | 57,15 (16) | 3,33 (16) |
| runner | Classic Runner – Cybernetics Risk Rig | 16 | 12 | 0 | 1,17 (16) | 0,44 (16) | 2,50 (16) | 65,77 (16) | 3,18 (16) |
| runner | R&D Express | 16 | 16 | 0 | 1,28 (16) | 0,89 (16) | 2,00 (16) | 76,59 (16) | 4,13 (16) |
| corp | Zoll oder Zunder | 16 | 2 | 1 | 1,74 (16) | 1,23 (16) | 7,00 (15) | 69,29 (16) | 1,30 (16) |
| corp | Mumie | 16 | 1 | 3 | 1,54 (16) | 1,09 (16) | 6,50 (13) | 69,95 (16) | 0,93 (16) |
| corp | Neon Escrow | 16 | 2 | 1 | 1,48 (16) | 1,33 (16) | 4,00 (15) | 79,53 (16) | 2,26 (16) |
| corp | Schichtwechsel | 16 | 7 | 1 | 1,40 (16) | 0,96 (16) | 6,00 (15) | 59,66 (16) | 2,25 (16) |

## Alle 16 Paarungen, beide Seiten

| Seite | Deck | Gegner | Partien | Siege | Ohne Start | Wirtschaft | Durchsatz | Tempo | Spielfluss | Wirksamkeit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| runner | Umweg übers Archiv | Zoll oder Zunder | 5 | 3 | 0 | 1,29 (5) | 0,85 (5) | 2,00 (5) | 77,87 (5) | 3,51 (5) |
| runner | Umweg übers Archiv | Mumie | 5 | 5 | 0 | 1,27 (5) | 0,76 (5) | 1,00 (5) | 83,42 (5) | 4,02 (5) |
| runner | Umweg übers Archiv | Neon Escrow | 5 | 5 | 0 | 1,16 (5) | 0,85 (5) | 2,00 (5) | 87,91 (5) | 4,49 (5) |
| runner | Umweg übers Archiv | Schichtwechsel | 5 | 1 | 0 | 2,53 (5) | 0,71 (5) | 3,00 (5) | 61,02 (5) | 2,09 (5) |
| runner | Krashkurs: Clown-Kreditmaschine | Zoll oder Zunder | 5 | 5 | 0 | 1,52 (5) | 0,78 (5) | 2,00 (5) | 51,02 (5) | 3,18 (5) |
| runner | Krashkurs: Clown-Kreditmaschine | Mumie | 5 | 4 | 0 | 1,36 (5) | 0,62 (5) | 2,00 (5) | 55,62 (5) | 3,12 (5) |
| runner | Krashkurs: Clown-Kreditmaschine | Neon Escrow | 5 | 5 | 0 | 1,39 (5) | 0,73 (5) | 2,00 (5) | 65,06 (5) | 5,30 (5) |
| runner | Krashkurs: Clown-Kreditmaschine | Schichtwechsel | 5 | 2 | 0 | 1,28 (4) | 0,48 (5) | 3,00 (5) | 65,23 (5) | 2,61 (5) |
| runner | Classic Runner – Cybernetics Risk Rig | Zoll oder Zunder | 4 | 4 | 0 | 1,10 (4) | 0,35 (4) | 4,50 (4) | 55,60 (4) | 2,83 (4) |
| runner | Classic Runner – Cybernetics Risk Rig | Mumie | 4 | 4 | 0 | 1,22 (4) | 0,44 (4) | 2,00 (4) | 61,79 (4) | 3,22 (4) |
| runner | Classic Runner – Cybernetics Risk Rig | Neon Escrow | 4 | 2 | 0 | 1,09 (4) | 0,48 (4) | 1,00 (4) | 76,54 (4) | 3,90 (4) |
| runner | Classic Runner – Cybernetics Risk Rig | Schichtwechsel | 4 | 2 | 0 | 1,29 (4) | 0,51 (4) | 2,50 (4) | 69,17 (4) | 3,04 (4) |
| runner | R&D Express | Zoll oder Zunder | 4 | 4 | 0 | 1,19 (4) | 0,74 (4) | 3,00 (4) | 63,79 (4) | 2,77 (4) |
| runner | R&D Express | Mumie | 4 | 4 | 0 | 1,13 (4) | 1,03 (4) | 2,50 (4) | 70,58 (4) | 5,60 (4) |
| runner | R&D Express | Neon Escrow | 4 | 4 | 0 | 1,52 (4) | 0,88 (4) | 1,50 (4) | 93,47 (4) | 6,67 (4) |
| runner | R&D Express | Schichtwechsel | 4 | 4 | 0 | 1,27 (4) | 0,93 (4) | 1,50 (4) | 78,52 (4) | 3,59 (4) |
| corp | Zoll oder Zunder | Umweg übers Archiv | 5 | 2 | 0 | 1,91 (5) | 1,37 (5) | 6,00 (5) | 84,05 (5) | 2,53 (5) |
| corp | Zoll oder Zunder | Krashkurs: Clown-Kreditmaschine | 5 | 0 | 2 | 1,77 (5) | 1,31 (5) | 15,00 (3) | 70,66 (5) | 1,07 (5) |
| corp | Zoll oder Zunder | Classic Runner – Cybernetics Risk Rig | 4 | 0 | 0 | 1,36 (4) | 0,90 (4) | 12,50 (4) | 48,57 (4) | 0,79 (4) |
| corp | Zoll oder Zunder | R&D Express | 4 | 0 | 0 | 1,90 (4) | 1,32 (4) | 5,00 (4) | 74,23 (4) | 1,17 (4) |
| corp | Mumie | Umweg übers Archiv | 5 | 0 | 1 | 1,26 (5) | 1,09 (5) | 5,00 (4) | 72,68 (5) | 0,57 (5) |
| corp | Mumie | Krashkurs: Clown-Kreditmaschine | 5 | 1 | 0 | 1,59 (5) | 1,09 (5) | 9,00 (5) | 70,98 (5) | 1,09 (5) |
| corp | Mumie | Classic Runner – Cybernetics Risk Rig | 4 | 0 | 1 | 1,45 (4) | 0,93 (4) | 11,00 (3) | 61,75 (4) | 1,02 (4) |
| corp | Mumie | R&D Express | 4 | 0 | 2 | 1,85 (4) | 1,23 (4) | – (2) | 74,94 (4) | 1,00 (4) |
| corp | Neon Escrow | Umweg übers Archiv | 5 | 0 | 0 | 1,25 (5) | 1,20 (5) | 2,00 (5) | 79,10 (5) | 2,05 (5) |
| corp | Neon Escrow | Krashkurs: Clown-Kreditmaschine | 5 | 0 | 0 | 1,35 (5) | 1,38 (5) | 4,00 (5) | 87,70 (5) | 2,58 (5) |
| corp | Neon Escrow | Classic Runner – Cybernetics Risk Rig | 4 | 2 | 0 | 1,29 (4) | 1,07 (4) | 4,00 (4) | 65,71 (4) | 2,62 (4) |
| corp | Neon Escrow | R&D Express | 4 | 0 | 1 | 1,89 (4) | 1,63 (4) | 8,00 (3) | 86,73 (4) | 1,90 (4) |
| corp | Schichtwechsel | Umweg übers Archiv | 5 | 4 | 0 | 1,33 (5) | 0,90 (5) | 6,00 (5) | 65,10 (5) | 2,46 (5) |
| corp | Schichtwechsel | Krashkurs: Clown-Kreditmaschine | 5 | 3 | 0 | 1,57 (5) | 1,17 (5) | 3,00 (5) | 71,19 (5) | 2,84 (5) |
| corp | Schichtwechsel | Classic Runner – Cybernetics Risk Rig | 4 | 2 | 0 | 1,13 (4) | 0,60 (4) | 6,50 (4) | 42,06 (4) | 2,22 (4) |
| corp | Schichtwechsel | R&D Express | 4 | 0 | 1 | 1,56 (4) | 1,13 (4) | 5,50 (3) | 62,80 (4) | 1,79 (4) |

## Einordnung und Reparaturen

- **Deckvergleich:** Auf den 64 ausgewogenen Partien gewann Schichtwechsel 7/16 als Korp, R&D Express 16/16 als Runner. Der Tempo-Median ist keine Siegprognose: Neon Escrow war als Korp mit 4 eigenen Zügen am frühesten, gewann aber nur 2/16. Paarungswerte bei jeweils vier oder fünf Partien beschreiben eine beobachtete Spanne, keine belastbare Rangordnung.
- **Langsamer Aufbau:** Krashkurs gegen Zoll oder Zunder brauchte im langsamsten beobachteten Runner-Fall (`b4-r2-c1`) 9 eigene Züge, gegen denselben Gegner in einem anderen Start (`b1-r2-c1`) einen Zug. Auf Korp-Seite erreichte Mumie im Fall `b1-r3-c2` den Meilenstein nicht. Der getrennte Diagnoselauf zeigte keinen belegten Fehler allein aus dem späten/fehlenden Start. Das ungewöhnliche Zoll-Spiel `b2-r2-c1` endete nach langem Aufbau und reichlich Credits durch leere F&E; eine legale Agenda-Installation allein belegte keine erfolgversprechende Wertungslinie.
- **Karl de Veres:** Die drei Credits wurden im Spiel korrekt gutgeschrieben, aber keiner Quelle zugeordnet. Die strukturierte Zuordnung beseitigt das Messloch; beim exakten Nachspiel blieben Sieger und Endhash unverändert. Kein Eingriff in die Auszahlung.
- **Nordkai Leasing und Jormungand:** Im Fall 72 wurde die automatische Auszahlung vor der darauf folgenden Verteidigungsentscheidung nicht zuverlässig gebunden. Die Korp-KI bindet jetzt erst Auszahlung und Entsorgung, danach das frische Entscheidungsfenster. Der ursprüngliche Seed endete auf dem korrigierten Stand nach 410 Aktionen regulär, Replay gültig, Endhash `fnv1a:9b4918ec`.
- **Tests und offene Checks:** 39 fokussierte Engine- und 13 Messungstests für Karl sowie 100 fokussierte Resolver-Tests für Nordkai bestanden. Die breite CI ist nicht grün. Neben dem auch auf der Basis beobachteten `pairing-401-recovery-and-coverage.test.ts` meldete der Nordkai-Stand in CI `TS18048` für das optionale `payout.amount`. Das ist unabhängig vom Erfolg der 72 Replays; vor einer Codeübernahme den Typfehler beheben und CI erneut prüfen. Kein Merge.

