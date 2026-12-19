# Wartungsfenster: Deckvergleich

**Fortsetzbarer Zwischenstand:** 213/420 Schlüssel bearbeitet, 212 mit regulärem Ende und erfolgreichem Replay, 207 offen. Technischer Kontrollfall separat.

Produktbasis `3c8970b2f5331ce51f7b590232f9f694796b2194`; gebundener Messwerkzeug-Commit `ef1ce01eff4a8095c0c77868db65c423c0c4f3d5`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.

| Gruppe | Soll | Gültig | Offen | Andere Status |
|---|---:|---:|---:|---|
| B | 100 | 100 | 0 | – |
| C | 100 | 99 | 0 | runtime_failure: 1 |
| D | 80 | 9 | 71 | – |
| X | 40 | 1 | 39 | – |
| Y | 40 | 1 | 39 | – |
| HB | 30 | 1 | 29 | – |
| HC | 30 | 1 | 29 | – |

Der Beobachter veränderte im Abgleich für `B/1/fluss-1812-1-7` weder Ausgang noch Endhash (271 Aktionen, `fnv1a:e3655729`).
Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: valid; 383 Aktionen; Replay: True.
Partielaufzeit: Median 51,1 s, Summe 3,97 Worker-Stunden; das ist keine Wandzeit.
Maximal beobachteter Speicher eines Partieworkers: 1870 MiB.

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
| D | GF · Gestohlenes Feuer | 9 | 1,45 (9) | 1,03 | 2,0 | 55,9 (9) | 23,9 | 5 |
| D | NT · Noch eine Tür | 8 | 1,40 (8) | 0,96 | 5,0 | 74,6 (8) | 13,7 | 4 |
| D | ZZ · Zoll oder Zunder | 1 | 1,76 (1) | 1,40 | 4,0 | 66,7 (1) | 0,0 | 0 |
| HB | UA · Umweg übers Archiv | 1 | – (0) | 0,56 | 14,0 | 37,5 (1) | 0,0 | 0 |
| HB | ZZ · Zoll oder Zunder | 1 | 1,76 (1) | 1,09 | 6,0 | 71,9 (1) | 0,0 | 1 |
| HC | UA · Umweg übers Archiv | 1 | 0,24 (1) | 0,45 | 3,0 | 27,3 (1) | 0,0 | 0 |
| HC | ZZ · Zoll oder Zunder | 1 | 1,67 (1) | 1,08 | 7,0 | 72,7 (1) | 0,0 | 1 |
| X | NT · Noch eine Tür | 1 | 1,37 (1) | 1,00 | 7,0 | 75,8 (1) | 0,0 | 0 |
| X | UA · Umweg übers Archiv | 1 | 1,67 (1) | 0,45 | 3,0 | 46,9 (1) | 0,0 | 1 |
| Y | NT · Noch eine Tür | 1 | 1,27 (1) | 1,00 | 6,0 | 88,2 (1) | 0,0 | 0 |
| Y | UA · Umweg übers Archiv | 1 | – (0) | 0,71 | 3,0 | 68,8 (1) | 0,0 | 1 |
| C+D | GF · Gestohlenes Feuer | 9 | 1,45 (9) | 1,03 | 2,0 | 55,9 (9) | 23,9 | 5 |
| C+D | NT · Noch eine Tür | 37 | 1,39 (34) | 0,91 | 6,0 | 74,4 (37) | 12,6 | 21 |
| C+D | RE · Restwert-Express | 40 | 1,49 (39) | 0,94 | 2,0 | 78,3 (39) | 13,9 | 26 |
| C+D | UA · Umweg übers Archiv | 39 | 1,05 (37) | 0,55 | 3,0 | 58,3 (39) | 25,2 | 14 |
| C+D | ZZ · Zoll oder Zunder | 31 | 1,65 (29) | 1,21 | 8,0 | 74,5 (31) | 12,8 | 15 |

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
| D | GF | 9 | 66,7 % | 77,8 % | 4,0 | 0 | 0 | 1,45 |
| D | NT | 8 | 12,5 % | 62,5 % | 6,0 | 0 | 0 | 1,25 |
| D | ZZ | 1 | 0,0 % | 100,0 % | 4,0 | 0 | 0 | 1,53 |
| HB | UA | 1 | 0,0 % | 0,0 % | 14,0 | 0 | 0 | – |
| HB | ZZ | 1 | 0,0 % | 0,0 % | 6,0 | 0 | 0 | 1,44 |
| HC | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | 0,24 |
| HC | ZZ | 1 | 0,0 % | 0,0 % | 7,0 | 0 | 0 | 1,67 |
| X | NT | 1 | 0,0 % | 0,0 % | 7,0 | 0 | 0 | 1,18 |
| X | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | 1,67 |
| Y | NT | 1 | 0,0 % | 0,0 % | 6,0 | 0 | 0 | 1,27 |
| Y | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | – |
| C+D | GF | 9 | 66,7 % | 77,8 % | 4,0 | 0 | 0 | 1,45 |
| C+D | NT | 37 | 16,2 % | 48,6 % | 8,0 | 0 | 0 | 1,28 |
| C+D | RE | 40 | 52,5 % | 75,0 % | 5,0 | 1 | 0 | 1,49 |
| C+D | UA | 39 | 35,9 % | 71,8 % | 7,0 | 6 | 0 | 1,05 |
| C+D | ZZ | 31 | 9,7 % | 29,0 % | 12,0 | 1 | 1 | 1,39 |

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
| B → X | NT | gesamt | 1 | 0/1 | 0,23 | 0,08 | -5,0 | 17,4 | 0,0 |
| B → X | UA | gesamt | 1 | 1/0 | 1,07 | -0,63 | -1,0 | -25,9 | 0,0 |
| Y → C | NT | gesamt | 1 | 1/0 | -0,32 | -0,31 | -1,0 | -14,9 | 0,0 |
| Y → C | UA | gesamt | 1 | 0/1 | – | -0,11 | 2,0 | -15,4 | 0,0 |
| B → Y | NT | gesamt | 1 | 0/1 | 0,13 | 0,08 | -6,0 | 29,9 | 0,0 |
| B → Y | UA | gesamt | 1 | 1/0 | – | -0,38 | -1,0 | -4,0 | 0,0 |
| X → C | NT | gesamt | 1 | 1/0 | -0,42 | -0,31 | -2,0 | -2,4 | 0,0 |
| X → C | UA | gesamt | 1 | 0/1 | -0,35 | 0,15 | 2,0 | 6,5 | 0,0 |
| HB → HC | UA | gesamt | 1 | 0/0 | – | -0,11 | -11,0 | -10,2 | 0,0 |
| HB → HC | ZZ | gesamt | 1 | 0/0 | -0,10 | -0,01 | 1,0 | 0,9 | 0,0 |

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
| NT | UA | 1 | -32,3 | 2,00 |
| UA | NT | 1 | 10,4 | -2,00 |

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
| D | GF | 9 | 71,1 | 57,8 |
| D | NT | 8 | 77,5 | 75,0 |
| D | ZZ | 1 | 60,0 | 80,0 |
| C+D | GF | 9 | 71,1 | 57,8 |
| C+D | NT | 35 | 74,3 | 72,0 |
| C+D | RE | 34 | 87,1 | 74,1 |
| C+D | UA | 31 | 76,8 | 67,1 |
| C+D | ZZ | 29 | 75,2 | 71,7 |

