# Wartungsfenster: Deckvergleich

**Auswertung der ausgeführten Versuchsserie:** 420/420 Schlüssel bearbeitet, 416 mit regulärem Ende und erfolgreichem Replay, 0 offen. Technischer Kontrollfall separat.

Produktbasis `3c8970b2f5331ce51f7b590232f9f694796b2194`; gebundener Messwerkzeug-Commit `ef1ce01eff4a8095c0c77868db65c423c0c4f3d5`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.

| Gruppe | Soll | Gültig | Offen | Andere Status |
|---|---:|---:|---:|---|
| B | 100 | 100 | 0 | – |
| C | 100 | 99 | 0 | runtime_failure: 1 |
| D | 80 | 78 | 0 | runtime_failure: 2 |
| X | 40 | 40 | 0 | – |
| Y | 40 | 39 | 0 | runtime_failure: 1 |
| HB | 30 | 30 | 0 | – |
| HC | 30 | 30 | 0 | – |

Der Beobachter veränderte im Abgleich für `B/1/fluss-1812-1-7` weder Ausgang noch Endhash (271 Aktionen, `fnv1a:e3655729`).
Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: valid; 383 Aktionen; Replay: True.
Partielaufzeit: Median 54,2 s, Summe 8,15 Worker-Stunden; das ist keine Wandzeit.
Maximal beobachteter Speicher eines Partieworkers: 1870 MiB.

Die Einordnung und drei priorisierten Empfehlungen stehen im [Befund](../befund.md). Die ergänzende [Lesefassung](partien-mit-nachpruefung.csv) markiert vier nach den KI-Fixes erneut gespielte Partien.

## Fünf Kennzahlen

Erst Quotienten pro Partie, dann Mittel über Partien. Leere Wirtschaftswerte haben keinen gültigen Nenner oder eine offene Quellenzuordnung. Beim Tempo liegt „nie“ hinter den erreichten Zügen. Fluss und Streuung stehen in Prozent bzw. Prozentpunkten. Gruppenprofile ohne Paarfilter sind deskriptiv; verglichene Nenner stehen in der Paartabelle.

