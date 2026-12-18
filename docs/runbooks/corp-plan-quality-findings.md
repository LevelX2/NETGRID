# NETGRID: Corp-Planqualität

**Abschlussbericht.** Breitenbeobachtung, native Tiefenserie, gebundene
Gegenproben und ergänzende Deckabdeckung sind getrennt abgeschlossen. Kein Modell trainiert, keine produktive Policy oder
Engine geändert. Grundlage für sämtliche Spielbelege:
`5ef49173bd4cbbbfe69d236dffa0b014e066dfbb`.

[Ausführung und Fortsetzung](corp-plan-quality-study.md) ·
[Öffentliches Manifest](corp-plan-quality-manifest.json) ·
[Pilot](corp-plan-quality-pilot-aggregate.json) ·
[Breite Rohdaten-freie Aggregate](corp-plan-quality-broad-aggregate.json) ·
[Auswahltrichter](corp-plan-quality-eligibility-aggregate.json) ·
[Finale unabhängige Suche, Gegenproben und Ressourcen](corp-plan-quality-evidence-checkpoint.json)

## Was der Audit bereits sicher zeigt

- **Pilot:** 24 beobachtete Partien auf 12 A/B-Ursprüngen, plus acht
  Kontrollen. Alle regulär und Replay-geprüft; jede der vier Kontrollen
  je Pfad reproduzierte Befehle, sichtbare Eingaben, Planbelege, Zufall,
  Zustandskette und Ergebnis. Der spätere Zwei-Worker-Benchmark reproduzierte
  beide Verläufe eines Ursprungs zusätzlich exakt. Eine unabhängige
  native Suchprobe veränderte dort den tatsächlichen Verlauf nicht.
- **Breite:** 480 Versuche über zwölf unterschiedliche Corp- und zehn
  Runner-Listen, 120 Paarungen, je zwei eingefrorene Ursprünge.
  475 reguläre Replay-Partien; A 238 und B 237. 236 gemeinsame gültige
  A/B-Ursprünge. Zwei Aktionslimits und drei Runner-Coverage-Abbrüche
  bei `run.encounter_ice`; keine Ersatzspiele, keine Sieger für Abbrüche.
- **Spielstärke A/B:** auf den 236 gemeinsamen Ursprüngen A 88, B 87
  Corp-Siege. Änderungen B zu A: 12 gewonnen, 13 verloren,
  211 unverändert. Deskriptives 95%-Start-Bootstrapintervall
  −4,66 bis +3,81 Prozentpunkte; Deckgruppen −4,71 bis +3,79.
  Nicht als Stärkevorteil belastbar; 157 Paare divergierten in den
  nativen Befehlen (Median des ersten Index 59, nullbasiert).
- **Angebote:** A ist die reguläre Corp und erzeugt hier keine mit B
  vergleichbare letzte Portfolioquittung. Das ist **unbeobachtet**, nicht
  null. Die früheren nativen Belege sind vergleichbar: vor bzw. an der
  ersten Befehlsabweichung waren 7.957 gemeinsame Fenster mit beiden
  nativen Stufenbelegen vorhanden. Auf diesen Fenstern wurde kein
  Unterschied bei der Menge der Modulrollen der erfassten
  Planangebote gefunden. Das belegt weder identische Einzelangebote
  noch Vergleichbarkeit nach der Verzweigung.

## Angebotstiefe und Konkurrenz

B: 16.373 erfasste Corp-Fenster, 3.228 mit freier gemeinsamer Wahl;
1.329 hatten mindestens drei und 552 mindestens vier Angebote.
In diesen freien Fenstern unterschied sich die gezählte Zahl konkreter
erster Befehle nicht von der Zahl sichtbarer Schlussangebote. Das
schließt eine frühere Zusammenführung verschiedener Planabsichten nicht
aus. Belegte gemeinsame Rollen u. a. Wirtschaft/Wertung 1.104,
Wirtschaft/Verteidigung 616, Wertung/Verteidigung 121,
Fort/Wertung 18, Bestrafung/Wertung 22, Virus/Wertung 8 und Falle/Wertung
37. Das sind Fenster, keine unabhängigen Spiele oder gegenseitig
exklusiven Alternativen.

