# AI-Hints: Quelle und Runtime-Vertrag

Status: **aktueller generierter CardSpec-Vertrag**  
Stand: 2026-10-22

## Autorenquelle und Datenpfad

Die kartenspezifische Autorenwahrheit liegt in CardSpec. Maßgeblich ist die
[zentrale CardSpec-Architektur](../central-card-specification-and-registry-target-state-2026-08-09.md).
Hints projizieren daraus wiederverwendbare Funktionen und Planungsmetadaten;
sie sind weder zweite manuelle Kartenwahrheit noch Regel- oder Action-Autorität.

[deriveCardSpecAiHint](../../../packages/ai/src/card-spec-ai-hint-compiler.ts)
führt die Teilprojektionen zusammen. [Aktionsfähigkeiten](../../../packages/ai/src/hint-compiler/capabilities.ts)
und [typisierte Projektion](../../../packages/ai/src/hint-compiler/overlay.ts)
verwenden dieselbe [Effektableitung](../../../packages/ai/src/hint-compiler/typed-effects.ts).
[Ziele](../../../packages/ai/src/hint-compiler/targets.ts),
[Kosten](../../../packages/ai/src/hint-compiler/costs.ts),
[Risiken](../../../packages/ai/src/hint-compiler/risk.ts) und
[Strategiebelege](../../../packages/ai/src/hint-compiler/strategy.ts)
werden aus den Planungsdaten abgeleitet. Die erzeugten Hints lassen sich mit
`corepack pnpm check:card-spec-ai-hints` gegen die CardSpecs prüfen.

Der typisierte Post-Encounter-Selbsttrashcheck eines Breakers projiziert
`program_trash_risk` im Breakerprofil und `breaker.self_trash_risk` als
Funktionssignal. Die Austauschbewertung darf eine solche Quelle nicht als
gleichwertigen Ersatz für die einzige stabile Abdeckung behandeln. Bereits
gebundene historische Choices behalten ihre Optionsbindung; die Korrektur
wirkt bei der Vorbereitung einer neuen Installation.

| Schritt                          | Aktuelle Quelle                                                                                                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec zu Hint transformieren  | `deriveCardSpecAiHint` in [card-spec-ai-hint-compiler.ts](../../../packages/ai/src/card-spec-ai-hint-compiler.ts)                                                                                    |
| Artefakt bauen und serialisieren | [card-spec-ai-hint-artifact-builder.ts](../../../scripts/lib/card-spec-ai-hint-artifact-builder.ts)                                                                                                  |
| Generieren / auf Drift prüfen    | [generate-card-spec-ai-hints.mts](../../../scripts/generate-card-spec-ai-hints.mts)                                                                                                                  |
| Generiertes Bündel               | [card-spec-ai-hints-generated.json](../../../data/ai/card-spec-ai-hints-generated.json)                                                                                                              |
| Runtime-Datenpaket               | [@netgrid/runtime-data](../../../packages/runtime-data/package.json), Export `./card-spec-ai-hints`                                                                                                  |
| Validieren und konsumieren       | [catalog-ai-hint-authority.ts](../../../packages/ai/src/catalog-ai-hint-authority.ts), [generated-ai-hint-artifact-validation.ts](../../../packages/ai/src/generated-ai-hint-artifact-validation.ts) |
| AI-Fassade                       | [ai-hints.ts](../../../packages/ai/src/ai-hints.ts): `AI_HINTS_BY_CARD`, `createAiHintsByCard`                                                                                                       |

## Corp-Kartenrollen und Deckanalyse

[Die Rollen](../../../packages/ai/src/hint-compiler/roles.ts) beschreiben
Kartentyp und Eigenschaften. Eine Agenda behält ihre Agenda- und Punkterolle
auch mit einem eigenen Score- oder Zugriffseffekt. Ein Upgrade mit einer
Zugriffssperre wird dadurch keine Agenda.
[Die Funktionssignale](../../../packages/ai/src/hint-compiler/corp-functions.ts)
unterscheiden Fähigkeiten nach Quelle, Kosten, Bedingung und Zeitpunkt.
Beispielsweise unterscheidet der Compiler den Nettozuwachs an Aktionen
von einer Rückerstattung. Aufgedruckte Subroutinen, bei Bedarf bezahlte
Run-Enden und vom Runner oder einem Würfel abhängige Effekte behalten
ihre Einzelnachweise. Eine eigene Planrolle setzt einen passenden Verbraucher
voraus. Eine Grundrolle allein begründet weder einen Spielplan noch eine
zusätzliche Aktion.