| Gruppe | Deck | n | Credits/Klick (n) | Karten/Zug | Tempo | Fluss (n) | Streuung | Siege |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT · Noch eine Tür | 30 | 1,39 (30) | 0,92 | 5,5 | 69,7 (30) | 17,0 | 10 |
| A | RE · Restwert-Express | 40 | 1,31 (38) | 0,79 | 2,0 | 72,4 (39) | 18,6 | 33 |
| A | UA · Umweg übers Archiv | 40 | 1,05 (40) | 0,60 | 2,0 | 66,7 (40) | 15,7 | 26 |
| A | ZZ · Zoll oder Zunder | 30 | 1,61 (30) | 1,02 | 9,0 | 64,7 (30) | 17,1 | 8 |
| B | NT · Noch eine Tür | 30 | 1,46 (26) | 0,93 | 5,0 | 74,4 (30) | 15,7 | 17 |
| B | RE · Restwert-Express | 40 | 1,30 (31) | 0,82 | 2,0 | 74,4 (39) | 13,0 | 29 |
| B | UA · Umweg übers Archiv | 40 | 0,75 (29) | 0,56 | 2,0 | 59,9 (40) | 22,7 | 18 |
| B | ZZ · Zoll oder Zunder | 30 | 1,67 (27) | 1,10 | 8,0 | 69,1 (30) | 15,2 | 9 |
| C | NT · Noch eine Tür | 29 | 1,39 (26) | 0,89 | 6,0 | 74,4 (29) | 12,3 | 17 |
| C | RE · Restwert-Express | 40 | 1,49 (39) | 0,94 | 2,0 | 78,3 (39) | 13,9 | 26 |
| C | UA · Umweg übers Archiv | 39 | 1,05 (37) | 0,55 | 3,0 | 58,3 (39) | 25,2 | 14 |
| C | ZZ · Zoll oder Zunder | 30 | 1,65 (28) | 1,20 | 8,0 | 74,7 (30) | 12,9 | 15 |
| D | GF · Gestohlenes Feuer | 50 | 1,57 (50) | 1,09 | 2,0 | 69,4 (50) | 20,6 | 30 |
| D | NT · Noch eine Tür | 10 | 1,37 (10) | 0,98 | 4,5 | 74,8 (10) | 12,4 | 4 |
| D | RE · Restwert-Express | 10 | 1,37 (10) | 0,82 | 2,0 | 73,5 (10) | 16,1 | 4 |
| D | SW · Schichtwechsel | 38 | 1,34 (38) | 0,92 | 6,0 | 68,0 (38) | 15,5 | 26 |
| D | UA · Umweg übers Archiv | 10 | 1,08 (8) | 0,58 | 3,5 | 55,7 (10) | 21,0 | 0 |
| D | ZZ · Zoll oder Zunder | 10 | 1,80 (10) | 1,45 | 5,0 | 75,0 (10) | 10,8 | 1 |
| HB | RE · Restwert-Express | 10 | 1,43 (10) | 0,94 | 2,0 | 77,6 (10) | 14,6 | 8 |
| HB | UA · Umweg übers Archiv | 10 | 0,67 (9) | 0,57 | 4,0 | 49,2 (10) | 16,9 | 2 |
| HB | ZZ · Zoll oder Zunder | 30 | 1,72 (22) | 1,17 | 8,5 | 76,9 (30) | 14,2 | 17 |
| HC | RE · Restwert-Express | 10 | 1,47 (10) | 1,09 | 3,0 | 73,0 (10) | 7,7 | 10 |
| HC | UA · Umweg übers Archiv | 10 | 0,56 (9) | 0,46 | 3,0 | 38,9 (10) | 18,3 | 1 |
| HC | ZZ · Zoll oder Zunder | 30 | 1,82 (27) | 1,18 | 6,5 | 74,5 (30) | 13,1 | 18 |
| X | NT · Noch eine Tür | 20 | 1,51 (20) | 0,99 | 7,0 | 78,1 (20) | 7,9 | 9 |
| X | RE · Restwert-Express | 20 | 1,42 (20) | 0,94 | 3,0 | 70,7 (20) | 12,2 | 19 |
| X | UA · Umweg übers Archiv | 20 | 1,03 (19) | 0,58 | 2,5 | 57,8 (20) | 15,9 | 7 |
| X | ZZ · Zoll oder Zunder | 20 | 1,76 (20) | 1,25 | 6,5 | 81,5 (20) | 8,3 | 5 |
| Y | NT · Noch eine Tür | 20 | 1,45 (20) | 1,00 | 5,0 | 80,7 (20) | 8,3 | 8 |
| Y | RE · Restwert-Express | 20 | 1,31 (15) | 0,88 | 3,5 | 69,4 (20) | 10,9 | 16 |
| Y | UA · Umweg übers Archiv | 19 | 0,71 (11) | 0,59 | 3,0 | 54,5 (19) | 20,2 | 8 |
| Y | ZZ · Zoll oder Zunder | 19 | 1,80 (19) | 1,29 | 7,0 | 78,0 (19) | 10,5 | 7 |
| C+D | GF · Gestohlenes Feuer | 50 | 1,57 (50) | 1,09 | 2,0 | 69,4 (50) | 20,6 | 30 |
| C+D | NT · Noch eine Tür | 39 | 1,38 (36) | 0,91 | 5,0 | 74,5 (39) | 12,3 | 21 |
| C+D | RE · Restwert-Express | 50 | 1,47 (49) | 0,92 | 2,0 | 77,3 (49) | 14,5 | 30 |
| C+D | SW · Schichtwechsel | 38 | 1,34 (38) | 0,92 | 6,0 | 68,0 (38) | 15,5 | 26 |
| C+D | UA · Umweg übers Archiv | 49 | 1,05 (45) | 0,56 | 3,0 | 57,8 (49) | 24,4 | 14 |
| C+D | ZZ · Zoll oder Zunder | 40 | 1,69 (38) | 1,26 | 7,0 | 74,8 (40) | 12,4 | 16 |

## Tempo und wirtschaftliche Sensitivität

