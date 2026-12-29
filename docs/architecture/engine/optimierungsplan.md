# Regelengine prüfen und gezielt verbessern

Arbeitsplan vom 29.12.2026 für [cc7ddd1179](https://github.com/LevelX2/NETGRID/commit/cc7ddd1179dfc29a16dd80fe636469c03d26a5cb).
Die Analyse umfasst eine Bestandsaufnahme, ausgewählte Regelpfade und
synthetische Gegenproben. Die Einzelprüfung aller Dateien ist als
[P3-Serie im Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
eingereiht. Die Vorschläge sind noch nicht umgesetzt.

**Zuerst die Beschränkung aufeinanderfolgender Aktionen korrigieren.**
Valu-Pak erlaubt in einer reproduzierbaren Stellung eine zweckfremde
Aktion. Dieselbe Regel ist beim Club der Monatsbeta bereits wirksam.
Die beiden Karten liefern damit einen konkreten Anlass, ihre gemeinsame
Mechanik zu verbessern. Eine neue allgemeine Regelsprache wäre dafür
unnötig.

## 1. Gebundene Installationsaktionen

### Reproduzierter Regelfehler · hohe Auswirkung

[Valu-Pak](../../../packages/cards/src/specs/originalset-v1/onr_v1_117_valu-pak-software-bundle.card-spec.ts)
gibt bis zu fünf aufeinanderfolgende Aktionen ausschließlich für
Programminstallationen und einen temporären Credit.
[Hardwired](../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r057_hardwired-ripperdoc.card-spec.ts)
entfernt einen Kernschaden für eine Aktion und sechs Credits.

| Schritt in der Runner-Hauptphase | Klicks | Davon gebunden | Reguläre Credits | Kernschaden |
| --- | ---: | ---: | ---: | ---: |
| Ausgangslage | 4 | 0 | 15 | 1 |
| Dreimal regulär einen Credit nehmen | 1 | 0 | 18 | 1 |
| Valu-Pak ausspielen | 5 | 5 | 18 | 1 |
| Angebotene Reparatur mit Hardwired ausführen | 4 | 5 | 12 | 0 |
| Angebotenes Sequenzende einreichen | 4 | 5 | 12 | 0 |

Die Reparatur wird ausgeführt. Erst das angebotene Ende scheitert mit
`ERR_INVALID_TARGET`. Die Ablehnung lässt den Zustand unverändert.
`validateGameState` akzeptiert auch die vier Klicks bei fünf gebundenen
Aktionen. Das Replay der fünf angenommenen Aktionen liefert denselben
StateHash wie die Ausführung. Ein korrektes Replay kann somit einen
Regelfehler exakt wiederholen.

**Reproduktion.** In einer isolierten Stellung mit
[`createGameAfterSetup`](../../../packages/engine/src/index.ts), Seed
`engine-review-vp-1` und dem Deck `DEMO_DECKS.demo_runner_001` die Einträge
329, 1268, 266 und 1057 herausnehmen und in dieser Reihenfolge jeweils
einmal anhängen. Deck-ID `engine-review`. Nach dem Korp-Pflichtziehen mit
den [Szenariohilfen](../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts)
1268 und 1057 als Ressourcen installieren, 329 und 266 auf die Hand
legen und mit `toRunnerTurnFromCorpMain` wechseln. Die erste Tabellenzeile
einstellen. Danach ausschließlich aktuelle Angebote über
`getLegalActions` und `applyAction` verwenden. Die kürzere Probe mit einem
Klick und 15 Credits statt der drei Kreditaktionen zeigt denselben Fehler.
Die Kontrollprobe mit zwei Klicks und Aktivierung von
[Club der Monatsbeta](../../../packages/cards/src/specs/chrysalid-matrix/cm_r020_beta-of-the-month-club.card-spec.ts)
öffnet drei gebundene Aktionen, schließt die Reparatur aus und erlaubt
den sofortigen Stopp bei anschließend null Klicks.

Der bestehende [P2-Fall 300255](https://chatgpt.com/space/page_b77ebeecae7081918956dbcbc326bfe7)
meldet dieselbe Ablehnung beim Stopp. Dies ist ein eigenständiger
Mechaniknachweis. Auslöser und Verlauf der Originalpartie bleiben offen.

### Ursache und kleinster Korrekturschritt

1. [runner-main-actions.ts](../../../packages/engine/src/game/turn/runner-main-actions.ts)
   sammelt die Reparatur schon um Zeile 535. Ab Zeile 690 entfernt
   die Funktion vorher gesammelte klickpflichtige Angebote nur bei
   `normalInstallSource !== undefined`. Das trifft auf den Club zu.
   Beim Profil `temporary_credit_bundle` bleibt die Reparatur stehen.
2. [runner-special-zone-install-actions.ts](../../../packages/engine/src/game/turn/runner-special-zone-install-actions.ts)
   leitet in beiden Buildern das Kostenprofil sogar aus dem Vorhandensein
   einer optionalen Definitions-ID ab. Die Berechtigung und die Finanzierung
   erfüllen verschiedene Aufgaben.
3. [economy-runtime-services.ts](../../../packages/engine/src/game/engine-runtime-internal/economy-runtime-services.ts)
   prüft ab Zeile 216 den Stopp. Der Vergleich mit den verbleibenden
   Klicks macht den früheren Fehler sichtbar. Diese Prüfung erhalten.

**Vorschlag mit kleinem Umfang.** Bei aktiver Programmfolge nur gebundene
Installationsvarianten und den Stopp als Sequenzentscheidungen anbieten.
Regelkonforme klickfreie Reaktionen, Pflichtentscheidungen und
Zahlungseinstellungen separat erhalten. Dieselbe Auswahlregel bei der
erneuten Ermittlung für `applyAction` verwenden. Den gemeinsamen
[Installationspfad](turn-runtime-architecture.md) mit Hosts, Speicherwahl
und Zahlungsvarianten beibehalten. Ein nachträgliches Kürzen der Restaktionen
würde die bereits unzulässige Reparatur bestehen lassen.

**Abnahme.** Beide Profile mit null und mit freien Restklicks prüfen.
Eine alte Reparatur-ID muss während der Folge vor jeder Buchung scheitern.
Sofortstopp, Stopp nach Teilverbrauch, vollständiger Verbrauch, kein
installierbares Ziel, Hosting und Speicherersatz müssen ausführbar bleiben.
Eine abgeschlossene Installation verbraucht eine gebundene Aktion, eine
Zwischenwahl keine zweite. Bei Ende bleiben genau die freien Klicks und
kein temporärer Credit. Beide Sichten, tatsächliche öffentliche Folgen,
Chronik DE/EN/FR und Replay vergleichen.

### Ein Zustand pro Quelle · mittlerer Umfang

Der [Start der Folge](../../../packages/engine/src/game/card-implementation/install-rez-runtime-deps.ts)
schreibt neben der typisierten Berechtigung zwei Valu-Pak-Felder, auch
für den Club. Die Leser in `economy-runtime-services.ts` ab Zeile 113
verwenden die Einzelfelder, falls die Berechtigung fehlt. Das Problem
betrifft mehrere Karten. Auch die Korp führt einen zweiten Zähler für
[Edgerunner, Inc., Temps](../../../packages/cards/src/specs/originalset-v1/onr_v1_289_edgerunner-inc-temps.card-spec.ts).

**Gegenprobe an einer absichtlich beschädigten Kopie.** Nach der
Club-Aktivierung nur `runnerTurnFlags.restrictedActionGrants` entfernen.
Die Diagnose bleibt grün. Das nächste Angebot wechselt von `normal_click`
zu `temporary_credit_bundle`, zeigt den Valu-Pak-Stopp und lässt die Reparatur
zu. Eine solche Beschädigung im regulären Spiel ist nicht nachgewiesen.
Bei einer Zeichenkette als `sourceDefinitionId` prüft
[turn-invariants.ts](../../../packages/engine/src/game/state-validation/turn-invariants.ts)
ab Zeile 584 korrekt auf eine Zahl, fordert in der Diagnose aber eine
Zeichenkette.

Den vorhandenen [Vertrag für gebundene Aktionen](../../../packages/engine/src/game/state/restricted-action-grants.ts)
für Quelle, Restmenge, Kostenprofil, erlaubte Aktion und Ablauf verwenden.
Angebot, Verbrauch, temporäre Zahlung und Abbruch daraus ableiten. Alle
Leser einschließlich Vorschau, Meldungen, Tests und KI-Eingaben vor
Änderungen zuordnen. Abgeleitete Anzeigen dürfen keine zweite Quelle
für die Ausführung bilden. Für Importe die Inkonsistenz am zuständigen
Prüfpunkt feststellen. Keine Gesamtprüfung im normalen Aktionspfad.

Die [Effekttypen](../../../packages/cards/src/engine/definition-effect-contracts.ts)
erlauben heute genau 5/1 und 3/0. Dieselben Paare werden bei
[Effektausführung](../../../packages/engine/src/ability-engine/effect-families/card-installation-effects.ts)
und Start erneut interpretiert. Ein gemeinsamer Profiltyp kann erlaubte
Kombinationen erhalten und ihre fachliche Bedeutung einmal festlegen.
Edgerunner teilt die Restbuchung, hat jedoch als eigene Ausnahme die
Umwandlung aller drei ungenutzten Aktionen in eine Virusbereinigung.
Dieses Verhalten und die abweichenden erlaubten Kartentypen erhalten.

## 2. Weitere Wiederverwendung

Für den Quellvergleich wurden aus den 1.633 TypeScript-Dateien unter
`src` die Tests, Testhilfen, Verzeichnisse `index-tests`, `test` und
`test-fixtures` sowie `test-rules-scenarios.ts` ausgeklammert. Von den
verbleibenden 980 Dateien enthalten 21 die Schreibweisen von Valu-Pak,
15 solche von Edgerunner Temps. Das zeigt, wie weit eine Änderung reichen
kann. Die Treffer enthalten auch Ausgabetexte und gehören daher einzeln
geprüft. Für die elf Optionsleser wurde zusätzlich die identische Reihenfolge
und Filterlogik verglichen.

| Reihenfolge | Beleg und Risiko | Vorschlag und Abnahme |
| --- | --- | --- |
| Danach · klein | Neben [choice-validation.ts](../../../packages/engine/src/game/choices/choice-validation.ts) lesen elf lokale Funktionen dieselben vier Optionsfelder in gleicher Reihenfolge und filtern dieselben Werte. Beispiele sind [Suche](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts), [Begegnung](../../../packages/engine/src/game/run/encounter-resolution.ts) und [Ziehersatz](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts). | Den vorhandenen Leser nach der Eingabeprüfung benutzen. Typ, Reihenfolge, erlaubte Aliase und Ablehnung von Mischformen erhalten. Zielzone, Bindung und Vollständigkeit weiterhin fachlich prüfen. Kein nachgewiesener Validierungsdurchbruch. |
| Danach · mittel | [corp-rez-cost.ts](../../../packages/engine/src/game/payment/corp-rez-cost.ts) berechnet ab Zeile 1355 und 1375 verfügbare Agendapunkte unterschiedlich streng. Die [Abbuchung](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts) hat bereits die Restwertberechnung. | Auf gültigen Eingaben Bonuspunkte, gedruckte Punkte, Marker und bereits verbrauchte Punkte mit derselben Rechnung bestimmen. Unvollständige Vorschau und zwingende Zahlung getrennt behandeln. Grenzfälle mit null, genau ausreichenden und zu wenigen Punkten vergleichen. Ein Fehlbetrag im normalen Spiel ist bisher unbelegt. |
| Bei weiterer Nutzung · mittel | [Strategic Planning Group](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts) teilt bereits die Ermittlung der Quelle für Vorschau und Ziehen. Prompt, Choice und Ergebnisfelder nennen die Karte. [Crash Everett](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) hat andere Zielzonen und Auswahlmöglichkeiten. | Zunächst nur die Bindung an tatsächlich gezogene Karten und die einmalige Rückkehr vergleichen. Korp legt eine Karte unter F&E, Runner legt zurück oder trasht. Eine gemeinsame Transaktion lohnt sich nur bei nachweislich gleichen Schritten. Leerzug, Mehrfachzug, Abbruch und beide Sichten prüfen. |
| Bewusst speziell lassen | [Murphy](../../../packages/engine/src/mechanics/murphy-program-markers.ts) reagiert auf bezahlte Programmfähigkeiten und würfelt pro Marker. [Trode Set](../../../packages/engine/src/game/run/trode-set.ts) erkennt die Quelle schon am mechanischen Merkmal. | Kartennamen im Dateinamen sind allein kein Mangel. Gemeinsame Zählermutation, Zufallsnachweis und Verhinderung nutzen. Eigene Auslöser und abweichende Subroutinenregeln erhalten. |

## 3. Aufwand je Entscheidung messen

Eine synthetische Runner-Hauptphase wie oben, vier Klicks vor den
Kreditaktionen, 41 Karteninstanzen, vier Journaleinträge und 16 Angebote.
Node 24.22.3 unter Windows, TypeScript über `tsx`. Nach 20 Aufwärmungen
je Variante wurden 15 Blöcke mit je 20 Durchgängen in rotierender
Reihenfolge gemessen. Median in Millisekunden pro Durchgang, für fünf
Abrufe jeweils die Summe. Der Rahmen wurde pro Durchgang neu geöffnet.

| Abfrage | Ein Abruf | Fünf Abrufe desselben Zustands |
| --- | ---: | ---: |
| Alle Angebote direkt | 0,255 | 1,022 |
| Alle Angebote mit `withEngineFactFrame` | 0,372 | 0,608 |
| Alle Angebote mit `withEngineFactFrameForState` | 0,448 | 0,628 |
| Letzte Aktion direkt suchen | 0,246 | 1,018 |
| Letzte Aktion im gemeinsamen Rahmen suchen | 0,374 | 0,449 |

Die Ergebnisse der jeweiligen Varianten waren strukturell gleich und
der StateHash blieb unverändert. Der [Entscheidungsrahmen](../../../packages/engine/src/game/engine-fact-frame.ts)
bezahlt beim ersten Lesen für Snapshot und Kopie. Wiederverwendung kann
diesen Aufwand ausgleichen. Aus einer Stellung lässt sich keine
Beschleunigung für ganze Partien ableiten.

**Nächste Messung mit kleinem Umfang.** In einem isolierten Prüfprozess
die tatsächliche Zahl identischer Abfragen pro Entscheidung erfassen.
Hauptphase, große ICE-Auswahl, unterbrochene Zahlung sowie kurze und
lange Historie getrennt messen. Laufzeitverteilung und Speicheraufwand
für Erzeugung, Vergleich, Kopie und Ereignisprojektion vergleichen.
Nur bei wiederholbarem Vorteil die Reichweite der Wiederverwendung
ändern. Gleiche Version bei anderer Finanzierung, verdeckter Karte oder
anderem Geschwisterzweig muss verschiedene Ergebnisse erlauben.

## 4. Prüfmaßstab und Abschluss

Die [Aktionsprüfung](../../../packages/engine/src/game/apply-action.ts)
ermittelt das aktuelle Angebot neu und führt es auf einer Arbeitskopie
aus. [Spielerisolation](player-contract.md), [gebundene Rückkehr](execution-stack.md)
und [generische Mechaniken](../central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig)
bleiben die Leitplanken. Die Tests müssen auch unzulässige Kombinationen
vor der Ausführung und die Ausführbarkeit jedes zulässigen Angebots prüfen.

Der Strukturcheck erfasste 1.037 TypeScript-Dateien ohne relative
Importzyklen. Seine Auswahl schließt nur Test- und Test-Support-Endungen
aus und enthält daher auch Hilfsdateien. Der Choice-Check erfasste
275 Kennungen. 39 ausgewählte Tests bestanden, unter anderem zu
Aktionsprüfung, Sichtzwillingen, Entscheidungsrahmen, Optionsbindung
und den drei Installationsfolgen. Die zusätzliche Kombination mit
Hardwired wurde separat im Speicher geprüft. Kein Gesamtlauf.

Für die [erste Fachprüfung](https://chatgpt.com/space/page_4614352b73c08191acb5fb6269c6b395)
und die weiteren Pakete RGE-02 bis RGE-22 gilt das Git-Inventar der
genannten Revision. Unter `packages/engine/src` liegen 1.633 TypeScript-Dateien
einschließlich 593 Testdateien und drei Testhilfen mit Endung
`.test-support.ts`, dazu zwei JSON-Dateien und eine README. Die Vitest-Konfiguration
im Paket ist separat zugeordnet. CardSpecs, gemeinsame Verträge und
Verbraucher außerhalb der Engine dienen dem Schnittstellenabgleich.

Der [Gesamtabgleich RGE-23 mit allen Fachpaketen](https://chatgpt.com/space/page_d50ee2d5a9188191a214b6bb874e7bdc)
prüft tatsächliche Einzelbelege, offene Pfade und Überschneidungen gegen
das Inventar. Vor jeder Umsetzung die Befunde gegen den dann
gültigen Stand prüfen. Nach Abschluss dauerhafte Regeln in die zuständigen
Verträge übernehmen und diesen Arbeitsplan gemäß
[Dokumentationsrichtlinie](../../decisions/docs-retention-current-state-policy-2026-07-08.md)
neu bewerten.
