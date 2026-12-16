# Chrysalid Matrix · Paket 1

Basis: veröffentlichtes `main` bei `b541ebabf5140e60f848bb38bd730a25c53c104d`.
Kanonische Druckquellen: [kuratiertes Repository-Spoiler](../../../spoiler/chrysalid-matrix.md).
Die privaten Original-PDFs wurden hier nicht eingesehen. Die Ausgabe der
Vollkarten einschließlich Impact sowie deren Aktivierung bleibt lokales
Codex-Arbeitspaket. Alle vorhandenen Vollkarten bleiben unverändert.

## Gruppe 1 · Zugriff, Marker und Schutz

| Quellkennung | App-ID | Printing-ID                | Titel                                        | Illustrationsquelle                                                                                |
| ------------ | -----: | -------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| CM-C004      |   1004 | `chrysalid_matrix_cm-c004` | Hirnriss / Lobe Yank                         | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c004.png) |
| CM-C005      |   1005 | `chrysalid_matrix_cm-c005` | Verstrickung / Tangled Web                   | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c005.png) |
| CM-C006      |   1006 | `chrysalid_matrix_cm-c006` | Gezielte Obsoleszenz / Targeted Obsolescence | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c006.png) |
| CM-R001      |   1038 | `chrysalid_matrix_cm-r001` | KI-Vorlage / AI Template                     | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r001.png) |
| CM-R010      |   1047 | `chrysalid_matrix_cm-r010` | Märtyrer / Martyr                            | [Natives Original](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r010.png) |

CM-C004 vergibt einen öffentlich zählbaren Hirnrissmarker auf der
Runner-Identität, auch bei ungerezzter Installation oder Zugriff aus HQ/F&E.
Ein Zugriff aus dem Archiv ist ausdrücklich ausgenommen; bei F&E wird nur
die betroffene Karte gezeigt. Der Marker erzeugt pro Runstart ein
eigenständiges verhinderbares Hirnschaden-Ereignis. Er wird dabei nicht
verbraucht und besitzt keinen erfundenen Preis zur vorzeitigen Entfernung.
Die vorhandene Schadensfortsetzung verarbeitet mehrere Marker; der
tatsächliche Zugabschluss entfernt die auslaufenden Marker über den
normalen Counter-Mutationspfad.

CM-C005 vergibt nach derselben Zonenregel einen anderen Marker. Je Marker
beginnt jeder Run mit einem eigenen Paket aus drei verhinderbaren
Netzwerkschäden. Das gemeinsame kontrollierte Testspiel hat den
Verstrickungsmarker tatsächlich erlangt, einen unabhängigen Hirnrissmarker
für die Teststellung gesetzt und beide Pakete über einen Run, Replay und
Zugverfall verfolgt (vier entfernte Handkarten, ein Punkt Kernschaden).

Die nativen KI-Fortsetzungsnachweise für beide Karten verwenden den ersten
bereits legalen F&E-Zugriff über `buildAiDecisionInput` und `chooseAiAction`,
wenden die Wahl an und prüfen das Resultat samt Replay. Sie belegen keine
freie Planwahl für einen noch nicht gestarteten Run.

CM-C006 verzweigt beim tatsächlichen Zugriff für zwei Credits oder ohne
Zahlung. Je zwei Marker reduzieren die effektive MU um eins. Der allgemeine
MU-Checkpoint öffnet bei Überhang die reguläre Programmauswahl. Ein
entfernter Marker kostet eine Runner-Aktion plus vier Credits; anders als
die beiden vorherigen Marker verfallen diese am Zugende nicht.

CM-R001 bindet während der echten Begegnung das aktuelle ICE und genau
eine gewählte installierte Runner-Ressource. Der allgemeine
Aktivierungspreis trasht die gebundene Ressource und entfernt die Quelle
aus dem Spiel. Die bestehende ICE-Passage ergibt keinen vollständigen
Bruch. Der native Run-Window-Owner prüft wirklich angebotene Kosten und
sichtbare Folgen, statt eine Aktion zu konstruieren. Dessen Wahl wurde
mit zwei legalen Ressourcen an einem gerezzten ICE ausgeführt; ein
fehlendes Opfer erzeugt kein Angebot.