| Planmodul | Executor-Zuordnungen A / B | Gesicherter Lückenbefund |
| --- | ---: | --- |
| Wertung | 3.324 / 3.511 | Im begrenzten Suchpanel keine zusätzliche native Wertungsfolge belegt; kein Vollständigkeitsnachweis. |
| Wertungsfort | delegierte Root-Rolle (184 / 337) | Kein eigener Executor-Kopf ist bei delegiertem Bau kein Defizitnachweis. |
| Verteidigung | 4.786 / 5.033 | Eine belegte Klasse fehlender legaler ICE-Einstiege; strategische Wirkung offen. |
| Wirtschaft | 17.573 / 17.134 | Vergleichsfenster zahlreich; keine eigenständige Lücke daraus ableitbar. |
| Virusbekämpfung | 116 / 120 | Seltene, aber beobachtbare Suchköpfe; keine Lücke nachgewiesen. |
| Bestrafung planen | 250 / 271 | Suchköpfe allein belegen keine ausgewählte Kampagne. |
| Bestrafung ausführen | 69 / 73 | Gebundene Ausführung ist nicht dasselbe wie freie Wahl; keine Lücke nachgewiesen. |
| Fallen und Bluff | 622 / 587 | Keine bestätigte isolierte Lücke. |
| Handmanagement | 1.434 / 1.783 | Keine bestätigte isolierte Lücke; unbekannte Ziehergebnisse nicht vorwegnehmen. |
| Zugabschluss | 4.056 / 3.884 | Keine künstliche Wahl gefordert; Kopfzahlen belegen weder verfrühten Abschluss noch dessen Abwesenheit. |

### Verantwortliche Implementierung im eingefrorenen Quellstand

Die Registry in `packages/ai/src/plans/corp-turn-planning-coverage.ts`
überdeckt Timing und Aktionsfamilien. Ein Eintrag erlaubt eine fachliche
Owner-Zuordnung, beweist aber nicht, dass jeder kompatible Befehl immer als
zulässiges Portfolioangebot erscheint. Der Kern in
`plans/corp-core-plan-modules.ts` ordnet insbesondere Agenda-Installation,
Vorrücken und Werten zur Wertung, ICE-Installation zur Verteidigung und
den Credit-Klick zur Wirtschaft. Danach können andere Pläne dieselbe
Ressource oder einen regelgebundenen Folgeschritt anfragen.

| Modul | Implementierung unter `packages/ai/src/` | Worauf der Auditor achtet |
| --- | --- | --- |
| Wertung | `corp/score/score-plan-module.ts` | Agenda und Zeit bis tatsächlicher Wertung; Schritte und Supportkosten nicht mit bereits erzielten Punkten gleichsetzen. |
| Wertungsfort | `corp/scoring-remote/scoring-remote-plan-module.ts` | Fort- und Zielortwahl; Rolle in gemeinsamem Aufbau delegiert, nicht als fehlender Suchkopf auslegen. |
| Verteidigung | `corp/defense/defense-plan-module.ts` und `defense-discovery.ts` | Formale ICE-Legalität, Kostenreserve, vollständige Quote, Schutz und echte Runner-Folge getrennt. |
| Wirtschaft | `corp/economy/economy-plan-module.ts` | Verfügbarkeit eines Credits, Finanzierung der Anschlussaktion und Verzicht auf Zeit/Ressourcen für Wertung oder Schutz. |
| Virusbekämpfung | `corp/virus-pressure/virus-pressure-plan-module.ts` | Legaler Purge und tatsächlich sichtbarer Zustand; seltene freie Anwendung nicht aus Kopfhäufigkeiten extrapolieren. |
| Bestrafung planen | `corp/punish/punish-campaign-plan-module.ts` | Kampagnenabsicht und erreichbarer erster Schritt von bereits laufender Sequenz trennen. |
| Bestrafung ausführen | `corp/punish/punish-sequence-plan-module.ts` | Trace-, Tag-, Schadens- oder Ressourcenfolge samt bindender Quote; nicht als Zweitangebot eines freien Zugs zählen. |
| Fallen/Bluff | `corp/ambush/ambush-plan-module.ts` | Eigene sichtbare Installation, glaubwürdiger Ort und unbekannte Reaktion des Gegners; keine Vollwissensannahme. |
| Handverwaltung | `corp/hand-management/hand-management-plan-module.ts` | Ziehen, Ablage und Installation; neue Karteninformation darf keinen frühen Planbeweis vortäuschen. |
| Zugabschluss | `plans/turn-completion-plan-module.ts` | Legaler Abschluss ohne verbleibende produktive Chance; erzwungenes Timing von freiwilligem strategischem Angebot abgrenzen. |

