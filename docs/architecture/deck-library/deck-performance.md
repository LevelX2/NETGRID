# Deckleistung messen und beurteilen

Stand 01.01.2027 · Messfassung 3 · Fachvertrag für Auswertung und Vergleich

**Wie zuverlässig kommt eine konkrete Kartenliste ins Spiel, und was erreicht
sie mit den verfügbaren Zügen?** Die fünf Werte beschreiben die gespielten
Partien. Wer das Deck steuert, auf welchen Gegner es trifft und welche Regeln
gelten, beeinflusst das Ergebnis. Eine Gesamtnote für die Deckqualität oder
allgemeine Grenzwerte für „gut spielbar“ sind bisher nicht belegt.

## Grundplan

Ziel ist eine nachvollziehbare Antwort auf drei Fragen. **Wie kommt das Deck
ins Spiel, wo verliert es Fortschritt und was kann man daran ändern?**
Die fünf Kennzahlen zeigen, wo sich ein Blick auf die Partien lohnt.
Für die Ursache brauchen wir den konkreten Spielverlauf und eine Gegenprobe.

| Aufgabe | Welche Partien eignen sich? | Was soll daraus entstehen? |
| --- | --- | --- |
| Technische Fehler vor dem Online-Spiel finden | Wechselnde Standarddecks, bisher seltene Paarungen und weitere Formate wie Unlimited | Reproduzierbare Fehlstarts, gezielte Korrekturen und einzeln geprüfte Nachspiele |
| Decks fair vergleichen | Feste Gegner, gleich viele Partien je Paarung, gleiche Bedingungen innerhalb des Vergleichs | Ein Profil je Deck und Gegner mit Fallzahlen, Streuung und Unsicherheit |
| Deck, KI und Regeln auseinanderhalten | Auffällige Stellungen, passende unauffällige Verläufe und kontrollierte Änderungen | Eine belegte Erklärung für die Entscheidung und eine getrennte Messung ihrer Wirkung |
| Orientierung für Menschen gewinnen | Dieselbe Liste gegen vergleichbare Gegner, getrennt nach Steuerung | Vergleichswerte nach Seite und Spielweise, sobald genügend Beobachtungen vorliegen |

Die allgemeine Deckwertung darf gültige Partien mehrerer Builds bündeln.
Die einzelnen Revisionen bleiben erhalten. Für eine konkrete Änderungsfrage
vergleichen wir die passenden Teilmengen. Der wechselnde Gegneranteil im
Labor kann einen Gesamtwert bewegen, obwohl sich das Deck selbst nicht
geändert hat. Ein fester Gegnerkreis dient deshalb als zusätzlicher
Vergleich außerhalb des Spiels. Auswahl, Editor und Ergebnisdialog bleiben
kompakt. Das Labor wird über die CLI bedient.

## Stand und Zuständigkeiten

- Das [Decklabor](deck-lab.md) führt lokale KI-Pläne über eine
  Warteschlange aus. Nach einer vollständig abgearbeiteten Etappe ergänzt der
  Hauptcheckout die gemeinsame Deckwertung um alle einzeln geprüften Partien.
  Fehlversuche bleiben zur Diagnose im Labor. Für die Netzversion nimmt der
  nächste Linux-Export die freigegebenen Standarddeck-Messungen mit.