CM-R010 ist ein Killer. Während des eigenen Runs kann er je Zahlung
einen Punkt Hirnschaden verhindern. Er bekommt nach tatsächlicher Nutzung
genau einen bleibenden −1-Stärkemarker pro betroffenem Run, nicht pro
Zahlung. In einer ICE-Begegnung kann er sich stattdessen für einen anderen
eigenen Icebreaker opfern. Die Gruppenprobe verhindert C004-Hirnschaden,
nicht C005-Netzwerkschaden; ein weiterer Test schützt den tatsächlich
vom ICE ausgewählten anderen Breaker. Die native KI hat die legale
Schadensverhinderung gewählt; die Pass-Alternative wurde vom selben
Zustand separat ausgeführt.

### Übergabe der Bildquellen

Die 20 PNG-Originale wurden vollständig dekodiert und gegen die SHA-256-
Werte im Motivmanifest geprüft. Alle 15 vorherigen Quellen und ihre
Manifesteinträge sind unverändert. Das weiterhin aktive Vollkartenmanifest
enthält ebenfalls unverändert nur die 15 bisherigen Printings. Die fünf
oben verzeichneten Druck-IDs benötigen jeweils erst noch das lokale DE-
und EN-Vollkartenrendering mit der berechtigten Impact-Installation und
die anschließend getrennte Aktivierung. Diese Schritte wurden hier weder
ausgeführt noch durch Platzhalter, Ersatzschrift oder Workflows ersetzt.

## Gruppe 2 · Trashkosten, Tags und Ressourcen

### CM-C009 · App 1009 · `chrysalid_matrix_cm-c009`

Verzahnte Datensicherung / Interleaved Data Integrity nutzt den gemeinsamen
Trashkosten-Quote und dieselbe Preisprüfung beim tatsächlichen Zugriff. Jede
gerezzte Kopie erhöht die Node-Kosten auch fortübergreifend um eins,
einschließlich der eigenen Node. Upgrades bleiben unberührt. Mother Hens
eigener lokaler Bonus kommt im passenden Fort getrennt hinzu. Verlässt C009
die Installation, hinterlässt sie keinen fortdauernden Zuschlag im Run.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c009.png).

### CM-C033 · App 1033 · `chrysalid_matrix_cm-c033`

Isolierte Partitionen / Isolated Partition Scheme bindet die gewählte
eigene gerezzte Node oder das Upgrade und ein bezahlbares X zwischen null
und zwei in einem echten Korp-Angebot. Der gedruckte Spielpreis zwei und
die zusätzlichen Credits für X bleiben getrennt. Mehrere Operationen
summieren die markergebundenen Zuschläge; C009 und Mother Hen werden von
denselben Preisregeln separat addiert. Das Ziel muss zum Bezahlen weiter
gerezzt sein; einmal gelegte Marker bleiben bis zum Verlassen der laufenden
Installation. Auseinandergehalten werden ein anderes Ziel, Nullmarker,
ein Credit zu wenig sowie die tatsächliche bezahlte Trashaktion.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c033.png).

### CM-C013 · App 1013 · `chrysalid_matrix_cm-c013`

Stadtgespräch / Word on the Street rechnet für tatsächliche
Ressourceninstallationen zwei zusätzliche Credits an, solange der Runner
getaggt ist und die Quelle aktiv gerezzt ist. Handinstallation,
servergebundene Ressourcen und Agendapunkt-Zusatzkosten verwenden
denselben Preis. Hardware und Programme bleiben unberührt. Wird der
letzte Tag entfernt, gilt der niedrigere Preis im neuen Angebot.
Die eingebaute Unique-Auswahl behandelt die beiden Korp-Kopien nach App-ID.
Die englische Namensgleichheit mit RIP-R036 (Word on the Street) ändert
weder deren Runner-Prep-Typ noch einen deutschen Titel.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c013.png).

### CM-R018 · App 1055 · `chrysalid_matrix_cm-r018`

