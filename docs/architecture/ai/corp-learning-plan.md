# Lernende Corporation – Entscheidungen und nächste Schritte

Stand 22.12.2026 · Phase 1 ausgewertet · Schritt 2 im Simulator erprobt

**Ziel ist eine gemeinsame Wahl zwischen ausführbaren Plänen.** Die
[zehn Planmodule](corp-linear-evaluation.md) liefern dafür unterschiedliche
Ziele, Orte, Zahlungswege und Fortsetzungen. Sie prüfen Kosten, Termine und
Pflichten. Ob etwa der nächste Credit, ein geschütztes Fort oder ein
Agendaeinbau wichtiger ist, entscheidet bei freier Wahl die Meta-Ebene anhand
der voraussichtlichen Folgen. Ein gemeinsamer erster Klick kann mehreren
Plänen dienen. Deshalb muss der Planer bis zur Ausführung wissen, welchem
Ziel der Klick dient.

Zuerst soll eine nachvollziehbare lineare Bewertung diesen Vergleich über
ganze Partien tragen. Ein späteres Netz kann dieselbe Schnittstelle nutzen.
Es erhält nur das zum Entscheidungszeitpunkt verfügbare Wissen. Die Bewertung
darf weder eine fehlende Alternative erfinden noch eine Pflicht aufheben.
Die 80 Geldzüge helfen uns, solche Grenzen zu finden. Ob die neue Wahl
besser spielt, prüfen wir mit frischen Starts. Die reguläre KI bleibt aktiv.
Das Haupttraining bleibt zurückgestellt.

