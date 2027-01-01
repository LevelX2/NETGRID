# Teststufen und Paketgrenzen

Stand: 2026-12-29

Das Projekt [Better Tests](better-tests/better-tests.md) führt die laufende Überarbeitung,
ihren Bearbeitungsstand und offene Nachweise. Diese Seite führt die gemeinsamen
technischen Verträge für Testqualität, Auswahl und Paketgrenzen.

## Verbindliche Teststufen

Die [projektweiten Testregeln](../runbooks/testing.md#prüftiefe-wählen)
bestimmen, welcher Prüfumfang für eine Änderung erforderlich ist. Die folgende
Tabelle beschreibt die verfügbaren Teststufen. Lokal nur die direkt
betroffenen Tests ausführen. Breite und vollständige Läufe erfordern
einen ausdrücklichen Nutzerauftrag.

| Stufe     | Befehl                                                                 | Zweck                                                    |
| --------- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| Paketnah  | `corepack pnpm --filter <paket> exec vitest run <Testdatei>`           | Direkt betroffene Unit- und Regressionstests             |
| Verträge  | `corepack pnpm test:contracts`                                         | Shared-Verträge sowie Phase-1- und Sichtbarkeitsverträge |
| AI-Shards | `corepack pnpm test:ai:shards`                                         | Vollständige AI-Suite in drei stabilen Vitest-Shards     |
| Full Gate | [Typprüfung](../runbooks/testing.md#typescript-prüfungen), `corepack pnpm test`, `corepack pnpm build` | Ausdrücklich beauftragte Gesamtprüfung                   |

Der Sammelbefehl startet die drei festen AI-Shards im lokalen Normalfall
parallel. Jeder lokale Shard bleibt intern auf genau einen Vitest-Worker begrenzt.
Damit nutzt der vollständige AI-Lauf mehrere CPU-Kerne, ohne die
Determinismus-, Speicher- und Zustandsrisiken einer beliebig hohen
Worker-Anzahl innerhalb eines Testprozesses einzugehen. Der Sammelbefehl wartet
alle drei Ergebnisse ab und schlägt fehl, sobald mindestens ein Shard rot ist.

Für den parallelen Lauf bündelt `scripts/run-ai-test-shards.mjs` die
benötigten KI-Module und Paketimporte einmal mit esbuild. Öffentliche und
interne Zugriffe auf dasselbe Modul verwenden gemeinsame Codeabschnitte.
Jeder Lauf hat ein eigenes temporäres Verzeichnis. Vitest lädt Tests und
Testhilfen an ihren ursprünglichen Pfaden und isoliert lokal jede Testdatei
in einem eigenen Prozess. Die paketnahen `test:shard:1`, `:2` und `:3` sowie
der serielle Diagnosebefehl verwenden weiterhin die Originalquellen.

Der gebündelte Runner akzeptiert optional genau einen Shard aus der lokalen
Dreiergruppe oder der CI-Sechsergruppe. Der Index beginnt bei eins und darf
die Gruppengröße nicht überschreiten. Beispielsweise startet
`corepack pnpm test:ai:shards --shard=3/3` ausschließlich den dritten Shard
mit derselben Bündelung, Dateiauswahl, Vitest-Konfiguration und einem Worker.
Ohne Argument laufen weiterhin alle drei Shards parallel; andere oder mehrere
Argumente werden vor Bündelung und Prozessstart abgelehnt. Start- und
Endmeldung nennen die ausgewählte Gruppe. Ein vollständiger Nachweis verlangt
die erfolgreichen Abschlüsse aller Shards derselben Gruppe auf demselben Quellstand,
auch wenn sie wegen Speicherdruck getrennt ausgeführt werden.

### Laufzeitgewichtete CI-Shards

Die sechs CI-Shards des gebündelten Runners verwenden
`scripts/ai-test-sequencer.mjs`. Statt gleich vieler Dateien erhalten die
Gruppen möglichst gleich viel gemessene Arbeit: Die längsten Dateien werden
zuerst der aktuell am wenigsten belasteten Gruppe zugeordnet; Dateipfad,
Dateianzahl und Gruppenindex lösen Gleichstände deterministisch auf.
Die lokale Dreiergruppe und die paketnahen Originalquellen-Shards verwenden
weiterhin die bisherige Vitest-Auswahl.

**Messstand je Lauf.** Der Job `AI timing plan` bestimmt einmal den neuesten
verfügbaren Schlüssel für `netgrid-ai-timings-v1-`. Alle sechs Jobs und
die Auswertung laden exakt diesen Stand. Verschwindet er während des Laufs,
scheitert die Auswahl sichtbar. Bei leerem Cache und lokal gilt die
versionierte Startmessung in `scripts/ai-test-timings.json`. Der Sequencer
meldet die Run-ID, die Dateizahl und die Summe der Gewichte. Diese Summe ist
Arbeitszeit über alle Worker. Sie enthält weder Checkout noch Installation.

**Automatische Aktualisierung.** Auf `main` erfasst der zusätzliche
Vitest-Reporter je Datei die Dauer der Tests und Hooks sowie das Projekt.
Nach erfolgreicher Paketmatrix prüft `scripts/update-ai-timings.mjs` alle
sechs Berichte gegen Run-ID, Commit und die aus den aktuellen Testpfaden
rekonstruierte Verteilung. Jeder Pfad muss genau einmal im vorgesehenen
Shard vorkommen. Fehlende, doppelte oder ungültige Messungen stoppen die
Aktualisierung. Nur der vollständige Stand erhält einen neuen Cache-Schlüssel.
Pull Requests lesen die Gewichte. Sie veröffentlichen keine Messungen.

Zur Korrektur unterschiedlicher Runner-Geschwindigkeiten dient je Shard der
Median aus aktueller Dauer geteilt durch bisherige Dauer. Dafür müssen
mindestens zehn Vergleichsdateien mit bisher mindestens 500 ms vorliegen.
Bei weniger Daten wird die Dauer direkt verwendet. Neue Messungen und
bisherige Dauer zählen jeweils zur Hälfte. Neue Dateien erhalten vor ihrer
ersten Messung den Median der Gewichte, danach ihre volle normierte Dauer.
Entfernte Dateien entfallen. Für Quelltests und ab zehn Sekunden Testdauer
werden einmalig 6.059 ms für Start und Importe eingerechnet. Vor dem
nächsten Vergleich wird dieser Anteil wieder herausgerechnet.

**Startmessung.** Die normalisierten Mediane der Läufe
[432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536),
[434](https://github.com/LevelX2/NETGRID/actions/runs/52005143783) und
[435](https://github.com/LevelX2/NETGRID/actions/runs/52006367764)
enthalten die Aufteilung von Manhunt und drei weitere Teilungen nach
[437](https://github.com/LevelX2/NETGRID/actions/runs/52019391383).
Der Aufschlag stammt aus der Setup- und Importdauer pro isoliertem Prozess
und vier gemeinsam genutzten Workern. Für die neueren Dateien dienen die
[Messungen vom 30.12.](https://github.com/LevelX2/NETGRID/actions/runs/52788282801).
Die 22 Meister-Dateien starten mit Schätzungen aus den dort ausgewiesenen
Einzelfallzeiten. Die [Testvorlagen](../../packages/ai/src/simulation/meister-money-clicks.test-support.ts)
teilen Kartenkatalog und identische Ausgangsstellungen. Jede Variante erhält
eine eigene Kopie. Entscheidungen, Gegenproben und Replays laufen separat.

`node --test scripts/ai-shard-partition.test.mjs` prüft die Gewichtung,
Wachstum und Entfernung, Eingabefehler, Reproduzierbarkeit und die echte
Vitest-Discovery. Für die CI-Sechsergruppe muss die disjunkte Vereinigung
exakt der regulären KI-Auswahl entsprechen; die lokale Dreiergruppe muss
der unveränderten Vitest-Auswahl entsprechen. Es werden dabei keine
KI-Testkörper ausgeführt. Diese Prüfung gehört zu `test:ci-tools`.

Die sechs CI-Shards nutzen bis zu vier Worker, je
nach Kernen und 3,5 GiB Arbeitsspeicher pro Worker, und
verwenden sie für kurze gebündelte Dateien weiter (Projekt `shared`,
`isolate: false`). Dateien mit Modul-Mocks, Spies oder Quellimporten und Dateien ab
zehn Sekunden Messzeit behalten einen eigenen Prozess und laufen zuerst.
`shared-worker-setup.test-support.ts` leert vor jeder Datei das
Plan-Gedächtnis. Neuer Modulzustand in KI oder Engine kann dort Dateien
gegenseitig beeinflussen: Ist ein Test nur in einem CI-Shard rot, ihn einzeln
mit `corepack pnpm --filter @netgrid/ai exec vitest run <Datei>` gegenprüfen
und den Zustand zurücksetzen. Die drei lokalen Shards bleiben unverändert.

`scripts/ai-test-imports.mjs` verfolgt die relativen TypeScript-Importe
einschließlich der Hilfen aus der Engine und dem Verzeichnis `tests/`.
Die Zuordnung zum Quellpfad vererbt sich über die Importkette, etwa bei
`vi.mock`, Spies und nicht aufgelösten Modulpfaden; `vi.fn` und
`vi.restoreAllMocks` allein ersetzen kein Modul. So ersetzen Mocks die
Registry, die der geprüfte Code tatsächlich verwendet.
`packages/ai/vitest.shards.mjs` ordnet geeignete Tests dem Projekt
`bundled` zu. Das Projekt `source` führt die übrige reguläre Auswahl aus.
Bei Änderungen der Zuordnung `check:test-discovery` und betroffene Testfälle
prüfen. Für einen Vergleich der Dateiverteilung den Vitest-Sequencer
verwenden, da `list --filesOnly` auch mit `--shard` alle Dateien liefert.

Lange Simulationsgruppen laufen in getrennten Dateien, damit Vitest sie
auf mehrere Shards verteilen kann. Neue lange Fälle gehören in eine
eigene oder kurze Datei: Eine Datei läuft immer nacheinander auf einem Kern
und bestimmt sonst allein die Dauer ihres Shards. Nach einer Teilung sind die
anteiligen Messwerte in `ai-test-timings.json` bis zur nächsten Messung geschätzt. Die Agendafälle von R&D Express und das
Singleton-Replay von Last Call at R&D nutzen dieselben Spielaufbauten wie
die übrigen Fälle der jeweiligen Familie. Seeds, Zuggrenzen und die beiden
Durchläufe für den Determinismusvergleich bleiben erhalten.

[R&D Express](../../packages/ai/src/simulation/rd-express.test-support.ts)
wählt Diagnosezeitpunkte vor dem Kopieren von Zustand, Eingabe und Deck
aus. Erfasst werden die Zustandsversionen ab `maxActions - 2` und jede
abgewiesene Entscheidung genau einmal. Last Call at R&D prüft die historische
Version 153 sowie im Singleton-Fall die Startauswahl und die jeweils folgende
Entscheidung. Die beiden vollständigen Singleton-Partien bleiben unabhängig.
Die Fast-Advance-Fälle mit identischem Seed, Decks und Controllern
teilen sich die ersten 50 Aktionen. Das Replay dieser 50 Aktionen muss
sowohl zum eingefrorenen Zustand als auch zum aufgezeichneten Hash passen.
Die Simulation mit 240 Aktionen behält ihr eigenes vollständiges Replay.

Der lange Vacuum-Link-Fall läuft separat mit unverändertem Seed, bis zu
286 Aktionen und vollständigem Replay. Er nutzt keine Diagnosekopien.
Die bisherige Grenze von 120 Sekunden wurde im ersten Versuch von Lauf 435
mit 128,7 Sekunden überschritten. Der Funktionstest hat jetzt 240 Sekunden
Zeit. Die Dateizeit für die Verteilung stammt aus den erfolgreichen Versuchen.

**Langsame KI-Gruppen untersuchen**

Bei einem langsamen Shard zuerst dieselben Dateien bei gleicher Isolation
über mehrere Läufe vergleichen. In [Lauf 436](https://github.com/LevelX2/NETGRID/actions/runs/52012026328)
waren in Gruppe 2 auch außerhalb der Simulationen 95 von 123 vergleichbaren
Dateien langsamer als in Lauf 435 (Messbasis ab 500 ms, gleiches Vitest-Projekt).
Der Median der Zeitverhältnisse lag bei 1,27. Alle fünf Gruppen hatten vier Worker.
Die Dateiverteilung und das Ausführungstempo getrennt bewerten.

**Weitere Messung zur Korp-Vorschau und zum Szenarienkorpus**

Zwei lokale Simulationen mit Zeitmessung auf Basis von `51e5d93614`
ergaben für `opening_scope` (138 Aktionen) und den späten CODE-ROT-Zug
(169 Aktionen) vollständige, erfolgreiche Replays. Die Risikoberechnung
beanspruchte 6,68 von 16,72 bzw. 6,30 von 19,10 Sekunden. In den
738 bzw. 1.085 projizierten Folgezuständen wurden die legalen Aktionen
1.180 bzw. 1.763 Mal gelesen und je Zustand nur einmal neu erzeugt.
Die vorhandene Wiederverwendung ist damit für diese beiden Fälle wirksam.
Gleiche Zustandsversionen verschiedener Vorschauen erlauben keine gemeinsame
Zwischenspeicherung.

Für den Vergleich mit `f6156c92ad` liefen beide Fälle je dreimal pro Fassung
unter Windows mit Node 24.22.3. Ein erster Vergleich in getrennten Prozessen
war langsamer (25,50 gegenüber 41,84 Sekunden für beide Fälle zusammen).
Wegen der schwankenden Laufzeiten wurden die geänderten Engine-Funktionen
danach innerhalb eines Workers pro Fall in der Reihenfolge alt, neu, alt,
neu, neu, alt aufgerufen. Die folgenden Werte sind die Mittelwerte für beide
Partien zusammen, ohne Importe. Die Messung der Kartensichten innerhalb
der Risikoberechnung umfasst auch die Erzeugung der legalen Aktionen.

| Messung | Vorher | Nachher |
| --- | ---: | ---: |
| Simulationen mit Replays | 26,72 s | 25,03 s |
| CPU-Zeit des ausführenden Threads | 26,10 s | 24,42 s |
| Korp-Risikoberechnung | 9,44 s | 8,60 s |
| Darin enthaltene Spielersichten der Folgezustände | 5,38 s | 4,63 s |

Bei jedem Durchlauf stimmten die Prüfsummen aller 307 KI-Eingaben und
der zugehörigen Entscheidungen einschließlich Aktions-ID und Zustandshash
nach jeder Aktion mit der Ausgangsfassung überein. Alle Replays gelangen.
Auf einer festen Stellung (Seed `known-rezzed-ice-run-quote`, Demo-Decks
001 nach Pflichtziehen, ICE 589 verdeckt vor F&E) sank der Median für
250 Abfragen der 17 Korp-Aktionen von 520 auf 408 ms. Für 7.500 Abfragen
der elf bekannten Karten aus beiden Händen und der ICE waren es 366
gegenüber 197 ms. Pro Fassung wurden nach zwei Aufwärmblöcken acht Blöcke
mit wechselnder Reihenfolge gemessen. Diese lokalen Stichproben erlauben
keine Hochrechnung auf einen ganzen CI-Shard.

[Die drei Live-Korpustests](../../packages/ai/src/evaluation/real-engine-live-runtime.test.ts)
bauen ihre 53 Szenarien einmal vor dem ersten Fall auf. Nur die Live-Auswahl
erhält den Engine-Zustand mit den zugehörigen Rückruffunktionen. Die beiden
anderen Tests bekommen jeweils eine eigene Kopie von Szenarienkennung,
Eingabe und Erwartung aus dem Zustand vor der ersten Entscheidung.
Die Testzeit einschließlich Aufbau lag lokal bei 6,14 gegenüber zuvor
16,14 Sekunden. Auch in gemischter Reihenfolge (Seed 8321) stimmten die
83 Aktionsauswahlen mit dem vorherigen Stand überein. Dazu gehören die
jeweils zwei Auswahlen beider Verfahren für 20 Szenarien und die drei
zusätzlichen Zielentscheidungen.

Für Superserum (`rd-express-corp-panel-10`) und die Dr.-Dreff-Entscheidung
bei R&D Express auch die Eingabeaufbereitung profilieren.
`diagnosticDecisionTime` beginnt erst nach `buildAiDecisionInput`.
In den beiden lokalen CPU-Profilen entfielen rund 56 bzw. 59 Prozent der
Stichproben auf die Eingabeaufbereitung, davon bezogen auf die gesamte
Simulation rund 36 bzw. 42 Prozent auf `collectCorpAgendaInstallRiskQuotes`.
Bei einem Optimierungsversuch müssen die separaten Folgen jeder Aktion,
die Informationsgrenzen und das vollständige Replay erhalten bleiben.

Eine zweite, lokale Zeitmessung innerhalb der beiden Simulationen am
26.12.2026 ergab für die Korp-Risikoberechnung 38,3 bzw. 44,4 Prozent der
Spielzeit. Die folgenden Anteile beziehen sich auf die Risikoberechnung.
Die Messung erfasste verschachtelte Aufrufe zur Laufzeit, ohne die Fälle zu
verkürzen. Aktionszahlen (367 und 213), Endzustandshashes und erfolgreiche
Replays stimmten in beiden Messdurchgängen überein.

| Anteil an der Risikoberechnung        | Superserum | Dr. Dreff |
| ------------------------------------- | ---------: | --------: |
| Spielersichten insgesamt              |     51,5 % |    57,1 % |
| davon Ermittlung der legalen Aktionen |     22,0 % |    30,9 % |
| davon sichtbare Server                |     15,2 % |    13,8 % |
| Native Aktionen mit `applyAction`      |     28,4 % |    31,4 % |

Bei 3.290 bzw. 2.462 [Vorschauen](../../packages/engine/src/game/view/corp-action-risk-projection.ts)
wiederholte sich keine Kombination aus Zustandsobjekt, Aktions-ID und
Fortsetzungsoption. Erneutes Lesen der bereits bekannten Karten im
Ausgangszustand kostete jeweils nur 0,7 Prozent der Risikozeit.
Rund 90 Prozent der Zeit für `legalActionsFor` in den Spielersichten
entfielen auf Aufrufe außerhalb der rekursiven Zugabschlüsse. Die Angebote
bestimmen auch Rez-Kosten, Zugabschlüsse und Agenda-Folgeaktionen.

**Lokaler Vergleich der Korp-Vorschauen**

Für den Vergleich mit `16871dbd7f` liefen beide Referenzpartien je Fassung
nacheinander mit einem Vitest-Worker unter Windows und Node 24.22.3.
Die Messung umfasst die Simulation mit Replay und Prüfsummen, ohne Importe.
Die Zeiten innerhalb der Risikoermittlung zeigen Teilmessungen. Die
[Engine-Dokumentation](engine/README.md#aufwand-je-aktion) beschreibt die
gemeinsame ICE-Vorschau, die Aktionskopien und das Hashverfahren.

| Gemessene Zeit für beide Partien       | Vorher   | Nachher  |
| -------------------------------------- | -------: | -------: |
| Simulationen insgesamt                  | 114,94 s | 106,42 s |
| Korp-Risikoberechnung                   |  45,64 s |  38,46 s |
| Legale Aktionen in den Spielersichten   |  11,84 s |   9,22 s |
| Sichtbare Server in den Spielersichten  |   6,90 s |   6,67 s |
| Kopieren der Aktionszustände            |   3,73 s |   1,40 s |
| Berechnen der Zustandshashes            |   4,18 s |   3,35 s |

Die CPU-Zeit des ausführenden Threads sank von 112,31 auf 103,94 Sekunden.
Je Fassung liegt eine serielle Messung vor. Besonders bei den sichtbaren
Servern ist der Zeitunterschied klein. Die Werte hängen von der Rechnerlast
ab und erlauben keine direkte Hochrechnung auf eine CI-Gruppe.

Bei Änderungen erneut die vollständigen serialisierten KI-Eingaben und
Entscheidungen sowie Rückgaben der Risikoermittlung vergleichen. Im Vergleich
waren alle 580 je Kategorie identisch, einschließlich unvollständiger
Vorschauen und ihrer Gründe. Die 5.752 Vorschauen umfassten 2.069 erste
Aktionen, 2.713 Zugabschlüsse und 970 Folgeaktionen. Auch die Prüfsummen
der 6.955 erfassten `applyAction`-Ergebnisse (Zustandshash und Ereignis
bei Erfolg oder Fehler bei Ablehnung) und beide Replays stimmten überein.

**Gemeinsame Szenarien in den KI-Gruppen 2 und 5**

[Shadow League](../../packages/ai/src/evaluation/semantic-shadow-league.test.ts)
und [Kalibrierung](../../packages/ai/src/decision/semantic-shadow-calibration.test.ts)
nutzen dieselben 53 Engine-Situationen sechsmal bzw. dreimal. Bei
[Entscheidungskorpus](../../packages/ai/src/evaluation/real-engine-decision-corpus.test.ts)
und [League Delta](../../packages/ai/src/evaluation/semantic-shadow-league-delta.test.ts)
sind es acht bzw. drei Zugriffe. Der
[Testhelfer](../../packages/ai/src/evaluation/real-engine-decision-corpus.test-support.ts)
erstellt die Vorlage einmal je Datei und kopiert bei jedem Zugriff nur Daten.
Live-Tests mit Engine-Zustand und Rückruffunktionen bauen ihre Szenarien
weiterhin selbst auf. Bewertungen, Kalibrierung und Berichte laufen für
jeden Test neu.

Beim lokalen Vergleich mit einem Vitest-Worker am 26.12.2026 sank die reine
Testzeit der vier Dateien von 206,38 auf 67,49 Sekunden. Bei gemischter
Reihenfolge (Seed 436) waren es 35,50 Sekunden. Die Rechnerlast schwankte.
Belastbar sind die vier statt 20 vollständigen Aufbauten und der Abgleich
der Prüfsummen aller 20 bisherigen Datenabrufe und 20 Auswertungen mit dem
Ausgangsstand. Zu den 25 bisherigen Tests kommt ein Isolationstest hinzu.
Die CI verteilt die Dateien auf mehrere Worker. Laufzeitgewichte erst mit
neuen CI-Messwerten anpassen.

Lokaler Vergleich vom 12.12.2026 unter Windows mit Node 24.22.3 und Vitest
4.1.5. Die Werte stammen aus je einem vollständigen Lauf einschließlich
Vorbereitung. Die Laufzeit hängt auch von der Rechnerlast ab.

| Importumfang                         | Dateien |  Tests |     Dauer | Höchste Speicherstichprobe |
| ------------------------------------ | ------: | -----: | --------: | -------------------------: |
| Originalquellen                      |   1.395 | 11.930 | 2.022,5 s |             nicht gemessen |
| Öffentliche Pakete gebündelt         |   1.395 | 11.930 | 1.679,9 s |                  8.449 MiB |
| KI-Module und Paketimporte gebündelt |   1.397 | 11.932 | 1.147,2 s |                  6.040 MiB |

Der letzte Lauf enthält zwei zusätzliche Tests aus dem integrierten Stand.
1.333 Dateien nutzten das Bündel, 64 den Quellpfad. Die drei Shards brauchten
991, 1.117 und 1.142 Sekunden, davon jeweils 450, 456 und 439 Sekunden für
Importe. Die Speichermessung summiert die Working Sets der drei Shards und
ihrer Worker im Abstand von rund vier Sekunden. Die drei Referenzfälle aus
`scripts/benchmark-ai-checkpoints.mts` ergaben mit dem gebündelten
Checkpoint-Runner und den Originalquellen identische Ergebnisse.

Die Shards können zur Diagnose einzeln mit
`corepack pnpm --filter @netgrid/ai test:shard:1`, `:2` oder `:3` ausgeführt
werden. Die Bedingungen für serielle Läufe und Änderungen der Parallelität
führen die [Ausführungsregeln](../runbooks/testing.md#testläufe-ausführen).

Der Workspace-Test führt die Pakettests und über `test:root` die Vitest-Fälle
unter `tests/` lokal mit einem Worker aus. Dazu gehören die setübergreifenden
Kartentests, die Setverzeichnisse und `tests/specs/`. Der engere
Vertragstest verwendet `--dir tests/specs`. Die Browserfälle in `tests/e2e/`
gehören zu Playwright. Die [Root-Konfiguration](../../vitest.config.ts)
schließt lokale Daten und Studiojob-Kopien aus.

In der CI nutzt `test:root` über `vitest.root.config.mjs` bis zu vier Worker
und verwendet sie weiter. Dateien, die selbst oder über ihre Testhilfen Module
mocken oder Spies setzen, und die Zufallspartien behalten einen eigenen
Prozess (Projekt `isolated`). Für die übrigen (Projekt `shared`) gilt dieselbe
Diagnose wie bei den CI-Shards der KI.

`pnpm test` startet Discovery, Pakettests und Root-Tests als selbstständige
Prüfungen. Auch bei einem Paketfehler läuft die Root-Suite an. Der
Gesamtbefehl meldet jede fehlgeschlagene Gruppe und endet mit Fehlerstatus.
Ein kleiner Test-Workspace prüft den normalen pnpm-Einstieg mit absichtlich
roten Paket-, Discovery- und Root-Tests sowie einem vollständig grünen Lauf.

`check:test-discovery` vergleicht die physischen Testdateien jeder Testsuite
mit der Ausgabe von `vitest list --filesOnly --json`. Der Check übernimmt
die Auswahlargumente aus dem jeweiligen Paket-Testbefehl und aus `test:root`.
Fehlende, zusätzliche und mehrfach registrierte Dateien machen den Check rot.
Jede Testdatei hat einen eigenen Einstieg. Gemeinsame Fixtures und
Fallmodule lassen sich importieren. Reine native Testhelfer mit Abhängigkeiten
auf höhere Evaluationsschichten liegen unter `test-fixtures`; der Suffix
`.test-support.ts` befreit eine Datei unter `runtime` nicht von dessen
produktiver Abhängigkeitsrichtung. Die Selbsttests prüfen sowohl die
Ausführung eines importierten Fallmoduls als auch die Diagnose bei einem
Import einer separat registrierten Suite, einem eingeschränkten Suchpfad
oder einem fehlenden Testbefehl. Abgebrochene Prozesse und
Tests mit Timeout bleiben fehlgeschlagene Läufe.

Chroniktests berücksichtigen die tatsächliche Creditdarstellung: Münzsymbole
tragen Betrag und Einheit als zugänglichen Namen. Für semantische
Textassertions zuerst `apps/web/test-utils/credit-markup.ts` mit
`accessibleCreditMarkup` verwenden, bevor HTML-Tags entfernt werden. Das
bloße Entfernen der Tags verliert die Einheit des Symbols. Zusätzliche
Assertions prüfen den Betrag in `data-credit-amount`, den lokalisierten
`aria-label` und den tatsächlichen Zahlungs- oder Ertragszeitpunkt. Fehlende
Auszahlungen vor dem Ergebnis, bei Verzicht oder bei Flatline bleiben
eigenständige Gegenfälle. Öffentliche Quelle und tatsächlich gezahlte Kosten
müssen auch beim Öffnen eines anschließenden Schaden-/Verhinderungsfensters
aus dem öffentlichen Engine-Ereignis in der sichtbaren Chronik ankommen.

Der paketweite KI-Typecheck einschließlich der Testfixtures benötigt seit
dem Gesamtlauf vom 31.10.2026 ein Node-Heaplimit von 12 GiB. Der unveränderte
Prüfumfang umfasst rund 7,63 Millionen JSON-Zeilen; die Messung mit
`tsc --extendedDiagnostics` ergab 9.705.009 KiB belegten Heap und 139 Sekunden
Laufzeit. Das frühere 8-GiB-Limit brach reproduzierbar mit Heap-OOM ab.
`lint`, `typecheck` und `build` verwenden dieselbe Grenze; Testquellen,
JSON-Typprüfung und strikte Compileroptionen bleiben vollständig enthalten.

`corepack pnpm typecheck:e2e` prüft sämtliche Browserfälle, gemeinsame Helper
und die Playwright-Konfiguration mit den unveränderten strikten
Compileroptionen. Der Root-Typecheck enthält diesen Schritt. Auch der lokale
E2E-Starter führt ihn vor dem Start seiner Testserver aus; ein Typfehler
beendet den Lauf vor dem Browseraufbau.

Browser-E2E übernimmt die Browserwahl aus `playwright.config.ts` (Firefox als
NETGRID-UI-Standard). Fachliche Szenarien setzen keinen eigenen `browserName`;
Locale und fachliche Fixtures dürfen lokal festgelegt werden. Die Browserprüfung
lässt sich über `NETGRID Browser Verification` auch einzeln starten.
Der Nachtlauf verteilt die Browserdateien auf drei unabhängige Playwright-Shards
mit jeweils einem Worker auf Ubuntu 24.04. Die im Lockfile festgelegte Playwright-Version
unterstützt Firefox auf Ubuntu 26.04 noch nicht. Jeder Shard
installiert Firefox sowie Chromium für den ausdrücklich eigenständigen
Zwei-Browser-Multiplayer-Helper. Neue Browserabhängigkeiten müssen zugleich im
CI-Setup deklariert werden; ein lokal vorhandener Browser ist keine CI-Garantie.
Ein bereits als erwarteter Fehler markierter Test ist separat auszuweisen und
kein Nachweis funktionierender Produktfunktion, auch wenn der Sammelbefehl grün ist.

### Parallele CI-Prüfungen und Pakettests

Die manuelle CI und die PR-Prüfung führen zwei Typechecks, die beiden
[Bildprüfungen](../runbooks/github-ci.md#bildprüfungen) und Architektur samt
Verträgen parallel aus. `Static checks and contracts` verlangt den Erfolg
aller fünf Jobs. Der Regressionsvergleich erwartet beide Bildjobs und
akzeptiert `Asset checks` als gemeinsamen Bildjob nur in älteren Vergleichsläufen.
`Typecheck (AI)` prüft ausschließlich `@netgrid/ai` mit dem Heaplimit des
Pakets. `Typecheck (workspace and E2E)` prüft die übrigen Pakete einschließlich
`next typegen` im Webpaket und anschließend separat `typecheck:e2e`. Der
Filter schließt auch `netgrid-app` aus, damit der Root-Befehl die Workspace-Prüfung
nicht nochmals startet. Die beiden GitHub-Jobs laufen auf getrennten
Runnern. Für lokale Ausnahmen gilt die [serielle Ausführung](../runbooks/testing.md#typescript-prüfungen)
über alle Worktrees und Pakete hinweg, auch bei impliziten Typprüfungen.

Unabhängige Schritte laufen nach erfolgreicher
Installation auch bei vorherigen Fehlern weiter, sofern der Lauf nicht abgebrochen
wurde. Der Nachtlauf verwendet dieselben Prüfgruppen ohne Regressionsvergleich
und Paketbau. Mit `additional_only` laufen nur seine Zusatzprüfungen, Build und
Browser. Den Erfolg beider Läufe getrennt prüfen.

`Test suite` verlangt alle 15 Matrixjobs. Sechs KI-, drei Engine-, zwei Server-
und zwei Web-Shards laufen neben Root samt Discovery und den übrigen
Workspace-Paketen. Der gefilterte Workspace-Job schließt alle verteilten
Pakete sowie `netgrid-app` aus, damit der rekursive Root-Befehl keine
Gruppen erneut startet. `fail-fast: false` und `--no-bail` bewahren die
Diagnose aller Gruppen. Nur die Web-Shards beziehen Spielbilder.

[Die CI-Konfiguration](../../scripts/vitest.ci.mjs) übernimmt die jeweilige
Vitest-Paketkonfiguration. Lokal bleibt der normale Paketaufruf unverändert.
Zur gezielten Diagnose im Paket etwa
`corepack pnpm --filter @netgrid/engine exec vitest run --config ../../scripts/vitest.ci.mjs <Datei>`
verwenden. Vitest trennt drei Gruppen.

- `shared` teilt geladene Module zwischen kurzen Dateien.
- `isolated` startet für jede Datei einen eigenen Worker. Dazu gehören native
  Tests, Bildtests, Web-API-Tests unter `app/api/`, bekannte Dateien ab zehn
  Sekunden und Tests mit Änderungen an Prozesszustand, Uhr oder Instanzen.
  Wer Engine-Hosts oder die Runtime neu konfiguriert, braucht ebenfalls einen
  eigenen Worker. Eine Host-Komposition kann mehrere Funktionen ersetzen,
  etwa für legale Aktionen und die Zufallsauswahl von Geboten.
- `source` verwendet je Datei einen eigenen Worker mit Originalquellen.
  Das gilt für erkannte Modul-Mocks und Spies auf Paketmodule, auch in
  importierten Testhilfen, und für die Prüfung des Engine-Einstiegspunkts.
  Hier müssen die ursprünglichen Modulgrenzen und die Reihenfolge der
  Initialisierung erhalten bleiben. Der statische Import des Engine-Einstiegs
  läuft beim Laden der Testdatei. Ein Initialisierungsfehler lässt bereits
  diese Phase scheitern.

Für `isolated` und `shared` [bündelt esbuild](../../scripts/lib/ci-package-bundle.mjs)
die Paketabhängigkeiten beim ersten Bedarf einmal pro Vitest-Aufruf im Speicher.
Die beiden Projekte teilen das Übersetzungsergebnis mit Source Maps.
Die ESM-Teilstücke verbinden Paketexporte, direkte Quellimporte und den
Server-Reset mit denselben Modulinstanzen innerhalb eines Workers. Die
Anwendungsquellen von Web und Server sowie die Testdateien lädt Vitest selbst.
Webtests mit einem statischen `vi.mock("react-dom", …)` für Portale können
die Paketabhängigkeiten vorbündeln. React DOM und die App-Komponenten
bleiben außerhalb des Bündels. Jede solche Datei läuft weiterhin in einem
eigenen Worker. Weitere Modul-Mocks oder Paket-Spies, auch in importierten
Testhilfen, erfordern weiterhin `source`. Bei neuen Modul-Mocks die Zuordnung
prüfen.
Beim Server bleibt es bei einem Worker je Shard. Vor jeder geteilten
Serverdatei wird wie bei der KI das Plan-Gedächtnis zurückgesetzt.
Engine und Web verwenden dieselbe CPU- und RAM-Grenze wie die CI-KI-Shards.
Bei Reihenfolgefehlern die betroffenen Dateien einzeln und zusammen prüfen
und den gemeinsam genutzten Zustand beim Verursacher bereinigen.

Die [Zeitgewichte](../../scripts/ci-test-timings.json) stammen aus
[Lauf 432](https://github.com/LevelX2/NETGRID/actions/runs/51875778536).
Erfasst wurden 579 Engine-, 101 Server- und 603 Web-Dateien. Die Datei enthält
die Vitest-Testdauer ab einer Sekunde. Kürzere und neue Dateien erhalten
den Paketmittelwert der Dateien unter einer Sekunde. `importMs` schätzt
für `source` die Importzeit aus dem CI-Protokoll, beim Server über den
Abstand der Dateiendezeiten abzüglich Testdauer. Für `isolated` dient die
lokale Importersparnis nach dem ersten Bündelbau als Näherung. Bei `shared`
entfällt der Aufschlag pro Datei. Die längsten Dateien werden zuerst
der Gruppe mit der geringsten geschätzten Last zugeteilt. Die Zeiten steuern
nur die Planung. `node --test scripts/ci-package-shards.test.mjs` vergleicht
die disjunkte Vereinigung der echten Shards mit der regulären Vitest-Discovery,
ohne Testfälle auszuführen.

#### Importkosten und Vorbündelung messen

Mit einem Worker dieselben Dateien vor und nach der Änderung messen.
Die Zeit ab `startVitest` einschließlich Bündelung, die vollständigen Testnamen
und ihre Ergebnisse vergleichen. Die Transformationszeit steckt bereits in
Setup und Import. Bei `shared` trägt die erste Datei die Kosten des ersten
Imports, beim Server auch die des KI-Resets. Für den Vergleich mit Stand
`2136216a12` unter Windows wurden folgende Gruppen verwendet.

| Paket  | Dateien | Fälle |      Vorher | Mit Vorbündelung |
| ------ | ------: | ----: | ----------: | ---------------: |
| Server |       5 |   153 | 55,6–59,9 s |           20,4 s |
| Web    |       7 |    44 |      54,9 s |           19,8 s |
| Engine |       8 |    84 |      40,0 s |           15,2 s |

- Beim Server liefen `account-decks` und `web-update` isoliert, dazu
  `account-match-start-preferences-http`, `account-statistics-http` und
  `account-ui-preferences-http` gemeinsam. Vor der Bündelung verarbeiteten
  beide Vite-Projekte 3.506 übereinstimmende Module separat.
- Bei Web liefen `strategy-profile-data` und `next-big-contract.native`
  isoliert, dazu die fünf Chronikdateien `chrysalid-matrix-` mit den Endungen
  `gargoyle`, `forced-recall`, `dumpster-cam`, `deus-ex-machina` und
  `figure-in-the-shadows`.
- Bei der Engine liefen `rip-invalidator.native` und `rip-wasteland.native`
  isoliert, dazu `chrysalid-matrix-jukebox`, `chrysalid-matrix-surge-suppressor`,
  `classic-psychic-friend-turn-duration`, `trace-payment`, `rez-card` und
  `scored-agenda-flow`.

Für die 14 Webdateien, die ausschließlich `react-dom` als Modul ersetzen
und jetzt isoliert mit vorgebündelten Paketen laufen, benötigte ein einzelner lokaler Worker
ab `startVitest` 117,93 Sekunden mit Originalimporten und 55,99 Sekunden
mit Vorbündelung. Alle 106 vollständigen Testnamen und Ergebnisse stimmten
überein. Während des Vergleichs liefen weitere lokale Prüfungen.

Die Dateien verteilen sich in der CI auf mehrere Shards. Die Stichproben
erlauben keine Hochrechnung auf deren Gesamtlaufzeit.

Ein grüner Testzähler reicht nicht: Auch der Sammelbefehl einschließlich
Prozessende und Cleanup muss erfolgreich abschließen. Temporäre Dateisperren
dürfen nach beendetem Testprozess begrenzt abgewartet werden; dauerhaft
gesperrte Artefakte und Teardown-Fehler werden nicht stillschweigend ignoriert.

### Auswahl und Vergleich der Kartentests

Die [Vorschau mit `test:impact --list`](../runbooks/testing.md#kartentests-vor-der-integration)
verfolgt relative Importe einschließlich Testhilfen. Sie berücksichtigt die
vorherige und aktuelle Kartendefinition und bezieht dynamische Prüfungen der
Fähigkeiten ein. Nummern und Titel können zusätzliche Treffer verursachen.
Bei fehlender Web- oder Engine-Zuordnung kann die Vorschau das gesamte
jeweilige Paket enthalten. Die direkt betroffenen Tests gezielt ausführen.
Der ausdrücklich beauftragte Lauf ohne `--list` führt jede ausgewählte Gruppe
auch bei roten Vorgängern aus und meldet einen Fehlerstatus, sobald eine
Gruppe scheitert.

Der separate Job `CI regression comparison` vergleicht die abgeschlossenen
Prüfgruppen mit einem früheren vollständigen manuellen CI-Lauf auf `main`.
Vorhandene Push-Läufe bleiben als Vergleichsbasis gültig. Er liest die
abschließenden Vitest-Fehlerlisten, kontrolliert ihre Anzahl und ordnet sie
nach Paket beziehungsweise Prüfgruppe, Dateipfad und vollständigem Testnamen
zu. Erst danach bündelt die Anzeige Sprachvarianten derselben Kategorie
und nennt die tatsächlich betroffenen Sprachkombinationen. Die Nummer eines
Shards gehört nicht zur Identität. Der erste aufgeteilte Lauf kann gegen
die vorherigen vollständigen Gruppen verglichen werden. Ein einzelner
`Typecheck` ist nur in einem früheren Lauf als Vergleichsbasis zulässig.
Bei der neuen Matrix müssen beide Ergebnisse vorliegen. Engine-Fehler
behalten dabei die Paketkennung `packages/engine`. Derselbe Vertrag
kann in der Root- und der Vertragsprüfung separat auftreten. Die Meldung
„nicht mehr als Fehler gemeldet“ kann auch eine Umbenennung oder Entfernung
bedeuten. Abbrüche oder fehlende Ergebnisse sind kein grüner Nachweis.
Die parallelen Jobs von `Verified update packages for protected main` prüfen
Paketbau und Signatur. Sie zählen im aktuellen Lauf und in der Vergleichsbasis
getrennt von den Vitest-Gruppen. Ihr Ergebnis bleibt für den Gesamtlauf
maßgeblich, ebenso die ursprünglichen Tests und der Gesamtcheck.
`corepack pnpm test:ci-tools` prüft die Auswahl und den Vergleich isoliert.

## Wirtschaftlicher Testaufbau

Für jede Prüfung die kleinste Teststufe wählen, die die zugesagte Eigenschaft
tatsächlich beobachten kann. Reine Logik braucht keinen Browser und keinen
Serverstart; ein Fehler in Transport, Hydration oder Bedienung benötigt den
betroffenen realen Weg. Gezielte Regressionen mit kontrollierten Zuständen
ergänzen die nötigen Systemtests. Ein teures Vollspiel als bloßer Weg zu einem
einzelnen Trigger ist zu vermeiden.

Fixtures enthalten die für den Prüfgegenstand erforderlichen Daten und
Voraussetzungen. Wiederholte Einrichtung nur teilen, wenn jeder Fall einen
unabhängigen veränderlichen Zustand erhält; Modulzustand und versteckte
Reihenfolgeabhängigkeiten vermeiden. Datei- und Prozessaufteilung müssen
Import-, Start- und Isolationskosten ebenso berücksichtigen wie die mögliche
Parallelisierung. Viele winzige Dateien sind nicht automatisch schneller.

Auf beobachtbare Zustände oder Ereignisse warten, statt feste Schlafzeiten
einzubauen. Ressourcen, eigene Listener und temporäre Daten auch bei Fehlern
gemäß dem jeweiligen Testablauf freigeben. Produktivlogik nicht durch Mocks
ersetzen, wenn gerade ihre tatsächliche Ausführung Gegenstand ist.

Laufzeitänderungen anhand vergleichbarer Messungen mit Quellstand, Umgebung,
Testauswahl, Isolation und Workerzahl bewerten. Setup/Import, Testkörper und
I/O sowie Gesamtzeit und langsamsten Shard getrennt betrachten. Bestehende
gültige Messungen zuerst verwenden. Eine geringere Fallzahl, gelockerte
Assertions, größere Timeouts oder neue Retries belegen keine Optimierung.
Beabsichtigte Zeitbudgets gehören in ausdrücklich benannte Performancetests;
Funktionstests müssen unter der vorgesehenen CI-Last zuverlässig ausführbar sein.
Die [Ausführungs- und Freigaberegeln](../runbooks/testing.md#prüftiefe-wählen)
bleiben maßgeblich.

## Stabiler Testvertrag statt historischer Momentaufnahme

Regressionstests müssen die fachlich oder technisch garantierte Eigenschaft
prüfen. Sie dürfen eine bei der Erstellung lediglich beobachtete Ausprägung
nicht stillschweigend zum Vertrag erklären.

Ein Testfall beschreibt die Ausgangslage, die ausgeführte Handlung und die
beobachtbare zugesagte Folge. Für eine fachliche Aussage werden erwartete
Werte aus dem Vertrag oder einer unabhängigen Kontrollrechnung gewonnen.
Dieselbe produktive Ableitung für Ist und Soll zu verwenden, belegt deren
Korrektheit nicht. Das bloße Vorhandensein einer ID, eines Textes oder eines
Feldes ersetzt keine Prüfung des damit zugesagten Verhaltens.

Regressionen sollen den konkreten Fehler auslösen und an der betroffenen
Schnittstelle sichtbar machen. Ein Darstellungsfehler im Onlinespiel wird
deshalb auch mit dem tatsächlich übertragenen Angebot und der gerenderten
Bedienung geprüft. Eine native Engine-Prüfung allein belegt diesen Weg
nicht. Vorhandene Fachschnittstellen werden dafür wiederverwendet; eine
zusätzliche Produktionsschicht nur für Tests ist nicht erforderlich.

- Wachsende Kataloge prüfen eine fachlich begründete Mindestmenge und danach
  die Vollständigkeit, Eindeutigkeit und Gültigkeit jedes aktuell enthaltenen
  Eintrags. Eine exakte Anzahl ist nur zulässig, wenn gerade die Kardinalität
  selbst ein versionierter Vertrag ist.
  Für den aktiven CardSpec-/KI-Hint-Bestand ist 618 die etablierte Mindestmenge,
  keine Obergrenze. Compiler-, Artefakt- und Review-Partitionsprüfungen sichern
  daneben die exakte aktuelle ID-Menge, Eindeutigkeit und vollständige Abbildung;
  fehlende, fremde oder doppelte IDs bleiben Fehler.
  Eine Vollinventar-Prüfung unabhängiger API-Antworten erhält einen benannten
  parametrisierten Test je aktuellem Eintrag statt einer Schleife unter einem
  gemeinsamen Zeitlimit. Der gesamte Bestand bleibt geprüft, ohne dass allein
  Wachstum oder CI-Last einen funktionalen Vertrag zum Performance-Gate machen.
- Verhaltenssimulationen binden sich an semantische Ereignisse, Plan-Owner,
  Executor, Capability, Evidence und relative Reihenfolgen. Absolute
  Aktionsindizes, `stateVersion`, Endstände und `StateHash` gehören nur in
  Tests, deren ausdrücklicher Gegenstand Replay-, Zustands- oder
  Determinismusidentität ist.
- Karten, Zonen, aktuelle Kosten, Auslösebedingungen und tatsächliche Folgen
  bilden den Ursachenvertrag. Generierte Plan-/Step-/Action-IDs werden aus
  den aktuellen Angeboten aufgelöst und als Bindungsbeziehung geprüft;
  ihre gespeicherte Schreibweise ist kein fachlicher Sollwert. Unabhängige
  Konkurrenzentscheidungen werden getrennt von einer kontrollierten nativen
  Fortsetzung geprüft. Ein finanzierter Pfad beweist noch keinen sinnvollen
  Zugriff; Schutz und Informationszweck behalten ihre eigene Zulassung.
- Bei Zahlungs- und Ertragstests stammen unveränderte Kartenwerte aus der
  aktuellen CardSpec. Der Test berechnet die erwartete Differenz aus dem
  Anfangsbestand, den gedruckten Werten und den im Szenario wirksamen
  Rabatten, Aufschlägen oder Rückgaben. Er prüft sie nach Ausführung gegen
  die tatsächlichen Bestände und Zonen. Die geprüfte KI-Prognose liefert
  keinen eigenen Sollwert. Konkrete Zahlen bleiben sinnvoll, wenn der
  Kartenwert selbst oder eine festgelegte Grenze Gegenstand des Tests ist.
- Wenn eine Karte nach einer Regeländerung eine allgemeine Mechanik nicht
  mehr auslöst, prüft der Kartentest die aktuell angebotenen Aktionen und
  ihre Folgen. Für die weiterhin unterstützte Mechanik eignet sich eine
  andere passende Karte oder eine ausdrücklich als solche benannte Testregel.
  Sie gilt nur im betroffenen Test. So prüft
  `wartungsfenster-we-know-your-friends.test.ts` die beiden heutigen
  Varianten von Karte 663. Die Prüfung der Run-Schwelle und der verdeckten
  Ziele in `maintenance-window-acquisition-removal.test.ts` verwendet eine
  eigene Testregel für die Ressourcenentfernung.
- Im Webclient echte Angebote anhand der Quelle und der semantischen Variante
  auswählen. Kosten, Mengen und die tatsächlichen Folgen unabhängig von der
  zu prüfenden Beschriftung kontrollieren. Für eine Prüfung des englischen
  Ersatztexts eine kontrolliert fehlende und eine vorhandene Übersetzung
  verwenden. Ein wachsender Übersetzungskatalog darf die Testvoraussetzung
  nicht zufällig ändern.
- Decision-Checkpoints dürfen eine exakte Aktion verlangen, wenn diese Aktion
  fachlich zwingend ist. Delegiert ein Root-Plan einen zulässigen
  Finanzierung-, Schutz- oder Choice-Schritt, prüft der Test zusätzlich die
  Root-/Executor-Bindung und nicht den historisch vorher direkten Einzelschritt.
- Semantische Suche allein macht eine Vollspiel-Regression nicht stabil:
  Auch das Erreichen der gesuchten Karte, Choice oder Zuggrenze darf nicht von
  unabhängiger Spielstrategie, Draw-Reihenfolge oder einem historischen
  Aktionslimit abhängen. Eng umrissene Fortsetzungsfehler erhalten einen
  kontrollierten Engine-Zustand oder validierten Decision-Checkpoint und
  durchlaufen anschließend echte `LegalActions`/`applyAction`-Schritte.
  Trigger-Voraussetzung und erwartete Wirkung werden beide positiv geprüft;
  wesentliche Bindungen zusätzlich mit einem fehlenden/fremden Ursprung negativ.
  Vollspiele bleiben breite Systemtests, ersetzen aber nicht diesen gezielten
  Regressionsschutz. Eine bloße relative Indexverschiebung oder ein erhöhtes
  Aktions-/Zeitlimit ist kein Ursachenfix für einen nicht erreichten Trigger.
- Fokussierte LegalAction-Angebote dürfen unabhängige Strategieentscheidungen
  ausklammern, müssen aber den für den Pfad erforderlichen Planungskontext
  erhalten und seine Planning-State-Identität neu berechnen. Nach der
  Quellaktion werden aktuelle vollständige Engine-Angebote verwendet. Ein
  Finanzierungscheckpoint garantiert nur seinen gebundenen Bedarf, nicht eine
  spätere Schutz-/Installationsfolge ohne deren eigene Voraussetzungen.
- Plattformübergreifende Eingabeverträge werden unabhängig vom Host geprüft.
  Ein „reiner Dateiname“ für den lokalen Benchmark-Import schließt POSIX- und
  Windows-Pfade aus; natives `path.basename` allein genügt dafür nicht.
  Tests bilden beide Pfadinterpretationen auch lokal ab und prüfen die
  Ablehnung vor dem Dateizugriff sowie das Zulassen gültiger Dateinamen.
- Host-native Speicherpfade verwenden host-native absolute Testfixtures.
  Ein hartcodierter Windows-Pfad ist unter Linux kein absoluter Pfad.
  Konfigurationsprüfungen sichern Override-Priorität, relative Auflösung und
  Normalisierung statt eine betriebssystemfremde Pfadschreibweise ab.
- Berechnete Scores, Reserven und Diagnosewerte werden nur exakt fixiert, wenn
  ihre konkrete Berechnung Vertragsgegenstand ist. Sonst wird die stabile
  Klassifikation oder der verantwortliche Pfad geprüft.
  Kostenregressionen vergleichen dagegen die tatsächlichen Engine-Zahlungen
  und Ressourcen nach der ganzen gebundenen Linie. Dass ein Run weiterhin
  gelingt, rechtfertigt keine höhere Zahlung. Ein Encounter-Test erhält den
  durch einen echten KI-Run aufgebauten Parent, wenn dessen Risikovertrag für
  den Kostenvergleich erforderlich ist; ein manuell geöffnetes Runfenster
  ersetzt diesen Kontext nicht.
- Funktionale Langsimulationen sind keine impliziten Performance-Gates. Ihre
  Timeouts erhalten ausreichenden, am parallelen Gate-Betrieb gemessenen
  Spielraum; Laufzeitgrenzen werden in gesonderten Performance-Tests geprüft.
  Der funktionale SQLite-Lasttest mit 25 Match-Fixtures und kumulativ 36
  Aktionsbelegen behält alle drei Laststufen. Seine auf Linux CI gemessenen
  6,74 Sekunden überschritten nur den impliziten Vitest-Default von fünf
  Sekunden; ein explizites 30-Sekunden-Fenster begrenzt nun Setup, I/O und
  Prüfung ohne eine unbeauftragte Performance-SLA. Datenbankhandles und das
  eigene temporäre Verzeichnis werden auch bei Assertionsfehlern geschlossen
  beziehungsweise entfernt.
  Die nativen Serverfälle für zwölf KI-Schritte mit hydratisierten Snapshots,
  den SQLite-Historienüberhang mit Reopen/Undo/Reapply und zwei KI-Batches
  behalten ebenfalls ihre vollständigen Aktionsfenster und Replay-Prüfungen.
  Unter parallelen Prüfungen auf Linux benötigten sie am 14.12.2026 rund
  4,49, 6,89 und 25,91 Sekunden; die Snapshot-Prüfung benötigte in GitHub-CI
  6,34 Sekunden und im unveränderten lokalen Kontrolllauf 8,03 Sekunden.
  Ihre einzelnen Zeitfenster sind deshalb 30, 30 und 60
  Sekunden. Der allgemeine Vitest-Default und die CI-Joblimits bleiben bestehen.
  Der beobachtbare Server-Vollspieltest bindet seine Grenze von mehr als 120
  und weniger als 600 Aktionen an die konkrete RD-/Region-Pilotpaarung mit
  Seed `proteus-pilot-qualifier-02`. Die Partie erreichte am 20.12.2026 nach
  493 Aktionen einen regulären Agendapunktsieg mit identischem Replay-Hash.
  Alle 100 Aktionen einer laufenden Partie müssen die Zugnummer steigen und
  entweder F&E schrumpfen oder die Agendapunkte einer Seite steigen.
  Die vorhandenen nativen Deckfixtures werden
  vor dem Start für das aktuelle Unlimited-Format validiert.
  `aiDeckPolicy: "fixed"` würde die jeweils aktuellen Produktdefaults auswählen und
  den Test an deren Änderungen koppeln. Die Partie nutzt den regulären
  SQLite-Speicher mit begrenzten Aktionsladungen; der InMemory-Testadapter
  kopiert bei jedem Laden und Speichern die gesamte bisherige Partie samt
  detaillierten KI-Protokollen. Mit SQLite bestand das vollständige Spiel
  einschließlich Reconnect bei Aktion 121, vollständiger Ereignis- und
  Trace-Anzahl, regulärem Ende und Replay am 14.12.2026 in 267,68 Sekunden.
  Dieser einzelne Vollspielfall erhält ein 600-Sekunden-Fenster. Ein
  Eventloop-Yield mit dem Vitest-Abbruchsignal zwischen den Entscheidungen
  setzt die Frist tatsächlich durch; Datenbank und eigenes temporäres
  Verzeichnis werden im `finally` geschlossen beziehungsweise entfernt.

Eine rote Erwartung wird erst geändert, nachdem Legalität, Runtime-/Replay-
Fehlerfreiheit und der aktuelle Fachvertrag das beobachtete Verhalten gemeinsam
tragen. Andernfalls bleibt der Test rot und der Produktfehler wird an seiner
Ursprungsschicht behoben.

Wenn eine gemeinsame Engine-Quote oder Bindung strenger wird, gehören die
betroffenen Consumer und Test-Fixtures in dieselbe fokussierte Prüfung.
Ein historischer Input mit Engine-Zustand wird für den positiven Nachweis
vollständig mit `buildAiDecisionInput` erzeugt. Nur PlayerView und LegalActions
auszutauschen lässt private Risiko-, Zahlungs- und Vorbereitungsquotes auf
einem anderen Zustand stehen. Fehlt der Zustand, bleibt der
historische Input ein Test des geschlossenen Fehlerpfads. Ein passender mit
der Engine erzeugter Gegenfall belegt die produktive Fähigkeit.
Aus ausschließlich sichtbaren Brettfakten neu verfasste Zustandsmodelle
deklarieren verdeckte Zonen und ihre Reihenfolge als eigene Testannahmen.
Sie behaupten keine Wiederherstellung des historischen Spielzustands.

Browserregressionen prüfen sichtbare Inhalte, Rollen und Verhalten an
der Oberfläche. Quelltextvergleiche auf Tag-Namen oder JSX-Form ersetzen
keine Anzeige- oder Sichtbarkeitsprüfung.

Ereignisprüfungen trennen interne Journaldaten von der öffentlichen Projektion.
Der interne Serverdatensatz behält den Engine-StateHash; normale Replay-
Ereignisse beider Spielseiten enthalten weder diesen Hash noch den Seed.
Die öffentliche Bindung verwendet Ereigniskennung, Zustandsversion und
Historienrevision. Ältere Testpatches müssen diese aktuelle Grenze erhalten.

Für KI-Checkpoints gelten zusätzlich folgende Fixture-Verträge:

- Kompakte Testaufnahmen verwenden den [gemeinsamen Leser](../../packages/ai/src/test-fixtures/compact-input.test-support.ts).
  Nur wenn beide Aktionslisten einschließlich Reihenfolge und aller Varianten
  identisch sind, darf `input.legalActions` auf `copy:playerView.legalActions`
  verweisen. Einzelne gespeicherte Replays verwenden dazu die Hülle
  `netgrid-compact-replay-v1`. Der Leser stellt vor der ersten Änderung
  unabhängige Listen her. Fehlende Quellen und ungültige Verweise sind Fehler.
  Bei einer Umstellung alle betroffenen Leser prüfen und die vollständige
  Rekonstruktion mit dem Original vergleichen. Dieser Vergleich prüft das
  Speicherformat. Die Entscheidungstests prüfen die aktuell angebotene Aktion,
  ihre Quelle, ihr Ziel und die für den Fall maßgebliche Folge. Live-Exporte und
  `ai-decision-checkpoint-v1` bleiben im ursprünglichen Format.

- Ein gespeicherter positiver KI-Input benötigt dieselben verpflichtenden
  Engine-Projektionen wie ein aktueller Input. Fehlende geordnete Ressourcen-,
  Zieh- oder Runfolgen werden nicht durch nominale CardSpec-Werte ersetzt.
  Ein aktuelles Komponentenmodell benennt seinen Umfang und seine Annahmen,
  verwendet den nativen Quote-Owner und prüft tatsächliche Quellen, Kosten,
  Budget und Version. Es behauptet keinen historischen Replay-Präfix.
  Unabhängige aufgezeichnete Positionen werden mit ihrem eigenen Ursprung
  geprüft; eine neue aktuelle Auswahl macht die nächste historische Position
  nicht zu ihrer nativen Fortsetzung.
- Schutz einer Zwischeninstallation (`safekeeping`) und Finanzierung des
  vollständigen Scorewegs sind verschiedene Aussagen. Score- und
  Dominanzkontrollen prüfen den jeweils behaupteten vollständigen Bedarf
  einschließlich konkurrierender zentraler Exposition. Eine heute vollständig
  bewertbare Topologie ist kein Beleg für eine unbekannte Bewertung; solche
  Unsicherheitsgrenzen benötigen einen ausdrücklich verfassten Gegenfall.

- Gespeicherte `GameState`-Modelle deklarieren ihre aktuellen Regelannahmen,
  insbesondere Runhistorie, ICE-Installationsflags und die Corp-Entwicklung
  des Zuges. Änderungen an solchen Pflichtrecords führen betroffene positive
  Modelle und deren nachträgliche Brettänderungen gemeinsam nach. Eine
  Type-Assertion auf eingelesenes JSON beweist dessen Gültigkeit nicht.
  Gemeinsame Zonen- und Countermutationen dürfen eine Karteninstanz ersetzen.
  Nach dem Übergang wird die aktuelle Instanz erneut über ihre gebundene ID
  aus `state.cardInstances` gelesen; eine vorher gehaltene Objektreferenz ist
  kein aktueller Zustandsfakt. Vor der nächsten nativen Aktion wird der
  vollständig arrangierte Zustand validiert.
  Kontrollierte aktuelle Testpositionen behaupten keinen historischen
  Replay-Präfix; ihre nativen Fortsetzungen behalten Zustandsvalidierung,
  Zahlungsprüfung und Replay-Hashvergleich. Ein alter Gesamthash ersetzt
  keine Assertions auf die für das Verhalten notwendigen Karten, Kosten und
  öffentlichen Fakten.
  Öffentliches Zugriffswissen bleibt erhalten, wenn es die Entscheidung über
  neue HQ-Information oder wiederholte Runs begründet. Ein kontrolliertes
  aktuelles Modell deklariert solche Ereignisse als Entscheidungskontext,
  bindet Zugtakt und öffentliche Serverziele ausdrücklich und behauptet damit
  keinen historischen Replay-Präfix. Historische Capture-Zeit und aktuelle
  Modellannahmen bleiben unterscheidbar. Aktuelle Zugrecords werden gegen
  den Kontext geprüft; ein Laufzeitadapter darf diese Voraussetzungen nicht
  erst während des Verhaltenstests stillschweigend ergänzen.
  Ein Unverändertheitsnachweis per `StateHash` vergleicht denselben aktuellen
  Ausgangszustand vor und nach der Projektion; er verwendet keinen
  historischen Sollhash. Aktions- und StateVersion-Bindungen beziehen sich
  auf das aktuelle Angebot statt auf dessen frühere Serialisierung.
  Plan-, Routen-, Lease- und Erwartungs-IDs werden gegen ihre tatsächlich
  gebundenen Owner und Knoten geprüft. Ein Hauptplan und sein ausführender
  Teilplan müssen nicht dieselbe ID besitzen. Persistierte Fähigkeiten werden
  über die aktuelle kanonische CardSpec-Zuordnung geprüft; eine bewusst
  geänderte Fähigkeit muss die bestehende Routenbindung ungültig machen.
  Festgeschriebene Hashtexte und frühere Instanznamen ersetzen diese
  Beziehungen nicht.
  Negative Runtime-Kontrollen unterscheiden eine ungültige Altfortsetzung
  von einer regulär neu gewählten aktuellen Route. Sie beschädigen die
  tatsächlich konsumierte Bindung und prüfen Quelle, Step und Owner; eine
  erneut gleiche `selectedAtStateVersion` allein belegt keine Altübernahme.
  Ein neuer Kopf braucht sein aktuelles Angebot und einen nativen oder
  gleichwertigen Ausführungsnachweis. Ein beliebiger gefangener Fehler gilt
  nicht als erfolgreicher negativer Bindungstest.
  Ein isoliertes Reaktionsfenster deklariert seine KI-Seite ausdrücklich;
  aktive Zugseite und aktueller Reaktionsakteur müssen nicht übereinstimmen.
  Native Einreichungen verwenden die Seite der gebundenen LegalAction.
  Zufallsregressionen prüfen die Wirkung des tatsächlichen `RandomDrawRecord`
  und dessen deterministische Wiederholung. Benötigt ein Test beide
  Ergebniszweige, werden passende Seeds mit dem aktuellen Engine-Producer
  gebunden. Eine festgeschriebene Gewinnverteilung über eine Seedliste ist
  kein Nachweis der Brech-, Schadens- oder Zugriffsregel.
- Sichtbare Brettmodelle bilanzieren jede eigene physische Karte genau einmal.
  Globale Virus-/Fortpools sind keine Kartenzähler. Bereits ausgegebene
  Agendapunkte, Bonuspunkte, fällige Zugendzahlungen, MU und öffentliche
  Rigrollen bleiben erhalten. Ist eine frühere Punktverteilung nicht sichtbar,
  deklariert der aktuelle Kontrollaufbau seine passende Verteilung ausdrücklich.
  Eine vermeintlich bessere Priorität darf keine zuvor verlorene Primärbedingung
  verdecken.
- Mutationsreihen für Kosten-, Quellen- oder Bindungsfehler prüfen zuerst,
  dass derselbe unveränderte positive Fall aktuell akzeptiert wird. Ein
  bereits unbrauchbarer Ausgangsinput darf keine grüne Ablehnungsprüfung
  erzeugen. Gespeicherte Owner-Service-Annahmen ersetzen dabei keine frisch
  erzeugten Engine-Angebote oder einen nativen Ausführungsnachweis.
  Ein Wirkungsprofil belegt noch keine globale Priorität. Ein positiver
  Auswahltest bindet den tatsächlichen fachlichen Bedarf, lässt konkurrierende
  legale Aktionen bestehen und führt den gewählten Kopf nativ aus. Ein
  separater Faktenfall prüft die angebotene und tatsächlich installierte
  Wirkung, ohne dafür eine unbewiesene Prioritätsregel einzuführen.
  Ein bestimmter Sperrgrund wird am fachlich gebundenen laufenden Vorhaben
  geprüft. Gefährliche Geschwistervarianten müssen ebenfalls ausgeschlossen
  bleiben; eine frühere gültige Ablehnung darf dort einen anderen Grund
  besitzen. Endliche Markerquellen werden mit weiterhin legalen konkurrierenden
  Empfängern nativ bis zum tatsächlichen Verbrauch verfolgt.
- Native Budgetgegenfälle ändern den Spielzustand vor der Quotenbildung.
  Eine isoliert geänderte Creditangabe in der `PlayerView` aktualisiert keine
  bereits erzeugten Preis-, Schutz- oder Risikoprojektionen. Die gewählte
  Route und ihre tatsächliche Zahlung bleiben der Verhaltensnachweis;
  Verdrängung einer zugelassenen Alternative und deren schon vorher fehlende
  Finanzierung sind getrennte fachliche Fälle. Ein Vergleich bereits
  zugelassener Routen behauptet keine neue Zulassung bei unbekanntem Schutz.
- Bezahlte Breakervorbereitung wird bis zum Zugriff im selben Zug verfolgt;
  ein späterer Sieg nach Geldaufnahme oder Zugwechsel belegt keine aktuelle
  Konversion. Der Gegenfall mit sofort nutzbarem Bypass behält seine legale
  Konkurrenzroute und prüft die Zulassung jeder einzelnen Run-Action.
  Mischbudgets prüfen den tatsächlich bezahlten Bruch und die verbleibenden
  allgemeinen Mittel einschließlich einer weiterhin unbezahlbaren Stealgebühr.
- Native Zugriffsschaden- und Aufklärungsmodelle betreten ihr Reaktionsfenster
  über echte Engine-Aktionen. Der Zugriffsschadenfall benennt den kontrollierten
  Runner-Eintritt und führt den KI-Rez bis zum Schaden sowie den folgenden
  finanzierten Punish-Kopf aus. Ein Aufklärungstest darf nur für den initialen
  Event-Eintritt das Angebot einschränken, um dessen echte Parentbindung zu
  erzeugen; danach gelten vollständige aktuelle Angebote. Das belegt die
  Reaktion und Fortsetzung desselben Runs, keine freie Eventpriorität im
  Hauptfenster. Verdecktes ICE wird vor dem Aufdecken über die aktuelle
  Fortposition geprüft, nach dem Aufdecken über seine tatsächlich sichtbare
  Definition. Ein fehlender Run-Ursprung muss trotz gültigen Fensters scheitern.
- Erwartungsfelder sind geschlossen und unbekannte Schlüssel scheitern als
  `fixture_invalid`. Exakte Aktionsbindungen verwenden
  `acceptableActions: [{ actionId: ... }]`; Plan- und Capability-Erwartungen
  liegen unter `planExecution`. Nicht ausgewertete Feldnamen dürfen keinen
  scheinbar grünen Verhaltenstest erzeugen. Das [JSON-Schema](../../data/schemas/ai-decision-checkpoint-v1.schema.json)
  und die Laufzeitprüfung akzeptieren nur befüllte Bedingungen. Die
  Metadaten unter `testModel` beschreiben den Testaufbau.
- Gebote werden über den Betrag in `mustSelectValues` geprüft. Bei einer
  geordneten Kartenauswahl prüft `selectedDefinitionIdsPrefix` die sichtbaren
  Kartendefinitionen in der gewählten Reihenfolge. Sind mehrere Kopien
  gleichwertig, prüft die Engine-Fortsetzung, welche konkrete Karte in die
  Hand gelangt und wie die übrigen Karten zurückgelegt werden. Verbotene
  Options-IDs und Werte müssen als wählbare Alternativen vorliegen.
- Prüft ein Checkpoint eine Aktion, beschreiben Typ, sichtbare Quelle und
  Ziel die zulässigen Angebote. Bei Banken unterscheiden `hostedCreditAddAmount`
  und `hostedCreditTakeAmount` das Laden von der Auszahlung. Für mehrere
  Run-Wege zum selben Fort bindet `runTargets[].action` die Wegbewertung
  über die aktuelle Aktions-ID an genau das passende Angebot. Eine
  Ereigniskarte und der Basis-Run dürfen dabei verschiedene Restbudgets
  haben. Bei negativen Auswahltests die relevante Alternative im aktuellen
  Angebot nachweisen, sofern gerade die Wahl zwischen Alternativen geprüft wird.
- In KI-Tests ermittelt `currentOffer` ein eindeutiges aktuelles Angebot.
  Bei Basisaktionen prüft die Hilfe auch Quelle und Klickkosten, bei einer
  Auswahl die offene Choice. Bei mehreren passenden Karten oder Varianten
  die gewählte Aktion anhand von Quelle, Ziel, Kosten und Wirkung prüfen.
  Für die Bindung an einen konkreten Plan leitet `expectedPlanId` die ID aus
  dem erwarteten Modul und fachlichen Ziel ab. Bei einem laufenden Run
  verwendet `expectedRunExecutor` die Run-ID der geprüften Position.
- Synthetische LegalActions enthalten dieselben aktuellen Bindungen wie die
  Engine: StateVersion, kanonische Fähigkeit, betroffene Subroutinen und
  vollständige Kosten-/Wirkungsquotes. Ein Funding-Kandidat braucht eine
  tatsächlich angebotene Aktion. Fehlende Angaben sind kein Negativnachweis
  über das fachliche Verhalten der KI.
- Ein Zustand nach bezahltem Pumpen oder Brechen muss Credits, nutzbare Pools,
  Breakerstärke, verbleibende Subroutinen und angebotene Aktionen gemeinsam
  fortschreiben. Leere Zählermappen dürfen nach Verbrauch entfallen;
  Zahlungsnachweise vergleichen die fachlich abgeleitete Verfügbarkeit und
  echte Zahlungen statt einer fortbestehenden internen Null-Eigenschaft.
  Budgetgrenzen erhalten einen bezahlbaren und einen nicht
  bezahlbaren Kontrollfall. Bekannte Pfadkosten allein ersetzen keine Reserve
  gegenüber unbekanntem ICE.
- Fortsetzungstests wenden die gewählte Aktion mit der Engine an und bauen
  daraus den nächsten KI-Input. Ein historischer Folgezustand darf nicht mit
  der residenten Planung einer inzwischen anders gewählten Aktion kombiniert
  werden. Zielwechsel müssen Parent, Step und Route konsistent neu binden;
  Engine-Legalität und Replay bleiben eigene Assertions.
  Kleine aktuelle Builder halten den Grundzustand bei der Engine und setzen
  die fachlichen Karten- und Ressourcenbedingungen ausdrücklich. Dadurch
  müssen zusätzliche Pflichtfelder nicht in vollständigen alten Zuständen
  nachgetragen werden. Bei erzwungenen Engine-Fenstern bleibt deren aktueller
  Ausführungsursprung vom dauerhaften Parent im residenten Portfolio getrennt;
  freiwilliger Zahlungssupport muss an dessen aktuelle Auswahl gebunden bleiben.
  Suchquellen- und Zielbindungen entstehen aus einem aktuell zugelassenen
  Suchkopf samt dessen nativen Zahlungsfenstern. Ein gespeicherter älterer
  Plan ersetzt weder die heutige Parentzulassung noch die Lebensdauerprüfung
  einer temporären Installation. Handreserve-Gegenfälle vergleichen bei Bedarf
  identisches Guthaben, Rig und Restaktionen; eine vorherige Installation
  darf Hand- und Aktionsmangel nicht als dieselbe Ursache erscheinen lassen.
  Die Zulassung einer vorbereiteten Alternative und ihr Sieg in der globalen
  Auswahl sind getrennte Nachweise. Ein bereits gedeckter günstigerer Run
  darf die Auswahl gewinnen. Ein Zielfilter für den Ausführungsnachweis darf
  die vorher mit vollen Angeboten belegte Hand- und Ressourcenzulassung
  nicht erst herstellen. Endzugprojektionen werden bis zu ihrem benannten
  Horizont einschließlich verbleibender Basisaktionen verglichen; ihr
  Endbetrag ist kein unmittelbarer Kartenertrag.
  Eine Bank-/Vollpfad-Finanzierungszusage wird zusätzlich bis zum tatsächlichen
  Zugriff ausgeführt. Eine passende Auszahlung und ein legaler Runstart
  belegen noch keine ausreichend sparsame Encounter-Ausführung. Tragbarer
  Schaden bei knappem Geld und dessen bezahlbare Abwehr sind Gegenfälle;
  eine erkannte Finanzierungslücke darf nicht als fehlende Quote verschwinden.
  Die vollständige Komposition erfolgt über `buildAiDecisionInput`; ein alter
  Input mit separat erneuerter `PlayerView` und `LegalActions` übernimmt
  noch keine aktuellen KI-spezifischen Risiko- und Ressourcenprojektionen.
  Native Riggegenfälle verwenden die Engine-Zustandsänderung einschließlich
  Speicher-, Host- und Zonenfolgen vor der neuen Quotenbildung. Assertions
  über vorhandene Planungszeilen belegen zuerst eine nicht leere Ergebnismenge.
- Score-Kostenvergleiche halten den Punktnutzen der konkurrierenden Routen
  gleich und belegen beide als aktuell ausführbar. Ein gezielter Gegenfall
  verändert den tatsächlichen Konversionsbedarf und prüft den Wechsel zur
  günstigeren Route. Die gewählte Folge reicht bis zur nativen Wertung mit
  echten Credit-, Aktions- und Punkteänderungen sowie Replay. Bei erzeugten
  Zusatzaktionen bleiben Bruttoverbrauch, Erzeugung und verbleibender
  Verbrauch ursprünglicher Aktionen getrennt. Ungültige Kosten werden erst
  nach einer erfolgreichen Prüfung derselben aktuellen Engine-Quote mutiert.
- Behalteprüfungen kontrollieren die fachlich entscheidende Karte in der
  tatsächlichen Resthand und im Abwurf, statt eine vollständige historische
  Abwurfgruppe festzuschreiben. Kreditgrenzen entstehen im Engine-Zustand
  vor der neuen Input-Komposition; alle Varianten führen die Choice nativ
  aus. Wird der Behaltewert mit einem späteren Score begründet, prüft ein
  positiver Begleitfall den echten Seitenwechsel, Pflichtdraw und die frisch
  geplante Wertung. Der Draw darf dabei kein neues Scoring-Werkzeug einführen,
  das den Nutzen der zuvor behaltenen Kombination verdeckt.
- Bank-Finanzierungsproben tragen den vollständigen Zielbestand einschließlich
  der Installationsreserve durch Auszahlung und erneute Ownerwahl bis zur
  nativen Installation. Eine zweite Quelle, die nur den Kaufpreis erreicht,
  ist ein Gegenfall zur vollständigen Finanzierung. Bindungs-Negativfälle
  haben jeweils eine erfolgreiche Positivkontrolle; andere Zugbudgets werden
  vor der neuen Engine-Quotenbildung hergestellt. Direkte Semantic-Proben
  übernehmen die aktuelle sichtbare Zuordnung der Karteninstanzen und die
  Funktionsprofile des produktiven Candidate-Builders. Ein bereits an der
  fehlenden Quelldefinition abgebrochener Pfad belegt keine Frist- oder
  Zielablehnung. Zulassung einer Bankroute
  bedeutet keinen Vorrang vor allen anderen Parents eines umfangreichen
  historischen Bretts.
- Bedingte Schadenseffekte erhalten einen sicher auslösenden und einen sicher
  nicht auslösenden nativen Fall. Veröffentlichung, Einkommenserkennung,
  tatsächlicher Schaden, Preis und Quellenverlust bleiben getrennte Aussagen.
  Determinismus vergleicht aktuelle RNG-Records und Replay; eine feste Zahl
  zusätzlicher Zufallsziehungen darf weitere zufällige Schadensfolgen nicht
  ausschließen. Dauerhafte Marker bleiben während eines Überlebensdraws
  verfügbar; ein ausreichender Handpuffer wird durch echte anschließende
  Bereinigung statt eine festgeschriebene erste Cleanup-Aktion abgesichert.
- Ein Nachweis für eine vollständig gebundene Run-Fortsetzung lässt die KI
  den Run selbst beginnen und trägt den residenten Parent samt Risikovertrag
  durch die Folgeschritte. Ein manuell begonnenes Fenster ohne diesen Parent
  kann zulässig nur partielle Sicherheit bewerten; daraus folgt kein Fehler
  des Vollpfad-Owners. Budgetgegenfälle prüfen die tatsächliche vollständige
  Erreichbarkeit, statt sämtliche nützlichen Teilaktionen zu verbieten.
- Run-Fortsetzungen unterscheiden den normalen Pfadpreis vom Preis eines
  erzwungenen vollständigen Bruchs für eine bedingte Nachwirkung. Kosten-
  Gegenfälle stellen reale ICE-, Stärke- und Guthabenzustände vor der
  Inputbildung her; nachträglich erfundene Subroutinen belegen keinen nativen
  Kostenvergleich. Ein Zugriffsnachweis wendet die Zugriffsaktion tatsächlich
  an und prüft aktuelle Zahlung, erhaltene Hand, Parentbindung und Replay.
  Zieltests variieren den wirklichen Schutzbedarf; ein allgemeiner
  Allokationsrang allein ist kein vollständiger Zielnachweis.
- Berichtstests simulieren nur so viele Entscheidungen, wie ihre angeforderten
  Snapshots benötigen. Funktionale Vollspieltests erhalten ein explizites
  Zeitfenster mit Abstand zur gemessenen Laufzeit. Trigger, Legalität,
  Side-Safety und Replay werden dadurch weder entfernt noch gelockert.

### Kartenbestand abgeschlossener Sets

Neue Karten und Sets dürfen eine bestehende Bestandsprüfung nicht allein
durch Wachstum brechen. Feste Erwartungen sichern benannte Karten-IDs eines
ausdrücklich abgeschlossenen Setbestands. Sie prüfen deren aktive Existenz,
fachlichen Typ und kanonische Set-Zuordnung. Zusätzliche Karten bleiben auch
bei einem späteren Ausbau desselben Sets zulässig; sie ersetzen keine
fehlende Pflichtkarte. Globale Sollzahlen oder Gesamt-Hashes über einen
wachsenden Kartenpool sind dafür ungeeignet.

`scripts/lib/icebreaker-set-regressions.mjs` führt die abgeschlossenen
Icebreaker-Bestände als unabhängige Teilprüfungen: Originalset V1 mit 31,
Proteus mit 11 und Classic mit 5 konkreten Karten-IDs. Maßgeblich sind diese
IDs und ihr Setbezug über `cardSpecSetIdsForDefinitionId`, abgeleitet aus
`printings[].setId`. Die 47 Pflichtkarten sind keine globale Sollzahl.
`SetSpec.publication.status = active` bezeichnet Laufzeitfreigabe und wird
nicht als Setabschluss interpretiert.

Bei einem weiteren Setabschluss dessen vollständige, fachlich geprüfte
Icebreaker-ID-Liste als eigenen Eintrag ergänzen. Ein vorhandener Eintrag
wird nur bei einer ausdrücklich geänderten fachlichen Erwartung angepasst;
er wird nicht aus dem aktuellen Inventar automatisch neu erzeugt. Der
[Setablauf](../runbooks/set-introduction-and-expansion.md#setbestand-für-regressionen-abschließen)
nennt die dazugehörigen Prüfungen.

`corepack pnpm check:icebreaker-run-semantics` führt die Selbsttests, die
Setbestands- und Runpfadprüfung sowie den Engine-Semantiktest aus. Die
Selbsttests belegen Wachstum, unverdeckte Kartenverluste, Typ- und
Setzuordnung sowie das Ergänzen einer weiteren Teilprüfung. Der bestehende
Engine-Test prüft weiterhin strukturierte Breakfähigkeiten, Kosten und
Ability-Quellen für jeden aktiven Icebreaker, einschließlich neuer Sets.
Die Sperre für Text- und Hint-Fallbacks im aktiven Runpfad bleibt bestehen.
Fehler in diesen gemeinsamen Verträgen bleiben auch während der
Kartenentwicklung echte Fehler.

### Metadaten und Ownergrenzen

Metadatenberichte prüfen die vollständige aktuelle Zuordnungsmenge und ihre
geschlossene Klassifikation. Ihre Summen müssen den aktuellen Eingaben
entsprechen; ein historischer Summenzähler ist kein zusätzlicher Vertrag.
Fachlich geprüfte semantische Goldens behalten dagegen ihre exakten
Erwartungen und werden nach einer bestätigten Regeländerung gezielt angepasst.
Eine frühere Setumstellung begründet keinen dauerhaften Gesamt-Hash über
inzwischen unabhängig weiterentwickelte Karten anderer Sets.

Mechanische Faktentests prüfen den tatsächlichen Verbraucher mit positiven und
negativen Gegenstücken: ein erzeugter Marker ist keine beliebige Markerfähigkeit,
ein Creditpreis kein Einkommen und eine reaktive Belohnung kein frei nutzbarer
Nachschub. Rollenlabel und persistente Funktions-Coverage müssen gemeinsam
stimmen. Bei endlichen Breakquellen prüft eine native Kette sowohl die
vollständige Pfadquote als auch die tatsächlich gewählten Encounter-Schritte,
Kosten, Quellenzustände und das Replay. Eine richtige Vorbereitungsquote allein
belegt noch keine richtig ausgeführte Fortsetzung.

Ownerguards prüfen echte Symbolabhängigkeiten einschließlich Alias,
Namespace und Re-Export. Kommentare, Diagnosetexte und redaktionelle
Dokumentationsänderungen dürfen keine Abhängigkeit erzeugen. Eine bewusst
geschlossene Consumerliste wird beim Anschluss eines weiteren berechtigten
Owners gemeinsam mit dessen Verhaltenstest ergänzt; unbekannte Consumer
bleiben Fehler. Dokumentationsverweise werden auf ihre aktuelle Zuständigkeit
und ihr gültiges Ziel geprüft, nicht auf die zufällige Formulierung einer
Überschrift oder einer Dateiaufzählung.

### Abstraktionsguard: Regression statt Inventargleichheit

`check:card-function-abstraction` begrenzt bekannte problematische Fundstellen,
nicht die Größe eines historischen Gesamtinventars. Erlaubte Katalogreferenzen,
Testnamen, klassifizierte False Positives, Fundpositionen, Snippets und reine
Diagnose-/Tokenzählungen sind kein Architekturvertrag. Entfernte Leaks sind
Verbesserungen; neue Fundstellen und zusätzliche Vorkommen eines bestehenden
Leaks bleiben Fehler. Pfad, Token und Kategorie bleiben Teil der Identität;
eine Verschiebung darf keine fremde Baseline-Freigabe übernehmen.

In Tooling-Skripten darf ein syntaktischer `cardId`-/`cardDefinitionId`-Datenwert
eine kanonische Karten-ID enthalten. Diese eng begrenzte Ausnahme umfasst weder
Engine-Code noch Vergleiche, Dispatch, Funktionsnamen oder `kind`-Werte – auch
nicht auf derselben Zeile. Die Diagnose nennt Fingerprint, bisherigen und neuen
Zähler sowie konkrete Fundstellen. Baselines werden nur nach Prüfung angepasst;
bei Bereinigungen werden alte Freigaben entfernt, damit sie nicht wiederkehren.
`check:card-function-abstraction:selftest` prüft erlaubten Drift und tatsächliche
Regressionen getrennt, einschließlich eines bereits anderweitig abweichenden
Inventars. Ein negativer Selbsttest darf nicht allein deshalb bestehen, weil
eine unabhängige Baseline-Abweichung vorliegt.

Die Kennungen entstehen aus Titel und Dateiname aller CardSpecs. Lässt sich
eine CardSpec nicht lesen, bricht die Prüfung ab. Titel, die zugleich
gewöhnliche Engine-Begriffe sind, stehen im Skript unter `genericTitles`.

Derselbe Befehl führt `check-single-card-effects.mjs` aus. Es zählt `kind`-Werte
und oberste Felder der Engine-Definitionen, die genau eine Karte verwendet.
Der Bestand steht in `scripts/single-card-effects-baseline.json` unter
`existing` und darf nur kleiner werden. Für einen neuen Einzelfall zuerst
einen vorhandenen Effekt erweitern. Ist das fachlich nicht sinnvoll, den
Eintrag mit Begründung unter `justified` ergänzen. `--prune` entfernt
Einträge, die nicht mehr zutreffen.

## Abhängigkeitsrichtung

Der [Paketgrenzencheck](../../scripts/check-package-boundaries.mjs) legt fest,
welche anderen NETGRID-Pakete eine Schicht direkt importieren darf.

| Paket                    | Erlaubte direkte NETGRID-Abhängigkeiten                                  |
| ------------------------ | ------------------------------------------------------------------------ |
| `shared`, `runtime-data` | keine                                                                    |
| `cards`                  | `shared`                                                                 |
| `catalog`                | `cards` (Katalogdaten über `cards/server`), `runtime-data`, `shared`     |
| `card-images`            | `catalog`                                                                |
| `decks`                  | `catalog`, `shared`                                                      |
| `engine`                 | `cards/engine`, `shared`                                                 |
| `ai`                     | `cards/planning`, `catalog`, `decks`, `engine`, `runtime-data`, `shared` |

Der öffentliche Einstieg für Shared bleibt `@netgrid/shared`. Innerhalb
von `packages/shared/src/` kommen Spielgrundtypen wie Seite, Phase und
Aktionsart direkt aus `game-types.ts`, Kennungen und ihre Prüfungen aus
`identifiers.ts` und Fortkennungen aus `server-ids.ts`. So können auch
Zufallsquellen Run- und Kartenkennungen prüfen, ohne beim Laden erneut den
öffentlichen Einstieg aufzurufen. Die drei Grundmodule sind unabhängig von
Spielzustand, Spieleransicht und den übrigen Paketmodulen.

Für die Spielverträge in `packages/shared/src/` gelten folgende Zuständigkeiten.

- `card-definitions.ts` beschreibt Karten und Kosten, `card-effects.ts` ihre
  Effekte und `card-zones.ts` konkrete Instanzen, Zonen und Spielerbestände.
- `events.ts` unterscheidet öffentliche Ereignisse, interne Ereignisse und
  Journaleinträge. `event-windows.ts` beschreibt Reaktionsfenster und Sichtbarkeit.
- `game-state.ts` verbindet die Teilzustände aus `game-setup.ts`,
  `turn-state.ts`, `run-state.ts`, `trace-state.ts`, `draw-state.ts` und
  `pending-effects.ts`. Der vollständige Zustand bleibt engineintern.
- Für im Spielzustand gebundene Aktionen und Auswahlen liegen die Typen in
  `legal-actions.ts`, `action-payload.ts` und `pending-choices.ts`. Die
  zugehörigen Angaben zu ICE und Rezkosten stehen in `ice-quotes.ts` und
  `rez-quotes.ts`. Diese Typen gewähren keine zusätzliche Sichtbarkeit.

Die sichtbare Spieleransicht entsteht aus den Typen in `player-view.ts`,
`player-board.ts`, `server-view.ts`, `visible-run.ts`, `visible-card.ts`,
`visible-choices.ts` und `trace-view.ts`. Projektionen einzelner
Spielbereiche beziehen ihre Typen direkt aus dem jeweiligen Modul.
`player-action.ts` beschreibt die eingereichte Aktion, `randomized-selection.ts`
die deterministischen Auswahlen und `engine-results.ts` die Ergebnisse.
Die Engine bestimmt weiterhin, welche Informationen eine Seite sehen darf.

Die KI erhält ihre Eingaben und liefert ihre Entscheidung über die Typen
in `ai-decision.ts`. Die Diagnoseverträge für die Entscheidung, den
ausgewählten Plan und die Zugplanung stehen in `ai-decision-debug.ts`,
`ai-plan-first-debug.ts` und `ai-turn-planning-debug.ts`.
`sanitizeAiDecisionDebug` in `ai-decision-sanitizer.ts` ist der öffentliche
Einstieg für die Bereinigung. Die Feldprüfungen und die Prüfung verschachtelter
Pläne bleiben paketintern. Die [Grenzen des Entscheidungslogs](ai/decision-trace-contract.md)
gelten auch für neue Diagnosefelder.

`check:package-boundaries` prüft die relativen Modulabhängigkeiten im
Shared-Quellcode auf Zyklen. Typimporte, Inline-Typimporte und Reexporte
zählen mit. Der Selbsttest prüft sowohl eine zulässige Abhängigkeit als
auch einen Rückverweis durch den gemeinsamen Einstieg.

Normale Webclient-Module erhalten Spielinformationen über die Sicht der
jeweiligen Seite. Der Guard sperrt direkte Engine-, KI- und Katalogimporte
und erlaubt für Kartenspezifikationen den Einstieg `@netgrid/cards/public`.
Nur die beiden im Guard benannten Tutorialmodule dürfen die Engine im
Webclient direkt laden. Für Web-API-Routen gelten eigene Regeln, darunter
`@netgrid/ai/catalog` für KI-Hinweise in den Kartenrouten.

Der Check durchsucht Quelldateien unter `packages/`, `apps/server/src/` und
`apps/web/` und prüft die Paketmanifeste auf Abhängigkeitszyklen. Dateien mit
der Endung `.test.*` oder `.spec.*` sind von der Importprüfung ausgenommen.
Neue Pakete erhalten vor ihrer Aufnahme eine explizite Abhängigkeitsrichtung
im Vertrag und im Gate.

`corepack pnpm check:package-boundaries:selftest` belegt mit positiven und
negativen Beispielen, dass erlaubte Imports passieren und verbotene Shared-
oder Webclient-Abhängigkeiten das Gate tatsächlich rot schalten.

Bei älteren KI-Checkpoints werden fehlende aktuelle Engine-Quotes nicht im
Produkt ergänzt. Der unveränderte unvollständige Input bleibt ein negativer
Vertragstest; positive Begleitfälle deklarieren ihre vollständigen aktuellen
Fakten ausdrücklich oder erzeugen sie mit der Engine. Ein isolierter Test
für Finanzierung, Kosten oder Choice-Bindung muss konkurrierende höhere
Prioritäten kontrollieren. Der ursprüngliche Zustand behält gegebenenfalls
einen eigenen Test für diese tatsächlich vorrangige Aktion. So bleibt die
ursprüngliche Fähigkeit geprüft, ohne veraltete Entscheidungsreihenfolgen
gegen aktuelle Regeln oder Prioritätsverträge durchzusetzen.

### Fehlerbedingungen in Negativtests

Ein Negativtest verändert das tatsächlich konsumierte Pflichtfeld oder die
fachliche Bindung ausdrücklich und prüft vorab die positive Voraussetzung.
Ein historischer Fixture-Name, eine gespeicherte Plan-ID oder ein alter Hash
belegt weder eine fehlende Quote noch einen fremden Parent. Aktuell bereits
vollständige Fixtures bleiben positive Kontrollen; fehlende Quotes, abweichende
Kosten und unvollständige öffentliche Bestände werden gezielt hergestellt.
Native Zonenmutationen können Kartenobjekte ersetzen. Nach der Mutation wird
die aktuelle Instanz aus `state.cardInstances` weiterbearbeitet und der Zustand
vor Erzeugung der nächsten Engine-Fakten validiert.