Privater Algentank / Private Kelp Tank lädt am Runner-Zugbeginn
automatisch einen Credit auf, wenn er leer ist. War bereits ein Credit
vorhanden, zahlt er stattdessen einen aus. Kopien verwalten ihre Credits
unabhängig. Verlässt eine andere installierte Runner-Ressource das
Spiel, kommt die normale, verhinderbare Trash-Folge zum Zug. Dies gilt
auch beim Rücksprung auf die Hand statt beim Trash. Der Abgang eines
Tanks löst keine Selbstreaktion derselben Instanz aus. Bei einem
verdeckten Auslöser zeigt die Folgemeldung ausschließlich den Tank.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r018.png).

### CM-R023 · App 1060 · `chrysalid_matrix_cm-r023`

Pug Underwood, Mechaniker auf eigene Faust / Rogue Mechanic kauft für
einen Credit eine getrennte Zusatzaktion im Runner-Zug. Normale Aktionen
werden nicht erhöht. Nur ein gebundenes Hardware-Angebot kann den
Vorrat nutzen; die normalen Kredit- und Zusatzkosten bleiben bestehen.
Verbrauch und Ablaufen am Zugende sind getrennt. Auch ein Austausch einer
Unique-Kopie eröffnet keinen zweiten Kauf im selben Zug.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r023.png).

Die kombinierte Gruppenprobe setzt C013 bei Pugs Ressourceninstallation
mit und ohne Tag ein und installiert die Hardware danach zum normalen
Kreditpreis. Eine weitere Probe bezahlt R001 mit einer anderen Ressource
neben einem Algentank: Beide Ressourcen verlassen das Spiel aus
unterschiedlichen Gründen; das ICE wird passiert, aber nicht als vollständig
gebrochen gewertet.

## Gruppe 3 · Fortstärke und ICE-Schlüsselwörter

### CM-C001 · App 1001 · `chrysalid_matrix_cm-c001`

Projekt Metaframe / Project Metaframe bindet beim Werten ein vorhandenes
Fort. Das Werten allein gibt keine Stärke. Der optionale Korp-Zugabschluss
zählt die zu diesem Zeitpunkt am Fort installierten ICE, unabhängig vom
Rez-Zustand, und quotiert genau diese Creditkosten. Null ICE ist für null
Credits bezahlbar. Der bezahlte Bonus folgt der aktuellen Fortzuordnung
der ICE ausschließlich im nächsten Runnerzug. Ein Zugabschluss ohne
Bezahlung ändert weder Preise noch Stärke.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c001.png).

### CM-C020 · App 1020 · `chrysalid_matrix_cm-c020`

Hekate / Hecate erscheint als ICE – X / Random; vor dem ersten Wurf
gilt X als Code Gate. Nach dem Eintritt in jede Begegnung bestimmt
genau ein nachvollziehbarer W6-Wurf den gültigen Typ: 1/2 Sentry,
3/4 Wall, 5/6 Code Gate. Der Typ ist öffentlich, bleibt bis zum
nächsten Wurf bestehen und wird beim Verlassen der Installation
zurückgesetzt. Vor einem künftig möglichen Wurf behandelt die KI
die sichtbare Run-Quote als bedingt. Die normale Ende-des-Runs-
Subroutine bleibt vom Würfelergebnis unabhängig.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c020.png).

### CM-C022 · App 1022 · `chrysalid_matrix_cm-c022`

Drehkreuz / Turnstile bleibt als Code Gate mit Stärke 0 gedruckt.
Sentry und Wall zählen für andere Regeln, darunter die normale
Icebreaker-Auswahl. Positive Stärkeeinflüsse werden einzeln
ignoriert, nicht gegen negative verrechnet. Die Korp erhält den
gedruckten Credit erst nach einer echten vollständigen Begegnung
mit erfolgreichem Passieren, nicht beim bloßen Vorbeilaufen,
dem Auslösen der Ende-des-Runs-Subroutine oder der Entfernung
des ICE. Die öffentliche Chronik nennt die tatsächliche Auszahlung.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c022.png).

### CM-R005 · App 1042 · `chrysalid_matrix_cm-r005`

