# Wie die Corporation ihre Strategie wählt – Befunde aus dem Simulator

Die aktuelle [Projektplanung von Meister](projekt-meister.md) ordnet
die folgenden Versuche ein. Für das heutige Verhalten gelten die
[Planverträge der Corporation](corp-plan-contracts.md).

Stand 14.12.2026 · Phasen 2b bis 2f der [Umsetzungsstrategie](learned-evaluation.md#2-pilotserie) ·
Erstanalyse `80461bccc835ebea5db96f9c7d5b5564bb936716` · Versuche 2e `a0c54347c` und `f15039238`

**Befund vom 15.12.2026.** Die
[gemeinsame Planwahl](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
führt die Beiträge der zehn Module im Simulator zusammen. Die
[Auswertung der 40 Starts](learned-evaluation.md#ergebnis-des-ersten-großen-schritts)
und der [freie Vergleich der deterministischen Regel](learned-evaluation.md#ergebnis-des-zweiten-großen-schritts)
bestimmen die Referenz für Trainingspaare. Die folgenden Einzelbefunde beziehen sich
jeweils auf den untersuchten Stand.

**Ausgangsfrage.** Zuerst untersuchen, wofür die Corp ihre nächsten knappen
Klicks, Credits und ICE einsetzt. Sie kann ein Fort zur Wertung vorbereiten
und sich zugleich fragen, ob F&E zuerst Schutz braucht. Beides passt zu
derselben langfristigen Deckstrategie. Ein Modell, das nur zwischen
`remote_scoring` und `fast_advance` umschaltet, verfehlt solche Entscheidungen.

Der erste Vergleich gilt **Schutz einer gefährdeten Zentrale gegen Ausbau
eines finanzierbaren Wertungsforts**. Ziel ist eine begrenzte Priorität mit
prüfbarem Anlass, Ressourcenbedarf und Endbedingung. Die Befunde beziehen
sich auf den oben genannten Analysestand. Phase 2c ergänzt die
[statische Vorbereitung](#automatische-vorbereitung-im-simulator) und die
[Beobachtung während der Partie](#absicht-und-plan-im-simulator).
Die produktiven Änderungen in 2d.5 betreffen die
[Fristprüfung im Zugplaner](#fristprüfung-im-zugplaner), die
[Wahl zwischen HQ und F&E](#hq-und-fe-in-der-gemeinsamen-zugplanung)
und die [Bindung von Geldaktionen](#geld-für-die-zweite-zentrale-oder-die-wertung).
Die [Prüfung der acht Starts](#erneute-prüfung-der-acht-starts) auf
`0261c7b27` ergänzt die Schutzwahl und die Finanzierung über mehrere Projekte.

Der private [Vergleich von Finanzierung und Einbau](#finanzierung-oder-einbau)
auf `f15039238` untersucht erstmals die Folgen einer geänderten
Bewertung in natürlich entstandenen Partien bis zum Spielende.

## Vom Deck bis zur Aktion

| Zeitpunkt | Was die KI ermittelt | Grenze |
| --- | --- | --- |
| Eigene Liste | [Deckkontext](../../../packages/ai/src/deck-doctrine-runtime-context.ts) und [Strategieprofil](../../../packages/ai/src/deck-doctrine-strategy.ts) gewichten Kartenrollen, tragende Karten und Unterstützung. Sie weisen Lücken und Sperren aus. Unter den produktiven Linien werden bis zu drei primäre ab 45 und fünf weitere ab 30 Punkten ausgewählt, jeweils einschließlich Gleichständen am Grenzwert. | Das sind Auswahlgrenzen nach der fachlichen Zulassung. Ein hoher Wert beweist keinen ausführbaren Plan. Die zusätzliche V2-Diagnose besitzt keine Entscheidungshoheit. |
| Kartenkombinationen | [buildCorpDeckPlaybook](../../../packages/ai/src/corp-deck-playbook.ts) zählt passende Kopien und ergänzt bei exakter Bindung geprüfte Präferenzen. Sie wirken u. a. bei [Starthand](../../../packages/ai/src/deck-opening-hand.ts), [Verteidigung](../../../packages/ai/src/corp/defense/defense-discovery.ts) und [Markentransfer](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts). | Der [Entscheidungsinput](../../../packages/ai/src/runtime/ai-decision-input.ts) baut den Deckkontext im Entscheidungsablauf auf. `currentCorpPlaybook` ermittelt ihn bei Bedarf für die jeweilige Entscheidung. Es gibt noch keinen vollständigen Katalog bedingter Pläne vor Spielbeginn. |
| Aktuelle Lage | [Deckfähigkeiten](../../../packages/ai/src/deck-capabilities.ts) beziehen Sicht und legale Angebote ein. [buildStrategicRuntimeContext](../../../packages/ai/src/runtime/strategic-runtime-context.ts) trennt gesperrte von produktiven Kandidaten. Zum Deckwert kommen Rollenbereitschaft, Zielgelegenheit, Reserve und Rang im Deckprofil. Unerreichbare Wertungslinien können ausscheiden. | Bei Verteidigung und ICE-Belastung nennt `corpTargetVector` die sichtbare ICE-Zahl. Das entscheidet noch nicht, welches Fort das nächste ICE braucht. Die Spitze der Rangliste ist ein Vorschlag. |
| Bindung über mehrere Entscheidungen | [buildStrategicIntentState](../../../packages/ai/src/strategic-intent-state.ts) gleicht den Vorschlag mit der [gespeicherten Absicht](../../../packages/ai/src/strategic-intent-memory.ts) ab. Mindestbindung, Wechselabstand, ausdrückliche Neubewertung und Ungültigkeit sind getrennte Fälle. Der [Live-Ablauf](../../../packages/ai/src/runtime/plan-first-live-runtime.ts) merkt sich die Absicht. | Die bestehende Linie kann trotz einer neuen Rangfolge bleiben. Der Verlust der Tragfähigkeit oder eine harte Sperre kann einen Wechsel auslösen. Eine kurzfristig vorrangige Aktion kann die langfristige Absicht erhalten. |
| Fachliche Planung | [buildCorpDomain](../../../packages/ai/src/runtime/plan-first/corp.ts) ermittelt zunächst Verteidigungsbedarf und Zentralenzuteilung. Die direkte Wertungsplanung erhält diese Zuteilung. Es folgen u. a. der Abgleich der Projekte, ihrer Ressourcen und der Unterstützung durch Wirtschaft und Handmanagement. | Der [Planer](planning-architecture.md) vergleicht konkrete Vorhaben. Eine strategische Linie im `StrategicStrategyPortfolio` ist noch keine Instanz im `PlanPortfolio`. Ein später Bonus kann einen zuvor ausgeschlossenen Plan nicht erreichen. |

### Wo die Strategie heute wirkt

- [Corp-Absicht](../../../packages/ai/src/corp-strategic-intent.ts) und
  [Remote-Profil](../../../packages/ai/src/remote-doctrine-profile.ts)
  verdichten Deck und Situation. Konkrete Nutzer sind etwa die
  [Bluffplanung](../../../packages/ai/src/corp/ambush/corp-ambush-plan-signals.ts)
  und die [Planung des Wertungsforts](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts).
  Letztere prüft Eröffnung, Eignung und die unterstützten Wertungsprojekte.
  [Score](../../../packages/ai/src/corp/score/score-plan-module.ts) prüft
  für bestimmte Vorhaben über `genericScoreMaterialIntentFit` die Passung
  zur Absicht. Diese einzelnen Verwendungen belegen keine einheitliche
  Abwägung zwischen allen Ressourcenbedarfen.
- Die [Corp-Erinnerung](../../../packages/ai/src/belief-state.ts) hält
  beobachtete Runner-Aktivitäten, Druckschätzungen und dem Runner bekannte
  Corp-Karten auseinander. Die [Zentralenverteidigung](../../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts)
  nutzt bereits eigene Bestandsdaten, aktuelle Zugriffsangaben der Engine
  und jüngsten Run- und Zugriffsdruck je Zentrale. Der mögliche Schaden
  **bei** einem Zugriff ist eine andere Größe als dessen Wahrscheinlichkeit.
  Das Strategieportfolio erhält keinen vollständigen gegnerischen Deckplan.
- Der [öffentliche Auslöser für die Neubewertung](../../../packages/ai/src/runtime/strategic-intent-live-revalidation.ts)
  liefert im geprüften Eingabepfad ausdrücklich `phase_change` beim aktuell
  bestätigten Abschluss des Mulligans. `new_information`, `plan_completed`
  und `plan_invalidated` sind im Zustandsvertrag vorgesehen. Der Auslöser
  leitet sie aus späteren Zugriffen oder abgeschlossenen Plänen derzeit
  nicht ab. Das schränkt einen freiwilligen Wechsel der längerfristigen
  Linie ein. Die einzelnen Planmodule reagieren weiterhin auf die Lage.
- Bei der [Agendaplanung](../../../packages/ai/src/corp/score/corp-agenda-turn-planning.ts)
  braucht eine direkte Linie eine konkrete Agenda und den passenden
  Finanzierungs- oder Eröffnungsnachweis. Zur geschützten Vorbereitung gehört
  ein gebundener Anbieter für den Schutzbedarf. Die Legalität zweier
  Installationen allein sagt darüber zu wenig aus.

## Messung an den vier Pilotdecks

Die vier eingefrorenen Unlimited-Listen und vier private Kopien mit denselben
Karten und Namen wurden validiert und über die Simulationsbindung ausgewertet.
Die Kopien erhielten eigene Quell- und Snapshot-IDs. Bei allen vier blieben
sämtliche gemessenen Strategiewerte, Sperren, Lücken, primären und sekundären
Linien sowie die beiden automatischen Kombinationen gleich. Rollen- und
Vollständigkeitsstatus waren jeweils `partial`. Der Befund gilt für diese
Profil- und Playbook-Funktionen. Er garantiert keine identische Spielweise.

| Deck | Karten / ICE | Primäre Linien in Reihenfolge | Kurze Agenden / Mietkauf / Transferquellen | Automatisch erkannte Kombination |
| --- | --- | --- | --- | --- |
| C1 · The Toughest-Walls Fortress | 45 / 13 | Wertungsfort, beschleunigtes Werten, Recycling | 0 / 0 / 0 | keine der beiden |
| C2 · Ivory Bastion | 52 / 18 | teure Runs durch ICE, Wertungsfort, Einkommen aus Assets | 0 / 0 / 0 | keine der beiden |
| C3 · Panzer Division | 45 / 14 | Wertungsfort, beschleunigtes Werten | 9 / 14 / 4 | beide |
| C4 · Universal Fast Advance | 45 / 12 | beschleunigtes Werten, Wertungsfort, frühes Werten | 8 / 0 / 2 | Markentransfer |

Gezählt werden Kopien. Für `financed` verlangt die Funktion die Linie
`corp.remote_scoring`, ICE, Mietkauf und eine Agenda mit ein bis drei
Fortschritten. Für `banking` verlangt sie `corp.fast_advance`, eine
Transferquelle und eine solche Agenda. Andere Finanzierungsformen bleiben
möglich. C1 ist dafür ein guter Prüffall. Die im Leitfaden beschriebene
Unterstützung teurer Mauern fällt nicht unter dieses Mietkaufmerkmal.

In diesem [Playbook](corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer)
haben Panzer Division und Geplanter Verschleiß hinterlegte Präferenzen. Die
zweite Liste ist vom Pilot ausgeschlossen. Nur bei C3 änderte die private
Kopie zusätzlich zur Herkunft sechs Felder. Die Eröffnung wurde ausgewogen
statt geschützt, die Grenze für offen liegende Marken sank von zwei auf null.
Die Präferenzen für Wiederverwendung des finanzierten Forts, Wettlauf nach
freiem Durchgang, Einkommensagenda und Vermeidung ungedeckten Abwurfs entfielen.

**Gegenprobe mit veränderter Liste.** Bei gleicher C3-Quell-ID wurden 0, 1,
13 und 14 der 14 Mietkaufoperationen (Karte 109) durch eine andere Operation
(Karte 105) ersetzt. Alle vier Listen sind für den Versuch gültig, mit
identischer Kartentypverteilung. Schon ein Austausch löste die Bindung an
die geprüfte Liste. Bei 14, 13 und einer verbleibenden Kopie blieb
`financed` wahr, bei null entfiel es. `banking` blieb wahr. Die beiden
Deckwerte blieben in allen vier Fällen bei 83 und 74. Eine nützliche
Erweiterung muss daher **Vorhandensein, Häufigkeit und aktuelle Verfügbarkeit**
eines Werkzeugs getrennt beschreiben. Über die Spielstärke der Varianten
sagt diese Prüfung nichts aus.

## Was die acht Verläufe zeigen

Für die acht Partien 1168 bis 1175 wurden die 1.659 gespeicherten Befehle
mit dem oben genannten Stand angewandt. Ereignistyp, Hash nach jedem Schritt
und Endhash stimmten. An den **474** bestätigten regulären Corp-Fenstern
wurde vor der jeweiligen Aktion ausschließlich aus eigenem Deck, Corp-Sicht
und legalen Aktionen die heutige Rangliste mit `buildStrategicRuntimeContext`
neu berechnet. Die ausgeführten Module stammen getrennt aus dem alten
Messlauf `38df86e2e`. Es wurden weder neue Züge gewählt noch frühere
Planungsspeicher rekonstruiert.

| Start | Paarung | Erste Fenster je Zug | Alle Hauptfenster | Heutige Spitzenplätze über alle Fenster | Wechsel der Spitze zwischen aufeinanderfolgenden ersten Fenstern |
| --- | --- | ---: | ---: | --- | ---: |
| 1 | C1 / R1 | 8 | 32 | 32 Wertungsfort | 0 |
| 2 | C2 / R2 | 25 | 103 | 65 ICE, 23 Assets, 15 Wertungsfort | 10 |
| 3 | C3 / R3 | 14 | 46 | 46 Wertungsfort | 0 |
| 4 | C4 / R4 | 14 | 57 | 57 beschleunigtes Werten | 0 |
| 5 | C1 / R2 | 26 | 105 | 90 Wertungsfort, 15 Recycling | 4 |
| 6 | C2 / R3 | 9 | 36 | 19 ICE, 17 Assets | 3 |
| 7 | C3 / R4 | 6 | 23 | 23 Wertungsfort | 0 |
| 8 | C4 / R1 | 17 | 72 | 72 beschleunigtes Werten | 0 |

Jedes Fenster hatte mindestens zwei produktive Kandidaten. In 69 waren
es zwei, in 129 drei und in 276 fünf. Bei den 119 ersten Fenstern führte
51-mal das Wertungsfort. Die damalige erste Aktion gehörte in diesen
51 Fällen 20-mal zur Wirtschaft, 17-mal zur Wertung, zwölfmal zur
Verteidigung und zweimal zum Handmanagement. Diese Verteilung allein
belegt weder Unterstützung noch einen Konflikt mit der führenden Linie.

**Beispiel 1172, Aktionsnummern ab eins.** Vor den Aktionen 300, 301 und
310 ergibt die heutige Rechnung für C1 dieselbe Rangfolge mit 93 Punkten
für das Wertungsfort vor 89 für Recycling. Gespielt wurden nacheinander
Geldbeschaffung (acht auf zwölf Credits), ICE und im nächsten eigenen Zug
die Agenda. Die Wertung folgte mit Aktion 331. Eine Aktion vom Typ
„Geld nehmen“ als Wechsel zur Wirtschaftsstrategie zu etikettieren wäre
unbegründet. Wir brauchen die Verbindung zwischen Mittelbedarf und Zweck.

**Grenze des Befunds.** Bei C2 lohnt sich die Prüfung, ob eine wechselnde
Rangfolge sinnvoll stabilisiert wird. Bei C3 und C4 interessiert vor allem,
ob die Prioritäten *unterhalb* der stabilen Linie auf den Gegner reagieren.
Die acht Verläufe trennen Deck, Gegner und Kartenfolge nicht kausal. Weder
die damalige Absicht noch ihre Wechsel oder der bessere alternative Verlauf
lassen sich daraus ablesen.

## Deckvorbereitung

Zielbild für die Erweiterung von Deckprofil und Playbook im Simulator.
Für jede gültige, KI-unterstützte Liste **vor Starthand und Mulligan**
einmal aus den eigenen Karten ableiten, welche Spielweisen das Deck trägt.
Private und mitgelieferte Listen durchlaufen denselben Weg.
Die Vorbereitung wird an Deckinhalt, Karten- und Regelstand, Rollenquellen
und Auswertungsfassung gebunden. Geprüfte Hinweise bleiben separat an
Quell-ID und Listenfingerabdruck gebunden. Eine veränderte Liste wird neu
ausgewertet. Keine Ableitung der Spielweise aus Deckname oder Leitfadentext.

| Baustein je möglicher Spielweise | Beispiel für C3 |
| --- | --- |
| Ziel und belegte Mittel | Kurze Agenda im geschützten Fort werten. ICE, Mietkauf, kurze Agenden und Transferquellen mit Stückzahlen führen. Alternative Wege separat angeben. |
| Bedingungen und Kosten | Passende Werkzeuge gemeinsam verfügbar, legaler Ort, Kosten für Installation, Rez, Folgeraten und Fortschritte. Vorab nur Kostenregeln und Abhängigkeiten, im Spiel aktuelle Angebote und Reserven. |
| Engpass und Konkurrenz | Dasselbe ICE und dieselben freien Credits können auch F&E schützen. Ein reserviertes Mittel darf nur einmal verplant werden. Zweckgebundene Credits getrennt halten. |
| Reaktion auf Beobachtung | Bei belegtem Mehrfachzugriff und relevantem Risiko für F&E den Zentralenschutz prüfen. Bei schwachem Angriff und tragfähiger Reserve den vorhandenen Wertungsort weiterverwenden. |
| Halten, Ende und Alternative | Bis zur Wertung oder erneuten Prüfung bei verändertem Zugriff, nutzlosem ICE oder Finanzierungslücke. Dann belegte andere Linie prüfen, etwa tatsächlich verfügbaren Markentransfer. |
| Herkunft und Lücken | Kartenfunktion, Häufigkeit, benötigte Partner, Unterstützungslücke, Sperrgrund und optionaler geprüfter Vorrang getrennt ausweisen. |

Statische Verfügbarkeit beschreibt Redundanz und Abhängigkeiten. Laufend
kommen eigene Hand, verbrauchte und gebundene Mittel, installierte Karten,
aktuelle Kosten und erreichbare Schritte hinzu. Auch bei Mischdecks mehrere
belegte Wege offenhalten. Für eine gültige Liste ohne tragende Speziallinie
den fehlenden Anker ausweisen und die regulären belegten Grundpläne prüfen.
Widersprüchliche Pflichtdaten sperren die Messung. Ein unvollständig
erkannter Karteneffekt ist kein Beweis, dass die Karte diese Rolle nicht hat.

### Automatische Vorbereitung im Simulator

Im Einstieg `@netgrid/ai/simulation` nimmt
[prepareCorpDeck](../../../packages/ai/src/simulation/corp-deck-preparation.ts)
einen unveränderlichen eigenen `DeckSnapshot` und das gewählte Regelformat
entgegen. Ein selbst erstelltes Deck wird dazu mit `createDeckSnapshot`
aus der Editorliste eingefroren. Es braucht keinen Katalogeintrag.
Die Prüfung auf Seite, Format, Inhalt, Hash und KI-Unterstützung ist
dieselbe wie bei der Simulation. Ein veralteter oder widersprüchlicher
Snapshot stoppt die Vorbereitung.

Der [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts)
berechnet das Ergebnis bei gesetztem `corpDeckPreparationCapture` genau
einmal vor `createGame`. Die Option verlangt `deckSnapshots.corp`. Der
Setfilter der Studie gilt für beide vollständigen Listen. Die Vorbereitung
erhält ausschließlich die eigene Liste. Nach der Replayprüfung bekommt der
lokale Aufrufer das Ergebnis mit Match-ID und Endhash. Sie kann allein oder
zusammen mit der bisherigen Studienerfassung laufen. Kein Teil davon wird
in die Entscheidungsinputs, den normalen Bericht oder das Replay übernommen.

`corp-deck-preparation-v1` trennt drei Bereiche.

- `binding` bindet Deckhash, Kartenpool, Format- und Regelstand, Karten-
  und Strategieversion sowie Rollenquellen. Die Serienkennung und den
  Quellcommit muss der Versuchsaufrufer zusätzlich festhalten.
- `automatic` enthält die produktiven und gesperrten Strategien mit
  Belegzahlen, Unterstützungslücken, Rollenstatus und den
  [Kartenwerkzeugen](../../../packages/ai/src/simulation/corp-deck-tools.ts).
  Die Diagnose enthält Kartenkennungen und Fingerabdrücke zur Nachprüfung.
  Sie darf nicht als vollständiger Modellinput verwendet werden.
- `reviewed` enthält ausschließlich gesondert an die geprüfte Quellliste
  gebundene Präferenzen. Bei einer privaten Kopie bleibt der Wert `null`.

Die erste Fassung untersucht Zentralenschutz, geschütztes Werten,
Mietkauf, Markentransfer, Beschleunigung durch Aktionen oder Fortschritte,
Finanzierung und Nachziehen.
Je Verwendung führt `needs` die Quellen je benötigter Gruppe. Eine Kopie
zählt pro Gruppe einmal. `minCopies` und `scarce` nennen die kleinste
Stückzahl und alle gleich knappen Gruppen. Bei null nennt `missing` die
Lücke. `sharedTools` zeigt mögliche Mehrfachverwendungen. `otherScoreRoutes`
führt weitere Wertungswege mit vorhandenen Kartengruppen. `budget` und
`reconsider` benennen die später zu prüfenden Kosten und Lageänderungen.

Die Werte beschreiben Material in der Liste. Für C1 passen zehn der
13 ICE zu dem untersuchten Mauerrabatt. Bei C3 wird nach dem Austausch
von 13 der 14 Mietkaufkarten die letzte Kopie als Engpass sichtbar. Ein
Markenspeicher kann zugleich Geldquelle sein. C4 besitzt zwölf Kopien
mit den erfassten Effekten für zusätzliche Aktionen oder Fortschritte.
Eine kleine Stückzahl ist keine Ziehwahrscheinlichkeit. Die tatsächliche
Nutzbarkeit hängt von Hand, Ort, Kosten, Fristen und Gegner ab. Auch bei
`hasStrategyAnchor = false` bleiben die erkannten Werkzeuge sichtbar.
Fehlende Spezialkarten schließen normale Grundaktionen wie Ziehen nicht aus.

Die [Regressionen](../../../packages/ai/src/simulation/corp-deck-preparation.test.ts)
prüfen private Kopien, geänderte Listen, ein eigenes Mischdeck, ein Deck ohne
strategischen Anker, ungültige Bindungen und den Abgleich zweier technischer
Starts mit und ohne Erfassung. Sie messen keine Spielstärke.

### Absicht und Plan im Simulator

Der private Aufruf mit `corpStrategyCapture` umfasst die eigene
Deckvorbereitung und die bisherige Stellungs- und Agendamessung. Der
[Recorder](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
liefert `corp-strategy-v8` nach Prüfung der Aktionen und des Replays.
Deck- und Zustandskennungen dienen der Zuordnung. Diagnose und Verlauf
gehören weder in die Modellmerkmale noch in die normale Spielausgabe.

1. **Was hat sich verändert?** Zu jedem regulären Corp-Hauptfenster sind
   Deckbestand und aktuelle Hand je Werkzeuggruppe, sichtbare Runner-Karten,
   Run- und Zugriffsereignisse sowie Druckschätzungen als Zahlen verfügbar.
   Die Anzahl der Ereignisse kann von der Zahl der Runs abweichen. Schon
   ein anderes Runner-Guthaben kann den geschätzten Druck verändern. Eine
   geänderte Schätzung belegt daher keinen weiteren Zugriff. Die Messung
   übernimmt die bisherige Sicht der Corp samt fehlenden Beobachtungen.
2. **Bleibt die Absicht bestehen?** Die [Rangfolge](../../../packages/ai/src/runtime/corp-ranking-probe.ts)
   stammt aus demselben Durchlauf unmittelbar vor der Bindung. Sie enthält
   die vom Portfolio gelieferten Kandidaten und Sperren. Die vorherige
   Linie, Mindestdauer, Wechselabstand, aktive Linie und Begründung machen
   einen Wechsel vom bloßen Wechsel des Favoriten unterscheidbar. Die
   [explizite Neubewertung](../../../packages/ai/src/runtime/strategic-intent-live-revalidation.ts)
   aus öffentlichen Ereignissen reagiert gegenwärtig auf den abgeschlossenen
   Mulligan. Daneben kann die Bindung etwa bei Verlust der Tragfähigkeit
   enden. Reaktionen mit Auslöser oder geänderter Linie sind unter
   `transitions` erkennbar.
3. **Welche Mittel werden zugeteilt?** Die [Planung](../../../packages/ai/src/plans/corp-strategy-probe.ts)
   meldet legale ICE-Ziele, Zentralengefahr und Zuteilung, direkte,
   abgeglichene und verbleibende Wertungsvorhaben sowie die aktuelle
   Schutzfinanzierung. Ausgewählte frühe Filter nennen die betroffene
   Aktion und den Grund. Bei `no_install_projection` fehlt die unmittelbare
   Projektion. Ein stufenweiser Aufbau kann weiter möglich sein.
4. **Was wurde ausgeführt?** Der angewandte Schritt ist über Aktionsindex,
   Version und Zustandshash mit dem Agendafenster verbunden. Fortsetzung,
   beibehaltener erster Schritt, höhere Priorität, Zufallsauswahl, Zugende
   und Engine-Fenster sind getrennt erkennbar. `firstPlans` bezeichnet pro
   Zug die erste verbliebene Planung. `links` verknüpft die letzte bekannte
   Bindung mit der nächsten bestätigten Beobachtung und, falls vorhanden,
   dem Neuplanungsgrund. Ein fehlender Anschluss bleibt offen.

Der [erste Vergleich](../../../packages/ai/src/simulation/corp-ice-competition.ts)
verlangt ein und dieselbe ICE-Kopie für HQ oder F&E und ein bestimmtes
Wertungsvorhaben samt Schutzauftrag. Ein Ausweich-ICE, fehlende Mittel,
unterschiedliche Prioritäten und ein drittes gewähltes Vorhaben bleiben
unterscheidbar. Auch `comparable` bezeichnet nur einen Kandidaten für die
Prüfung. Ob eine andere Zuteilung die Planfolge ändern würde, ist offen.
Für die Reichweite zählen auch früh verdrängte Wege. Die Anzahl der
legalen Installationen, der Planungen oder der Paare in der letzten Suche
allein genügt dafür nicht.

Ein aktiver Schutzauftrag kann gerade deshalb ausführbar sein, weil die
Agenda noch auf Schutz wartet. `protectionEntries` trennt den belegten
Kartenbedarf, die Finanzierung des Schutzschritts, die Zulassung der
Agenda und die Filter für dieselbe ICE-Kopie vor den Zentralen. Kommen
beide Wege bis zur Suche, bleibt `protection_first` ein eigener Fall.
Erst eine spätere Beobachtung kann die Zulassung der Agenda bestätigen.

### Gemeinsame Planangebote

Im privaten Simulator verbindet [`corpPlanOffers`](../../../packages/ai/src/simulation/corp-plan-offers.ts)
die Beobachtungen des Fensters. Bei einem reinen Engine-Fenster ist
`planOffers` leer (`null`). Die Position eines Eintrags gilt nur innerhalb
des Fensters mit demselben Aktionsindex und derselben Zustandsversion.
Die Reihenfolge enthält keine Empfehlung.

- `offers` beschreibt Zweck und Meilenstein, Empfänger, Zielart,
  Deckbezug, Frist, ersten Schritt, Aufwand, Reserve, Risiko und offene
  Bedingungen. Ein unbekannter Betrag bleibt `null`. Beträge sind nach
  Zeitpunkt zu lesen. Die Kosten einer vollständigen Folge können den
  Kopf bereits enthalten. Die zweckgebundenen Einbau- und Rezcredits in
  `features` sind Teil des Guthabens. Erst die Ausführungsprüfung kann
  die Verwendbarkeit für einen konkreten Schritt bestätigen.
- `bindings` enthält die privaten Schlüssel zum Angebot am selben Index.
  Sie verbinden Karte, Server, Projekt, Elterninstanz, Bedarf und aktuelle
  legale Aktion. Ein passives Fort kann einen Auftrag haben, ohne selbst
  eine Aktion anzubieten. `competingUses` gruppiert mögliche gemeinsame
  Ansprüche einschließlich verschiedener Verwendungen einer ICE-Kopie.
- `trace` nennt die Herkunft und das Ergebnis der lokalen Vorauswahl.
  `retained` und `removed` beziehen sich nur auf die jeweilige Prüfung.
  `waiting` bezeichnet einen weiter bestehenden Bedarf mit belegtem
  Hindernis. `uncertified` nennt den fehlenden Nachweis für eine
  Schutzroute. Fehlen die Belege für eine Zuordnung, bleibt der Eintrag
  `unresolved`. Alle fünf Zustände bleiben sichtbar. Ein bereits behandelter
  Schutzauftrag kann die Schleife auch vor einem voll finanzierten
  weiteren Projekt beenden. Zulassung, Prioritätsgruppe, Zugrestsuche
  und Ausführung sind separat im Fenster nachzusehen.
- Die [Deckvorbereitung der Angebote](../../../packages/ai/src/simulation/corp-offer-deck.ts)
  steht einmal pro Serie von Fenstern in `offerDeck`. `deckGoals`
  verweist auf zu prüfende Werkzeuggruppen. Aufschluss über Verfügbarkeit
  geben `automatic.opportunities` mit fehlenden und knappen Werkzeugen
  sowie `hand` je Fenster. Ein Verweis allein bestätigt keine Fähigkeit.
  Geprüfte Standardvorgaben (`reviewed`) und optionale externe Hypothesen
  (`external`) bleiben getrennt.

Die optionale Angabe `corpStrategyAdvice` setzt `corpStrategyCapture`
voraus. Eine bereits geprüfte Analyse darf pro Hypothese ein Ziel und
einen dazugehörigen Prüfanlass aus dem vorhandenen Katalog nennen, etwa
Ratenfinanzierung und eine ungedeckte Folgezahlung. Vor der Partie prüft
der Simulator die Bindung an Deckhash, Regel-, Karten-, Format- und
Profilstand, die vorhandenen Werkzeuge und die zulässigen Felder.
Freitext, Aktionsvorgaben, doppelte Hypothesen und veraltete Bindungen
werden abgewiesen. Es gibt keinen externen Aufruf. Die Verantwortung für
die fachliche Prüfung der Hypothese liegt vor der Übergabe.

**Grenze für späteres Lernen.** Diese Messung beschreibt die heutige
Verarbeitung in mehreren Schritten. Auch eine erst nach der Ortswahl
entstandene Finanzierung hat einen eigenen Eintrag. Den Gesamtbestand
als gleichzeitige Auswahlliste zu verwenden würde diese frühere Wahl
verraten. Für einen konkreten Vergleich sind beide Angebote vor derselben
Festlegung zu belegen. Private Schlüssel, Diagnose, Gewinner und späterer
Verlauf bleiben außerhalb des Bewertungseingangs. Die
Wertepaare aus `corp-allocation-v2` beziehen die Frist der konkreten
Agendainstallation ein.

Die [Tests](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
prüfen unter anderem verborgene und sichtbare Änderungen beim Runner,
die Planbindung und identische Ausführung mit und ohne Erfassung.

#### Erneute Prüfung der acht Starts

Der [private Abgleich](../../../packages/ai/src/simulation/corp-allocation-audit.ts)
verknüpft die vorab erhobenen Schutzwege mit dem ersten Ausschluss,
der Zugrestsuche, dem tatsächlich angewandten Auftrag und den in den
folgenden Corp-Fenstern bestätigten Aktionen. `end` kennzeichnet das Ende
der betrachteten Bindung. `scoredAt` und `horizonComplete` dokumentieren
getrennt, ob die Agenda bis zum Ende des nächsten eigenen Zugs gewertet
und der ganze Zeitraum beobachtet wurde. Eine Neuplanung kann dasselbe
Ziel weiterverfolgen. Die späteren Informationen stehen der Bewertung
nicht zur Verfügung.

Bei **474 Hauptfenstern** in acht Partien fanden sich neun Fenster mit
einer einzeln bezahlbaren, wirksamen Antwort vor einer bedrohten Zentrale.
Sieben enthielten mindestens einen bezahlbaren vollständigen Schutzweg
für ein Wertungsvorhaben. Nur einmal überschnitten sich die Ansprüche
an dieselbe ICE-Kopie. Unter 283 überprüften Einbauwegen für
Wertungsschutz erreichten acht das Schutzziel, 13 kamen ihm näher,
107 blieben ohne Fortschritt und 155 hatten keine vollständige Prognose.
Die letzte Gruppe enthält unter anderem 55 Fälle, in denen der
[belegte Geldstand nach dem Rez](../../../packages/ai/src/runtime/corp-funded-score-protection.ts)
keine zusätzliche Wertungsreserve abdeckt. Die bloße Differenz zu einem
höheren Guthaben beweist keine gleichbleibende Schutzwirkung.

**Wie oft entscheidet der neue Vergleich?** In 23 Hauptfenstern liegen
ein Schutzauftrag und allgemeine Verteidigung gemeinsam vor. Neunmal
entscheiden die Prioritäten und einmal die finanzierte Eröffnung.
Die übrigen 13 Vergleiche erreichen die gewöhnliche P4-Präferenz.
Neunmal stehen zwei Einbauten an einem neuen Fort zur Wahl, zweimal
Nachziehen und Einbau, zweimal ist nur die Ziehaktion sichtbar. Keiner
dieser 13 Fälle bietet die geforderte Konkurrenz um dasselbe ICE für
eine gefährdete Zentrale und eine bezahlbare Wertung. Ein Vergleich
im Planer kann außerdem durch einen dritten Auftrag verdrängt werden.

**Start 8, Universal Fast Advance gegen Ice Destruction Runner.**
Bei Aktionsindex 3 sind mit fünf Credits und drei Klicks der Datenwall
vor HQ, vor F&E oder vor einem neuen Wertungsfort für Superserum einzeln
tragfähig. Alle drei Einbauten kosten einen Klick. Der Rez kostet einen
Credit, die drei Entwicklungen je einen weiteren. Es gibt eine zweite
ICE-Karte in HQ. Der Schneewall hat zu diesem Zeitpunkt keinen belegten
gleichwertigen Schutzeffekt.

1. [Die gemeinsame Planung](../../../packages/ai/src/plans/corp-protection-allocation.ts)
   erhält die Zentralenzuteilung, die verfügbaren Einbauten und den
   ersten ausführbaren Schutzauftrag. F&E hat den höheren erwarteten
   Verlust mit 6/13 Agendapunkten gegenüber 1/3 im HQ. Die Planung prüft
   zunächst, ob das Ziel überhaupt bedient werden kann. Beide bezahlbaren
   Einbauten bleiben in `band.decision.centrals` sichtbar. Die erste
   Begrenzung für HQ heißt `central_preselection`.
2. Der Datenwall vor F&E gehört zur Verteidigung P3. Die Eröffnung erlaubt
   hier den Schutz des Wertungsprojekts P4 (`funded_opening`). Der Einbau
   unterbindet den Zugriff in der Projektion, wahrt die Reserven und lässt
   die Agendainstallation noch im selben Zug zu. Danach bleibt ein Klick
   für die drei Entwicklungen. Im nächsten Zug sind drei weitere möglich.
   Weder akute noch terminale Gefahr verdrängt diese Ausnahme.
   Der [Test](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
   prüft an denselben Angeboten die Fristgrenze, fehlende Finanzierung,
   akute Gefahr und eine dringende P2-Antwort einzeln.
3. Das Verteidigungsmodul bindet die gewählte Route an den Auftrag. Die
   spätere Zugrestsuche bekommt nur diese Verwendung des Datenwalls.
   Bei allgemeinem Schutz können dagegen beide Zentralen weiter
   konkurrieren. Die Auswahl der konkreten ICE-Kopie je Fort, die
   Prüfung von Ziehen und die fachliche Reihenfolge mehrerer
   schutzbedürftiger Agenden verbleiben im Modul.

**Gegenprobe auf `0261c7b27`.** Einmal die Sonderregel nur vor Index 3
aussetzen. Im zweiten Versuch zusätzlich bei gleichrangigen P3-Wegen
HQ bevorzugen. Alle Wege gehen über die regulären Planer, die legalen
Aktionen und die Engine. Ab dem zweiten Klick gelten wieder alle
bisherigen Regeln. Die Ergebniszahlen nennen die Corp zuerst.

| Erster Einbau des Datenwalls | Folge im Eröffnungszug | Superserum | Ende |
| --- | --- | --- | --- |
| Neues Wertungsfort | Schneewall vor F&E, Superserum ins Fort | Erster Angriff gestoppt, Wertung an Index 23 im nächsten eigenen Zug | 7 zu 5 |
| F&E | Schneewall vor HQ, Superserum ins ungeschützte Fort | Der Runner stiehlt die Agenda an Index 18 | 7 zu 4 |
| HQ | Schneewall vor F&E, Niederlassung Chicago ins neue Fort | Erst an Index 41 installiert, an Index 51 gestohlen | 8 zu 3 |

Die Eröffnung schützt das konkrete Zwei-Punkte-Ziel. Der Endstand allein
verrät diesen Unterschied nicht. Das sind zwei Diagnosevarianten derselben
Stellung. Für beide Empfehlungen der [Versuchsregel](../../../packages/ai/src/simulation/corp-allocation-shadow.ts)
bleibt der Eingriff gesperrt. Die erste Fassung berechnete einen
fehlenden Entwicklungsklick. Die [neue Zeitbewertung](learned-evaluation.md#2e-deterministische-bewertung)
berücksichtigt den Einbau der Agenda und die drei belegten Klicks des
Folgezugs. Der Fehlbetrag sinkt auf null. Von den sechs Beiträgen ändert
sich allein der Zeitabzug für die Wertungsrichtung von zwei auf einen
Punkt. Damit steigt der Wert von −1,89 auf −0,89 und überholt HQ (−1,67)
und F&E (−1,54). Die Eröffnung bleibt bindend.

**Geld für eine andere Agenda.** Die vier früheren Abweichungen zwischen
Suche und Ausführung waren Neuplanungen. `continuationScope` beschränkt
die Fortsetzung eines Helfers auf sein eigenes Vorhaben. In der
[Zugplanung](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
müssen dafür jetzt Instanz und Modul des Elternplans übereinstimmen.
Ein bereits zugesagter Schritt geht am neuen Vergleich vorbei.

Bei einer neuen Wahl [vergleicht der Planer](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
den vorgeschlagenen vorbereitenden Einbau für eine Agenda mit der
nächsten gleichrangigen Verwendung für eine andere. Beide gehören zu P4.
Ein garantierter Geldeingang verkleinert eine aktuell belegte Lücke.
Der vorbereitende Einbau sagt noch keinen wirksamen Schutz zu.
Der Vergleich gilt nur für diese Kombination. Ein bezahlter wirksamer
Schutz, derselbe Elternplan oder ein vorgeschalteter anderer Zweck
fallen heraus. `search.scoreSupport` hält den ursprünglichen Vorschlag,
beide Aufträge und das Ergebnis fest. Die gewählte Suchlinie bestimmt
den ausgeführten Schritt.

| Start und Index | Gewählte Finanzierung und Restlücke | Alternative bei Aussetzen des Vergleichs nur an diesem Index |
| --- | --- | --- |
| C2/R2 · 51 | Sicherheitsnetz-Optimierung, 3 Credits | Kristallwall für die Tycho-Erweiterung. Die Agenda liegt früher im Fort. |
| C2/R2 · 52 | Tycho-Erweiterung, 1 Credit | Kristallwall für die Sicherheitsnetz-Optimierung. Die Tycho-Erweiterung folgt im nächsten Zug. |
| C1/R2 · 103 | Überlegene Netzbarrieren, 9 Credits | Nervenlabyrinth für den KI-Finanzvorstand. Der Runner stiehlt ihn an Index 139. |
| C1/R2 · 104 | KI-Finanzvorstand, 7 Credits | Nervenlabyrinth für Überlegene Netzbarrieren. Nach Index 104 ergibt sich derselbe Zustand wie im vorigen Gegenfall. |

Der Kristallwall hat in dieser Stellung keine bestätigte Rezprognose.
Die Tycho-Erweiterung wird in allen drei Verläufen im selben Corp-Zug
gewertet (Zugkennung 12, Indizes 77, 76 und 78). Beim Nervenlabyrinth
fehlen für den wirksamen Schutz drei Credits. Beide Abzweigungen führen
ab Index 104 bis zum Ende zu identischen Zustandshashes. Auch in diesen
Partien gewinnt die Corp. Die offene Agenda ist ein konkreter Nachteil,
die Stichprobe erlaubt keine allgemeine Aussage über die Siegquote.
Die vier Abzweigungen auf dem bisherigen Code und ihre Reproduktionen
auf dem neuen Code stimmen im jeweiligen Verlauf vollständig überein.

#### Reihenfolge bei zwei fälligen Aufträgen

**Wann entscheidet die Bewertung?** Nur einmalig im privaten Simulator
auf `a0c54347c`. Der [Versuch](../../../packages/ai/src/simulation/corp-protection-order.native.test.ts)
verändert eine spätere Stellung aus dem Aufbau von Start 8. Er ist
getrennt von der ursprünglichen Eröffnung. Die Verteidigung liefert
legale Einbauten und die bezahlte Wirkung. Die Wertungsplanung liefert
Projekt, Fort und konkrete Agenda. Die [gemeinsame Planung](../../../packages/ai/src/plans/corp-protection-allocation.ts)
prüft vor der Bindung, was zuerst beginnen kann. Die [Regel](../../../packages/ai/src/simulation/corp-allocation-shadow.ts)
bewertet beide Verwendungen ohne Aktionskennungen oder Ergebnisdaten.
Bei einer strikten Präferenz für die Zentrale darf die Versuchsvariante
den Verteidigungsauftrag vorziehen. Die Referenz behält die normale
Reihenfolge. `band.decision.order` enthält den Vergleich. Erst der
gewählte Plan und die angewandte Aktion belegen die Ausführung.

**Gemeinsame Rechnung.** Beide Aufträge haben Priorität P3. Drei Klicks
reichen für zwei Datenwälle und Superserum. Von fünf Credits kosten die
beiden Rez je einen. Drei verbleiben für die Entwicklungen im nächsten
eigenen Zug. Der [Vergleich](../../../packages/ai/src/plans/corp-protection-order.ts)
verlangt zwei verschiedene, gleichartige und jeweils allein wirksame
Kopien mit gleichen Kosten am jeweiligen Ort. Beide Einbauten und Rez
müssen die fällige Reserve und die Wertungsfrist gemeinsam wahren.
Die Rechnung bescheinigt die finanzielle Möglichkeit. Die spätere
Ausführung bleibt an die jeweils aktuellen legalen Angebote gebunden.

| Zeitpunkt | Referenz | Versuchsregel |
| --- | --- | --- |
| 1. Klick | Superserum in ein neues Fort | Datenwall vor F&E |
| 2. Klick | Datenwall vor das Wertungsfort | Zweiter Datenwall vor ein neues Fort |
| 3. Klick | Zweiter Datenwall vor F&E | Superserum in das geschützte Fort |
| Runner-Zug | Beide Rez bezahlt, drei Credits übrig | Beide Rez bezahlt, drei Credits übrig |
| Nächster eigener Zug | Drei Entwicklungen und Wertung an Index 26 | Drei Entwicklungen und Wertung an Index 26 |

Der erste Plan wechselt von `corp.score_agenda` zu `corp.defend_servers`.
Der Runner scheitert jeweils am Wertungsfort. Danach installiert er
Krash, überwindet den Datenwall vor F&E und stiehlt dort und in HQ
je eine Agenda. Die anfängliche Schutzprognose bezieht sich auf die
zu diesem Zeitpunkt sichtbaren Werkzeuge. Die Reihenfolge ändert hier
nur, welche Kopie am jeweiligen Fort steht. Ein Vorteil ist nicht belegt.

**Gegenproben.** Bei nur vier Credits, zwei Klicks, dem letzten Klick,
einer einzigen Kopie, einer geschützten Eröffnung oder dem dringenderen
Schutz der Archive bleibt die Wahl unverändert. Eine verdeckte Karte
in der Runner-Hand auszutauschen ändert die Erstentscheidung nicht.
Für eine ergänzende Prüfung bleiben sechs Karten in F&E. Bei zwei oder
fünf enthaltenen Agendapunkten behält der Versuch die Wertungsrichtung
bei. Ab acht Punkten in den geprüften Varianten beginnt die Corp mit
F&E. Die Umkehr der verdeckten Reihenfolge lässt die drei Klicks in
allen sechs Fällen unverändert. Die Regel verwendet den erwarteten
Punkteverlust. Die Zahlen sind keine allgemeine Schwelle für andere Decks.

**Reichweite.** In den acht unveränderten Partien auf diesem Stand
stimmen alle 1.659 Aktionen und Zustandsverläufe mit `0261c7b27` überein.
Das einzige gemeinsame Fenster enthält nur eine passend belegte Kopie.
Die finanzierte Eröffnung legt dort den Wertungsschutz fest. Weder
die freie Verwendung einer knappen Kopie noch die freie Reihenfolge
zweier vollständiger Vorhaben wurde in diesen Partien beobachtet.
Für die nächste Untersuchung ist entscheidend, welche unterschiedlichen
Möglichkeiten der Runner nach der Corp-Entscheidung tatsächlich vorfindet.

#### Finanzierung oder Einbau

**Versuchsfrage.** Ändert die Reihenfolge von Geldbeschaffung und Einbau
die Lage vor der ersten Antwort des Runners? Auf `f15039238` erhält die
[gemeinsame Zugplanung](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
eine optionale [Abwägung zwischen den Zwecken](../../../packages/ai/src/plans/corp-project-comparison.ts).
Sie verwendet die erste zulässige Linie jedes Zwecks innerhalb der
bestehenden Rangfolge. Damit bleibt beispielsweise die Auswahl zwischen
zwei Agenden beim bisherigen Planer. Der Eingriff gilt an einem vorab
bestimmten Index und endet mit dieser Planwahl.

**Vom Angebot zur Entscheidung.** In den acht unveränderten Partien
stehen 474 Hauptfenster zur Verfügung. 315 enthalten mindestens zwei
Arten von Angeboten in der Erfassung der Module. Diese Angebote können
zu verschiedenen Zeitpunkten entstehen. Eine vollständige Zugfolge
ist dort noch nicht zugesichert. In 124 dieser 315 Fenster sind mehrere
Arten in der Zugplanung belegt. Bei drei weiteren wird der konkrete
Nettozufluss erst dort bestätigt. Der direkte Vergleich umfasst damit
127 Fenster. Die Entwicklung einer Markenbank in Start 7 an Index 51
ist separat ausgewiesen. Sie erfüllt keinen Entwicklungsschritt einer
Agenda.

| Erste Grenze in der gemeinsamen Planung | Fenster |
| --- | ---: |
| Höhere Pflicht von P1 bis P3 | 74 |
| Bestehende Bindung | 8 |
| Vorgeschriebene Zufallsauswahl | 1 |
| Keine zweite gleichrangige Linie in der Suche | 23 |
| Finanzierung gegen Einbau | 15 |
| Agendaentwicklung gegen Einbau | 6 |

Die 21 offenen Fenster enthalten vollständige Erstkosten. Ein belegter
Einbau kann bloße Vorbereitung sein. Er verspricht weder einen späteren
Rez noch einen gestoppten Zugriff. Bei den sechs Vergleichen mit
Agendaentwicklung ist die Geldaktion nachrangig. Der Versuch behandelt
die häufigere Wahl zwischen Finanzierung und Einbau.

**Durchführung.** Für jedes der 15 Fenster wird die Partie zweimal vom
gleichen Start gespielt. Einmal erhält der andere Zweck Vorrang, einmal
entscheidet die festgelegte Regel. Dazu kommen acht Messungen der
unveränderten KI und acht Kontrollen ohne Erfassung. Alle 46 Partien
enden regulär mit bestätigtem Replay. Die 1.659 Aktionen und 891
Zufallsziehungen der acht Referenzen stimmen mit dem bisherigen Stand
überein. Vor dem Eingriff stimmen auch die Befehle, Zwischenhashes und
bisherigen Planungsfenster der jeweiligen Zweige überein. Die gewählte
Regel reproduziert jeweils einen der beiden Wege bis zum Spielende.

| Welche Fälle werden gezählt? | Fenster | Andere Lage vor dem Runner | Anderer Endstand | Anderer Sieger |
| --- | ---: | ---: | ---: | ---: |
| Gegenweg an jedem untersuchten Index | 15 | 12 | 6 | 0 |
| Davon durch die Regel gewählt | 5 | 4 | 2 | 0 |
| Erster Vergleich je Partie, Gegenweg | 5 | 3 | 2 | 0 |
| Erster Vergleich je Partie, durch die Regel geändert | 4 | 3 | 2 | 0 |

Verglichen werden unter anderem Credits, Fortbelegung, Entwicklungsstand,
Rez, verbleibende Kartenbestände und Punkte vor der ersten Runner-Aktion.
Der Vergleich sortiert die Kartenbestände nach Kartendefinition und
ignoriert die verdeckte Reihenfolge sowie die Kennung einzelner Kopien. In 2/17, 4/58 und 8/54 stimmen die betrachtete
Lage und alle weiteren Aktionen trotz des anderen Einstiegs überein.
In 8/247 bleiben trotz derselben weiteren Aktionsfolge sieben Credits
und zusätzliches ICE vor HQ gegenüber sechs Credits und ICE vor dem
ersten Außenfort. Es gibt fünf Ausgangspartien aus drei Corp-Deckfamilien.
Die 15 Fenster in 13 Zügen sind voneinander abhängig.

**Was der erste Klick bewirkt.** Die Schreibweise 2/62 bezeichnet Start 2
und den ab null gezählten Aktionsindex 62.

- **1/51.** Die Corp beginnt mit drei Credits. Der Einbau ins neue Fort
  und zwei Geldklicks lassen fünf Credits. Beginnt sie mit Geld, kann
  sie nach dem zweiten Geldklick eine Operation spielen. Sie hat neun
  Credits und kein neues Fort. Der Runner greift in beiden Fällen F&E an.
- **2/62.** Beide Wege enden mit 13 Credits. Nach der Geldoperation kann
  die Corp die Tycho-Erweiterung einbauen und einmal entwickeln. Mit
  Kristallwall zuerst fehlt diese Entwicklung. Der Runner greift sofort
  das Fort an. Die Wertung verschiebt sich von Zugkennung 12 auf 14.
  Der reine Kontostand würde diesen Unterschied übersehen.
- **4/5.** Im letzten Klick spielt die Referenz eine Operation für
  vier Credits netto. Der Runner stiehlt Superserum aus HQ, im nächsten
  Corp-Zug wird Personalabbau gewertet. Die Fristregel installiert
  Superserum ins ungeschützte Fort. Der Runner stiehlt Superserum dort
  und danach Personalabbau aus HQ. Beide Angebote waren schon vorher
  als ungeschützt und ohne besonderen Fristdruck gemeldet. Die Bewertung
  verwechselt hier ein erreichbares Zeitfenster mit einer günstigen
  Gelegenheit. Am Ende verliert die Corp 2 zu 7 beziehungsweise 3 zu 7.
  Das spätere Mehr an Punkten erklärt den unmittelbaren Schaden nicht.
- **5/70.** Ein Geldklick lässt zehn Credits, der Einbau an einem
  neuen Fort neun. Der erste Angriff gilt in beiden Fällen F&E.
  Die erste Corp-Wertung kommt beim Geldeinstieg zwei eigene Züge später.
  Die Corp gewinnt mit 8 zu 5 gegenüber 8 zu 3 in der Referenz.

**Gleicher Zustand, unterschiedlicher Auftrag.** Bei 2/51 und 2/52
erreichen die Einbauvarianten nach Index 52 denselben Engine-Hash.
Die Aufträge betreffen unterschiedliche Agenden. Bei 53 installiert
die eine Variante die Tycho-Erweiterung, die andere nimmt einen Credit.
Bei 5/103 und 5/104 sind die Aufträge ebenfalls verschieden, die 197
Zustandshashes ab Index 104 stimmen dagegen bis zum Ende überein.
Für Wiederholungen deshalb den Planungszustand erhalten und für die
Stichprobe jeweils nur eine Ausgangspartie zählen.

#### Schutz und Zeitdruck beim Agendaeinbau

Der [Versuch](../../../packages/ai/src/plans/corp-project-comparison.ts)
auf `07a27feb7` ändert nur den Vergleich im Simulator. Die reguläre KI
plant und spielt unverändert. Drei Fragen müssen sich unterscheiden.

1. **Kann die Corp rechtzeitig werten?** Die Engine nennt den Bedarf,
   die jetzt möglichen Entwicklungen und die im nächsten eigenen Zug
   garantierten Klicks. Eine Geldaktion kann das letzte rechnerische
   Fenster kosten. Diese Rechnung berücksichtigt noch keinen Angriff.
2. **Ist das Fort nach dem Einbau geschützt?** Die [Projektion für den
   Einbau](../../../packages/ai/src/plans/corp-project-risk.ts) muss zur
   Agenda, zum Fort, zur Aktion, zum Wertungsprojekt und zum Zustand
   passen. Der Schutz des bisherigen Bretts allein genügt nicht. Bei
   fehlender, unbekannter oder unvollständiger Prognose bleibt der
   Schutz unbekannt. Widersprüchliche Bindungen stoppen den Versuch.
3. **Was bleibt in HQ und wie dringend ist die Wertung?** Die eigene
   Hand liefert die Zahl weiterer Agenden. Die bestehende
   [HQ-Berechnung](../../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts)
   vergleicht den erwarteten Punkteverlust bei Zugriff vor und nach
   Entnahme dieser Karte. Das ist weder die Wahrscheinlichkeit eines
   Runs noch eine Prognose des späteren Schadens. Das Wertungsmodul
   meldet den Fristdruck getrennt davon.

**Start 4, Index 5.** Von vier HQ-Karten sind zwei Agenden zu je zwei
Punkten. Bei einem zufälligen Zugriff sind im Mittel zunächst ein Punkt
und nach dem Einbau von Superserum zwei Drittel eines Punktes in HQ
gefährdet. Dazu käme Superserum mit zwei Punkten im offenen Fort. Beide
Risiken hängen vom Angriffsziel ab und werden nicht addiert. Ein Klick,
neun Credits und drei garantierte Klicks im nächsten Corp-Zug erlauben
den Zeitplan gerade noch. Der Wertungsplan meldet keinen Fristdruck.
Der neue Versuch nimmt vier Credits netto. Der Verlust von Superserum
aus HQ und die anschließende Wertung von Personalabbau sind beobachtete
Folgen. Keine davon fließt in die Wahl ein.

**Geschützte Gegenprobe.** Der [native Test](../../../packages/ai/src/simulation/corp-project-comparison.native.test.ts)
variiert die Stellung vor diesem Klick. Ein aktiver Datenwall schützt
das neue Fort, in F&E bleiben zwei Karten. Die KI meldet jetzt Druck,
stuft die Installation als P3 vor dem Einkommen P4 ein und wertet die
Agenda im folgenden eigenen Zug. Damit erledigt bereits die
[Prioritätsprüfung](../../../packages/ai/src/corp/score/corp-score-priority.ts)
die dringende Wahl. Der freie Vergleich darf sie nicht umkehren.
Diese konstruierte Stellung zählt außerhalb der Pilotstichprobe.

**Start 5, Index 299.** Bei der verglichenen Agenda reichen zwei
Entwicklungen heute und drei im nächsten Zug für den Bedarf von sechs
nicht aus. Ein anderes Angebot am selben Fort hat einen anderen Bedarf.
Maßgeblich ist die konkrete Installation. Ein geschütztes Fort allein
begründet keinen Fristvorrang.

**Start 23, Index 107.** Im dritten Achterblock tritt eine geschützte
Agenda mit knappem Zeitplan in einer freien P4-Wahl auf. Die Corp hat
elf Credits und drei Klicks. Für *AI Chief Financial Officer* kosten
fünf Entwicklungen zusammen mit sechs Credits für das spätere Rez das
gesamte Guthaben. Ein zusätzlicher Geldklick kostet die Möglichkeit,
noch zweimal im laufenden Zug zu entwickeln. Das Modul meldet keinen
besonderen Fristdruck. Die neue Regel lässt die Referenz entscheiden.

| Erster Zweck | Handlung bis zur Antwort | Erste Wertung | Ende |
| --- | --- | --- | --- |
| Einbau | Agenda einbauen, zweimal entwickeln, neun Credits übrig | *AI Chief Financial Officer* an Index 123 im nächsten eigenen Zug | 7 zu 2 |
| Finanzierung | Einen Credit nehmen, *Superior Net Barriers* einbauen, einmal entwickeln, elf Credits übrig | *Superior Net Barriers* an Index 133 im übernächsten eigenen Zug | 7 zu 2 |

Der Geldweg verschiebt die Wertung und wechselt das Ziel. Das ist
keine isolierte Messung der Kosten eines zusätzlichen Klicks auf
dieselbe Agenda. Die Referenz bevorzugt bereits den Einbau, die alte
Regel ebenfalls. Daraus folgt kein Vorteil der neuen Bewertung.

**Gleiches Geld, andere Verteidigung.** In Start 24 an Index 3 hat
die Corp auf beiden Wegen nach drei Klicks neun Credits übrig. Sowohl der Datenwall
als auch *Wall of Static* sind installiert. Mit Einkommen zuerst liegen die beiden ICE vor
HQ und F&E. Der Runner greift zuerst HQ an. Beim vorbereitenden
Einbau zuerst steht der Datenwall vor dem neuen Fort, *Wall of Static*
vor HQ. F&E bleibt offen und der Runner greift dort zu. Der Pilot
zählt hier eine freie Wahl zwischen Geld und Einbau. Die anfängliche
Zuteilung derselben ICE-Kopie bleibt eine getrennte Frage mit ihren
eigenen Prioritätsgrenzen.

Umgekehrt sind in 19/84 und 20/42 nach vertauschter Reihenfolge
Guthaben, Karten und Forts vor der Antwort gleich. Erst an Index 336
beziehungsweise 491 unterscheiden sich die weiteren Aktionen. Beide
Vergleiche bleiben für die Zählung der unmittelbar veränderten Lagen
außen vor. Spätere Abweichungen belegen für sich keine bessere Planung.

**Drei Zwecke an einem Zeitpunkt.** In Start 30 bei Index 491
stehen der Corp 33 Credits und drei Klicks zur Verfügung. Beim Stand
von 2 zu 5 kommen in P4 ein garantierter Zufluss, die Entwicklung
von *Superior Net Barriers* in `r1` und der Einbau einer anderen Agenda
in `r2` infrage. Die Corp spielt *Credit Consolidation* für netto fünf
Credits, entwickelt zweimal und wertet nach zwei weiteren Entwicklungen
im Folgezug. Die drei gemeldeten Restklicks der [Entwicklungsroute](../../../packages/ai/src/corp/score/score-project-signals.ts)
gelten **nach** dem angebotenen Schritt. Vier nötige Entwicklungen
verhindern eine sofortige Wertung auch ohne Geldaktion.

Diesen Fall erfasst die Auswertung der drei Zwecke separat. Eine nächste Bewertung könnte den
zusätzlichen Nutzen von Einkommen bei bereits gedeckten Kosten gegen
den Zeitgewinn der Entwicklung prüfen. Aus dem tatsächlichen Verlauf
allein lässt sich keine bessere Wahl ableiten.

**Gleiches Brett, anderer Sieger.** In Start 36 bei Index 62
installiert die reguläre Corp ein ICE vor einem neuen Fort und nimmt
zweimal Geld. Der Gegenweg nimmt einen Credit, installiert dasselbe ICE
am selben Ort und nimmt einen weiteren Credit. Beide haben vor der
Antwort sieben Credits und dieselbe gemessene Brettlage. Die
Engine-Befehle von Index 65 bis 117 sind identisch. Bei 118 aktiviert
der Runner einmal *Short-Term Contract* und nimmt im anderen Verlauf
einen Credit. Die erste abweichende protokollierte Zufallsziehung
betrifft erst spätere Aktionen. Die Corp gewinnt mit Einbau zuerst
8 zu 3 und verliert mit Geld zuerst 6 zu 7.

Beide Versuchsregeln wählen hier denselben Weg wie die reguläre KI.
Der Siegerwechsel betrifft die Gegenprobe. Er belegt weder einen
Vorteil der neuen Regel noch einen sofortigen Stellungsgewinn.
Die [Gegenprobe in 2f](#was-ein-weiterer-geldklick-tatsächlich-ermöglicht)
vergleicht auch die Entscheidungseingaben bei 118.

**Geld trotz schwächerem Verlauf.** In Start 39 bei Index 288
stehen drei Credits und ein letzter Klick zur Verfügung. Dem
Liquiditätsziel von 19 Credits bringt ein Geldklick die Corp nur
einen Credit näher. Beide Versuchsregeln ziehen diesen Klick vor.
Die reguläre KI investiert einen Credit in den Schutz von `r1`.
Im Geldweg stiehlt der Runner *Marine Arcology* bei Index 343.
Im regulären Verlauf wertet die Corp diese Agenda bei Index 465.
Beide Partien enden mit einem Runner-Sieg, einmal 2 zu 8 und einmal
4 zu 8. Die zeitlich entfernte Wertung beweist keinen direkten
Schutzeffekt des Einbaus. Für die nächste Prüfung ist entscheidend,
ob der vierte Credit einen benannten Folgeschritt wirklich ermöglicht.

**Reichweite.** In den 40 Starts weicht die ausgeführte Wahl an
sechs Stellen von der neu berechneten Suchlinie ab. Alle sechs sind
gebundene Fortsetzungen. In 11/4 und 11/5 läuft beispielsweise nach
dem ersten ICE-Einbau die vorgesehene Folge zweier Geldoperationen
weiter. Die Suche meldet Verteidigung für HQ, in dem zu diesen
Zeitpunkten keine Agenda liegt. Es verbleibt keine ungeklärte
Abweichung. Die [Umsetzungsstrategie](learned-evaluation.md#2e-deterministische-bewertung)
führt die Ergebnisse der 23 ersten Vergleiche und die Auswahl für 2f.

#### Was ein weiterer Geldklick tatsächlich ermöglicht

Die erste Untersuchung in [2f](learned-evaluation.md#2f-gezielte-verbesserung)
vergleicht dieselben zehn Ausgangsstellungen wie die Auswahl aus 2e.
Der Simulator hat die ursprünglichen Eingaben bis einschließlich der neuen
Entscheidung auf `24b999a46` erneut gespielt. Für alle zehn und die beiden
Kontrollen stimmt die vollständige Zustandsfolge bis dahin mit dem jeweils
gewählten, bereits ausgespielten Weg überein. Die langen Fortsetzungen
stammen aus 2e. Sie werden nicht als neue Partien gezählt.

**24/3 und 25/3.** Die Corp besitzt fünf Credits und drei Klicks.
*Data Wall* kostet beim Einbau einen Klick, beim Rez einen Credit.
Die vier verbleibenden Credits sind für die Entwicklung der konkreten
Agenda reserviert. Diese Reserve deckt die Folgekosten. Sie wird nicht
noch einmal abgezogen. Nach ICE und Agenda bleibt genau ein Klick für
die erste Entwicklung, im nächsten eigenen Zug sind drei weitere möglich.
Der Geldweg gibt vier Credits, verbraucht aber den nötigen Klick.
Das gilt für diese Folge mit vorgeschaltetem Schutz.

Der Versuch wählt zweimal das ICE zuerst. Beide Male geht die Gelegenheit
**schon bei Aktion 4** verloren, aus verschiedenen Gründen.

- **24/3.** Der Auftrag für *Tycho Extension* liegt nach Anlage von
  `r1` vor. Die neue HQ-Verteidigung hat P3. Die Suche nimmt den
  P4-Agendaeinbau aus dem Vergleich. Beim letzten Klick wird der
  Einbau zurückgestellt. Beide Wege enden bei neun Credits.
  Der Geldweg schützt HQ und F&E, der Einbauweg das neue Fort und HQ.
  Im zweiten Fall greift der Runner bei Index 8 auf F&E zu, im ersten
  erstmals bei 135. Beide Wege werten erst im selben späteren Corp-Zug.
- **25/3.** Die passende Agenda bleibt bei Aktion 4 als P4-Angebot
  in der Suche. Eine gleichrangige Geldoperation gewinnt. Bei Aktion 5
  folgt eine weitere Einnahme. Beide Wege enden mit zwölf Credits.
  Je nach Weg schützt dasselbe ICE HQ oder das neue Fort. Im zweiten
  Fall stiehlt der Runner schon im ersten Zug *Project Venice* und
  *Corporate War* aus HQ. Gerade *Project Venice* war der Anlass des
  Schutzeinbaus. Beide Wege werten später eine andere Agenda, jeweils
  *Corporate War*.

**18/3 als Gegenprobe.** Für *Corporate Downsizing* genügen nach dem
Einbau drei Entwicklungen. Ein Credit für Rez und drei für Entwicklung
lassen bei fünf Credits einen frei. Auch nach dem Geldklick bleiben
genug Klicks für ICE und Agenda. Beide Verläufe werten im nächsten
Corp-Zug. Der zusätzliche Schutz von F&E verschiebt den ersten Zugriff.

**Direkte Agendaeinbauten.** In 4/5 genügt der letzte Klick für
*Superserum*. Der Schutz reicht nicht. Der Runner stiehlt die Agenda
bei 11 aus dem Fort, auf dem Geldweg bei 14 aus HQ. Der Geldweg bringt
vier Credits und die nächste Wertung folgt bei 27 statt 87, jeweils
mit einer anderen Agenda. In 23/107
finanziert der zwölfte Credit ein anderes Projekt am selben Fort.
*AI Chief Financial Officer* benötigt zwei Entwicklungen jetzt und drei
im nächsten Zug. Der Geldweg lässt nach Einbau nur eine zu und verfolgt
*Superior Net Barriers*. Die nächste Wertung erfolgt einen Corp-Zug
später. Der ausgewiesene Schutz ohne bestätigten Zeitdruck führt in der
Risikoregel zum Gleichstand. Die reguläre Einbauwahl bleibt bestehen.

**Ungebundene Liquidität.** In 1/51 reichen drei Credits und zwei
Geldklicks zur Finanzierung von *Accounts Receivable*. Wer zuerst
*Sandstorm* einbaut, hat nach Erreichen der fünf Credits keinen Klick
mehr für die Operation. Der andere Weg verschiebt den Einbau auf 64.
In 5/70 entfällt die angebotene Wand nach dem letzten Geldklick ganz.
Die nächste Wertung verschiebt sich um zwei eigene Züge. In 9/137
kommen Einbau und Geld in beiden Wegen vor, der Zusatzcredit verdrängt
aber das Nachziehen. Das ist mehr als eine Umordnung.

In 10/155, 14/143 und der getrennten Kontrolle 39/288 verbraucht
*Colonel Failure* einen Credit und den letzten Klick. Zwei Credits
bleiben. Die Projektion wählt kein Rez und weist keinen unmittelbaren
Schutzfortschritt aus. Das bedeutet weder Gratis-Rez noch garantierten
Stopp. Der Gegenweg endet bei vier Credits, die Ziele sind 20, 18 und
19. Keine gebundene Folgeaktion wird dadurch nachweislich bezahlbar.
Die konkrete ICE-Kopie wird dort später nicht mehr eingebaut. Die
neue Regel enthält sich. In 39/288 beseitigt das die Abweichung zur
Referenz. Der spätere Verlust von *Marine Arcology* auf dem Gegenweg
bleibt ein Verlaufsbefund.

**Planbindung 36/62.** Nach der Umordnung enden beide Wege bei sieben
Credits. Die Aktionen 65 bis 117 stimmen überein. Bei 118 sind die
legalen Aktionen, die Brettlage, die eigenen strategischen Absichten
und der Zufallsverlauf gleich. Von 80 Ereignissen im Rückblick weichen
genau die beiden bei 62 und 63 ab. Die öffentliche Chronik und der
Rückblick gehen in `buildPlanningStateIdentity` ein. Die Kennungen
unterscheiden sich. Der Runner verfolgt in beiden Fällen denselben
Hauptplan für seine Geldreserve. Einmal zahlt das Hilfsmodul
`runner.credit_bank` aus *Short-Term Contract* aus, einmal nimmt
`runner.economy` direkt einen Credit. Der Ausführer wechselt, der
Hauptplan bleibt gleich. Die Ursache des Wechsels ist damit eingegrenzt.
Eine kausale Wirkung der Kennung allein wurde nicht geprüft.

**Dreiervergleich 30/491.** Bei P4 konkurrieren die Entwicklung von
*Superior Net Barriers*, der Einbau von *AI Chief Financial Officer*
und *Credit Consolidation*. Ein weiterer Suchkopf für die Unterstützung
ist kein belegter allgemeiner Geldauftrag. Von sechs Entwicklungen sind
zwei erfolgt. Die drei Restklicks der Projektion gelten **nach** dem
angebotenen Schritt. Vorher fehlen noch vier. Bei drei verfügbaren Klicks
ist daher auf keinem der drei Wege eine sofortige Wertung dieser Agenda
belegt. Die Operation kostet zehn, bringt netto fünf und erhöht den
Bestand von 33 auf 38. Die Corp entwickelt zweimal jetzt und zweimal
im nächsten Zug. Sie wertet bei 503 und 526. Die Zweierregel darf die
Entwicklung als dritte Möglichkeit nicht verdrängen. Die native Gegenprobe
bestätigt den identischen Verlauf bis 490, die beiden vorhandenen Marker
und die Ablehnung mit `corp_project:third_purpose` vor jeder Ausführung.

#### Folgeklick nach dem Aufbau eines geschützten Forts

Die Identität des Projekts geht in 24/4 und 25/4 nicht verloren. Der
bisherige Planer erkennt die konkrete Agenda in HQ und das gerade
angelegte Fort wieder. Der Unterschied entsteht beim Vergleich der
aktuellen Angebote. Der bisherige Simulatorversuch `progress` bewertet
nur das erste Angebot. Ab dem zweiten Klick fehlt die Information,
dass eine frei gewählte Einnahme die letzte Gelegenheit zur Entwicklung
noch im laufenden Zug nehmen würde.

Der Simulatorversuch `sequence` verbindet beide Vergleiche. Nach dem
ausgeführten Schutzeinbau werden nur Herkunft, Zug, Zustand, Agenda,
ICE, geplanter Ort und Hauptplan an das unmittelbar nächste Fenster
weitergegeben. Der vorhandene Corp-Zugplaner prüft die tatsächliche
Engine-Aktion, den Ort der ICE-Kopie und den wiedererkannten Hauptplan.
Die Preise und das Zugriffsrisiko stammen aus der neuen Stellung.
Es entsteht kein weiterer Ausführungsplan.

Bei einem bestehenden Auftrag, einer höheren Pflicht oder einem
fehlenden belegten Schutz erhält die Fortsetzung keinen Vorrang.
Bei gleichrangiger ungebundener Einnahme und Agendaeinbau vergleicht
der Planer die heute noch nötigen Entwicklungen mit den verfügbaren
Klicks nach Einbau, einmal mit und einmal ohne Einnahme. Nur eine
dadurch verlorene Gelegenheit begründet den Wechsel. Danach endet
der Eingriff. Für Entwicklung, Rez, weitere Ziele und Choices bleiben
die bisherigen Planmodule zuständig. Die Regel behandelt nur diesen
Ausschnitt einer geschützten Wertung.

**Vergleich ausgeführter Aktionen.** `compareCorpProjectTurns` im
Simulator prüft gemeinsamen Spielursprung, Zustandspräfix und
Ausführungsbelege. Der Vergleich reicht bis zur Wahl des Zugendes.
Er zählt auch Aktionen ohne Klickkosten und unterscheidet mehrere
Vorkommen derselben Aktion. Zuerst werden identische Aufträge gepaart,
danach dieselbe Aktion für einen anderen Zweck. Ein anderer Ort derselben
Kartenkopie zählt als Zielwechsel. Erst die verbleibenden Aktionen gelten
als im aktuellen Zug verdrängt oder hinzugekommen. Ob eine Karte erst
später gespielt wird und ob es zu einem Abwurf am Zugende kommt, ergibt
sich aus dem weiteren Spielverlauf. Die Auswertung gelangt nicht in
die Eingabe der KI.

Bei 15 Paaren aus 2e und der ersten 2f-Runde betreffen elf Änderungen
die Zusammensetzung der Aktionen im Zug, zwei die Ziele und zwei die
Reihenfolge derselben Aktionen. Auch bei einer Umordnung kann sich
der Auftrag ändern. Bei 2/19 in 2f ist das Ergebnis zweier verschiedener
Geldaufträge dieselbe Aktion. Ab Index 22 stimmen alle weiteren
Aktionskennungen überein.

In 1/158 zieht die Corp für den Schutzplan nach und muss anschließend
abwerfen. Auf dem Geldweg entfällt dieser Kartentausch. In 5/441
verdrängt der Geldklick bei 443 das Mischen von HQ und Archiv in F&E
mit fünf neuen Karten. Beide Schritte heißen technisch `gain_credit`.
Die Aktion des Verteidigungsmoduls erhöht die Credits nicht. Vor
Zugende hat die Corp auf diesem Weg fünf Handkarten und 24 Credits,
auf dem Geldweg drei Handkarten und 25 Credits. Ein Vergleich allein
nach Aktionstyp oder Guthaben verdeckt den entscheidenden Unterschied.

**Vollständige Folgen der drei Eröffnungen auf `77cb1787c`.** In
18/3 genügen drei Entwicklungen im nächsten Zug. Die Geldoperation
zuerst bleibt möglich. In 24/4 wird neu geplant. Die P3-Verteidigung
von HQ bleibt vor dem P4-Einbau der vorbereiteten Agenda. In beiden
Fällen stimmen Befehle, Zustandsfolgen, Ereignisse und Zufallsprotokoll
von `progress` und `sequence` bis zum regulären Ende überein.

In 25/4 hat der Planer hingegen zwei gleichrangige P4-Angebote.
`sequence` zieht den Einbau von *Project Venice* vor. Die Zeit reicht
nach der Einnahme nicht mehr für die heute erforderliche Entwicklung.
Die reguläre Wertungsplanung verwendet den nächsten Klick dann
selbstständig für die erste Entwicklung derselben Agenda.

| Zeitpunkt | Nur der erste Klick geändert | Erneute Prüfung nach dem ICE |
| --- | --- | --- |
| 3 | *Data Wall* vor dem neuen Fort | Dasselbe ICE am selben Ort |
| 4 | *Accounts Receivable* | *Project Venice* in `r1` |
| 5 | *Efficiency Experts* | Erste Entwicklung |
| Vor Zugende | 12 Credits und drei Karten in HQ | 4 Credits und vier Karten in HQ |
| Erste Runner-Antwort | *Project Venice* bei 10 aus HQ gestohlen | *Data Wall* stoppt den Run bei 9 |
| Weitere Antwort | *Corporate War* bei 12 aus HQ gestohlen | *Rent-I-Con* bei 10 installiert, *Project Venice* beim zweiten Run bei 16 aus dem Fort gestohlen |
| Nächste Corp-Wertung | *Corporate War* bei 23 im Zug 2 | *Corporate War* bei 37 im Zug 4 |
| Endstand | 3 zu 8 | 3 zu 8 |

Nach dem Rez bei 8 bleiben die drei nötigen Credits. Die Betrachtung
von Budget und Frist stimmt. Die Annahme eines hinreichend dauerhaften
Schutzes scheitert. Vor dem Einbau hatte der Runner fünf Credits und
keinen sichtbaren Breaker. Nach dem abgewehrten Run hat er noch
drei Klicks und alle fünf Credits. Die Installation kostet einen Klick
und drei Credits, der zweite Run einen Klick und das Brechen einen
Credit. Ein weiterer Klick und ein Credit bleiben übrig.
Die Schutzprognose für das sichtbare Rig
darf nicht auf den gesamten nächsten Runner-Zug ausgedehnt werden.
Die zwischenzeitlich installierte Karte ist ein Auswertungsbefund.
Ihre Identität ist vor ihrer Sichtbarkeit keine Eingabe für die Corp.

**Dasselbe Wertungsziel an zwei Orten.** In 5/604 aus der ersten
2f-Serie liegt *Superior Net Barriers* in HQ. Für `r1` benötigt die
Corp 16 Credits, für `r2` 17. Ein weiteres Angebot betrifft den
Schutz eines neuen Forts. Sechs Credits für Entwicklungen sind dort
als Reserve ausgewiesen. Damit ist der Schutz noch nicht finanziert.
Der Geldauftrag für `r1` und der Schutzeinbau für ein neues Fort
gehören trotz identischer Agenda zu verschiedenen Projekten.

Die Corp erhöht ihren Bestand durch drei Grundaktionen von acht auf elf.
Bei 614 finanziert *Credit Consolidation* die fehlenden fünf Credits.
Bei 615 folgt der Einbau in `r1`. Die sechs Entwicklungen verteilen
sich auf die Züge 82, 84 und 86. Die Corp wertet bei 653. Die erste
Geldaktion erreicht allein keine Schwelle. Ihre Bedeutung ergibt sich
aus der Folge. Die spätere Geldoperation war bei 604 kein nachgewiesener
künftiger Ertrag.

Die Gegenprobe mit Einbau zuerst legt bei 604 ein weiteres Fort an.
Die Geldaktionen bei 605 und 606 dienen erst `r1`, dann `r2`.
Vor Zugende sind zehn Credits vorhanden. Dieselbe Operation bei 614
bringt den Bestand auf 15. Bei 615 fehlt für `r1` ein Credit.
Nach dem Geldklick sind es 16, aber die Wertungsplanung stellt den
Einbau auf dem letzten Klick zurück. Die Corp mischt HQ und Archiv
in F&E und zieht fünf Karten. Sie wertet schließlich bei 719 in Zug 98
eine andere Kopie von *Superior Net Barriers*. Beide Verläufe enden
7 zu 5. Das erste nachweisliche Hindernis ist der fehlende Credit
bei 615, danach greift die Zurückstellung auf dem letzten Klick.
Zwischen den Wertungen liegen sechs eigene Züge. Das ist eine
beobachtete Folge dieser Partie, keine feste Umrechnung von Credits
in Züge.

**Grenze zur Engine-Auswahl.** In der neuen Eröffnung 77 folgt eine
P3-Pflicht mit zufälliger ICE-Zuteilung durch die Engine. Der erste
Messlauf wies auch diese unveränderte Folgeentscheidung als unzulässigen
Eingriff zurück. Seit `93f131a1a` trennt die Simulatorprüfung den
unveränderten, vorrangigen Auftrag von einem tatsächlich veränderten
Folgeklick. Der Auftrag bleibt an den Vorschlag des Planers gebunden.
Die tatsächliche Auswahl belegt die Engine. Ein geänderter Folgeklick
muss weiterhin direkt ausführbar sein.

#### Folgeangriff und Finanzierungsfrist

Im Simulator auf `ee481da55` ergänzt `horizon` die Entscheidungsstelle
von `sequence`. Die Erfassung allein aktiviert die Regel nicht. Die
Planmodule erzeugen und binden weiter die Angebote. Der Vergleich darf
nur zwischen bereits zulässigen gleichrangigen Angeboten entscheiden.
Eine Enthaltung behält die ursprüngliche Reihenfolge. Die reguläre
Corp und der Runner bleiben unverändert.

**Wie weit der Stopp reicht.** Der direkte Agendaweg verwendet das
bestehende Zugriffsrisiko. Beim delegierten Einbau liefert
`readCorpProjectProgress` die finanzierte Projektion nach dem ICE.
Für den Fristvorteil verlangt der Vergleich einen belegten Stopp
gegen die sichtbaren Mittel. Ein Schutzband mit positiver
Zugriffschance genügt dafür nicht. Eine von der Engine belegte
sofortige Wertung braucht keine Vorhersage des nächsten Runner-Zugs.
Nach einer Übergabe werden Auftrag, legale Aktion, Reserve und
Schutz im aktuellen Zustand neu geprüft.

[Die Rechnung für den Folgeangriff](../../../packages/ai/src/plans/corp-protection-horizon.ts)
nimmt als Grenzfall an, dass der erste Run nur einen Klick kostet.
`runnerNextTurnCreditClicks` hat diesen Klick bereits abgezogen.
Für einen zweiten Grundrun bleibt ein weiterer Klick gebunden.
Eine normale Installation benötigt noch einen. Nur freie Klicks
dürfen Einkommen aus öffentlich belegten Quellen liefern. Ein
Guthaben nur für Runs bezahlt keine Installation. Öffentlich
erreichbare Programme aus dem Heap werden getrennt von möglicher
Vorbereitung durch Installation aus der Hand oder nach dem Ziehen
erfasst. Verdeckte Karten und
spätere Kosten sind keine Entscheidungsmerkmale.

In 25/3 verfügt der Runner über vier Grundklicks und fünf Credits.
Falls der erste Run kein Geld kostet, bleiben drei Klicks und fünf
Credits. Nach Reservierung von Installation und zweitem Run könnte
ein Geldklick den Betrag auf sechs erhöhen. Die Corp kennt noch
keinen konkreten Preis für ein geeignetes Programm. Deshalb erhält
der Schutzeinbau keinen Vorrang aus dem vermeintlich sicheren
Wertungsfenster. Auch ein zweiter Grundrun ohne Zeit zum Einbau
reicht vorerst für diese Enthaltung. Die Rechnung liefert keine
Wahrscheinlichkeit für einen Diebstahl.

**Kontrollierte Gegenproben.** Bei gleicher Stellung vor Aktion 3 mit
drei ausstehenden Aktionsverlusten liefert die Engine einen Grundklick.
Die Corp wählt das ICE, bestätigt das neue Fort, installiert
*Project Venice* und entwickelt die Agenda. Bei zwei bis vier Grundklicks beginnt sie
mit Geld. Die vier Varianten enden nach dem Corp-Zug. Zusätzliche
Aktionen aus Karten liegen außerhalb der Grundprognose.

Erst für die nachträgliche Prüfung ab Aktion 10 verwenden wir den
beobachteten Preis von *Rent-I-Con* und das Brechen von *Data Wall*.
Die Engine prüft alle 24 Folgen mit null bis zwei vorherigen
Geldklicks in zwölf Stellungen. Die Tabelle zeigt, ob mindestens
eine Folge bis zum Diebstahl gelangt.

| Restklicks nach dem Stopp | 2 Credits | 3 Credits | 4 Credits | 5 Credits |
| --- | --- | --- | --- | --- |
| 1 | Nein | Nein | Nein | Nein |
| 2 | Nein | Nein | Ja | Ja |
| 3 | Nein | Ja, mit Geldklick | Ja | Ja |

In allen zwölf Stellungen stimmen Rechnung und Engine überein.
Das Ergebnis gilt für den geprüften Weg und dessen Preise. Die
vollständige Wiederholung von 25/3 ergibt mit der regulären Wahl
die nächste Wertung bei 19 in Zug 2 und den ersten Diebstahl bei 24
aus F&E. Mit `sequence` stiehlt der Runner bei 16 *Project Venice*
und die Corp wertet bei 37 in Zug 4. Beide Wege enden 3 zu 8.
In 24/3 verschiebt sich der erste Zugriff von 8 auf 135. Die Corp
wertet auf beiden Wegen in Zug 6 und gewinnt 7 zu 0.

**Finanzierung.** Der [Vergleich der Einnahmen](../../../packages/ai/src/plans/corp-funding-horizon.ts)
bindet die Schwelle an die vom Wertungsplaner bezeichnete Agenda,
das Fort und den aktuellen Auftrag. Die erste Einnahme zählt netto.
Für die weitere Rechnung wird nur bei belegter Basisaktion ohne
ausstehende Abschöpfung ein Credit je freiem Klick angesetzt.
Das ist eine bedingte Kapazität. Die Rechnung wiederholt keine
Einmalzahlung und addiert die enthaltene Reserve kein zweites Mal.
Sie weist den verbleibenden Bedarf auch bei einem verfügbaren
Kartentausch aus. Ob sich das HQ danach noch für dasselbe Vorhaben
eignet, bleibt offen.

Für den Vergleich mit einem Schutzeinbau für dasselbe Vorhaben
reserviert die Versuchsregel den Agendaeinbau und bei offener
Entwicklung einen ersten Entwicklungsklick. Das ist eine
Vergleichsannahme. Der Wertungsplaner kennt Ausnahmen für einen
Einbau auf dem letzten Klick. Ein sofortiger Schwellengewinn ohne
diesen Platz bekommt hier keinen Vorzug. Eine Teilzahlung kann ihn
erhalten, wenn gerade noch genug einfache Geldklicks vor dem Einbau
bleiben, der andere Weg diese Frist verfehlt und das reine Klickbudget
bis einschließlich des übernächsten eigenen Zugs ausreicht. Diese
positive Teilzahlungsgrenze ist im Rechentest belegt. In 5/604
gelten verschiedene Fortaufträge. Die Regel enthält sich dort.

| 5/604 bis zum Ende des Zugs | Credits | Fehlbetrag zum damaligen Ziel von 16 |
| --- | ---: | ---: |
| Drei Geldklicks | 11 | 5 |
| Zusätzlicher Schutzeinbau und zwei Geldklicks | 10 | 6 |
| Zwei Geldklicks und Kartentausch bei 606 | 10 | 6, Ziel danach neu prüfen |

Der Abgleich der Aktionen mit den Zustandshashes belegt, dass die
später gespielte Kopie von *Credit Consolidation* erst nach der
Pflichtziehung bei 613 im HQ ist. Bei 614 bringt sie netto fünf
Credits. Einbau und Entwicklung sind mit zwei Klicks möglich.
Der frühere Versuch mit zusätzlichem ICE erreicht 16 erst bei 615
und verliert die Einbaugelegenheit.

Eine weitere Kontrolle ersetzt ausschließlich die Geldaktion 606
durch eine von zwei legalen Tauschaktionen. Beide erzeugen denselben
Zustand mit fünf statt drei Handkarten. Die ursprüngliche Agenda
verlässt das HQ. Die Aktionen 607 bis 613 sind fest vorgegeben und
erneut durch die Engine geprüft. Bei 614 sind andere Exemplare der
Agenda und der Geldkarte verfügbar. Mit neu aufgebautem Planzustand
spielt die Corp die Operation und erreicht 15. Bei 615 erreicht sie
16. Bei 616 stellt sie den Einbau zurück und endet mit 17 Credits.
Beide Replays reichen bis 616. Es sind zwei Wege zum selben Zustand,
keine zwei selbstständigen Partien.

**Kontrolle an früheren Paaren.** In 1/158 verschiebt der Geldweg
das Ziehen auf 188 und vermeidet den Abwurf bei 163. In 5/441
verschiebt er den Kartentausch auf 458 und lässt zunächst drei
statt fünf Karten im HQ. Die beiden Geldwege ändern den Ausgang
in entgegengesetzte Richtungen. In 23/107 finanziert der erste
Geldklick eine andere Agenda im selben Fort. Sie wird bei 133
statt der ursprünglich vorgesehenen Agenda bei 123 gewertet.
Beide Wege enden 7 zu 2. Die Endstände liefern kein allgemeines
Gewicht für eine zusätzliche Handkarte oder einen Credit.

#### Vergleich zweier Wertungsforts

Für dieselbe Agenda können mehrere legale Installationen vorliegen.
In `corp-plan-offers-v2` verbindet die [Erfassung](../../../packages/ai/src/plans/corp-offer-facts.ts)
die geprüfte Engine-Projektion über Aktion, Agenda, Fort und Version mit
dem Wertungsangebot (`purpose.installation`). Dasselbe Zeitfenster steht
am zugehörigen Platzangebot (`purpose.installations`). Das Fort selbst
hat dabei keinen ausführbaren Schritt. Fehlt die vollständige Projektion,
bleibt das Wertungsfenster leer.

Für den Ortsvergleich zählen die Klicks, die Entwicklungen und die
liquiden Credits vor und nach der ununterbrochenen Folge. Eine Wertung
kann selbst das Guthaben ändern. Im Fall `conditional_next_corp_turn`
kommen verbleibende Entwicklungen, erforderliche Pflichtziehungen und
Mindestguthaben zu Zugbeginn hinzu. Dieses Minimum kann durch spätere
Geldklicks unter den Gesamtkosten liegen. `budget.conversion` enthält
die separate Einschätzung des Projekts. Sie kann vor der Installation
noch vom aufgedruckten Bedarf ausgehen. Beide Angaben überlappen sich.

Für die ausgewählte Zugfolge prüft der
[Wertungsplaner](../../../packages/ai/src/corp/score/score-development-projection.ts)
auch den Zeitpunkt der Wertung. Bei einem bestätigten Abschluss im laufenden
Zug kann der gewöhnliche Entwicklungspfad über den nächsten Runner-Zug
hinweg nur dem Ortsvergleich dienen. Die Ressourcenprognose endet dann
zunächst nach der aktuellen Installation oder Entwicklung. Die KI bindet
die beschleunigende Aktion in der nächsten Entscheidung an das neue Angebot.
Das gilt auch für eine Wertung, mit der die Korp die Partie gewinnt.

Die [kontrollierte Gegenprobe](../../../packages/ai/src/simulation/corp-two-scoring-sites.native.test.ts)
beginnt mit der Wertung von Konzernkrieg in `r2`. Nach dem Zugwechsel
wird dieselbe Stellung einmal mit fortgeführter und einmal mit entfernter
KI-Erinnerung geprüft. Je Agenda wechselt nur der Ort des aktiven
Stadtnetzes Washington, D.C. Beide Installationen bleiben sichtbar.

1. Das [Fortmodul](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts)
   behält den verfügbaren Ort `r2` bei. Ohne Bindung bleiben beide
   Orte in diesem Vergleich offen. Für beide meldet `remote_site`
   den Stand `waiting` mit dem Grund `competing_score_projects`.
   Die Wertung kann in beiden Fällen auf beide Einbauwege zugreifen.
2. Bei Personalabbau ermöglicht das Stadtnetz die sofortige Wertung.
   Beide Installationen tragen P3. Die Suche schließt den längeren Weg
   wegen `urgent-exact-score-owner:P3` aus. `search.exclusions` erfasst
   den ausdrücklichen Ausschluss am ersten Schritt mit der verletzten
   Pflicht. Das Fehlen einer fertigen Linie allein genügt dafür nicht.
3. Bei der Netwatch-Einsatzzentrale erreichen beide P4-Wege die Suche.
   Bis zum Runner-Fenster kosten beide drei Klicks und zwei Credits.
   Vor 2d.5 entschied bei gleichen Werten in
   [`compareLines`](../../../packages/ai/src/plans/turn-remainder-search.ts)
   die lokale Präferenz für `r1`. Heute nutzt der
   [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   die gemeldeten Plätze und die verbleibenden Gesamtklicks.
   Ist das Stadtnetz in `r2`, bleiben dort zwei statt drei
   Entwicklungen. Nach einem Pass des Runners und der Pflichtziehung
   behält die Corp bei Wertung in `r2` einen Klick und 21 Credits, in
   `r1` keinen Klick und 20 Credits. In beiden Anordnungen gewinnt
   das Stadtnetz, auch wenn der Ausbauort der letzten Agenda abweicht.
   Die sofortige P3-Wertung folgt weiterhin der Pflicht.

#### Folgekosten bis zur Wertung

Im privaten Simulator erfasst [`observeScoreSiteCosts`](../../../packages/ai/src/plans/corp-score-site-costs.ts)
vor der Zugrestsuche die legalen Installationen derselben Agenda aus HQ
in mindestens zwei bestehende Außenforts. `domain.search.scoreSites`
verbindet die Engine-Prognose je Ort mit den tatsächlich angebotenen
ersten Schritten des Wertungsmoduls. Eine leere Liste `heads` zeigt eine
legale Installation ohne solchen Einstieg. Ein Schritt zum sicheren
Ablegen kann ohne Wertungsprognose in die Suche gehen. Ob der Planer
die Projektion übernimmt, steht in `usesDevelopmentQuote`. Die P3-Pflicht
bei Personalabbau bleibt sichtbar.

Die aktuelle Folge enthält die Installation bereits. Bei einer bedingten
Fortsetzung umfassen die Klicks bis zur Wertung auch die nötigen
Geldklicks. Das Mindestguthaben zu Zugbeginn lässt diese Geldklicks zu.
Für die Netwatch-Einsatzzentrale mit Stadtnetz genügt daher **ein**
Credit zu Zugbeginn, obwohl zwei weitere Entwicklungen je einen Credit
kosten. Bei zwei verfügbaren Credits bleibt ein Klick übrig. Ohne
Stadtnetz sind drei weitere Entwicklungen und drei Credits nötig.
`revalidate` lässt die Gesamtkosten offen. Die Prognose trifft keine
Annahme über eine bestimmte verdeckte Runner-Karte.

**Kontrollierte Fortsetzungen.** Der [Engine-Test](../../../packages/ai/src/simulation/corp-two-scoring-sites.native.test.ts)
vertauscht das Stadtnetz zwischen `r1` und `r2`. Bei sieben Credits
wählt die KI das Fort mit Stadtnetz. Für die Gegenprobe wird nur die
Installation im anderen Fort vorgegeben. Die Corp wählt danach selbst, einschließlich der
Zugwechsel und Pflichtziehungen. Die erste Runde kostet in beiden
Forts drei Klicks und zwei Credits für Installation und zwei Entwicklungen.
Der Runner passt oder spielt *Wetterdaten im Finanzkanal* auf das
ungeschützte HQ. Der erfolgreiche Run kostet die Corp vier Credits.
Alle weiteren Runner-Züge enden ohne Aktion.

| Runner | Ort | Tatsächliche Folge ab der ersten Pflichtziehung | Klicks bis zur Wertung | Credits danach |
| --- | --- | --- | ---: | ---: |
| Passt | Mit Stadtnetz | Zweimal entwickeln und werten. Der übrige Klick installiert Feindliche Übernahme. | 5 | 3 |
| Passt | Ohne Stadtnetz | Dreimal entwickeln und werten. | 6 | 2 |
| HQ-Run | Mit Stadtnetz | Ein Geldklick, zweimal entwickeln und werten. | 6 | 0 |
| HQ-Run | Ohne Stadtnetz | Zwei Geldklicks, Feindliche Übernahme installieren. Nach einem weiteren Runner-Zug und einer Pflichtziehung dreimal entwickeln und werten. | 9 | 0 |

Die Spalten zählen ab dem Start der Untersuchung bis zur Wertung der
Netwatch-Einsatzzentrale für zwei Punkte. Der Weg mit neun Klicks enthält
einen Klick für die zweite Agenda. Acht Klicks dienen der ersten Agenda
und dem Einkommen. Für die spätere Installation in der ersten Zeile
wäre alternativ ein Geldklick auf vier Credits möglich. Das Ausspielen
der zweiten Agenda hat eine eigene Wirkung und ein eigenes Zugriffsrisiko.
Der spätere Weg lässt dem Runner eine weitere Gelegenheit zum Zugriff.

**Vier Credits.** Seit 2d.5 übernimmt die
[Reservierung](../../../packages/ai/src/corp/score/score-protection-needs.ts)
die vier für diesen Ort belegten Entwicklungen. Die Agenda erreicht
direkt die gemeinsame Suche. Die Corp installiert sie im Fort mit
Stadtnetz und behält bei ungestörter Wertung einen Klick übrig.

**Gegenprobe zum früheren Verhalten.** [Das Wertungsprojekt](../../../packages/ai/src/corp/score/score-project-signals.ts)
verwendete damals den sichtbaren Bedarf der Handkarte.
Die [Finanzierung](../../../packages/ai/src/corp/score/corp-score-funding.ts)
meldete für das Fort mit Stadtnetz ein Ziel von fünf Credits. Die
[Zugplanung für die Agenda](../../../packages/ai/src/corp/score/corp-agenda-turn-planning.ts)
stellte die Installation bis zur Finanzierung zurück
(`awaits_published_funding`). Die Engine belegt am konkreten Ort
eine Folge mit vier Entwicklungen. Nach einem Pass ergibt sich in
beiden Anordnungen folgender Unterschied.

- Nach vorgegebenem Geldklick installiert die KI und entwickelt einmal. Nach
  der Pflichtziehung entwickelt sie dreimal und wertet. Ein Credit bleibt.
- Bei der nun frei gewählten direkten Installation entwickelt die KI zweimal
  pro Zug. Bei der Wertung bleiben null Credits und ein Klick. Ein
  nachgeholter Geldklick erreicht denselben Geldstand wie der frühe.
  Vor der Runner-Reaktion sind bei direkter Installation zwei Credits
  weniger verfügbar. Die zeitliche Verteilung ist daher relevant.

Bei drei Startcredits erreichen beide Installationen als sichere Ablage
die Suche. Die geschützte Ablage allein garantiert keine Wertung. Nur
für die Variante mit Stadtnetz belegt die Engine eine bedingte Fortsetzung
mit einem Geldklick und zwei Entwicklungen. Für den anderen Ort bleibt
der Abschluss im nächsten Zug offen.

#### Schutz und Wertungszeitpunkt

**Wann lohnt sich der Aufschub?** Die erste Frage ist, ob der günstigere
Schutz gegen die sichtbaren Werkzeuge reicht. Die zweite ist, welches
andere Ziel der Runner während der Wartezeit angreifen kann. Der
[Engine-Test](../../../packages/ai/src/simulation/corp-defense-score-costs.native.test.ts)
trennt die freie Wahl der Corp, vorgegebene Anfangsschritte und die
Antwort des Runners. Es sind verzweigte Stellungen, keine ganzen Partien.

Die Netwatch-Einsatzzentrale liegt mit drei von fünf Entwicklungsmarkern
hinter einer aktiven Zwickmühle in r1. Zwei Entwicklungen für je einen
Klick und einen Credit bringen die Wertung von zwei Punkten in Reichweite.
F&E ist offen und braucht auch nach der Wertung Schutz. Vor die leere
Zentrale kostet jedes der beiden ICE einen Klick und null Credits.
Der Preis für den Rez fällt erst beim Angriff an.

| Corp-Start | Weg | Klicks für beide Aufgaben | Bezahlt inklusive Rez bei Angriff auf F&E | Eingenommen | Rest nach beiden Zielen |
| --- | --- | ---: | ---: | ---: | --- |
| 6 Credits | Datenwall und sofort werten | 3 | 3 | 0 | 3 Credits, 0 Klicks |
| 6 Credits | Feuerwall, einmal entwickeln, Geld nehmen, nach der Pflichtziehung fertigstellen | 4 | 7 | 1 | 0 Credits, 2 Klicks im Folgezug |
| 7 Credits | Feuerwall und sofort werten | 3 | 7 | 0 | 0 Credits, 0 Klicks |

Die Klicks umfassen die Installation auch dann, wenn die Corp zuerst
wertet. Für die mittlere Zeile sind die ersten drei Klicks vorgegeben.
Für den Vergleich sind der Run auf F&E und das Ende des Runner-Zugs
vorgegeben. Die KIs entscheiden über Rez und Begegnung. Die Corp wählt
im Folgezug selbst die abschließende Entwicklung und Wertung. Bei einem
Pass bleiben nach der späteren Wertung fünf Credits. Ohne Rez ist das
Geld noch vorhanden und kann weiterhin für den Schutz nötig sein.

**Gegenprobe mit festem Angriffsziel.** Ohne passenden Eisbrecher stoppen
beide ICE den Run. Mit Grubb reicht ein Credit für den Datenwall.
Der Feuerwall stoppt den unmittelbaren Angriff auch bei acht Credits.
Bei neun bezahlt der Runner acht Credits für Stärke und einen fürs Brechen,
dann greift er zu. Das gilt für den Stand beim Run. Der Runner kann
zuvor Geld nehmen. Die oberste Karte von F&E ist für die Corp bei der
Wahl unbekannt. Ein Tausch der obersten Karte bei identischer
Deckliste lässt Angebote, Ausschluss und erste Wahl gleich. Nur im Zweig
mit Feindlicher Übernahme bringt der Zugriff einen Punkt.

**Freie Reaktion.** Mit Grubb und einem Startcredit zieht die Runner-KI
bei sofortiger Wertung und bei Aufschub zunächst Karten. F&E wird in
beiden Fällen verschont. Mit vier Credits und zusätzlich installiertem
Codeknacker greift die KI nach dem Aufschub selbst r1 an, bezahlt zwei
Credits und stiehlt die Zwei-Punkte-Agenda. Bei vorgegebenem Run auf F&E
stoppt der Feuerwall denselben Runner. Bei sofortiger Wertung greift er
frei das HQ an und erhält keinen Punkt. Auch ohne anfangs sichtbaren
Codeknacker kann der Aufschub scheitern. Im gesonderten Verlauf mit
vier Credits zieht der Runner ihn, nimmt Geld, installiert ihn und stiehlt
die Agenda in r1. Bei der Entscheidung der Corp ist diese Ziehung unbekannt.

**Wo die Wahl entfällt.** Beide ICE sind vor der lokalen Auswahl vorhanden.
Bei Grubb und einem Credit bevorzugt die Verteidigung den Feuerwall.
Von beiden Installationen erreicht nur dieser Vorschlag den Anfang der
Zugrestsuche. Die [Prioritätsprüfung](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
verwirft ihn wegen `urgent-exact-score-owner:P3`. Der Wertungsplan muss
beginnen. Nach zwei Entwicklungen und Wertung hat die KI von sechs
Credits noch vier und installiert den Datenwall. Mit sieben Startcredits
installiert sie den Feuerwall und kann ihn rezzen. Den Feuerwall bei
sechs Credits einzubauen und trotzdem sofort zu werten lässt beim Angriff
nur den Verzicht auf den Rez zu.

Legt man bei sechs Credits nur die Installation des Feuerwalls vor
F&E fest, baut die KI den Datenwall vor dem HQ auf und entwickelt einmal.
Nach dem Feuerwall-Rez bleibt kein Geld für den zweiten Rez. Im Folgezug muss
die KI erst einen Credit nehmen. Nach der Wertung bleibt ein Klick.
Der im Vergleich verwendete Geldklick vor Zugende spart gegenüber dieser
Fortsetzung einen Klick, lässt aber das HQ ohne ICE.

**Beleggrenze.** Die [optionale Messung](../../../packages/ai/src/plans/corp-defense-score-costs.ts)
verknüpft die Kosten aller noch nötigen Entwicklungen bis zur sofortigen
Wertung mit den ersten Installationsangeboten für HQ und F&E. Sie erfasst
hier Wertungen, die das Spiel weiterlaufen lassen. Sie zieht die festen
Wertungskosten einmal vom Rest nach
Installation und vorgesehenen Rez-Zahlungen ab. Ein negativer Rest zeigt
eine Lücke. Die Zugriffsprognose ist eine eigene Größe. Die Kombination
zweier Prognosen belegt noch keine ausführbare Folge. Nach jedem Schritt
entscheiden die neuen Engine-Aktionen.

- Vier eigene Credits plus drei aus Staatsauftrag ergeben nach zwei
  Entwicklungen zunächst fünf Credits. Die drei befristeten
  verfallen vor dem Angriff. Die Messung weist kein gemeinsames Budget
  aus. Zwei Credits reichen für den Feuerwall nicht.
- Mit einer verbleibenden Entwicklung und zwei getrennten Feuerwällen
  vor F&E und HQ scheitert der zweite Rez bei zehn Startcredits. Bei
  elf gelingen beide. Eine bereits installierte Kopie ist für das
  zweite Ziel nicht mehr verfügbar.
- In den 149 technischen Fenstern trafen an sechs Stellen 21 zentrale
  Installationsangebote auf eine passende Wertung. Bei C2/51–53 war
  der Zugriff bereits ausgeschlossen (6). Bei C3/27–29 enthielt die
  Rez-Auswahl das neue ICE nicht (15). Daraus folgt kein Preis von
  null für seinen Rez. Kein Fall belegt eine frei wählbare Kombination.

#### Ein Geldklick mit mehreren Zwecken

**Der Auftrag steht vor dem Klick fest.** Die Aktion `gain_credit`
verrät nur, dass die Corp Geld nimmt. Den Zweck liefert die gewählte
Instanz von [Wirtschaft](../../../packages/ai/src/corp/economy/economy-plan-module.ts).
Bei einem Auftrag für einen anderen Plan gehören der übergeordnete Plan
und sein konkreter Bedarf zusammen. Dieselbe Verteidigungsinstanz kann
Geld für verschiedene Forts anfordern. Bei der Wertung können mehrere
Orte für dieselbe Agenda in Frage kommen. Das [gemeinsame
Angebot](../../../packages/ai/src/simulation/corp-plan-offers.ts)
bewahrt die einzelnen Anfragen. Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
schließt die anderen Verwendungen derselben Aktion innerhalb der gewählten
Folge aus. Der Geldklick kostet einmal einen Klick und bringt im Versuch
einmal einen Credit.

**C1/65.** Die Corp besitzt drei Credits und einen letzten Klick.
Alle drei Vorschläge erreichen den [Vergleich der Zugfolgen](../../../packages/ai/src/plans/turn-remainder-search.ts).
Der Stand nach dem Klick ist jeweils vier Credits bei null Klicks.

| Auftrag | Grundlage des Ziels | Ziel | Fehlen vor / nach dem Klick | Priorität | Bewertungswert der Folge |
| --- | --- | ---: | ---: | --- | ---: |
| Wertung in r1 | Sechs Entwicklungen für Überlegene Netzbarrieren | 6 | 3 / 2 | P4 | 1 |
| Verteidigung von HQ | Mobile Barrikade installieren und ihren Rez finanzieren | 7 | 4 / 3 | P6 | 230 |
| Allgemeine Liquidität | Höchster sichtbarer Bedarf, hier dieselbe Barrikade vor F&E | 8 | 5 / 4 | P6 | −10.000 |

Die [Wertung](../../../packages/ai/src/corp/score/corp-score-funding.ts)
verlangt eine mehrzügige Finanzierung. Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-defense-funding-facts.ts)
bindet die konkrete ICE-Kopie und das Fort. Der Einbau kostet vor HQ
einen Credit, vor F&E zwei. Der Rez kostet zunächst sechs. Die
[allgemeine Liquidität](../../../packages/ai/src/corp/economy/economy-domain-signals.ts)
orientiert sich an der höchsten sichtbaren Ausgabe einschließlich
vollständig belegter Rez-Kosten. Acht Credits sind hier eine Schwelle
für Handlungsspielraum. Für F&E gibt es dadurch keinen Einbauauftrag.

Im Vergleich zählen zuerst die Verpflichtungen und die Priorität.
Deshalb gewinnt die Wertung trotz des höheren Zahlenwerts der
Verteidigung. Bei gleichem Rang können die Zahlen entscheiden. In
C1/78 gewinnt die HQ-Verteidigung mit 230 gegen −10.000 bei zweimal P6.
Der allgemeine Aufbau erhält schon im Wirtschaftsmodul einen sehr
niedrigen Ausgangswert. Die Zahlen sind interne Vergleichswerte ohne
Einheit. Sie messen weder Gewinnchancen noch den Wert eines Credits.

**Was aus dem Auftrag wird.** Die private [Auswertung der Geldaktionen](../../../packages/ai/src/simulation/corp-credit-uses.ts)
trennt die beste erhaltene Suchfolge je Kandidat, die tatsächliche Wahl
und die danach beobachtete Aktion.

- **C1/65–67.** Die Folge für die Wertung endet nach einem Schritt.
  Die KI plant nach der vorgesehenen Beobachtung neu. Bei null Klicks
  liegt kein Wertungsprojekt mehr vor. Die [Rez-Prüfung](../../../packages/ai/src/corp/defense/defense-rez-discovery.ts)
  berücksichtigt die aktuell gemeldeten Reserven. Sie lässt die
  Datenmaurer in r2 für einen Credit zu. Die Corp beendet den Zug mit
  drei Credits. Der Runner greift anschließend r2 an und trasht die Karte.
- **C1/53–54.** Wertung und Verteidigung haben beide P3. Die Verteidigung
  gewinnt mit 130 gegen −377. Sie fordert elf Credits für die Imperiale
  Garde vor HQ an. Nach dem Geldklick installiert die Corp genau diese
  Kopie vor F&E und bezahlt einen Credit. Der Bedarf für HQ ist bei der
  Installation weiterhin sichtbar. Die Laufzeit meldet eine Fortsetzung
  desselben Verteidigungsplans. Der [Vergleich beider Ziele](#imperiale-garde-vor-hq-oder-fe)
  zeigt, welche Aktion tatsächlich gebunden war.
- **C1/78–80.** Nach dem Geldklick für HQ entfällt der bisherige
  Finanzierungsweg (`route_unavailable`). Der nächste Geldklick bereitet
  bei vier Credits den Forderungseinzug vor. Die Corp erreicht fünf,
  bezahlt fünf und erhält neun. Hier ist die Operation als Fortsetzung
  bestätigt. Ihr Ertrag darf dem vorherigen HQ-Auftrag nicht noch einmal
  zugerechnet werden.

**Gegenprobe mit verändertem Anfangsgeld.** Bei drei, vier oder fünf
Credits in C1/65 gewinnt jeweils die Wertung. Bei sechs ist die erste
Schwelle erreicht und die Verteidigung gewinnt. In allen vier Fällen
folgt der Rez der Datenmaurer. Bei fünf Startcredits kann die Corp die
erreichten sechs durch einen vorgegebenen Zugabschluss behalten. Mit Rez
bleiben fünf. Bei sieben und acht Startcredits rezzt die KI zuerst. Die
Engine weist danach für die Mobile Barrikade vier statt sechs Rez-Credits
aus. Die Wertung in r1 meldet jetzt einen Schutzbedarf mit Ziel zwölf
(`score_protection_gap`). Deshalb muss der Vergleich nach dem Rez
Kosten und Ziele neu bestimmen. Der ausgegebene Credit allein belegt
keine Verschwendung.

**Reichweite.** In den vier technischen Starts entfielen von 61
Wirtschaftsschritten acht auf Operationen und 53 auf einfache Geldklicks.
Die folgende Aufteilung zählt je Klick genau einen gewählten Zweck.

| Zweck | Klicks |
| --- | ---: |
| Wertung finanzieren | 11 |
| Verteidigung finanzieren | 21 |
| Sichtbaren Liquiditätsbedarf decken | 11 |
| Verbleibende Klicks ohne konkreten Ausgabenbedarf nutzen | 9 |
| Konkrete Operation vorbereiten | 1 |

Bei 32 der 53 Klicks gab es mehrere Vorschläge für dieselbe Aktion.
Aus 88 Kandidaten blieben 67 mit mindestens einer Suchfolge. Die jeweils
beste dieser Folgen umfasste jedes Mal nur den Geldklick. Bei fünf
Klicks hatten mehrere Kandidaten denselben Rang wie der Sieger. Zwei
betrafen bestehende Bindungen, zwei P3. Nur C1/78 blieb außerhalb beider
Gruppen. Auch dort führt die Wahl unmittelbar zur selben Aktion. In 51
Fällen belegt das direkt folgende Fenster den Zuwachs. Bei C1/125 und
C3/125 endet die Beobachtung am Aktionslimit.

28-mal folgt unmittelbar ein zweiter Geldklick. In 16 Fällen setzt
die KI den Auftrag bestätigt fort. Zwölfmal entscheidet sie neu.
Dabei bleibt siebenmal derselbe Bedarf bestehen, zweimal ändert sich
der Bedarf innerhalb derselben Kategorie und dreimal wechselt der
Zweck. In C2/76–77 folgt auf die Wertungsfinanzierung allgemeiner
Geldaufbau, in C3/15–16 eine dringende Verteidigung. In C1/78–79
wechselt die KI von der HQ-Verteidigung zur Operationsvorbereitung.

Für die anschließende Prüfung der Bindung den konkreten Bedarf, sein
Ziel und die zulässige Umwidmung mitführen. Die spätere Ausgabe ist
ein Ergebnis der Fortsetzung. Sie darf weder die ursprüngliche Absicht
überschreiben noch vorab in die Bewertung eingehen. Aus einem identischen
Geldklick allein lässt sich keine Trainingspräferenz ableiten.

#### Imperiale Garde vor HQ oder F&E

**Was sich ändert.** In C1/53–54 wechselt der Ort zwischen Geldauftrag
und Einbau. Die [Bewertung der Zentralen](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts)
bevorzugt in beiden Fenstern F&E. Beide Zentralen haben einen gerezzten
Sandsturm und die Dringlichkeit `acute`. HQ wurde bereits erfolgreich
angegriffen. Die KI gewichtet hier den erwarteten Verlust an Agendapunkten
bei einem erfolgreichen Run höher als frühere Angriffe. Mit der sichtbaren
F&E-Schnittstelle greift der Runner auf zwei Karten zu. Für F&E ergeben
sich 15/17 Punkte gegenüber 1/2 in HQ. Das sind keine Wahrscheinlichkeiten
für einen Angriff. Ohne die Schnittstelle sinkt F&E auf 15/34. In der
Gegenprobe mit zwei Klicks installiert die KI die Garde dann vor HQ.

**Wo HQ ins Spiel kommt.** Die Corp hat sechs Handkarten bei einem Limit
von fünf, darunter Überlegene Netzbarrieren. Die [Verteidigung](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts)
wertet den Einbau eines geeigneten ICE vor der bevorzugten Zentrale als
Vorbereitung, die Platz in HQ schafft (`agenda_capacity_defense_conversion`).
Bei nur einer vorhandenen ICE-Schicht lässt sie diesen Weg trotz großer
Finanzierungslücke zu. Beide Einbauten sind legal. Beide kosten einen
Klick und einen Credit. Bei beiden bleibt die unmittelbare Schutzwirkung
`no_progress`. Für HQ entsteht nur ein Finanzierungsbedarf.

Die [Vorauswahl](../../../packages/ai/src/corp/defense/defense-discovery.ts)
sperrt den vorbereitenden Einbau vor F&E bei mindestens drei Klicks,
weil eine Agenda legal installiert werden kann und dort bereits ICE
liegt (`score_precedes_capacity`). Dafür genügt in diesem Zweig die
Installationsmöglichkeit. Das Wertungsprojekt selbst gilt als nicht
ausführbar. Die Sperre trifft den reinen Geldbedarf für HQ nicht.
Er gewinnt den ersten Klick gegen die Wertungsfinanzierung. Danach
bleibt HQ als Bedarf bestehen. Die Sperre entfällt und der direkte
Einbau vor F&E erreicht als P3-Angebot die Suche.

| Kontrollstellung aus C1/53 | Bei zwei Credits | Bei drei Credits |
| --- | --- | --- |
| Drei Klicks | Geld für HQ | Geld für HQ |
| Zwei Klicks | Einbau vor F&E | Einbau vor F&E |

**Welche Bindung bestand.** Der Wirtschaftsschritt verweist auf den
HQ-Bedarf mit genau dieser ICE-Kopie. Seine einzige gebundene Aktion
ist ein Geldklick ohne Ziel. Die [Fortsetzung](../../../packages/ai/src/plans/corp-turn-planner-cutover.ts)
knüpft an dieselbe Verteidigungsinstanz an. Erst die Nachfolgebindung
legt Kopie und Ort für den Einbau fest. Die aktuelle Suche wählt selbst
F&E. Auch ohne den gespeicherten Plan fällt diese Wahl gleich aus.
Damit bleibt der HQ-Bedarf unerfüllt. Einen zugesagten Einbau der Garde
vor HQ hat die Ausführung nicht überschrieben.

Die Folge enthält noch eine zweite Phase für das Erdferkel in HQ,
um die zu große Hand zu verkleinern. Nach dem Einbau der Garde hat
die Corp bereits fünf Karten. Bei C1/55 verwirft sie den Einstieg in
diese Phase (`phase_entry_invalid`) und nimmt einen Credit für das
Wertungsprojekt. Der spätere Einbau des Erdferkels in C1/63 gehört
zum nächsten Zug.

**Was der Einbau leistet.** Beide Varianten bringen die Hand auf fünf
Karten und erhöhen damit den rechnerischen Verlust pro HQ-Zugriff auf
3/5 Punkte. Die [Garde](../../../packages/cards/src/specs/classic/onr_classic_012_imperial-guard.card-spec.ts)
liegt außen und kostet hier zehn Credits zum Rez. Am ersten Kontakt
gab es keinen früheren Einsatz eines lauten Eisbrechers in diesem Run.
Die Corp beginnt mit zwei Credits, nimmt einen Credit, bezahlt einen
für die Installation und nimmt mit dem letzten Klick wieder Geld.
Sie endet mit drei Credits. Der
[Meilenstein](../../../packages/ai/src/corp/defense/corp-defense-turn-planning.ts)
`ice_installed_funding_reserved` belegt keine vollständige Deckung.
Sieben Credits fehlen.

- **Erzwungener früher Angriff.** In allen vier Kombinationen von
  Einbauort und Angriffsziel gibt der Runner seine zehn Credits gegen
  den Sandsturm aus. Er erreicht eine Karte in HQ oder zwei Karten in
  F&E. Beim Anlaufen der Garde ist nur der Verzicht auf den Rez legal.
  Mit neun Credits bleibt das so. Mit zehn rezzt die KI die Garde und
  verhindert den Zugriff an beiden Orten.
- **Freie Runner-Wahl.** Im Original greift der Runner im nächsten Zug
  keine Zentrale an. Nach Einbau vor HQ nimmt er zweimal Geld und greift
  F&E an. Auch das kostenlose Erdferkel in F&E schafft einen Handplatz
  und lässt vier Credits übrig, doch der Runner greift F&E ebenfalls an.
  Der verdeckte ICE verändert hier die Reaktion dieses Runners. Eine
  allgemeine Abschreckungswirkung oder ein geplanter Bluff ist damit
  nicht belegt.
- **Späterer Angriff.** In C1/83 greift der Runner tatsächlich F&E an.
  Die Corp hat neun Credits, die Garde bleibt inaktiv und der Runner
  greift in 96–97 auf zwei Karten zu. Ändert man in 84 nur das Guthaben
  auf zehn Credits, rezzt die KI die Garde. Der Run endet ohne Zugriff.

**Wo sich der Credit erhalten lässt.** In C1/66 gibt die Corp einen
Credit für die Datenmaurer in r2 aus. Überspringt man nur diesen Rez,
holt sie ihn während des Runs auf r2 nach. Verzichtet sie an beiden
Stellen, trasht der Runner die Datenmaurer in dieser Folge trotzdem.
Die Corp erreicht den Forderungseinzug einen Klick früher und kann
danach einen Credit nehmen. Beim folgenden F&E-Run bezahlt sie alle
zehn Credits für die Garde und verhindert den Zugriff. Ihr bleiben
null Credits statt neun. Der Schutz hat einen erheblichen Preis.

**Bewertung für die Planung.** F&E ist als Ziel plausibel. Der frühe
Einbau der Garde entlastet HQ und kann Zeit gewinnen. Eine bezahlte
Abwehr entsteht erst später. Für den Vergleich von Planangeboten den
ersten Zweck erhalten, eine Umwidmung ausweisen und den Restbedarf bis
zum relevanten Run gegen konkurrierende Ausgaben prüfen. Die Gegenprobe
belegt weder eine bessere Siegquote noch eine generelle Pflicht,
zehn Credits zu blockieren. Der [Test](../../../packages/ai/src/simulation/corp-imperial-guard.test-support.ts)
prüft Bindung, Klickgrenze, Mehrfachzugriff und Rez-Schwelle an C1.
Die weiteren Verläufe sind lokale technische Gegenproben.

#### Planbindung und letzter sicherer Klick

**C2/3–5 im technischen Start vor Öffnung der Zielwahl.** Die Corp hat fünf Credits und drei
Klicks. Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-discovery.ts)
kennt bereits in 3 einen finanzierbaren Endlosen Korridor vor HQ.
Sie gibt zunächst nur den Kristallwall vor F&E als nächsten Schritt an
die Zugplanung. F&E hat in allen drei Fenstern die Einstufung
`material`, HQ hat `none`. Die zweite Zentrale erhält trotzdem P3,
weil ihr erster Schutz fehlt und die bevorzugte Zentrale noch kein
gerezztes ICE hat. Das folgt aus der abgeleiteten Schutzpriorität
`boundedFallbackCoveragePressure` und dem [Rang des Verteidigungsauftrags](../../../packages/ai/src/plans/corp-defense-funding-contract.ts).
Es ist keine neu aufgetretene Bedrohung in HQ.

Die erste Bindung enthält zwei Phasen. Der Kristallwall vor F&E ist
festgelegt, danach die Effizienzexperten. Die Operation ist ein
eigenständiges Wirtschaftsangebot P4 ohne übergeordneten Geldbedarf.
Ihr Ertrag genügt später für beide ICE. Eine ausdrückliche Reservierung
für beide lässt sich daraus nicht ableiten. Erst in 5 bindet ein
Nachfolger den Einbau vor HQ.

| Index | Mit laufender Bindung | Nur in 4 neu gewählt |
| --- | --- | --- |
| 3 | Kristallwall vor F&E, fünf Credits | Gleich |
| 4 | Effizienzexperten, acht Credits | Endloser Korridor vor HQ, fünf Credits |
| 5 | Endloser Korridor vor HQ, acht Credits | Effizienzexperten, acht Credits |
| 7–12 | Erst F&E, dann HQ angegriffen. Beide ICE für je vier Credits gerezzt, kein Zugriff. | Gleich |

Beide Installationen kosten je einen Klick und null Credits. Für die
Gegenprobe wurden nur die Zugbindung und die zugehörige
Ausführungsfreigabe vor Schritt 4 aus dem lokalen Testgedächtnis
genommen. Die übrigen Planinstanzen bleiben erhalten. Ab dem Ergebnis
von 5 bis einschließlich 12 sind die Zustandshashes identisch. Die
Suchpräferenz für P3 vor P4 begründet hier keinen strategischen
Gewinn durch einen Wechsel. Bei 6 meldet die Laufzeit in beiden Wegen
`commitment_contract_invalid` und entscheidet über den Zugabschluss
neu. Dieses Signal liegt nach der strittigen Entscheidung.

**Neue Information aus einer echten Aktion.** In einer vorbereiteten
Stellung hat der Runner vier Punkte. Als kontrollierte Abweichung
zieht die Corp in 4 eine Karte, statt die gebundene Operation zu spielen.
Mit der Agenda *Priorisierte Anforderung* kommen drei mögliche Punkte nach HQ.
Die Einstufung von HQ steigt von `none` auf `terminal`. Mit dem letzten
Klick installiert die KI den Endlosen Korridor vor HQ und kann ihn beim
vorgegebenen Run für vier Credits rezzen. Nimmt sie stattdessen Geld,
kommt der Runner zum Zugriff. Ob er die Agenda findet, ist vorab offen.
Beim Ziehen einer Operation bleibt der Verteidigungsauftrag bei F&E.
Die Neuplanung folgt in beiden Fällen aus der abweichenden
Aktion (`material_outcome_deviation`). Der jeweilige Karteninhalt
entscheidet über das Ziel der neuen Planung.

**Unveränderte Geldaktion bei verändertem Schutzbedarf.** Ein getrennter
Belastungstest behält die Bindung an die Effizienzexperten bei. Der
Test setzt vor der ersten Entscheidung zwei oder drei verfügbare Klicks.
Nach dem ersten Einbau variiert er kontrolliert die sichtbare Punktzahl
des Runners und den Bestand an ICE vor F&E. Der Verlust des Kristallwalls
und die Punkteänderung sind konstruierte Zustände. Sie sind keine
Kartenfolge im Original. Die Engine liefert für die Geldaktion in allen
diesen Fällen dieselbe legale Aktion. Der Runner hat im Vergleich vier
Punkte und kann mit einem geeigneten Agendazugriff gewinnen.

| Lage vor dem Geldschritt | Wenn die Bindung bleibt | Bei erneuter Auswahl |
| --- | --- | --- |
| Zwei Klicks, F&E offen, fünf Credits | Geld, Korridor, Rez. Vier Credits übrig. | Korridor, Geld, Rez. Ab dem zweiten Schritt identischer Zustand. |
| Ein Klick, Kristallwall vorhanden, fünf Credits | Geld, Rez des Kristallwalls. Vier Credits übrig. | Zweite Schicht für einen Credit, Rez des Korridors. Null Credits übrig. Beide Wege stoppen den Run. |
| Ein Klick, F&E offen, fünf Credits | Geld, acht Credits, kein ICE vor F&E. Der Runner greift zu und gewinnt im geprüften Verlauf. | Korridor, Rez, ein Credit übrig. Kein Zugriff. |
| Ein Klick, F&E offen, drei Credits | Geld. Kein Schutz vor dem Run. | Auch der neue P2-Geldauftrag schafft keine rechtzeitige Abwehr. |

Der Angriff auf F&E wurde zum Vergleich vorgegeben. Im entscheidenden
Fall wählte ihn der Runner zusätzlich in beiden frei gespielten
Varianten selbst. Der Vergleich hält auch, wenn der Runner die vier
Punkte bereits vor dem Einbau hatte und nur der Schutz entfällt.
Ein Tausch der verdeckten obersten Karte gegen eine Operation lässt
die Corp-Sicht und die Entscheidung im kritischen Fenster unverändert.
Der Zugriff bleibt möglich, der sofortige Sieg entfällt. Maßgeblich
ist die erkennbare Gefahr vor der Entscheidung.

**Ausgangslage in 2d.4 vor der Korrektur.** Beim Übergang zur gebundenen
Wirtschaftsphase erkennt die [Zugplanung](../../../packages/ai/src/plans/corp-turn-planner-cutover.ts)
den höherrangigen Konkurrenten und öffnet die vollständige Suche.
Diese wählt im kritischen Fall die P2-Verteidigung. Danach bestätigt
`resolveSearchedTurnPlannerCutover` die weiterhin ausführbare P4-Aktion
aus der Bindung. Der Vergleich auf `urgent_interrupt` in
`resumePlanInternalContinuation` greift an einer anderen Grenze, wenn
der bestehende Plan einen neuen Abschnitt wählen muss. Ein bereits
festgelegter Folgeschritt erreicht diese Prüfung hier nicht.
`isNewUrgentInterrupt` vergleicht allein Rangklassen. Ob der Bedarf
neu ist und wann die letzte wirksame Antwort verfällt, wird damit
nicht geprüft. Der [Pflichtnachweis](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
der ursprünglichen Folge enthält hier nur `priority-band:P3`.
Er benennt weder das geschützte Fort noch die späteste Reaktion.

Eine zusätzliche Kontrolle mit einer offenen Agenda im Archiv und
eine mit sofort erreichbarem eigenem Sieg führen zu rechtzeitiger
Neuplanung. Hier bekommt die Operation eine [Risikoprojektion](../../../packages/ai/src/runtime/corp-agenda-risk-quote-input.ts)
und die [Prüfung der gebundenen Aktion](../../../packages/ai/src/plans/turn-plan-commitment.ts)
meldet `material_choice_drift`. Diese Beispiele belegen keinen
allgemeinen Schutz vor einer verpassten Frist.

**Folgerung für die Metaebene.** Die Fachmodule sollen Ziel, konkrete
Wirkung, Kosten, Frist und Alternativen liefern. Vor jeder Ausführung
muss der bestehende Zugplaner die gebundene Restfolge mit der besten
rechtzeitig ausführbaren Antwort auf dieselbe Pflicht vergleichen.

- **Festhalten**, wenn die Zusage gültig bleibt und fälliger Schutz
  bereits besteht oder nach dem Schritt rechtzeitig finanzierbar und
  ausführbar bleibt. Ein neuer erster Platz in der Suche allein reicht
  für eine Unterbrechung nicht aus.
- **Neu planen**, wenn die tatsächliche Ausführung abweicht, die
  gebundene Route oder ihre Zusage entfällt oder der nächste Schritt
  die letzte belegte Antwort auf eine fällige Pflicht verbraucht.
  Betroffenes Ziel, Auslöser, Restkosten und Frist mitführen.
- **Ungedeckte Pflicht ausweisen**, wenn keine geprüfte Folge reicht.
  Ein höherer Rang, ein Geldgewinn oder ein unfinanzierter Einbau
  belegt für sich keine Rettung.

#### Fristprüfung im Zugplaner

Der erste produktive Schritt in 2d.5 schützt die letzte Gelegenheit,
eine Zentrale gegen einen möglichen Spielverlust zu sichern.
Die Verteidigung liefert den Nachweis für ihre konkrete Installation.
Der [Zugplaner](turn-campaign-planner.md#111-turnplancommitment) prüft,
ob der gebundene Schritt diese Möglichkeit verbraucht. Entscheidend
sind die laufende Phase und der noch ausführbare Weg. Das gilt auch
bei einer schon zu Zugbeginn bekannten Gefahr.

Im kritischen C2-Fenster blieben nach den Effizienzexperten acht
Credits und kein Klick. Der Endlose Korridor braucht hier einen Klick
und insgesamt vier Credits für Einbau und Rez. Die Corp übernimmt
deshalb die bereits gewählte Abwehr vor F&E. Der Runner beginnt den
Run, die Corp rezzt, der Run endet ohne Zugriff. Ein Credit bleibt.
Der [Regressionstest](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
vergleicht die Zustandshashes mit der [isolierten Aufhebung der Bindung](../../../packages/ai/src/simulation/corp-plan-binding.test-support.ts).

Von 29 kontrollierten Verläufen ändern sich genau vier. Das sind
dieselbe kritische Stellung mit vorgegebenem oder frei gewähltem Run,
der Tausch der verdeckten Karte und die bereits zuvor sichtbare Gefahr.
Mit geschütztem F&E oder einem weiteren Klick bleibt die Geldaktion
gebunden. Bei nur drei Credits kann keine der beiden geprüften Folgen
den Run stoppen. Hier bleibt der Spielverlust im Test bestehen.
Die vier technischen Starts C1–C4 stimmen in allen 480 Aktionen und
Endhashes mit der Referenz überein. Drei enden am Aktionslimit.
Die Varianten erlauben keine Aussage zur Häufigkeit im freien Spiel
oder zur Gewinnquote.

Die Regel betrifft die von der Suche gewählte P2-Installation mit
nachgewiesener neuer Abwehr. Für andere Pflichten braucht die
Zugplanung eigene Nachweise.

#### HQ und F&E in der gemeinsamen Zugplanung

Im zweiten Schritt von 2d.5 gelangen in C2/3 **vier Angebote** in die
Suche. Kristallwall und Endloser Korridor können jeweils vor HQ oder F&E
liegen. Jeder Einbau kostet einen Klick und null Credits, der spätere
Rez vier Credits. Die Corp hat fünf Credits. Jeder Weg ist einzeln
finanzierbar. Für beide Rez fehlen zunächst drei Credits.

Die [Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
hatte zuerst HQ wegen der bevorzugten Zentrale F&E ausgeschlossen.
Von den beiden wirksamen ICE vor F&E blieb durch die lokale Reihenfolge
der Kristallwall. Das Modul erhält jetzt beide Zielvarianten vor dieser
Auswahl. Es gibt auch an, welches ICE es je Fort bevorzugt. Der
[Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
vergleicht die Angebote mit den übrigen Verpflichtungen und den
möglichen Folgeschritten. Im normalen C2-Start enthält die Suche für
jeden Einbau sowohl den einzelnen Schritt als auch die Folge mit
Effizienzexperten. Die vorläufige Aktion des Schedulers zeigt auf HQ.
Die gemeinsame Suche wählt den Kristallwall vor F&E und die Ausführung
übernimmt genau diese Karte und dieses Fort. Bei gleichem Wert gibt die
fachliche Präferenz den Ausschlag. Die freie Eröffnung bleibt wie zuvor.

**Wie wichtig ist das erste Ziel?** Aus derselben Ausgangslage wurden
ein, zwei oder drei Klicks zugelassen. Neben der freien Entscheidung
wurde jeder der vier Einbauten als erste legale Aktion vorgegeben.
Bei zwei Klicks gab es zusätzlich vier Kontrollen mit anschließender
Geldaktion. Die vorgegebenen Einstiege übernehmen keine vorab gebundene
Folge. Der Runner wählte die ersten beiden Runs jeweils selbst.

| Klicks | Beobachtung bis zum Ende des zweiten Runs |
| --- | --- |
| 1 | Wer HQ schützt, verliert in beiden Varianten zwei Agenden aus F&E. Bei Schutz vor F&E endet der erste Run ohne Zugriff. Der zweite erreicht HQ ohne Diebstahl. |
| 2 | Die freie Folge schützt F&E und bringt drei Credits. Nach dem Rez bleiben vier. Bei zwei vorgegebenen Schritten mit HQ und Geld verliert die Corp wieder zwei Agenden aus F&E. Bei vorgegebenem Einbau und freiem zweiten Schritt installiert sie beide ICE. Sie kann nur den ersten Rez bezahlen, HQ bleibt zugänglich und ein Credit übrig. |
| 3 | Alle vier Einstiege erlauben beide Installationen und die Operation. Zwei Rez verbrauchen acht Credits und verhindern beide Zugriffe. |

Die [C2-Regression](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
prüft auch den Wechsel von der vorläufigen zur ausgeführten Aktion.
Die [Wertungskontrolle](../../../packages/ai/src/simulation/corp-defense-score-costs.native.test.ts)
zeigt die Grenze der Auswahl. Mit Grubb stoppen nur die beiden
Feuerwall-Angebote den modellierten Zugriff. Ohne Grubb sind es vier
Angebote. Der Vorrang der unmittelbar möglichen Wertung sperrt in
diesen Fällen alle angebotenen Verteidigungseinstiege.

In den vier technischen Starts erreichten zehn Einbauten in drei von
149 Planungsfenstern den Vergleich. In C1/4 und C2/3 waren es jeweils
vier, in C4/3 zwei. Alle 480 Aktionen und die Endhashes blieben gleich.
Die 19 Varianten aus C2 sind voneinander abhängig. Die beobachteten
Diebstähle erklären die Folgen der Zielwahl in diesem Kartenstand.
Sie liefern der KI keine Information über die verdeckte Reihenfolge
und belegen keine Verbesserung der Gewinnquote.

#### Geld für die zweite Zentrale oder die Wertung

**Stand 14.12.2026.** Die gemeinsame Zugplanung ordnet jedem hier
verglichenen garantierten Geldeingang vor der Wahl einen
[Auftrag](../../../packages/ai/src/plans/corp-funding-orders.ts) zu.
Die bewilligte Wirtschaftsinstanz, ihr übergeordneter Plan und dessen
Bedarf bestimmen den Zweck. Die Ausführung verwendet die gewählte
Aktion einmal. Nach dem Eingang gelten die aktuellen Preise, die neue
Klickzahl und die dann tatsächlich erlaubten Schritte.

**C2/3–5.** Die Corp installiert zunächst den Kristallwall vor F&E.
Bei der erneuten Berechnung meldet die Verteidigung vier Credits für
den Schutz von F&E und weitere vier für den Endlosen Korridor vor HQ.
Beide Einbauten sind kostenlos und kosten je einen Klick. Von den fünf
vorhandenen Credits bleibt nach der ersten Reserve einer frei.
Effizienzexperten bringen die fehlenden drei. Die Operation ist zugleich
als eigenständiges Einkommen verfügbar. Die P3-Finanzierung der
Verteidigung hat Vorrang vor diesem P4-Angebot. Der bisherige allgemeine
Geldschritt erhält daher vor der Ausführung eine neue Bindung. Der
Zugplan reserviert acht Credits und einen Einbauklick. Nach dem tatsächlichen
Eingang bestätigt die Verteidigung die gleiche Kopie für HQ. Auf den
beiden Runs bezahlt die Corp jeweils vier Credits und verhindert beide
Zugriffe.

**Gegenprobe am vierten Schritt.** Die erste Installation bleibt erhalten.
Für jede Zeile und beide Klickzahlen werden das Guthaben und die verbleibende
Zeit am selben Entscheidungspunkt gesetzt. Einmal bleibt die Bindung aktiv,
einmal wird nur diese Bindung gelöst. So entstehen 16 abhängige Verläufe
je Fassung. Beide Seiten entscheiden danach frei. Die folgende Tabelle
zeigt die neue Fassung mit bestehender Bindung bis zum Ende beider Runs.

| Credits vor der Wahl | Ein Klick | Zwei Klicks |
| --- | --- | --- |
| 4 | Einkommen, Zugriff auf HQ | Einkommen und Einbau, ein Credit fehlt für beide Rez. Zugriff auf HQ |
| 5 | Einkommen, Zugriff auf HQ | Drei Credits für den zweiten Schutz, Einbau, beide Runs gestoppt |
| 7 | Einkommen, Zugriff auf HQ | Ein Credit fehlt, die Operation bringt drei. Beide Runs gestoppt |
| 8 | Sofort vor HQ installieren, beide Runs gestoppt | Einkommen und Einbau, beide Runs gestoppt |

Mit acht Credits und einem Klick war die Operation weiterhin legal.
Die bisherige Bindung ließ den letzten Einbau ausfallen. Dadurch erreichte
der Runner HQ. Die neue Fristprüfung gibt der finanzierten Installation
Vorrang. Der Unterschied betrifft den Zugriff. In diesem Versuch
stahl der Runner bei diesem HQ-Zugriff keine Agenda. Unter acht Credits kann der einzelne Klick
die Finanzierung und den Einbau zusammen nicht leisten.

**Wertung und freie Mittel.** In C1/65 bleiben die drei oben beschriebenen
Zwecke und ihre Rangfolge erhalten. Nach dem Geldklick fehlen der Wertung
zwei Credits, der Verteidigung drei und dem allgemeinen Ziel vier.
Nur der Wertungsauftrag ist gewählt. Der nachfolgende Rez verbraucht einen
Credit. Ein Teilbetrag für eine mehrzügige Wertung ist keine Garantie für
ein unangetastetes Guthaben im gegnerischen Zug.

In C2/75–76 erreicht die Corp mit zwei Credits die Schwelle von fünf
für das Wertungsprojekt in r1. In C2/77 nimmt sie einen weiteren Credit.
Der allgemeine Aufbau zielt nun auf neun und hat keinen Empfänger. Im
nächsten eigenen Zug installiert die Corp die zuvor benannte Agenda in
r1 und entwickelt sie zweimal. Drei weitere Entwicklungen und die
Wertung folgen im darauffolgenden eigenen Zug. Der Ausgang belegt die
Identität der Agenda und den Zeitpunkt. Wie viel der zusätzliche Credit
zum Sieg beitrug, bleibt offen.

**Auftragswechsel.** Bei der Imperialen Garde in C1/53–54 bestätigt
die Suche den Einbau vor F&E. Die Finanzierung hatte HQ als Ziel.
Die Zugplanung löst die alte Bindung wegen des geänderten Bedarfs
(`material_target_drift`) und verwendet das aktuelle Suchergebnis.
Die Installation erfüllt den früheren HQ-Auftrag nicht. Beim regulären
Verbrauch des letzten Klicks meldet die Corp das erreichte Zugende als
`route_completed`.

#### Gründe der Ausschlüsse

Für die vier technischen Starts aus 2c ließen sich alle 126 zuvor
ungeklärten Einträge in 58 Planungsfenstern anhand derselben Bindung
am selben Beobachtungspunkt zuordnen.

| Modul | Wartend | Verdrängt | Nachweis fehlt | Ursache im Modul |
| --- | ---: | ---: | ---: | --- |
| [Wertung](../../../packages/ai/src/simulation/corp-score-offers.ts) | 62 | 4 | 0 | 33 benötigen Schutz, 12 dessen Finanzierung, 16 verschieben die Installation am letzten Klick, einer benötigt nach einem Zugriff erneut Schutz. In vier Fällen hat ein laufendes Wertungsprojekt Vorrang. |
| [Wirtschaft](../../../packages/ai/src/corp/economy/economy-discovery.ts) | 5 | 1 | 0 | Viermal fehlt ein Geldschritt. Einmal reicht der Ertrag bis zur Frist nicht. In C1/43 fehlt beim Vergleich mit dem Ziehen nach ICE eine belegte konkurrierende Auszahlung. |
| [Verteidigung](../../../packages/ai/src/runtime/corp-funded-score-protection.ts) | 0 | 0 | 54 | In 31 Fällen fehlt die Engine-Projektion, in 23 ist die zusätzliche Wertungsreserve im geprüften Finanzierungsrahmen nicht abgesichert. |

`consolidation` kennzeichnet die Zusammenfassung desselben Projekts
getrennt vom eigentlichen Hindernis. Bei der Wirtschaft bindet der
[Vergleich vor dem Ziehen](../../../packages/ai/src/corp/economy/score-funding-before-draw.ts)
die konkurrierende Verteidigung an Projekt und Bedarf. Eine offene Lücke
allein belegt keine verpasste Frist.

Bei den 31 Engine-Fällen nennt `trace.quoteFailure` 23 nicht modellierte
Kartenwirkungen, sieben Abhängigkeiten von zusätzlichen Rezkosten und
eine fehlende Pflichtkostenprojektion. In 16 Reservefällen übersteigt
der Bedarf den belegten Finanzierungsrahmen. In sieben fehlt dafür ein
passender Rezzweig. Schutzwirkung und Kosten nach der Installation
bleiben unbekannt. Für einen späteren Vergleich muss zuerst der fehlende
Nachweis erbracht werden.

Die 54 Schutzwege betreffen 41 Bedarfe in 34 Fenstern, gezählt je
Projekt, Bedarf, Agenda, Fort und Fenster. Zu jedem gehört bereits
ein wartender Wertungseintrag. Zwölf davon warten wegen des letzten
Klicks. Ein vollständiger Schutznachweis allein würde diese zeitliche
Einschränkung nicht aufheben. Die ganze Stichprobe enthält 715 lokal
beibehaltene, 344 verworfene, 67 wartende und 54 unbelegte Angebote.

### Wo Alternativen bei der Zuteilung entfallen

Für den ersten strategischen Vergleich muss man **vor der Auswahl der
Verteidigung** ansetzen. In der Zugrestsuche kann eine einzige ICE-Route
übrig sein, obwohl vorher mehrere Vorhaben dieselbe Karte beanspruchten.
Die [Ressourcenmessung](../../../packages/ai/src/plans/corp-resource-probe.ts)
liest die bereits berechneten Prüfungen im selben Durchlauf. Sie erteilt
keine Aufträge an die spielende KI.

| Entscheidung | Erste relevante Einschränkung | Was der Simulator belegt |
| --- | --- | --- |
| Darf die Agenda jetzt beginnen? | [Wertungsprojekt](../../../packages/ai/src/corp/score/score-project-signals.ts) prüft Frist, verbleibende Aktionen, Schutz und Finanzierung. Eine normale Eröffnung braucht häufig zwei Klicks, ein belegtes geschütztes Fenster kann mit einem auskommen. | `direct` enthält die ursprüngliche Bewertung je Agenda und Fort. `reconciled` und `final` zeigen die verbleibenden Geschwisterprojekte und Finanzierungsschritte. Ein zurückgestellter Agendakopf kann weiterhin Schutz benötigen. |
| Welches Wertungsziel erhält Schutz? | [buildCorpDefenseProtectionSignals](../../../packages/ai/src/corp/defense/defense-discovery.ts) sortiert die Vorhaben mit `compareCorpScoreProtectionProjects`. Alle zugelassenen Projekte werden auf ICE geprüft. Die reguläre Auswahl endet beim ersten passenden Auftrag für Installation, Vorbereitung oder Ziehen. Terminale Aufträge werden gesondert behandelt. | `resources.scans` bewahrt Reihenfolge und Ergebnis je Karte. `selected` und `finalSupport` zeigen, für welches Projekt ein Auftrag entstand und was nach der Zuteilung übrig blieb. Unbekannte Einzelrouten können neben einer vollständig belegten Route stehen. |
| Hilft eine weitere Schicht vor HQ oder F&E? | [Beurteilung der Installation](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts) prüft Wirkung, Kosten und bedrohte Rezreserven. Erst danach greift zum Beispiel der Vorrang eines Wertungsorts vor einer zusätzlichen Schicht. | `resources.central` enthält das Ergebnis vor den späteren `exclusions`. Einen nicht weiter reduzierbaren Zugriff und fehlendes Wissen getrennt zählen. Auch ein späterer Filter am selben Ziel belegt keinen zweiten verlorenen Weg. |
| Was finanziert der nächste Credit? | [Bedarf](../../../packages/ai/src/corp/economy/economy-signals.ts) setzt einen aktuellen Auftrag voraus. Ein vorhandener Schutzauftrag kann einen zusätzlichen Geldauftrag für dieselbe Agenda ausschließen. [Economy](../../../packages/ai/src/corp/economy/economy-discovery.ts) prüft die verfügbaren Quellen und die Fortsetzung einer früheren Finanzierung. | `offers`, `assessed` und `finalFunding` unterscheiden Auftrag, bewerteten Einstieg und Übernahme. Bei derselben Geldaktion Planinstanz und Bedarf mit dem Gewinner verbinden. Eine Teilfinanzierung lässt einen Rest offen. |
| Was gelangt zur Suche? | [planCorpProtection](../../../packages/ai/src/plans/corp-protection-allocation.ts) vergleicht den angebotenen Schutzauftrag mit der allgemeinen Verteidigung vor der Bindung. Priorität, akute Gefahr und besondere Eröffnungsfenster gehen ein. | `band` zeigt die gewählte Gruppe und ihre ausführbaren Aktionen. `admission` unterscheidet Planinstanzen, Sperren, ausführbare Routen und erste Schritte vor der Bereinigung. `search` zeigt die verbleibenden Kandidaten und untersuchten Einstiege. Diese Beobachtungen verwenden dasselbe Entscheidungsfenster. |

Die zentrale Gegenprobe ist eine Stellung von Ivory Bastion. Bei sechs
Credits reichten vier für die Wertungsreserve und zwei für den Rez.
Bei fünf blieb nur eine Vorbereitung mit unbestätigter Finanzierung.
Bei sieben erfüllte dieselbe ICE-Kopie die Anforderung von zwei
unterschiedlichen Agenden jeweils für sich. Nur das erste Projekt erhielt
den Auftrag. Vor beiden Zentralen konnte die vorhandene Deckung in dieser
Stellung laut aktueller Bewertung bereits jeden Zugriff verhindern.
Damit ist die frühe Auswahl zwischen zwei Wertungszielen belegt.
Sie liefert für sich kein freies Lernpaar zwischen Zentrale und Wertung.

**Folgerung für das Experiment.** Die erste Messstelle für mehrere
Wertungsziele liegt nach den einzelnen Schutzprüfungen und vor dem ersten
Abbruch in `buildCorpDefenseProtectionSignals`. Für Zentrale gegen
Wertungsort braucht es zusätzlich die zulässigen Zentralenrouten vor den
wechselseitigen Ausschlüssen und vor `selectedDefensePortfolioBand`.
Die Priorität darf erst verglichen werden, wenn beide Wege eine belegte
Wirkung haben und bei geänderter Zuteilung tatsächlich erreichbar sind.
Eine echte Kostenlücke, unbekannte Wirkung oder eine höhere Pflicht
liefert keinen Beleg für eine schlechte strategische Gewichtung.

Die [erste Schnittstelle aus 2d](learned-evaluation.md#2d-gemeinsame-schnittstelle)
setzt bei den geprüften Schutzwegen vor der Auswahl an. Sie befragt
für dieselbe Kopie die bestehende Zentralenbewertung. Zwei erfolgreiche
Einzelprüfungen reichen für die technische Gegenprobe. Für die spätere
Verhaltensänderung bleiben die tatsächliche Knappheit, Frist und freie
Wahl nachzuweisen. Die ursprüngliche Messung aus 2c verwendet weiterhin
`corp-strategy-v2`.

### Woran wir die automatische Ableitung prüfen

Vor der Messung je Deck die erwarteten Zusammenhänge unabhängig von der
generierten Bewertung an den Kartenfunktionen prüfen. Die vier Listen
stellen unterschiedliche Fragen an denselben Algorithmus.

| Liste | Was eine gute Vorbereitung unterscheiden muss |
| --- | --- |
| C1 | Welche Unterstützer verbilligen welche Mauern? Wie verändert sich der Schutz, wenn der passende Unterstützer fehlt? |
| C2 | Welche Einnahmequellen ermöglichen teure ICE-Staffeln? Wann beanspruchen sie selbst den Ort oder die Mittel, die eine Wertung braucht? |
| C3 | Wie viele ICE lassen sich unter Berücksichtigung der Folgeraten tragen? Bleibt ein kurzer Wertungsweg auch ohne neuen Mietkauf? |
| C4 | Welche Kombination verkürzt die offene Zeit der Agenda tatsächlich? Wann fehlt ein Partner für den Markentransfer? |

Pro Liste belegte, übersehene und fälschlich angenommene Möglichkeiten
einzeln berichten. Außerdem in einer privaten Variante einen nötigen
Partner entfernen und in einer zweiten die Stückzahl verändern. Die
Ableitung muss auf die veränderte Funktion reagieren. Ändert sich allein
die Listenkennung, dürfen sich nur gesondert geprüfte Präferenzen ändern.
Diese Prüfung deckt noch keine beliebige neue Kartenkombination ab.

### Die Reaktion auf den Runner

Den Gegner vor der Partie als unbekannt behandeln. Während der Partie
sichtbare Ausrüstung, vorgezeigte Karten, Runziele, tatsächliche Zugriffe,
deren Aktualität und Kosten sowie die dem Runner bekannten Corp-Karten
auswerten. Beobachtungen und Hypothesen mit ihrem Belegumfang getrennt
halten. Ein einzelner Run beweist keine Spezialisierung. Wiederholte
Zugriffe auf F&E sind ein Anlass zur Prüfung, sichtbarer Mehrfachzugriff
ändert zusätzlich das mögliche Verlustausmaß. Ein inzwischen überholtes
Signal darf eine Priorität nicht unbegrenzt festschreiben.

Bei gleicher eigener Liste und Hand zwei Lagen vergleichen. Gegen
bestätigten Druck auf F&E prüfen, ob das verfügbare ICE den Zugriff wirklich
verteuert und wie lange sich die Wertung verschiebt. Bei unergiebigem
Zentralenzugriff und ausreichendem Schutz des vorhandenen Forts prüfen, ob
weitere Verteidigung noch mehr bringt als der nächste Wertungsschritt.
Bei zu wenig Geld oder fehlendem ICE ist getrennt zu belegen, **für welches
Vorhaben** Geld oder Nachziehen benötigt wird. Eine Vermutung über eine
Runner-Hand bleibt eine Schätzung. Die tatsächliche verdeckte Hand,
gegnerische Liste, künftige Kartenfolge und Paarungskennung sind ausgeschlossen.

## Empfohlener Eingriffspunkt

Die [Untersuchung aller zehn Planmodule](corp-plan-decisions.md)
unterscheidet die Auswahl im Fachmodul, die gemeinsame Suche und die
spätere Ausführungsbindung. Das ist die Grundlage für die Erweiterung
der bestehenden Planung in [Phase 2d](learned-evaluation.md#2d-gemeinsame-schnittstelle).

1. **Vor der Partie** die automatischen Bausteine im bestehenden Deckkontext
   ableiten und ihre Abdeckung testen. Zunächst ohne Verhaltensänderung.
2. **Bei der freien Planung** den Vorschlag aus dem Strategieportfolio, die
   gebundene Absicht und den Anlass einer Neubewertung getrennt beobachten.
   Für echte Wechsel des Siegwegs wäre der Vergleich produktiver Kandidaten
   *vor* der Bindung in `buildStrategicIntentState` zuständig. Zuerst klären,
   ob ein fachlich nötiger Auslöser fehlt.
3. **Für die erste Lernfrage** bei unveränderter Absicht in `buildCorpDomain`
   beobachten, welche konkreten Ansprüche vor der Zentralenzuteilung,
   nach der Wertungsplanung und nach dem Ressourcenabgleich bestehen.
   Den ersten Punkt ermitteln, an dem zwei belegte Verwendungen konkurrieren
   und eine verdrängt wird. Sind die Informationen erst nach der Zuteilung
   vollständig, muss der zuständige Planer die konkurrierenden Bedarfe
   vor der Bindung sichtbar machen. Spätere Fakten dürfen nicht rückwirkend
   als Eingabe dienen.
4. **Erst nach Gegenproben** den geschätzten Vorteil einmal am belegten
   Vergleich zweier zulässiger Prioritäten berücksichtigen. Keine
   Doppelwertung als Strategiewert und Planbonus. Ein gemeinsamer erster
   Klick ist möglich, wenn sich die Ressourcenbindung nachweislich
   unterscheidet. Bleiben die Planfolgen gleich, fehlt Reichweite.
5. **Ausführung** bleibt bei den [Corp-Planmodulen](corp-plan-contracts.md).
   `corp.defend_servers` wählt ICE und Rez, `corp.establish_scoring_remote`
   entwickelt den Wertungsort, `corp.score_agenda` bindet die Agenda.
   Wirtschaft und Handmanagement liefern ihre eigenen belegten Beiträge.
   Planer und Engine behalten Kosten, Ziele, Choices und Legalität.
   P0 bis P3 behalten Vorrang. P4/P5 brauchen weiterhin passende Absicht
   oder exakt gebundene aktuelle Evidenz. Eine Empfehlung erteilt keine
   Aktionsberechtigung und löst keine laufende Verpflichtung auf.

Die [Pilotserie](learned-evaluation.md#2-pilotserie) trennt fehlendes
Deckwissen, fehlende Handlungsmöglichkeiten und eine schlechte Gewichtung.
Nur die letzte Frage rechtfertigt den direkten Modellvergleich. Lokale
Prüfprogramme und Messwerte liegen im Hauptcheckout unter
`data/local/learned-evaluation/`. Den aktuellen Versuchsplan führt
die [Umsetzungsstrategie](learned-evaluation.md#übergabe-und-ablage).
