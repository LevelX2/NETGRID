# DOT-001 · Schlussbericht zum Fortwahl-Piloten

**Pilot abgeschlossen, aber nicht positiv; kein Haupttraining freigeben.** 80 Ursprünge, 75 mit gültigem Vergleich, 7 mit mindestens einem belegten Siegerwechsel. Das misst den Ertrag ausgewählter Gegenwege, nicht die Spielstärke der Korp.

## Vorab festgelegte Kriterien

| Kriterium | Ergebnis | Grenze | Erfüllt |
|---|---:|---:|---|
| Vollständigkeit | 80 (40 + 40) | 80, je 40 | ja |
| Mindestens ein gültiger Vergleich | 75/80 (93,8 %) | mindestens 70 % | ja |
| Informative Ursprünge | 7 | mindestens 8 | nein |
| Informative Starts pro gemessener Worker-Stunde | 2,038 | mindestens 2 | ja |
| Technische Ausschlüsse auf Ursprungsebene | 2/80 (2,5 %) | höchstens 5 % | ja |
| Integritätsverletzungen | 0 | 0 | ja |

Automatische Gründe: `fewer_than_eight_informative_origins`.

| Gruppe | Starts | Gültig | Informativ | Worker-s | Informativ je h | T2 gültig |
|---|---:|---:|---:|---:|---:|---:|
| Ein Gegenweg | 40 | 37 | 2 | 6.001,698 | 1,2 | 0 |
| Bis zu zwei Gegenwege | 40 | 38 | 5 | 6.363,067 | 2,829 | 17 |
| Gesamt | 80 | 75 | 7 | 12.364,765 | 2,038 | 17 |

T2 war in 17/40 (42,5 %) der Zweiergruppe gültig (Soll ≥40 %). Die Rate der Zweiergruppe lag bei 2,829 gegenüber 1,2 je Worker-Stunde (Soll ≥15 % relativer Mehrertrag bei positiver Einserrate). Diese Zusatzkriterien sind bei nicht positivem Gesamtpiloten keine Freigabe. T2 kostete 1.029,343 gebuchte Sekunden, ermöglichte 1 Ursprüngen den einzigen gültigen Vergleich und 0 Ursprüngen ein Siegerwechselsignal, das T1 nicht geliefert hatte. Das ist der beobachtete Zusatz, nicht aus den Gruppendifferenzen geschätzte Kausalität.

## Wege und Spielbelege

172 gebuchte Versuche, 170 vollständig nativ nachgespielte Partien. 91 gültige Gegenwege; 1 Ursprünge mit mindestens einem Korp-Sieggewinn, 6 mit mindestens einem Korp-Siegverlust, 0 in beiden Kategorien dieser Zählung. Bei 68 gültigen Ursprüngen änderte kein Gegenweg den Sieger. 4 Ursprünge ohne freie Alternative. Punktedifferenzen allein zählen nicht.

| Ursprung | Weg | Index (ab 0) | B → Gegenaktion | Rolle / Zieltyp | Sieger und Punkte (Korp:Runner) | Rohbelege |
|---|---|---:|---|---|---|---|
g2-pilot-6 | T1 | 68 | `install_card` → `gain_credit` | economy / unbekannt | Korp 7:2 → Runner 4:8 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-6-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-6-t1-1.json.gz)
g2-pilot-10 | T1 | 20 | `play_operation` → `gain_credit` | economy / unbekannt | Runner 1:7 → Korp 8:6 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-10-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-10-t1-1.json.gz)
g2-pilot-18 | T1 | 86 | `gain_credit` → `install_card` | hand / remote | Korp 7:5 → Runner 4:8 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-18-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-18-t1-1.json.gz)
g2-pilot-22 | T1 | 222 | `gain_credit` → `install_card` | score / remote | Korp 7:4 → Runner 5:4 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-22-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-22-t1-1.json.gz)
g2-pilot-22 | T2 | 222 | `gain_credit` → `install_card` | score / remote | Korp 7:4 → Runner 5:4 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-22-b-1.json.gz) · [T2](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-22-t2-1.json.gz)
g2-pilot-33 | T1 | 25 | `install_card` → `gain_credit` | economy / unbekannt | Korp 8:4 → Runner 1:7 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-33-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-33-t1-1.json.gz)
g2-pilot-36 | T1 | 19 | `gain_credit` → `install_card` | defense / hq | Korp 7:2 → Runner 3:10 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-36-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-36-t1-1.json.gz)
g2-pilot-36 | T2 | 19 | `gain_credit` → `install_card` | score / new | Korp 7:2 → Runner 4:9 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-36-b-1.json.gz) · [T2](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-36-t2-1.json.gz)
g2-pilot-79 | T1 | 81 | `install_card` → `gain_credit` | ambush / new | Korp 7:5 → Runner 5:9 | [B](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-79-b-1.json.gz) · [T1](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/played/g2-pilot-79-t1-1.json.gz)

