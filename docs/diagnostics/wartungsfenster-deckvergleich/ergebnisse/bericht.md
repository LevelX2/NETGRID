# Wartungsfenster: Deckvergleich

**Fortsetzbarer Zwischenstand:** 37/420 Schlüssel bearbeitet, 36 mit regulärem Ende und erfolgreichem Replay, 383 offen. Technischer Kontrollfall separat.

Produktbasis `3c8970b2f5331ce51f7b590232f9f694796b2194`; gebundener Messwerkzeug-Commit `ef1ce01eff4a8095c0c77868db65c423c0c4f3d5`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.

| Gruppe | Soll | Gültig | Offen | Andere Status |
|---|---:|---:|---:|---|
| B | 100 | 15 | 85 | – |
| C | 100 | 16 | 83 | runtime_failure: 1 |
| D | 80 | 1 | 79 | – |
| X | 40 | 1 | 39 | – |
| Y | 40 | 1 | 39 | – |
| HB | 30 | 1 | 29 | – |
| HC | 30 | 1 | 29 | – |

Der Beobachter veränderte im Abgleich für `B/1/fluss-1812-1-7` weder Ausgang noch Endhash (271 Aktionen, `fnv1a:e3655729`).
Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: valid; 383 Aktionen; Replay: True.
Partielaufzeit: Median 68,8 s, Summe 0,83 Worker-Stunden; das ist keine Wandzeit.
Maximal beobachteter Speicher eines Partieworkers: 1524 MiB.

## Fünf Kennzahlen

Erst Quotienten pro Partie, dann Mittel über Partien. Leere Wirtschaftswerte haben keinen gültigen Nenner oder eine offene Quellenzuordnung. Beim Tempo liegt „nie“ hinter den erreichten Zügen. Fluss und Streuung stehen in Prozent bzw. Prozentpunkten. Gruppenprofile ohne Paarfilter sind deskriptiv; verglichene Nenner stehen in der Paartabelle.

| Gruppe | Deck | n | Credits/Klick (n) | Karten/Zug | Tempo | Fluss (n) | Streuung | Siege |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT · Noch eine Tür | 30 | 1,39 (30) | 0,92 | 5,5 | 69,7 (30) | 17,0 | 10 |
| A | RE · Restwert-Express | 40 | 1,31 (38) | 0,79 | 2,0 | 72,4 (39) | 18,6 | 33 |
| A | UA · Umweg übers Archiv | 40 | 1,05 (40) | 0,60 | 2,0 | 66,7 (40) | 15,7 | 26 |
| A | ZZ · Zoll oder Zunder | 30 | 1,61 (30) | 1,02 | 9,0 | 64,7 (30) | 17,1 | 8 |
| B | NT · Noch eine Tür | 10 | 1,58 (10) | 0,95 | 4,5 | 81,9 (10) | 13,8 | 8 |
| B | UA · Umweg übers Archiv | 15 | 0,82 (7) | 0,63 | 2,0 | 56,5 (15) | 12,9 | 5 |
| B | ZZ · Zoll oder Zunder | 5 | 1,66 (5) | 1,23 | 8,0 | 72,0 (5) | 3,9 | 2 |
| C | NT · Noch eine Tür | 9 | 1,41 (9) | 0,87 | 7,0 | 75,8 (9) | 13,1 | 6 |
| C | UA · Umweg übers Archiv | 16 | 0,85 (14) | 0,69 | 3,5 | 57,0 (16) | 16,8 | 6 |
| C | ZZ · Zoll oder Zunder | 7 | 1,70 (7) | 1,22 | 8,0 | 80,9 (7) | 6,0 | 4 |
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
| C+D | NT · Noch eine Tür | 10 | 1,43 (10) | 0,87 | 6,5 | 75,7 (10) | 12,5 | 7 |
| C+D | UA · Umweg übers Archiv | 16 | 0,85 (14) | 0,69 | 3,5 | 57,0 (16) | 16,8 | 6 |
| C+D | ZZ · Zoll oder Zunder | 7 | 1,70 (7) | 1,22 | 8,0 | 80,9 (7) | 6,0 | 4 |

## Gepaarte Vergleiche und Gegenbeispiele