Die Tempoanteile beziehen nie erreichte Meilensteine in den Nenner ein. Eine frühe Flatline kann deshalb einen Sieg ohne Meilenstein ergeben. Die Sensitivität berücksichtigt zusätzlich Aufbau und Geldeffekte der als Geldagenden erkannten Karten.

| Gruppe | Deck | n | Bis Zug 2 | Bis Zug 5 | 75-%-Schwelle | Nie erreicht | Siege ohne Meilenstein | Credits/Klick mit Geldagenden |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT | 30 | 3,3 % | 50,0 % | 8,0 | 1 | 0 | 1,39 |
| A | RE | 40 | 70,0 % | 95,0 % | 3,0 | 0 | 0 | 1,31 |
| A | UA | 40 | 52,5 % | 90,0 % | 3,0 | 1 | 0 | 1,05 |
| A | ZZ | 30 | 6,7 % | 20,0 % | 17,0 | 3 | 0 | 1,61 |
| B | NT | 30 | 3,3 % | 56,7 % | 9,0 | 1 | 0 | 1,29 |
| B | RE | 40 | 65,0 % | 92,5 % | 3,0 | 1 | 0 | 1,30 |
| B | UA | 40 | 57,5 % | 72,5 % | 6,0 | 4 | 0 | 0,75 |
| B | ZZ | 30 | 6,7 % | 30,0 % | 10,0 | 0 | 0 | 1,24 |
| C | NT | 29 | 17,2 % | 44,8 % | 9,0 | 0 | 0 | 1,29 |
| C | RE | 40 | 52,5 % | 75,0 % | 5,0 | 1 | 0 | 1,49 |
| C | UA | 39 | 35,9 % | 71,8 % | 7,0 | 6 | 0 | 1,05 |
| C | ZZ | 30 | 10,0 % | 26,7 % | 12,0 | 1 | 1 | 1,38 |
| D | GF | 50 | 52,0 % | 78,0 % | 5,0 | 1 | 0 | 1,57 |
| D | NT | 10 | 20,0 % | 70,0 % | 6,0 | 0 | 0 | 1,21 |
| D | RE | 10 | 80,0 % | 100,0 % | 2,0 | 0 | 0 | 1,37 |
| D | SW | 38 | 18,4 % | 47,4 % | 8,0 | 4 | 0 | 1,34 |
| D | UA | 10 | 40,0 % | 70,0 % | 10,0 | 1 | 0 | 1,08 |
| D | ZZ | 10 | 0,0 % | 60,0 % | 11,0 | 2 | 0 | 1,63 |
| HB | RE | 10 | 70,0 % | 100,0 % | 3,0 | 0 | 0 | 1,43 |
| HB | UA | 10 | 40,0 % | 60,0 % | 10,0 | 1 | 0 | 0,67 |
| HB | ZZ | 30 | 6,7 % | 20,0 % | 10,0 | 2 | 0 | 1,11 |
| HC | RE | 10 | 40,0 % | 80,0 % | 3,0 | 0 | 0 | 1,47 |
| HC | UA | 10 | 20,0 % | 70,0 % | 7,0 | 1 | 0 | 0,56 |
| HC | ZZ | 30 | 3,3 % | 23,3 % | 9,0 | 1 | 0 | 1,45 |
| X | NT | 20 | 5,0 % | 35,0 % | 8,0 | 0 | 0 | 1,29 |
| X | RE | 20 | 40,0 % | 80,0 % | 4,0 | 0 | 0 | 1,42 |
| X | UA | 20 | 50,0 % | 80,0 % | 4,0 | 0 | 0 | 1,03 |
| X | ZZ | 20 | 0,0 % | 30,0 % | 11,0 | 1 | 0 | 1,21 |
| Y | NT | 20 | 25,0 % | 55,0 % | 7,0 | 0 | 0 | 1,36 |
| Y | RE | 20 | 35,0 % | 55,0 % | 10,0 | 1 | 0 | 1,31 |
| Y | UA | 19 | 42,1 % | 57,9 % | 8,0 | 3 | 0 | 0,71 |
| Y | ZZ | 19 | 5,3 % | 31,6 % | 9,0 | 0 | 0 | 1,46 |
| C+D | GF | 50 | 52,0 % | 78,0 % | 5,0 | 1 | 0 | 1,57 |
| C+D | NT | 39 | 17,9 % | 51,3 % | 8,0 | 0 | 0 | 1,27 |
| C+D | RE | 50 | 58,0 % | 80,0 % | 5,0 | 1 | 0 | 1,47 |
| C+D | SW | 38 | 18,4 % | 47,4 % | 8,0 | 4 | 0 | 1,34 |
| C+D | UA | 49 | 36,7 % | 71,4 % | 7,0 | 7 | 0 | 1,05 |
| C+D | ZZ | 40 | 7,5 % | 35,0 % | 11,0 | 3 | 1 | 1,45 |