Vom Maulkorb zum Rätsel / Muzzle-to-Puzzle ist ein universeller
Icebreaker: eine Subroutine kostet zwei Credits, zwei Stärke
für diese Begegnung kosten drei. Die Sonderfähigkeit wird
nur nach dem unmittelbar folgenden tatsächlichen Passieren
angeboten, wenn dieselbe Programm-Instanz alle Subroutinen
gebrochen hat. Sie kostet drei Credits und das Programm.
Nur das gewählte Wall- oder Sentry-Schlüsselwort wird zu
Code Gate. Der Wechsel bleibt bis zum Verlassen der Installation;
das nächste Passieren braucht erneut echte Breaks.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r005.png).

### CM-R006 · App 1043 · `chrysalid_matrix_cm-r006`

Regenmacher / Rainmaker wählt einmal je Installation ohne Kosten
ein Nebenmerkmal eines sichtbaren gerezzten ICE, auch während einer
laufenden Begegnung. ICE, Code Gate, Wall und Sentry sind ausgeschlossen.
Danach kostet eine Subroutine eines ICE mit demselben Merkmal null
Credits; die Wahl ist weder an sein ursprüngliches ICE noch an
die erste Begegnung gebunden. Die gedruckte Stärke-Erhöhung um zwei
kostet weiterhin vier Credits.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r006.png).

Die kombinierte Gruppenprobe benutzt die echten Angebote: Metaframe
bezahlt drei installierte ICE am Fort, kann Drehkreuz aber nicht
verstärken; die R001-Passage liefert dafür nicht den Credit eines
vollständigen Bruchs. R005 arbeitet mit Hekates tatsächlich gewürfelter
Wall sowie einer stabilen Wall und erhält bei Hekate das Merkmal Random.
R006 verwendet Killer auf einem anderen ICE als auf der Quelle der Wahl.

## Gruppe 4 · ICE-Position, Zielwahl und Aufdeckung

### CM-C030 · App 1030 · `chrysalid_matrix_cm-c030`

Perpetuum mobile / Perpetual Motion Machine öffnet während der
eigenen Subroutine eine freiwillige Korp-Wahl, wenn am selben Fort
ein nach dem normalen Entwicklungsvertrag entwickelbares Ziel
liegt und ein Credit bezahlbar ist. Die Korp zahlt erst bei der
Wahl genau eines Ziels. Ablehnen, fehlendes Ziel und fehlender
Credit verursachen weder Zahlung noch Marker. Der Runner sieht
den öffentlichen Marker am Fort, nicht die Identität einer
verdeckten Zielkarte. Die Begegnung läuft nach der Entscheidung
selbstständig weiter; eine bezahlte Subroutine ist keine
normale Entwickeln-Aktion.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c030.png).

### CM-C032 · App 1032 · `chrysalid_matrix_cm-c032`

Mikromanagement von oben / Top-Down Micromanagement vertauscht
genau zwei unterschiedliche aktuell installierte ICE, auch zwischen
Positionen desselben Forts. Beide behalten Rez-Zustand, Marker und
ihre Identität. Die Korp darf keine, eine oder beide der tatsächlich
vertauschten Karten zu den am neuen Platz geltenden Kosten rezzen.
Nach jeder Entscheidung berechnet die Engine verbleibende legale
Angebote neu; die Wahl ist freiwillig und kostet keine weitere
Aktion. Die öffentliche Tauschmeldung enthält Positionen, aber
keine verdeckten Namen.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c032.png).

### CM-C028 · App 1028 · `chrysalid_matrix_cm-c028`

Wasserspeier / Gargoyle fängt seine freiwillige Bewegung beim
Runbeginn ein. Für einen Credit wird genau die gebundene installierte
Quelle an die äußerste Position eines anderen eigenen Forts mit
einer gerezzten Wall versetzt. Das gewählte Fort muss nicht das
angegriffene Fort sein; der Run wird nicht umgelenkt und seine erste
Annäherung wird aus der neuen Reihenfolge bestimmt. Eine ungerezzte
Quelle wird für diese Installation öffentlich bekannt, aber weder
gerezzt noch umgedreht; berechtigte Rez-Angebote bleiben normal.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c028.png).

### CM-R034 · App 1071 · `chrysalid_matrix_cm-r034`