A → B misst den Softwarewechsel; B → C bei festen Gegnern den Listenwechsel. In internen Paarungen isolieren B → X und Y → C die Runner-Liste, B → Y und X → C die Korp-Liste. Die Kontrollgruppen HB/HC verwenden frische Seeds. Die Gewinnerwechsel zählen nur vollständige Paare; kleinere Reihen sind explorativ.

| Vergleich | Deck | Gegner | n | Siege +/− | Δ Credits/Klick | Δ Karten/Zug | Δ Tempo | Δ Fluss | Δ Streuung |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| A → B | NT | gesamt | 10 | 6/2 | 0,21 | -0,01 | -0,5 | 8,6 | 0,4 |
| A → B | UA | gesamt | 15 | 2/7 | -0,24 | 0,03 | -1,0 | -5,5 | -2,1 |
| A → B | ZZ | gesamt | 5 | 1/0 | -0,03 | 0,10 | -1,0 | 4,7 | -7,6 |
| B → C | NT | gesamt | 9 | 1/3 | -0,20 | -0,08 | 3,0 | -7,6 | -0,6 |
| B → C | UA | gesamt | 14 | 4/3 | 0,03 | 0,03 | 1,0 | -1,3 | 5,0 |
| B → C | ZZ | gesamt | 5 | 2/1 | 0,12 | 0,04 | 1,0 | 8,2 | 2,8 |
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
| B | NT | 10 | 1,58 | 0,95 | 4,5 | 81,9 | 13,8 | BD;RE |
| B | RE | 0 | – | – | – | – | – | AW;NT;PD;ZZ |
| B | UA | 15 | 0,85 | 0,66 | 2,0 | 56,8 | 12,1 | AW;PD |
| B | ZZ | 5 | 1,66 | 1,23 | 8,0 | 72,0 | 3,9 | BD;RE |
| C | NT | 9 | 1,41 | 0,87 | 7,0 | 75,8 | 13,1 | BD;RE |
| C | RE | 0 | – | – | – | – | – | AW;NT;PD;ZZ |
| C | UA | 16 | 0,85 | 0,69 | 3,0 | 58,1 | 16,5 | AW;PD |
| C | ZZ | 7 | 1,70 | 1,22 | 8,0 | 80,9 | 6,0 | BD;RE |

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
| B | NT | 10 | 78,0 | 76,0 |
| B | UA | 15 | 62,7 | 60,0 |
| B | ZZ | 5 | 72,0 | 80,0 |
| C | NT | 8 | 72,5 | 72,5 |
| C | UA | 15 | 68,0 | 65,3 |
| C | ZZ | 7 | 80,0 | 85,7 |
| D | GF | 1 | 100,0 | 80,0 |
| D | NT | 1 | 100,0 | 80,0 |
| C+D | GF | 1 | 100,0 | 80,0 |
| C+D | NT | 9 | 75,6 | 73,3 |
| C+D | UA | 15 | 68,0 | 65,3 |
| C+D | ZZ | 7 | 80,0 | 85,7 |

## Strategie und Messgrenzen

- **ZZ B (n=5):** 10 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 2 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 10 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ C (n=7):** 8 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 24 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HB (n=1):** 0 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 6 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HC (n=1):** 3 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 3 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **B / fluss-1812-1-7:** erstes legales Agendaangebot Zug 1, Einbau 17, Entwicklung 17, erste eigene Wertung nicht beobachtet.
- **C / fluss-1812-1-7:** erstes legales Agendaangebot Zug 4, Einbau 8, Entwicklung 8, erste eigene Wertung 9.
- **UA, Feld C+D (n=16):** 1323: enteredHand=20, offeredDirectWindows=114; 1327: chosen=10, credited=116, enteredHand=13, installed=10, offeredDirectWindows=78. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **NT, Feld C+D (n=10):** 688: kein gezählter Fall; 1319: chosen=8, enteredHand=5, installed=5, offeredDirectWindows=32; 1321: enteredHand=6, offeredDirectWindows=132. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **GF, Feld C+D (n=1):** 1322: enteredHand=5, offeredDirectWindows=62. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **Prometheus:** 0 gemeinsame Verschleißereignisse, 0 beobachtete endende Teilbrüche, 0 volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.

Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.

## Nächste Schritte

1. Fehlende Schlüssel auf derselben Version nachholen. `partien.csv` weist jeden offenen Versuch aus; [Start und Resume](../messbetrieb.md).
2. Erst nach geprüften B/C- und Kreuzpaaren belastbare Deckänderungen empfehlen.

Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.
