# Run Runtime Architecture

Status: Current State seit E13 des Engine Architecture Refresh 2026-07-18

## Zweck

Der aktuelle einzelne temporäre ICE-Stärkepuls verwendet denselben
kanonischen Verdopplungs-/Capdienst für echte Auflösung und private
Corp-LegalAction-Projektion. `corpTemporaryIceStrengthPulseQuoteJson` enthält
aktuelle Quell-/Ziel-/Action-/Zustandsbindung, tatsächliche Rez- und Pulskosten,
Quellentrash, Zugende sowie Vorher-/Nachher-ICEfacts. Die Projektion klont
ausschließlich innerhalb der Engine; die KI erhält keinen GameState.
Nicht vollständig projizierbare Bedingungen und weitere innere ICE bleiben
ausdrücklich `incomplete`. Private Quotes werden aus öffentlichen
Eventpayloads entfernt und erscheinen nicht in Runner-LegalActions.
Bei einem Remote-Zugriff quotiert die Engine zusätzlich, ob eine dort
installierte Agenda über eine legale Installation als Runner-Programm und
eine bezahlbare Wertungsaktion unmittelbar den Sieg ermöglichen kann. Die
MU-Prüfung verwendet denselben Vertrag wie die Access-LegalAction.

Die Run-Domäne trennt Hostverträge, Window-Ports, Successful-Run-Interventionen
und Run-End-Aufräumlogik. Der zuvor geduldete Importzyklus zwischen
Fort-Pass-Fenster, After-Passing-Last-Ice-Kontext und Run-Window-Host ist
entfernt. Die Aufteilung ändert keine Spielregel.

## Örtliche Zahlung oder Tags nach Runerfolg

`successfulRunFollowups.runner_pay_or_take_tags` bindet einen unabhängigen
Creditpreis und eine Tagmenge an jede aktive Quelle auf dem Erfolgsfort.
`run/successful-run-tag-toll.ts` erfasst diese Instanzen einmal nach den
verzögerten Erfolgsinterventionen und vor weiteren Erfolgsreaktionen. Späterer
Rez erzeugt keinen rückwirkenden Trigger; Quellenverlust hebt eine bereits
ausgelöste Verpflichtung nicht auf. Mehrfachzugriffe lösen keine neuen Wahlen
aus. Die normalen Installationsgrenzen bleiben bestehen: gewöhnliche
Upgrades sind in HQ, F&E und Remotes zulässig, nicht in der Archiv-Root.

Vor dem ersten Zugriff entscheidet der Runner für jede Instanz einzeln.
Der gemeinsame Run-Zahlungsowner prüft vollständige Deckung, zulässige
Runcredits, Ausgabenlimit und gegebenenfalls Zahlungsunterstützung erneut.
Die Korp erhält keine Credits. Nicht gedeckte oder veraltete Zahlungen
scheitern atomar; sie werden nicht durch Tags ersetzt.

Die Tagalternative führt durch den bestehenden Add-Tag-/Vermeidungsowner.
Die serialisierte `successful_run_tag_toll`-Fortsetzung hält Quelle, Fort,
Run und ursprünglichen Tagstand über Prävention und verschachtelten Nachzug
fest. Erst nach allen Folgen geht der Erfolgsowner zur nächsten Verpflichtung
beziehungsweise zum Zugriff über. Ein Spielende setzt den Zugriff nicht fort.
Öffentliche Wahl- und Ergebnisdaten enthalten nur Quelle, Fort und Beträge;
noch verdeckte Zugriffskarten bleiben privat.

Die native Engine-Regression
`packages/engine/src/index-tests/mechanics/maintenance-window-identification-please.test.ts`
prüft die Parameter von Bitte ausweisen (725, MW-C54), Zahlung, Kopien,
Tagvermeidung, Zugriffe, Revalidierung und Replay. Der Webtest
`app/identification-please-chronicle.test.tsx` prüft die gerenderte
DE-/EN-/FR-Chronik aus beiden Spielersichten.

Die private `runnerRunPaymentQuote` bindet das aktuelle echte Zahlangebot und
projiziert den gemeinsamen Runzahlungsowner vor weiteren Effekten. Sie trennt
normale, gehostete, darin wiederkehrende und verfallende Mittel und enthält die
Nachher-Rig. Eine Zahlung, die Unterstützung öffnet oder bereits darauf wartet,
bleibt ausdrücklich `payment_support_response`; sie enthält keinen angenommenen
bezahlten Split. Die ursprüngliche Maut-Choice bleibt währenddessen erhalten.
Die KI muss die tatsächlich aktuellen Funding-Actions und anschließend dieselbe
gebundene Option fortsetzen. Nummerierte Angebote entfernen diese privaten
Gegenprojektionen. Die Runvorbereitung verwendet den vorhandenen Ledger, keine
zusätzlichen hypothetischen LegalActions.

## Freiwillige Tags gegen Credits beim ersten Runerfolg

`successfulRunFollowups.optional_tags_for_credits` bindet unabhängig
`tagAmount` und `creditAmount` an den ersten erfolgreichen Run des gesamten
eigenen Runnerzugs. `run/successful-run-tag-credits.ts` erfasst die damals
aktiven, offenen eigenen Installationen vor allen Erfolgsreaktionen. Die
bestehende `runnerTurnRunHistory` führt den Anlass auch ohne Quelle.
Erfolglose Runs verbrauchen ihn nicht; spätere Installation, erneute
Installation, Verzicht und Vermeidung eröffnen ihn nicht erneut.
Runs außerhalb des Runnerzugs erhalten keine Angebote.

Jede erfasste Fähigkeit erhält ihre eigene optionale Auswahl. Tagaufnahme
verwendet den normalen Vermeidungsowner. Dessen tatsächliche Mutation schreibt
einen einmaligen, an die Tagquelle gebundenen Empfangsbeleg in die persistierte
Fortsetzung. Der gesamte aktuelle Tagbestand ist kein Beleg. Erst vollständig
erhaltene Tags begründen den normalen Creditgewinn; spätere Tagentfernung
widerruft ihn nicht. Quelle, Run, Seitenzug, Beträge und offene Kopien bleiben
über Vermeidung, verschachteltes Ziehen und Snapshot/Replay gebunden. Ein
fehlender Beleg scheitert sichtbar. Spielende beendet weitere Auflösungen.
Zugriffe und sonstige Erfolgsreaktionen werden anschließend normal fortgesetzt.

