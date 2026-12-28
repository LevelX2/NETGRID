# Meister · Geldzüge und Schutz von HQ

[Projekt Meister](projekt-meister.md#alternativen-und-spätere-arbeiten) ·
[Versuchsaufbau und Befehle](../../../scripts/meister-c3/README.md)

## 1. Neun neue Entwicklungsfälle

Die alten B2-Starts 22, 30, 34, 39, 47, 50, 66, 70 und 76 ließen sich
ohne das ursprüngliche Manifest und beide Zufallsquellen nicht an ihre
damaligen Eingaben und Planbindungen zurückbinden. Die beschriebenen
Verläufe zu 50, 66, 76 und zum Agenda-Gegenfall 59 bleiben historische
Einzelproben. Gleiche Nummern in der neuen Serie haben keine Beziehung
zu diesen Partien.

Auf der Spielbasis `644be6a61c` traten nach 32, 64 und 80 neuen Starts
vier, acht und neun betroffene Partien auf. Alle 80 Replays bestätigten
ihren Endstand. Start 37 endete am Limit von 600 Befehlen. In 79 regulär
beendeten Partien mit 17.456 Befehlen und 4.606 Corp-Hauptfenstern
wechselte H 59-mal die Vorauswahl. 24-mal löste Grundgeld eine Operation
ab. Bei 19 Wechseln sprach als einziger Wertbeitrag die geringere
geschätzte Exposition dafür. Sie verteilen sich auf neun Starts
(11,4 %) und vier Corp-Listen. Fünf der neun betreffen Remote Lab
Deflection. Die Häufigkeit gilt für die untersuchte Deckauswahl.

Die unabhängige Prüfung zu `e97e2c8935` bestätigte Zählung, Deck- und
Planbindungen. Die Serienprüfsumme aus `count.mts 80` lautet
`29903ae427716b7a3aefface7f54eeabbbc09f52e74c3c13c32e2edebc566d26`.
Manifest, vollständige Einzelbelege, Befehlshashes und Gegenproben
liegen privat im Worktree unter `docs/Berichte/Projekt-Meister/C3/`.

## 2. Geld und Risiko beim ersten freien Runner-Zug

Pro Start wurde die erste passende Wahl untersucht. Die Kontrolle
reproduzierte alle Befehle, Planbindungen und den Endhash. Die zweite
Partie führte nur an diesem Klick die Vorauswahl aus. Danach spielten
beide Seiten frei. Alle 20 Läufe einschließlich der separaten
Agenda-Gegenprobe bestätigten ihr Replay.

Die Angaben stehen jeweils in der Reihenfolge **H / Vorauswahl**.
Die Kennung bezeichnet Start und Befehlsindex ab null. Frei ist das
allgemeine Guthaben abzüglich des einmaligen gemeinsamen Rez-Bedarfs.
Die Exposition schätzt bedingt zugängliche Punkte über alle Server.
Die Obergrenze steht getrennt daneben. Ein möglicher Runner-Sieg durch
Zugriff ist mit „ja“ gekennzeichnet. Die Endstände zeigen Corp zu Runner.

| Kennung         | HQ-Karten |    Frei |    Exposition | Maximum | Sieg möglich | Endstand        |
| --------------- | --------: | ------: | ------------: | ------: | ------------ | --------------- |
| 5/38            |     4 / 3 |   2 / 0 | 3,000 / 0,000 |   4 / 0 | nein / nein  | 0 zu 9 / 0 zu 7 |
| 15/5            |     4 / 3 |   6 / 8 | 2,000 / 2,462 | 10 / 10 | ja / ja      | 2 zu 8 / 3 zu 9 |
| 18/4            |     5 / 5 | 11 / 12 | 1,846 / 1,895 | 11 / 11 | ja / ja      | 6 zu 8 / 8 zu 0 |
| 22/4            |     4 / 3 |  9 / 11 | 3,250 / 4,000 | 12 / 12 | ja / ja      | 0 zu 8 / 1 zu 7 |
| 42/66           |     5 / 4 | 12 / 15 | 1,655 / 2,000 |   9 / 9 | ja / ja      | 7 zu 6 / 7 zu 3 |
| 47/27           |     4 / 3 |   4 / 4 | 2,000 / 4,000 | 10 / 10 | ja / ja      | 7 zu 4 / 7 zu 6 |
| 55/86           |     5 / 4 |   2 / 4 | 1,806 / 2,000 | 10 / 10 | ja / ja      | 0 zu 8 / 0 zu 9 |
| 63/20           |     3 / 3 |   5 / 3 | 3,895 / 3,919 | 17 / 17 | ja / ja      | 0 zu 8 / 0 zu 7 |
| 79/4            |     5 / 4 |   7 / 9 | 1,846 / 2,000 | 10 / 10 | ja / ja      | 7 zu 6 / 0 zu 8 |
| 38/121 · Agenda |     3 / 3 | 24 / 22 | 0,000 / 1,000 |   0 / 1 | nein / nein  | 9 zu 0 / 9 zu 0 |

**Keiner der neun Geldzüge erfüllt die finanzielle Mindestbedingung
bei gleichem oder besserem Schutz.** In sechs Fällen bietet die Operation
mindestens einen zusätzlichen freien Credit. Jedes Mal steigt die
Exposition. Zwei gegensätzliche Siegerwechsel zeigen, wie unterschiedlich
sich die anschließende Neuplanung auswirkt.

- In 18/4 sehen beide Angebote als Nächstes eine Ziehaktion vor.
  Tatsächlich zieht nur die Corp nach der Operation. H nimmt zweimal
  Geld. Beide Wege ergeben fünf HQ-Karten und bedingt 0,4 Punkte je
  HQ-Zugriff. Der Unterschied kommt aus F&E (0,462 / 0,474). Dieselbe
  bereits bekannte Agenda wird bei H gestohlen und nach der Operation
  im folgenden Corp-Zug gewertet.
- Bei 79/4 beabsichtigen ebenfalls beide Angebote einen Nachzug.
  Keiner findet in diesem Zug statt. Der HQ-Vorteil bleibt bestehen
  (0,4 / 0,5). Beide aktivieren dasselbe ICE für zwei Credits. H gewinnt.
- Bei 5/38 stehen nach der Operation vier Credits bereit, alle vier
  sind für die Abwehr kalkuliert. In diesem Runner-Zug zahlt die Corp
  keine Aktivierung. Bei 15/5 zahlen dagegen beide Seiten des Vergleichs
  zwei Credits für dasselbe ICE. Der letzte Geldklick schützt HQ besser.
- In 22/4 werden auf beiden Wegen dieselben zwei Agenden gestohlen.
  In 42/66 gelingt auf beiden Wegen die Wertung derselben Agenda
  im folgenden Corp-Zug. In 47/27 wird die erst nach der Operation
  gezogene Agenda eingebaut und gestohlen. Sie gehörte beim Vergleich
  noch nicht zum Wissen der Corp. Bei 55/86 und 63/20 folgt bis zum
  Ende des nächsten Corp-Zugs weder eine Wertung noch ein Diebstahl.
- In 38/121 vermeidet H das offene Ziel. Die sofortige Installation
  führt zu einer ICE-Zahlung von zwei Credits und einer früheren Wertung.
  H wertet dieselbe Agenda einen Corp-Zug später. Die Vorsicht lohnt
  sich im Risikomaß, beide gewinnen.

**Gemeinsame Berechnungen.** [A6 und A7](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts)
liefern die Risikorechnung aus der neu gebildeten Corp-Sicht. Die
[Geldfunktionen](../../../packages/ai/src/plans/corp-credit-obligation.ts)
trennen Guthaben und Pflichtzahlung. In den 20 Fällen war keine
Pflichtzahlung am Zugende fällig. [A9](../../../scripts/lib/corp-decision-control.mts)
verknüpft Wahl und Ausführung mit dem Zahlungsjournal. Die Handgröße,
spätere Karten und tatsächliche Wertungen dienen der Kontrolle.
Vorhandene Funktionen beantworten die Fragen. Eine zusätzliche
Kartenrolle aus First Blood oder eine eigene Risikoformel im Planmodul
wäre hier doppelte Arbeit. Der Versuch ändert weder Ausführung noch
Deckwissen.

Die unabhängige Prüfung fand zwei Mängel im ersten Auswerteskript.
Installationen sind jetzt von Aktivierungen getrennt. Auch gleich große
Hände und gleiche Befehlsnummern wie in 38/121 reichen allein für die
Zuordnung nicht aus. Guthaben, Zustandsversion und vorangegangener
Befehl werden geprüft. Bei allen neun Paaren mit unterschiedlichem
Guthaben erkannte die Gegenprobe vertauschte Messungen in beiden
Richtungen. Die tatsächlichen Einzelverläufe blieben unverändert.

## 3. Eine abschaltbare Änderung

Geprüft wurde genau eine Hypothese. Bei zwei geplanten Nachzügen
könnte die Bewertung eines reinen Geldrests den späteren HQ-Vorteil
überschätzen. [Die Variante](../../../packages/ai/src/simulation/corp-planned-hq-draw.ts)
lässt bei diesem Widerspruch unter den
[festen Voraussetzungen](../../../scripts/meister-c3/README.md#3-ein-einzelner-versuch-in-maestro-h)
die Vorauswahl stehen. Sie erhält dieselben bewerteten Zugenden
und kennzeichnet den Verzicht auf den Wechsel mit
`unconfirmed_hq_cover`. Die Ziehkarte bleibt unbekannt. Die
Neuplanung kann nach jedem freien Klick anders fortsetzen.

Der Schalter `plannedHqDraw` ist nur in einem ausdrücklich
konfigurierten Simulatorversuch mit den Einstellungen von H zulässig.
[Maestros Standardkonfiguration](../../../packages/ai/src/runtime/maestro.ts)
und Oldboys Entscheidungslogik sind unverändert. Die Entscheidung
verwendet schon vorhandene Angaben zu Geld, Auftrag, Plan und
Zugende. Der Eingriff liegt nach der Bewertung. Er erweitert weder
die Vorschau noch die zulässigen Aktionen, berührt keine Markerbank
und verwendet keine zusätzliche Karteneigenschaft. Der
[Vapor-Ops-Befund](projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau)
bleibt offen.

Die unabhängige Prüfung zu `867d97408b` verlangte die Aufnahme der
[Gegenproben](../../../packages/ai/src/simulation/corp-planned-hq-draw.native.test.ts)
in den regulären KI-Paketpfad. Die vier Fälle prüfen den tatsächlichen
Wechsel, geänderte Bindung und Obergrenze, fehlenden Nachzug, letzten
Klick, Einbau und unvollständige H-Konfiguration. Alle vier sowie
zwölf bestehende Prüfungen der Entscheidungsberichte bestanden.

## 4. Reichweite und Urteil

**Die Variante bleibt aus.** Ein geplanter Nachzug sagt zu wenig über
die tatsächliche Hand beim ersten Runner-Zug aus. Die Serienergebnisse
rechtfertigen weder eine neue Gewichtung noch eine große Bestätigungsserie.

Bis zum ersten Eingriff muss die Variante wie H handeln. Daher wurden
alle tatsächlichen Wechsel von H geprüft. Nur bei 18/4 und 79/4 waren
die notwendigen Voraussetzungen gegeben. Auch im Start am Aktionslimit
fand sich keine solche Gelegenheit. Die beiden vollständigen
Variantenläufe griffen jeweils genau einmal ein. Alle davor ausgeführten
Befehle und gebundenen Pläne, der Entscheidungseingang und die
Bewertungen beider Angebote stimmten mit H überein. Bis zum Endhash
stimmte der gesamte weitere Befehlsverlauf mit der jeweiligen
Einzelprobe überein. Damit gelten die Messungen aus Schritt 2 auch
für die eingeschaltete Variante.

| Kennung | Punkte je HQ-Zugriff | Punkte je F&E-Zugriff | Exposition insgesamt | Sieger        |
| ------- | -------------------: | --------------------: | -------------------: | ------------- |
| 18/4    |        0,400 / 0,400 |         0,462 / 0,474 |        1,846 / 1,895 | Runner / Corp |
| 79/4    |        0,400 / 0,500 |         0,462 / 0,462 |        1,846 / 2,000 | Corp / Runner |

Werte jeweils für H und Variante. Die Gesamtgröße berücksichtigt
wiederholte Zugriffe. In 18/4 glich die Operation mit Nachzug die
Handgröße aus. In 79/4 folgte auf die Operation ein Basiscredit.
Die geänderte Wahl verschlechterte den tatsächlich erreichten Schutz
und der Sieger wechselte zuungunsten der Corp.

In den 79 vollständigen Entwicklungsstarts war von den zwei betroffenen
Partien nur eine Niederlage von H. Selbst deren Umkehr ohne weitere
Verluste hätte in dieser Stichprobe höchstens 1,27 Prozentpunkte mehr
Corp-Siege ergeben. Beobachtet wurden ein Sieg mehr und einer weniger.
Das entspricht unverändert 27 Siegen. Die Reichweite ist auf diesen
Versuch bezogen. Sie begrenzt keine künftige Grundgesamtheit.

Die drei neuen Gegenfälle sind funktionale Entsprechungen. Bei 15/5
(letzter Geldklick), 22/4 (Einbau in der bewerteten Fortsetzung) und
38/121 (Agendaeinbau) blieb jeweils die gesamte Partie einschließlich
der Eingaben und Planbindungen unverändert. Aus diesen Fällen lässt
sich keine Aussage über den exakten Verlauf der früheren B2-Starts
59 und 66 ableiten.

**Weitere Listen.** Die acht zusätzlichen Paare mit zwei bisher im
Geldversuch ungenutzten Listen je Seite endeten regulär. Die Variante
griff kein einziges Mal ein. In beiden Fassungen gab es fünf Corp-Siege
und drei Runner-Siege bei identischen Verläufen mit jeweils 2.133
Befehlen. In Zusatzstart 6 erfüllten drei Wechsel das allgemeine
Geldkriterium. Bei keinem sahen beide Pläne einen Nachzug vor.
Diese kleine Gegenprobe liefert keinen Beleg für einen übertragbaren
Vorteil. Sie schließt seltene Gelegenheiten auf anderen Listen nicht aus.

**Nachweis.** Die fünf Variantenläufe mit vorhandener Referenz und die
16 neuen Läufe bestätigten alle 21 Replays mit 5.253 Befehlen. Der
[Abgleich](../../../scripts/meister-c3/reach.mts) zählt nur vollständige
Starts für die Häufigkeit und weist Start 37 separat aus. Er prüft auch
die Gleichheit von Planfenstern und Zahlungsbelegen mit den Einzelproben.
Die privaten Belege liegen unter `docs/Berichte/Projekt-Meister/C3/reach/`.
Die Prüfsumme von `reach.mts report` lautet
`6331e23bc79cf74d837b9315ed5353f3f4b28cf447409ca817d523253ea7df02`.