Was du nicht weißt / What You Don’t Know wählt genau ein Fort.
Es exponiert dort alle noch unbekannten ICE in tatsächlicher
Reihenfolge, niemals den Fortinhalt oder ICE eines anderen Forts.
Ein leeres Fort ist eine zulässige Wahl ohne Expose; offene ICE
erzeugen keine doppelte Enthüllung. Für jedes betroffene ICE bleibt
die normale Expose-Verhinderung offen. Nur erfolgreich enthüllte
Karten erscheinen gesammelt in der Auswertung.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r034.png).

### CM-R035 · App 1072 · `chrysalid_matrix_cm-r035`

Rekonstruiertes Anforderungsformular / Requisition Form Rebuild
erfordert einen erfolgreichen Archiv-Run im laufenden Runner-Zug.
Wählbar sind bis zu fünf verschiedene Forts mit höchstens einem
noch unbekannten installierten Inhalt oder ICE je Fort. Das
Spiel bindet die Auswahl an die aktuellen Fortplätze; verlagerte
oder bereits bekannte Karten werden nicht erneut offengelegt.
Leere Auswahl ist zulässig. Normale Expose-Verhinderung bleibt
wirksam, und erst erfolgreich exponierte Karten werden öffentlich.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r035.png).

## Gruppe 5 · Spuren, Hardware und Programminstallation

### CM-C007 · App 1007 · `chrysalid_matrix_cm-c007`

Hintergrundanalyse / Background Profiler prüft Tags getrennt beim
Rezzen und beim Einsatz der 5-Credit-Fähigkeit. Das mögliche neue
Tag folgt der gewöhnlichen Tag-Vermeidung. Eine andere Fähigkeit
kostet genau eine Aktion, verlangt keinen Runner-Tag und zeigt
zunächst nur öffentliche Rig-Positionen. Erst das Exponieren
veröffentlicht die ausgewählte Identität, ohne Aktivieren,
Deinstallieren oder weitere Kopien aufzudecken.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c007.png).

### CM-C012 · App 1012 · `chrysalid_matrix_cm-c012`

Krumz’ Braut / Bride of Krumz erhält beim Rezzen einen Credit
aus der Bank. Der Credit ist ausschließlich im regulären
Trace-Zahlungsdialog verwendbar und wird erst zu Beginn des
nächsten Korp-Zuges nach Ausgabe ersetzt. Der öffentliche
+1-Stärkebonus prüft laufend die vollständige wirksame
Subroutinenfolge: mindestens eine Subroutine, alle Traces.
Eine zusätzlich wirksame Nicht-Trace-Subroutine hebt den
Bonus sofort auf.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c012.png).

### CM-R002 · App 1039 · `chrysalid_matrix_cm-r002`

Diagnoseagent / Diagnostic Agent bietet je installiertem Exemplar
einen freiwilligen Startwurf. 1–3 ergeben einen Credit, 4–5 zwei
Credits und 6 drei Credits; Ablehnen zieht keinen Zufallswert.
Die im Rig verwahrten Credits sind ausschließlich für reguläre
Hardware-Installationszahlungen verfügbar. Sie bezahlen kein
Programm und ersetzen keine beschränkte Aktion. Am Ende des
Runner-Zuges geht der unverbrauchte Rest an die Bank.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r002.png).

### CM-R026 · App 1063 · `chrysalid_matrix_cm-r026`

Madame Rousseaus Haus der Konstrukte / Madame Rousseau’s House
of Constructs würfelt erst, wenn es als einzige Base-Link-Karte
des konkreten Trace gewählt wird. Vor der Wahl gibt es keinen
festen Linkwert. Die Engine entnimmt genau einen Zufallswert,
bindet das Ergebnis an diesen Trace und zahlt genau einen Credit
nur für dessen erfolgreiche Abwehr. Verdeckte Gebote bleiben im
jeweiligen Trace-Profil bis zur regulären Offenlegung geschützt.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r026.png).

### CM-R020 · App 1057 · `chrysalid_matrix_cm-r020`

Club der Monatsbeta / Beta-of-the-Month Club gibt gegen zwei
Aktionen einen zusammenhängenden Block aus drei
Programminstallationsaktionen. Normale Installationspreise und MU
gelten unverändert. Ein Abbruch verwirft nur ungenutzte Aktionen
aus dem Block. Am Zugende würfelt jedes spielbereite Exemplar
unabhängig von der Nutzung; eine 1 verlangt ein aktuell
installiertes Programm zurück. Ohne Programme erscheint keine
leere Wahl.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r020.png).

