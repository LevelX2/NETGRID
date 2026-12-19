# Wartungsfenster: Deckvergleich

**Fortsetzbarer Zwischenstand:** 7/420 Schlüssel bearbeitet, 7 mit regulärem Ende und erfolgreichem Replay, 413 offen. Technischer Kontrollfall separat.

Produktbasis `3c8970b2f5331ce51f7b590232f9f694796b2194`; gebundener Messwerkzeug-Commit `ef1ce01eff4a8095c0c77868db65c423c0c4f3d5`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.

| Gruppe | Soll | Gültig | Offen | Andere Status |
|---|---:|---:|---:|---|
| B | 100 | 1 | 99 | – |
| C | 100 | 1 | 99 | – |
| D | 80 | 1 | 79 | – |
| X | 40 | 1 | 39 | – |
| Y | 40 | 1 | 39 | – |
| HB | 30 | 1 | 29 | – |
| HC | 30 | 1 | 29 | – |

Der Beobachter veränderte im Abgleich für `B/1/fluss-1812-1-7` weder Ausgang noch Endhash (271 Aktionen, `fnv1a:e3655729`).
Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: valid; 383 Aktionen; Replay: True.
Partielaufzeit: Median 71,0 s, Summe 0,19 Worker-Stunden; das ist keine Wandzeit.
Maximal beobachteter Speicher eines Partieworkers: 1450 MiB.

## Fünf Kennzahlen

Erst Quotienten pro Partie, dann Mittel über Partien. Leere Wirtschaftswerte haben keinen gültigen Nenner oder eine offene Quellenzuordnung. Beim Tempo liegt „nie“ hinter den erreichten Zügen. Fluss und Streuung stehen in Prozent bzw. Prozentpunkten. Gruppenprofile ohne Paarfilter sind deskriptiv; verglichene Nenner stehen in der Paartabelle.

| Gruppe | Deck | n | Credits/Klick (n) | Karten/Zug | Tempo | Fluss (n) | Streuung | Siege |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | NT · Noch eine Tür | 30 | 1,39 (30) | 0,92 | 5,5 | 69,7 (30) | 17,0 | 10 |
| A | RE · Restwert-Express | 40 | 1,31 (38) | 0,79 | 2,0 | 72,4 (39) | 18,6 | 33 |
| A | UA · Umweg übers Archiv | 40 | 1,05 (40) | 0,60 | 2,0 | 66,7 (40) | 15,7 | 26 |
| A | ZZ · Zoll oder Zunder | 30 | 1,61 (30) | 1,02 | 9,0 | 64,7 (30) | 17,1 | 8 |
| B | UA · Umweg übers Archiv | 1 | 1,19 (1) | 0,88 | 2,0 | 62,5 (1) | 0,0 | 1 |
| B | ZZ · Zoll oder Zunder | 1 | 1,48 (1) | 1,41 | 17,0 | 76,5 (1) | 0,0 | 0 |
| C | UA · Umweg übers Archiv | 1 | 0,77 (1) | 0,67 | 3,0 | 55,6 (1) | 0,0 | 0 |
| C | ZZ · Zoll oder Zunder | 1 | 1,00 (1) | 1,05 | 8,0 | 72,2 (1) | 0,0 | 1 |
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
| C+D | NT · Noch eine Tür | 1 | 1,54 (1) | 0,88 | 4,0 | 75,0 (1) | 0,0 | 1 |
| C+D | UA · Umweg übers Archiv | 1 | 0,77 (1) | 0,67 | 3,0 | 55,6 (1) | 0,0 | 0 |
| C+D | ZZ · Zoll oder Zunder | 1 | 1,00 (1) | 1,05 | 8,0 | 72,2 (1) | 0,0 | 1 |

## Gepaarte Vergleiche und Gegenbeispiele

A → B misst den Softwarewechsel; B → C bei festen Gegnern den Listenwechsel. In internen Paarungen isolieren B → X und Y → C die Runner-Liste, B → Y und X → C die Korp-Liste. Die Kontrollgruppen HB/HC verwenden frische Seeds. Die Gewinnerwechsel zählen nur vollständige Paare; kleinere Reihen sind explorativ.

| Vergleich | Deck | Gegner | n | Siege +/− | Δ Credits/Klick | Δ Karten/Zug | Δ Tempo | Δ Fluss | Δ Streuung |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| A → B | UA | gesamt | 1 | 0/0 | 0,03 | 0,08 | 0,0 | -5,9 | 0,0 |
| A → B | ZZ | gesamt | 1 | 0/0 | 0,19 | 0,31 | – | 21,5 | 0,0 |
| B → C | UA | gesamt | 1 | 0/1 | -0,42 | -0,22 | 1,0 | -6,9 | 0,0 |
| B → C | ZZ | gesamt | 1 | 1/0 | -0,48 | -0,36 | -9,0 | -4,2 | 0,0 |
| HB → HC | UA | gesamt | 1 | 0/0 | – | -0,11 | -11,0 | -10,2 | 0,0 |
| HB → HC | ZZ | gesamt | 1 | 0/0 | -0,10 | -0,01 | 1,0 | 0,9 | 0,0 |

Prozent- und Siegdifferenzen aus kleinen Gegnerzellen sind kein Nachweis allgemeiner Stärke. Die exakten gepaarten p-Werte sind explorativ und nicht für Mehrfachvergleiche korrigiert. Gegenläufige Siegerwechsel bleiben sichtbar; je Partie werden die Perspektiven nicht als zwei unabhängige Spiele behandelt.

## Strategie und Messgrenzen

- **ZZ B (n=1):** 4 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 1 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 1 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ C (n=1):** 0 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 3 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HB (n=1):** 0 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 6 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **ZZ HC (n=1):** 3 Geldklicks bei legalem Agendaangebot ab zehn Credits; darin 0 mit gleichgerichtetem legalem ICE-Angebot; 0 komplette Dreierfolgen, davon 0 mit zusätzlicher Schutzdiagnose. Agendaeinbauten: 0 neues und 3 bestehendes Fort; 0 Agendaabwürfe aus HQ, 0 Archivverluste.
- **B / fluss-1812-1-7:** erstes legales Agendaangebot Zug 1, Einbau 17, Entwicklung 17, erste eigene Wertung nicht beobachtet.
- **C / fluss-1812-1-7:** erstes legales Agendaangebot Zug 4, Einbau 8, Entwicklung 8, erste eigene Wertung 9.
- **UA, Feld C+D (n=1):** 1323: enteredHand=1; 1327: enteredHand=1. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **NT, Feld C+D (n=1):** 688: kein gezählter Fall; 1319: kein gezählter Fall; 1321: kein gezählter Fall. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **GF, Feld C+D (n=1):** 1322: enteredHand=5, offeredDirectWindows=62. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.
- **Prometheus:** 0 gemeinsame Verschleißereignisse, 0 beobachtete endende Teilbrüche, 0 volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.

Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.

## Nächste Schritte

1. Fehlende Schlüssel auf derselben Version nachholen. `partien.csv` weist jeden offenen Versuch aus; [Start und Resume](../messbetrieb.md).
2. Erst nach geprüften B/C- und Kreuzpaaren belastbare Deckänderungen empfehlen.

Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.