Die Belege verweisen auf exakte Datenbytes mit den tatsächlichen Aktionen und Zustandsbelegen am genannten Index. Sie zeigen den beobachteten Verlauf, nicht einen isolierten Kausaleffekt der Aktion.

- **Gewinnbeispiel 10/T1 (Index 20, Wirtschaft):** Kredit nehmen statt Operation. Im unmittelbaren Verlauf in beiden Fällen Entwicklung bei 21 und Run auf r1 bei 23, Rez bei 24 und erfolgloses Ende bei 25. Die Spiele gehen erst darüber hinaus deutlich auseinander: 149 gegenüber 416 Aktionen, Runner 1:7 gegenüber Korp 8:6.
- **Verlustbeispiel 22/T1 (Index 222, Wertung/Nebenfort):** Agenda in r2 installieren statt Kredit nehmen. In T greift der Runner r2 bei 225 an, Korp rezzt bei 226; B nimmt bei 225–227 Credits. B endet 7:4 für Korp, T 5:4 bei leerem F&E und Runner-Sieg.
- **Verlustbeispiel 36/T1 (Index 19, Verteidigung/HQ):** ICE an HQ installieren statt Kredit nehmen. Der Run bei 23 geht in B an HQ, in T an F&E. Beide Runs enden nach einem Rez erfolglos, trotzdem fällt der Endstand von Korp-Sieg 7:2 auf Runner-Sieg 3:10.

- **Letzter zusätzlicher Siegerwechsel 79/T1 (Index 81, Hinterhalt/neues Fort):** Kredit nehmen statt installieren. B spielt bei Index 82 eine Operation; T nimmt noch einen Kredit. B gewinnt 7:5 (410 Aktionen), T verliert 5:9 (470). Das ist eine beobachtete Abzweigung, kein isolierter Nachweis eines Schadens durch die Kreditaktion.

### Warum viele Vergleiche kein Siegerwechselsignal lieferten

1. **Gleicher Sieger trotz gültigem Gegenweg:** 68 von 75 gültigen Ursprüngen. Daraus folgt nicht, dass die Aktionen oder Punktestände gleich waren.
2. **Begrenzte Auswahlfenster:** 5515 vermessene B-Fenster, 1186 freie Auswertungsaufrufe und 452 zulässige Entscheidungen (796 Alternativen) haben unterschiedliche Nenner. Häufig waren Ausschlussmarkierungen außerhalb der Mitte (1410), Priorität (1350) und Einzweck (859); das sind Fallzählungen aus den Beobachtungen, keine eindeutigen Ursprünge oder nachgewiesenen Fehler.
3. **Kein gültiges Paar an 5 Ursprüngen:** 4 ohne freie Alternative. Technische Ausschlüsse separat zählen; ein zweiter gültiger Weg kann einen Ursprung trotz Timeout verwertbar machen.

## Diagnose ohne Änderung der Wahl

Über alle 170 Replays: 932 einfache Kreditaktionen bei mindestens zehn Korp-Credits und legalem Agendaeinbau; 163 vollständige Drei-Klick-Geldzüge unter diesen Eingangsbedingungen. Bei 144 Partien wurde ein Agendaeinbau beobachtet, bei 122 eine Korp-Wertung. 1744 beobachtete Korp-Zugfenster mit Agenda in HQ nach Definition des Berichts; 13 beobachtete Agenda-Abwürfe aus HQ, 5 Steals aus dem Archiv, davon 5 aus direkt zuvor nachgewiesenem HQ-Abwurf ohne Zwischenstation. 6 Partien endeten, weil F&E leer war. Die Werte nach B/T, Gruppe, Deckfamilie, Präferenz, Rolle und Zieltyp stehen im [maschinenlesbaren Aggregat](corp-g2-fortwahl-results.json). Das engere Muster eines nachweislich abgewiesenen ICE am selben Fort bleibt ohne gebundene Belege unbekannt; ein lediglich legales ICE reicht nicht. Beobachtete Einbauten, Rez und Runs belegen keine Schutzkausalität.