Die öffentliche Chronik nennt je Kopie Angebot, Annahme mit noch offener
Auflösung, Verzicht sowie tatsächliche Tags und Credits. Eine gewählte Tagaufnahme
behauptet weder ein weiterhin offenes Vermeidungsfenster noch bereits erhaltene
Credits, wenn eine Schadensreaktion die Auszahlung unterbricht oder das Spiel beendet.
`runner.convert_run_window` beziehungsweise sein gebundener Runursprung
bewertet die freiwillige Auszahlung mit aktueller Bereinigungskapazität und
öffentlichem Schadensrisiko. Die Option erhält keine eigene Handlungsautorität.
Die Szenarien unter `tests/maintenance-window/an-open-tab/` und der Webtest
`app/an-open-tab-presentation.test.tsx` führen die fokussierten Nachweise.
Die Kombinationstests in `tests/maintenance-window/an-open-tab/integration.test.ts`
prüfen die anschließende örtliche Zahlung und den gemeinsamen Empfangsowner
`damage/tag-receipt.ts` mit dessen Schadensreaktionen. Der Empfangsbeleg bleibt
über eine Schadensersatzwahl mit fremden Tags erhalten. Ein bereits durch die
Tagreaktion eingetretenes Spielende beendet die Ausführung vor Creditgewinn und
Zugriff; die vom Schadensowner entfernte Fortsetzung wird nicht erneut aufgerufen.

## Örtliche Rücknahme vor dem Zugriff

`successfulRunFollowups.corp_root_to_hq` verbindet das bestehende Erfolgsfenster
mit einer privaten optionalen Korp-Auswahl. Der Owner
`run/corp-root-to-hq.ts` quotiert eine andere eigene Agenda oder Node
(kanonischer Engine-Typ `asset`) aus der Root des tatsächlichen Erfolgsforts.
Er prüft Quelle, vollständige Kosten, Run, Fort, Choice und Ziel erneut vor
der Zahlung. Überlastung und Creditpreis gehören zur selben Nutzung;
spätere Überlastungseinnahmen finanzieren keinen fehlenden Startcredit.

Die Rücknahme verwendet `uninstallCorpInstalledCardToHq`, verliert daher
Entwicklung und beendet installierte Zustände. Die Quelle bleibt überlastet
installiert. Erst anschließend entsteht der Breach aus dem aktuellen Bestand;
Runerfolg und übrige Zugriffe bleiben erhalten. Mehrere Quellen entscheiden
getrennt und quotieren die verbleibenden Ziele erneut. Normale
Credit-Replacements können die anschließende Fortsetzung unterbrechen.

Hinterausgang / Back Exit (700, MW-C40) verwendet diesen Vertrag.
`tests/maintenance-window/back-exit/` prüft native Rücknahmen, Grenzen,
Wartung, Credit-Replacement, Defense-Auswahl und Replay. Die öffentliche
Chronik nennt Quelle, Fort, Root-Position, bezahlte Kosten und Ergebnis;
eine Zieldefinition wird nur bei bereits öffentlicher Identität übernommen.
`apps/web/app/back-exit-chronicle.test.ts` prüft die gerenderte Chronik in
DE/EN/FR aus beiden Sichten.

## Bezahlte Runs und Folgen eines Ressourcenabgangs

Bei einem direkten Run von Jayne bindet die Zahlung die Quelle, die
abgelegte Ressource, den Zug und das gewählte Neben-Datenfort. Stehen
noch Zahlungen oder Schaden aus dem Abgang aus, hält
`pendingResourceSacrificeRun` diese Bindung. Erst nach den
[Abgangsfolgen](damage-runtime-architecture.md) setzt
`resumeResourceSacrificeRun` am bezahlten Schritt fort. Es prüft die
Bindung und nutzt denselben Runstart wie der direkte Pfad.
Klick, Abgabe der Ressource und Aktivierung werden einmal abgerechnet.
Die Sperre für das Trashen beim Zugriff bleibt wirksam. Bei Spielende
entfällt der Start. Eine ungültige Bindung ist ein Zustandsfehler.

## Öffentliche Vorschau einer Umleitung

Bei Siren prüft der native Ablauf die Fortbindung und die vorgeschriebene
Korp-Aktivität. `visibleRunStartRedirects` berücksichtigt die entsprechenden
öffentlichen Sperrgründe in der Runner-Sicht. Eine dauerhafte Bindung an
ein anderes Fort schließt das Ziel aus. Ein reines Startverbot bis zum
Zugende wie bei Remote Retinal Scan lässt eine Umleitung weiterhin zu.
Die Runbewertung in `packages/ai/src/run-target/path.ts` erhält so nur
die aus dieser Sicht möglichen Alternativen. Die tatsächliche Entscheidung
samt Kosten prüft die Engine beim Runstart erneut.

## Annäherung und letzte Passage

Beim Tausch mit HQ folgt `approachedIceId` genau dann der neuen Karte,
wenn das getauschte ICE die aktuelle Annäherung am selben Platz war.
Eine andere Position ändert die Annäherung nicht. Erst die vollzogene
Bewegung belegt eine Passage. `recordCompletedIcePassage` vermerkt bei
der innersten Position das Fort im Beleg. Damit bleibt das Fenster nach
der letzten Passage auch nach einem verpflichtenden Trash wie bei Deus
Ex Machina gültig. Stimmen Run, ICE oder Fort nicht überein, genügt der
Beleg nicht. Verlässt das aktuelle ICE die Begegnung vor der Passage,
darf eine ältere Passage das Fenster nicht wieder öffnen.

Die Rücknahme von Marionette, Datacomb und Twisty Passages nach HQ
verwendet das für die Korp verfügbare Guthaben und die gemeinsame Zahlung
für den laufenden Run. Coyote prüft die verfügbaren Run-Credits des
Runners einschließlich aktiver Ausgabenlimits. Die allgemeinen Kontostände
allein genügen in beiden Fällen nicht.

## Positionstausch bei Runbeginn

`swap_rezzed_ice_between_forts_at_run_start` erweitert den vorhandenen Owner
`run/run-start-other-fort-ice-move.ts`. Die schon bei Runbeginn aktiven Quellen
werden einmal erfasst. Jede Quelle kann vor der ersten Annäherung genau einen
bezahlten Tausch auslösen; die nächste Kopie erhält aktuelle Zielpaare.
`Kreuzkupplung / Cross Coupling` (709, MW-C48) verwendet diesen Vertrag als
gewöhnliches, nicht einzigartiges Rare-Upgrade mit Rez 3, Trash 3 und Tauschpreis 2.

Jede Option bindet Quelle samt Root-Position, zwei eigene gerezzte ICE, beide
Forts und beide exakten ICE-Positionen. Eines der Ziele liegt auf dem Quellenfort,
das andere auf einem anderen Fort. Die Engine prüft die gesamte Bindung und
den verfügbaren allgemeinen Creditpool vor Zahlung erneut. Ein ungültiges Paar
erzeugt weder Teilzahlung noch Teilbewegung. Die Positionsbelegungen werden
gemeinsam ersetzt; alle anderen ICE und beide Schichtenzahlen bleiben erhalten.

