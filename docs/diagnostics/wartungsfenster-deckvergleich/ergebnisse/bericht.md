# Wartungsfenster: Deckvergleich

**Fortsetzbarer Zwischenstand:** 63/420 Schlüssel bearbeitet, 62 mit regulärem Ende und erfolgreichem Replay, 357 offen. Technischer Kontrollfall separat.

Produktbasis `3c8970b2f5331ce51f7b590232f9f694796b2194`; gebundener Messwerkzeug-Commit `ef1ce01eff4a8095c0c77868db65c423c0c4f3d5`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.

| Gruppe | Soll | Gültig | Offen | Andere Status |
|---|---:|---:|---:|---|
| B | 100 | 30 | 70 | – |
| C | 100 | 27 | 72 | runtime_failure: 1 |
| D | 80 | 1 | 79 | – |
| X | 40 | 1 | 39 | – |
| Y | 40 | 1 | 39 | – |
| HB | 30 | 1 | 29 | – |
| HC | 30 | 1 | 29 | – |

Der Beobachter veränderte im Abgleich für `B/1/fluss-1812-1-7` weder Ausgang noch Endhash (271 Aktionen, `fnv1a:e3655729`).
Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: valid; 383 Aktionen; Replay: True.
Partielaufzeit: Median 87,8 s, Summe 1,67 Worker-Stunden; das ist keine Wandzeit.
Maximal beobachteter Speicher eines Partieworkers: 1591 MiB.

## Fünf Kennzahlen

Erst Quotienten pro Partie, dann Mittel über Partien. Leere Wirtschaftswerte haben keinen gültigen Nenner oder eine offene Quellenzuordnung. Beim Tempo liegt „nie“ hinter den erreichten Zügen. Fluss und Streuung stehen in Prozent bzw. Prozentpunkten. Gruppenprofile ohne Paarfilter sind deskriptiv; verglichene Nenner stehen in der Paartabelle.

| Gruppe | Deck | n | Credits/Klick (n) | Karten/Zug | Tempo | Fluss (n) | Streuung | Siege |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT · Noch eine Tür | 30 | 1,39 (30) | 0,92 | 5,5 | 69,7 (30) | 17,0 | 10 |
| A | RE · Restwert-Express | 40 | 1,31 (38) | 0,79 | 2,0 | 72,4 (39) | 18,6 | 33 |
| A | UA · Umweg übers Archiv | 40 | 1,05 (40) | 0,60 | 2,0 | 66,7 (40) | 15,7 | 26 |
| A | ZZ · Zoll oder Zunder | 30 | 1,61 (30) | 1,02 | 9,0 | 64,7 (30) | 17,1 | 8 |
| B | NT · Noch eine Tür | 20 | 1,53 (20) | 1,01 | 5,0 | 79,7 (20) | 13,8 | 10 |
| B | RE · Restwert-Express | 10 | 1,37 (9) | 0,91 | 2,0 | 65,3 (10) | 10,1 | 8 |
| B | UA · Umweg übers Archiv | 20 | 0,89 (11) | 0,64 | 2,0 | 59,0 (20) | 12,6 | 9 |
| B | ZZ · Zoll oder Zunder | 10 | 1,82 (10) | 1,22 | 8,0 | 75,6 (10) | 6,9 | 3 |
| C | NT · Noch eine Tür | 17 | 1,40 (17) | 0,95 | 7,0 | 78,0 (17) | 11,1 | 8 |
| C | RE · Restwert-Express | 8 | 1,50 (8) | 1,14 | 8,0 | 69,4 (8) | 8,6 | 6 |
| C | UA · Umweg übers Archiv | 19 | 0,89 (17) | 0,67 | 3,0 | 59,5 (19) | 18,1 | 9 |
| C | ZZ · Zoll oder Zunder | 10 | 1,70 (10) | 1,32 | 8,0 | 79,0 (10) | 6,9 | 4 |
| D | GF · Gestohlenes Feuer | 1 | 1,48 (1) | 1,00 | 2,0 | 45,8 (1) | 0,0 | 0 |
| D | NT · Noch eine Tür | 1 | 1,54 (1) | 0,88 | 4,0 | 75,0 (1) | 0,0 | 1 |
| HB | UA · Umweg übers Archiv | 1 | – (0) | 0,56 | 14,0 | 37,5 (1) | 0,0 | 0 |
| HB | ZZ · Zoll oder Zunder | 1 | 1,76 (1) | 1,09 | 6,0 | 71,9 (1) | 0,0 | 1 |
| HC | UA · Umweg übers Archiv | 1 | 0,24 (1) | 0,45 | 3,0 | 27,3 (1) | 0,0 | 0 |
| HC | ZZ · Zoll oder Zunder | 1 | 1,67 (1) | 1,08 | 7,0 | 72,7 (1) | 0,0 | 1 |
| X | NT · Noch eine Tür | 1 | 1,37 (1) | 1,00 | 7,0 | 75,8 (1) | 0,0 | 0 |
| X | UA · Umweg übers Archiv | 1 | 1,67 (1) | 0,45 | 3,0 | 46,9 (1) | 0,0 | 1 |
| Y | NT · Noch eine Tür | 1 | 1,27 (1) | 1,00 | 6,0 | 88,2 (1) | 0,0 | 0 |
| Y | UA · Umweg übers Archiv | 1 | – (0) | 0,71 | 3,0 | 68,8 (1) | 0,0 | 1 |
| C+D | GF · Gestohlenes Feuer | 1 | 1,48 (1) | 1,00 | 2,0 | 45,8 (1) | 0,0 | 0 |
| C+D | NT · Noch eine Tür | 18 | 1,41 (18) | 0,94 | 6,5 | 77,8 (18) | 10,8 | 9 |
| C+D | RE · Restwert-Express | 8 | 1,50 (8) | 1,14 | 8,0 | 69,4 (8) | 8,6 | 6 |
| C+D | UA · Umweg übers Archiv | 19 | 0,89 (17) | 0,67 | 3,0 | 59,5 (19) | 18,1 | 9 |
| C+D | ZZ · Zoll oder Zunder | 10 | 1,70 (10) | 1,32 | 8,0 | 79,0 (10) | 6,9 | 4 |