## Erste native Tiefenserie

500 ergebnisunabhängig ausgewählte, deduplizierte Stellungen auf 217
Ursprung/Pfad-Kombinationen erfüllen alle acht Quoten. Zwei ausgewählte
Fenster sind replay-bestätigt, aber ohne regulären Spielausgang; sie
bleiben rein beobachtend und werden nicht als Siegerfälle gewertet. Die erste native Nachprüfung lief
auf 100 dieser Stellungen, 39 exakt replay-geprüfte B-Ursprünge und
1.250 native Prüfkanten. **Diese 100 stammen aus drei Corp-Deckgruppen,
nicht aus allen zwölf.** Die getrennte Ergänzung nach den Gegenproben folgte auf denselben unveränderten Quellstand.

In 41 der 100 Stellungen fand die unabhängige Suche insgesamt 204
verschiedene legale ICE-Installationsstarts, die in der jeweiligen
gemeinsamen Wahl fehlten. Das ist eine strukturelle Abdeckungsklasse,
keine Liste von 204 separaten KI-Fehlern. Die Probe belegt keine
rechtzeitige Rez-Bezahlbarkeit, Schutzwirkung oder höheren Ausgangsnutzen.
Keine zusätzliche native Wertungslinie wurde in der engen Suche belegt.
Sie stoppt unter anderem bei ungeklärten Choices, neuer Information,
Tiefe drei, Knotenbudget oder Wechsel der Engine-Timinggrenze. Das
umfasst Fälle möglicher sofortiger Spielenden; die Null widerlegt solche
Wege nicht.

**Beispiel B/002, Index 201:** Corp vier, Runner drei Agendapunkte,
ein Corp-Klick. Das gemeinsame Angebot enthielt nur zwei
Wirtschaftseinstiege; die Engine-Probe konnte fünf nicht angebotene
ICE-Installationsstarts legal anwenden. Gleichzeitig protokollierte
die Vorstufe fünf Ausschlüsse `no_install_projection`; die numerische
Koinzidenz allein bindet nicht jeden Kandidaten an genau seinen Ausschluss.
Tatsächlich spielte die Corp eine Operation, verbrauchte ihren letzten
Klick und stieg von neun auf elf Credits. Daraus folgt weder, dass
ein ICE später rezzbar oder besser gewesen wäre, noch dass die
gewählte Wirtschaftsaktion fehlerhaft war.

### Ergänzung der neun weiteren Corp-Deckgruppen

72 vorab ausgewählte Stellungen, je acht pro Gruppe. **70**
Stellungen aus **61** regulär replay-bestätigten Ursprüngen wurden
nativ untersucht (1.098 Prüfkanten). Zwei Stellungen von B/152
(Indizes 19 und 99, Proteus Hidden Node Control) blieben vor dem Worker
gesperrt: Der breite Referenzlauf war replay-valid, erreichte aber
600 Aktionen ohne Ergebnis. Sie wurden nicht ersetzt und sind keine
zusätzlichen Timeouts. Alle übrigen vorgesehenen Stellungen wurden
nativ geprüft. In 32 der 70 Fenster fehlten 133 unterschiedliche
legale ICE-Einstiege, mit mindestens einem legalen nicht angebotenen
Einstieg in **allen neun** neuen Gruppen. Keine zusätzliche native
Wertungslinie in diesem engen Panel. Zusammen, ohne Verwischen
der zwei getrennten Nenner: 170 nativ geprüfte Stellungen, 2.348
Kanten, 73 betroffene Fenster, 337 legale nicht angebotene
ICE-Einstiege, ein Typ struktureller Lücke und **keine** isolierte
Aussage über deren realen Schutznutzen.