Die Ziele bleiben installiert und gerezzt; Überlastung, Verschleiß und andere
instanzgebundene Zustände bleiben erhalten. Örtliche Modifikatoren werden am
neuen Fort ausgewertet. Es entstehen keine Installation, kein Rez und keine
Wartung oder Reparatur. Runende und Quellenverlust heben den Tausch nicht auf.
Das gemeinsame Runbeginnfenster erlaubt die normale Reihenfolgewahl mit
weiteren Repositionierungen; eine später gerezzte Quelle erhält keinen
rückwirkenden Trigger.

`tests/maintenance-window/cross-coupling/` prüft native Ausführung, innere
Positionen, Zahlung, Grenzen, Kopien, Neuordnung, Zustandsbestand, lokale
Stärke, Defense-Entscheidung und Replay. Die öffentliche Projektion nennt beide
bekannten ICE, Forts, Positionen, Quelle und tatsächliche Zahlung. Der Webtest
`app/cross-coupling-chronicle.test.tsx` rendert native und nummerierte Auswahlen
sowie Angebot, Tausch und Verzicht in DE/EN/FR aus beiden Sichten.

## Bezahlte Icebreaker-Fähigkeiten

`run/encounter-actions.ts` bietet die deklarierte Stärkeaktivierung unabhängig
von einem passenden oder noch brechbaren Subroutinenziel an. Eine Brechsperre
verhindert ausschließlich das Brechen. Quellenaktivität, Fortbindung,
Begegnungsfenster und Zahlung gelten weiterhin; eine taktisch nutzlose
Stärkeerhöhung wird durch den KI-Runowner bewertet, nicht aus den LegalActions
entfernt.

Der bestehende `count`-Vertrag begrenzt Mehrfachbruch je gemeinsamer Zahlung.
Stimmgabel / Tuning Fork (711, MW-R41) verwendet `count: 2` für eine oder zwei
Code-Gate-Subroutinen sowie eine eigene Begegnungsstärkeaktivierung. Die
Mehrfachbruchauflösung veröffentlicht den tatsächlich gezahlten
`breakSubroutineTotalCost` zusammen mit den gebrochenen Indizes.
`tests/maintenance-window/tuning-fork/` prüft Kosten, Grenzen,
Begegnungsende, Replay und native `runner.convert_run_window`-Entscheidungen.

## Struktur

| Modulgruppe                             | Verantwortung                                                                      |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| `run-flow-contracts.ts`                 | Vollständiger äußerer Hostvertrag und erzeugte Adapter-Schnittstellen              |
| `run-flow-hosts.ts`                     | Einmalige, typisierte Bindung der Run-Unterdomänen an den Engine-Runtime-Host      |
| `windows/fort-pass-window-contracts.ts` | Niedriger gemeinsamer Port für Fort-Pass- und Rez-Fenster ohne Rückimport          |
| `run-end-cleanup-contracts.ts`          | Host-, Ergebnis- und Continuation-Verträge des Run-Endes                           |
| `run-end-counter-triggers.ts`           | Successful-/Unsuccessful-Run-Counter, Virus-Prevention und daraus folgende Choices |
| `run-end-cleanup.ts`                    | Geordnete Run-End-Zustandsmaschine und allgemeine Cleanup-Schritte                 |
| `successful-run-contracts.ts`           | Host- und Ergebnisverträge erfolgreicher Run-Interventionen                        |
| `successful-run-followups.ts`           | Direkte Trigger, Force-Rez-/Reverse-Ice-/Counter-Folgefähigkeiten und Extra-Runs   |
| `successful-run-interventions.ts`       | Intervention-Choices, Before-Access-Ersatzpfade und verzögerte Successful Runs     |

## Abhängigkeitsrichtung

```text
fort-pass-window-contracts ---> fort-pass-window
             |                       |
             v                       v
       run-window-host ---> after-passing-last-ice-window

run-end-cleanup-contracts ---> run-end-counter-triggers ---> run-end-cleanup

successful-run-contracts ---> successful-run-followups
             |                         |
             +-------------------------v
                       successful-run-interventions
```

Der Strukturguard weist im produktiven Engine-Graph keine relativen
Importzyklen mehr aus. `run-flow-hosts.ts` komponiert die Unterdomänen, wird von
ihnen aber nicht zurückimportiert.

## Nicht offensichtliche Verträge

- Endet die Partie während der Run-Abrechnung, enthält der Beleg genau
  die bis dahin ausgeführten Zahlungen einschließlich der Zahlung, deren
  Schaden die Partie beendet. Weitere Rückzahlungen, vorgemerkte Gewinne
  und Folgeauswahlen entfallen. Das Verwerfen des Runs bei bereits
  feststehendem Gewinner löst keine weitere Abrechnung aus.

- Ein aktueller ICE-Stärkeschub mit deklarierter `encounterEndCounter`-Folge
  bindet die spätere Markerwirkung an genau diese Begegnung und ICE-Instanz.
  Der gemeinsame Encounterabschluss entfernt den Bonus und vergibt die Marker
  atomar, auch bei Umleitung oder vorzeitigem Runende. Normale Passage und
  anschließendes Runende vergeben sie zusammen nur einmal. Quellenverlust und
  Derezzen des weiterhin installierten Ziel-ICE entfernen die Bindung nicht;
  Verlassen der Installation verwirft sie. Die Markerauflösung liegt in
  `ability-engine/installed-ice-counters.ts` und wird durch den gemeinsamen
  Stärkebonusabschluss ausgelöst. Private Defense-Quotes verwenden denselben
  Effektvertrag.

- Das reguläre Bewegungsfenster nach einem ICE, der anschließende Breach und
  der Runcredit-Pool aus Bad Publicity gehören zum aktuellen Regelstand.
  Die Engine verwendet diese Regeln direkt. Runstartkosten aus globalen
  Assets und tagabhängige Kreditverluste am Zielfort werden aus ihren
  CardSpec-Fähigkeiten gebildet.

- Die sichtbare Subroutinenprojektion von `set_next_encounter_lock` enthält
  beide echten Wirkungen: `preventsFutureBreaking` und `preventsJackOut`.
  Eine reine Run-Jack-out-Sperre erhält dagegen kein Break-Verbot. Die
  Begrenzung auf den nächsten Encounter folgt aus der typisierten Routine.
  Konsumenten dürfen eine kombinierte Sperre weder als reine Ausstiegssperre
  quotieren noch bei einer nachfolgenden ETR-ICE einen Break einplanen.
  Der native Nullcredit-Kontrast und frisch erzeugte Engine-Quotes aus
  Paarung 644 prüfen sowohl die harmlose als auch die blockierte Fortsetzung.