- Die [Aufbewahrung im Labor](deck-lab.md#was-bleibt-nach-einer-serie-erhalten)
  erhält die fünf berechneten Kennzahlen je Partie und Seite dauerhaft.
  Filter, Stichproben, Deckvergleiche und Buildauswahl arbeiten mit diesen
  Werten. Die Archivierung ändert weder Messfassung noch Gewichtung.

- Die [Anzeige für Standarddecks und eigene Decks](README.md#deckleistung-in-auswahl-und-editor)
  ist in `main` enthalten. Build 12346 (`f7b7c284d9`) integriert die
  verdichtete Anzeige, gespeicherte Wertungen, Buildauswahl und Referenzdaten.
  Der tatsächlich laufende Server kann einen anderen Stand haben.
- Das [Runbook zur Deckmessung](../../runbooks/ai-selfplay-evidence-registry.md#automatische-deckmessung)
  führt Berechnungsregeln, Speicherorte, Import, Nachmessung und Befehle.
  Der [Linux-Betrieb](../../runbooks/linux-release-output.md) ist separat dokumentiert.
- Die [Lesehilfe für Spielende](../../wiki/Deck-building.md#read-deck-performance)
  erklärt Fallzahlen und Veränderungen des Durchschnitts. Für den
  [aktuellen Laborbestand](../../runbooks/deck-lab.md#bestand-prüfen)
  die Aufträge und die Messdatenbank abgleichen. Private Berichte liegen
  unter `docs/Berichte/Decklabor/` außerhalb von Git.

## Was im Spiel sichtbar sein soll

Offener Befund vom 24.12.2026: Im synthetischen Fall von
[TQ-24-F13](https://chatgpt.com/space/page_77dafede443481918325255c52c806ba)
zählt das allgemeine menschliche Deckprofil dieselbe Partie nach nativem und
portablem VPS-Import doppelt: vier statt drei eindeutige Spiele. Die
Sample-Bildung in `packages/ai/src/deck-performance-local.ts` verwendet für
menschliche Partien die je Repräsentation unterschiedliche Match-ID. Das
partiespezifische Vergleichsprofil schließt beide Repräsentationen korrekt
aus. Ein Vorkommen in echten Daten ist nicht nachgewiesen; Produktkorrektur
und gezielte Nachprüfung bleiben offen.

Im Deckdialog genügt pro Steuerung **eine Zusammenfassung mit Zahl der
Partien und unterschiedlichen gegnerischen Kartenlisten**. Die Auswahl
„Mensch“ oder „KI“ gilt für die Seite des betrachteten Decks. Spielt ein
Mensch den Konzern gegen eine Runner-KI, zählt die Partie beim Konzern unter
„Mensch“ und beim Runner unter „KI“. „Mensch“ umfasst alle menschlichen
Spieler dieser Liste im jeweiligen Bestand. Der Dialog ist keine persönliche
Spielerstatistik. Eine bis vier Partien erhalten einen Stichprobenhinweis.

Die Auswertung benötigt keinen Debugmodus. Eine regulär beendete, erfolgreich
gemessene Partie aktualisiert die betroffenen Wertungen beim Speichern.
Erneutes Öffnen liest diese Werte. Es gibt keine Auswahl einzelner Partien
und keinen Start von KI-Serien im Dialog. Einzeldiagnosen, Gegnervergleiche
und Serien gehören in die Auswertung außerhalb der Spieloberfläche.

## Deckleistung nach Spielende

Wertungsfrei abgebrochene Mensch-gegen-KI-Partien werden wie andere
unterbrochene Verläufe höchstens als technische `interrupted`-Beobachtung
gesichert; die Deckwertungsstichproben verwenden ausschließlich tatsächlich
beendete (`finished`) Spiele. Frühere Deck- oder Serienwertungen bleiben
unverändert.

„Deckleistung“ im Ergebnisdialog öffnet zunächst den bisherigen Durchschnitt.
„Vergleich mit dieser Partie“ zeigt je Kennzahl zwei Balken übereinander.
Oben steht der bisherige Durchschnitt (blau schraffiert), unten der Wert
der Partie (türkis). Beide verwenden denselben Nullpunkt und Maßstab.
Negative Werte reichen nach links. Beim Tempo steht ein kürzerer Balken
für einen früheren Start. Die Skalen gelten je Kennzahl und stellen keine
Zielwerte dar. Beim Aufklappen erscheinen Zahlen, Differenz und Erklärung.
Ein fehlender Wert wird als Hinweis ausgewiesen. Eine gemessene Null hat
eine Markierung am Nullpunkt.
Ohne bisherige Vergleichsgruppe sind die verfügbaren Einzelwerte direkt
sichtbar. Die Seitenauswahl wechselt das gespielte Deck. Die Wahl „Mensch“
oder „KI“ wechselt nur die Vergleichsgruppe, nicht die angezeigte Einzelpartie
oder ihre tatsächliche Steuerung. Eine bis vier Vergleichspartien bleiben
als kleine Stichprobe erkennbar.

`GET /api/matches/{matchId}/deck-performance` ist auf das gespeicherte Ergebnis
begrenzt und übernimmt die Zugangsgrenze des Replays: öffentliches Ergebnis
oder passende Teilnehmer-Session. Die mit `deckSide` betrachtete Seite und
die mit `side` authentifizierte Teilnehmerseite sind getrennt. Der Server
verwendet den gebundenen Spielschnappschuss und die bei der Speicherung
erfasste Deckversion, nicht die aktuelle Deckbibliothek. Er gibt ausschließlich
Steuerung, fünf Kennzahlen und Fallzahlen aus. Spielstände, Kennungen,
Kartendaten und Vergleichsschlüssel verlassen den Server nicht.

Der Durchschnitt verwendet die gültigen, deduplizierten Mitglieder der
bisherigen Deckwertung, lässt aber alle Messfassungen dieser Partie weg.
Die Anzeige bildet die Differenz aus den ungerundeten Dezimalwerten.
Genau halbe Schritte rundet sie vom Nullpunkt weg. So ergibt der Anstieg
von 1,12 auf 1,125 eine Differenz von +0,01, der Rückgang −0,01.
Beispiel: Bei einer bisherigen Wirksamkeit von `(1 + 7) × 10 / (1 + 5)`
und einem alternativen Sieg mit Punkteziel 7 nach einem eigenen Zug lautet
der Vergleich 13,33 zu 70,00, Differenz +56,67 Punkte je zehn Züge.
„Partie noch nicht gemessen“ ist kein Nullwert; die bisherige Gruppe kann
trotzdem sichtbar sein. Ein Abruffehler wird getrennt angezeigt. Die
vorberechnete Deckauswahl, der Editor und die Speicherung bleiben unverändert.

## Die fünf Werte zusammen lesen

| Kennzahl | Frage und Einheit | Wichtige Grenze |
| --- | --- | --- |
| Wirtschaftlichkeit | Wie viele Netto-Credits bringt ein Wirtschaftsklick? | Hohe Erträge können ungenutzt bleiben. Fehlende Zuordnung oder kein Wirtschaftsklick ergibt keinen Wert. |
| Durchsatz | Wie viele direkte Installationen, Ereignisse und Operationen spielt die Seite je angefangenem eigenen Zug? | Ein bereits aufgebautes Deck kann mit wenigen neuen Karten wirksam sein. |
| Tempo | In welchem eigenen Zug gelingt der erste Agendaerfolg oder sind zwei Installationen und ein Zugriff bzw. eine normale Agendaentwicklung erreicht? | Früher ist schneller. Die Bedingungen dürfen sich über mehrere Züge aufbauen. Auch die Zahl der Partien ohne Start prüfen. |
| Spielfluss | In welchem Anteil der vollständigen eigenen Züge gibt es mindestens einen erfassten Fortschritt? | Mehrere Fortschritte im selben Zug zählen einmal. Reine Vorbereitung oder gute Verteidigung kann ungezählt bleiben. |
| Wirksamkeit | Wie viele gewertete Punkte erzielt die Seite je zehn eigene Züge? | Ein Sieg zählt das volle Punkteziel, auch bei alternativer Siegbedingung. Sonst zählen die erreichten Agendapunkte. Sieggrund und Gegner mitprüfen. |

Die [Berechnungen](../../runbooks/ai-selfplay-evidence-registry.md#kennzahlen-in-messfassung-3)
vermeiden den Einfluss bloßer Partielänge auf Summen. Wirtschaftlichkeit,
Durchsatz und Spielfluss mitteln die bestimmbaren Partiewerte. Tempo ist
der Median der Startzüge. Ausgebliebene Starts stehen am Ende. Erreicht
die Mitte diese Gruppe, bleibt das Tempo offen. Wirksamkeit ist
`10 × Summe der gewerteten Punkte / Summe der begonnenen eigenen Züge`.
Hier zählt jeder Zug gleich. Ein Strich bedeutet „nicht bestimmbar“.
Streuung, Siegquote, längste Pause und Geldreserve helfen bei der Diagnose.
In älteren Berichten stand **Streuung** an fünfter Stelle. Heute ist es
**Wirksamkeit**.

## Was die bisherigen Vergleiche zeigen

- **Gegnereinfluss.** Die erste Serie umfasste zehn Paarungen mit je zehn
  regulären Partien. Bei „Zoll oder Zunder“ lag der Spielfluss gegen Big Dig
  bei 52 %, gegen die beiden Set-Runner bei rund 70 %. Ein anderer Anteil
  dieser Gegner verschiebt schon für sich den Gesamtwert.
- **Deck oder KI.** In drei Partien ohne Start bot die Engine der Korp-KI
  legale Agendaeinbauten an. Die KI hielt den Schutz für unzureichend,
  verwarf auch ICE-Aufbau und sammelte weiter Geld. Bei „Umweg übers Archiv“
  war in zwei untersuchten Stellungen ein Einbau von Leibwächter mit
  anschließendem Angriff möglich. Die geänderte KI wählte diese Folge.
  Die beiden Nachspiele ergaben einen Sieg und eine Niederlage. Eine bessere
  Entscheidung garantiert keinen Sieg.
- **Gleiche Listen und Seeds.** Für „Umweg übers Archiv“ 1.2.0 gab es
  47 vergleichbare Paare aus PR #46 und der Wiederholung auf `b59b224ba6`.
  Der Median blieb in Zug 3. Zuvor blieben sieben Partien ohne Start,
  danach nur zwei. Der Spielfluss stieg von 58,0 auf 72,2 %, die
  Wirksamkeit von 2,06 auf 2,63 und die Siege von 13 auf 21. Gegen
  Schichtwechsel stieg der Spielfluss ebenfalls, die Wirksamkeit dagegen
  nur von 1,27 auf 1,33. Der Vergleich zweier Softwarestände isoliert
  keine einzelne KI-Änderung.
- **Messfehler oder Spielregel.** Bei 24 nachgemessenen Partien stieg die
  Zahl bestimmbarer Wirtschaftswerte von 40 auf 48. Der Auszahlungszeitpunkt
  im Spiel war korrekt. Messfassung 3 erfasst automatische Einnahmen beim
  Empfänger im beginnenden Zug und trennt Agendaprämien von Erträgen.
  Die historischen Wirtschaftswerte früherer Serien bleiben an ihr
  damaliges Messverfahren gebunden.

### Was DOT-004 über die Gegnerauswahl zeigt

[PR #54](https://github.com/LevelX2/NETGRID/pull/54) lieferte 72 Partien.
Für den gleichmäßigen Vergleich zählen die ersten 64 auf `c991dbeb39`,
vier Spiele je Paarung mit vier Decks je Seite auf Normal. Die weiteren
acht verteilen sich ungleich, Fall 72 hat außerdem eine andere Spielrevision.
Der lokale Probeimport aller 72 Partien erfasste 144 Seiten, beim zweiten
Import kamen null Spiele hinzu. Das ist kein produktiver Import.

Gegen Zoll oder Zunder und Neon Escrow gewannen die Runner je 14 von 16
Partien, benötigten dafür aber 353 bzw. 219 eigene Züge. Alle vier Konzerne
hatten gegen Risk Rig ihren niedrigsten Durchsatz und Spielfluss.
Daraus folgt für das Labor, dieselben Gegner gleich oft anzusetzen und
zusätzlich die Schwankungen innerhalb der Paarungen zu zeigen.
Die einzelnen Ursachen bleiben zu untersuchen. Lokaler Bericht unter
`docs/Berichte/DOT-004/Gegnereinfluss.html`.

### Was Referenzfeld 01 über die fünf Kennzahlen zeigt

Auf `e00566d3c1` (Build 12363, Normal gegen Normal) lieferten 360 Versuche
355 gültige Partien. Fünf KI-Abbrüche waren bei der Abholung reproduzierbar.
Die vollständigen Blöcke 2, 5, 7, 8, 9 und 10 umfassen 216 Partien. Jede
der 36 Paarungen kommt sechsmal vor. Die 139 gültigen Partien der übrigen
Blöcke und alle Gegenproben bleiben aus diesem Vergleich heraus.

Für jeden Gegner wurden alle sechs eigenen Listen gleich oft eingesetzt.
Eine explorative Permutationsprüfung innerhalb von eigenem Deck und Block
(19.999 Vertauschungen, Holm-Korrektur über zehn Vergleiche) zeigte
Gegnerunterschiede bei **Spielfluss und Wirksamkeit auf beiden Seiten**
sowie beim **Durchsatz der Korp**. Bei Wirtschaftlichkeit, Startverteilung
und Runner-Durchsatz blieb eine gemeinsame Verschiebung offen. Einzelne
Paarungen können abweichen. Die Werte gelten für dieses Feld und diese KI.

- Gegen Zoll oder Zunder und Salazar Toll Road gewannen die Runner jeweils
  33 von 36 Partien. Sie benötigten 760 bzw. 506 eigene Züge. Der Spielfluss
  lag bei 58,5 bzw. 75,3 %, die Wirksamkeit bei 3,14 bzw. 4,78.
- Alle sechs Konzerne hatten gegen Umweg übers Archiv mehr Durchsatz und
  Spielfluss als gegen Risk Rig und als gegen TRQ 21.
- Shadoe Tag & Bag gewann 14 seiner 15 Siege durch Flatline. Acht davon
  gelangen ohne den definierten Start. Tempo mit ausgebliebenen Starts
  und Sieggründen lesen.

Für weitere Vergleiche das [Referenzfeld 01](deck-lab.md#referenzfeld-01)
zunächst unverändert und gleich besetzt lassen. Neue Gegner über gemeinsame
Testdecks auf derselben Revision vergleichen. Zwei vollständig getrennte
Felder erlauben keine direkte Rangfolge der Decks. Paarungsmatrizen,
Streuung und Prüfung beim Weglassen einzelner Blöcke stehen lokal unter
`docs/Berichte/Decklabor/referenz-01-normal/Gegnereinfluss-216.html`.

### Spielpausen im Labor untersuchen

Im selben Teilbestand hatten die Runner gegen Zoll oder Zunder in 23 von
36 Partien mindestens drei vollständige eigene Züge in Folge ohne erfassten
Fortschritt, gegen Salazar Toll Road in 8 von 36. Längere Spiele bieten
mehr Gelegenheit für solche Serien. Als Gegenprobe wurden je Runnerliste
und Block beide Verläufe auf die kürzere Zahl vollständiger Runner-Züge
begrenzt. Über jeweils 432 Züge blieben 13 bzw. 8 Partien mit einer solchen
Pause. Das ist eine beschreibende Kontrolle mit verschiedenen Seeds und
kein Nachweis für eine bestimmte Ursache. Die regulären Kennzahlen
verwenden weiterhin die ganzen Partien.

Im Fall `b5-r4-c2` gewann Krashkurs gegen Zoll durch den leeren
Konzernstapel. In den letzten zwölf vollständigen Runner-Zügen fehlte
der gemessene Fortschritt. Die Messung erfasste dort 33 Wirtschaftsklicks
und 41 Netto-Credits aus Geldquellen. Ob Abwarten sinnvoll war oder die
KI Alternativen übersah, lässt sich aus den Zugsummen allein nicht ablesen.

Über alle 355 gültigen Partien der ersten Etappe hinweg erreichten 34
mindestens acht, davon neun mindestens zwölf vollständige eigene Züge
ohne gemessenen Fortschritt. Bei TRQ 10 gegen TRQ 21 (`b10-r5-c4`)
und Risk Rig (`b5-r2-c4`) dauerten die Pausen 17 und 16 eigene Züge.
Bei allen 45 bzw. 41 Entscheidungen für einen Credit bot die Engine
auch eine Installation an. Beide Partien gingen verloren. Ob eine
Installation vorteilhaft war, erfordert die Prüfung der jeweiligen
Hand, des Ziels und der Finanzierung. Die lokalen Fallberichte liegen
unter `docs/Berichte/Decklabor/referenz-01-normal/Diagnosen/`.

**Befund aus 14 Normal-Partien.** In Referenzserie 01 hatte TRQ 10 in
7 von 60 gültigen Partien mindestens acht eigene Züge in Folge ohne
gemessenen Fortschritt. Die Korp gewann zwei davon. Nur einmal ging es
um das erste ICE vor einem ungeschützten F&E. Einbau und Rez waren
bezahlbar, aber eine verdeckte Runner-Ressource konnte den einzigen Stopp
aufheben. Die Gegenprobe belegt diese Möglichkeit. Ob der Einbau trotzdem
die bessere Wahl gewesen wäre, bleibt offen. Die Korp-KI blieb unverändert.

In Referenzserie 02 verlor Big Dig alle 7 von 59 gültigen Partien mit
einer solchen Pause. In allen sieben lagen bei Pausenbeginn beide
Rent-I-Con bereits im Heap. Die entscheidende Wahl lag früher. Gegen
Manhunt Pressure Bureau in `b1-r1-c2` und `b7-r1-c2` verbrauchte der Runner
seinen letzten Brecher für einen einzelnen HQ-Zugriff ohne bekannten Ertrag.
Auch der belegte F&E-Weg hing von diesem Brecher ab. Die
[korrigierte Zentralplanung](../ai/runner-plan-contracts.md#2-runnerpressure_central)
wählte in den beiden nachgestellten Situationen Ziehen bzw. Installation.
Bei einer möglichen Siegchance im kontrollierten Gegenversuch blieb der
HQ-Run in beiden Fällen erhalten. In den fünf weiteren Originalstellungen
blieben ein Remote-Run und vier F&E-Runs unverändert.

Diese Gegenproben messen einzelne Entscheidungen. Der Einfluss auf
Pausenlänge, Kennzahlen und Siege ist offen. Bei der Diagnose deshalb
auch den letzten Einsatz einer knappen Karte **vor** der Pause prüfen.
Der lokale Fallbericht liegt unter
`docs/Berichte/Decklabor/Dot-Spielpausen-02/Dot-Pruefbericht-14-Partien.md`.

**[Diagnose im Decklabor](../../runbooks/deck-lab.md#stillstände-und-diagnose-nachspiele).** Nach dem
Vorbild des [Entscheidungsprotokolls](https://github.com/Greenpaulo/netrunner-benchmark/blob/dev/harness/docs/DECISION_LOG.md)
zuerst vorhandene Zugdaten und gesicherte Entscheidungen auswerten.
Erfolgreiche Partien im laufenden Betrieb nicht erneut spielen. Für die entscheidende Seite
festhalten, welche Fortschrittsaktionen unmittelbar legal und bezahlbar
waren, ob die KI sie erwog und was sie wählte. Erzwungene Folgeschritte
getrennt zählen. Das [vollständige Spielprotokoll](../../../AGENTS.md#vollständige-spielprotokolle-für-technische-analysen)
beider Seiten für die Analyse nutzen und den damaligen Wissensstand der
entscheidenden Seite gesondert ausweisen. Für Vergleiche
zweier KI-Stände die Prüfung des gemeinsamen Verlaufs aus dem
[Korp-Training](../../runbooks/corp-paired-training.md) nutzen. Änderungen
am Angebot von einer anderen Auswahl bei gleichem Angebot trennen.
Wiederholungen derselben Startwerte sind Diagnosen und erhöhen die
Stichprobe der Referenzserie nicht.

### Auswertung der vollständigen Referenzmatrix

Die lokale Auswertung vom 21.12.2026 bindet **1.440 eindeutige reguläre
Partien** an die ursprünglichen Match-IDs, Listenhashes und ausgewählten
Wertungsmitglieder: zwölf Listen je Seite, 144 Paarungen mit jeweils zehn
Spielen. Enthalten sind 1.429 Erstläufe und elf erfolgreiche Nachspiele.
Die fünf Kennzahlen stimmen für alle 24 Deckprofile mit der produktiven
Aggregation überein. Zum Auswertungszeitpunkt stimmten Listenhashes und Deckversionen mit
dem damaligen Katalog überein. Der Validator bestätigte die 24 Listen für
das gespeicherte Regelformat Revised Constructed. Das sind keine Messungen
unter Unlimited-Regeln.

Die vier Teilfelder liefen auf Builds 12363, 12368, 12375 und 12386, die
Nachspiele auf 12478. Die Befunde sind deshalb beschreibend. Unterschiede
über Feldgrenzen isolieren keinen Gegnereffekt. Kontrollen mit beiden
Gruppen eigener Decks und ausschließlich vollständigen Originalblöcken
bestätigen insbesondere:

- Gegen Schichtwechsel haben alle zwölf Runnerlisten weniger Spielfluss
  und Wirksamkeit als gegen Salazar Toll Road. Die Spielflussdifferenz
  beträgt in beiden Gruppen rund 13 Prozentpunkte. Zoll bremst ebenfalls
  den Spielfluss, lässt die Runner aber häufiger gewinnen: 86/120 Siege
  gegenüber 43/120 gegen Schichtwechsel. Beide Profile sind relevant.
- Gegen TRQ 21 haben alle zwölf Konzerne weniger Durchsatz und Spielfluss
  als gegen Umweg übers Archiv. Die Spielflussdifferenz beträgt je
  Konzernfeld rund 17 bzw. 19 Prozentpunkte. Der Wirksamkeitsunterschied
  von Risk Rig gegenüber Umweg wechselt dagegen zwischen den Feldern
  das Vorzeichen; niedrigere Aktivität ist nicht automatisch weniger Wirkung.
- Shadoe gewinnt 66/120 Partien, davon 52 durch Flatline. Express Shutdown
  gewinnt 82/120, davon 72 durch Flatline; in 75/120 Partien bleibt sein
  definierter Korp-Start aus. Besondere Siegwege deshalb getrennt ausweisen.

**Vorschlag für einen kompakten festen Gegnerkreis**, noch keine Änderung
der vorhandenen Referenzfelder oder Laborpläne:

| Zu prüfende Seite | Vergleichskern | Zusätzliche feste Belastungsgegner |
| --- | --- | --- |
| Runner | Neon Escrow, Zoll oder Zunder, Schichtwechsel, TRQ 10 | Shadoe Tag & Bag, Express Shutdown |
| Korp | R&D Express, TRQ 21, Umweg übers Archiv, TRQ 23 | Risk Rig, Big Dig |

Je Gegner gleich viele Spiele vorsehen und Kern sowie Belastungsgruppe
getrennt zusammenfassen. Die Auswahl deckt beobachtete Unterschiede ab;
sie ist kein nachgewiesenes Optimum und kein repräsentativer Durchschnitt
aller Decks. Big Digs bekannte KI-Befunde begrenzen seine Verwendung als
neutralen Maßstab. Fast Advance, Baby und Ghost Circuit bleiben
Reservekandidaten aus dem zweiten Feld. Referenzfeld 01 bleibt bis zu
einem beauftragten Wechsel unverändert; die gesamte historische Matrix
bleibt als Vergleich erhalten. Diese Auswertung startete keine Partien.

Von 1.440 Runner-Wirtschaftswerten fehlen 89: 56 wegen ungeklärter
Einnahmenzuordnung und 33 ohne Wirtschaftsklick. Bei der Korp fehlen drei
ohne Wirtschaftsklick; vier Runner-Spielflusswerte sind unbestimmbar.
Diese Messlücken sind keine zusätzlichen technischen Fehlstarts und werden
nicht als null gewertet. Die Wirtschaftlichkeit trägt die Gegnerauswahl
deshalb nicht allein. Beim Weglassen eines Gegners wechseln im mittleren
Bereich die Wirksamkeitsränge; Umweg liegt etwa zwischen Rang 2 und 6.
Einzelne Rangpositionen begründen keine allgemeine Deckqualität.

Der lokale Bericht unter
`docs/Berichte/Decklabor/Referenzmatrix-1440-2026-12-21/Bericht.html`
enthält zehn Paarungsmatrizen mit Fallzahlen und Streuung, Gegnerprofile,
explorative Bootstrap-Intervalle, Originalblockkontrollen und Sensitivitäten
beim Weglassen eines Gegners. Eingabeexport, Zuordnungen, CSV, Rechenweg und
numerische Gegenprüfung liegen daneben. Die historischen 216 Partien sind
separat reproduziert und werden nicht zusätzlich gezählt.

## Vergleich planen

1. **Fragestellung festlegen.** Für einen Deckvergleich die Liste variieren.
   Für einen KI-Vergleich dieselbe Liste und dieselben Gegner verwenden.
   Beim Vergleich Mensch gegen KI die Steuerung des betrachteten Decks
   wechseln und die Gegenseite möglichst konstant halten. Runner und Konzern
   separat beurteilen, da Aufgaben und Klickbudgets verschieden sind.
2. **Vergleichsgruppen bilden.** Seite, Deck-ID, Listenhash und Deckversion,
   Format, Regel- und Traceprofil, Punkteziel, Gegnerliste, Steuerung,
   KI-Stärke und Profil, Spielrevision und Messfassung festhalten.
   Nur die untersuchte Größe gezielt ändern. Wenn mehrere Größen wechseln,
   das Ergebnis als Vergleich der Gesamtstände kennzeichnen.
3. **Gegner und Startwerte kontrollieren.** Bei KI-Versuchen dieselben
   Seeds je Paarung wiederverwenden. Getrennt nach Gegner und über alle
   Spiele berichten. Bei ungleichen Fallzahlen zusätzlich jeden Gegner
   gleich gewichten. Frische Seeds als unabhängige Gegenprobe vorsehen.
   Bei menschlichen Partien die tatsächliche Vergleichbarkeit angeben.
   Im Mensch-gegen-Mensch-Spiel erzeugt der Server seit Build 12348 den
   Seed privat. Ein exportierter Seed-Hash erlaubt kein Nachspielen.
4. **Abdeckung offenlegen.** Versuche, reguläre Enden, Abbrüche, gültige
   Paare und verfügbare Fälle je Kennzahl getrennt zählen. Nachmessungen
   derselben Partie nur einmal werten. Bei technischen Fehlern zuerst
   die betroffenen Verläufe prüfen und Wiederholungen kenntlich machen.
5. **Ursachen untersuchen.** Bei hohem Einkommen und schwacher Wirkung
   anhand des Journals oder eines reproduzierten Zustands prüfen, welche
   Karten, Credits, Klicks und legalen Alternativen bestanden. Fehlte ein
   Angebot, war es unfinanzierbar oder wählte die KI eine andere Aktion?
   Die Entscheidung an der alten Stellung und eine neue vollständige
   Partie beantworten unterschiedliche Fragen. Die fünf Zahlen allein
   liefern keine Ursachendiagnose.

## Datenwege und Fehlersuche

- Im Checkout sammeln lokale Spiele und reguläre Simulationen ihre Messungen
  standardmäßig in der gemeinsamen Registry. Bei isolierten Jobs vor dem
  Entfernen der Quelle den [Abschluss prüfen](../../runbooks/ai-selfplay-evidence-registry.md#abschluss-eines-lokalen-jobs).
  Ein historischer Paarungsbericht erzeugt für sich noch keinen Eintrag in
  der Deckwertung.
- Installierte Versionen führen eigene Messdateien. Beim Update kommen
  [geprüfte Standarddeck-Referenzen](../../runbooks/ai-selfplay-evidence-registry.md#installierte-versionen-und-referenzpartien)
  hinzu. Die gemeinsame Grundauswahl enthält zehn synthetische Spiele aus
  DOT-003, Build 12264, mit 20 Decklisten. Das private Linux-Paket ergänzt
  die [geprüften Laborpartien](../../runbooks/deck-lab.md#automatischer-abgleich).
  Die Spielrevision gehört zur Messung, auch nach einem späteren Update.
  Der [Transfer](../../runbooks/ai-selfplay-evidence-registry.md#austausch-mit-dot-und-vps)
  führt geprüfte Dot-Pakete und abgerufene VPS-Messungen zur lokalen
  Registry. Es gibt keinen automatischen Upload privater Installationen.
- Der Listenhash kennzeichnet die Kartenverteilung. Für die Anzeige müssen
  auch die Deckbindung und bei Standards die Version passen. Gleiche
  Listen und gleicher Seed allein genügen nicht zur Dublettenerkennung.
  Auch Regeln, Ziel, Spielrevision, Messfassung und beide Steuerungen samt
  Stärke und Profil zählen. Bei menschlicher Beteiligung kommt die Match-ID
  hinzu. Für [Buildausschlüsse](../../runbooks/ai-selfplay-evidence-registry.md#auswertung-nach-build)
  die vollständige Revision verwenden. Ohne Auftrag keine Stände ausschließen.
- Bei einem **Ladefehler** zuerst laufenden Serverstand, HTTP-Antwort von
  `POST /api/decks/performance` und Datenpfad prüfen. Ein älterer Server
  ohne diesen Endpunkt lieferte HTTP 404. Bei **null Partien** nach
  erfolgreicher Antwort Steuerung, Listenbindung, Abschlussgrund, Buildfilter
  und gespeicherte Messung prüfen. Die Runner-KI kann vor dem ersten Speichern
  schon die Starthand entschieden haben. Maßgeblich ist der Anfangssnapshot
  vor dieser Entscheidung. Der behobene Fehler betraf die Erfassung.

### Wo im Code nachsehen?

| Frage | Führende Stellen |
| --- | --- |
| Was zählt der Beobachter? | [Zugwechsel und Kennzahlen](../../../packages/ai/src/deck-performance.ts), [Wirtschaft](../../../packages/ai/src/deck-performance-economy.ts) |
| Wie gelangen gespeicherte Spiele in die Messung? | [Journal und Deckbindung](../../../apps/server/src/deck-performance.ts), [Speicherzeitpunkt](../../../apps/server/src/storage-sqlite.ts), [KI-Simulationen](../../../packages/ai/src/simulation/simulation-performance.ts) |
| Welche Partie zählt und wie wird gemittelt? | [Stichproben und Builds](../../../packages/ai/src/deck-performance-local.ts), [gespeicherte Wertungen](../../../packages/ai/src/deck-performance-summaries.ts), [Rechenregeln für Gruppen](../../../packages/ai/src/deck-performance-profiles.ts) |
| Was liest und zeigt der Dialog? | [Deckauflösung und Abruf](../../../apps/server/src/deck-performance-reader.ts), [Anzeige](../../../apps/web/features/decks/DeckPerformance.tsx) |
| Was lässt sich übertragen? | [Prüfung und Import](../../../packages/ai/src/deck-performance-transfer.ts), [Paketbau](../../../scripts/deck-release.mts), [Referenzbestand](../../../data/decks/deck-references-1.json) |

## Offene Arbeit nach Priorität

1. **Datenbasis prüfen.** Für den [Laborbetrieb](deck-lab.md#betrieb-und-fehlerbehebung)
   und den Abgleich offener Fälle gelten die dort verlinkten Verfahren.
   Für Vergleiche das tatsächliche Format und die Zusammensetzung der
   Stichprobe ausweisen. Revised Constructed und Unlimited getrennt auswerten.
2. **Referenzgegner festlegen und Messlücken eingrenzen.** Die
   [Auswertung der 1.440 Referenzpartien](#auswertung-der-vollständigen-referenzmatrix)
   liegt vor. Den vorgeschlagenen Vergleichskern und die Belastungsgegner
   fachlich festlegen; bis dahin bestehende Felder erhalten. Die 56
   ungeklärten Runner-Wirtschaftszuordnungen in dieser Matrix anhand
   vorhandener Messbelege eingrenzen. Erfolgreiche Partien dafür nicht erneut
   spielen. Erst eine entscheidende offene Frage rechtfertigt später eine
   gezielte Gegenprobe auf gemeinsamem Stand. Allgemeine Orientierungswerte
   sind aus der gemischten Buildstichprobe noch nicht belegt.
3. **Stockende Verläufe erklären.** Aus vorhandenen Zugdaten lange Pausen,
   fehlende Starts und geringe Wirkung trotz guter Wirtschaft auswählen.
   Innerhalb derselben Paarung einen vergleichbar langen Verlauf mit
   Fortschritt heranziehen. Die letzte folgenreiche Entscheidung vor der
   Pause suchen. Prüfen, ob eine Aktion regelkonform angeboten, bezahlbar,
   von der KI berücksichtigt und sinnvoll war. Gezielt zwischen Messlücke,
   gegnerischem Druck, Deckproblem, KI-Fehler und Engine-Fehler unterscheiden.
   Offene Ursachen benennen. Eine korrigierte Einzelentscheidung belegt
   noch keine Verbesserung der fünf Kennzahlen.
4. **Änderungen und Orientierungswerte prüfen.** Bei KI-, Engine- oder
   Deckänderungen möglichst eine Größe je Vergleich wechseln. Gemeinsame
   Starts paarweise vergleichen und unabhängige Starts zur Bestätigung
   verwenden. Menschliche Partien zunächst je Liste und Gegner zählen.
   Orientierungsbereiche erst ableiten, wenn sie über mehrere Gegner und
   unabhängige Stichproben stabil bleiben. Bis dahin Fallzahlen und
   Unsicherheit berichten und auf allgemeine Güteklassen verzichten.
