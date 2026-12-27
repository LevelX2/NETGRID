# Meister · Eine freie Corp-Wahl zweimal spielen

[Projektauftrag](projekt-meister.md#9--handlungen-vergleichen-und-lernfähigkeit-prüfen) ·
[Zuständigkeit des Planers](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten) ·
[Versuchswerkzeuge](../../../scripts/meister-gegenwege/)

## 9.1 · Ausgangswahl und Gegenweg

**Frage.** Können zwei tatsächlich angebotene Pläne aus derselben freien
Wahl hervorgehen, wenn sich ausschließlich diese Wahl ändert?
Die erste Probe untersucht Wechsel des Maestro Bots (H) gegenüber der Vorauswahl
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
Kopienzahl. Beide Bots und die Deckanalyse erhalten weiter exakt ihre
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
Spielersichten, die Eingabe des handelnden Bots und die Zufallsprotokolle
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
unterscheiden sich die Prüfsummen der lokalen Bot-Änderungen zwischen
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
Bot-Änderungen und der Simulatordatei.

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
identischer Prüfsumme der laufenden Bot-Änderungen. Die lokal bereits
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

## 9.4 · Was lässt sich aus den Angeboten lernen?

**Im diagnostischen Einflussbereich bleibt ein einziger Ursprung mit
Siegerwechsel.** Beim Beibehalten der Vorauswahl gewinnt die Corp dort
einmal zusätzlich. Der gegenläufige Fall liegt außerhalb der Reichweite.
In beiden Fällen wechselt der Sieger nur in einer von drei Lagen.

Die [Auswertung](../../../scripts/meister-gegenwege/signal.mts) liest
zuerst die damaligen Angebote und die vor Ausführung gebundene Wahl.
Erst danach ordnet sie die Ergebnisse aus 9.3 zu. Diese Nachanalyse
liefert keine unabhängige Bestätigung. Sie untersucht die Serie
`meister-pilot-9-3-v1` ohne neue Partien oder Training.

### Wo eine andere Bewertung eingreifen könnte

Von 591 Fenstern entfallen 153 auf Vorrang, 140 auf Abschluss, 91 auf
beibehaltene Pläne und 64 auf einen einzelnen Zweck. Die 71 P3-Wahlen
innerhalb des Vorrangs zeigen keine Zahl verhinderter Agendaeinbauten.
Der [Schutzfall C3 7/4](meister-agendaangebote.md#85--wann-verdrängt-der-schutz-von-hq-eine-agenda)
aus 8.5 liegt vor dem freien Vergleich. Eine Änderung am Bewerter würde
die fehlende Wahl dort nicht herstellen.

In den 143 Vergleichen stehen 402 Angebote mit je Fenster verschiedenen
gebundenen Erstbefehlen. Vorher wurden dort 13 Kandidaten wegen desselben
Befehls und 33 wegen gleichwertiger Fakten verworfen. Ein neuer Name
für dieselbe Handlung reicht als Gegenweg nicht aus.

Die [G2-Projektion](../../../scripts/corp-paired-model.mts) ist in
79 Fenstern vollständig, der Preis von H nur in 60. Von 237 fehlenden
Preisen betreffen 139 vollständige Projektionen. Bei 62 fehlt trotz
Zugende die Angriffsprojektion, 28 erreichen eine Informationsgrenze,
acht die Suchgrenze. Alle offenen Angebote bleiben im Fenster.

Pro Gegenbefehl prüft die Auswertung den günstigsten rechnerischen
Abstand bei **±12 je Angebot**. Sie erhöht seinen Wert um zwölf und
senkt alle anderen um zwölf. Die [native Rangprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
behält ihre Schutzbedingungen. Das beschreibt eine Obergrenze.
Eine gelernte Korrektur oder ein ausführbarer Wechsel ist damit nicht
nachgewiesen.

- **17 eindeutige Spitzen** mit neun Wechseln und acht Bestätigungen
  liefern 27 Gegenbefehle zur Wahl von H. Zwei liegen 31,1 zurück,
  keiner genau 24. Bei allen 25 näheren Paarungen kommt Grundgeld vor.
  In 6/19 reichen 22,4 Abstand rechnerisch. Das Grundgeld steigert die
  Exposition von 3 auf 4,8 und scheitert an `increased_risk`. Damit
  bleiben 24 Gegenbefehle in 15 Fenstern von fünf Starts.
- **43 vollständig bewertete Gleichstände** enthalten jeweils die
  Vorauswahl unter den Spitzen. 63 der 68 anderen Befehle teilen ihren
  Wert. Fünf liegen darunter. 58 der 63 unterscheiden sich in Rolle,
  sofortigen Creditkosten oder voraussichtlich freien Credits am Zugende.
  Sieben dieser 58 kommen paarweise ohne Grundgeld aus, verteilt auf
  fünf Fenster der Starts 3, 5 und 7. Alle sieben passieren die
  Rangprüfung bei hypothetischer Alleinführung. Drei weitere
  Gleichstände mit offenen Angeboten bleiben getrennt.

**Gleiche Merkmale gleich behandeln.** Die drei Merkmale aus den
damaligen Optionen unterscheiden alle 25 näheren Gegenbefehle von der
Wahl von H. Manche Gegenbefehle unterscheiden sich untereinander dadurch
nicht. Bei gleichem Ausschlag für alle Angebote mit identischem Profil
bleiben von den 24 rechnerisch erreichbaren nur 13 als eindeutige
Spitzen in zehn Fenstern von fünf Starts. Bei den 63 gleichauf liegenden
Gegenbefehlen bleiben 34. Das ist weiterhin eine theoretische Obergrenze.
Der vollständige G2-Eingabevektor liegt nicht vor.

In **allen fünf Fenstern mit einem unterscheidbaren Paar ohne Grundgeld**
teilt Grundgeld die Spitze. In 5/225 und 5/226 haben die beiden ICE
jeweils identische Merkmale, in 7/102 die Operation und das Grundgeld.
Damit bleiben von sieben Gegenbefehlen nur zwei eindeutig an die Spitze
zu bringen. In 3/138 und 3/256 haben alle drei Angebote verschiedene
Profile. Diese beiden Fenster gehören zu derselben Partie.

Angaben zum eigenen [ICE-Vorrat](../../../packages/ai/src/simulation/corp-ice-supply.ts)
betreffen die Ausgangslage. Der in [E7](meister-stellungsprognose.md#e7--zusatzinformation-aus-first-blood)
untersuchte Anteil aus First Blood wäre für beide Wege identisch.
Erst ein Bezug zum konkreten Ziel könnte die Wahl unterscheiden.
Ein zusätzlicher Nutzen dieses Deckwissens ist hier ungeprüft.

### Welche Folgen tatsächlich belegt sind

Das [Versuchswerkzeug](../../../scripts/meister-gegenwege/paired.mts)
bindet ausschließlich den ersten geeigneten H-Wechsel gegen die
Vorauswahl. Gleichstände haben keinen vollständigen Auswahlvektor
`values`. In 7/102 stehen ICE für eine mehrzügige Wertung, eine Operation
im aktuellen Zug und Grundgeld sämtlich bei −9. H behält das ICE.
Die Operation und das ICE lassen neun bzw. sieben freie Credits erwarten.
Der gespeicherte Vergleich belegt diese Wahl. Für Start 7 fehlt ein
Ausführungsprotokoll am Index 102. Weder der Vollzug noch eine Wirkung
des Gegenwegs ist hier belegt.

| Start / Index | Abstand H zur Vorauswahl | Gültige Paare | Zusätzliche Corp-Siege / Niederlagen durch Beibehalten |
| --- | ---: | ---: | ---: |
| 2/5 | 5,67 | 3 | 1 / 0 |
| 4/3 | 31,10 | 3 | 0 / 1 |
| 5/180 | 1 | 1 | 0 / 0 |
| 8/131 | 1 | 3 | 0 / 0 |

Die [G2-Ähnlichkeitsprüfung](../../../scripts/corp-g2-design.mts)
findet unter den acht Corp- und vier Runnerlisten keine nahen Paare.
Die höchste Überlappung liegt bei 13 von 45 bzw. 26 von 45 Kopien.
Dem zweiten Paar fehlen gemeinsame Schlüsselkarten. Beide Richtungen
zusammen stammen aus zwei Corp- und zwei Runnerfamilien. In Reichweite
bleibt als informativer Ursprung allein Universal Fast Advance gegen
Bit Denial Lock. Es gab keine getrennte Familienprüfung.

**Abgleich mit dem [Pilotplan](corp-learning-plan.md#3-einen-neuen-pilotversuch-vorbereiten).**
Vier von acht Starts liefern Paare, drei davon im untersuchten Bereich.
Die beiden Gruppen beanspruchten zusammen rund 1.036 Worker-Sekunden
einschließlich des Abbruchs in 5/1. Das ergibt rechnerisch 6,95 Ursprünge
mit Siegerwechsel je Worker-Stunde, in Reichweite 3,48. Der Vergleich
mit der Mindestzahl zwei stützt sich dort auf nur einen Fall. Eine
Hochrechnung auf beide Richtungen wäre unbegründet. Es fehlen 80 planmäßig
verteilte Starts mit mindestens 56 gültigen und acht informativen
Ursprüngen. Den Fehlergrenzen von höchstens vier technischen Ausschlüssen
und keiner Integritätsverletzung steht eine erkannte, ausgeschlossene
Sichtabweichung gegenüber. Weitere Lagen sind keine zweiten Gegenwege.
Der Zusatznutzen einer zweiten Alternative wurde nicht gemessen.

Nach der Journalprüfung aus 9.3 lässt sich der Vergleich lokal wiederholen.

```powershell
node --import tsx scripts/meister-gegenwege/signal.mts vorprobe-2
```

## 9.5 · Entscheidung zum linearen Bewerter

**Kein Training und kein Probelauf mit einem gelernten Bewerter.**
Die [Mindestgrenzen](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen)
verlangen 40 informative Ursprünge, je zehn Gewinne und Verluste sowie
zwei Familien je Seite. Im geprüften Einflussbereich liefert 9.4 einen
informativen Ursprung mit einem Gewinn, keinem Verlust und einer Familie
je Seite. Selbst ohne Einflussgrenze wären es nur zwei Ursprünge.
Damit fehlt auch eine Grundlage für Bäume oder ein Netz. H bleibt unverändert.

### Versuchsplan der [Ortsprobe 3/138](#ortsprobe-3138) ohne Training

Für einen gesonderten Versuch genügt zunächst **eine Wahl mit einem
Gegenweg in der ursprünglichen Lage** von `meister-pilot-9-3-v1-3`.
In 3/138 hat die Corp noch einen Klick. H wählt dasselbe ICE `c311`
für das bestehende Fort r1, das sie auch an ein neues Fort legen könnte.
Der Einbau kostet einen bzw. keinen Credit. Die Vorschau lässt 13 bzw.
14 Credits frei. Die gemessene Exposition ist bei beiden null. Grundgeld
mit 15 freien Credits bleibt das dritte Angebot. Alle drei Werte sind −3.
Die Frage ist, ob der günstigere neue Ort die spätere Verwendung des ICE
und damit Wertung, Diebstahl oder Sieger verändert.

1. Den privaten Aufzeichner für genau diesen Gleichstand erweitern.
   Die drei Angebote einschließlich ihrer Bindungen, die Rechnung von H
   und die Wahl von r1 vor dem Klick bestätigen. Der frühere Start 3
   enthält an diesem Index keinen Vollzugsbeleg. Deshalb zuerst im
   unveränderten Kontrolllauf die tatsächliche Installation an r1
   nachweisen und den gespeicherten Endhash bestätigen.
2. Erst dann denselben Start bis zur identischen Wahl wiederholen.
   Nur dort den angebotenen Befehl für das neue Fort binden. Beide Seiten
   danach frei entscheiden lassen. Sichten, Zufall, legale Aktionen,
   Ausführung und Replays wie in 9.1 und 9.2 prüfen. Bei Abweichung
   abbrechen, ohne Ersatz. Bei 600 Befehlen ohne Sieger bleibt der
   Ausgang offen. Ein Paar prüft die Methode und liefert keine Siegquote.

**Gegenfall 3/256.** Im ursprünglichen Verlauf konkurrieren ein
Wirtschaftseinbau, Grundgeld und ein ICE am neuen Fort bei −407,2.
Die Angriffsprojektion weist jetzt eine mögliche siegbringende Beute aus.
Die drei Profile sind verschieden. Der Preisgleichstand allein belegt
keine sichere Verteidigung. Dieses Fenster bleibt ein Vergleich aus
derselben Partie. Der Gegenlauf muss es nicht erreichen.

Beide Einbauorte in 3/138 lagen H bereits vor. Das unterscheidet den
Fall vom fehlenden Vergleich in [8.5](meister-agendaangebote.md#85--wann-verdrängt-der-schutz-von-hq-eine-agenda).
First Blood kennt in beiden Wegen dieselbe eigene Liste. Ort, aktueller
Preis, verbleibende Mittel und ausgeführter Schutz brauchen die konkrete
Planung und den Engine-Beleg. Eine zusätzliche Deckbewertung entfällt.

## Ortsprobe 3/138

Der **Maestro Bot (Variante H)** verlor als Corp beide Partien gegen
denselben Runner Bot. Beim Einbau in das bestehende Fort r1 holte die
Corp sechs Punkte, beim Einbau vor dem neuen Fort r2 drei. Die
ursprüngliche *Wall of Ice* blieb in beiden Verläufen bis zum Ende
inaktiv. In der zweiten Partie kam eine weitere Kopie zum Einsatz.

| Ab Befehl 138 | Bisherige Wahl · r1 | Einmalig geänderte Wahl · neues Fort r2 |
| --- | --- | --- |
| Einbau derselben Karte `c311` bei 14 Credits | 1 Credit bezahlt, 13 übrig | Kostenlos, 14 übrig |
| Nächster eigener Zug, Befehl 147 | Grundgeld, danach 15 Credits | Zweite *Wall of Ice* (`c312`) für 1 Credit vor r1, danach 14 Credits |
| Erster Run auf r1 | Aktivierung für 13 Credits legal, bei 19 Credits abgelehnt. Der Runner entsorgt *City Surveillance*. | Zweite Kopie für 13 Credits aktiviert, 5 übrig. Der Runner erleidet zwei Punkte Netzschaden und der Run endet. |
| Wertungen der Corp | *Corporate Downsizing*, *Hostile Takeover* und *Corporate War* in r1 | *Corporate War* in r2 |
| Entscheidender Diebstahl | *Corporate War* aus F&E | *Tycho Extension* aus HQ |
| Ergebnis Corp zu Runner | 6 zu 7 nach 285 Befehlen | 3 zu 8 nach 400 Befehlen |

**Was die Corp wusste.** In HQ lagen vor der Wahl beide Exemplare
von *Wall of Ice*. In r1 lagen bereits ein ICE und *City Surveillance*.
Für den letzten Klick standen drei gleich bewertete Befehle zur Wahl.
Auch Grundgeld mit 15 verbleibenden Credits blieb im Vergleich. Die
spätere *Corporate War* war noch nicht auf der Hand. Bei der Beurteilung
des Klicks bleiben die verdeckten Runner-Karten und die späteren
Ziehfolgen außen vor.

**Wirkung des Schutzes.** Die Befehle 139 bis 146 waren gleich. Mit
dem zweiten Einbau bei 147 verbraucht die Corp den zunächst gesparten
Credit und verzichtet auf das Grundgeld. Der Runner gibt beim ersten
Angriff auf r1 alle 14 Credits für *Krash* aus. Die zweite Mauer
beendet den Run bei 172. Beim späteren Angriff ab 277 überwindet er
sie und entsorgt *City Surveillance* bei 297. Vor r2 installiert die
Corp bei 213 zusätzlich *Filter*. Der Runner scheitert dort bei 221
schon an diesem äußeren ICE. Er erreicht die erste Mauer nicht.
Ein möglicher Abschreckungseffekt bleibt ungemessen.

**Die Auszahlung von Corporate War.** In r1 setzt die Corp bei 271
*Project Consultants* ein. Nach den Kosten von zwölf Credits bleiben
13. Bei der Wertung von `c2iu` steigt das Guthaben auf 25.
Vor dem Einbau in r2 stehen nach *Filter* 14 Credits zur Verfügung.
Im nächsten Corp-Zug kosten die drei Fortschrittsmarker je einen Credit.
Bei der Wertung derselben Karte bleiben elf Credits, einer unter der
Schwelle von zwölf. Die Corp verliert das gesamte Guthaben. Beide
Verläufe bringen für diese Agenda drei Punkte.

Die erste Ortswahl verändert die weitere Nutzung der Forts. Aus diesem
einen Paar lässt sich weder die allgemein bessere Wahl noch die Ursache
des Aktivierungsverzichts ableiten. Die Differenz von 25 Credits bei
der Wertung entsteht in unterschiedlichen Zügen nach weiteren freien
Entscheidungen. Ein zusätzliches Deckmerkmal aus First Blood würde die
damalige Finanzierung und die konkrete Begegnung nicht belegen.
Die [Finanzierungsprobe](#finanzierung-von-corporate-war) hält die
Ortswahl bei 138 fest und trennt die späteren Entscheidungen.

### Nachweis und Wiederholung

Der [private Aufzeichner](../../../scripts/meister-gegenwege/site.mts)
verwendet `meister-pilot-9-3-v1-3` aus `vorprobe-2` auf dem
Meister-Stand `01fd03b4bc`. Er prüft vor der Ausführung die drei
Angebote, Bindungen und Preise gegen die gespeicherte Wahl. Der
Kontrolllauf bestätigt erstmals auch den Einbau in r1 und reproduziert
den früheren Endhash `fnv1a:e8253f1d`. Im Gegenlauf erhält der Planer
bei 138 einmalig das Wechselsignal für den angebotenen neuen Ort.
Das ursprüngliche Urteil mit drei Spitzenwerten von −3 bleibt separat
erhalten. Danach entscheiden beide Bots frei. Der Endhash des Gegenlaufs
ist `fnv1a:c3ec6f6b`.

Ausgangsdecks, verdeckte Reihenfolge, Zufallsbelege, frühere Befehle,
Sichten, Eingaben und Angebote stimmen bis zur Wahl überein. Beide
Replays und die Zuordnung der Kosten zum ausgeführten Befehl sind
bestätigt. Eine absichtlich falsche Zuordnung zum Grundgeld wird
zurückgewiesen. Die Probe zählt separat von 9.3 und 9.4.

Die Belege liegen privat unter
`docs/Berichte/Projekt-Meister/Gegenwege/ort-3-138-1/`. Der folgende
Befehl prüft die gespeicherten Spiele einschließlich der Fortsetzungen.
Bei einer Wiederholung mit einem freien Ordnernamen zuerst `control`
und nach bestätigter Kontrolle einmal `switch` aufrufen.

```powershell
node --import tsx scripts/meister-gegenwege/site.mts check ort-3-138-1
```

## Finanzierung von Corporate War

**Der Verlust war bei Befehl 213 vermeidbar.** Beide anderen Angebote
des Maestro Bots (H) brachten dieselbe Agenda `c2iu` im nächsten
Corp-Zug zur Wertung mit mindestens zwölf Credits.
Bei Befehl 228 hätte ein Aufschub den Runner unmittelbar
gewinnen lassen.

Ausgangspunkt ist ausschließlich der Verlauf mit *Wall of Ice* vor dem
neuen Fort aus der [Ortsprobe](#ortsprobe-3138). Die frühere Wahl bei
138 bleibt in allen folgenden Versuchen gleich. Die 25 Credits aus
der ursprünglichen Partie mit anderem Einbauort und *Project Consultants*
sind ein eigener Fall.

| Wahl bei 213 mit 15 Credits und zwei Klicks | Freie Fortsetzung bis zur ersten Wertung | Credits vor und nach Wertung | Endstand Corp zu Runner |
| --- | --- | --- | --- |
| *Filter* vor r2 für 1 Credit, ursprüngliche Wahl | *Corporate War* bei 214 nach r2. Alle drei Marker im nächsten Zug. | 11 → 0 bei 228 | 3 zu 8 |
| *Corporate War* sofort nach r1 | Ein Marker bei 214, zwei im nächsten Zug. Ein Klick bleibt. | 12 → 24 bei 224 | 8 zu 4 |
| Ein weiteres Mal Grundgeld | Der Bot wählt bei 214 selbst r1. Alle drei Marker im nächsten Zug. | 13 → 25 bei 225 | 9 zu 4 |

In allen drei Fällen bekam die Corp für diese Agenda drei Punkte.
In r1 musste sie *City Surveillance* aufgeben. Die dort bereits aktive
*Wall of Ice* brauchte keine weitere Zahlung. In beiden Gegenläufen
nahm der Runner im Zwischenzug Geld und griff nicht an. Beim Direkteinbau
blieb nach den Fortschrittskosten kein Puffer über zwölf. Der Geldweg
bot einen Credit Spielraum und verbrauchte im Wertungszug alle Klicks.
In der Partie mit Direkteinbau kostete eine **zweite**
*Corporate War* später die verbliebenen sieben Credits. Diese Wertung
beendete das Spiel mit dem achten Punkt.

### Wo die Finanzierung verloren ging

1. **212 · Ziel erreicht.** Die Corp lag 0 zu 4 zurück. Der Runner
   brauchte noch drei Punkte. Der Bot nahm gezielt Grundgeld für
   *Corporate War* in r1. Die 15 Credits deckten drei Marker zu je einem
   Credit und die zwölf Credits für die Auszahlung. Die Schutzprüfung
   für dieses Angebot verlangte keine zusätzliche Aktivierung.
2. **213 · Wechsel der Agenda.** Der Vergleich lieferte für die
   verschiedenen Vorhaben keine gemeinsame Bewertung
   (`different_projects`). Die Vorauswahl blieb bestehen. *Filter*
   sollte **Corporate Downsizing** in r2 schützen. Die Vorschau dieses
   Wegs enthielt als letzten Klick Grundgeld und endete bei 15 Credits
   mit beiden Agenden in HQ. Für den direkten Einbau in r1 zeigte die
   Vorschau bereits den ersten Marker und 14 verbleibende Credits.
3. **214 · Wechsel des Zwecks.** Der reguläre Wertungsplan für
   *Corporate War* in r2 verlangte 15 Credits zuzüglich 13 für eine
   mögliche Aktivierung der inneren Mauer. Er wurde zurückgestellt.
   Die [vorsorgliche Sicherung](../../../packages/ai/src/corp/score/agenda-safekeeping.ts)
   sah einen geringeren Zugriff als in HQ und erhielt Vorrang (P2).
   Sie [reserviert](../../../packages/ai/src/corp/score/score-protection-needs.ts)
   hier null Credits für die spätere Wertung. Dieser Einbau verdrängte
   das erwartete Grundgeld. Der Schutz wirkte. Der Runner scheiterte
   beim ersten Angriff schon am kostenlos aktivierten *Filter*. Die
   13 Credits für die Mauer wurden nie bezahlt.
4. **225 bis 228 · Wertung.** Drei Klicks und 14 Credits reichten für
   drei Marker. Selbst ohne weitere Verteidigungskosten blieben nur elf.
   Die [Finanzierung vor der Wertung](../../../packages/ai/src/corp/score/score-conditional-credit-funding.ts)
   erfordert einen verfügbaren Klick für den fehlenden Credit. Die
   Engine sagte elf auf null voraus und rechnete genau das ab.

**Gegenprobe bei 228.** Nur Werten und Zugende waren legal. Nach dem
vorgegebenen Zugende griff der Runner r2 an. *Krash* überwand *Filter*
für zwei Credits. Bei elf Credits war die Aktivierung der inneren
*Wall of Ice* für 13 ausgeschlossen. Der Corp blieb nur
`decline_rez`. Bei 236 stahl der Runner die Agenda und gewann 7 zu 0.
Diese Reaktion war im Versuch beobachtbar. Bei 213 konnte der Bot sie
nicht sicher vorhersehen.

### Konsequenz für Meister

Der Planer kannte die Schwelle und hatte einen finanzierten Weg im
Angebot. Bei der nächsten Untersuchung sollte der freie Planvergleich
für jede Agenda und jedes Fort zeigen, ob nach einem Wechsel noch genug
Geld und Klicks für die Auszahlung bleiben. Die Kosten einer möglichen
Verteidigung sind getrennt auszuweisen. Den erwarteten letzten Klick
mit dem tatsächlichen nächsten Plan abgleichen. Als Gegenfälle dienen
die sofort nötige Sicherung bei Verlustgefahr und die eigene siegbringende
Wertung. Ein pauschaler Mindestbestand von zwölf würde beide Fälle
gefährden. Die zwei Siege aus einer Stellung begründen keine allgemeine
Stärkeaussage oder Änderung der Gewichte.

### Nachweis der Finanzierungsprobe

Der [private Versuch](../../../scripts/meister-gegenwege/war.mts)
verwendet `ort-3-138-1/switch.json` auf dem Stand `b43920dfa7`.
Die Kontrolle bestätigt alle 229 Befehle bis einschließlich Wertung mit
dem Zustand `fnv1a:6e8eb6d9`. Für den Aufschub verwendet sie die Kopie
unmittelbar davor und den freien Runner im selben Spiel. Dessen Sieg
endet mit `fnv1a:70b24196`. Beide frühen Gegenläufe bestätigen den
Verlauf bis 212, den Zustand und die Eingabe bei 213 sowie alle drei
Angebotsbindungen. Nur bei 213 wählt ein privater Auswerter einmal das
jeweilige Angebot. Seine Markierungen 0 und 1 dienen nur der Auswahl.
Danach entscheiden beide Bots frei. Die Endzustände sind
`fnv1a:8649832d` für den Direkteinbau und `fnv1a:440bfac9` für
Grundgeld. Alle vier Replays stimmen.

Die lokalen Daten liegen unter
`docs/Berichte/Projekt-Meister/Gegenwege/corporate-war-3-138/`.
Für eine Wiederholung eine gemeinsame freie Nummer wählen und zuerst
die Kontrolle ausführen. Die dokumentierten Läufe tragen die Nummer 4.

```powershell
node --import tsx scripts/meister-gegenwege/war.mts probe-5
node --import tsx scripts/meister-gegenwege/war.mts r1-5
node --import tsx scripts/meister-gegenwege/war.mts credit-5
```