| Entscheidung | Nächster Nachweis |
| --- | --- |
| Was steht jetzt an? | Der [Vergleich von F&E-Schutz und Wertung](corp-decision-diagnostics.md#forschung-und-entwicklung-gegen-einen-sieg-im-folgezug) berücksichtigt finanzierbares ICE, das wartende Fort und einen möglichen eigenen Sieg im Folgezug. Als Nächstes an frischen Entwicklungsstellungen prüfen, wann der Runner sein Ziel wechselt oder durch einen zweiten Run neue Karten sieht. Bei teurem ICE den Geldklick vor der Aktivierung mit der weiteren Entwicklung vergleichen. Der unabhängige Testsatz bleibt geschlossen. |
| Wann lohnt sich Training? | Wenn ein [neuer Pilotversuch](#3-einen-neuen-pilotversuch-vorbereiten) genügend tatsächlich bewertbare Vergleiche mit Gewinnen und Verlusten liefert. |
| Wann lohnt sich der Einsatz? | Wenn der Zusatz in [freien Partien](#5-spielstärke-unabhängig-prüfen) sowohl die deterministische Versuchsreferenz als auch die reguläre Corp auf neuen Deckfamilien überzeugend schlägt. |

## Was bereits funktioniert

Die [zehn Planmodule](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
liefern unter anderem Wertung, Fortaufbau, Verteidigung, Wirtschaft und Handplanung.
Die [gemeinsame Auswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts)
im Simulator vergleicht freie Angebote vor der Bindung. Sie kennt das eigene
Deck, die Stellung aus Corp-Sicht, Kosten, Fristen, sichtbare Runner-Mittel
und [begrenzte Fortsetzungen](corp-plan-contracts.md#stellungsvergleich-nach-dem-ersten-schritt).
Sie durchsucht nicht alle möglichen Züge. Gleiche Erstbefehle werden im
Portfolio gebündelt. Die Vorschau endet spätestens nach vier Schritten pro Weg
und teilt 24 geprüfte Schritte auf den Vergleich auf.

Im privaten Versuch konkurrieren auch zwei [finanzierte Zentralen](corp-decision-diagnostics.md#die-zweite-schicht-an-hq)
innerhalb derselben Verteidigungsaufgabe. Der [offene Agendaeinbau](corp-decision-diagnostics.md#offener-einbau-am-letzten-klick)
kann nach einer Geldaktion bereits in der Vorschau erscheinen. Das
Fortmodul kann bei dafür ausgelegten Decks eine frühe Investition anbieten.
Die reguläre Corp arbeitet weiterhin mit ihrer bisherigen Auswahl.

**Wann ist HQ den ersten Schutzklick wert?** Mit nur einer Agenda
kann ein finanziertes Außenfort die Gefahr in HQ noch im selben Zug
beseitigen. Der Simulator vergleicht den Schutz vor Ort mit dem
geschützten Einbau. Für ein noch leeres Fort schätzt er den Zeitgewinn
bis zur ersten Wertung oder rentablen Auszahlung. Die Rechnung berücksichtigt
Deckstrategie, gemeinsam gebundene Credits und die Chance auf passenden
Ersatz für das verbaute ICE. Die Reihenfolge in F&E bleibt verborgen.

Die [Eröffnungsproben](corp-decision-diagnostics.md#früher-fortbau-und-ice-nachschub)
zeigen beide Entscheidungen. Liegen mehrere ICE für dieselbe Zentrale
vor der bisherigen Wahl, kann der Vergleich ihrer Zugenden und Kosten
den Gleichstand auflösen. Das [frei gewordene Fort](corp-decision-diagnostics.md#gleichstand-und-wiederverwendung)
kann die nächste Agenda sofort aufnehmen. Gegen einen passenden Brecher
darf die Corp dort bei ausreichender Reserve ein zweites ICE installieren.

In freien Vergleichspartien zählen die erste und zweite Wertung, gestohlene
Punkte je Ziel und die tatsächlich aufgewendeten Runner-Klicks. Ein
vermuteter Leerlauf des Runners auf HQ bekommt vorab keinen Bonus. Die
Verdrängung einer noch zahlenden Wirtschaftskarte bleibt eine eigene
Entscheidung mit entgangenen Erträgen.

Der [lineare Zusatz](../../../scripts/corp-g2-fit.mts) ist bereits implementiert.
Im Training lernt er aus Merkmalsdifferenzen zweier gespielter Wege und der
Differenz ihrer Corp-Siege (−1, 0, +1). Pro Ursprung beträgt das Gesamtgewicht
eins. Im Spielversuch addiert er zu jedem deterministischen Wert eine begrenzte
Korrektur. Der Einfluss beträgt je nach Versuch höchstens 4, 8 oder 12 Punkte
pro Angebot. Die Gewichte entstehen durch Ridge-Regression. L1 und L2 bezeichnen
hier zwei Merkmalslisten. Die zweite enthält fünf zusätzliche Wechselwirkungen.

Diese Trennung lässt später auch ein Netz zu. Der Bewerter liefert Werte.
Der Planer schützt Verpflichtungen, bindet Plan, Schritt, Route und legale
Aktion und prüft die Fortsetzung neu. Die Engine entscheidet über die
Ausführung. Ein fehlender Weg, eine fehlerhafte Zahlung oder ein verlorener
Folgeschritt muss beim zuständigen Modul korrigiert werden.

## Wie stark die Belege sind

| Nachweis | Ergebnis | Bedeutung |
| --- | --- | --- |
| [Gepaarte Studie und Prüfung V2](../../runbooks/corp-paired-evaluation-v2-results.md) | 172 gültige Trainingspaare aus 200 Starts, 23 Siegerwechsel. In 39 gültigen Prüfdreiern 12 Siege für die Versuchsreferenz, 14 mit linearem Zusatz, 10 mit Netz. | Linear änderte in 23 Partien den Befehl, das Netz in 19. Der Vorteil von zwei Siegen ist unsicher. Nur zwei Corp-Listen waren neu, alle vier Runner-Listen bekannt. |
| [Prüfung der Planmodule, PR #38](https://github.com/LevelX2/NETGRID/pull/38) | Auf damaligem Stand 88 zu 87 Siege für reguläre und experimentelle Corp in 236 Paaren. In 205 separaten Gegenproben gewannen Alternativen 13 Partien hinzu und verloren 14. | Für die neue deterministische Wahl ist kein allgemeiner Vorteil belegt. Ein Eingriff kann in beide Richtungen wirken. |
| [Zusätzliche ICE-Angebote](corp-plan-contracts.md#vertrag-für-zusätzliche-planvarianten) | Von 337 zunächst fehlenden legalen Einbauten betrafen 111 HQ oder F&E. 14 kamen hinzu. In einem von 73 geprüften Fenstern änderte sich die Wahl. | Legalität, finanzierbarer Schutz und tatsächlich veränderter Ausgang sind drei verschiedene Fragen. |
| [Erster G2-Pilot](../../runbooks/corp-g2-entscheidung.md) | 13 abgeschlossene Starts auf der alten ICE-Fassung. Die Cloud verlor Zwischenstände. | Separat pausiert. Keine Zusammenlegung mit der Fortwahl-Serie. |
| [DOT-001 mit Fortwahl](https://github.com/LevelX2/NETGRID/blob/29455f3f2675ffaa8a44415cfbc9204a7c5a26a8/docs/runbooks/corp-g2-fortwahl-results.md) | 80 neue Starts auf `3c8970b2f5`, 170 abgeschlossene Partien, 75 gültige Ursprünge, 91 Gegenwege. 1 Sieg hinzu, 6 verloren, 68 unverändert. | 7 statt mindestens 8 informative Ursprünge. Die übrigen Pilotgrenzen wurden erreicht. Kein G2-Modell trainiert, keine unabhängige Prüfung geöffnet. |

**Die Bezeichnungen wechseln zwischen den Versuchen.** In V2 bedeuten A/B/C
Versuchsreferenz, linear und neuronal. Ab hier gilt die
[G2-Zuordnung](../../runbooks/corp-g2-learning.md#auswahllogik-und-grenzen).
A spielt regulär. B nutzt den deterministischen Strategievergleich mit
zusätzlichen ICE-Angeboten. C erhält dieselben Möglichkeiten wie B plus den
linearen Zusatz. T1 und T2 sind einzeln herbeigeführte Gegenwege zu B.
DOT-001 vergleicht B mit T, liefert also weder B gegen A noch C gegen B.

**Die verbesserte Fortwahl war schon in DOT-001 enthalten.** In der
Entwicklungsserie mit „Zoll oder Zunder“ sank die Zahl ganzer Geldzüge
bei mindestens zehn Credits und legalem Agendaeinbau von 81 auf 13.
Die Corp-Siege stiegen von 11 auf 15 in 30 Paaren. Die Fälle dienten
auch zur Entwicklung. Der lokale Vergleich steht unter
`docs/Berichte/2026-12-19-Corp-Fortwahl-Final/Bericht.md`.

**Seit DOT-001 haben sich beide Seiten geändert.** Die Korrekturen am direkten
Wertungsweg (`47d12e1424`), der HQ-Reserve (`287c9c38ae`) und den
Runner-Zentralangriffen (`0bb1d07467`) sind lokal integriert. Bei Ursprung 20
gewann die Corp nach der Reserveänderung 8 zu 4. In der gespeicherten
Stellung nach der Wertung wählte der überarbeitete Runner selbst HQ und
gewann 8 zu 4. Ein Neustart wich schon bei Aktion 10 ab. Deshalb bleibt
die Runner-Fassung innerhalb jedes Vergleichs fest. Die lokalen Nachweise
stehen in `docs/Berichte/DOT-001/HQ-Reserve-Nachpruefung.md` und
`docs/Berichte/DOT-001/Runner-HQ-Anpassung.md`.

## Der Engpass im Fortwahl-Piloten

Eigene Nachrechnung aus dem [Datenstand von PR #50](https://github.com/LevelX2/NETGRID/tree/8052678718403935450b98698fb637945b364f5c/training/corp/g2-3c8970b2f5-fortwahl-v1)
und dem [Ergebnisindex von PR #48](https://github.com/LevelX2/NETGRID/blob/29455f3f2675ffaa8a44415cfbc9204a7c5a26a8/docs/runbooks/corp-g2-fortwahl-results.json).
Lokal stehen Rechenweg und Gegenproben in `docs/Berichte/DOT-001/Modellreichweite.md`.

1. **Der Versuch kann Entscheidungen ändern, die das Modell auslassen muss.**
   [selectG2](../../../scripts/corp-g2-native.mts) verlangt vollständige
   Vorschauen für die gewählte und die alternative Linie.
   [makeG2Evaluator](../../../scripts/corp-g2-fit.mts) lässt die gesamte
   Bewertung unverändert, sobald eine weitere Option unvollständig ist.
   Von 75 gültigen Ursprüngen waren 62 an der untersuchten Stelle vollständig.
   In diesen 62 gewannen die ausgespielten Alternativen keine Partie hinzu
   und verloren drei. Vier der sieben Siegerwechsel lagen außerhalb dieses
   Bereichs. Beim einzigen Gewinn (Start 10, Aktion 20) war unter den vier
   Angeboten eine Ziehaktion, deren Ergebnis die Corp noch nicht kennen konnte.
2. **Viele Geldzüge entstehen vor der lernenden Wahl.** In 79 vollständigen
   B-Partien gab es 80 ganze Geldzüge mit legalem Agendaeinbau und mindestens
   zehn Credits zu Beginn. Bei keinem kam es am ersten Klick zu einem
   freien Bewertungsaufruf. Ein Modell könnte
   allerdings schon früher im Spiel einen anderen Weg wählen.
3. **Es gibt nutzbare Alternativen.** Von 452 für Gegenwege geeigneten
   Entscheidungen waren 356 vollständig bewertbar. Bei 12 der 13 Ursprünge
   mit unvollständiger Auswahl gab es anderswo in derselben B-Partie ein
   vollständiges geeignetes Fenster. 66 von 91 gespielten Gegenwegen enthielten
   auf mindestens einer Seite Grundgeld. In 43 B-Partien gab es auch einen
   vollständig bewertbaren Vergleich ohne Grundgeld. Sein Ausgang ist nur
   für die tatsächlich gespielten Wege bekannt.

Mehr Auswahl kann die Reichweite des heutigen Modells sogar verkleinern.
Kommt zu zwei gut vergleichbaren Angeboten eine offene Ziehaktion hinzu,
bleibt die gesamte Entscheidung bei der Referenz. Deshalb sollten wir
sowohl die Zahl sinnvoller Pläne als auch die Zahl der Entscheidungen
messen, bei denen der Bewerter sie tatsächlich gegeneinander abwägen kann.

Das ist eine Aussage über die Auswahl der Beispiele. Es folgt daraus keine
Obergrenze für die Spielstärke eines Modells, das während einer Partie
mehrfach frei eingreifen kann.

## Arbeitsplan

Ab Phase 2 sind die noch offenen Schritte Vorschläge. Die bestehenden G2-Grenzen werden
ausdrücklich als solche genannt. Neue Auswahlregeln benötigen eine eigene
Serienkennung, bevor die erste Partie beginnt.

### 1. Die verlorenen Wahlmöglichkeiten lokalisieren

**Ausgewertet am 19.12.2026.** Die 80 Geldzüge stammen aus 24 der
79 vollständigen B-Partien. Alle 19.730 Aktionen wurden nativ mit
Zustands-Hashes geprüft. Lokal liegen Bericht, Einzelfälle und die
922 legalen Agenda-Ort-Kombinationen unter
`docs/Berichte/DOT-001/Geldzuege.md`, `Geldzuege.html`,
`Geldzuege.csv` und `Agendawege.csv`.

| Prüffrage | Was im Beleg stehen muss |
| --- | --- |
| Gab es eine rechtzeitige Alternative? | Agenda und Ort, Wertungsfrist, freie Klicks, gemeinsame Einbau- und Rez-Kosten, Konkurrenz zu HQ und F&E, Abwurfgefahr. Auch begründetes Warten zulassen. |
| Wo verschwand der Weg? | Engine-Angebot → Fachmodul und Ausschlussgrund → gemeinsamer Planvergleich → vollständige Vorschau → Rang und Bindung → ausgeführte Folge. Gleicher erster Klick mit anderem Ziel bleibt diagnostisch sichtbar. |
| Was geschah nach der Wahl? | Finanzierter Folgeschritt, tatsächlicher Einbau, Rez, Zugriff, Wertung oder begründeter Planwechsel. Fehlende Fakten als unbekannt kennzeichnen. |

Am ersten Klick erreichte jeweils nur ein Angebot die Strategiewahl.
78-mal nutzte die Wirtschaft freie Klicks. Je einmal finanzierte sie
Wertung oder HQ-Schutz. Die offenen Vorschauen aus 14/59 und 39/50
gehören zur breiteren Stichprobe. An beiden Stellen fehlte ein legaler
Agendaeinbau. Die getrennten Gegenproben 10 und 20 bleiben für Modellgrenze
und Runner-Reaktion relevant.

Mit der regulären KI auf dem aktuellen Spielstand ergaben dieselben
24 Starts 70 Geldzüge in 21 Partien, davon neun vor der ersten
Befehlsabweichung. Start 2 erreichte das Limit von 600 Aktionen.
Die deterministische Versuchsreferenz B spielte 63 Geldzüge in 20
Partien. Nur in 43/367 kam es dabei zum freien Vergleich. Der Zugriff
blieb dort für beide Angebote ungeklärt.
In den isolierten historischen Stellungen ohne Plangedächtnis wiederholten
sich 79 der 80 Geldzüge. Bei jeweils einem vorgegebenen Agendaeinbau
wertete die Corp bis Ende ihres nächsten Zugs 47-mal, der Runner stahl
28-mal die Agenda und fünf blieben offen. Bei Beschränkung auf den ersten
Fall je Partie und Agenda lauten die Zahlen 17, 15 und 3. Es handelt
sich um Entwicklungsfälle mit wiederholten Stellungen.

**Sammelt die Corp zu viele Agenden in HQ?** In den 80 historischen
Geldzügen von B waren 67-mal mindestens zwei und 44-mal mindestens drei
unterschiedliche Agenden einbaubar. Jede Instanz zählt
in `Agendawege.csv` pro Fall einmal, unabhängig von der Anzahl ihrer Orte.
Bei 35 Geldzügen folgte im nächsten Corp-Zug erneut ein reiner Geldzug.
Der Abgleich nach Partie, aufeinanderfolgenden Corp-Zügen und Instanz
ergibt 34 Paare mit mindestens einer identischen einbaubaren Agenda.
In elf Paaren blieb die gesamte Auswahl erhalten und eine weitere Agenda
kam hinzu. Diese 35 Paare stammen aus 13 Partien und überschneiden sich.

In der separaten Wiederholung mit der regulären KI auf den 24 ausgewählten
Starts war HQ bei 57 von 70 Geldzügen über dem Handlimit. In 54 dieser 57 Fälle
nennt `AktuelleGeldzuege.csv` nur allgemeine Liquidität als Geldzweck.
Die Handgröße allein sagt wenig über die Zahl der Agenden. Für den
[nächsten Vergleich](corp-decision-diagnostics.md#agenda-in-hq-halten)
deshalb dieselben Einbaumöglichkeiten über mehrere Züge verfolgen.
Getrennt ausweisen, wann der Einbau bereits als Angebot fehlt, wann
die Bewertung Warten vorzieht und wann die Schutzvorgabe einen besser
bewerteten Einbau sperrt. Auch eine spätere Wertung oder ein Diebstahl
in HQ gehört zum Ergebnis.

**Leitfall 39/258.** Der direkte Fortschutz genügt nicht. Beim Vergleich
mit Warten bleibt der Zugriff auf F&E wegen der Würfelwirkung von
Roadblock unklar. In der freien Partie verliert die Corp 1 zu 9.
Bei unveränderter Vorgeschichte und genau einem vorgegebenen Einbau von
Corporate War gewinnt sie an allen drei vorbereiteten Standorten 7 zu 3.
An einem neuen Standort verliert sie 4 zu 9. Die drei Siege betreffen
denselben Ursprung. Die Fälle 43/98 und 57/72 zeigen die Gefahr
einer pauschalen Freigabe.

**Zweiter Leitfall 58/382 aus dem neuen regulären Verlauf.** Bei 93
Credits, vier Agenden in HQ und acht Karten in F&E verliert die Corp durch
leeres F&E. Ein vorgegebener Einbau von Corporate War nach r1 führt
zum 0 zu 7, der Einbau von Artificial Security Directors zum 7 zu 5.
Beide Kopien jeder Karte bestätigen das auf demselben Start. Der Runner
stiehlt die vorgelegte Agenda in allen vier Fällen. Der Zugang zu weiteren
Wertungen und das Endergebnis sind daher zusätzlich zum unmittelbaren
Diebstahl zu messen. Diese neue Stellung zählt nicht zu den historischen 80.

### 2. Gemeinsame Planwahl und lineare Bewertung

#### Arbeitsstand nach den ersten Versuchen

**Schritt 1 ist lokal auf `main`.** Die reguläre Corporation führt ihre
gewohnte Planwahl aus. In vier wiederholt gespielten Kontrollabschnitten
mit insgesamt 604 Corp-Entscheidungen je Stand waren ohne Erfassung alle
Befehle und Zustandsprüfsummen gleich. Die mittlere Entscheidungszeit
betrug vorher 13,56 und anschließend 13,47 ms. Speicher, Webserver und
eingeschaltete Diagnose wurden dabei nicht verglichen.

**Schritt 2 ist im separaten Simulator erprobt.** Die vier Aufgaben
Wertung, Fort, Verteidigung und Wirtschaft haben einen gemeinsamen
linearen Vergleich für belegte Endstellungen. Die [Auswertung aller
bereits besuchten Folgen](corp-linear-evaluation.md#was-zusätzliche-folgen-wirklich-ändern)
zeigt fünf andere Spitzengruppen bei 410 vollständig auswertbaren
Vergleichen. Die [Schutzsuche](corp-linear-evaluation.md#einen-credit-gegen-eine-unbekannte-karte-abwägen)
hat einen ersten bedingten Wert für den direkten Einsatz gezogener
ICE. Ein allgemeiner Kartenwert und die Häufigkeit eines Angriffs
bleiben offen.

Die lokalen Berichte `docs/Berichte/DOT-001/Weiterarbeit.md` und
`docs/Berichte/DOT-001/Entscheidungen.html` führen von der Entscheidung
zu den Einzelbelegen. A bezeichnet die reguläre Corp, B die deterministische
Versuchsreferenz. Ein Wechsel gegenüber B belegt keine Verbesserung
gegenüber A. Die bisherigen Versuche bleiben von beiden getrennt.

**Was eine andere Bewertung tatsächlich ändert**

Im [Partievergleich](../../../scripts/corp-linear-full-dev01.mts) haben die
deterministische Referenz B und der lineare Versuch L dieselbe Suche und
dieselben Angebote am selben Ausgangspunkt. L bewertet nur vollständig
messbare freie Vergleiche. Bei offenen Folgen gilt für die ganze Auswahl
die B-Regel mit ausgewiesenem Grund. Fehlerhafte Eingaben brechen den
Versuch ab. L arbeitet ohne gelernte Gewichte und bleibt vom Modell C getrennt.

Am ersten synthetischen Entwicklungsstart ließen sich A, B und L je einmal
mit identischen Befehlen und Zustandsprüfsummen wiederholen. L bewertete
3 von 11 Vergleichen linear. Die Spitzen blieben gleich. B und L spielten
dieselben 141 Aktionen. Die [acht Enthaltungen](../../../scripts/corp-linear-gaps-dev02.mts)
lassen sich am ersten Hindernis unterscheiden.

* Zweimal blieb die gezogene Karte unbekannt. Zweimal beendete schon die
  [Operation](../../../scripts/corp-operation-boundary-dev06.mts) die Vorschau,
  weil sich F&E verkleinerte. Vorher standen ein Klick, null Creditkosten,
  zwei Credits brutto und eine Ziehung fest. Der Nettowert am Zugende blieb offen.
* Dreimal war die Handplanung beteiligt, die L bisher ausklammert. Einmal
  fehlte allein das aufgelöste Zugriffsfenster. Bei einem der Handangebote
  kam dieses Problem hinzu. Mehr Suchschritte beheben keine dieser Grenzen.

In einer von drei [kurzen Gegenproben](../../../scripts/corp-linear-command-probe-dev03.mts)
änderte sich der ausgeführte Befehl. In `KEIN-AGENDA` installierte B bei
Index 21 ICE. L behielt die vorgeschlagene Wirtschaftsfähigkeit bei.
[Alle vier Angebote erhielten −3](../../../scripts/corp-linear-tie-dev04.mts).
Der Klick kostete überall gleich viel. Sechs bis acht freie Credits lagen
bereits über der Sättigungsgrenze. Das zusätzliche inaktive ICE änderte
das gemessene Risiko nicht. Der Befehlswechsel belegt die Wirkung der
Gleichstandsregel. Welche Wahl die Partie verbessert, bleibt offen.

**Nächste fachliche Entscheidungen**

1. Die bisherige Suchreihenfolge beibehalten. Im [synthetischen Vergleich](../../../packages/ai/src/plans/corp-search-order-experiment.test.ts)
   erreichten die Abschlussvarianten bei 24 Projektionen im Belastungsfall
   fünf von fünf Einstiegen statt vier vorwärts und drei rückwärts. Dabei
   verdrängten sie vier bzw. drei andere Zugenden. Bei weiteren Vergleichen
   gewonnene und verlorene Folgen gemeinsam mit den Kosten der Fachprüfung
   ausweisen. Eine mögliche Wertung behält Vorrang vor dem Agendaeinbau.
2. Der [Vergleich vor dem Klick](corp-decision-diagnostics.md#geld-ziehen-und-operationen-vor-dem-klick)
   ist im Simulator verfügbar. Er prüft für einen gebundenen Geldzweck,
   ob der Credit eine konkrete Zahlung rechtzeitig ermöglicht. Beim Ziehen
   zeigt er, welchen Nutzen die unbekannte Karte für Gleichstand bräuchte.
   Im Entwicklungsstart ist bei acht Credits der Geldklick nach Abzug
   der Klickkosten genauso viel wert wie der reine Ziehvorgang ohne
   Kartenwert. Bei leerer Kasse fehlen je nach Ziel ein oder sechs
   Bewertungspunkte. Die Wahl des tatsächlich fälligen Ziels ist damit
   entscheidend. Der [Versuch mit bezahlbarem Schutz](corp-decision-diagnostics.md#bezahlbaren-schutz-vor-dem-ziehen-schätzen)
   hält vier Credits für die Entwicklung frei. Bei acht Credits erfüllen
   sieben Kopien den Schutzbedarf, doch der Klick für die Agenda fehlt.
   Bei leerer Kasse ändert sich die erste Wahl von Ziehen auf Geld.
   Die tatsächlich gezogene Karte bleibt der Kontrolle vorbehalten.
3. Die [Gegenrechnung](corp-decision-diagnostics.md#geld-und-ziehen-linear-bewerten)
   wählt nach jeder möglichen Ziehung die beste betrachtete Fortsetzung
   und mittelt über den bekannten Deckbestand. Geld, Behalten und Einbau
   verwenden dasselbe Budget für Verteidigung und Wertung. Bei acht
   Credits und drei Klicks lohnen sich trotz sieben lokal bezahlbarer
   ICE keine Einbauten, bei zwölf Credits sieben. Das [Ausspielen einer
   gezogenen Geldoperation](corp-decision-diagnostics.md#gezogene-geldoperationen-bewerten)
   kann die Wahl zugunsten des Ziehens ändern. In den beiden untersuchten
   Stellungen von `dev01` bleibt Geld vorn. Bei leerer Kasse ist ein
   fehlender Credit sechs Punkte wert, ein ungenutzter Klick drei.
   Ein [weiterer Geldklick](corp-decision-diagnostics.md#einen-freien-klick-für-geld-nutzen)
   am Ende beider Wege ändert den Abstand bei `dev01` nicht. Bei drei
   passenden Operationen unter neun Karten kippt die Wahl von Ziehen
   auf Geld. Ein [vorgezogener Geldklick](corp-decision-diagnostics.md#geld-vor-einbau-oder-ausspielen-nehmen)
   kann eine gezogene Operation oder eine zweite ICE-Schicht ermöglichen.
   Eine neue Aktion verbessert den besten erreichbaren Weg nur manchmal.
   Beim Vergleich mit drei sicheren Geldklicks verschwindet einer der
   vermeintlichen Ziehvorteile. Ein anderer bleibt bestehen.
   Der [Vergleich der Finanzierungswege](corp-decision-diagnostics.md#finanzierungswege-für-dieselbe-agenda-vergleichen)
   berücksichtigt auch Geld aus HQ und installierten Karten. Bei zwei
   passenden Karten unter acht entscheidet der dritte Klick, ob die
   gezogene Operation noch den Schutz bezahlt. Bei `dev01` an Index 21
   liegt der direkte Agendaeinbau zwei Modellpunkte vor Geld und
   Einbau. Virizz allein kann den Zugriff auch im letzten Klick
   nicht verhindern. In der [Gegenprobe mit einem stoppenden ICE](corp-decision-diagnostics.md#schutz-mit-dem-letzten-klick)
   erkennt die KI den umgekehrten Weg über das ICE. Bei einer offenen
   Zentrale scheidet er regulär vor der Suche aus. Die
   [Meta-Ebene im Simulator](corp-decision-diagnostics.md#ice-ziel-im-simulator-wählen)
   wählt in den Kontrollen bei offenem HQ den Aufbau (8 zu 1), bei
   offenem F&E den Schutz der Zentrale (1 zu −31). Der nächste Klick
   bestätigt beide Folgen. Mit zwei offenen Zentralen kann ein zweites
   ICE mehr leisten als ein Geldklick. Bei abweichendem Vollzug zuerst
   die fehlende Fortsetzung prüfen. Schutzvorgabe, Gewichte und reguläre
   KI bleiben unverändert.
   70/69 kontrolliert den Ort, 24/27 die
   Kopie und 67/326 den Unterschied zwischen direktem Einbau und Aufbau.
   Erst nach einer nachweislich anderen erreichbaren Wirkung die
   [Gewichte](corp-linear-evaluation.md#entwurf-der-linearen-bewertung)
   ändern. Die [Gefährdung am Ende der Folge](corp-linear-evaluation.md#was-ein-lernender-bewerter-unterscheiden-kann)
   als zusätzliches Merkmal ohne Einfluss auf die Wahl erproben.
4. Eine einzige vorab festgelegte Variante auf neuen Entwicklungsstarts
   frei spielen lassen. Wahl, Neuprüfung, Ausführung, Zeit und Sieger
   zusammen messen. Den unabhängigen Testsatz bis zur Entscheidung über
   den [neuen Pilotversuch](#3-einen-neuen-pilotversuch-vorbereiten)
   unangetastet lassen.

**Gegenprobe bei genau 24 Projektionen.** Je sieben Einstiege bei
24/27 und 67/326 wurden in fünf Verfahren mit jeweils normaler und
umgekehrter Besuchsreihenfolge verglichen. Die Bewertung blieb B.
Nur den Agendaeinbau vor Geld zu schieben verringerte die Abdeckung
von sechs auf fünf bzw. von vier auf einen Einstieg. Wer je Einstieg
zunächst die erste Folge abschließt, erreicht in beiden Fällen sieben
messbare Enden. Bei 24/27 gewinnt dann Crystal Wall die Auswahl,
obwohl die eigene Agenda in beiden ICE-Vorschauen fehlt. Die Corp
verliert 6 zu 9. Wird je Einstieg zuerst die frisch bestätigte eigene
Agenda verfolgt, gewinnt Wall of Static mit 14 vor 8. Die Corp gewinnt
wie in B 10 zu 0. Bei 67/326 wird die Agenda direkt eingebaut. Beide
Verläufe gewinnt die Corp. Die Befehle bleiben je Verfahren auch bei
umgekehrter Besuchsreihenfolge gleich.

Das Vorziehen des eigenen Projekts verdrängt gegenüber der bisherigen
Reihenfolge ein bzw. drei andere gemessene Enden. Insgesamt beruhen die
20 Verläufe mit 6.368 Aktionen auf zwei ausgewählten Stellungen.
Die ursprüngliche Suche bleibt
unverändert. Für die nächste Kontrolle die
[Verteilung je Einstieg](corp-decision-diagnostics.md#wie-die-24-schritte-verteilt-sind)
und die Neuprüfung des tatsächlichen Empfängers gemeinsam ausweisen.

#### Nachweise der einzelnen Arbeitsschritte

**Erster Schritt umgesetzt.** Die [Entscheidungsdiagnose](corp-decision-diagnostics.md)
zeigt die erfassten Ausschlüsse, die Suche, die einzelnen Wertbeiträge,
die Folgeprüfung und die bestätigte Ausführung. In vier gezielt gewählten
Spielabschnitten stimmten die beiden Läufe mit und ohne Erfassung über
637 Aktionen überein. Unter 74 einzelnen Grundgeldklicks gab es 57 ohne
neuen Vergleich, 13 Enthaltungen und vier vollständige Bewertungen. Das
ist eine andere Auswahl als die 80 vollständigen Geldzüge. Lokale Belege
unter `docs/Berichte/DOT-001/Bewertungsdiagnose.md` und `Bewertungsdiagnose.html`.

Die [Architekturprüfung](corp-linear-evaluation.md) trennt acht mögliche
Hauptziele von der gebundenen Ausführung und dem Zugabschluss. Lokale
Nachrechnung in `docs/Berichte/DOT-001/Planvergleich.md` und `Planvergleich.csv`.
Bei 228 der 283 Gleichstände zeigten alle punktbesten Wege dieselbe
zusammengefasste Endstellung. 151 der 685 unvollständigen Aufrufe enthielten
mindestens zwei vollständige Angebote. Deshalb zuerst erfassen, welche
Folgen der Vergleich tatsächlich unterscheiden kann.

Für den Simulator die [Schritte des Entwurfs](corp-linear-evaluation.md#empfohlene-reihenfolge)
einzeln prüfen. Das erste Ziel sind mehrere ausführbare Wege bei gleicher
Pflichtlage, auch für verschiedene Verwendungen desselben Geldklicks.
Anschließend den gemeinsamen Zeithorizont und die
[lineare Bewertung](corp-linear-evaluation.md#entwurf-der-linearen-bewertung)
getrennt variieren. Die bisherigen G2-Regeln bleiben die Referenz für
die historische Serie. Ein anderer Bewerter braucht eine eigene Kennung.

Mit [getrennten Geldaufträgen](corp-decision-diagnostics.md#ein-geldklick-für-mehrere-zwecke)
lässt sich der erste Teil von Schritt 2 isoliert erproben. Neue Angebote,
messbare Wertunterschiede, Auftragswechsel, ausgeführte Befehle und
tatsächlich erreichte Empfänger getrennt zählen. Wenn die Vorschau bei
unterschiedlichen Zielen bis zum Zugende nur Geld nimmt, ist der nächste
Prüfpunkt die belegte Fortsetzung. Ein Bonus allein für den genannten
Zweck wäre dann unbegründet.

Der nächste [Versuch mit mehreren Einbaufolgen](corp-decision-diagnostics.md#vollständige-einbaufolgen-im-selben-bewertungsaufruf)
erhält alle ursprünglichen Wege und gibt auch die im Suchbudget erreichten
vollständigen Einbauten desselben Empfängers an den Bewerter weiter.
Bei der nativen HQ-Gegenprobe kommen so vier zusätzliche Wege zu drei
bisherigen. Der lineare Wert favorisiert die reine Geldfolge mit neun
gegen acht Punkte. Bei gezielter Wahl einer Installation ist die echte
Fortsetzung für eine der beiden Karten möglich, für die andere fehlt
die aktuelle Route. Deshalb den gemeldeten Bedarf, die Kostenbindung
und die tatsächliche Zulassung getrennt ausweisen. Die Kenntnis eines
günstigen Projektionsergebnisses berechtigt nie zur Ausführung.

Bei gleichen Folgen zuerst die weggefallenen Alternativen im Suchbaum
prüfen. Bei verschiedenen Folgen die Wertdifferenzen auf tatsächliche
Zahlungen, verbleibende Pflichtreserven und messbare Schutzwirkung
zurückführen. Erst danach die Bewertung an unveränderten Angeboten
variieren. Zur Kontrolle bei gleichen ersten Befehlen den Plan und den
ersten abweichenden Folgeschritt bis zur Bestätigung verfolgen.

#### Gegenproben bis zum Vollzug

Je bestätigter Ursache nur eine Änderung gegen dieselbe Referenz prüfen.

1. **Schutz und Warten auf derselben Grundlage vergleichen.** In 39/258
   die sichtbare Roadblock-Wirkung in der
   [Schutzprüfung](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
   untersuchen. Für Warten und Einbau an jedem Fort gemeinsame Credits,
   mögliche Rez-Folgen, Zugriffe auf alle Ziele und den Diebstahl zum
   Spielsieg prüfen. Ein Würfelergebnis darf die KI nicht vorwegnehmen.
   Eine geklärte Quote allein garantiert noch kein zweites Angebot.
   Gesondert prüfen, ob die [Zulassung](../../../packages/ai/src/corp/score/score-project-signals.ts)
   den belegten Vergleich verwendet. Als eigener Fall bleibt die sichtbare
   Möglichkeit, über Self-Modifying Code im Run ein Programm zu installieren.
   Verdeckte Inhalte des Stacks bleiben unbekannt.
2. **Abwurf als konkrete Alternative prüfen.** Bei 59 Geldzügen war HQ
   übervoll. Eine spätere tatsächliche Ablage ist kein Vorwissen. Eine
   legale, gebundene Ablage und ihre Folgen für HQ und Archiv bis zum
   Runner-Fenster nachweisen. Nur nachgewiesen gleichwertige Folgen
   zusammenfassen. In 58/382 den Einsatz unterschiedlicher Agendawerte
   bei kurzer Restlaufzeit vergleichen. Die Fälle 40/262 und 40/285
   prüfen dieselbe Agenda am selben Ort mit entgegengesetztem Ausgang.
3. **Entwicklung und Zugriffsfenster verbinden.** Die vorhandene
   [Entwicklungsfolge](../../../packages/engine/src/game/view/corp-score-development-quote.ts)
   belegt bei 888 der 922 Aktionen eine bedingte Fortsetzung. Der
   [Fenstervergleich](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
   kann direkt nach Einbau noch an der Zahl verbleibender Entwicklungen
   scheitern. Die Kosten der heute tatsächlich nötigen Schritte und den
   Zustand danach verwenden. Die [Gegenproben 2/208, 43/98 und 57/72](corp-linear-evaluation.md#welche-entwicklung-bis-zum-nächsten-zugriff-zählt)
   trennen Zeitfenster, gemeinsame Finanzierung und beobachtete
   Angriffe. Bei 40/262 und 40/285 weicht der aktuelle freie Verlauf
   bereits bei Aktion 69 ab. Sie bleiben historische Vergleiche.
   Zeitliche Machbarkeit allein genügt nicht als Schutznachweis.

4. **Enthaltung und Unsicherheit trennen.** Die
   [einmalige Teilwahl](corp-decision-diagnostics.md#einmalige-teilwahl-im-simulator)
   prüft die Auswirkung eines einzelnen besseren Teilwerts. In zehn
   gezielt gewählten Abschnitten gab es 18 gemischte Vergleiche und vier
   eindeutige Wechsel. In allen vier Paaren blieb die Siegerseite gleich.
   In 51/36 verliert die Corp durch die andere Wahl eine Agenda direkt
   im nächsten Runner-Zug. In 10/20 ist dieselbe Agenda auf beiden
   Wegen verloren. Vor einer Ausweitung zunächst die
   [Voraussetzungen der Zugriffslage](corp-linear-evaluation.md#eine-bekannte-zugriffslage-hat-voraussetzungen)
   gegen die tatsächliche öffentliche Folge prüfen. Diese Auswahl ist
   keine Schätzung einer Siegquote.

Bei fehlenden Verteidigungswegen die 20 Fälle mit dringlicher Gefahr und
die 23 offenen Positions- oder Rez-Fragen aus der ICE-Prüfung als
Diagnosevorrat nutzen. `corp.defend_servers` behält die ICE-Zuteilung.

- **Fehlendes Angebot.** Das zuständige Modul liefert einen weiteren
  finanzierbaren, strategisch verschiedenen Weg mit Ziel, Preis, Frist und
  Bedingungen. Harte Kosten, Pflichtaktionen und geschützte Abschlüsse bleiben
  bindend. Die Zahl der LegalActions ist kein Qualitätsziel.
- **Unvollständige Vorschau.** Eine fehlende belegbare Projektion an ihrer
  Quelle ergänzen. Unbekannte Ziehkarten, verdeckte Ressourcen und offene
  Entscheidungen bleiben unbekannt. Für den ersten Modellversuch solche
  Fenster getrennt diagnostizieren. Den vorgeschlagenen kürzeren Vergleich
  als eigenen Versuch mit eigener Referenz führen.
- **Fehlende Umsetzung.** Planbindung und erneute Prüfung über den Folgeklick
  bis zu den tatsächlichen Kosten und der Wirkung verfolgen. Unterschiede
  durch neue Information von verlorenen Aufträgen trennen.

**Abnahme.** Für jede Änderung eine freie native Wahl und einen Gegenfall
mit umgekehrter sinnvoller Wahl belegen. Ein erzwungener Test prüft nur den
Vollzug. Sichtgrenzen, ungültige und veraltete Aktionen, Plan und Route,
Replay und StateHash prüfen. Auf neuen Entwicklungsstarts A und B mit
derselben Runner-Fassung messen. Zusätzliche ICE-Angebote bei Bedarf in
B einzeln ein- und ausschalten. Mehr Angebote allein begründen keine Übernahme.

### 3. Einen neuen Pilotversuch vorbereiten

Vorher auf den gespeicherten B-Verläufen **ohne Kenntnis des späteren
Ergebnisses** die Auswahl nachrechnen. Nur freie Entscheidungen mit
vollständigem Fenster, verschiedenen ausführbaren Befehlen und unterscheidbaren
Merkmalen zählen für den Lernversuch. Den Abstand der Referenzwerte gegen
den möglichen Einfluss prüfen. Bei höchstens ±12 pro Angebot lässt sich
ein Abstand über 24 nicht aufholen. Gleichstände und Planbindungen separat
prüfen. Andere Fälle bleiben im Diagnosebericht. Keine unbekannte Option
aus dem Spielangebot entfernen, um die Prüfung zu bestehen.

**Vorschlag für 80 frische Starts.** Die bestehende Verteilung von 40 mit
einem und 40 mit bis zu zwei Gegenwegen beibehalten. Je Gruppe zehn
ungerichtete Starts und 30 mit vorab verteilten Schwerpunkten. Wertung gegen
Verteidigung, Fortaufbau gegen Wirtschaft, knappe Credits, letzte Wertung,
Runner kurz vor dem Sieg und seltene Aufgaben abdecken. In den gezielten
Starts bei passendem Schwerpunkt zuerst fachlich verschiedene Wege ohne
Grundgeld prüfen. Fehlende Schwerpunkte und die tatsächlich erreichten
Vergleiche mit und ohne Grundgeld getrennt ausweisen. Pro Ursprung höchstens ein
vorab ausgewähltes Fenster. Nur dort den ersten Befehl ändern, anschließend
beide Seiten frei spielen lassen. Alle Wege eines Ursprungs zusammenhalten.

**Bestehende [Pilotgrenzen](../../../scripts/corp-g2-storage.mts).**
Mindestens 56 von 80 gültig, mindestens acht Ursprünge mit Siegerwechsel,
mindestens zwei je gemessener Worker-Stunde, höchstens vier technische
Ausschlüsse und keine Integritätsverletzung. Gültigkeit hier vorab auf den
neuen Bewertungsbereich beziehen. Keine nachträgliche Aufstockung zum
Erreichen einer Grenze. Für zwei Wege gelten mindestens 40 % gültige zweite
Wege in der Zweiergruppe und mindestens 15 % relativer Mehrertrag pro
Stunde gegenüber der Gruppe mit einem Gegenweg, die dafür selbst einen
positiven Ertrag braucht. Als zusätzliche Bedingung für zwei Wege schlage
ich vor, dass T2 mindestens einen Ursprung mit Siegerwechsel hinzufügt.
In DOT-001 schaffte das keiner der 17 gültigen zweiten Wege. Bei positivem
Gesamtversuch ohne diesen Zusatznutzen einen Gegenweg pro Start vorsehen.

**Vor einer Trainingsentscheidung** den Ertrag beider Richtungen und die
Kosten hochrechnen. Bei unveränderter Rohquote von einem zusätzlichen
Sieg je 80 Starts ergäben selbst 720 Starts rechnerisch nur neun,
unter dem Minimum von zehn. Das ist eine Beispielrechnung. Fehlt eine
plausible Aussicht auf beide Richtungen, zuerst die Auswahl untersuchen.

### 4. Linear trainieren und Empfehlungen ohne Eingriff prüfen

- Für Pilotversuch, Training und private unabhängige Prüfung verschiedene
  Starts verwenden. Zurückgehaltene Deckfamilien beider Seiten einschließlich
  ähnlicher Listen aus der Entwicklung heraushalten.
  Der klassische Runner reagiert frei und bleibt innerhalb der Serie gleich.
  Keine späteren Ergebnisse, Deckkennungen oder verdeckten Gegnerdaten als
  Eingabe. Frühe Wertung und verhinderter Zugriff dienen der Diagnose.
  Maßgeblich bleibt der Sieg.
- [Budget](../../../scripts/corp-g2-stats.mts) nach dem Pilotversuch mit gemessenen
  Zeiten, Kontrollen und Reserve planen. Im bisherigen Rahmen von höchstens
  100 Worker-Stunden haben die unabhängigen Partien Vorrang. 360 bis 720
  Trainingsstarts in ganzen 120er-Runden, sofern finanzierbar.
- [Trainingsgrenzen](../../../scripts/corp-g2-fit.mts) von mindestens 40
  informativen Ursprüngen, je zehn Gewinnen und Verlusten sowie mindestens
  zwei Familien je Seite beachten. Darunter nur Diagnose. Unter 80
  informativen Ursprüngen oder ohne internen Vorteil bleibt das Ergebnis
  explorativ. L1 gegen L2 und gegen die unveränderte Bewertung prüfen.
  Getrennt nach zurückgehaltener Corp- und Runner-Familie validieren.
  Merkmale ohne Unterschiede zwischen den Angeboten untersuchen.
- Das gewählte Modell einfrieren. Bei Einfluss null müssen Werte,
  Bindungen, Befehle und Zustände mit B übereinstimmen. Danach Empfehlungen
  ohne Eingriff protokollieren und geänderte Befehle auf separaten
  Entwicklungsstarts prüfen. Wenn zu wenige Partien überhaupt eine
  Änderung erlauben oder die Gegenproben schaden, den privaten Prüfsatz schonen.

### 5. Spielstärke unabhängig prüfen

[Die G2-Auswertung](../../../scripts/corp-g2-stats.mts) sieht 120, 180 oder
240 frische Starts mit je drei frei gespielten Partien vor. Je 20 % mit
bekannten Familien, nur neuer Corp oder nur neuem Runner und 40 % mit
beiden neu. Für den angestrebten Übertragungsnachweis mindestens acht neue
Familien je Seite. Vorab mit Entwicklungsdaten prüfen, wie genau sich der
erwartete Effekt damit messen lässt. Ein unentschiedenes Ergebnis ist möglich.

| Vergleich | Entscheidung |
| --- | --- |
| B gegen A | Was leisten die veränderten Angebote und die deterministische Auswahl zusammen? |
| C gegen B | Primärer Lernnachweis. Mindestens +3 Prozentpunkte Corp-Siege, untere Grenze aller drei 95-%-Intervalle über null (Starts, Corp- und Runner-Familien), beide Seiten neu positiv, keine Gruppe unter −5 Prozentpunkten und keine kritische Regression. |
| C gegen A | Für einen Einsatz muss zusätzlich die konservative Untergrenze gegenüber der regulären Corp positiv sein. |

Gemeinsame Starts, vollständige Dreier, Ausfälle und tatsächlich vertretene
Familien je Vergleich ausweisen. Ungeklärte Ausfälle und kritische
Rückschritte ausdrücklich prüfen. Die automatische Auswertung allein kann
diese Prüfung nicht bestätigen. Entscheidungszeit einschließlich 95. Perzentil,
Speicher und Spieltempo mitmessen. Die frühere Idee von höchstens 10 %
Mehrzeit am 95. Perzentil ist ein Vorschlag. Bei unklarem Nutzen bleibt die
reguläre Corp aktiv. Auch ein positives Ergebnis führt zu einer eigenen
[Einsatzentscheidung](learned-evaluation.md#7-einsatzentscheidung).

### 6. Netz und Runner nach dem Corp-Vergleich

Ein kleines Netz erst dann testen, wenn auf ausreichend vielen gespielten
Vergleichen wiederkehrende Fehlentscheidungen des linearen Modells nachweisbar
sind, etwa beim Zusammenspiel von Frist, Finanzierung und gegnerischer
Reichweite. Gleiche Eingaben, Angebote und Entwicklungsdaten verwenden.
Gegen den besten linearen und den klassischen Stand auf einem neuen
unabhängigen Satz antreten. Mehr geänderte Zahlenwerte allein genügen nicht.

Für den Runner sind die Schnittstelle, der Aufbau der Vergleichspaare,
Versionsbindung, Nullkontrolle, Replay und Auswertung wiederverwendbar.
Eigene Trainingsdaten und Merkmale aus Runner-Sicht entwickeln.
Als ersten Vergleich bieten sich
HQ, F&E und Vorbereitung bei knapper Liquidität an. Zweckgebundene
Credits, bekannte ICE, Risiko unbekannter Schichten, Handreserve und
Folgeangriffe gehören dazu. Die Corp bleibt dann fest. Corp-Gewichte und
private Corp-Informationen sind keine Runner-Eingaben.

## Durchführung

Das [G2-Runbook](../../runbooks/corp-g2-learning.md) beschreibt die
historische Bindung. Die Skripte für DOT-001 liegen im separaten
[Auftrags-PR](https://github.com/LevelX2/NETGRID/pull/48). Für eine neue
Serie Spielcode beider Seiten, Daten, Deckstände, Auswahlverfahren,
Modellmerkmale und Budget neu binden. Das alte Skript ist auf seine
ursprüngliche Basis festgelegt. Bei einem Dot-Auftrag gilt die
[separate Sicherung](../../runbooks/corp-g2-dot-sicherung.md) ab dem
Ausgangsstand und spätestens alle fünf abgeschlossenen Starts. Der
unabhängige Prüfsatz bleibt privat.

Für spätere Umsetzung gelten die [KI-Paketregeln](../../../packages/ai/AGENTS.md)
und das [Test-Runbook](../../runbooks/testing.md). Zuerst die betroffenen
nativen Fälle und die Versuchslogik prüfen, bei geänderter gemeinsamer
Schnittstelle zusätzlich die KI-Typprüfung und `corepack pnpm check:ai`.
Am breiten Integrationspunkt `corepack pnpm test:ai:shards` einplanen.
Die produktive KI, das Training und eine Übernahme sind getrennte Entscheidungen.
