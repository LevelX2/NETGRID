# AI Simulation Test Matrix

Bei einem Vergleich kuratierter und automatisch abgeleiteter Strategien
erhält `simulateAiGame` das Matchformat über `rulesFormatId` und die
vollständigen geprüften Listen über `deckSnapshots`. Für jede so gebundene
Seite stammen Engine-Deck, öffentliche Metadaten und private KI-Quelle aus
demselben Snapshot. Eine zweite Deckangabe für diese Seite oder eine
abweichende Formatbindung bricht vor dem Start ab. Rohe Decklisten bleiben
ohne kuratierte Quellenkennung. `simulation/deck-binding.native.test.ts`
vergleicht eine Standardliste mit ihrer privaten Kopie.

Status: active_current
Stand: 2026-11-15

## Automatische Replayprüfung

Simulationen und KI-Training prüfen im Mittel ein Prozent der Partien.
`simulateAiGame` wählt die Stichprobe anhand von Seed, effektiver Match-ID
und Simulationsseed. Ein fester Bereich des 32-Bit-Hashwerts bestimmt die
Auswahl. Sie verbraucht keinen Spielzufall und bleibt bei Wiederholungen
gleich. Einzelne Serien können mehr oder weniger Treffer enthalten.

Bei einem Laufzeitfehler mit vorhandenem Spielverlauf prüft der Simulator
die aufgezeichneten Aktionen immer. Gezielte Replaytests, Referenzpartien
und ausdrückliche Replaynachweise setzen `replayPolicy: "always"`.
Beim Abbruch vor Spielbeginn gibt es keinen Verlauf zum Nachspielen.
Das Tutorial baut nach einer Aktion nur die neue Tutorialansicht auf.

`replayOk` ist bei Erfolg `true`, bei einer Abweichung `false` und ohne
Prüfung `null`. Nur `false` zählt als Replayfehler. Eine fehlerfreie Serie
kann daher auch ohne Replay vorliegen. Für einen Replaynachweis muss der
Wert `true` sein. Der `progressScore` entspricht der Aktionszahl abzüglich
zehn Punkten pro Laufzeitfehler. Der bisherige Bonus von zehn Punkten für
ein erfolgreiches Replay entfällt.

## Evidenzstufen

| Stufe              | Beleg                                                                                | Zulässige Aussage                                                                  |
| ------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| L1 Unit/Contract   | Parser, Projektion, Scorekomponente, Redaction oder Zustandsautomat isoliert         | Nur der lokale Vertrag ist belegt.                                                 |
| L2 Live Synthetic  | Öffentlicher Chooser mit handgebautem `AiDecisionInput` und plausiblen Gegenaktionen | Produktives Wiring und Auswahl für genau diese synthetische Situation sind belegt. |
| L3 Live Engine     | Engine-erzeugte `PlayerView` und `LegalActions` durch den öffentlichen Chooser       | Reales Spielverhalten für den annotierten Zustand ist belegt.                      |
| L4 Full Simulation | Engine-Spiel mit `applyAction`, Replay und mehreren Seeds                            | Technische Mehrzug-Integration ist belegt; globale Spielstärke bleibt offen.       |

Ein L1- oder L2-Test darf nicht als Ersatz für L3 ausgegeben werden, wenn die
Behauptung eine echte Spielsituation betrifft. Ein grüner L4-Smoke beweist ohne
Szenarioerwartung keine strategisch richtige Einzelentscheidung.

## Unit Tests