## Gepaarte Vergleiche und Gegenbeispiele

A → B misst den Softwarewechsel; B → C bei festen Gegnern den Listenwechsel. In internen Paarungen isolieren B → X und Y → C die Runner-Liste, B → Y und X → C die Korp-Liste. Die Kontrollgruppen HB/HC verwenden frische Seeds. Die Gewinnerwechsel zählen nur vollständige Paare; kleinere Reihen sind explorativ.

| Vergleich | Deck | Gegner | n | Siege +/− | Δ Credits/Klick | Δ Karten/Zug | Δ Tempo | Δ Fluss | Δ Streuung |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| A → B | NT | gesamt | 30 | 10/3 | 0,07 | 0,02 | -0,5 | 4,7 | -1,3 |
| A → B | RE | gesamt | 40 | 0/4 | -0,00 | 0,03 | 0,0 | 2,0 | -5,5 |
| A → B | UA | gesamt | 40 | 3/11 | -0,30 | -0,04 | 0,0 | -6,8 | 7,0 |
| A → B | ZZ | gesamt | 30 | 3/2 | 0,06 | 0,08 | -1,0 | 4,5 | -2,0 |
| B → C | NT | BD | 10 | 2/1 | 0,06 | -0,03 | -0,5 | 2,5 | -2,9 |
| B → C | NT | gesamt | 29 | 5/5 | -0,08 | -0,04 | 1,0 | -0,2 | -3,7 |
| B → C | RE | AW | 10 | 1/1 | 0,20 | -0,05 | 0,0 | 2,3 | 4,4 |
| B → C | RE | PD | 10 | 0/0 | 0,35 | 0,21 | -1,0 | 10,8 | -4,9 |
| B → C | RE | gesamt | 40 | 3/6 | 0,19 | 0,12 | 0,0 | 3,9 | 0,9 |
| B → C | UA | AW | 10 | 0/1 | 0,29 | -0,02 | – | 2,2 | 4,2 |
| B → C | UA | PD | 10 | 0/3 | 0,74 | -0,07 | 0,0 | -9,5 | 7,2 |
| B → C | UA | gesamt | 39 | 5/8 | 0,30 | -0,01 | 1,0 | -2,1 | 2,4 |
| B → C | ZZ | BD | 10 | 4/1 | 0,05 | 0,13 | 1,0 | 11,0 | 1,7 |
| B → C | ZZ | gesamt | 30 | 10/4 | -0,02 | 0,11 | 0,0 | 5,6 | -2,3 |
| B → X | NT | gesamt | 20 | 3/4 | -0,01 | -0,02 | 2,0 | -1,6 | -6,0 |
| B → X | RE | gesamt | 20 | 3/1 | 0,10 | 0,05 | 1,0 | 0,3 | 1,1 |
| B → X | UA | gesamt | 20 | 3/5 | 0,14 | -0,06 | 0,5 | -1,2 | 3,3 |
| B → X | ZZ | gesamt | 20 | 3/2 | 0,05 | 0,01 | -1,5 | 4,1 | 2,1 |
| Y → C | NT | gesamt | 19 | 4/3 | -0,03 | -0,02 | 2,0 | -2,2 | 2,2 |
| Y → C | RE | gesamt | 20 | 2/4 | 0,11 | 0,19 | 1,5 | 2,2 | -0,9 |
| Y → C | UA | gesamt | 18 | 4/2 | 0,17 | 0,08 | 0,0 | 5,8 | -1,6 |
| Y → C | ZZ | gesamt | 19 | 2/3 | -0,13 | 0,04 | 1,0 | 2,2 | -4,9 |
| B → Y | NT | gesamt | 20 | 3/5 | -0,08 | -0,01 | 0,0 | 1,0 | -5,6 |
| B → Y | RE | gesamt | 20 | 2/3 | -0,01 | -0,02 | 1,5 | -1,1 | -0,2 |
| B → Y | UA | gesamt | 19 | 5/6 | -0,17 | -0,05 | 1,0 | -4,8 | 7,4 |
| B → Y | ZZ | gesamt | 19 | 6/2 | 0,09 | 0,05 | -1,0 | -0,1 | 4,7 |
| X → C | NT | gesamt | 19 | 4/3 | -0,08 | -0,03 | 0,0 | 0,5 | 2,6 |
| X → C | RE | gesamt | 20 | 1/6 | 0,01 | 0,12 | 2,0 | 0,9 | -2,2 |
| X → C | UA | gesamt | 19 | 5/3 | -0,14 | 0,08 | 0,0 | 2,3 | 2,0 |
| X → C | ZZ | gesamt | 20 | 5/3 | -0,08 | 0,08 | 1,5 | -1,2 | -2,8 |
| HB → HC | RE | gesamt | 10 | 2/0 | 0,05 | 0,15 | 1,0 | -4,7 | -6,9 |
| HB → HC | UA | gesamt | 10 | 0/1 | -0,10 | -0,11 | -1,0 | -10,2 | 1,3 |
| HB → HC | ZZ | gesamt | 30 | 3/2 | 0,10 | 0,01 | -2,0 | -2,4 | -1,1 |

