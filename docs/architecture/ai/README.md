# AI-Architektur

Stand 31.12.2026

Diese Karte führt vom aktuellen Entscheidungspfad und Planowner zu Code und
maßgeblichem Vertrag. Implementierungsprozesse und historische Reviewstände
werden nicht als zweite Steuerungsschicht gepflegt; Git hält die Historie.

Für Spieler erklärt [How the AI makes decisions](../../wiki/How-the-AI-makes-decisions.md) das Planen mit begrenzten Informationen am Beispiel eines Runs. Für Änderungen am Code gelten die folgenden Verträge.

## Welche Quelle beantwortet welche Frage?

| Frage / zentrale Regel                                                         | Maßgebliche Definition                                                                                                                                                                 |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Warum Plan-first, welche Schicht hat welche Autorität?                         | [Zielbild](target-architecture.md)                                                                                                                                                     |
| Wie wird eine Änderung vorbereitet und belegt?                                 | [Änderungskompass](change-compass.md), Prüftiefe in [packages/ai/AGENTS.md](../../../packages/ai/AGENTS.md)                                                                            |
| Was ist die reale Modul-API, wie leben Instanzen und Parent-/Need-Beziehungen? | [Gemeinsamer Planvertrag](planning-architecture.md)                                                                                                                                    |
| Welche Action darf ein aktueller Step ausführen; wann ist EndTurn zulässig?    | [Planvertrag: Eingabe-/Ausgabegrenze](planning-architecture.md#5-eingabe--und-ausgabegrenze), [EndTurn](planning-architecture.md#17-endturn-vertrag)                                   |
| Wie werden Zuglinien, Claims und Unsicherheit bewertet?                        | [Zug-/Kampagnenvertrag](turn-campaign-planner.md)                                                                                                                                      |
| Wann genügt ein ICE für einen Agendaweg; wie wird HQ-Risiko verglichen?        | [Corp-Agenda-Risikoprojektion](corp-agenda-risk-projection.md): Engine-Fakten, Defense-Bewertung, finanzierte Scorewege und vorsorgliche Sicherung vor vollständiger Scorefinanzierung |
| Wo entstehen hohe KI-Laufzeiten; welche Optimierungen sind belegt?             | [Laufzeit und Optimierungsansätze](corp-agenda-risk-projection.md#laufzeit-und-optimierungsansätze): Input, Trace-Doppelarbeit, Engine-Faktenframe, Registryabfragen und UI-Pacing     |
| Wann bleibt ein Zugcommitment bestehen, wann wird neu geplant?                 | [Revalidierung](turn-campaign-planner.md#8-revalidierung-und-neuplanung)                                                                                                               |
| Welche Strategie trägt die eigene Liste und welche Teile beherrscht der Bot? | [First Blood](../deck-library/first-blood/first-blood.md) · Deckanalyse, Nutzung und Grenzen der Nachweise |
| Was können die Corp-Bots heute und wie soll Maestro entscheiden? | [Projekt Meister](projekt-meister.md) · [Umsetzungsplan](projekt-meister.md#umsetzungsplan-für-maestro), [Aufgaben der zehn Planmodule](projekt-meister.md#aufgaben-der-zehn-planmodule), [Bestandsaufnahme](projekt-meister.md#bestandsaufnahme-der-zehn-module), [Hand und Agenden](projekt-meister.md#einzelabnahme-von-hand-und-agenden), [Wirtschaft](projekt-meister.md#einzelabnahme-der-wirtschaft), [Wertung](projekt-meister.md#einzelabnahme-der-wertung), [Verteidigung](projekt-meister.md#einzelabnahme-der-verteidigung), [Wertungsfort](projekt-meister.md#einzelabnahme-des-wertungsforts), [Fallen und Bluff](projekt-meister.md#einzelabnahme-von-fallen-und-bluff), [Bestrafung planen](projekt-meister.md#einzelabnahme-der-bestrafungsplanung), [Bestrafung ausführen](projekt-meister.md#einzelabnahme-der-bestrafungsausführung), [Virusdruck](projekt-meister.md#einzelabnahme-des-virusdrucks), [Zugabschluss](projekt-meister.md#einzelabnahme-des-zugabschlusses), [gemeinsame Abnahme](projekt-meister.md#gemeinsame-abnahme-aller-zehn-module), [Abnahmeergebnis](projekt-meister.md#ergebnis-der-gemeinsamen-abnahme), [Rechenzeit der Planprüfung](projekt-meister.md#rechenzeit-der-planprüfung), [Nachprüfung der vier Übergaben](projekt-meister.md#nachprüfung-der-vier-übergaben), [Korridor-Gegenprobe](projekt-meister.md#gemeinsame-gegenprobe-zum-korridor), [Wertung nach freiem Einkommen](projekt-meister.md#sofortige-wertung-nach-freiem-einkommen), [beschleunigte Wertung aus HQ](projekt-meister.md#beschleunigung-beim-behalten-der-agenda), [Rez für 17 Credits vor HQ](projekt-meister.md#alle-credits-für-den-schutz-von-hq), [Verfügbarkeit und Auszahlung der BBS-Flüsterkampagne](projekt-meister.md#bbs-flüsterkampagne-nach-den-drei-korrekturen), [verbindliches Zielbild](projekt-meister.md#verbindliches-zielbild-für-maestro) · [Vergleichsstand und Messungen](projekt-meister.md#vergleichsstand-und-messungen-für-maestro), [Fortbau und freie Fortsetzung](projekt-meister.md#fortbau-und-freie-fortsetzung-in-etappe-2), [Suchvergleich und Risikoprobe](projekt-meister.md#suchverfahren-und-risikoprobe-in-etappe-3), [Auswahl und Nachmessung vor Etappe 4](projekt-meister.md#wahl-zwischen-besseren-agendaeinbauten), [eingeplante und tatsächliche Abwehr](projekt-meister.md#eingeplante-und-tatsächliche-abwehr-in-etappe-4), [Gegenproben in weiteren Deckfamilien](projekt-meister.md#gegenproben-in-weiteren-deckfamilien-in-etappe-5), [pausierte Schlussprüfung](projekt-meister.md#vorbereitung-der-schlussprüfung-in-etappe-6) und [geprüfte Spielentscheidungen](projekt-meister.md#aktuelle-stellungsprüfungen) |
| Was lässt sich aus beobachteten Karten und ausgelassenen Angriffen ableiten? | [Projekt Enemy](projekt-enemy.md) · Geplante Vorhersagen für Fortangriffe und Tag-Schaden, Abgrenzung zu First Blood und Meister |
| Welche Fachentscheidung gehört zu welchem Owner?                               | [Runner-](runner-plan-contracts.md) und [Corp-Planverträge](corp-plan-contracts.md), Codekarte unten                                                                                   |
| Welche Fähigkeiten sind offen oder nur begrenzt abgenommen?                    | [Implementierungsgrenzen](planning-architecture.md#2-implementierungsstand-und-offene-grenzen), [Capability-Review](hidden-node-capability-review.md)                                  |
| Woher kommen Hints und ihre Metadaten?                                         | [Hint-Vertrag](hint-architecture.md)                                                                                                                                                   |
| Was bedeuten Taktiksignale und Strategiekomposition?                           | [Strategiereferenz](strategy-signals-guide.md)                                                                                                                                         |
| Welche übertragbaren Entscheidungsmuster lehren die menschlichen Partien?      | [Fachliche Spielmuster](play-strength-patterns.md): Begriffe, beobachtete Unterschiede, Owner und Prüfkriterien; keine zusätzliche Entscheidungsschicht                                |
| Welche Informationen darf die KI konsumieren?                                  | [Controllervertrag](controller-contract.md) und [Zielbild: Sicherheitsgrenzen](target-architecture.md#sicherheitsgrenzen)                                                              |
| Was darf Diagnose speichern und anzeigen?                                      | [Trace-Vertrag](decision-trace-contract.md); Plannerinhalte in [Zugplan-Diagnostik](turn-campaign-planner.md#12-diagnostik)                                                            |

## Aktueller Aufrufpfad

Das aktuelle Matchformat und seine Regelrevision stammen für den
`RulesContext` aus der Engine-PlayerView. Die Formatpräferenz des Deckentwurfs
ist keine Regelautorität. Die Bindung ist Teil des Kontext-Fingerprints.
Der [Formatvertrag](../deck-library/format-validation.md) beschreibt diese
Grenze sowie die Auswahl gültiger Standardlisten für automatische KI-Decks.
Die verpflichtende Unique-Bereinigung verwenden Runner Development und Corp
Hand als gebundenen Choice-Schritt. Gemeinsame Fakten in
`actions/unique-cleanup-facts.ts` lesen nur aktuelle eigene Instanzen und
angebotene Optionen; der Executor reicht deren aktuelle LegalAction ein.

Gespeicherte Testpositionen tragen ebenfalls Format und Regelrevision.
Aktuelle Zustandsprüfsummen und Planning-Fingerprints werden aus diesen
gebundenen Positionen erzeugt. Der Wert `controlled_current_rules_position`
in `testModel.kind` kennzeichnet entsprechend zurückgesetzte Fixtures:
Native Fortsetzungen beginnen an dieser Position. Ihre unveränderte
Quellprovenienz und `sourceStateHashes` belegen die ursprüngliche Quelle;
der ursprüngliche Ereignispräfix ist kein Replay der aktuellen Testposition.

1. [index.ts](../../../packages/ai/src/index.ts) exportiert die öffentliche
   AI-Fassade. [ai-live-runtime-composition.ts](../../../packages/ai/src/runtime/ai-live-runtime-composition.ts)
   verdrahtet ihre Abhängigkeiten über die bestehenden Composition-Dateien.
2. `chooseAiAction` verteilt über `chooseAiActionFromSides` an
   `chooseCorpAction` / `chooseRunnerAction` in
   [ai-action-entrypoints.ts](../../../packages/ai/src/runtime/ai-action-entrypoints.ts).
   Beide rufen dieselbe injizierte `chooseSemanticRuntimeAction` auf.
3. [semantic-runtime-decision-context.ts](../../../packages/ai/src/runtime/semantic-runtime-decision-context.ts)
   öffnet den entscheidungslokalen Cache und ruft `choosePlanFirstLiveAction`.
4. [plan-first-live-runtime.ts](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
   koordiniert Semantik, Planregistrierung, Scheduler und Zugplanung.
   [Runner-Kontext](../../../packages/ai/src/runtime/plan-first/runner.ts)
   und [Corp-Kontext](../../../packages/ai/src/runtime/plan-first/corp.ts)
   verbinden die jeweiligen Fachsignale. Für den Runner sind
   [Bedarf und Ressourcen](../../../packages/ai/src/runtime/plan-first/runner-domain.ts)
   sowie [Aktionszuständigkeiten](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts)
   getrennt. [Engine-Fenster](../../../packages/ai/src/runtime/plan-first/windows.ts)
   und [Ausgabe der Entscheidung](../../../packages/ai/src/runtime/plan-first/decision.ts)
   übernehmen die gebundene Auswahl.
5. [runPlanScheduler](../../../packages/ai/src/plans/plan-scheduler.ts) verbindet
   Discovery, Reconciliation, Assessment und aktuelle Routen. Der normale
   Planpfad läuft anschließend durch den side-spezifischen TurnPlanner und
   die Commitment-/Rematerialisierungsbindung. Der
   [Ablaufvertrag](planning-architecture.md#10-aktueller-scheduler--und-runtime-ablauf)
   benennt diese Reihenfolge; die [Plannerkarte](turn-campaign-planner.md#implementierungskarte)
   verlinkt die Details.
6. Gebundene Choices vervollständigen ausschließlich den ausgewählten Step;
   die Engine revalidiert und vollzieht die Action. Portfolio-/Commitment-
   Persistenz liegt beim Runtime-/Serveranschluss. Simulation verwendet
   denselben Plan-first-Einstieg.

Der Scheduler reconciliert den Lebenszyklus einmal und bindet anschließend
die Executorrolle. Der TurnPlanner bewertet die gebundene Rolle mit ihren
offenen Needs und bereitet die aktuellen Routen und den LegalAction-Fingerprint
einmal für diesen Frame vor. Ist der Commitment-Schritt exakt revalidiert
und steht kein stärkerer harter Interrupt eines anderen Roots an, genügt
die Zulassungsprüfung für diesen Schritt. Eine vollständige Restsuche
bleibt für Neuplanung und die Auswertung von Beobachtungsgrenzen verfügbar.
Der Greedy-Vergleich läuft im expliziten Vergleichsmodus.

Der Runner bereitet Rig-Demand aus Coverage-Fakten, geprüften Suchoptionen
und bei Bedarf den bestätigten Bedarfen der zuständigen Pläne vor. Die
vollständigen Owner-Signale entstehen einmal für den endgültigen Frame.
Handkarten behalten ihre Sicht- und LegalAction-Bindungen zwischen den
Bewertungen. Runziele verwenden die Economy Posture desselben Frames.
Ändern sich relevante Ressourcenfakten durch die Rig-Projektion, werden
Economy und Runziele erneut bewertet.

Die Runbewertung trennt [Weg und Umleitung](../../../packages/ai/src/run-target/path.ts),
[Zugriff und installierte Effekte](../../../packages/ai/src/run-target/payoffs.ts)
sowie [Reserve, Finanzierungsbedarf und Empfehlung](../../../packages/ai/src/run-target/assessment.ts).
Diese Module bewerten die vorgegebene Route. Die Planwahl bleibt beim Scheduler
und der Zugplanung.

Für ein bereits gebundenes Such-, Installations- oder Funding-Angebot liefert
`quoteRunnerRunTarget` im [Run-Evaluator](../../../packages/ai/src/runner-run-target-evaluation.ts)
die Bewertung genau einer aktuellen `runActionId × targetServerId`-Route
mit der Economy desselben projizierten Frames. Die Quote erzeugt keine
Action und überträgt keine Planentscheidung an Coverage. Nur wenn die
Funding-Zulassung konkurrierende direkt ausführbare Runs vergleichen muss,
wertet `fundingTargets()` die übrigen Routen einmal verzögert aus.

Neutrale Fakten haben gemeinsame Produzenten: [Runner-Economy-Fakten](../../../packages/ai/src/run-analysis/runner-visible-economy-facts.ts)
für sichtbare Remote-Bedrohung, Reservephase und Universalbreaker-Risiko,
[sichtbare Run-Credit-Pools](../../../packages/ai/src/runtime/visible-run-credit-facts.ts)
und [Kandidatenfakten](../../../packages/ai/src/actions/action-candidate-facts.ts)
für ausgewählte Ziele und exakt zertifizierte Basiskredite. Strategische
Prioritäten, zweckgebundene Ressourcenquotes und die Vereinigung aller
möglichen Ziele eines Plans bleiben getrennte Fachverträge.

Dateinamen wie `*-shadow.ts` oder `*-cutover.ts` sind bestehende technische
Namen. Die normale Live-Runtime verwendet für beide Seiten den Modus
`cutover`. `legacy_compare` ist ausdrücklich angeforderte Vergleichslogik
und kein stiller Fehlerpfad. Die Composition-Kette wird hier dokumentiert;
ihre Extraktion oder Zusammenlegung ist keine erledigte Änderung.

### Installierte Karten im Archiv

In der Spieleransicht, der Runner-Fortsetzung und der privaten Corp-Brettprojektion
enthält `root` beim Archiv die für die jeweilige Seite sichtbare Ablage.
Die Engine liefert installierte Karten separat in `archivesInstalledRoot`.
Ohne Installation entfällt dieses Feld. Verdeckte Positionen behalten für den
Runner ihre anonymen Kennungen. Für alle anderen Forts enthält `root` die
installierten Karten.

Die [gemeinsamen Leser](../../../packages/ai/src/runtime/visible-server-cards.ts)
trennen Runpfad und aktive Quellen von der allgemeinen Kartensuche. Beim Zugriff
auf das Archiv können sowohl Ablage als auch installierte Karten relevant sein.
Die Anzahl der Abwürfe und bekannte Agenden in der Ablage bleiben getrennt.

## Planowner und Implementierungen

Defense bewertet sichtbare Agendaexposition und unmodellierte
Zugriffsrisiken aus typisierten Merkmalen. Score konsumiert den
Routenstatus und die exakt gebundene Zielart. Der Runner-Run-Owner
liefert eine fachliche Fensterbindung für seine aktuellen Aktionen.
Die zugehörigen Evidence-Codes erläutern diese Entscheidungen.

Die folgenden 25 Module werden durch `currentRunnerPlanModules` und
`currentCorpPlanModules` in der Live-Runtime zusammengestellt. Core- und
Tactical-Factories liefern die fachlichen Module, pro Side kommt ein
Completion-Modul hinzu. Diese Registrierung belegt Zuständigkeit, keine
vollständige Abdeckung aller denkbaren Kartenfolgen.

| Registrierter Owner               | Implementierung von Discovery, Assessment und Materialisierung                                                              | Fachvertrag                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `runner.shell_traders_pipeline`   | [createRunnerShellTradersPipelineModule](../../../packages/ai/src/runner/shell-traders/shell-traders-plan-module.ts)        | [Runner §13](runner-plan-contracts.md#13-runnershell_traders_pipeline)                               |
| `runner.resource_lifecycle`       | [createRunnerResourceLifecycleModule](../../../packages/ai/src/runner/resource-lifecycle/resource-lifecycle-plan-module.ts) | [Runner §12](runner-plan-contracts.md#12-runnerresource_lifecycle)                                   |
| `runner.score_installed_agenda`   | [createRunnerInstalledAgendaScoreModule](../../../packages/ai/src/runner/installed-agenda/installed-agenda-plan-module.ts)  | [Runner §14](runner-plan-contracts.md#14-runnerscore_installed_agenda-und-runnersecure_terminal_win) |
| `runner.recurring_economy`        | [createRunnerRecurringEconomyModule](../../../packages/ai/src/runner/recurring-economy/recurring-economy-plan-module.ts)    | [Runner §11](runner-plan-contracts.md#11-runnercredit_bank-und-runnerrecurring_economy)              |
| `runner.credit_bank`              | [createRunnerCreditBankModule](../../../packages/ai/src/runner/credit-bank/credit-bank-plan-module.ts)                      | [Runner §11](runner-plan-contracts.md#11-runnercredit_bank-und-runnerrecurring_economy)              |
| `runner.economy`                  | [createRunnerEconomyModule](../../../packages/ai/src/runner/economy/economy-plan-module.ts)                                 | [Runner §6](runner-plan-contracts.md#6-runnereconomy)                                                |
| `runner.rig_and_coverage`         | [createRunnerCoverageModule](../../../packages/ai/src/runner/rig-coverage/coverage-plan-module.ts)                          | [Runner §4](runner-plan-contracts.md#4-runnerrig_and_coverage)                                       |
| `runner.defense_and_recovery`     | [createRunnerDefenseModule](../../../packages/ai/src/runner/defense-recovery/defense-plan-module.ts)                        | [Runner §7](runner-plan-contracts.md#7-runnerdefense_and_recovery)                                   |
| `runner.secure_terminal_win`      | [createRunnerTerminalWinModule](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)                   | [Runner §14](runner-plan-contracts.md#14-runnerscore_installed_agenda-und-runnersecure_terminal_win) |
| `runner.expose_information`       | [createRunnerExposeInformationModule](../../../packages/ai/src/runner/expose-information/expose-information-plan-module.ts) | [Runner §9](runner-plan-contracts.md#9-runnerexpose_information)                                     |
| `runner.pressure_central`         | [centralPressureModule](../../../packages/ai/src/runner/central-pressure/central-pressure-plan-module.ts)                   | [Runner §2](runner-plan-contracts.md#2-runnerpressure_central)                                       |
| `runner.contest_remote`           | [remoteContestModule](../../../packages/ai/src/runner/remote-contest/remote-contest-plan-module.ts)                         | [Runner §3](runner-plan-contracts.md#3-runnercontest_remote)                                         |
| `runner.develop_board_and_hand`   | [developmentModule](../../../packages/ai/src/runner/hand-development/development-plan-module.ts)                            | [Runner §5](runner-plan-contracts.md#5-runnerdevelop_board_and_hand)                                 |
| `runner.convert_run_window`       | [runWindowModule](../../../packages/ai/src/runner/run-window/run-window-plan-module.ts)                                     | [Runner §8](runner-plan-contracts.md#8-runnerconvert_run_window)                                     |
| `runner.complete_turn`            | [createTurnCompletionPlanModule](../../../packages/ai/src/plans/turn-completion-plan-module.ts)                             | [EndTurn](planning-architecture.md#17-endturn-vertrag)                                               |
| `corp.score_agenda`               | [scoreModule](../../../packages/ai/src/corp/score/score-plan-module.ts)                                                     | [Corp §2](corp-plan-contracts.md#2-corpscore_agenda)                                                 |
| `corp.establish_scoring_remote`   | [remoteModule](../../../packages/ai/src/corp/scoring-remote/scoring-remote-plan-module.ts)                                  | [Corp §3](corp-plan-contracts.md#3-corpestablish_scoring_remote)                                     |
| `corp.defend_servers`             | [defenseModule](../../../packages/ai/src/corp/defense/defense-plan-module.ts)                                               | [Corp §4](corp-plan-contracts.md#4-corpdefend_servers)                                               |
| `corp.economy`                    | [economyModule](../../../packages/ai/src/corp/economy/economy-plan-module.ts)                                               | [Corp §6](corp-plan-contracts.md#6-corpeconomy)                                                      |
| `corp.respond_to_virus_pressure`  | [createCorpVirusPressureModule](../../../packages/ai/src/corp/virus-pressure/virus-pressure-plan-module.ts)                 | [Corp §5](corp-plan-contracts.md#5-corprespond_to_virus_pressure)                                    |
| `corp.punish_campaign`            | [punishCampaignModule](../../../packages/ai/src/corp/punish/punish-campaign-plan-module.ts)                                 | [Corp §7](corp-plan-contracts.md#7-corppunish_campaign)                                              |
| `corp.execute_punish_sequence`    | [punishSequenceModule](../../../packages/ai/src/corp/punish/punish-sequence-plan-module.ts)                                 | [Corp §8](corp-plan-contracts.md#8-corpexecute_punish_sequence)                                      |
| `corp.ambush_and_bluff`           | [ambushModule](../../../packages/ai/src/corp/ambush/ambush-plan-module.ts)                                                  | [Corp §9](corp-plan-contracts.md#9-corpambush_and_bluff)                                             |
| `corp.hand_and_agenda_management` | [handModule](../../../packages/ai/src/corp/hand-management/hand-management-plan-module.ts)                                  | [Corp §10](corp-plan-contracts.md#10-corphand_and_agenda_management)                                 |
| `corp.complete_turn`              | [createTurnCompletionPlanModule](../../../packages/ai/src/plans/turn-completion-plan-module.ts)                             | [EndTurn](planning-architecture.md#17-endturn-vertrag)                                               |

Die Faktenproduzenten sind in `runnerContext` / `corpContext` der
[Live-Runtime](../../../packages/ai/src/runtime/plan-first/) verdrahtet. Beispielsweise liefert `runnerCreditBankSignals` den Bankbedarf,
`accessCommitmentForEvaluation` die typisierte Access-Bindung und
`corpScoreProjectNeedsProtectionMaturity` den Schutzbedarf eines Scoreprojekts.
Eine Änderung am Owner verfolgt Fact-Erzeugung, Modul, Disposition und gebundene
Fortsetzung. Für `runner.credit_bank` liegen diese Teile gemeinsam im
[Bank-Owner](../../../packages/ai/src/runner/credit-bank/credit-bank-plan-module.ts);
Vertrag, Dienste und Grenzen stehen in [Runner §11](runner-plan-contracts.md#11-runnercredit_bank-und-runnerrecurring_economy).
Auch [wiederkehrende Economy](../../../packages/ai/src/runner/recurring-economy/recurring-economy-plan-module.ts)
bündelt Signale, Investmentbewertung, Dispositionen und Runzurückstellung im
Owner-Verzeichnis. Der [Ressourcenlebenszyklus](../../../packages/ai/src/runner/resource-lifecycle/resource-lifecycle-plan-module.ts)
bündelt Halten/Verlassen, Quellen- und Zahlungsbindung sowie seinen konkreten
Finanzierungsbedarf. Die gemeinsamen [Finanzierungsverträge](../../../packages/ai/src/plans/runner-funding-contracts.ts)
liegen außerhalb der Core-Registry. Ebenso bündeln
[installierte Agenda-Konversion](../../../packages/ai/src/runner/installed-agenda/installed-agenda-plan-module.ts),
[unmittelbare Siege](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
und [Informationsentscheidungen](../../../packages/ai/src/runner/expose-information/expose-information-plan-module.ts)
ihre fachlichen Pfade in eigenen Verzeichnissen. Beim Informationsowner gehören
auch Erinnerung und installierte Karten-Choices dazu. Gemeinsame taktische
Planstandards liegen in [runner-tactical-module-support.ts](../../../packages/ai/src/plans/runner-tactical-module-support.ts).
Auch Defense und Run-Window bündeln ihre Fachlogik in eigenen Verzeichnissen;
die jeweiligen Fachverträge verlinken Signalbildung, Bewertung und Bindungen.

Auch Shell-Traders-Pipeline, Corp-Virusdruck, Runner-Abwehr, Runner-Economy
und Rig/Coverage besitzen vertikale Implementierungen unter `runner/` bzw.
`corp/virus-pressure/`; die Ownerkarte verlinkt ihre Factories, die jeweiligen
Fachverträge benennen Signale, Bindungen und Dienste. Die Runner-Core-Datei
enthält die Registrierung ihrer acht Module; ihre Domänentypen liegen in
`plans/runner-core-plan-contracts.ts`.
Geteilte taktische Standards, Funding- und Entwicklungskriterien sowie
Run-Payoff-Fakten sind von den Registries getrennt. Die gemeinsame Live-Runtime
komponiert die Daten und Dienste und koordiniert weiterhin planübergreifende
Ausschlüsse. Das ist eine Quellcodestruktur innerhalb von `@netgrid/ai`, keine
Aufteilung in separat geladene Laufzeitbibliotheken.

Auch Punish-Kampagne und -Ausführung, Corp-Handmanagement, Runner-Entwicklung
und Corp-Economy sind vertikal gebündelt. Die beiden Punish-Owner teilen
`corp/punish/`; die übrigen liegen in `corp/hand-management/`,
`runner/hand-development/` und `corp/economy/`. Ihre Fachverträge beschreiben
Signalbildung, Discovery, Routen und Choice-Bindungen. Keiner dieser Owner
importiert die Core-/Tactical-Registries oder die Live-Runtime zurück.
Geteilte Domänentypen, Score-/Defense-Fundingverträge und sichtbare
Action-Fakten liegen außerhalb der Registries. Es bleiben dieselben 25
registrierten Planmodule und dieselbe gemeinsame Runtime-Bibliothek.

Ambush, Central Pressure, Remote Contest, Scoring Remote und Score besitzen
nun ebenfalls vertikale Owner unter `corp/ambush/`, `runner/central-pressure/`,
`runner/remote-contest/`, `corp/scoring-remote/` und `corp/score/`. Ihre
Fachverträge verlinken die Signalbildung, Finanzierung, Projektion und gebundene
Choice-Ausführung. Gemeinsame Run-Funding-/Routen-/Vorbereitungsdienste liegen
unter `run-analysis/`; Defense behält globale Allokation und Schutzrouten.
Alle 23 fachlichen Owner sind vertikal gebündelt. Defense liegt unter
`corp/defense/`, die Konversion laufender Runs unter `runner/run-window/`.
Die beiden bereits separaten Turn-Completion-Module bleiben unverändert.
Die Live-Runtime komponiert Owner und Dienste, koordiniert übergreifende
Dispositionen und verbindet Scheduler, TurnPlanner, Engine-Fenster und Diagnose.
Die Owner importieren weder diese Dispatcher noch ihre Planregistries zurück.

Die fachlichen Dispositionsregeln für optionale Program-Trash-Installationen
liegen bei [Handentwicklung](../../../packages/ai/src/runner/hand-development/development-install-dispositions.ts),
Coverage-Kopien und Draw-Phasen bei [Coverage](../../../packages/ai/src/runner/rig-coverage/coverage-dispositions.ts),
Run-Sicherheit und bestätigte Draw-Steuern bei [Defense](../../../packages/ai/src/runner/defense-recovery/defense-dispositions.ts).
[Remote Contest](../../../packages/ai/src/runner/remote-contest/remote-contest-dispositions.ts)
und [Central Pressure](../../../packages/ai/src/runner/central-pressure/central-pressure-dispositions.ts)
klassifizieren ihre übrigen Run-Angebote selbst. Die Runtime reicht dazu
aktuelle Fakten und bereits gebundene fremde Owner ein und führt die
Ergebnisse in unveränderter Reihenfolge zusammen.

Eine aktuell erreichbare und positiv bewertete Suchvorbereitung von Central
Pressure oder Remote Contest bleibt bei diesem Owner. Eine andere,
nicht passende Coverage-Suchlinie oder allgemeine Handentwicklung darf
dasselbe Angebot nicht pauschal als ungebundene Suche sperren. Die native
Regression `meta-939-terminal-bypass-search.native.test.ts` prüft Mantis,
Inside Job und den wirklichen Remote-Run einschließlich der zu kurzen und
nicht mehr verfügbaren Gegenfälle.

Die Präventionsbewertung unter demselben Run-Owner erhält auch die wirksame
Teilschadensreduktion noch tödlicher Alternativen. Der auf null begrenzte
Handwert darf diese Wirkung nicht verdecken. Der native R&D-Mehrzugriff in
`private-rd-order.native.test.ts` prüft die ganze Folge mit zwei realen
Präventionsquellen und deren Verbrauch; eine erste Teilreduktion behauptet
noch keine sichere Hand. Der fachliche Zugriff-/Präventionsvertrag bleibt
in der verlinkten Runner-Definition.

Der Run-Window-Owner prüft die Zahlungsfortsetzung in
[run-window-cost-offers.ts](../../../packages/ai/src/runner/run-window/run-window-cost-offers.ts)
gegen die vorhandene ursprüngliche Root-/Executor-Kette. Die native
Chiba-/Rent-I-Con-Regression in
`meta-555-development-search-payment.test.ts` ergänzt Fenster-, Action- und
Versionsbindung um fehlende Owner. Die zugehörigen direkten Regelnfenster
behalten ihren ausdrücklichen Rules-Executor.
[run-window-pure-etr-economics.ts](../../../packages/ai/src/runner/run-window/run-window-pure-etr-economics.ts)
übernimmt bei einer festen aktuellen Break-Zahlung auch die kanonische
Verbrauchsfolge der gewählten Fähigkeit. Die Pay-or-ETR-Regression in
`meta-509-run-end-consumption.test.ts` prüft gleichen Cashbedarf bei zusätzlichem
Rent-I-Con-Verbrauch, bereits gebundenen Verbrauch und den nativen Runpfad.

Nicht registriert sind die konzeptionellen Opening-Module
`runner.opening_strategy` und `corp.opening_and_board_foundation`. Ihre
fachliche Idee steht ausdrücklich als offen in den Ownerverträgen.

## Weitere aktuelle Referenzen

- [Lernende Corporation](learned-evaluation.md#einstieg-für-die-fortsetzung)
  verbindet die [Planangebote der zehn Corp-Module](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
  mit der automatischen Deckanalyse. Der [gepaarte Versuch](../../runbooks/corp-paired-training.md)
  ist einschließlich [Prüfung V2](../../runbooks/corp-paired-evaluation-v2-results.md)
  abgeschlossen. Die Modelle bleiben auf den Simulator beschränkt.
  Die [Versuchsgrundlagen](corp-learning-plan.md) und die
  [frühere Architekturprüfung](corp-linear-evaluation.md) beschreiben
  Messverfahren und Grenzen. Die weitere Planung führt [Meister](projekt-meister.md).
- [R&D-Zugriffsgedächtnis](rnd-access-memory.md): geordnete side-sichere Erinnerung.
- [Simulations- und Evidenzmatrix](simulation-test-matrix.md): passende Nachweise.
- [Arbeitsboard](../../activities/README.md): aktueller Umsetzungsauftrag.
- [Offene Befunde aus dem KI-Code- und Owner-Review](../../reviews/ai/ai-code-and-ownership-review.md)

## Pflegevertrag

Jede zentrale Regel hat die oben zugeordnete maßgebliche Definition.
Andere Seiten erläutern ihre Anwendung oder verweisen darauf; sie führen
keine zweite normative Fassung. Der Änderungskompass ist eine Prüfanleitung,
keine zusätzliche ausführliche Fachspezifikation.

Bei einer Änderung zuerst die zuständige Definition pflegen, anschließend
die betroffenen Verweise, Ownerkarte, Zielbild und den Kompass auf Folgen
prüfen. Nur tatsächlich betroffene Aussagen werden angepasst; eine Pflicht
zum dreifachen Ausschreiben derselben Regel besteht nicht. Der Abschluss
benennt die Folgenprüfung oder bestätigt die unveränderte Gültigkeit.

Aktiver Vertrag, erklärendes Beispiel und offene Fähigkeit müssen erkennbar
sein. Eine konzeptionelle Schnittstelle wird mit ihrer realen Umsetzung
abgeglichen, bevor daraus neue Codepflichten abgeleitet werden. Normative
Links müssen auf vorhandene aktuelle Quellen zeigen. Änderungen der
Registrierung werden in dieser Ownerkarte nachvollzogen.

Lebende Dokumente tragen kurze, versionslose Dateinamen. Historische
Umsetzungsschritte, Versionschroniken und erledigte Reviews werden nach
Übertragung ihrer weiterhin gültigen Aussagen gelöscht, nicht archiviert.