| ID       | Bereich                | Erwartung                                                                  | Requirement |
| -------- | ---------------------- | -------------------------------------------------------------------------- | ----------- |
| T-AI-001 | Contract               | AI-Input ist side-neutral für Runner und Corp.                             | V03-REQ-001 |
| T-AI-002 | Visibility             | AI-Input enthält keinen FullState und keine Hidden-Info-Titel.             | V03-REQ-002 |
| T-AI-003 | Controller             | Controller-Typen erlauben Human, AI und Replay ohne Engine-Regelautorität. | V03-REQ-003 |
| T-AI-004 | Runner AI              | Runner-KI wählt nur LegalActions und kann Access/Steal priorisieren.       | V03-REQ-004 |
| T-AI-005 | Corp AI                | Corp-KI wählt Mandatory/Score/Rez/Economy/Remote-Aufbau priorisiert.       | V03-REQ-005 |
| T-AI-006 | Ausführungsfehler      | Ungültige Entscheidung scheitert sichtbar ohne Ersatzaktion.               | Controller  |
| T-AI-007 | Forbidden Fields       | Serialisierter AI-Input enthält keine verbotenen Felder.                   | V03-REQ-002 |
| T-AI-008 | Determinismus          | Gleicher Input ergibt gleiche Entscheidung.                                | V03-REQ-007 |
| T-AI-011 | Explanation            | Decisions enthalten Reason-Code und Erklärung.                             | V03-REQ-010 |
| T-AI-012 | Explanation Visibility | Erklärungen leaken keine verdeckten Kartentitel.                           | V03-REQ-011 |