- CardSpec-Zugriffseffekte binden ihre Quellzone an die kanonische
  Karteninstanz. Eine Karte in `serverRoot` bleibt `installed`, auch an HQ
  oder R&D. Die Server-ID des Zugriffs bezeichnet den Fort, nicht dessen
  verdecktes Kartenlager. Installierte Effekte und ihre Rez-Voraussetzung
  dürfen dadurch weder unterdrückt noch auf uninstallierte HQ-/R&D-Karten
  ausgeweitet werden. Trace, side-sichere Choice und deterministischer Replay
  sind für beide Zentralwurzeln gegen den Remote-Kontrollfall geprüft.

- `startRun` zählt jeden tatsächlich begonnenen Run einmal über
  `runnerTurnFlags.runAttemptsThisGame`; `createGame` initialisiert den
  Gesamtzähler ausdrücklich mit null. Auch ein im selben Übergang beendeter
  Run zählt. Der Server übernimmt diesen Engine-Zähler in das Matchresultat.
  Aktionsabsichten wie `runnerEventRun`, noch offene Zahlungsfenster und eine
  spätere Run-Eröffnung innerhalb einer Choice sind keine alternative
  Zählautorität. Ein fehlender oder ungültiger Gesamtzähler führt bei der
  Ergebnisprojektion zu einer strukturierten Vertragsdiagnose.

- Nach dem letzten möglichen Eingriff vor dem Run-Erfolg hält
  `recordSuccessfulRunnerTurnRun` die ID des erfolgreichen Runs in
  `GameState.lastSuccessfulRunId` fest. Beim Wechsel dieser ID setzt
  `buildEventWithHost` einmalig `runBecameSuccessful: true` im öffentlichen
  Ereignis. Eine fortgesetzte Wahl und das Run-Ende zur selben ID lösen
  keine zweite Zählung aus. Auch ein sofort beendeter Run auf ein leeres
  Archiv zählt. Der [Server](../maintenance/action-persistence-contract.md)
  führt den Zähler über die Grenze des geladenen Ereignisverlaufs hinweg fort.

- Ein aktiver verzögerter Agenda-Zugriffsersatz wird bereits in der freien
  oder bezahlten `steal_agenda`-LegalAction als
  `agendaAccessReplacement: delay_score_until_runner_next_turn_start`
  ausgewiesen. Angebotsprojektion und Ausführung verwenden denselben
  Run-Effekt aus `access-run-effects.ts`. Die Agenda bleibt dabei bis zur
  späteren Auflösung im Corp-Fort; der Zugriff ist deshalb kein gewöhnlicher
  sofortiger Steal. Normale Steals und die gesonderte Installation einer
  Agenda als Runner-Programm behalten ihren jeweiligen Vertrag.

- `visibleBreakerCoverageQuote` liefert strukturelle Break-Abdeckung ohne
  aktuellen Stärkewert und ohne künftigen Zufallswurf. Sie verwendet denselben
  kanonischen Matcher wie `visibleBreakerEncounterQuote`; letztere ergänzt
  Stärke, Pumpen und Zufallszustand. Fehlende Abdeckungsdaten und erforderliche
  Subtypwahlen bleiben ausdrücklich unvollständig. Die Coverage-Quote erzeugt
  keine LegalActions, führt keinen Wurf aus und zertifiziert keine Zahlung.

- Die kanonische Breakerquote kennzeichnet `run_end_trash_source_if_used`
  ausschließlich an der tatsächlichen Breakfähigkeit. Der öffentliche Run
  projiziert bereits benutzte Instanzen als
  `runEndTrashUsedBreakerIdsThisRun` für beide Seiten. Pumpen allein erzeugt
  keinen Eintrag; die Quelle bleibt bis zum wirklichen Runende nutzbar.
  Diese Projektion ändert weder Zustand noch Cleanupregel und enthält keine
  verdeckten Handdaten.
- Effektive ICE-Runquotes unterscheiden die aktuelle `effectiveStrength`
  von `encounterStrength`: Letztere wendet die aktuellen öffentlichen
  Encounter-Modifikatoren über dieselbe Stärkeberechnung an, ohne Trigger
  oder Lifecycle-Effekte auszuführen. Mehrere Clowns kumulieren, die Stärke
  darf negativ werden. Eine unbekannte zukünftige Zufallswirkung wird
  damit nicht vorweggenommen; die bedingten Effekte bleiben separat sichtbar.
- Aktuelle Rez-Break-Austauschquotes berechnen passive Subroutinen auf
  derselben lokalen Post-Rez-Zustandsprojektion wie die Runquote.
  `fixed-ice-post-rez-state.ts` setzt dafür nur die festen sichtbaren
  Rezflags der Quellinstanz. Eine als gerezzt markierte `VisibleCard`
  bei weiterhin inaktivem `GameState` genügt nicht. Lifecycle und variable
  Choices behalten ihre eigenen Zulassungsgrenzen; RNG, Eventlog und der
  tatsächliche Zustand bleiben unverändert.
- Ein installiertes ICE mit Begegnungswürfen aus dem bezahlten Rez-X verlangt
  einen tatsächlichen X-Beleg in `variableIceState`. Kostenloses Rezzen mit
  ausschließlich Term-/Kludge-Lifecycle-Markern besitzt diesen Beleg nicht;
  der gemeinsame Zielfilter gilt für Angebot, Ausführung und Vorschau.
  Abnehmende Reserve-Marker sind kein Ersatz für X; der temporäre Kontakt
  ohne Rez bleibt beim bestehenden Null-Würfel-Vertrag.
- Die Post-Rez-Runquote projiziert feste öffentliche Corp-Creditgewinne des
  Rez-Lifecycles über den kanonischen Effektinterpreter und `applyCreditGain`.
  Nur die dabei beschreibbaren Credit-/Debt-Zweige werden lokal kopiert.
  Ein zukünftiger ICE-Rez erbt keine Credit-Replacement-Ausnahme des aktuellen
  Pflichtdrawfensters. Öffnet die kanonische Creditvergabe eine Choice oder
  enthält der Lifecycle andere Effekte, bleibt die Vorschau ausdrücklich
  unvollständig. Kein Replacement wird geraten; gegnerische Hand, RNG,
  Eventlog und Originalzustand bleiben unverändert. Die Quote ersetzt weder
  die gesonderte Rez-Finanzierung noch eine gemeinsame Mehr-ICE-Projektion.
  Eine vollständige Quote weist den tatsächlich projizierten Creditgewinn
  zusätzlich als `creditGainOnRez` mit Ausgangsbank, Gewinn und Endbank aus.
  Diese Werte entstehen vor der gesonderten Rez-Zahlung und enthalten bereits
  die kanonische Debt-Interception. Sie behaupten keine Nettofinanzierung eines
  kostenpflichtigen Rez. Der Runner erhält diese Vorschau für verborgenes
  ungerezztes ICE nicht.