## Tempo und wirtschaftliche Sensitivität

Die Tempoanteile beziehen nie erreichte Meilensteine in den Nenner ein. Eine frühe Flatline kann deshalb einen Sieg ohne Meilenstein ergeben. Die Sensitivität berücksichtigt zusätzlich Aufbau und Geldeffekte der als Geldagenden erkannten Karten.

| Gruppe | Deck | n | Bis Zug 2 | Bis Zug 5 | 75-%-Schwelle | Nie erreicht | Siege ohne Meilenstein | Credits/Klick mit Geldagenden |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT | 30 | 3,3 % | 50,0 % | 8,0 | 1 | 0 | 1,39 |
| A | RE | 40 | 70,0 % | 95,0 % | 3,0 | 0 | 0 | 1,31 |
| A | UA | 40 | 52,5 % | 90,0 % | 3,0 | 1 | 0 | 1,05 |
| A | ZZ | 30 | 6,7 % | 20,0 % | 17,0 | 3 | 0 | 1,61 |
| B | NT | 20 | 0,0 % | 60,0 % | 8,0 | 0 | 0 | 1,34 |
| B | RE | 10 | 60,0 % | 70,0 % | 7,0 | 1 | 0 | 1,37 |
| B | UA | 20 | 60,0 % | 70,0 % | 6,0 | 0 | 0 | 0,89 |
| B | ZZ | 10 | 0,0 % | 20,0 % | 9,0 | 0 | 0 | 1,40 |
| C | NT | 17 | 17,6 % | 41,2 % | 9,0 | 0 | 0 | 1,30 |
| C | RE | 8 | 37,5 % | 37,5 % | 10,0 | 1 | 0 | 1,50 |
| C | UA | 19 | 26,3 % | 73,7 % | 7,0 | 1 | 0 | 0,89 |
| C | ZZ | 10 | 10,0 % | 30,0 % | 9,0 | 0 | 0 | 1,49 |
| D | GF | 1 | 100,0 % | 100,0 % | 2,0 | 0 | 0 | 1,48 |
| D | NT | 1 | 0,0 % | 100,0 % | 4,0 | 0 | 0 | 1,62 |
| HB | UA | 1 | 0,0 % | 0,0 % | 14,0 | 0 | 0 | – |
| HB | ZZ | 1 | 0,0 % | 0,0 % | 6,0 | 0 | 0 | 1,44 |
| HC | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | 0,24 |
| HC | ZZ | 1 | 0,0 % | 0,0 % | 7,0 | 0 | 0 | 1,67 |
| X | NT | 1 | 0,0 % | 0,0 % | 7,0 | 0 | 0 | 1,18 |
| X | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | 1,67 |
| Y | NT | 1 | 0,0 % | 0,0 % | 6,0 | 0 | 0 | 1,27 |
| Y | UA | 1 | 0,0 % | 100,0 % | 3,0 | 0 | 0 | – |
| C+D | GF | 1 | 100,0 % | 100,0 % | 2,0 | 0 | 0 | 1,48 |
| C+D | NT | 18 | 16,7 % | 44,4 % | 9,0 | 0 | 0 | 1,32 |
| C+D | RE | 8 | 37,5 % | 37,5 % | 10,0 | 1 | 0 | 1,50 |
| C+D | UA | 19 | 26,3 % | 73,7 % | 7,0 | 1 | 0 | 0,89 |
| C+D | ZZ | 10 | 10,0 % | 30,0 % | 9,0 | 0 | 0 | 1,49 |

## Gepaarte Vergleiche und Gegenbeispiele

A → B misst den Softwarewechsel; B → C bei festen Gegnern den Listenwechsel. In internen Paarungen isolieren B → X und Y → C die Runner-Liste, B → Y und X → C die Korp-Liste. Die Kontrollgruppen HB/HC verwenden frische Seeds. Die Gewinnerwechsel zählen nur vollständige Paare; kleinere Reihen sind explorativ.