Für T-AI-006 gilt der [Fail-closed-Vertrag](controller-contract.md#fail-closed-und-coverage).

## Scenario/Integration

Die folgenden drei `scenario-v0.3`-Dateien sind historische, deklarative
Szenariobeschreibungen. Sie besitzen keinen ausführenden Testconsumer und
sind kein aktueller Integrationsnachweis. Die ausführbaren Nachweise stehen
im Abschnitt [Aktuelles Live-Engine-Gate](#aktuelles-live-engine-gate).

| ID         | Szenario                  | Erwartung                                                        | Datei                                              |
| ---------- | ------------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| SCN-AI-001 | Runner stiehlt R&D-Agenda | Runner-KI wählt Access und Steal legal.                          | `data/scenarios/ai-runner-steals-rd-agenda.json`   |
| SCN-AI-002 | Corp scored Remote Agenda | Corp-KI kann Install/Advance/Score-Pfad wählen.                  | `data/scenarios/ai-corp-scores-remote-agenda.json` |
| SCN-AI-003 | KI-vs-KI Smoke Replay     | Simulation endet reproduzierbar mit StateHash und Replay-Erfolg. | `data/scenarios/ai-vs-ai-smoke-replay.json`        |

Die Corp-Scoring-Liveness wird zusätzlich durch drei Engine-nahe
Decision-Checkpoint-Familien für D39, D60 und D78 aus
`match_9f8cecdd78b35d0e` geschützt. Der D60-Mehrzugtest hält Agenda,
Zielremote und Schutzmeilenstein konstant und verbietet ein mit den aktuellen
Credits wanderndes Economy-Ziel. D39 prüft die fachliche globale
Defense-Allokation samt R&D-Breach-Historie; D78 verlangt für einen legalen
Remote-Schutzkandidaten eine konkrete Providerbewertung oder einen
zustandsbezogenen Ablehnungsgrund. Keiner dieser Tests schreibt eine konkrete
Karte oder einen bestimmten Zielserver als Produktregel fest.

## Aktuelles Live-Engine-Gate

- `packages/ai/src/evaluation/real-engine-decision-corpus.test.ts` verlangt
  echte erwartete oder riskante Engine-Actions plus plausible Gegenaktion.
- `packages/ai/src/evaluation/real-engine-live-runtime.test.ts` leitet alle 20
  annotierten Verhaltensszenarien durch `chooseAiAction` und prüft Legalität,
  Determinismus sowie erwartete und verbotene Aktionstypen.
- Die Mutation Witness mit einer kontextblinden Auswahl muss dieses Gate
  nachweislich verletzen.
- Der Korpus umfasst 53 unterschiedliche Engine-Szenarien. Für die
  Laufzeitentscheidung erhält die KI die tatsächlich verwendete Deckliste.
  Separat ausgezeichnete Deck-Doctrine-Snapshots sind reine Diagnostik.
  Fälle mit zufälliger Aktionswahl werden mit Quote und Apply an der Engine
  geprüft.
- `packages/ai/src/evaluation/real-engine-default-runtime.test.ts` führt alle
  53 Eingaben zusätzlich durch den öffentlichen Chooser ohne Modusoverride.
  Es prüft die aktuelle LegalAction und StateVersion, Root und Executor,
  Route, zertifizierten Head, rematerialisiertes Commitment und angebotene
  Choice-Optionen. Planentscheidungen benötigen `cutover` und
  `turn_plan_commitment`; das einzelne zwingende Engine-Fenster benötigt
  seine eigene `engine_window`-Bindung. Das ist Wiring- und Vertragsnachweis,
  keine zusätzliche strategische Annotation aller 53 Szenarien.
- Gegenproben dieses Gates müssen den expliziten Vergleichsmodus trotz
  legaler Action sowie beschädigte Owner-, Action-, Ziel-, Versions- und
  Choice-Bindungen erkennen. Die kontextblinde Gegenprobe des
  Verhaltensgates bleibt zusätzlich erforderlich.
- `packages/ai/src/simulation/simulation-harness.test.ts` prüft zusätzlich zum
  Golden Seed drei verschiedene deterministische Live-Verläufe.

## Benchmarkprofile

Die Kennzahl `runnerEconomySkippedFor*` ordnet das Ökonomiefenster der
gewählten Aktion zu. Ungenutzte Gelegenheiten für Druck, Contest,
Breaker-Installation oder Trash werden separat erfasst. Die Coverage-Metrik
erfasst nur einen von der Pfadprüfung als fehlende Breaker-Abdeckung
klassifizierten Block. Kredithürden haben eigene Kennzahlen. Beim Holdout
prüfen Rekonstruktion, Legalität und Redaction jeweils den eigenen Schritt.
Ein als ausgewertet markierter Fall ohne bestätigte LegalAction verfehlt
das Legalitätsgate. Simulator und Holdout führen zufällige ICE-, Trace- und
TurnPlan-Entscheidungen über das aktuelle Engine-Angebot aus und werten die
tatsächlich ausgewählte LegalAction aus.

Der Zufallsbenchmark bindet Pflichtauswahlen direkt an das aktuelle
Engine-Angebot. Er zieht aus den auswählbaren Optionen mit dem gesetzten
Simulationsseed und beachtet die vorgegebene Anzahl. Die Redaction-Prüfung
berücksichtigt auch die ausgegebenen Simulationszusammenfassungen.

Die `simulationId` identifiziert die geordnete Seedliste und die effektive
Konfiguration eines Profils. In den SHA-256-Fingerprint gehen die
Controllerprofile, die Deckbindung, die Spielgrenzen und beim
`current_candidate` die gebundenen Einstellungen der Regressionstestfälle
ein. Zum Vergleich verschiedener Quellstände gehört zusätzlich der Commit.
Die mittlere Aktionszahl ist bei
einem Lauf ohne Aktionen null. Der Ergebnisanteil `runtime_failure` macht
technische Abbrüche sichtbar. Eine höhere technische Abbruchrate lässt das
Quality Gate auch bei intaktem Replay scheitern.

Die Timeout-Rate ist der Anteil der erfassten Aktionen mit Timeout
an allen erfassten Aktionen des Profils. Bei null Aktionen beträgt
die Rate null. Beide Quality Gates vergleichen die ungerundeten
Profilraten. Die Auswahl außerhalb der LegalActions und die Ablehnung
bei der Engine-Revalidierung zählen zu `illegalActions`. Sonstige
technische Fehler zählen zu `runtimeFailures`, auch vor der
ersten Aktion. Das Doctrine-Gate bewertet beide Zähler getrennt.
Im Bericht zählt `runtimeFailureEventDelta` die Differenz einzelner
technischer Fehler. `runtimeFailureDelta` vergleicht die Zahl der mit
`runtime_failure` beendeten Spiele.

Die strategische Planwiederholung ordnet Fortschritt nur der handelnden
Seite zu. Ein Planabbruch ohne Grund erfordert drei beobachtete eigene
strategische Entscheidungen mit jeweils einem anderen Plan als dem
ausgewerteten, ohne Fortschritt, gemeldeten Abbruchgrund oder Ablauf. Ein kürzerer Export lässt die Aussage
offen. Benchmarks dieser beiden Kennzahlen benötigen denselben Messvertrag.
Encounter-Effektzähler werten die zugehörige Evidence aus Runner-Aktionen aus.
Die Remote-Contest-Rate zählt je Spiel, Turn und Fort. Ein Versuch geht in
den Zähler ein, wenn das angegriffene Fort zum Zeitpunkt des Run-Starts
contestierbar war. Blocker werden am betroffenen Fort erfasst. Für die
Run-Reserve zählt die letzte beobachtete Access-Reserve je Run. Bekannte
ICE-Pfade verwenden das Trace-Profil und Corp-Creditbudget der Entscheidung.
Bei Trash-Entscheidungen erfasst der Benchmark das legale Angebot, die
ausgeführte Trash-Aktion und den ausdrücklichen Verzicht. Die Bewertung der
verbleibenden Creditreserve wird zusätzlich erfasst. Wiederkehrende Credits
werden getrennt vom erschöpfbaren Vorrat einer Kampagne bewertet.

Advancement, Score und Steal werden im Simulator über dieselbe Instanz einer
Agenda verbunden. Die Simulationszusammenfassungen enthalten daraus nur
Zählwerte und Zugabstände. Die Entstehung eines Remotes kommt aus der
Änderung des Spielzustands. Konversionen zählen die Folgeaktion am konkret
entstandenen Remote. Im Soak werden unterschiedliche Seeds und die Anzahl
ihrer tatsächlich gestarteten Spiele getrennt ausgewiesen.
Das R&D-Regressionsfixture für wiederholten Zugriff erzeugt den beobachteten
Vorzustand durch Engine-Aktionen mit einer fest gebundenen Deckpaarung.
Vor der Wahlprüfung muss der aktuelle Belief die bekannte, unveränderte und
geringwertige R&D-Oberkarte bestätigen.

Die Activity-Vorschläge der Selfplay-Snapshot-Auswertung reservieren einen
stabilen Namenssuffix für die Snapshot-ID. Ein langer Szenariohinweis darf
diese Zuordnung nicht abschneiden.

Die Simulationswertung des Remote-Schutzes unterscheidet aktive
Root-Schutzkarten von einer aktuell Engine-legal bezahlbaren Rez-Option
im betrachteten Creditbudget. Aktiver Root-Schutz trägt 35 Punkte je Karte.
Eine bezahlbare weitere Option trägt einmal 28 Punkte. Unbezahlbare
ungerezzte Root-Karten tragen keine Schutzpunkte.

Zielwechsel und ICE-Installationsreihenfolgen werden innerhalb eines Matches
gezählt. Die Kreditreserve zählt je Runner-Zug höchstens einmal. Ein Run mit
beobachtetem Zugriff zählt auch bei Multiaccess einmal. Der Druckindikator
für spielbare Karten im Runner-Handeinsatz zählt nur Kartenaktionen.
Das Doctrine-Gate prüft Laufzeitabbrüche des Kandidaten auch bei gültigem Replay.
Tatsächlich erzeugte Tags werden anhand des Engine-Ergebnisses und der
unterbrochenen Zugphase zugeordnet. Ein begonnenes Trace-Angebot wird als
Quellenaktion erfasst, bis ein Engine-Ergebnis den Tag belegt.

Strategische Fortschrittsmetriken verwenden die aktuell erzeugten
Plan- und Ergebnisnachweise. Der Profilvergleich bildet das Delta für jede
reell erzeugte Kennzahl. Beide Profile müssen dieselben Kennzahlen mit
endlichen Werten liefern. Corp-Score-Fenster stützen sich auf aktuell
angebotene Engine-Score-Aktionen. Die Runner-Ökonomiediagnose erkennt
Run-Starts am neuen Engine-Run und prüft das tatsächlich angegriffene Ziel.
Bei umgeleiteten Zugriffen zählt der Zugriff am tatsächlichen Ziel. Die
Entscheidungsdiagnose ermittelt Alternativen aus auswählbaren Optionen,
gültigen Anzahlen und der Engine-Vorgabe zur Auswahlreihenfolge.
Die Qualitätsmetriken zählen unzulässige Aktionsversuche anhand der
tatsächlichen Ablehnung. Technische Abbrüche gehen in die Gesamtauswertung
der Laufzeitfehler ein. R&D-Entfernungen zählen auf Ebene der Zugriffsaktion.
Die Position im Stapel bleibt ohne Engine-Nachweis offen.

## Vergleichsevidenz und Standardmodus

Verhaltensfälle im expliziten `legacy_compare` tragen `[legacy_compare]` im Namen.
Prüfungen beider Modi sind als `[mode comparison]` benannt. Das gilt auch,
wenn der Override in einem gemeinsamen Testhelfer sitzt. Andere Tests
derselben Datei behalten ihre eigene Evidenzstufe. Ein Dateiname mit
`live`, `cutover` oder `real-engine` allein beweist keinen Standardmodus.
Negative Modus-Gegenproben des Default-Gates sind als solche benannt.

| Vergleichsfamilie | Belegte Eigenschaft | Ergänzender Standardnachweis |
| --- | --- | --- |
| Runner-Sicherheit, wiederholte Central-Runs, Strategie- und Debugfixtures | Scheduler-Vergleich für die ausdrücklich benannte Situation | Default-Engine-Gate und dessen 20 strategisch annotierte Szenarien |
| Corp-Rez-, Encounter-, Punish- und Ambush-Verträge | Exakte Route, Quote oder Owner-Bindung im Vergleichsmodus | Default-Engine-Gate; spezialisierte Default-Tests bleiben für Kartenbehauptungen nötig |
| Fetal AI, Pirate Broadcast und Shadow-Baseline-Simulation | Vergleichsverlauf oder gebundener technischer Kartenpfad | Kein pauschaler Default- oder Spielstärkennachweis |

Der Run-Evaluator-Grenztest löst mit dem TypeScript-Symbolgraphen den
tatsächlichen Produzenten auf. In-memory-Gegenproben prüfen Importalias,
Namespacezugriff und Reexport; ein Kommentar mit dem Symbolnamen darf
keinen Verstoß erzeugen. Die Funding-Strukturprüfung folgt der aktuellen
Funding-Funktion und ihrem AST statt einer bestimmten Schreibweise von
Optional Chaining oder Zeilenumbrüchen.

## Server/UI

| ID           | Bereich                 | Erwartung                                                                       |
| ------------ | ----------------------- | ------------------------------------------------------------------------------- |
| T-SRV-AI-001 | Human Runner vs Corp-KI | Match startet aktiv und Corp-KI handelt automatisch bis Runner dran ist.        |
| T-SRV-AI-002 | Human Corp vs Runner-KI | Runner-KI handelt automatisch nach Corp-Zug.                                    |
| T-SRV-AI-003 | KI-vs-KI API            | Simulation liefert side-sichere Summary ohne FullState.                         |
| T-WEB-AI-001 | UI                      | Moduswahl und Simulationsergebnis sind ohne Engine-Import im Browser verfügbar. |

## Gates

Die [Testregeln](../../runbooks/testing.md#prüftiefe-wählen) bestimmen die
Auswahl. Die folgenden Befehle stehen zur Verfügung. Für lokale Gesamtläufe
ist ein ausdrücklicher Nutzerauftrag erforderlich.

- `corepack pnpm --filter @netgrid/ai test`
- `corepack pnpm test:ai:shards`
- `corepack pnpm check:ai`
- `corepack pnpm check:ai-deck-doctrine-strategy`
- `corepack pnpm check:proteus-ai-readiness`
- `corepack pnpm --filter @netgrid/server test`
- `corepack pnpm lint`
- [Vollständige Typprüfung über GitHub](../../runbooks/testing.md#typescript-prüfungen)
- `corepack pnpm test`
- `corepack pnpm build`

Beim vollständigen KI-Testlauf startet `corepack pnpm test:ai:shards`
drei feste Shards parallel, jeder mit genau einem Vitest-Worker.
`corepack pnpm --filter @netgrid/ai test` bleibt
als serieller paketnaher Diagnosepfad erhalten. Nur bei nachgewiesenem
Speicherdruck oder Instabilität wird auf
`corepack pnpm test:ai:shards:serial` zurückgefallen.

Auf Rechnern mit 16 GB RAM laufen der vollständige AI-Typecheck und die
drei AI-Testshards nacheinander. Der Typecheck kann allein rund 7,5 GB RAM
belegen; parallele Ausführung mit den Shards führte lokal zu weniger als
0,5 GB freiem RAM und stark verlängerten Laufzeiten. Die drei Testshards
bleiben untereinander parallel; weitere speicherintensive Gates warten
auf ihren Abschluss.
Das konfigurierte Heaplimit des Paket-Typechecks steht im Skript
`typecheck` in [packages/ai/package.json](../../../packages/ai/package.json).
Erreicht der Check dieses Limit, lässt sich derselbe strikte Check zur
Diagnose mit einem höheren Heaplimit allein für seinen Prozess ausführen.
Das ändert weder den Prüfgegenstand noch behebt es einen Typfehler.

## Konsolidierter Prüfstand

Der lokale [Prüfbericht vom 2026-11-07](../../Berichte/Tests-2026-11-07/pruefbericht.json)
bindet die Abnahme an Quellcommits, Inhaltsmanifeste und SHA-256 der Logs.
Alle 292 ursprünglich offenen Quellpfade einschließlich Löschungen sind in
den Main-Konsolidierungscommits enthalten; die Zuordnung ist im Bericht geprüft.

Der vollständige Dreishardlauf auf dem sauberen Main-Commit `8fad19158`
umfasst 8.943 Tests in 1.088 Dateien: 8.941 bestehen, zwei Testerwartungen
verlangen noch eine überholte Ausführungsreihenfolge beziehungsweise den
Coverage-Owner für eine aktuelle Handpuffer-Vorbereitung. Commit `7cebea16e`
korrigiert ausschließlich diese beiden Tests. Die gezielte Nachprüfung ihrer
17 Fälle besteht vollständig. Die Abnahme aller 8.943 Fälle verbindet damit
den vollständigen Lauf mit dieser Nachprüfung bei identischem produktivem KI-Code.

Der Recovery-Fall prüft die aktive Defense-Route mit Handpuffer vier und
gleichzeitig das bereits geplante konkrete Rückholziel. Der noch nicht
ausgeführte Recovery-Plan erhält keine ausgewählte Action. Der Trace-Fall
bindet dieselbe sichere Ziehaktion an den tatsächlichen Defense-Owner und
dessen Step; die getrennten Trace-Geld- und Engine-Gegenfälle bleiben erhalten.

Zusätzlich sind 6.182 weitere Pakettests, acht Root-Vertragstests, 57
Werkzeug-/Guardfälle, 26 statische Gates, die Typechecks aller zehn Pakete
einschließlich strikter Browsertests, der Web-Produktionsbuild und 16
Firefox-Browserfälle abgedeckt. Wiederverwendete unveränderte Paketprüfungen,
die gezielte Server-Nachprüfung nach Anpassung eines lokalen Integrationstest-
Zeitlimits und sämtliche Quellbindungen sind im Bericht einzeln ausgewiesen.

Jede Gate-Aussage benennt Commit und zusätzliche Arbeitsdateien des
geprüften Standes. Ein aus `HEAD` erzeugter Worktree enthält offene
Main-Änderungen nicht automatisch. Vor einem Vergleich sind relevante
Reparaturen über Inhaltsnachweise einem vollständigen Prüfstand
zuzuordnen; ein Gegenlauf auf demselben alten Commit ersetzt diese
Abgrenzung nicht.
