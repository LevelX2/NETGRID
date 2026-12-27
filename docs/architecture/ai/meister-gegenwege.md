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