| Vergleich | Deck | Gegner | n | Siege +/− | Δ Credits/Klick | Δ Karten/Zug | Δ Tempo | Δ Fluss | Δ Streuung |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| A → B | NT | gesamt | 20 | 7/2 | 0,10 | 0,02 | 0,0 | 6,8 | 1,3 |
| A → B | RE | gesamt | 10 | 0/1 | -0,00 | 0,06 | 0,0 | 0,9 | -4,5 |
| A → B | UA | gesamt | 20 | 2/7 | -0,16 | 0,05 | -0,5 | -2,0 | -0,9 |
| A → B | ZZ | gesamt | 10 | 1/0 | 0,15 | 0,06 | -0,5 | 3,3 | -3,1 |
| B → C | NT | gesamt | 17 | 3/3 | -0,11 | -0,05 | 2,0 | -0,7 | -2,9 |
| B → C | RE | gesamt | 8 | 0/2 | 0,17 | 0,26 | 6,0 | 2,7 | -2,0 |
| B → C | UA | gesamt | 19 | 5/4 | 0,00 | 0,03 | 1,0 | -0,5 | 6,0 |
| B → C | ZZ | gesamt | 10 | 3/2 | -0,12 | 0,10 | 0,0 | 3,3 | 0,0 |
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
| B | NT | 20 | 1,53 | 1,01 | 5,0 | 79,7 | 13,8 | BD |
| B | RE | 10 | 1,37 | 0,91 | 2,0 | 65,3 | 10,1 | AW;PD;ZZ |
| B | UA | 20 | 0,84 | 0,64 | 2,0 | 59,0 | 12,6 | AW;PD |
| B | ZZ | 10 | 1,82 | 1,22 | 8,0 | 75,6 | 6,9 | BD;RE |
| C | NT | 17 | 1,40 | 0,95 | 7,0 | 78,1 | 10,9 | BD |
| C | RE | 8 | 1,50 | 1,14 | 8,0 | 69,4 | 8,6 | AW;PD;ZZ |
| C | UA | 19 | 0,88 | 0,67 | 3,0 | 59,0 | 18,2 | AW;PD |
| C | ZZ | 10 | 1,70 | 1,32 | 8,0 | 79,0 | 6,9 | BD;RE |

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
| B | NT | 20 | 79,0 | 80,0 |
| B | RE | 10 | 74,0 | 70,0 |
| B | UA | 20 | 67,0 | 61,0 |
| B | ZZ | 10 | 80,0 | 78,0 |
| C | NT | 16 | 77,5 | 73,8 |
| C | RE | 8 | 85,0 | 57,5 |
| C | UA | 17 | 70,6 | 63,5 |
| C | ZZ | 9 | 82,2 | 82,2 |
| D | GF | 1 | 100,0 | 80,0 |
| D | NT | 1 | 100,0 | 80,0 |
| C+D | GF | 1 | 100,0 | 80,0 |
| C+D | NT | 17 | 78,8 | 74,1 |
| C+D | RE | 8 | 85,0 | 57,5 |
| C+D | UA | 17 | 70,6 | 63,5 |
| C+D | ZZ | 9 | 82,2 | 82,2 |

## Strategie und Messgrenzen

- **ZZ B (n=10):** 10 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 2 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 31 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ C (n=10):** 14 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 1 neues und 33 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HB (n=1):** 0 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 6 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HC (n=1):** 3 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 3 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **B / fluss-1812-1-7:** erstes legales Agendaangebot Zug 1, Einbau 17, Entwicklung 17, erste eigene Wertung nicht beobachtet.
- **C / fluss-1812-1-7:** erstes legales Agendaangebot Zug 4, Einbau 8, Entwicklung 8, erste eigene Wertung 9.
- **UA, Feld C+D (n=19):** 1323: enteredHand=24, offeredDirectWindows=139; 1327: chosen=10, credited=116, enteredHand=16, installed=10, offeredDirectWindows=95. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **RE, Feld C+D (n=8):** 1222: chosen=61, credited=119, enteredHand=18, installed=17, offeredDirectWindows=58; 1224: chosen=23, enteredHand=24, offeredDirectWindows=138; 1326: enteredHand=4, offeredDirectWindows=172. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **NT, Feld C+D (n=18):** 688: kein gezählter Fall; 1319: chosen=11, enteredHand=8, installed=7, offeredDirectWindows=75; 1321: chosen=3, credited=2, enteredHand=10, installed=1, offeredDirectWindows=249. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **GF, Feld C+D (n=1):** 1322: enteredHand=5, offeredDirectWindows=62. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **Prometheus:** 0 gemeinsame Verschleißereignisse, 0 beobachtete endende Teilbrüche, 0 volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.

Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.

## Nächste Schritte

1. Fehlende Schlüssel auf derselben Version nachholen. `partien.csv` weist jeden offenen Versuch aus; [Start und Resume](../messbetrieb.md).
2. Erst nach geprüften B/C- und Kreuzpaaren belastbare Deckänderungen empfehlen.

Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.