Die native Prüftiefe endet spätestens nach drei legalen Schritten.
Die 205 vollständigen Gegenproben untersuchen bereits angebotene
Alternativen. Es gibt **keinen** vollständigen gebundenen alternativen
Spielverlauf einer zuvor fehlenden ICE-Installation: dem betrachteten
Pfad fehlen die ursprüngliche Angebot-/Owner-Bindung und ein durch
die Rez-/Runner-Folge belegter Schutzwert. Das ist der wichtigste
offene Untersuchungspunkt, nicht eine verdeckte Nullwirkung.

## Gebundene Gegenpartien

209 B-Ursprünge wurden nach dem festgelegten Vorfilter bearbeitet.
205 ergaben reguläre Referenz-/Alternativpaare samt Replay- und
Entscheidungsbindung. Zwei liefen in die externe Worker-Zeitgrenze
(kein Teilergebnis aus unversiegeltem Zustand); eine Alternative
erreichte 600 Aktionen ohne regulären Sieger und in einem weiteren
regulären Referenzlauf blieb kein bindbarer Alternativweg übrig.
Damit sind **412 regulär beendete Spiele** in dieser Phase belegt:
410 in gültigen Paaren und zwei einzeln beendete Referenzspiele.

Die Alternative gewann für die Corp in 13 Fällen und verlor in 14;
178 Sieger blieben unverändert. In 56 Paaren änderten sich die
terminalen Corp-Agendapunkte. Die Bilanz vergleicht eine gezielt
ausgewählte, bereits angebotene Aktion mit ihrem tatsächlichen
B-Verlauf, nicht zufällig gezogene Strategien. Sie belegt keinen
pauschalen Spielstärkevorteil und entscheidet nicht, ob die separat
gefundenen fehlenden ICE-Einstiege besser gewesen wären.

- **B/008, Index 87:** HQ-Verteidigung durch Installation statt
  Credit bei Corp 0 : Runner 3. Referenz endet mit Corp-Sieg 8:3
  nach 366 Aktionen; der alternative Credit-Weg endet 0:7 nach 310
  Aktionen. Beide Wege schließen mit demselben gebundenen Präfix an,
  ab der Wahl dürfen die Folgeverläufe auseinandergehen.
- **B/032, Index 17:** Umgekehrte Referenzwahl: zuerst Credit bei
  0:0, danach regulär verloren 6:7 nach 135 Aktionen. Die an derselben
  Stelle verfügbare HQ-Installation gewinnt 8:4 nach 163 Aktionen.
  Das illustriert den Nutzen fallbezogener Alternativen und ist kein
  allgemeines Gesetz für HQ-ICE.
- **B/027, Index 74:** Bei Corp 2 : Runner 5 steht ein neues Fort
  gegen Credit. Die Fort-Referenz gewinnt 8:5 (211 Aktionen), der
  alternative Credit-Weg verliert 3:7 (153 Aktionen). Hoher
  Runner-Punktestand ist dabei Kontext, kein isolierter Kausalfaktor.

Die separate Seltenheitsserie löste nicht aus: Suchköpfe traten auf
20 (Virus), 75 (Bestrafung planen), 21 (ausführen) und 58
(Bluff/Fallen) unabhängigen B-Ursprüngen auf, jeweils oberhalb der
Schwelle zehn. Diese Vorprüfung misst beobachtete Suche, nicht
native Anwendbarkeit oder strategischen Nutzen.

## Historische Filter und Trainingsbereitschaft