Erst [die Deckanalyse](../../../packages/ai/src/deck-doctrine-strategy.ts)
prüft Beziehungen zwischen Karten der eigenen Liste.
[Gemeinsame Kriterien](../../../packages/ai/src/corp-deck-functions.ts)
binden die passenden Agenden an die Ermäßigung und gleichen unterschiedliche
Schreibweisen der gedruckten Untertypen ab. Die Prüfung verwendet weder
Kartennamen noch Kartentext, Standarddeck-ID oder eine gegnerische Liste.
Das gilt auch für selbst gebaute Decks. Die
[Regression](../../../packages/ai/src/corp-deck-functions.test.ts) läuft
über alle Corp-Karten der fünf stabilen Sets und prüft zusätzlich
Kombinationen mit und ohne ihre Voraussetzung.

Für die laufende [Aufgabenwahl](corp-plan-contracts.md#kartenfähigkeiten-in-der-aufgabenwahl)
unterscheidet der Compiler sechs weitere Funktionen. Die Zielbedingungen
für eine Agenda aus HQ, ein bestimmtes installiertes ICE, ein gerezztes
oder ein ungerezztes ICE und die Verstärkung eines ganzen Forts bleiben
getrennt. `economy.lost_on_install_or_rez` kennzeichnet die auslaufende
Einnahme. Sichtbare Fähigkeit, passende Kombination laut eigener Liste,
vorhandener Partner und tatsächlicher Einsatz sind getrennte Nachweise.
Eine zusätzliche Deckpräferenz darf keine fehlende Voraussetzung ersetzen.

## Pflege und Grenzen

Mechanische oder annotierte Fakten werden an ihrer Autorenquelle geändert,
anschließend wird das Bündel erzeugt. Generierte Hintdatensätze werden nicht
von Hand korrigiert. Schema-/Compilerstand und Quellenfingerprints werden
beim Laden validiert. Die Karten-IDs des Bündels müssen mit der Kartenliste
im aktuellen AI-Support-Szenario aus `@netgrid/runtime-data/card-support` übereinstimmen.
Der Loader verwendet für Capability-Semantik dieselbe
Ontologieprüfung wie die übrige Hint-Validierung, einschließlich Effekt,
Zielprofil und Strategiebindung. Ein fehlerhaftes Artefakt verlangt einen
Ursachenfix.

`AI_HINTS_BY_CARD` bietet eine schreibgeschützte Sicht auf die validierten
Hints. `createAiHintsByCard` liefert eine eigene Map für getrennte Kontexte.

Aktuelle Befehle aus [package.json](../../../package.json):

- `corepack pnpm generate:card-spec-ai-hints`: Artefakt schreiben.
- `corepack pnpm check:card-spec-ai-hints`: Reproduzierbarkeit / Drift prüfen.
- `corepack pnpm check:ai-hint-metadata-contracts`: Metadatenvertrag prüfen.

Runtime-Quellen werden nach fachlichem Zweck organisiert, nicht nach
historischen Release-, Batch-, Draft- oder Approval-Schnitten. Alte Snapshots
begründen keine Aufbewahrungspflicht. Es gibt keine zusätzliche normative
Runtime-Quelle `ai-card-hints-active.json` und keine Pflicht zur Erhaltung des
entfernten Snapshots `ai-card-hints-1.3.1.json`.

Der Compiler erhält bei `all_of` die bekannten Bedingungen jedes Teilglieds.
Die Engine prüft den aktuellen Mindestvorrat und bietet nur legale
Operationen an. Der direkte Creditgewinn bleibt über die bestehende
On-Play-Quote an `corp.economy` gebunden; die Verknüpfung erzeugt keinen
zusätzlichen Plan oder Choice-Resolver. Die native Transferregression prüft
auch eine Investment-Firm-Unterbrechung: Der vorher gewählte Economy-Step
behält Quelle, Executor und Route, während die gebundene Auswahl den Gewinn
auflöst. Der bereits ausgeführte Runnerverlust wird nicht wiederholt.

Der Austausch von Grip- oder installierten Karten gegen Credits bleibt eine
materielle Economy-Funktion. Die Projektion kennzeichnet den Ertrag als
dynamisch und erhält die betroffene Materialzone; sie erfindet keinen festen
kostenlosen Creditgewinn. `card-spec-ai-hint-material-exchange.test.ts` prüft
diese Familie gegen den kanonischen CardSpec-Compiler und das erzeugte Bündel.

Hint- und Doctrine-Daten unterstützen den zuständigen Planowner. Die aktuelle
Ability-, Kosten-, Ziel- und LegalAction-Bindung bleibt Aufgabe der Semantik
und der Engine; ein Hint allein zertifiziert keinen ausführbaren Step.

Beim Laden eines gehosteten Creditvorrats über Installation, Rez, Wertung oder
Zugbeginn bleibt eine deklarierte Zweckbindung als `restricted_credit`
erhalten. Die Lifecycle-Ladung erzeugt dadurch kein allgemeines Einkommen.
Die unabhängige persistente Nutzungsfunktion bezeichnet weiterhin ihren
Verwendungszweck, etwa `link`. Gemischte Karten behalten alle Funktionen;
eine zusätzliche Speicherfunktion darf den aktuellen Tracezweck nicht
verdecken. Der Compilerregressionstest variiert die Menge und vergleicht
denselben Ladeeffekt mit und ohne Zweckbindung.
Der Leser für Tagabbau-Vorräte konsumiert dieselbe ausdrückliche Einschränkung.
Anfangsfüllung und spätere Auffüllkapazität bleiben unabhängige Mengen;
Mengengleichheit bindet keinen zusätzlichen unbeschränkten Vorrat an diese Funktion.

Der Compiler projiziert unbedingten öffentlichen Creditgewinn zu Beginn des
Corp-Zugs als wiederholbares automatisches Einkommen. Bedingte Trigger werden
dabei nicht zu garantiertem Einkommen. Strategieannotationen bezeichnen die
Economy-Rolle; den finanzierten Installations-/Rezpfad und den begrenzten
Payback prüft weiterhin `corp.economy`.

Öffentliche installierte Breakerstärkeboni mit einer Counterbedingung am
begegneten ICE erhalten `icebreaker.strength_modifier` als Begegnungsfunktion.
Der Hint ersetzt die genaue kanonische Counterbedingung nicht: Der bestehende
Entwicklungsowner prüft sie zusammen mit einem realen Verbraucher. Der Bonus
ist weder unbedingte Stärke noch eine Senkung der ICE-Stärke; aktuelle
Engine-Begegnungsquotes bleiben führend.

`maintenanceEntryCreditReward` ist ein bedingter automatischer Gewinn aus dem
Punktebereich. Der Compiler kennt diese mechanische Familie, addiert sie aber
nicht zum garantierten Wertungsertrag oder Zugbeginneinkommen. Die erste
tatsächliche eigene Überlastung und die Gutschrift liegen beim gemeinsamen
Engineowner; dessen reale Ausführung aktualisiert das verfügbare Budget und
gegebenenfalls die anschließende Trace-Choice. Eine zusätzliche KI-Aktion oder
ein eigener Kartenresolver entsteht daraus nicht.

Post-Pass-Derez erhält auch für die den Run fortsetzende Variante eigene
Capability-Semantik. Eine Credit-/Wartungszahlung und ein Selbsttrash bleiben
verschiedene Kosten; keine dieser Varianten bekommt dadurch einen Run-Ende-
Effekt. Der konkrete LegalAction-Consumer bindet die kanonische Capability
und die aktuelle Zahlung statt entfernte Legacy-Payload-Aliasse vorauszusetzen.

Bei einer offenen ICE-Reserve aus Archives bindet der Effekt
`open_ice_reserve` seine Kartenmenge an die Kapazität. Die Vorbereitung
beim Werten verlangt die Wertungszone und kostet keine weitere Aktion.
Eine Vorbereitung per Aktion verwendet die Aktionszahl aus der CardSpec.
Nur eine installierte Quelle erlaubt das Installationsfenster unmittelbar
vor Abschluss des erfolgreichen Runs auf dieses Fort. Der Rabatt und das
Installationsfenster bleiben eigenständige Angaben.

Bei der Stack-Suche auf die Hand beschreibt `searchToGrip` sowohl im
Karteneffekt als auch an der einzelnen Fähigkeit, ob die Suche optional ist,
ob der Runner die Karte vorzeigen muss, ob er mischt und ob die Karte
installiert wird. Die Zielart allein beantwortet diese Fragen nicht.

Fortweite und nach dem Score einzeln gewählte ICE-Stärkeboni erhalten getrennte
Effektziele (`score.fort_ice_strength_modifier` beziehungsweise
`score.selected_ice_strength_modifier`). Die kombinierte kanonische
Stack-Suche mit kostenloser Programminstallation, Run und Rückgabe oder
Strafzahlung projiziert ihre genaue Stack-/Programm-Suchfunktion. Ihr
vorhandenes Zielprofil und die Engine-Fortsetzungen behalten den gesamten
Lifecycle; der Suchfakt zertifiziert keine dauerhafte Installation oder einen
erfolgreichen Run. Eine reine Heap-Rückholung erhält dadurch keinen Stackbezug.

`trash_fully_broken_passed_ice` projiziert ICE-Entfernung nach vollständigem
Break, die Zahlung des aktuellen Rezpreises und den Selbsttrash des Programms.
Die Installationskosten bleiben davon getrennt. Kosten, Ziel und Timing müssen
dem typisierten Vertrag entsprechen; abweichende Formen scheitern sichtbar.
Der feste Zielbezug `that_ice` erzeugt kein Auswahlprofil und keine zusätzliche
Strategieannotation. Die reale Entfernung bleibt an die aktuelle Engine-Quote
und den bestehenden begrenzten Central-Pressure-Parent gebunden.

`private_look` wird aus derselben typisierten Ability sowohl auf Kartenebene
als auch in der exakten Capability projiziert. Zone, Kartenzahl und Timing
bleiben gebunden; eine als Kosten geopferte Quelle ist endlich, eine dauerhaft
nutzbare Quelle wiederholbar. Der Action-Semantik-Join übernimmt nur die
gebundene Capability. Ungebundene HQ-/R&D-Information fällt damit unter den
bestehenden `runner.pressure_central`-Owner und dessen explizite Ablehnung
ohne Vor-Run-Step. Die korrekte Projektion belegt noch keinen strategisch
sinnvollen bezahlten Informationsschritt; dieser benötigt weiterhin eine
side-sichere Neuquote des anschließenden Zugriffs.

## Typisierte Recovery- und Spielkosten

`search_trash_to_grip` projiziert die kanonische Auswahl einer beliebigen
passenden Heap-Karte als `card_recovery` und `search`, mit dem ursprünglichen
Filter `program` oder `any_card`. Die Deckdiagnostik zählt beide Formen der
Heap-Rückgewinnung; der engere Top-Heap-Consumer erkennt weiterhin nur
`move_top_trash_to_grip`. Stack-Suche begründet keine Recovery. Diese Fakten
verändern weder Legalität noch die plan-, quellen- und versionsgebundene
Zielauswahl; unbekannte Effektformen scheitern sichtbar.

`hq_access_expose_all_installed_corp_cards` beschreibt einen HQ-Zugriff als
Auslöser für das Aufdecken installierter Corp-Karten. Daraus entstehen
`expose_info` und die entsprechenden Expose-Funktionssignale. Weder ein
vollständiger Blick in die HQ-Hand noch `hq_info` oder `access.hq_full_reveal`
gehören zu dieser Wirkung. Echte `private_look`-Fähigkeiten behalten ihre
eigene typisierte Zone und Informationsmenge.

Direktes `lifecycle.on_score.gain_credits` erzeugt aus der mechanischen Quelle
eine endliche Creditgutschrift mit `when_scored`-Timing und `score.credit_gain`.
Ein Agenda-Scoringeffekt beziehungsweise eine eigene Ability schließt die
Klassifizierung `no_ability_agenda` aus. Die kanonischen Corp-Facts erfassen
denselben unbedingten liquiden Ertrag auch für den bestehenden
Score-/Defense-Reservehorizont. Diese Gutschrift bezahlt keine vorangehenden
Advances. Bedingte Schwellen, Counterbanken und andere zusammengesetzte
Scoreeffekte begründen diesen Nachweis nicht; Nebenrisiken bleiben separat.

Tagprävention übernimmt Verbrauch und Zahlung getrennt aus
`tagPreventionSources.cost`. Nur `trash_source` und
`credit_and_trash_source` kennzeichnen die Quelle als endlich und erzeugen
die entsprechende Verbrauchsmechanik. Reine Credits, Tappen und der Verzicht
auf eine spätere Aktion opfern die Quelle nicht. Ein Creditmechanik-Fakt
entsteht nur bei tatsächlich positiven Creditkosten. Die Regression prüft
alle realen Quellen, das generierte Artefakt und den Verbrauchsconsumer der
Handentwicklung; ein korrekter Hint allein belegt weiterhin keinen
dominanten Installationsplan.

Die typisierte Aufgabe zweier installierter Connections projiziert den
Verbrauch der eigenen Ressourcen und den festen Bad-Publicity-Punkt als
getrennte Wirkungen. Das produktive Aktionsprofil übernimmt beide Fakten
für die aktuelle LegalAction. Auswahl, Kosten und Auflösung der konkreten
Connections bleiben an die Engine-Choice gebunden. Der öffentliche Nutzen
zertifiziert keine vollständige Publicity-Abschlussfolge.

`corp_archives_to_hq` beschreibt grundsätzlich Archives-Recovery. Die
ICE-Spezialisierung entsteht nur aus `filter.cardType: "ice"`, Offenlegung
nur aus `revealToRunner: true` und Double-Kosten nur aus den ausdrücklich
gebundenen zusätzlichen Spielaktionen. Off-Site Backups bleibt deshalb eine
private Recovery beliebiger Karten mit einer Aktion; Reclamation Project
behält seine ICE-Auswahl, Offenlegung und zwei Aktionen.

Das statische `costProfile.clicks` für Events und Operations enthält die
normale Spielaktion plus die mechanischen `additionalClicks` der
`on_play`-Ability beziehungsweise `corpUtility.playCost`. Die abschließende
Projektion der gedruckten Creditkosten darf zusätzliche Aktionen nicht
überschreiben. Subtypname und konkrete Karten-ID ersetzen diese Bindung nicht.
Die reale Compiler-/Artefaktregression prüft alle aktuellen Double-Spielkarten
und unabhängige Utility-Felder; die produktive Score-Recovery-Gegenprobe prüft
weiterhin Plan-, Action-, StateVersion- und Choice-Ownership.

## Zugriffstags und positionsabhängige Traces

Direktes `accessEffects.effects.add_tags` erzeugt eine Tagquelle mit
`on_access`-Timing auch ohne eingebetteten Trace oder Schaden. Der Compiler
behält Zugriffszonen, optionale Zahlung und Sichtbarkeit in der nativen
Engine-Semantik; die Funktionserkennung zertifiziert keine LegalAction.

`relativeIce.dynamicTraceSubroutines` projiziert öffentliche Trace-Tagquellen
mit dynamischer Subroutinenzahl. Der Hint setzt diese Zahl weder auf null noch
auf eine feste positive Anzahl: Nur die aktuelle Engine-Quote zählt die
gerezzten äußeren ICE. Der Tagbetrag je erfolgreichem Trace bleibt exakt
gebunden. Die echten generierten Hints erreichen Deckprofil und
Tag-Punish-Consumer; alleinstehendes Hunting Pack behält null Subroutinen.
Unbekannte Sichtbarkeit, Wirkung oder ungültige Beträge scheitern sichtbar.

## Handreset und Draw

Der zusammengesetzte Effekt `shuffle_grip_trash_and_stack_then_draw` erzeugt
die mechanischen Funktionen `setup.draw` und `zone.shuffle`. Damit zählt die
Deckstrategie seine Kopien als Draw-Funktion. Die Projektion macht daraus
keinen additiven Kartengewinn und keine gezielte Heap-Recovery; der bestehende
Compound-Capability-Vertrag und seine Informationsgrenze bleiben erhalten.

## Universelle Coverage und Stärkehilfe

`breaker.matches.kind === "any"` beschreibt universelle mechanische Coverage.
Es begründet keine Notfall-Markierung. `emergencyCoverage` wird bei solchen
Breakern aus einem bei Nutzung erzwungenen Runende abgeleitet; die zusätzliche
Nebenwirkung `ends_run_after_use` bleibt sichtbar. Zufall, Selbsttrash und
wirtschaftliche Tragfähigkeit werden getrennt bewertet. Krash liefert deshalb
reguläre universelle Coverage, Dropp dagegen keine normale Access-Coverage.

Eine positive ICE-Stärkereduktion einer Runnerkarte, ein kanonischer
Run-Stärkeboost oder ein ICE-schwächender Virus erzeugt die Supportrolle
`icebreaker_support`. Der jeweilige Sofort-, Run- oder Folge-Run-Horizont bleibt
im mechanischen Vertrag erhalten. Die Engine-Doktrin verbindet Support mit
Breakern und kompatibler erneuernder Economy. Eine erkannte Rolle allein
begründet noch keine Installation: Der Entwicklungsowner benötigt einen
zustandsgebundenen marginalen Nutzen. Regressionen prüfen sowohl die echten
generierten Hints im Standarddeck als auch Admission und tatsächlich gewählte
LegalAction. Selbst vorgegebene Rollen testen nur ihren jeweiligen Consumer.

## Runner-Counter und Ausstiegssperren

`runnerCounterEffects` erzeugt persistente Schadensfunktionen und die
Mechanik `run_start_counter_damage` ausschließlich bei einem typisierten
`runStart.kind: "damage"`. Start-of-turn-Tags, Creditverlust und reine
Counterentfernung sind keine Schadensquellen. Der Countervertrag besitzt
keine Run-Ende-Wirkung; `defense.corp_run_end_counter` stammt weiterhin aus
einer tatsächlichen scored-agenda-Wirkung. Beträge, Timing und Entfernung
bleiben getrennte mechanische Facts für die bestehenden Plan-Consumer.

`printedSubroutines.run_duration_cannot_jack_out` projiziert einen
`run_lock` für den Runpfad im Encounter und die Funktionen
`corp_ice.jack_out_lock`/`run.lock`. Die Taktikprojektion bewahrt die
mechanisch belegten Sperrfunktionen. Eine Ausstiegssperre beendet den Run
nicht selbst und ersetzt keine Tracewirkung. Reale Kartenprofile und native
Engine-Checkpoints prüfen die Projektion, den bestehenden Defense-/Window-
Owner, LegalAction-Bindung und deterministisches Replay.

## Corp-Ökonomie mit begrenztem Pool und eigenem Schutzverlust

`gain_temporary_corp_run_credits` beschreibt ausschließlich den endlichen,
öffentlichen Corp-Pool für Kosten im aktuellen Run und dessen Entfernung am
Runende. Er erzeugt keine frei verfügbare dauerhafte Liquidität.
`trash_own_rezzed_ice_for_credits` projiziert sowohl den festen Creditgewinn
als auch den Verlust der gewählten eigenen gerezzten ICE. Der Economy-Owner
benötigt weiterhin eine aktuelle Engine-Quote und bewertet den Schutzverlust;
die mechanische Funktion allein erzwingt weder Installation noch Verkauf.

Der typisierte Ability-Preis `corp_random_discard_hq` wird als zufälliger
eigener HQ-Verlust mit dem Timing der Ability projiziert, auch in deren
Capability-Semantik. Er ist keine gegnerische Abwurfpressure. Ungültige
Beträge, Empfänger, Ziele, Sichtbarkeit oder Pool-Dauer scheitern sichtbar.
Reale generierte Profile und native Engine-Prüfungen verbinden Producer,
bestehenden Funding-/Liquidation-Owner und tatsächliche LegalActions.

## Exakt gebundene variable Aktionskosten

`actions/action-cost-timing.ts` behandelt einen vollständig gebundenen
`printed_play_cost`-X-Vertrag als dieselbe bereits normalisierte Credit-Zahlung.
Gewähltes X, Unter-/Obergrenze, Credits je Einheit und Gesamtzahlung müssen
konsistent sein; diese Metadaten sind dann keine ungeklärten Zusatzkosten.
Offene oder widersprüchliche Variablen und nicht monetäre Kosten bleiben
ausdrücklich erhalten. Der fachliche Owner bewertet weiterhin Ziel, Dauer,
Reserve und Nutzen; die Kostenprojektion trifft keine Kartenentscheidung.

## Aktiviertes Recycling gescorter Agenden

`scoredAgenda.shuffle_hq_archives_into_rd_then_draw` projiziert das spätere,
wiederholbare Recycling und Nachziehen als `scored_activated`, einschließlich
`score.scored_agenda_action`. Der Score allein mischt und zieht keine Karten;
die bestehende Engine-Aktion und der zuständige Plan bleiben erforderlich.
Automatische Score-Erträge wie `gain_credits_on_score` behalten dagegen ihr
Timing `when_scored`. Der Compiler leitet diese Grenze aus dem typisierten
Mechanismus ab, unabhängig von Kartentitel und Identität.

## Erzwungener Corporation-Draw durch Runner-Viren

`virusCounter.startOfCorpTurn.draw_extra_cards_per_counter` projiziert einen
wiederholbaren, counterabhängigen Karteneffekt für die Corporation. Der
positive Betrag je Counter und das Zugbeginn-Timing bleiben erhalten; die
gezogenen Karten selbst bleiben hinter der Informationsgrenze. Die Wirkung
ist kein Draw- oder Suchgewinn des Runners. Der Entwicklungsowner erkennt
sie als Druck-Unterstützung und behält seine normalen Kosten-, MU-, Reserve-
und Dringlichkeitsprüfungen. Ein expliziter R&D-Strategieanker liegt bei der
kanonischen Kartenannotation; der Compiler erfindet ihn nicht aus dem Namen.
Bereits vorhandener erfolgreicher-Run-Counteraufbau und Purge-Tax bleiben die
Run-Verbraucher. Der Hint garantiert weder künftige Runs noch einen Deckout.

## Öffentliche Bad-Publicity-Effekte

Der generische Ability-Übersetzer erhält `add_bad_publicity` mit positiver
ganzzahliger Menge und öffentlicher Sichtbarkeit als endlichen Corp-Effekt
`bad_publicity_pressure` samt `corp.bad_publicity_pressure`-Funktionssignal.
Ungültige Mengen oder nicht öffentliche Varianten scheitern sichtbar.
Eigener Schaden bleibt ein getrennter Effekt und wird nicht zum Nutzen der
Aktion umgedeutet. Die produktiven Karten-/Aktionsprofile konsumieren diese
Fakten; daraus folgt weder ein garantierter sofortiger Abschluss noch eine
zusätzliche Auswahlbehörde. Bedingte Runfolgen und mehrzügiger Virenaufbau
benötigen weiterhin ihren eigenen vollständig gebundenen Bedarf und Payoff.

## Formatabhängige Unique-Eigenschaften

`engine.unique.onlyInFormats` bleibt im statischen Hint als erforderliche
Engine-Mechanik erkennbar. Daraus entstehen keine unbedingten `unique`- oder
Kartenart-Rollen. Die tatsächlich aktive Unique-Eigenschaft stammt aus der
Engine-Projektion für das aktuelle Matchformat. Gedrucktes, unbedingtes
Unique behält seine vorhandene Hint-Semantik; der Compiler benötigt dafür
keine Kartennamen oder Listen einzelner Karten.