- Die Corp erhält für angebotene X-Rez-LegalActions eigene
  `effectivePostRezActionRunQuotes` mit Action-ID und StateVersion. Die
  Projektion setzt nur den öffentlich gewählten X-Zustand in einer lokalen
  Kopie; der eigentliche Zustand, RNG und Eventlog bleiben unverändert.
  Der Runner erhält diese Vorschau für ungerezzt verborgenes ICE nicht.
- Die Post-Install-Runquote bindet bei X-Stärke ohne variablen Trace die
  kanonische Mindest-X-Variante aus derselben Rezkostenquote. Die lokale
  Zustandsprojektion setzt genau diesen Wert und berechnet die tatsächlichen
  Subroutinen und die effektive Stärke. Sie wählt keinen künftigen Rez und
  behauptet keine stärkere bezahlte Variante. Bereits installiertes ICE
  benötigt weiterhin eine aktuelle Rez-Action; variable Trace-/Bidfolgen
  bleiben ohne vollständige Projektion unvollständig.
- Bei bezahlten Stopproutinen bindet die Post-Install-Runquote stattdessen
  genau den bereits in der Kostenquote ausgewiesenen ersten Stopp:
  `max(1, minSubroutines)` Routinen samt kanonischem Zusatzpreis. Derselbe
  abgeleitete ICE-Zustand erzeugt die tatsächlichen Subroutinen; die Vorschau
  behauptet weder Schutz durch die Nullroutinen-Variante noch eine freie
  spätere Rez-Auswahl. Installierte variable ICE bleiben separat actiongebunden.

- Nach dem tatsächlich ausgeführten Approach-Expose erhält der Runner für
  genau das gezeigte ICE unter `run.approachedIce` dessen aktuelle Rez-Kosten
  und feste bedingte Post-Rez-Runquote. Beide Quotes binden ICE, Server und
  StateVersion. Sie ändern keinen Zustand und behaupten kein ausgeführtes
  Rez. Andere ungerezzte ICE und gegnerische Handkarten liefern diese Fakten
  nicht; nach Ende des Betrachtungsfensters entfällt diese Projektion.

- Run-Window-Reihenfolge und Timingpunkte werden nicht aus Importreihenfolge
  abgeleitet. Die Registry und der persistierte Run-Zustand bleiben Autorität.
- Bezahlbare `corp_encounter`-Fähigkeiten öffnen vor der nächsten
  Runner-Encounteraktion ein Corp-Reaktionsfenster. Neben den Aktivierungen
  bietet die Engine einen an `game_rule`, Seite und Server gebundenen
  `continue_run`-Pass an. `corpEncounterPassStateVersion` gilt genau für den
  danach erreichten Zustand; eine weitere Runneraktion eröffnet die
  Reaktionsmöglichkeit erneut. Ohne bezahlbare Fähigkeit entsteht kein
  Pflichtpass. Damit kann weder die KI-Seitenauswahl noch ein Client die
  gegnerische Reaktion durch eine gleichzeitig angebotene Fortsetzung umgehen.
- Für die aktuellen bezahlten ETR-Ergänzungen liefert die Corp-View
  `currentEncounterDefenseQuotes`: exakte Action-ID, Kosten, noch offene
  ETR-Subroutinen und sichtbarer Break-Austausch für die zusätzliche
  Subroutine. Die kanonische Ability-Bindung bleibt Engine-Autorität. Diese
  Quote beschreibt den sichtbaren Breakpfad, keine garantierte Abwehr aller
  Run-Sonderfähigkeiten. Nicht modellierte Breakfähigkeiten bleiben ausdrücklich
  unvollständig; verdeckte Runner-Karten werden nicht ausgewertet.
- Fort-Pass- und Root-Rez-Fenster teilen nur einen deklarativen Port. Dadurch
  kann keines der Fenster die Implementierung des anderen zurückimportieren.
- Eine aktuell legale `corp_during_run`-/`corp_paid`-Aktivierung zählt bei
  Eröffnung und Fortsetzung desselben Corp-Runfensters ebenso wie eine
  Root-Rez-Aktion. Der Port konsumiert die vorhandene CardImplementation-
  Aktionserzeugung; er rekonstruiert keine Kartenfähigkeit. Auch bereits
  gerezztes ICE darf dieses Fenster nicht durch direkten Encounter-Eintritt
  überspringen. Der gebundene Corp-Pass schließt die Aktivierungsangebote
  für dieselbe Runposition, bevor die Runner-Fortsetzung wieder legal wird.
  Verbraucht eine Aktivierung im Movement-Fenster das letzte Angebot, bleibt
  das Fenster wie nach einem Rez bis zum Corp-Pass offen.
  Ein leeres Fort mit scored Run-Abbruchfähigkeit erhält denselben Vertrag.
  Regression: Paarung 475, Kontrollrunde 2, G15 nach D285/D288.
- Gleichzeitig offene Aktivierungstimings werden gemeinsam an die
  CardImplementation-Aktionserzeugung übergeben. Jede gebundene Fähigkeit
  wird einmal über ihr erstes zulässiges Timing angeboten, einschließlich
  dessen Zusatzbedingung. `additionalTimings` erzeugt keine zweite
  Fähigkeitsidentität; die globale Prüfung auf doppelte LegalAction-IDs bleibt
  bestehen. Das gilt insbesondere für `corp_during_run` zusammen mit
  `corp_paid` und für `during_run` zusammen mit `runner_paid`.
- Run-End-Cleanup ist geordnet: Trigger und Zahlungen lesen Run-Marker, bevor
  diese entfernt oder temporäre Werte zurückgesetzt werden.
  Tracebedingtes Runende reicht dieselbe auflösende `LegalAction` über den
  Printed-Effect-Host bis zum Cleanup weiter. Benutzte selbstzerstörende
  Breaker behalten dadurch ihre Prevention- und Replaybindung; ein zulässiges
  Tracegebot darf nicht erst beim anschließenden Programmtrash zurückgewiesen
  werden. Die Action ist am Trace-Runende ein Pflichtargument.
- Die atomare Betragswahl akzeptiert nach Abschluss des Versteckens den
  expliziten Assessment-Zweig `secret_guess` für die Corp. Die vollständige
  legale Ratewertmenge wird gleichgewichtet Engine-validiert. Der verborgene
  Betrag beeinflusst weder Quote noch Draw; erst die normale Choice-Auflösung
  vergleicht ihn mit der gezogenen Antwort. Das private Receipt und der Replay
  erhalten den Draw aus `ai_turn_plan_selection`; Spielwürfel und Shuffle
  behalten ihren eigenen unveränderten Zufallszähler.
