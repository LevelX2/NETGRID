# Meister · Wo der Agendaeinbau ausscheidet

[Projekt Meister](projekt-meister.md#alternativen-und-spätere-arbeiten) ·
[Versuchswerkzeuge](../../../scripts/meister-angebot/) ·
[H und die Geldzüge](meister-geldzuege.md)

## 8.1 · Vom legalen Befehl bis zur Ausführung

**Befund auf f7e29fad28.** Bei 171 von 348 Corp-Hauptentscheidungen
konnte H eine Agenda aus HQ einbauen. Die ersten acht C3-Entwicklungsstarts
decken acht Corp- und vier Runnerlisten ab. Die Zahlen beschreiben diese
Auswahl. Mehrere Entscheidungen aus einer Partie sind voneinander abhängig.

| Weitester Weg mindestens eines legalen Einbaus je Entscheidung | Anzahl |
| --- | ---: |
| Alle Einbauten vor der Strategiewahl ausgeschieden | 155 |
| Im Portfolio vorhanden, vor der Optionsliste ausgeschieden | 1 |
| Als Option erfasst, kein abschließender Wertvergleich und kein Einbau | 5 |
| Im Wertvergleich unterlegen | 0 |
| Eingebaut, davon zweimal nach einem früheren Einwand zum selben Befehl | 10 |

Bei den 155 Ausschlüssen verlangte die Wertung 102-mal Schutz und
verschob 21-mal den Einbau am letzten Klick. 17-mal war die Schutzwirkung
unbekannt. In zwei Fenstern lagen je nach Ort Schutzbedarf und eine
Finanzierungslücke vor. Zwölfmal hatte ein laufendes Wertungsvorhaben
Vorrang. Einmal blieben nach der Zusammenfassung der Wege andere
Erstbefehle übrig. Von den fünf erfassten Optionen scheiterten je eine
an einer anderen Wirkung, unvollständiger Vorschau und verschiedenen
Projekten. Zweimal hielt der Planer an der Fortsetzung fest.

**Wie zählen wir?** Die [Auswertung](../../../scripts/meister-angebot/analyse.mts)
folgt pro Eingabe der eigenen Agenda und dem legalen Befehl samt Ort.
Sie bewahrt die Herkunft jeder Wertungsroute, ihren Zweck und den
gebundenen Risikovergleich. Ein früher Einwand (`first`) kann auch
einen später zugelassenen Weg betreffen. Für das tatsächliche Ausscheiden
(`stop`) zählt bei fehlender Ausführbarkeit der Grund der Wertung,
bei ausführbaren Wegen die Kürzung des Angebots. Die Optionen bindet
die Auswertung zusätzlich an Kandidat, Plan und Aufruf. Ein Eintrag
in der Abrechnung von H belegt den Wertvergleich. Den Vollzug belegt
der bestätigte Engine-Befehl. Die erste Tabelle zählt jede Entscheidung
einmal, auch bei mehreren Orten, Agenden oder Ursachen.

- **1/3** lässt den Einbau in ein neues Fort rechtlich zu. Die Vorschau
  für das Abwarten ist offen. Die Wertung verlangt Schutz. Der ICE-Einbau
  vor F&E gewinnt damit keinen direkten Vergleich gegen die Agenda.
- **2/132** hat zwei ausführbare Einbauorte. Die Kürzungen
  `prepared_install` und `same_project` lassen für das Vorhaben
  eine Operation als Erstbefehl übrig. Die Corp zieht tatsächlich eine Karte.
- **7/4** ist die einzige der 45 Kollisionen mit dringlichem P3, bei der
  eine Agenda die Restzugsuche erreicht. Der Einbau `cc.c1p.r1.c1p` und
  der Schutz von HQ erfüllen beide die P3-Pflicht. Die Restzugsuche
  bevorzugt HQ mit +121 gegenüber −189 für die Agenda, einschließlich
  360 Risikoabzug. Der spätere Maestro-Vergleich ist durch `priority`
  gesperrt. Seine einzige Option ist die Vorauswahl HQ. Bei **7/5**
  baut die Corp genau diese Agenda in r1 ein.
  Der neue Zustand erfordert eine neue Prüfung. Die Folgen eines
  sofortigen Einbaus bleiben offen.
- **Fast/28** verwirft für `cc.c2ie.r1.c2ie` den Ursprung 1 und führt
  Ursprung 3 aus. **38/121** erreicht mit Ursprung 1 in r1 den Vergleich.
  H wählt Grundgeld mit −6 vor dem Einbau mit −14,5. Hier kann die zweite
  Arbeitsrichtung die Wahl bei gleichem Angebot umkehren. Bei 1/3 fehlt
  diese Grundlage. Beide Kontrollfälle und Ivory zählen separat.

Die Listen stammen aus dem Entwicklungsbestand. Die aktuelle
Ausführbarkeit liefern Engine, Planer und Ausführungsbeleg. First Blood
kann aus der Liste weder die bezahlte Handlung noch die konkrete
Zugriffslage ableiten. Es entsteht kein weiterer Deckwert.

### Nachvollziehen

Im Worktree mit den privaten H-Kontrollen aus `Projekt-Meister/C3/screen`
unter `docs/Berichte/` ausführen. Die Aufzeichnung schreibt einmalig nach
`docs/Berichte/Projekt-Meister/Angebot/` und überschreibt keine Belege.
Bei vorhandenen Daten genügt der zweite Befehl. Ohne die optionalen
Fallnummern zeigt er die Verteilung.

```powershell
node --import tsx scripts/meister-angebot/capture.mts 1 2 3 4 5 6 7 8 38 fast ivory
node --import tsx scripts/meister-angebot/report.mts 1/3 2/132 7/4 7/5 fast/28 38/121
```

Alle neun beendeten Spiele stimmen mit den bisherigen H-Kontrollen
überein. Fast und Ivory sind absichtlich auf 62 und 238 Befehle begrenzte
Teilverläufe mit je einer eigenen Kontrolle ohne Detaildiagnose.
Befehle, Planbindungen, Auflösungen und Endhash stimmen jeweils überein.
Alle elf Diagnoseverläufe bestätigten ihr Replay.

## 8.2 · Wer darf einen Weg ausschließen?

Die [Wertung](../../../packages/ai/src/corp/score/score-project-signals.ts)
verknüpft die Engine-Auskunft mit ihrer eigenen Schutzanforderung.
Erst danach folgen die [Auswahl je Vorhaben](../../../packages/ai/src/corp/score/score-project-reduction.ts),
Restzugsuche und [Strategiewahl](../../../packages/ai/src/plans/corp-strategy-choice.ts).
Diese Stellen beantworten verschiedene Fragen.

| Prüfung | Beispiel und Urteil |
| --- | --- |
| Liegt die benötigte Auskunft vor? | In 1/3 ist beim Abwarten eine Auflösung offen. In 7/4 fehlt bei zwei Agenden die gebundene Fortsetzung. Der [Fenstervergleich](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts) darf diese Lücken weder als sicher noch als sichere Niederlage lesen. Diese Wege bleiben für den Versuch offen und werden nicht aufgewertet. |
| Ist dieselbe Verwendung finanzierbar? | Zwei Credits reichen in der nativen Sicherungsstellung zur Aktivierung des ICE, einer reicht nur für den kostenlosen Einbau. Selbst bei zwei Credits ist die spätere Wertung noch ungedeckt. Sicherung und Wertung brauchen eigene Reserven und einen eigenen Zweck. |
| Ist der Erstbefehl austauschbar? | In 2/132 ermöglicht Overtime Incentives die gebundene Umwandlung in diesem Zug. Ein direkter Einbau hat diesen Nachweis nicht. Der Vorrang der Umwandlung ist plausibel. Gegen die unmittelbare HQ-Gefahr wählt die Corp dennoch P2 und zieht. In 2/133 wird die Agenda nach neuer Prüfung eingebaut. Ein P2-Grund belegt noch keine erfolgreiche Rettung. |
| Ist ein Vergleich sinnvoll? | In 7/4 erfüllen beide Wege nur das allgemeine P3-Band. Der Einbau senkt den bedingten Punktzugriff von 5,6 auf 5, die Obergrenze bleibt 10. Beide Wege weisen möglichen siegbringenden Zugriff aus. Das vergleicht **Abwarten** mit dem Einbau. Der Schutz durch das tatsächlich gewählte HQ-ICE muss gesondert berechnet werden. |
| Wird eine Strategie vorweggenommen? | In 38/120 steigt die Obergrenze an beiden Orten von 0 auf 1. Keine Seite des Vergleichs zeigt eine unmittelbare Sieggefahr. Der Schutzvorbehalt ist eine strategische Entscheidung. In 38/121 ist die Agenda nach einem ICE-Einbau in r1 als mehrstufige Wertung verfügbar. [9.1](meister-gegenwege.md) bestätigt, dass die sofortige Installation in diesem neuen Zustand ausführbar ist. Für 38/120 braucht es einen eigenen Versuch. |

**Gegenproben.** In den [Zugriffsstellungen](../../../packages/ai/src/corp/score/agenda-risk-turn-lines.native.test.ts)
senkt ein geschütztes Fort die Obergrenze von zwei auf null.
Bei sicherem HQ und öffentlich passendem Brecher erhöht der Einbau sie
von null auf zwei. In den [Sicherungsstellungen](../../../packages/ai/src/corp/score/agenda-safekeeping.native.test.ts)
ändert sich die Priorität von P4 bei gewöhnlicher Sicherung zu P2 bei
drohendem Sieg des Runners. Nach einem neu installierten Brecher
wird die Sicherung erneut geprüft. Alle 25 gezielten Prüfungen der beiden
Dateien bestanden. Die Fälle stützen die Trennung der Zuständigkeiten.
Sie liefern keinen gemeinsamen Regelfehler und keinen Grund, P2 zu lockern.

**Folge für den Versuch.** H öffnet bereits am letzten Klick ein
[zusätzliches Angebot](../../../packages/ai/src/corp/score/score-discovery.ts)
bei bekanntem Mehrzugriff unter engen Bedingungen. Früher im Zug bleibt
diese Möglichkeit geschlossen. Für D1a ist ihre Reichweite zu prüfen.
Die [Risikovetos](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
bleiben bestehen. Ein sichtbarer Brecher, die verbleibenden Klicks und
freie Credits sind Stellungsdaten. Eine weitere Listenbewertung durch
First Blood wäre dafür ungeeignet.

## 8.3 · Welches Guthaben ist frei verfügbar?

Die [gemeinsame Rechnung](../../../packages/ai/src/plans/corp-credit-obligation.ts)
benötigt nur den Gesamtbetrag und den darin enthaltenen, für Einbau und
Rez reservierten Betrag. 19 bisher getrennte Rechnungen in
17 Dateien verwenden nun dieselbe Funktion. Den Abzug führen wir für
jede betrachtete Sicht separat aus. In der [Stellungsbewertung](../../../packages/ai/src/plans/corp-position-value.ts)
können die heutige Lage und der projizierte Beginn des Runner-Zugs
verschiedene Guthaben haben. Die gemeinsame Funktion vereinheitlicht
die Berechnung, die Zahl der Aufrufe pro Zug kann gleich bleiben.

Die Wertung entscheidet weiter über Fortschritt, die Verteidigung über
die notwendige Rez-Reserve. Die wirtschaftliche Planung berücksichtigt
Fälligkeiten. Auch die Handbewertung verwendet den Betrag der eigenen
Sicht. Zweckmittel können einen konkreten Einbau bezahlen.
Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts)
verfolgt deren Verbrauch im jeweiligen Schritt. Guthaben auf einer
noch zu aktivierenden Karte, offene Pflichten und gegnerische Mittel
müssen getrennt bleiben. First Blood kennt keinen aktuellen Kontostand.

**Beleg.** [Fünf native Gegenproben](../../../packages/ai/src/runtime/corp-restricted-credit-real-engine.test.ts)
prüfen den letzten freien Credit beim Fortschritt und beim Einbau
mit Zweckmitteln. Im [Vorher-Nachher-Vergleich](../../../scripts/meister-angebot/neutral.mts)
mit Ausgangsstand `3e8d48c5ab` liefen Oldboy und H je auf Fast,
C3 7 und C3 38. Alle sechs Vergleiche stimmen über zusammen 850 Befehle
je Stand überein, einschließlich Eingaben, Planbindungen, Auflösungen
und Endhash. Alle zwölf Replays bestätigten den Verlauf.
Die privaten Belege `liquid-1-*-before.json` und `liquid-2-*-after.json`
liegen neben den Aufzeichnungen aus 8.1. Die zweite Reihe enthält auch
die letzte Fundstelle in der [Reserveprüfung](../../../packages/ai/src/corp/score/score-reserve-restoration.ts).
Die Prüfsumme `9fb837d66959a9ae…` bindet die nachträglich getesteten
Änderungen an den Ausgangsstand. Sie umfasst den Diff von Corp,
Laufzeit, Planung und C3-Auswertung, unabhängig vom parallelen Simulatorversuch.
Für eine Wiederholung das Werkzeug auf beiden Ständen mit demselben
freien Namen und zuerst `before`, danach `after` ausführen.
Die Ausgangsfassung des Werkzeugs muss hierfür auch vor dem Umbau
verfügbar sein.

## 8.4 · Früherer Einbau in der privaten H-Variante D1a

**Entscheidung.** Der frühe Einbau erreicht den Vergleich in zwei Fenstern
derselben Partie. Die zusätzliche Vorschau kann bereits die Wahl zwischen
zwei ICE verändern. Ein Vorteil auf weiteren Listen ist offen. D1b bleibt aus.

Der private Schalter `earlierAgenda` verlangt das vollständige H und
schließt den früheren Versuch `plannedHqDraw` aus. Bei zwei oder drei
verbleibenden Klicks prüft der [Wertungsplan](../../../packages/ai/src/corp/score/score-discovery.ts)
zusätzlich den Einbau, der am erhöhten Zugriff scheitert. Dafür müssen
beide Zugriffslagen bekannt und ohne unmittelbar möglichen Diebstahlsieg
sein. Die [erneute Planung](../../../packages/ai/src/corp/score/score-project-signals.ts)
behält Kosten, Fristen, Fortschritt, Ortsbindung und Schutzbedarf bei.
Der reguläre letzte Klick und die Oldboy-Auswahl bleiben unverändert.

Der [Vergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts)
nutzt die bereits vorhandenen Preise für abgeschlossene Zugfolgen.
Da die lineare Bewertung am Ende das beste Wertungsprojekt heranzieht,
muss bei jedem neuen Weg genau die betrachtete Agenda am gebundenen
Ort das einzige eingebaute Wertungsprojekt sein. Bei einer anderen,
fehlenden oder zweiten Agenda bleibt der Versuch offen. Die [Gegenprobe](../../../packages/ai/src/simulation/corp-earlier-agenda.native.test.ts)
prüft diese Grenzen sowie fortbestehende Angebote, Preise und Bindungen.
Die Schutzprüfung nutzt den Wertungszeitplan desselben Endes.
Eine Verfügbarkeit im Deck nach First Blood würde die Bindung an
den tatsächlichen Einbau und die verfügbare Finanzierung nicht belegen.

| C3-Entscheidung | Andere Angebote in D1a | Zusätzliches Angebot | Ausgeführt |
| --- | --- | --- | --- |
| 38/120 | Grundgeld +4, zwei ICE für r1 mit −9 und +4 | Einbau in r1 mit −17,5 | Ursprünglicher ICE-Vorschlag in r1 |
| 38/131 | Grundgeld und Einbau in r2 jeweils +4 | Einbau in r1 mit −17,5 | Einbau in r2 |

In der aktuellen Gegenprobe bleiben bis einschließlich 38/119 alle Befehle
gleich. Bei 38/120 behält D1a die bisherigen Bindungen und die Preise der
bereits untersuchten Zugenden. Nach dem Geldklick kommt ein weiterer Weg
über ICE und Agenda hinzu. Er erhöht den besten Wert des Geldklicks von
−9 auf +4. Der Gleichstand mit dem zweiten ICE erhält den ursprünglichen
Vorschlag. H allein wechselt zum zweiten ICE. Ab hier unterscheiden sich
die Stellungen. 38/131 beschreibt ausschließlich den D1a-Verlauf.
Für die neue Route in r1 lässt sich jeweils die Wertung im nächsten
Zug finanzieren. Die Vorschau weist in beiden Endstellungen für r1 eine
Zugriffswahrscheinlichkeit von 1 aus.
Die Route unterliegt schon nach Punkten. Ein späteres Veto gegen
das beste Angebot ist in diesen beiden Fällen nicht zu beobachten.

Die [Auswertung](../../../scripts/meister-angebot/d1a.mts) vergleicht
die elf Verläufe aus 8.1 bis zur ersten Abweichung. Sie prüft die
Schalter, die gemeinsamen Eingaben, die bisherigen Angebotsbindungen
und ihre Preise. Die Übereinstimmung aller 1.881 Befehle und Endhashes
bezog sich auf die damalige Messreihe. Auch die [Gegenwege aus 9.2](meister-gegenwege.md)
setzen den gemeinsamen ICE-Einbau voraus. Für einen erneuten Vergleich
die Verläufe bis zur jeweils ersten Abweichung verwenden.

```powershell
node --import tsx scripts/meister-angebot/d1a.mts check early-2
```

Zum erneuten Aufzeichnen `run` mit einem freien Namen verwenden.
Die ursprünglichen elf H-Kontrollen aus 8.1 bleiben die Grundlage.

## 8.5 · Wann verdrängt der Schutz von HQ eine Agenda?

**Entscheidung.** P3 bleibt bestehen. In 7/4 sperrt die Priorität den
direkten Vergleich des ersten Klicks. Die Corp baut dieselbe Agenda
im selben Zug in dasselbe Fort ein. Eine entgangene Nutzung des zweiten
Klicks ist plausibel. Das ist der einzige solche Fall der acht Starts.
Ob eine andere Wahl die Partie verbessert, bleibt offen.

Die [Gegenprobe](../../../scripts/meister-angebot/central.mts) spielt die
ersten sieben Befehle mit Replay nach. Beide P3-Wege erfüllen die einzige
Pflicht. Die vorausgewählte Linie sieht nach dem ICE-Einbau Geld vor.
Beim nächsten Klick prüft H neu und baut stattdessen die Agenda ein.
Genau diese beiden Entscheidungen sind auch mit D1a identisch.
Im Gegenfall 2/132 bleibt die unmittelbare Verlustgefahr
(`terminal_central`, P2) maßgeblich. Die Corp zieht für den HQ-Schutz.
Die native Gegenprobe in 8.2 trennt den möglichen Sieg des Runners von
der gewöhnlichen Sicherung.

### Schutz und entgangene Handlung

*Entrapment* kostet zwei Credits für Rez. Es kann einen Run für zwei
weitere Credits umlenken. Die Engine-Auskunft weist keinen direkten
Stopp aus. C2 lässt den Zugriff auf HQ bei 1. Das alleinige Auslegen des
ICE lässt anteilig mehr Agenden in HQ zurück. Die bedingte Exposition
steigt gegenüber Abwarten von 5,6 auf 7. Mit der Agenda in r1 werden
zwei Credits für deren Schutz benötigt. Der Zugriff auf r1 fällt dort
auf 0. Die Obergrenze von zehn zugänglichen Punkten lässt in allen
vier verglichenen Endstellungen einen Diebstahlsieg zu. Sie sagt
weder einen Sieg noch die Wahl eines bestimmten Runs voraus.

| Erster und zweiter Klick | Guthaben | Für Fortschritt gebunden | Gemeinsame Rez-Kosten | Exposition | Linearer Wert |
| --- | ---: | ---: | ---: | ---: | ---: |
| ICE vor HQ, Agenda in r1 wie gespielt | 5 | 3 | 2 | 5,33 | +17,47 |
| Agenda in r1, ICE vor HQ | 5 | 3 | 2 | 5,33 | +17,47 |
| Agenda in r1, Grundgeld | 6 | 3 | 2 | 5 | +21,80 |
| Agenda in r1, Fortschritt | 4 | 2 | 2 | 5 | +21,80 |

Der Versuch bewertet nur die von der Engine projizierten Endstellungen
mit dieser Agenda in r1 und unverändertem Ziel des HQ-Schutzes, soweit
ICE hinzukommt. Die beiden Rechnungen mit früher und später Prüfung
der Fortschrittsreserve stimmen bei Rez, Exposition, Obergrenze und
Sieggefahr überein. Alle vier erlauben die Wertung im nächsten Zug.
Ein anderes Ziel illustriert die Grenze. Nach zusätzlichem ICE vor r1
bleiben vier Credits bei drei gebundenen. Der gemeinsame Schutz entfällt,
die Exposition steigt auf 7. Dieser Weg hat keinen belegten Wertungszeitplan
und erhält keinen Preis.

Die umgekehrte Reihenfolge allein bringt keinen Vorteil. Je Erstbefehl
zählt nur das beste vergleichbare Ende. Der Vorsprung von 4,33 Einheiten
für den sofortigen Einbau mit Geld oder Fortschritt stammt aus der
geringeren Exposition. Die Werte stammen aus der getrennten Gegenrechnung.
Der laufende Planer vergleicht diese Enden bei 7/4 nicht. Seine
Restzugsuche aus 8.1 setzt am Einbau eine Beobachtungsgrenze.
Eine freie Wahl zweier von H bewerteter Befehle wie in
[9.1](meister-gegenwege.md) fehlt damit. Für eine Änderung von D2 oder
eine kombinierte Spielvariante mit D1a fehlt ein weiterer Fall mit
nachgewiesenem Schutz und tatsächlich entfallendem Einbau. Ein ICE
in der First-Blood-Liste belegt weder seine Finanzierung noch seinen
Nutzen an diesem Ort.

Der private Beleg `Angebot/protection-1.json` bindet die H-Kontrollen
für 7 und 2 und die D1a-Probe `early-2-7`. Für eine erneute Berechnung
ohne neue Datei genügt der folgende Aufruf.

```powershell
node --import tsx scripts/meister-angebot/central.mts
```