## Reproduzierbarkeit und Zeit

- [Auftrags-Draft #48](https://github.com/LevelX2/NETGRID/pull/48) · [Daten-Draft #50](https://github.com/LevelX2/NETGRID/pull/50) · [finaler Datenindex](https://github.com/LevelX2/NETGRID/blob/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1/index.json), Datencommit `8052678718403935450b98698fb637945b364f5c`, unveränderter Ausführungscommit `45458fbd44a134cffaed3911bbbe8d48f6b675e8`.
- Gerundete gemessene Pilot-Worker-Zeit: 12.364,765 s (3,43 h). Separat 12.600 s vorsichtige Obergrenze für zwei verlorene Cloud-Anläufe (nicht gemessen und nicht als Spielresultat verbucht) und 128,724 s für die getrennte B20-Diagnose. Reale Dauer: rund 5 h 15 min von Spielbeginn bis zur letzten Partie, einschließlich Pausen, Sicherungsfenstern und Cloud-Wiederanläufen. Der finale Neuaufbau und native Replay-Prüfung benötigten 228 s, die Schlussauswertung 276 s; früherer Sicherungsaufwand ist nicht durchgehend sekundengenau protokolliert.
- [Ausführbare Prüfschritte](corp-g2-fortwahl-pilot.md). Zwei Cloud-Resets sind bei 10/80 dokumentiert. Danach wurden zusätzliche kleinere Wiederanlaufpunkte mit abgeschlossenen Einzelpartien und gegebenenfalls separater offener Reservierung neben den verpflichtenden 5er-Ständen nachgewiesen.
- Die bekannte B20-Unterbrechung wurde separat als Korp-Planvalidierungsfehler reproduziert, kein Timeout. Im Pilot bleibt das ursprüngliche Ergebnis unverändert. Kein unabhängiger Prüfsatz geöffnet, kein Haupttraining, kein Modell aktiviert und nichts gemergt.

## Empfohlener nächster Schritt

Kein Haupttraining aus diesem Pilot freigeben. Erst den reproduzierten Planvalidierungsfehler als getrennten Produktauftrag beheben und die Auswahl mit einem vorab festgelegten Fokus auf wirklich unterschiedliche ausführbare Entscheidungen erneut prüfen. Falls zwei Gegenwege erneut getestet werden, den Zusatznutzen von T2 vorab als *zusätzliche gültige oder informative Ursprünge* messen, statt ihn aus dem Gruppenmittel abzuleiten. Hier lieferte T2 genau einen sonst fehlenden gültigen Vergleich, aber keinen zusätzlichen Ursprung mit Siegerwechsel. Die höhere beobachtete Rate der Zweiergruppe allein rechtfertigt den Zusatzaufwand nicht.

## Prüfnachweise

- Erster Neuaufbau nach Ursprung 1 samt nachgewiesenem Schutz gegen Doppelzählung: `58ff89fb84a67abecf84584b09ef84e35ead211c` im Daten-Draft.
- Finaler Neuaufbau aus einem frischen GitHub-Abruf einschließlich SHA-256 aller Nutzdateien, neuer POSIX-Ablage, Journal- und Budgetprüfung und 170 vollständiger nativer Replays: 530 s einschließlich Abruf, Prüfung und Auswertung. Kein offener Weg. Der Datenkopf wurde zusätzlich als offener Draft-PR bestätigt.
- Implementierungsprüfungen: 34 G2-Tests, vier Exportprüfungen, 66 betroffene KI-Regressionstests sowie gezielter G2-Typecheck und Strukturprüfungen bestanden. Für die Schlusswerkzeuge zusätzlich strikter Typecheck mit der Projektkonfiguration, Python-Syntaxprüfung sowie Wiederholung der Ergebnisaggregation an der ersten Hälfte und am finalen Stand. Kein zusätzlicher globaler GitHub-CI-Erfolg behauptet.