## Strategie und Messgrenzen

- **ZZ B (n=30):** 224 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 205 mit gleichgerichtetem legalem ICE-Angebot; 44 komplette Dreierfolgen, davon 40 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 5 neues und 100 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ C (n=30):** 109 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 69 mit gleichgerichtetem legalem ICE-Angebot; 13 komplette Dreierfolgen, davon 11 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 5 neues und 95 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ D (n=1):** 1 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 2 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HB (n=1):** 0 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 6 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HC (n=1):** 3 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 3 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ B, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 30/30 tatsächlich eingebaut, in 30/30 entwickelt und in 24/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 64 Agenden.
- **ZZ C, Wertungstrichter:** In 30/30 Partien mindestens ein legales Einbauangebot, in 29/30 tatsächlich eingebaut, in 29/30 entwickelt und in 28/30 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 28 Agenden.
- **ZZ D, Wertungstrichter:** In 1/1 Partien mindestens ein legales Einbauangebot, in 1/1 tatsächlich eingebaut, in 1/1 entwickelt und in 1/1 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 0 Agenden.
- **ZZ HB, Wertungstrichter:** In 1/1 Partien mindestens ein legales Einbauangebot, in 1/1 tatsächlich eingebaut, in 1/1 entwickelt und in 1/1 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 3 Agenden.
- **ZZ HC, Wertungstrichter:** In 1/1 Partien mindestens ein legales Einbauangebot, in 1/1 tatsächlich eingebaut, in 1/1 entwickelt und in 1/1 mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen 2 Agenden.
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
- **UA, Feld C+D (n=39):** 1323: enteredHand=31, offeredDirectWindows=312; 1327: chosen=20, credited=374, enteredHand=23, installed=20, offeredDirectWindows=150. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **RE, Feld C+D (n=40):** 1222: chosen=216, credited=422, enteredHand=52, installed=61, offeredDirectWindows=205; 1224: chosen=64, enteredHand=73, offeredDirectWindows=452; 1326: enteredHand=23, offeredDirectWindows=571. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **NT, Feld C+D (n=37):** 688: kein gezählter Fall; 1319: chosen=15, enteredHand=20, installed=11, offeredDirectWindows=286; 1321: chosen=7, credited=6, enteredHand=14, installed=2, offeredDirectWindows=417. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **GF, Feld C+D (n=9):** 1322: chosen=68, enteredHand=18, installed=5, offeredDirectWindows=119. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **Prometheus:** 23 gemeinsame Verschleißereignisse, 0 beobachtete endende Teilbrüche, 0 volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.

Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.

## Nächste Schritte

1. Fehlende Schlüssel auf derselben Version nachholen. `partien.csv` weist jeden offenen Versuch aus; [Start und Resume](../messbetrieb.md).
2. Erst nach geprüften B/C- und Kreuzpaaren belastbare Deckänderungen empfehlen.

Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.