Die beobachtende Rekonstruktion findet auf 208/240 B-Ursprüngen
mindestens eine geeignete Quittung; 1.422 Fenster mit zusammen
2.367 Alternativen. Darunter 191 Alternativen bei Runner=5 und 164
bei Runner=6. Der eng gemessene Vorher/Nachher-Punkteproxy und die
nachweisbare Reduktion des maximalen Angriffs bei Runner=6 bleiben
null. Die Schutzmetrik erfasst in dieser Auswertung nicht das
bloße Kippen einer Terminalitätsmarke. Die Nullen belegen weder,
dass die Situationen fehlen, noch, dass mehr Training die fehlende
Angebotsbreite behebt.

Bei identischem Deckmix ergäben sich nach Beobachtungsfilter pro
1.000 / 2.500 / 5.000 Ursprüngen grob 867 / 2.167 / 4.333 Ursprungssiegel
mit mindestens einer geeigneten Quittung. Das sind Schätzungen
inklusive tatsächlich ausgeschlossener B-Läufe, keine Zahl erfolgreich
fortgespielter Gegenproben. Das JSON enthält Intervalle nach Start
und Corp-Deck.

**Fachliche Empfehlung:** Die Module sind eine tragfähige Basis für
einen gezielten Diagnose-/Entwicklungszyklus, aber dieser Befund gibt
keinen großen Trainingslauf frei. Zuerst legale ICE-Einstiege bis zum
frühesten **gebundenen** Verlustpunkt nachvollziehen. Schutzwirkung und
Ressourcenkosten mit unabhängigen Folgen überprüfen; fehlende
Projektionen gezielt beheben und nicht einfach sämtliche legalen
Operationen in die Metaebene aufnehmen. Die Runner-Laufzeitfehler
bleiben separate Tickets. Die abgeschlossenen Gegenproben testen bereits angebotene Wege, nicht die
hier fehlenden ICE-Installationen. Sie sind keine Freigabe zum Training.

### Früheste nachweisbare Verlustgrenze und nächste Repro-Vertiefung

`packages/ai/src/plans/corp-strategy-choice.ts` fasst im Portfolio
Angebote ausdrücklich per `item.binding.action` zusammen; spätere
Kandidaten desselben Befehls werden als `same_command` ausgesondert.
Gleich viele sichtbare Angebote wie unterschiedliche erste Befehle
sind damit zunächst eine Eigenschaft der Schnittstelle. Die
Trainingsauswahl kann die vorher zusammengefassten Planabsichten nicht
aus der Schlussquittung rekonstruieren. Ein geeigneter nächster
Befundtest bindet Route und Absicht bereits früh und prüft eine spätere
Befehlsverzweigung; er lockert nicht den aktuellen Spielbeleg.

`packages/ai/src/corp/defense/defense-discovery.ts` kann
`no_install_projection` protokollieren und danach dennoch eine
qualitative ICE-Staging-Variante prüfen. Der Log-Grund ist daher nicht
automatisch der Punkt des endgültigen Verlusts. Für einen
reproduzierbaren Fix-Kandidaten müssen pro legalem ICE-Einstieg
dieselbe konkrete Karte und Zielposition über Kostenquote, qualitatives
Staging, Suchkopf, erhaltene Reserven und Schlussangebot gebunden
werden. Erst danach kann eine schädliche Auslassung von einem
beabsichtigten, korrekt geschützten Planvertrag getrennt werden.

## Priorisierte Befunde und Verantwortlichkeit