- `PlayerView.run.pendingAutoPassIceId` erhält für beide Seiten die nach
  Abschluss der Zielwahl öffentlich gebundene ICE, die automatisch passiert
  wird. Der zuvor geheime Creditbetrag und fremde private Zonen bleiben davon
  getrennt. Die KI-DTO-Grenze erhält die Bindung. Corp-Defense darf aus der
  übersprungenen Begegnung weder Zugriffsschutz noch Breakkosten ableiten;
  ein unabhängig gequoteter sofortiger Rez-Ertrag behält seine Zulassung.
- `PlayerView.run.accessServerOverride` erhält für beide Seiten den öffentlich
  aufgelösten abweichenden Zugriff des aktiven Runs. Der physische
  `attackedServerId` und die ICE-Position bleiben eigenständig. Fehlt der
  Override, ist der angegriffene Server das fachliche Zugriffsziel; eine
  bereits eröffnete Breach trägt ihr aufgelöstes Ziel in `breach.serverId`.
  Die Projektion verändert weder GameState noch Replayhash und liest keine
  gegnerische Hand. Der AI-DTO weist nicht existierende Zielserver sichtbar
  zurück und erhält gültige Ziele für den bestehenden Defenseowner.
- `PlayerView.run.followupRunOpportunity` projiziert ausschließlich öffentliche
  Run-Effekte, installierte Hardware und deren öffentliche Verbrauchsflags.
  `after_run` bezeichnet einen bereits angekündigten Zusatzrun;
  `after_successful_run` eine noch nicht verbrauchte erfolgsabhängige Option.
  Die Projektion liest weder Runnerhand noch Stack, verändert keinen Zustand
  und garantiert keine zukünftige LegalAction. Die Corp-KI kann damit einen
  letzten Klick von einer verbleibenden öffentlichen Zusatzrun-Option unterscheiden.
  `pendingSequenceRunCount` zählt zusätzlich die verbleibenden Runs öffentlicher
  Ereignissequenzen. Der aktuelle Run wird abgezogen; dieselbe aktive und
  vorgemerkte Sequenz wird nur einmal gezählt. Diese Runs bleiben auch nach
  einem erfolglosen aktuellen Run möglich.
  Die Corp-eigene View weist über `own.installRezOnlyCredits` außerdem den im
  angezeigten Creditbestand enthaltenen, am Zugende verfallenden Anteil aus.
  Die Projektion validiert ihn mit derselben Budgetfunktion wie die Engine;
  der AI-DTO weist ungültige Beträge zurück. Diese Credits sind kein dauerhafter
  Puffer für den nächsten Runnerzug.
- Encounter-Eintrittskosten werden vor dem Verbrauch der Next-Encounter-Marker
  bezahlt. Öffnet die Zahlung ein Supportfenster, bewahrt
  `pendingEncounterEntryIceId` die konkrete Eintrittsstelle. Die Engine bietet
  dieselbe gebundene `runner.continue_run`-Fortsetzung an und setzt erst nach
  Zahlung den Encounter samt Markern; die Bewegung wird nicht erneut gespielt.
- Eine Tag-Prevention-Continuation setzt den Cleanup an der gespeicherten
  Stelle fort; bereits ausgeführte Schritte dürfen nicht wiederholt werden.
- Successful-Run-Interventionen werden vor Access abgeschlossen. Verzögerte
  Successful Runs behalten ihre Ice- und Source-Referenzen bis zum passenden
  Passed-Ice-Übergang.
- Nach einer Fort-Entscheidung am Runstart setzt die Engine den Run am
  tatsächlich angegriffenen Server fort. Bei Siren bestimmt die Umleitung
  das Ziel, beim Verzicht bleibt es der ursprüngliche Server. In beiden
  Fällen gelten dessen äußerste ICE-Position, Rez-Fenster und Zugriff.
- Ein deklaratives `make_run` mit festem Central-Ziel bindet seine
  Erfolgswirkungen über `successfulRunEffectTargetServerId` an dieses Fort.
  Nach einer Deflection zählt das tatsächlich erreichte Fort. Wird das
  vorgeschriebene Fort nicht erreicht, entfallen Access-Ersatz, Event-Multiaccess,
  bedingte Access-Boni, Credit-/Tagwirkungen und die Successful-Run-Identitäts-
  beziehungsweise Access-Umdeutung. Der normale Zugriff einschließlich der
  installierten Boni des tatsächlichen Forts bleibt erhalten. Ein frei
  wählbares Run-Ziel besitzt diese Einschränkung nicht. Die Bindung wird erst
  am erfolgreichen Übergang ausgewertet; eine Umleitung zurück auf das
  vorgeschriebene Fort darf dessen Erfolgswirkung daher weiterhin auslösen.
  Regelquelle ist `docs/source/Netrunner Errata 1.70.md`, Abschnitt „Siren“.
  `index-tests/mechanics/run-event-deflection.test.ts` prüft die tatsächlichen
  Event-/Trapdoor-Aktionen, Zugriff, Sichtbarkeit und deterministischen Replay.
- Jeder Zufallspfad bleibt Seed-/RandomCounter-gesteuert; die Extraktionen
  fügen weder Ziehungen hinzu noch verändern sie deren Reihenfolge.

## Startup Immolator: Rezkosten beim Trash nach dem Passieren

Die Runstart-Vorschau für sichtbares ICE, die legale Trash-Aktion und ihre
erneute Zahlungsprüfung verwenden die gedruckten Rezkosten des ICE. Rabatte
wie Skälderviken SA Beta Test Site senken den Betrag, den die Corp beim Rezzen
bezahlt. Die Regelquelle sind die Einträge zu Data Masons und Skälderviken in
[Netrunner Errata 1.70](../../source/Netrunner%20Errata%201.70.md).

## Dr. Dreff: temporäre Begegnung und Rückkehr vor Trash

Dr. Dreffs Kostenquote verwendet die halben gedruckten ICE-Rezkosten,
abgerundet. Das ICE liegt während der Begegnung offen in `set_aside` und
bleibt ungerezzt; Installations- und Rez-Lifecycle-Effekte werden nicht
ausgeführt. Deshalb verursacht Glacier hier keine zusätzliche Zahlung eines
Agendapunkts, und Coyote erzeugt kein Rez-Einkommen.