Prozent- und Siegdifferenzen aus kleinen Gegnerzellen sind kein Nachweis allgemeiner Stärke. Die exakten gepaarten p-Werte sind explorativ und nicht für Mehrfachvergleiche korrigiert. Gegenläufige Siegerwechsel bleiben sichtbar; je Partie werden die Perspektiven nicht als zwei unabhängige Spiele behandelt.

## Viererprofil mit historischen Gegnergewichten

Gewicht je Gegnerzelle ist ihre historische Zahl geplanter Partien. Eine gänzlich fehlende Zelle wird nicht geschätzt. Die gewichtete Abdeckung jedes Nenners steht in der CSV.

| Gruppe | Deck | n | Credits/Klick | Karten/Zug | Tempo | Fluss | Streuung | Fehlende Gegnerzellen |
|---|---|---:|---:|---:|---:|---:|---:|---|
| B | NT | 30 | 1,43 | 0,93 | 5,0 | 74,4 | 15,7 | – |
| B | RE | 40 | 1,30 | 0,82 | 2,0 | 74,4 | 12,9 | – |
| B | UA | 40 | 0,75 | 0,56 | 2,0 | 59,9 | 22,7 | – |
| B | ZZ | 30 | 1,65 | 1,10 | 8,0 | 69,1 | 15,2 | – |
| C | NT | 29 | 1,38 | 0,89 | 6,0 | 74,4 | 12,3 | – |
| C | RE | 40 | 1,49 | 0,94 | 2,0 | 78,3 | 13,8 | – |
| C | UA | 39 | 1,03 | 0,55 | 3,0 | 58,1 | 25,1 | – |
| C | ZZ | 30 | 1,64 | 1,20 | 8,0 | 74,7 | 12,9 | – |

## Wechselwirkungen im vollständigen 2×2

Vergleiche bei unveränderter Gegnerliste und Interaktion C−X−Y+B, immer innerhalb derselben vier Spielergebnisse. Die Berichtstabelle zeigt Fluss und Sieg; die separate CSV enthält auch Credits, Durchsatz und Unterschiede des beobachteten Tempos bei vier endlichen Zeiten.