| Kennung | Grad/Priorität | Owner und früheste belegte Grenze | Korrektur, Regression, Aufwand |
| --- | --- | --- | --- |
| CPQ-01 | Native Legalität und Fehlen bestätigt; **P2**, strategische P1-Wirkung offen | Verteidigung ↔ Wirtschaft / gemeinsames Portfolio. In B/002, Index 201, fünf legale ICE-Einstiege nicht im Schlussangebot; Ursache davor nicht gebunden. Code: `corp/defense/defense-discovery.ts`, Schutzclaims und `corp-strategy-choice.ts`. | Gleiche konkrete Karte, Server und Position von Kostenquote bis Angebot binden. Native Fixture für finanzierbare, nicht finanzierbare und später rezzbare Variante; isolierte tatsächliche Runner-Reaktion gegen dieselbe Ausgangslage. Erst danach gegebenenfalls P1 und minimaler Owner-Fix. Mittlerer Aufwand; Kosten- und Timingbindung als Voraussetzung. Die klassische Corp-Wirkung ist im gleichen Zustand nicht separat nachgewiesen, die spätere Bewertung kann fehlende Angebote prinzipiell nicht nachträglich lernen. |
| CPQ-02 | Codegrenze bestätigt; konkrete schädliche Folge offen, **P3** | Gemeinsame Wahl; `corp-strategy-choice.ts` fasst `item.binding.action` zusammen. Bei gleichem ersten legalen Befehl ist spätere Planabsicht in der Schlussquittung nicht mehr unterscheidbar. | Zwei vor der Wahl fachlich unterschiedliche intents erfassen, dieselben sichtbaren Inputs und denselben Erstbefehl binden, danach echte native Verzweigung zeigen. Keine Doppelgewichtung bei gleicher Fortsetzung. Mittlerer Aufwand, abhängig von datensparsamer Claim- und Routenbindung. Derzeit keine Regression an der produktiven KI belegt. |
| CPQ-03 | Messgrenze bestätigt, **P3** | Projektions-/Auswahlbelege; die gemessenen Nullzähler repräsentieren nur den engen Punkte- und Maximalangriffsproxy. | Getrennte, präfixgebundene aussagekräftige Messungen für terminale Spiele und Schutzwirkung. Test: Wertungsgewinn ohne Turn-End-Projektion und Terminalitätskipp bei unverändertem nominalem Angriff. Kleiner bis mittlerer Diagnoseaufwand; keine automatische Bewertungskorrektur. |

Keine Corp-P0-Korrektheitsverletzung in den belegten Spielen festgestellt;
das ist kein Beweis, dass keine existiert. Die drei verifizierten
Runner-Owner-Abbrüche sind separate Runtime-Befunde und bleiben außerhalb
dieses Corp-Korrekturplans.

## Entscheidung vor einer nächsten Trainingsgeneration

1. **Nicht blind vergrößern.** Die ältere Serie lieferte 172 gültige
   Paare, davon 23 mit Siegerwechsel. Mehr Partien desselben Mixes
   liefern voraussichtlich vor allem mehr gleichgerichtete Beispiele.
   Die 500 beobachteten Auditpositionen und die aktuell als geeignet
   rekonstruierten Ursprünge sind noch keine Trainingsbeispiele.
2. **Angebote zuerst reparierbar machen.** Die nachgewiesene
   ICE-Abdeckungslücke bekommt einen eigenen reproduzierbaren Fall
   mit Legalitäts-, Kosten- und Rez-Prüfung sowie Runner-Gegenpfad.
   Für alle anderen Modulrollen zunächst Sichtbarkeit und Abdeckung
   messen, keinen pauschalen Fix aus niedrigen Häufigkeiten ableiten.
3. **Beispiele breiter beschaffen.** Separat vorab festgeschriebene
   Deckfamilien für Training und Prüfung. In beiden Corp- und
   Runner-Archetypen echte neue Familien vorsehen; nicht bloß weitere
   Seeds der gleichen Listen. Hohe Runner-Punktstände, knappe Credits,
   Verteidigung versus Wirtschaft sowie unmittelbare Wertung gezielt
   stratifizieren. Pro Ursprung mehrere strategisch verschiedene,
   tatsächlich ausführbare Wege prüfen, nicht mehrere kosmetisch
   verschiedene erste Befehle als unabhängige Daten zählen.
4. **Zielgrößen getrennt analysieren.** Primär regulärer
   Siegerwechsel in denselben gepaarten Ursprüngen; separat Agenda-
   Differenz, belegte Zeit bis Wertung, erfolgreiches Sichern und
   Ressourcenbindung. Keine Doppelzählung eines Signals in Ziel und
   Bewertung, keine verborgenen Kartenmerkmale und keine Ersatzlabels
   für Timeout, Limit oder Replay-Ausschluss.