Die private Optionsprojektion in `temporary-encounter-option-facts.ts`
bildet denselben Zonenwechsel und den neuen Encounter für jede angebotene
HQ-Instanz ab, ohne den Spielzustand zu verändern. Für reine Run-Ende-ICE
liefert sie zusätzlich eine an Run, Fort, Instanz und Choice-StateVersion
gebundene sichtbare Breakantwort. Sie verwendet dieselben Zahlungsfakten wie
die reguläre Rez-/Encounter-Quote, einschließlich aktueller beschränkter
Run-Credits. Installationsbindungen bleiben getrennt von temporären Bindungen.
Nicht vollständig modellierte Kosten, Sondermechaniken und gemischte Wirkungen
erhalten ausdrücklich `unmodeled`. Diese Fakten enthalten weder einen
Nutzwert noch eine Kartenempfehlung und gelangen nicht in die Runner-View.

Nach dem tatsächlichen Passieren öffnet `run-movement.ts` zuerst das
deklarative `corp_return_passed_ice_to_hq`-Fenster. Auch ungerezztes ICE ist
hier berechtigt, wenn die konkrete Instanz an die laufende temporäre
Begegnung und die tatsächliche `set_aside`-Zone gebunden ist. Normales
ungerezztes installiertes ICE erhält dadurch kein Rückkehrfenster.

Der Corp-Entscheid hat Vorrang vor Runner-Fortsetzung und Zugriff. Rückkehr
entfernt dieselbe Instanz aus `set_aside`, legt sie verdeckt in HQ ab und
verhindert den nachfolgenden temporären Trash. Bei Zahlung beziehungsweise
Ablehnung bleibt das ICE bis zum unmittelbar folgenden Cleanup in
`set_aside` und wird genau einmal getrasht. Die bestehende Finalisierung
bleibt in `successful-run-interventions.ts`; der Movement-Owner ruft sie
nach der Entscheidung über einen expliziten Host-Port auf. Der öffentliche
Entscheid behält das passierte ICE als Regelquelle. Nicht gewählte HQ-Karten
werden nicht veröffentlicht.

Diese gemeinsame Mechanik gilt für Marionette, Datacomb und Twisty Passages
sowie die optionale Rückkehr mit Einkommen von Death Yo-Yo, Scaffolding und
Tumblers. Endet der Run während der Begegnung, ist das ICE nicht passiert:
Das gewöhnliche Run-End-Cleanup trasht es ohne Rückkehrfenster. Regelquelle
ist `docs/source/Netrunner Errata 1.70.md`, Abschnitt „Dr. Dreff“.
`index-tests/mechanics/dreff-ice-return.test.ts` prüft reale Marionette-
Breakaktionen und Wiederverwendung, beide Rückkehrmodi, Zahlungsgrenzen,
falsche Seite/veraltete Aktion, Sichtbarkeit und deterministischen Replay.

### Gemeinsame Geometrie positionsabhängiger Breakerstärke

`game/run/ice-encounter-geometry.ts` liefert die öffentliche `iceGeometry`:
`installed` mit `outerIceCount` oder eine ausdrücklich gebundene temporäre
Begegnung ohne installierte Position. Der installierte Anteil zählt alle
äußeren ICE einschließlich ungerezzter und überlasteter Karten, ohne deren
verdeckte Identitäten zu lesen. Die temporäre Form verlangt dieselbe aktuelle
Encounterinstanz in der öffentlichen `set_aside`-Zone; eine bloß fehlende
Position ist keine temporäre Begegnung.

`icebreakerEncounterStrengthFromFacts` leitet den Bonus für Angebote,
Revalidierung und `visibleBreakerEncounterQuote` gemeinsam ab. Eine temporäre
Begegnung erfüllt die installierte Außenbeziehung nicht; fehlende oder
widersprüchliche Geometrie bleibt dagegen unbekannt beziehungsweise fehlerhaft.
Auch Dr. Dreffs private Optionsprojektion konsumiert diese Ableitung. Die
Actor-/DTO-Reader erhalten die getaggte Form und prüfen installierte Werte
gegen die tatsächliche Fortreihenfolge. Es gibt keinen Null-Ersatz für fehlende
Fakten und keine simulierte Installation.

`tests/maintenance-window/breaker-trio/temporary-encounter.native.test.ts`
prüft die wirkliche Dr.-Dreff-Wahl, temporäre Wall und Code Gate, gewöhnlichen
Breaker, Tiefenbohrer-Pump und -Bruch im vorhandenen Run-Owner sowie Replay.
Die Engine-Trio- und Floodgate-Entry-Regressionen prüfen innere/äußere Position,
verdeckte äußere ICE, DTO-Bindung und fehlende oder ungültige Geometrie.

## Öffentliche marginale Stärkequote

`projectVisibleIceAfterPassiveRunnerInstall` projiziert den zusätzlichen
Stärkemodifikator einer reinen passiven Runnerinstallation auf eine vorhandene
öffentliche ICE-Quote. Die Quelle ist die kanonische CardImplementation;
gemischte Effekte, unbekannte ICE und unpassende oder unvollständige Quotes
liefern keine Projektion. Aktuelle Stärke und Begegnungsstärke bleiben
getrennt. Der Consumer muss die echte LegalAction sowie Kosten und Ressourcen
selbst binden. Die Projektion verändert keinen Spielzustand und ersetzt weder
Installation noch Revalidierung. Ein Real-Engine-Test vergleicht sie mit der
tatsächlichen Installation und deren PlayerView.

`visibleIceCounterRepairQuote` erkennt vor der strikten Aktionsbindung, ob die
kanonische Definition überhaupt eine lokale ICE-Counterreparatur besitzt.
Unabhängige aktivierte Fähigkeiten, insbesondere Fähigkeiten gewerteter Karten
mit eigenem Domainvertrag, erhalten keine Reparaturquote. Innerhalb der
Reparaturfamilie bleiben Capability-, Quellen-, Ziel-, Kosten- und
Versionsbindung verpflichtend; fehlende oder falsche Bindungen werden nicht
übersprungen.

`visibleIceMaintenanceRepairQuote` projiziert die tatsächliche angebotene
normale ICE-Wartung über `executeMaintenanceAction` auf einer eigenen Kopie.
Quellkarte, Fort-/Rootreihenfolge, Zahlung und aktive ICE-Fakten bleiben an
dieselbe Aktion und Version gebunden. Die Quote ist ein typisiertes internes
LegalAction-Feld und verändert den streng revalidierten Aktionspayload nicht.
Der normale MatchPlayerOffer entfernt sie. Verdeckte installierte
Runner-Unterstützung liefert vor jeder Projektion einen geschlossenen
Unbekannt-Status; ihre Definition wird nicht gelesen. Quote und Reparatur
behaupten weder einen künftigen Run noch einen Anschluss-Rez.

## Allgemeine Asset-/Upgrade-Rezfenster

