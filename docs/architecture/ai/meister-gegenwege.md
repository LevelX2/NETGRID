# Meister · Eine freie Corp-Wahl zweimal spielen

[Projektauftrag](projekt-meister.md#9--handlungen-vergleichen-und-lernfähigkeit-prüfen) ·
[Zuständigkeit des Planers](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten) ·
[Versuchswerkzeuge](../../../scripts/meister-gegenwege/)

## 9.1 · Ausgangswahl und Gegenweg

**Frage.** Können zwei tatsächlich angebotene Pläne aus derselben freien
Wahl hervorgehen, wenn sich ausschließlich diese Wahl ändert?
Die erste Probe untersucht Wechsel von Maestro H gegenüber der Vorauswahl
der Restzugsuche. Das begrenzt die Aussage auf bereits vorhandene,
bewertete Alternativen. Es fehlen insbesondere Fälle, in denen H bei
seiner Vorauswahl bleibt oder ein Weg schon vor dem Vergleich entfällt.

**Auswahl vor dem Befehl.** Der [Simulator](../../../scripts/meister-gegenwege/instrument.mts)
ruft den unveränderten Controller für beide Seiten auf. Im freien
[Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
speichert [paired.mts](../../../scripts/meister-gegenwege/paired.mts)
vor der Ausführung die erste passende Wahl. Beide Startbefehle müssen
verschieden, aktuell genau einmal legal und in der Abrechnung von H
bewertet sein. Die eng begrenzten Ausnahmen für P3 und den Tausch einer
Zentrale gegen ein Fort bleiben draußen. Das bestätigte Fenster muss eine
freie Planwahl mit direkter Ausführung sein. Eine unbekannte dritte
Möglichkeit bleibt samt ursprünglichem Index erhalten.

Das Protokoll enthält Prüfsummen von Corp-Sicht, legalen Aktionen und
Bewertungseingabe, die geordneten Bindungen, Werte und den Entschluss von H.
Der zweite Lauf prüft am gespeicherten Index erneut den ganzen Vergleich.
Nur dort erhält der Planer den privaten Grund `meister_keep_preselection`.
Damit behält er seinen eigenen ersten Weg. Die Bewertungszeilen in
`rows` und die ursprüngliche Spitze bleiben erhalten. Der zusammengefasste
Vektor `values` bleibt beim Eingriff leer und `createPlanExecutionTrace`
führt für diesen Grund keinen Fortsetzungsnachweis. Was danach tatsächlich
geschieht, zeigen die gebundenen Befehle und Planauflösungen im Protokoll.
Die Engine führt den gebundenen Befehl aus. Beide Seiten entscheiden danach
frei einschließlich zulässiger Neuplanung.

[decisionControl](../../../scripts/lib/corp-decision-control.mts) prüft
Befehle, Zahlungen und Bindungen. Bis zur Wahl müssen die Befehle
einschließlich Zufallsbelegen, Eingaben, Zustandsprüfsummen und bestätigten
Planauflösungen übereinstimmen. Am Abzweig stimmen die Corp-Eingabe und
alle geordneten Angebote überein. Jeder Lauf verlangt Replay und Endhash.
Der Nachweis verbindet das bestätigte Fenster mit dem
Befehl an derselben Stelle, die Planbindung mit der gespeicherten Wahl
und den Endhash mit dem protokollierten letzten Befehl.
Der [G2-Beobachter](../../../scripts/corp-g2-observation.mts) zählt
unterschiedliche Befehle und bekannte Projektionen. Der Bewertungsweg von
`playG2` verwendet andere Einstellungen als H. Das Beibehalten der
Vorauswahl im H-Vergleich lässt den vorhandenen Vergleich vollständig
beobachtbar. First Blood liefert keine Auskunft über die tatsächliche
Ausführung. Deckwissen, Kartenregeln und Punktwerte bleiben unverändert.

### Entwicklungsprobe auf 7f853c4afb

Der bekannte [Agenda-Fall](meister-geldzuege.md) dient als technische
Kontrolle. Für die frische Probe standen die Paarungen der C3-Starts
6, 4 und 7 mit neuen Spiel- und Simulationsseeds in dieser Reihenfolge
fest. Ende beim ersten Paar, unabhängig vom Ausgang. Die ersten beiden
Starts zeigten keinen geeigneten Wechsel.

| Ursprung und Befehlsindex | H | Vorauswahl | Befehle H / Vorauswahl | Endstand Corp zu Runner |
| --- | --- | --- | --- | --- |
| C3 38/121 | Grundgeld | Agenda einbauen | 250 / 300 | 9 zu 0 / 9 zu 0 |
| meister-pairs-v1-7/5 | Grundgeld | Operation | 192 / 146 | 0 zu 7 / 2 zu 7 |

Alle vier Replays stimmten. Der H-Lauf bei 38/121 stimmt samt
Ausführungsprotokoll und Endhash mit dem früheren C3-Lauf überein.
Bei 38/122 wechselt H wegen eines höher priorisierten Plans zum
ICE-Einbau an einem neuen Fort. Damit ist nur der erste von zwei
vorgeschlagenen Schritten bestätigt. Nach dem Agendaeinbau im Gegenlauf
setzt die Corp bei 122 einen Fortschrittsmarker auf diese Agenda.

Bei der frischen Wahl hatte der G2-Beobachter für alle drei Angebote
Angriffsprojektionen. H ließ den Gesamtwert des dritten Angebots an der
Informationsgrenze offen. Das zeigt, was eine Teilbewertung bedeutet.
Diese beiden Fälle erlauben kein Urteil zur Spielstärke.

### Wiederholung

Vom Worktree-Stamm unter Node 24 aufrufen. Das erste Kommando braucht
den privaten C3-Beleg für Start 38. Die frische Probe läuft unabhängig
davon. Für jeden Lauf einen unbenutzten Ordnernamen unter
`docs/Berichte/Projekt-Meister/Gegenwege/` angeben. Der Prüfbefehl liest
die gespeicherten Belege und verwirft zusätzlich elf gezielt veränderte
Paare.

```powershell
node --import tsx scripts/meister-gegenwege/run.mts anchor anker-2
node --import tsx scripts/meister-gegenwege/check.mts anker-2 meister-c3-v1-038
node --import tsx scripts/meister-gegenwege/run.mts fresh erstwahl-2
node --import tsx scripts/meister-gegenwege/check.mts erstwahl-2 meister-pairs-v1-7
```

## 9.2 · Dieselbe Wahl bei anderen verdeckten Kartenfolgen

**Versuchsgrenze.** Wir ändern nur die Reihenfolge noch unbekannter
Karten in F&E und im Runner-Stapel. Startkarten, Handkarten, ausgespielte
Karten und alle bis zur Wahl beobachteten Informationen bleiben gleich.
Jede Stellung hat eine unveränderte Reihenfolge und zwei vorab festgelegte
Varianten. Alle gehören zu demselben Ursprung. Eine wiederholte
Stapelreihenfolge zählt nur einmal.

**Erzeugung.** Der [interne Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts)
kann ganze Zeilen beider Decklisten für die Übergabe an `createGame`
umsortieren. Eine vollständige Permutation erhält jede Zeile und ihre
Kopienzahl. Beide KIs und die Deckanalyse erhalten weiter exakt ihre
ursprünglichen Deckdaten. Die Engine erzeugt die Partie neu, mischt und
zieht mit demselben Spielseed. Der Simulationsseed bleibt ebenfalls gleich.
Die private Reihenfolge steht außerhalb der öffentlichen
`AiSimulationConfig`.

Der [Versuch](../../../scripts/meister-gegenwege/worlds.mts) tauscht nur
Zeilen mit derselben Kopienzahl. Hat eine Kopie an einem protokollierten
Zustand vor der Wahl ihren Stapel verlassen, bleibt ihre gesamte Zeile
fest. Innerhalb der übrigen Gruppen bestimmt die Prüfsumme über Start,
Seite, Variantennummer und Zeilenindex die Reihenfolge. Die Auswahl der
Stellung steht schon vorher fest. Bekannte Positionen und frühere
Beobachtungen werden zusätzlich über die tatsächlichen Sichten geprüft.
Das Verfahren erzeugt eine begrenzte Menge möglicher Anordnungen.
Eine Gleichverteilung über alle denkbaren verdeckten Lagen lässt sich
damit nicht begründen.

**Prüfung.** Für jeden früheren Zustand und die Wahl stimmen beide
Spielersichten, die Eingabe der handelnden KI und die Zufallsprotokolle
mit der ursprünglichen Partie überein. Alle früheren Befehle und
Planauflösungen sowie das gesamte Vergleichsangebot müssen gleich sein.
Je Paar kommen die identische verdeckte Lage und derselbe Start hinzu.
Die Prüfung erzeugt den Anfangszustand mit den gespeicherten
Zeilenpositionen neu. Sie spielt das Journal bis zur Wahl und bis zum
Ende nach. Die tatsächlichen Stapel, beide Sichten am Abzweig, Sieger,
Punkte und Endhash müssen sich bestätigen lassen. Die H-Kontrolle ohne
Versuchseingriff und das Paar mit unveränderter Reihenfolge werden
zusätzlich mit den Ausführungsprotokollen aus 9.1 abgeglichen.

Die [Gegenproben](../../../scripts/meister-gegenwege/compare.mts) verwerfen
eine veränderte frühe Runner-Sicht, einen versetzten Befehl, eine
ausgetauschte Stapelfolge, eine doppelt zugewiesene Zeile, eine falsche
Zuordnung zum Versuch und die Umstellung einer bereits gesehenen Karte.
Der Simulator weist die doppelte Zeile auch ohne Versuchsprüfung zurück.

### Ergebnis auf dem Stand von 3e8d48c5ab

Die sechs Paare gehören zu zwei Entwicklungsentscheidungen. Die
Simulatordatei war identisch. Wegen der parallelen Arbeiten an 8.3
unterscheiden sich die Prüfsummen der lokalen KI-Änderungen zwischen
den beiden Serien. Innerhalb jeder Serie liefen beide Seiten und alle
Varianten im selben Prozess. Die unveränderten Kontrollen reproduzierten
beide Verläufe aus 9.1.

| Ursprung | Geänderte F&E-Positionen | Geänderte Stapelpositionen | Schlussstand H / Vorauswahl |
| --- | --- | --- | --- |
| meister-pairs-v1-7/5, Variante 1 | 19 von 39 | 15 von 40 | 0 zu 7 / 2 zu 7 |
| meister-pairs-v1-7/5, Variante 2 | 27 von 39 | 18 von 40 | 0 zu 9 / 0 zu 8 |
| C3 38/121, Variante 1 | 0 von 29 | 8 von 30 | 9 zu 0 / 9 zu 0 |
| C3 38/121, Variante 2 | 0 von 29 | 8 von 30 | 8 zu 1 / 8 zu 1 |

Bei C3 38/121 blieben in F&E nur zwei unangetastete Kartengruppen mit
vier beziehungsweise fünf Kopien. Deshalb konnte dort nur der
Runner-Stapel variieren. Die beiden Achtfachänderungen ergeben
unterschiedliche Reihenfolgen. Beide Male baut H nach dem Grundgeld
ein ICE am neuen Fort ein. Nach der unmittelbaren Installation setzt
die Corp stattdessen einen Fortschrittsmarker auf die Agenda. Bei
`meister-pairs-v1-7/5` beenden beide Wege anschließend den Zug.

Alle zwölf Läufe bestätigten den jeweiligen Abzweig und das Endergebnis.
In keinem Paar wechselte der Sieger. Die Simulatorzeiten betrugen 26 bis
43 Sekunden pro Paar, insgesamt gut 222 Sekunden. Hinzu kommen Kontrollen,
Speicherung, Prozessstart und die erneute Journalprüfung. Eine größere
Vorprobe sollte diese Kosten und die Zahl der echten Wahlmöglichkeiten
je Ursprung ausdrücklich begrenzen.

### Lokale Wiederholung

Die lokalen Belege aus 9.1 bleiben Voraussetzung. `run` schreibt in
einen neuen Ordner, `check` prüft die gespeicherten Varianten erneut.
Die Manifeste nennen Git-Revision und Prüfsummen der lokalen
KI-Änderungen und der Simulatordatei.

```powershell
node --import tsx scripts/meister-gegenwege/compare.mts run erstwahl-2 meister-pairs-v1-7 lagen-1
node --import tsx scripts/meister-gegenwege/compare.mts check erstwahl-2 meister-pairs-v1-7 lagen-1
node --import tsx scripts/meister-gegenwege/compare.mts run anker-2 meister-c3-v1-038 lagen-38
node --import tsx scripts/meister-gegenwege/compare.mts check anker-2 meister-c3-v1-038 lagen-38
```

## 9.3 · Begrenzte Vorprobe

### Versuchsplan vor dem ersten Start

Der [Pilot](../../../scripts/meister-gegenwege/pilot.mts) verwendet die
ersten acht Paarungen des C3-Entwicklungspools mit neuen Seeds. Jede Corp-
Liste tritt einmal an, jede Runnerliste zweimal. Die beiden bekannten
Stellungen aus 9.2 zählen hier nicht. Vorab werden das Programm, die Seeds,
Deckbindungen und die regulären H-Einstellungen gespeichert. Pro Start
zählt der erste freie Wechsel nach 9.1. Die Entscheidung wird vor
Ausführung des ersten Befehls festgehalten. Kein Ersatzstart.

Erst alle acht Starts sichten. Dann in beiden Gruppen zunächst die
Originalstellung für jeden geeigneten Ursprung spielen, danach
Umordnung 1 und 2 gemäß 9.2. Höchstens 24 Paare. Nach den bisherigen
Kosten von 26 bis 43 Sekunden je Paar sind bei drei geeigneten Stellungen
rund vier bis sieben Minuten reine Paarlaufzeit zu erwarten. Hinzu kommen
die acht Sichtungen, Speicherung und erneute Replays.

Die ungeraden und geraden Startnummern bilden zwei feste Gruppen. Zwei
Prozesse bei wenigstens 6 GiB verfügbarem Speicher. Je Gruppe beginnt
die Zeitmessung mit der Sichtung. Nach zehn Minuten keine weiteren Paare
beginnen. Eine laufende Gegenprobe zu Ende spielen. Bei technischem oder
Integritätsfehler abbrechen. Doppelte Lagen nur einmal zählen, Partien am
Limit von 600 Befehlen separat ausweisen. Die Abdeckung umfasst alle acht
Starts einschließlich fehlender Wechsel, offener Werte und Ausfälle.

Vom Entscheidungsbefehl bis zum Ende je Weg die tatsächlichen
Wertungs- und Diebstahlereignisse, ICE-Einbauten und beobachteten
erfolgreichen und erfolglosen Runs zählen. Ein erfolgloser Run umfasst
auch einen freiwilligen Abbruch und beweist für sich keinen Abwehrerfolg
durch ein bestimmtes ICE. Die nächste Planentscheidung, Punkte, Sieger,
zusätzlichen Siege und Niederlagen durch Beibehalten der Vorauswahl sowie
Laufzeiten je Ursprung ausweisen.

### Kontrolle der Planersicht

Der erste technische Lauf `vorprobe-1` hielt während der Sichtung an.
Beim vierten Start sah der Planer an Index 3 zusätzlich die
`corpPunishRouteQuoteSet`. Der
[Live-Controller](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
ergänzt diese Abfrage unmittelbar vor der Planwahl. Die Prüfung verglich
fälschlich das Ergebnis mit der früheren Simulatoreingabe.

Die Prüfung bildet die Planersicht jetzt mit
[`withDecisionLocalCorpPunishRouteQuotes`](../../../packages/ai/src/corp/punish/punish-route-quote-input.ts)
aus dem Zustand vor dem Befehl und der regulären Engine-Abfrage nach.
Im vier Befehle langen Präfix stimmte die vollständige Sicht dadurch
wieder mit der Vorauswahl überein. Die frühere Eingabe einschließlich
aller legalen Angebote bleibt zusätzlich gebunden.

Der technische Lauf lieferte kein vollständiges Vergleichspaar.
`vorprobe-2` verwendet dieselbe Registrierung auf `38e3c6c963` mit
identischer Prüfsumme der laufenden KI-Änderungen. Die lokal bereits
vorhandene Versuchsoption aus 8.4 blieb aus. Die Angebote und Ergebnisse
der beiden zuvor gespeicherten Sichtungen sowie die frühe Bindung von
Start 4 stimmten bei der Wiederholung überein. Die Laufzeit der
Fehlerdiagnose und der unvollständigen Sichtung ist in den folgenden
Zeiten der Vorprobe nicht enthalten.

### Ergebnisse der Serie `meister-pilot-9-3-v1`

Die [Auswertung](../../../scripts/meister-gegenwege/measure.mts) umfasst
591 Corp-Fenster. Bei 143 Vergleichen sind 60 vollständig, vier teilweise
und 79 ganz ohne Gesamtwerte von H. In Summe bleiben 237 Einzelangebote
ohne Gesamtwert. Alle acht Sichtungen gehören in diese Rechnung.

| Start | Erster geeigneter Wechsel bei Index | Vollständig | Teilweise | Ganz offen | Ohne Gesamtwert | Sichtung in s |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | keiner | 0 | 0 | 1 | 2 | 8,8 |
| 2 | 5 | 9 | 2 | 13 | 36 | 24,7 |
| 3 | keiner | 21 | 0 | 10 | 34 | 45,0 |
| 4 | 3 | 2 | 0 | 3 | 6 | 6,3 |
| 5 | 180 | 16 | 0 | 26 | 98 | 129,2 |
| 6 | keiner | 2 | 0 | 9 | 19 | 8,7 |
| 7 | keiner | 6 | 2 | 9 | 26 | 37,9 |
| 8 | 131 | 4 | 0 | 8 | 16 | 46,8 |

Zehn von zwölf angesetzten Paaren waren vergleichbar. Alle 20 gewerteten
Partien endeten regulär. Die Tabelle summiert je Ursprung ab der Wahl
die Ereignisse der gültigen Paare. Jede Zelle mit zwei Werten nennt
zuerst H, danach die beibehaltene Vorauswahl. Einbau zählt tatsächlich
neu installiertes Corp-ICE. Bei Runs zählen nur abgeschlossene Runs.
Die Laufzeit umfasst beide vollständigen Partien je Paar samt Vorgeschichte.

| Start | Paare | Corp-Siege | Wertungen | Diebstähle | Einbau | Runs erfolgreich | Runs erfolglos | Paarzeit in s |
| --- | ---: | --- | --- | --- | --- | --- | --- | ---: |
| 2 | 3 | 2 / 3 | 8 / 9 | 6 / 3 | 18 / 8 | 35 / 30 | 10 / 4 | 129,4 |
| 4 | 3 | 1 / 0 | 4 / 3 | 12 / 13 | 12 / 7 | 29 / 22 | 6 / 4 | 30,0 |
| 5 | 1 | 0 / 0 | 1 / 1 | 3 / 3 | 10 / 9 | 8 / 9 | 0 / 5 | 216,7 |
| 8 | 3 | 0 / 0 | 0 / 0 | 4 / 3 | 8 / 9 | 40 / 15 | 0 / 0 | 112,7 |

- **2, Universal Fast Advance.** Auf Grundgeld oder *Accounts Receivable*
  folgt jeweils das Zugende. In Variante 1 bringt die Operation einen
  zusätzlichen Sieg mit 8 zu 3 gegenüber 5 zu 8.
- **4, Shadoe Tag Bag.** H installiert ICE und danach eine Agenda im
  ersten Außenfort. Nach *Accounts Receivable* folgt zunächst das ICE.
  In Variante 2 verliert die Vorauswahl mit 2 zu 7, während H bei
  2 zu 5 durch *Punitive Counterstrike* gewinnt. Der Unterschied liegt
  hier außerhalb des bloßen Punktevergleichs.
- **5, Ivory Bastion.** Nach Grundgeld oder einem Fortschrittsmarker
  folgt das Zugende. Beide Wege der ursprünglichen Lage enden 3 zu 9.
- **8, Hidden Node Control.** Auf Grundgeld oder ICE am HQ folgt
  jeweils Grundgeld. In der ursprünglichen Lage gelingen dem Runner
  32 beziehungsweise sieben Runs. Er gewinnt auf beiden Wegen.

Der Saldo von einem zusätzlichen Sieg und einer zusätzlichen Niederlage
verdeckt die gegenläufigen Verläufe. Bei acht Paaren wechselt der Sieger
nicht. Die zehn Paare gehören zu vier Ursprüngen. Mehrere Umordnungen
derselben Wahl liefern keine unabhängigen Entscheidungen. Die Zahlen
erlauben keine Aussage zur Spielstärke oder zum Training.

### Integritätsabbruch bei Start 5

Nach 220,8 Sekunden begann das erste Paar der ungeraden Gruppe. Um
441,2 Sekunden war es abgeschlossen. Für Variante 1 fehlte im H-Lauf
die erwartete Wahl an Index 180. Der Prozess brach mit
`origin:missing_decision` ab. Der Gegenlauf und Variante 2 wurden nicht
begonnen. Es gab keinen Ersatz. Die andere Gruppe hatte ihre neun Paare
bereits abgeschlossen.

Die [Diagnose](../../../scripts/meister-gegenwege/diagnose.mts) legt
der Engine aus beiden Anfangslagen dieselben gespeicherten Befehle
bis zum ersten Unterschied vor. Bis einschließlich Index 162 stimmen
beide Sichten und die Zufallsbelege. Der fünfte Zugriff auf F&E zeigt
dem Runner *BBS Whispering Campaign* im Original und *Tycho Extension*
in Variante 1. Vor Befehl 163 weicht nur die Runner-Sicht ab. Die
Karte blieb in F&E und entging daher der Vorauswahl nach Zonen.
Diese Umordnung ist für die Wahl an Index 180 unzulässig.

Die Vorauswahl für künftige Versuche schützt zusätzlich die Karten
aus beiden Sichten bei Zugriff, Stapelvorschau und sichtbaren
Auswahloptionen sowie im Ereignisfeld `cardDefinitionId`. Der Vergleich
der vollständigen Sichtfolgen bleibt erforderlich. Die Gegenprobe
verwirft die gespeicherte Umordnung und prüft die Zeilenbindung bei
der korrigierten Erzeugung. Es wurde keine Ersatzpartie gespielt.

Die Sichtungen kosteten zusammen 307,3 Sekunden, die gültigen Paare
488,9 Sekunden Simulatorzeit. Die Prozesse liefen parallel. Einschließlich
Wartezeit, Prüfungen und Fehlversuch benötigte die ungerade Gruppe rund
533,7 Sekunden bis zum Abbruch, die gerade 501,9 Sekunden bis zum Ende.
Das separate Teilprotokoll `partial-0.json` enthält die Konsolenzeiten
des fertigen Paares. Beginn und Abbruch der Variante sind anhand der
Dateizeiten von `1-order.json` und `failed-0.json` relativ zu
`ready-0.json` geschätzt. Die Teilabrechnung verlangt sowohl den
Fehlerbeleg als auch die passende Erstabweichung beim Nachspielen.
Das ursprüngliche Fehlerprotokoll bleibt erhalten.

Die Journalprüfung bestätigt bei jedem Schritt den Einbau einschließlich
seines Ausbleibens und den Zustand des Runs vor und nach dem Befehl.
Gegenproben entfernen einen beobachteten Einbau, unterschlagen ein
Run-Ende oder kehren den Erfolg um. Alle drei Änderungen werden abgewiesen.

### Lokale Ausführung

Der erste Befehl prüft die gespeicherte Vorprobe samt Abbruch erneut
und vergleicht die bestehende Auswertung. Der zweite Befehl zeigt den
Start eines gesonderten neuen Versuchs mit korrigierter Vorauswahl.
Er verlangt einen neuen Ordnernamen unter dem gemeinsamen privaten Pfad.
Das Programm speichert die Registrierung vor dem ersten Spiel.

```powershell
node --import tsx scripts/meister-gegenwege/measure.mts vorprobe-2
node --import tsx scripts/meister-gegenwege/pilot.mts run vorprobe-neu
```