5. **Kleine Lernarchitektur zuerst.** Deterministische Referenz
   beibehalten, linearen Nachfolger und allenfalls einen kleinen
   nichtlinearen Kandidaten erst nach gesichertem Datensatz prüfen.
   Fortschritt nach Cluster der Starts und Deckfamilien ausweisen.
   Sicherheitskriterien vorab: lückenlose Eingabe-/Replay-Bindung,
   keine neuen Laufzeitfehler, kein defensiver Rückschritt in
   kritischen Schichten und reproduzierbarer Vorteil gegenüber
   Referenz auf separaten, bisher ungesehenen Deckfamilien. Budget aus
   gemessenem Worker-Pilot veranschlagen; hier wird nichts trainiert
   oder aktiviert.

## Entscheidungsvorlage A–L

| Frage | Entscheidung |
| --- | --- |
| **A · Trägt die heutige Basis?** | Ja für gezielte Experimente: Sie liefert tatsächlich spielbare und strategisch unterschiedliche Fortsetzungen. Nein für pauschale Freigabe eines großen Trainingslaufs. |
| **B · Wo sind Angebote besonders vielfältig?** | Wirtschaft, Wertung und Verteidigung haben den stärksten empirischen Mischbeleg in der gemeinsamen Wahl. Wertungsfort, Bestrafung, Virus und Bluff sind sichtbar, die belastbare Zahl nativer Alternativen dort ist kleiner. Keine allgemeine Erfüllungsquote pro Modul behauptet. |
| **C · Wer entscheidet zu früh?** | Die Verteidigungskette ist der belegte Kandidat für Einzelprüfung. Vorläufige Ausschlussgründe reichen nicht zur Schuldzuweisung. Modulübergreifend ist das Zusammenfassen gleicher Erstbefehle technisch belegt; ob es in konkreten Partien wichtige später divergierende Pläne entfernt, bleibt offen. |
| **D · Was fehlt der Metaebene?** | Reproduzierbar fehlen ihr legale ICE-Installationsanfänge in einem Teil der freien Fenster. Ob diese finanziert, rezzbar und wirksam wären, ist noch nachzuweisen. Keine zusätzliche Wertungsfolge innerhalb des begrenzten Panels belegt. |
| **E · Was ist Zusammenarbeit?** | Wirtschaft, Wertung und Verteidigung stehen tatsächlich häufig gegeneinander. Derselbe Erstbefehl vereinheitlicht Absichten zu früh für deren Beobachtung; die Qualität von Fortbau, Ansparen und Fortsetzung muss anhand erhaltener Alternativen verglichen werden, nicht anhand von Modulzählern. |
| **F · Was ist Suche, Projektion, Auswahl?** | Ein fehlendes Installationsprojekt kann noch über qualitatives Staging geprüft werden. Die unabhängige Suche hat explizite Tiefen-, Timing- und Informationsgrenzen. Die historische statische Eignung und die native Paarbindung liefern unterschiedliche Nenner (208 und 205), keinen identischen Erfolgsbegriff. |
| **G · Was hilft mehr Daten nicht?** | Strukturell verlorene Angebote, nicht repräsentierte Folgeabsichten und fehlende Deckfamilien werden durch mehr Seeds desselben Mixes nicht repariert. Die beiden lesenden Pfade dürfen für fehlende Schlussquittungen nicht künstlich gleichgesetzt werden. |
| **H · Vor neuem Training** | Fehlende ICE-Einstiege mit gebundenem Kandidaten sowie Kosten/Rez und Schutz gegen reale Runner-Folge nachprüfen; wirksame falsche Ausschlüsse korrigieren. Abbrüche, Quittungsbindung, Deck-Holdout und ausreichende Zahl tatsächlich spielbarer Alternativen als harte Startkriterien festschreiben. |
| **I · Danach** | Weiterer Feinvergleich seltener Rollen, weiter verzweigte Planung bei gleichem Erstbefehl und anspruchsvollere Modellklasse erst nach gesicherten Daten und belastbarer Referenz. Nicht anhand niedriger Suchkopfzahlen umschreiben. |
| **J · Zusätzliche Merkmale** | Bindbare Folgeschritte, offene Klicks, frei verfügbare Credits nach Reserve, Rez-Bezahlbarkeit, belastbare Angriffs-/Terminalitätsänderung am nächsten Runner-Zug und Zeit bis erreichbarer Wertung; nur aus legal sichtbarer Information, ohne Ergebnisleck. |
| **K · Erwartete geeignete Entscheidungen** | Bei gleichem Mix etwa 5.925 / 14.813 / 29.625 geeignete Quittungsfenster bei 1.000 / 2.500 / 5.000 Ursprüngen, verteilt auf etwa 867 / 2.167 / 4.333 Ursprünge mit mindestens einem Fenster. Mehrere Fenster eines Ursprungs sind nicht unabhängig und nicht automatisch ausführbare Paare. |
| **L · Cloud-Rechenzeit** | A/B-Beobachtung: 34.318 s für 240 Ursprünge; gebundene Gegenproben: 43.002 s für 209 Kandidaten daraus. Bei unverändertem Mix und Verfahren grob 90 / 224 / 447 kumulierte Worker-Stunden für 1.000 / 2.500 / 5.000 Ursprünge, ohne zusätzliche Suchpanels, Training und Auswertung. Ideale Zweierwallzeit circa 45 / 112 / 224 h; Auslastung, VM-Verfügbarkeit, neue Decks und Replays machen dies zur Untergrenze, nicht zum Terminversprechen. |