Ein allgemeines Corp-Rezfenster während eines Runs bietet bezahlbare Assets
und Upgrades in allen Corp-Servern an, auch außerhalb des angegriffenen
Servers. ICE-Rez und fortgebundene Sonderfenster bleiben an ihren Server
gebunden. Begegnungen und laufende Traces öffnen kein zusätzliches normales
Rezfenster. Angebot und Ausführung verwenden dieselbe Engine-Revalidierung;
der Hacker-Tracker-Gegenfall ist durch Engine-Regressionen abgesichert.

Für den [Forttausch aus dem HQ](../../../packages/engine/src/game/turn/root-rez-timing.ts)
gelten zwei Zeitpunkte. Entweder hat der Runner das letzte ICE dieses
Forts passiert oder er hat den Run auf das damals ungeschützte Nebenfort
erklärt. Nur im zweiten Fall hält `unprotectedDeclarationServerId` das
erklärte Fort fest. Die Vorschau vor dem Zugriff lässt dem Runner die
Gelegenheit auszusteigen. Erst im Bewegungsfenster darf die Korp rezzen.
Die Annäherung an ICE und das Ende des Fensters löschen die Bindung.
Eine spätere leere ICE-Reihe begründet kein neues Fenster.

Angebot, Rez und HQ-Auswahl verwenden dieselbe Zeitprüfung. Die
Ersatzwahl prüft die Quelle, das Fort, die Version und die vollständige
Kombination der HQ-Karten. ICE am Fort bleibt liegen. Öffentlich sind
Fort, Quelle, Preis und Anzahl der getauschten Karten.

## Ausführbare Grenzen

Der PlayerView veröffentlicht `bypassFirstIceRemaining` als öffentlichen
Runzustand. Eine aktuelle ICE-Rez-Austauschquote meldet
`current_encounter_bypassed`, wenn die Begegnung tatsächlich übersprungen
wird; sie zertifiziert dann keinen isolierten Breakpreis. Das gilt ebenso
für einen bereits fest gewählten Auto-Pass. Trace-Rez-Stopquotes folgen
derselben Grenze.
Welche Trace-Wirkung den Run beendet oder weitere Runs sperrt, steht einmal
in [trace-success-run-result.ts](../../../packages/shared/src/trace-success-run-result.ts).
Engine-Auskünfte und KI lesen diese Einordnung. Sie muss jede Wirkungsart
nennen, sonst schlägt die Typprüfung fehl.
Die Post-Rez-Projektion kann während dieses Bypasses eine einzelne feste
innere ICE-Schicht an Run-ID, äußere Instanz und ihren exakten künftigen
Rezpreis binden. Variable Rez-Zweige, Rez-Lifecycle und passive Modifikatoren
bleiben ausgeschlossen. Es entstehen weder neue LegalActions noch eine
Runner-sichtbare Projektion der verdeckten inneren Karte.

`scripts/check-engine-source-structure.mjs` akzeptiert keine relativen
Importzyklen mehr und begrenzt die neuen Run-Module. Die vollständige
Engine-Suite deckt Run, Window, Successful-Run, Replay, StateHash und
Run-End-Continuations gemeinsam ab.

## Gebundene Runstart-Aufklärung und Run-Events

`expose_unrezzed_ice_at_run_start` erfasst die installierten, aktiven eigenen
Quellen beim tatsächlichen Runbeginn. Die erfasste Liste wird nach den
vorhandenen verpflichtenden Runstarteffekten vor der ersten Annäherung
abgearbeitet. Später installierte Quellen erhalten keine rückwirkende
Gelegenheit. Eine aktuelle freiwillige Choice bindet ein oder zwei
verschiedene ungerezzte ICE auf dem angegriffenen Fort vor Kredit- und
Wartungskosten. Verzicht bezahlt nichts. Die bezahlte Auflösung bleibt nach
Quellenwartung erhalten und benutzt für jedes Ziel den bestehenden
Expose-, Prevention- und Ansichtsowner. Erst danach geht derselbe Run weiter;
es entstehen weder ein weiterer Runclick noch zusätzliche Ausstiegsfenster.
Angebote verwenden öffentliche Fortpositionen und verdecken interne Ziel-IDs.
Die Choice trägt die feste Familie `runner_run_start.expose_ice`. Ihr
typisierter Beleg bindet Run, Fort, Quellinstanz, Fähigkeit, Preis,
Auswahlgrenzen und Zustandsversion. Bei der Auflösung gleicht die Engine
diese Angaben mit dem aktuellen Spielzustand ab.

Ein reiner MakeRun-Effekt kann eine negative ganzzahlige
`encounterIceStrengthDelta` tragen. Seine tatsächliche Runner-Quelleninstanz
und Definition bleiben im Run gebunden, auch wenn das Event im Heap liegt.
Der gemeinsame Stärkeowner berechnet den Beitrag für jede Begegnung erneut;
die dauerhafte Kartenstärke wird nicht verändert. Aktuelle und künftige
Engine-Begegnungsquotes verwenden denselben Beitrag.

`successfulRunMustMatchChosenTarget` bindet einen Zusatzzugriff an das beim
Spielen gewählte Fort. Eine Umleitung entfernt den eigenen Bonus, erhält aber
die normalen installierten Zugriffsboni. Ein optionaler
`optional_runner_gain_credits`-Ersatz öffnet vor jeder Breach die aktuelle
Wahl zwischen normalen Zugriffen und dem vollständigen Ersatz. Die bezahlte
Eventquelle kann bereits beim Spielen direkt aus dem Spiel entfernt werden.
Der Ersatz beendet sämtliche Zugriffe einschließlich Root und Zusatzkarten;
der normale Credit-Gain-Owner erzeugt die Credits. Verzicht und nicht passende
oder erfolglose Runs erzeugen keinen Ersatzgewinn.

## Marker beim Run-Beginn

Nach den eigenen Quellen binden beide Einstiege in
[run-start-damage](../../../packages/engine/src/game/run/run-start-damage.ts)
die fälligen Typen und Anzahlen einmal in der gelieferten Reihenfolge.
Die Registrierung gibt die heutige Eingabe vor. Über eine Korp-Wahl ist
damit keine Regelentscheidung getroffen. Vor jedem nächsten Marker und
vor der Annäherung enden die [gebundenen Reaktionen](execution-stack.md#run-beginn-und-erstschaden).
Nur der reguläre Abschluss führt über `finishRunStart` zur Aufklärung
und zum Fort. Bei `endAfterPrevention` desselben Runs warten noch die
bereits verdienten Ziehungen. Dann übernimmt die vorhandene Run-Beendigung,
ohne weitere Marker, Annäherung oder Zugriff. Spielende hat Vorrang.