| Deck | Gegner | n | Δ Fluss Interaktion (pp) | Δ Sieg Interaktion |
|---|---|---:|---:|---:|
| NT | RE | 10 | 4,1 | 0,10 |
| NT | UA | 9 | -4,9 | 0,22 |
| RE | NT | 10 | -4,0 | -0,10 |
| RE | ZZ | 10 | 7,9 | -0,30 |
| UA | NT | 9 | 3,4 | -0,22 |
| UA | ZZ | 9 | 14,6 | 0,67 |
| ZZ | RE | 10 | 5,0 | 0,30 |
| ZZ | UA | 9 | -8,3 | -0,67 |

## Längenkontrolle

Nur Partien mit zehn vollen eigenen Zügen. Früher und später Fluss werden je Partie berechnet und dann über dieselben Partien gemittelt.

| Gruppe | Deck | n | Fluss Züge 1–5 | Fluss Züge 6–10 |
|---|---|---:|---:|---:|
| B | NT | 29 | 77,9 | 75,2 |
| B | RE | 35 | 86,3 | 77,1 |
| B | UA | 34 | 73,5 | 66,5 |
| B | ZZ | 29 | 74,5 | 71,7 |
| C | NT | 27 | 73,3 | 71,1 |
| C | RE | 34 | 87,1 | 74,1 |
| C | UA | 31 | 76,8 | 67,1 |
| C | ZZ | 28 | 75,7 | 71,4 |
| D | GF | 42 | 76,7 | 69,5 |
| D | NT | 10 | 80,0 | 78,0 |
| D | RE | 10 | 84,0 | 86,0 |
| D | SW | 34 | 65,3 | 71,2 |
| D | UA | 10 | 72,0 | 62,0 |
| D | ZZ | 6 | 76,7 | 70,0 |
| C+D | GF | 42 | 76,7 | 69,5 |
| C+D | NT | 37 | 75,1 | 73,0 |
| C+D | RE | 44 | 86,4 | 76,8 |
| C+D | SW | 34 | 65,3 | 71,2 |
| C+D | UA | 41 | 75,6 | 65,9 |
| C+D | ZZ | 34 | 75,9 | 71,2 |

## Strategie und Messgrenzen