**Empfehlung 3: Zunächst gezielte Korrekturen einzelner Planmodule.**
Priorität 1 ist die ICE-Angebotskette in der Verteidigung: zuerst
konkrete Freigabegründe sowie Finanzierbarkeit und Folgewirkung
binden. Priorität 2 ist eine Diagnoseschicht für verschiedene
Planabsichten hinter demselben Erstbefehl in der gemeinsamen Planung.
Eine tatsächlich schädliche Auslassung dort wäre separat zu korrigieren;
das aktuelle Ergebnis rechtfertigt noch keinen pauschalen Umbau.
Priorität 3 ist unabhängige Modul- und Deckabdeckung vor einem
begrenzten, neu genehmigten Lernpilot. Die drei Runner-Abbrüche
gehören nicht zur Corp-Lückenstatistik und bleiben separat.

**Zentrale Antwort:** Die gemeinsame Metaebene hat bereits eine
brauchbare Grundlage und mehrere real wirksame Alternativen, aber kein
hinreichend nachgewiesen vollständiges, finanzierbares Angebot in
kritischen Zuständen für unbeschränktes Skalieren des Lernens.

## Technik, Laufzeit und Auslieferung

25,02 kumulierte Worker-Stunden gemessen, zusätzlich 1,05 Stunden
konservativ für verlorene bzw. nicht exakt messbare Versuche. Damit
unter 40 Stunden, ohne zusätzliche Ressourcen. Die Zweierprobe brauchte
165 Sekunden reale Zeit und summierte 897.776 KiB Lane-Spitzen;
größte gemessene einzelne Gegenprobe 741.928 KiB. Kein Abbruch der
zusätzlichen 70 nativen Prüfungen. Abbruch-, Budget- und Einschlussgrenzen
blieben bestehen.

Prüfungen: sechs fokussierte Python-Regressionen, zwei Frozen-Patch-
Anwendbarkeitsprüfungen, Bash-Syntaxprüfung, native Pilotkontrollen,
gebundener Zweierbenchmark, atomare private Sicherung und Rückprüfung.
Enge TypeScript-Prüfung: keine Meldung in hinzugefügten Diagnosedateien,
23 Diagnosen in unveränderten transitiven Projektdateien am eingefrorenen
Stand; kein grüner globaler Typecheck behauptet. Artefakte: öffentlicher
Versuchsplan, A/B-, Pilot-, Filter- und Abschlussaggregate, offline
reproduzierbare Tools, Ausführungsanleitung und Anhanggenerator.