## Gruppe 6 · Publicity, Wirtschaft und Kontakte

### CM-C034 · App 1034 · `chrysalid_matrix_cm-c034`

Freiwilliger Rückruf / Voluntary Recall kostet zwei Credits und
verschiebt einen tatsächlichen Aktionsverzicht auch über den
Zugwechsel hinweg. Die öffentliche Wahl erlaubt nur tatsächlich
bezahlbare Agendapunkte bis zur vorhandenen schlechten Publicity,
einschließlich null. Zahlung und entfernte Publicity werden
getrennt in der Chronik ausgewiesen.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c034.png).

### CM-R032 · App 1069 · `chrysalid_matrix_cm-r032`

Videorechte / Vid Rights tauscht ohne Spielkosten null, einige
oder alle aktuellen Punkte schlechter Publicity der Korp gegen
jeweils drei frei verfügbare Credits. Ohne Publicity wird die
Null direkt abgewickelt. Die öffentliche Chronik nennt beide Werte.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r032.png).

### CM-R030 · App 1067 · `chrysalid_matrix_cm-r030`

Insiderhandel / Insider Trading benötigt eine tatsächlich
gewertete Anlage-Agenda im letzten Korp-Zug. Die Auszahlung
liest alle damaligen Wertungsbelege, nicht den späteren
Punktestand oder bezahlte Agendapunkte. Das gemeinsame
Limit beider Auszahlungen gilt über alle Exemplare pro Runner-Zug.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r030.png).

### CM-R031 · App 1068 · `chrysalid_matrix_cm-r031`

Rekombinanter Quellcode / Recombinant Source Code verlangt
genau zwei eigene installierte Programme. Die Instanzen werden
deinstalliert und in den Stack gemischt; es folgt eine private
Programmsuche mit der normalen MU-Fortsetzung. Die zwei Credits
werden direkt auf den Preis der gewählten Installation verrechnet,
nie in den allgemeinen Vorrat gebucht. Bei einem nicht
installierbaren Treffer bleibt dessen Identität geheim.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r031.png).

### CM-R036 · App 1073 · `chrysalid_matrix_cm-r036`

Ein Freund eines Freundes eines Freundes / Friend of a Friend of
a Friend installiert genau den gewählten Kontakt aus dem Stack
kostenlos und mischt danach. Die Rückkehr am Zugende gilt nur für
dieselbe laufende Installation: Der erste Abgang löscht die
Bindung, auch wenn die physische Karte erneut installiert wird.
Eine unaufgedeckte verborgene Ressource bleibt auch bei ihrer
Rückkehr namentlich geschützt.
[Native Illustrationsquelle](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r036.png).

### Gruppenprüfung und Produktionsübergabe

Die Kombinationsprobe führt den Korp-Aktionsverzicht von C034
tatsächlich aus. R032 kann anschließend nur die verbliebene
schlechte Publicity eintauschen; R030 liest die historischen
Wertungsbuchungen auch nach der Punktzahlung. Ein temporär über
R036 installierter Pug vergibt genau eine Hardware-Zusatzaktion
nach R023 und kehrt danach auf die Hand zurück; dieser Abgang
löst R018 aus. Beide Sequenzen haben eine Replay-Prüfung.

Die älteren Einzelchroniken für C006, R001 und R010 sind nun
zusätzlich jeweils in DE/EN/FR aus Runner- und Korp-Sicht
belegt. C006 liefert die öffentlich zählbare Markeränderung,
R001 die tatsächlich geopferte Ressource ohne Fortpflicht und
R010 den dauerhaften Stärkemarker nach verhinderter Hirnschädigung.

Das abgeschlossene Paket enthält genau 30 neue CardSpecs und
30 native Illustrationsoriginale. Die 15 vorhandenen
Manifestobjekte sowie ihre PNG-Dateien sind unverändert. Die
Registry für aktive Vollkarten, die Vollkarten selbst und die
Titelschrift bleiben ausschließlich der späteren lokalen
Codex-Produktion vorbehalten.