- **ZZ B (n=30):** 224 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 205 mit gleichgerichtetem legalem ICE-Angebot; 44 komplette Dreierfolgen, davon 40 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 5 neues und 100 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ C (n=30):** 109 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 69 mit gleichgerichtetem legalem ICE-Angebot; 13 komplette Dreierfolgen, davon 11 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 5 neues und 95 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ D (n=10):** 6 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 1 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 5 neues und 14 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ X (n=20):** 35 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 10 mit gleichgerichtetem legalem ICE-Angebot; 1 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 1 neues und 77 bestehendes Fort; 0 Agendaabwürfe aus HQ, 1 Archivverluste.
- **ZZ Y (n=19):** 46 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 10 mit gleichgerichtetem legalem ICE-Angebot; 4 komplette Dreierfolgen, davon 2 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 3 neues und 67 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HB (n=30):** 94 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 76 mit gleichgerichtetem legalem ICE-Angebot; 15 komplette Dreierfolgen, davon 14 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 6 neues und 104 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HC (n=30):** 146 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 101 mit gleichgerichtetem legalem ICE-Angebot; 20 komplette Dreierfolgen, davon 16 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 3 neues und 93 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ B, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 30/30 tatsächlich eingebaut, in 30/30 entwickelt und in 24/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 64 Agenden.
- **ZZ C, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 29/30 tatsächlich eingebaut, in 29/30 entwickelt und in 28/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 28 Agenden.
- **ZZ D, Wertungstrichter:** In 10/10 Partien mindestens ein legales Einbauangebot, in 8/10 tatsächlich eingebaut, in 8/10 entwickelt und in 5/10 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 8 Agenden.
- **ZZ X, Wertungstrichter:** In 20/20 Partien mindestens ein legales Einbauangebot, in 19/20 tatsächlich eingebaut, in 19/20 entwickelt und in 18/20 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 45 Agenden.
- **ZZ Y, Wertungstrichter:** In 19/19 Partien mindestens ein legales Einbauangebot, in 19/19 tatsächlich eingebaut, in 19/19 entwickelt und in 17/19 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 32 Agenden.
- **ZZ HB, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 29/30 tatsächlich eingebaut, in 28/30 entwickelt und in 28/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 28 Agenden.
- **ZZ HC, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 29/30 tatsächlich eingebaut, in 29/30 entwickelt und in 27/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 41 Agenden.
- **B / fluss-1812-1-7:** erstes legales Agendaangebot Zug 1, Einbau 17, Entwicklung 17, erste eigene Wertung nicht beobachtet.
- **B / fluss-1812-7-1:** erstes legales Agendaangebot Zug 2, Einbau 5, Entwicklung 5, erste eigene Wertung 6.
- **B / fluss-1812-7-3:** erstes legales Agendaangebot Zug 1, Einbau 1, Entwicklung 2, erste eigene Wertung 2.
- **B / fluss-1812-7-6:** erstes legales Agendaangebot Zug 1, Einbau 1, Entwicklung 10, erste eigene Wertung 21.
- **B / fluss-1812-7-7:** erstes legales Agendaangebot Zug 1, Einbau 6, Entwicklung 6, erste eigene Wertung nicht beobachtet.
- **C / fluss-1812-1-7:** erstes legales Agendaangebot Zug 4, Einbau 8, Entwicklung 8, erste eigene Wertung 9.
- **C / fluss-1812-7-1:** erstes legales Agendaangebot Zug 2, Einbau 14, Entwicklung 14, erste eigene Wertung 15.
- **C / fluss-1812-7-3:** erstes legales Agendaangebot Zug 19, Einbau 19, Entwicklung 19, erste eigene Wertung 21.
- **C / fluss-1812-7-6:** erstes legales Agendaangebot Zug 1, Einbau 1, Entwicklung 8, erste eigene Wertung 9.
- **C / fluss-1812-7-7:** erstes legales Agendaangebot Zug 4, Einbau 4, Entwicklung 4, erste eigene Wertung 6.
- **UA, Feld C+D (n=49):** 1323: enteredHand=41, offeredDirectWindows=354; 1327: chosen=31, credited=454, enteredHand=33, installed=31, offeredDirectWindows=180. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **RE, Feld C+D (n=50):** 1222: chosen=278, credited=546, enteredHand=68, installed=77, offeredDirectWindows=273; 1224: chosen=84, enteredHand=91, offeredDirectWindows=649; 1326: enteredHand=27, offeredDirectWindows=725. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **NT, Feld C+D (n=39):** 688: kein gezählter Fall; 1319: chosen=16, enteredHand=22, installed=12, offeredDirectWindows=388; 1321: chosen=7, credited=6, enteredHand=15, installed=2, offeredDirectWindows=427. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **GF, Feld C+D (n=50):** 1322: chosen=649, enteredHand=112, installed=32, offeredDirectWindows=546. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **Prometheus:** 248 gemeinsame Verschleißereignisse, 0 beobachtete endende Teilbrüche, 0 volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.
- **SW, Feld C+D (n=38):** 722: chosen=35, enteredHand=74, installed=22, offeredDirectWindows=905. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.

Für Prometheus sind die Pump-Credits in der Gesamtmessung nicht belastbar: Der gebundene Beobachter erfasste den nativen Befehl `pump_breaker` nicht. Deshalb bleibt die Spalte leer. Die Zähler für Teilbruch und volle Brüche ohne Abschluss gelten nur für erkennbar gebundene Begegnungsprofile; die Einzelfälle in [Diagnose](../diagnose.md) prüfen die konkreten Aktionen und beide Karten gesondert.

Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.

## Nächste Schritte

1. Auffällige B/C-Effekte zuerst am festen Gegner, dann in den Kreuzspielen prüfen; bei Widerspruch keine pauschale Deckänderung.
2. ZZ zuerst anhand bestätigter Entscheidungen und getrennter HB/HC-Stichprobe untersuchen, statt Geldklicks pauschal abzuwerten.
3. Unzuordenbare Wirtschaftsübergänge und ungesicherte Kombinationen als gezielte Messaufgaben vor weiteren Kartenänderungen klären.

Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.
