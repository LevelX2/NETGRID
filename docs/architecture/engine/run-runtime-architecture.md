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
  bleibt mindestens null. Eine unbekannte zukünftige Zufallswirkung wird
  damit nicht vorweggenommen; die bedingten Effekte bleiben separat sichtbar.
- Aktuelle Rez-Break-Austauschquotes berechnen passive Subroutinen auf
  derselben lokalen Post-Rez-Zustandsprojektion wie die Runquote.
  `fixed-ice-post-rez-state.ts` setzt dafür nur die festen sichtbaren
  Rezflags der Quellinstanz. Eine als gerezzt markierte `VisibleCard`
  bei weiterhin inaktivem `GameState` genügt nicht. Lifecycle und variable
  Choices behalten ihre eigenen Zulassungsgrenzen; RNG, Eventlog und der
  tatsächliche Zustand bleiben unverändert.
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

## Vollständige Fortquote nach äußerer ICE-Installation

Die privaten Corp-`install_card`-LegalActions für ICE enthalten
`postInstallFortRunQuoteJson` mit dem typisierten
`VisibleCorpIcePostInstallFortRunQuote`-Vertrag. Aktion, Quellinstanz und
Definition, Zielserver, projizierter Server sowie die ursprüngliche
StateVersion sind gebunden. `iceOrder` und `ice` folgen derselben kanonischen
Reihenfolge von innen nach außen und enthalten sämtliche ICE des Zielservers
einschließlich verdeckter Corp-Karten und der neuen äußeren Quelle.

Die private LegalAction trägt außerdem die Engine-Domain
`postInstallRezQuoteDomain`: `single_source_rez`, wenn sämtliche bisherigen
ICE bereits gerezzed sind, andernfalls `joint_rez_composition`. Nur diese
Domain entscheidet über den künftigen Nachweis. Ein fehlender oder
unvollständiger Single-Source-Nachweis erlaubt kein Ausweichen auf isolierte
Schichtquotes oder das Kompositionszertifikat. Die aktuelle gequotete
Installationsvorbereitung bleibt eine getrennte Aussage.

`visible-post-rez-run-quote.ts` verwendet für die bisherige einzelne
Quellenquote und die Fortquote denselben hypothetischen Install-State. Die
Fortquote zieht zusätzlich die exakte Installationszahlung der LegalAction
ab, bevor sie kreditabhängige Rez-Lifecycle-Fakten erzeugt. Jede bereits
gerezzte Schicht erhält ihre aktuelle effektive Runquote in diesem neuen
Boardzustand. Jede ungerezzte Schicht erhält ihre eigene feste Post-Rez-Quote
und ihre neu berechnete fixe Installed-Rezkostenquote. Die neue Quelle bleibt
im gemeinsamen Board ungerezzt; ihre eigene Rezprojektion ist ein separater
Zweig. Das ist kein Nachweis, dass alle ICE gemeinsam gerezzbar sind oder dass
das Rezzen einer Schicht die Quotes anderer Schichten unverändert lässt.
`complete:true.rezComposition` zertifiziert diese Unabhängigkeit ausdrücklich
als `independent_fixed_branches` oder meldet `not_certified` mit Ursache.
Nur der positive Engine-Nachweis erlaubt die gemeinsame Bewertung dieser
festen Zweige. Die tatsächliche Finanzierung und die erneute Revalidierung
bleiben erforderlich; das Zertifikat ist kein Zahlungsplan.

`post-install-rez-composition.ts` prüft dafür die expliziten mechanischen
Familien, Definitionfelder, Lifecyclehooks und Modifier auf Abhängigkeiten des
konkreten Rez-Übergangs. Die Schichten dürfen feste Druckroutinen für Runende,
Pay-or-End-Run, Schaden oder Programmtrash sowie ausschließlich eigene konstante
Stärkemodifikatoren tragen, deren Filter von der installierten Position statt
vom Rezstand anderer Schichten abhängen. Diese Routinen und ein bereits abgewickelter
eigener Rez-Lifecycle werden beim Rez einer anderen Schicht nicht ausgeführt.
Als einzelne weitere Runfolgewirkung ist die parameterlose Druckroutine
`set_next_encounter_no_break_subroutines` zugelassen. Ihr sichtbarer fester
Marker `preventsFutureBreaking:true` wird samt Feldoberflächen geprüft;
der Runzustand ändert sich erst beim späteren Abfeuern der Routine. Andere
Runfolgewirkungen werden damit nicht freigegeben.
Abgeleitete Mengen, relative ICE, variable Zweige, neue zusätzliche Rezkosten,
neue Rez-Lifecycle-Effekte einschließlich Einkommen und fremde ICE-Modifier
erhalten weiterhin keinen positiven Nachweis.

Eine kanonische Definition ohne benötigte Runtimefamilie ist durch die zentrale
Cards-Projektion der benötigten Implementierungen belegt. Sie wird von einer
fehlenden erforderlichen Implementierung unterschieden. Im unveränderten
Hintergrund sind nur ausdrücklich geprüfte Varianten zugelassen: feste
Bitpools mit Runnerzug-Refresh, zusätzliche HQ-/R&D-Zugriffe,
feste Installationskostenmodifier von Corp-Rootkarten mit unverändertem Rezstatus,
die Runner-Draw-Replacement-Variante und die eigene Post-Pass-Rückkehr eines ICE
auf einem anderen Fort. Hinzu kommen exakt feldgeprüfte bereits gewertete
Scorezeit-Credit-/HQ-Agenda-Shuffle-Effekte, feste Agenda-Entwicklungsmodifier
gescorter Quellen, der erste Prep-Creditbonus sowie die verzögerte
Installation mit Countdown. Ein öffentlicher Bitpool darf ausschließlich
Programminstallation oder nicht laute ICE-Breaker-Nutzung erlauben; sein
Startzug-Refresh bleibt unverändert. Beim Countdown werden weder vorbereitete
Karten noch ihre Identitäten zur Zertifizierung gelesen.
Kein solcher Score-, Advancement-, Prep-, Installations-, Zug-, Zugriffs-, Zieh-
oder Passvorgang findet im geprüften Rez-Schritt statt; die Installation ist
bereits mit ihrer exakten LegalAction-Zahlung abgeschlossen. Andere Varianten dieser
Familien werden dadurch nicht freigegeben. Der Nachweis bestätigt unveränderte
ICE- und Kostenfakten, keine zukünftigen Traceresultate oder vollständige Partie.
Typgeprüfte vollständige Feldklassifikationen und Laufzeitprüfungen weisen
neue unbekannte Strukturfelder ab. Das verhindert eine stillschweigende
Ausweitung des Zertifikats bei einer Mechanikerweiterung.

Die Hintergrundprüfung umfasst regelwirksame installierte und gescorte
Quellen. Grip, Stack und andere inaktive gegnerische Zonen werden dafür
nicht gelesen. Eine öffentlich vorhandene, gegenüber der Corp verdeckte
Runnerinstallation sperrt hypothetische Runfakten identitätsneutral vor der
Inhaltsprüfung. Derselbe Preflight liest ausschließlich installierte Präsenz,
`faceup === true` und die tatsächliche Runner-Rig-Zone, niemals die verdeckte
Definition. Fort- und Source-Rez-Pakete sind dann ausdrücklich unvollständig
mit `hidden_background_source`; die ältere einzelne Source-Runquote wird nicht
ausgegeben. Auch der separate Zertifizierer verweigert seinen Nachweis.
Auf einem nicht verdeckten Board bleibt ein vollständiger Snapshot auch ohne
Kompositionszertifikat lesbar; er darf dann nicht für eine gemeinsam gerezzte
Fortbewertung verwendet werden.

Variable oder Choice-abhängige Rez-Zweige, fehlende Identitäten oder Quotes,
offene Choices und nicht modellierte Install-/Rez-Lifecycle- oder
Install-Triggerpfade liefern eine ausdrücklich unvollständige Fortquote mit
Ursache und betroffener Instanz. Insbesondere macht ein bisher zulässiger
Minimum-X-Zweig der separaten Quellenquote die Fortquote nicht vollständig.
Es werden keine Teilquotes und keine alten Boardquotes als Ersatz geliefert.
Die Fortquote gelangt weder in Runner-Views noch in öffentliche Events und
wird vor der Match-Offer-Ausgabe entfernt.

Die Engine-Regression
`game/view/visible-post-install-fort-run-quote.test.ts` vergleicht die
Projektion mit echten angebotenen Installationsaktionen und `applyAction`:
Positionsabhängige Stärke wird auf vorhandenen offenen und verdeckten
Schichten neu berechnet, während neue äußere Quellen, leere Forts und neue
Remotes vollständig gebunden bleiben. Die Tests sichern außerdem die
Variablen-/Choice-Grenze, Rez-Einkommen nach Installationszahlung,
Unveränderlichkeit, Side-Safety und deterministischen Replay ab. Eine reale
Rez-Gegenprobe bestätigt den unabhängigen Positionsbonus und weist die
Stärke-/Schadensänderung relativer ICE beim Rez einer anderen Schicht nach.

## Exakte Source-Rez-Zweige nach der Installation

`postInstallSourceRezBranchesQuoteJson` ist ein eigener privater
LegalAction-Vertrag für eine feste oder variable Quelle, wenn sämtliche anderen ICE
des Zielservers bereits gerezzed sind. Der Vertrag
`VisibleCorpIcePostInstallSourceRezBranchesQuote` beschreibt getrennt die
tatsächlich bezahlte After-Install-Baseline `installedIce` und die
vollständig neu gequoteten Forts nach genau einem künftigen Source-Rez.
Er wird weder als normales After-Install-Board noch als unabhängige
Rezkomposition ausgegeben.

Die Branchmenge ist eng: ein fester Preis erzeugt genau einen Zweig mit
`variableRezChoice: null`. Bei X gilt nur der kanonische Mindestwert, bei bezahlten
ETR-Subroutinen nur die erste ETR-Stufe, bei alternativen Subtypen die beiden
kanonisch angebotenen Formen mit jeweils eigenem Preis und Receipt. Jedes
Receipt bindet die aktuelle Installationsaktion, Quelle, Definition,
Zielserver, projizierten Server und ursprüngliche StateVersion. Es enthält
keine erfundene künftige Rez-ActionId. Der Preis betrifft ausschließlich
den Source-Rez; der Installationspreis ist in der Baseline bereits bezahlt.

Ein ausdrücklich benannter Funding-Frame weist vorhandene Credits nach
Installation, `requiredAdditionalCredits`, das angenommene Mindestbudget
vor Rez und die Credits nach Preis und erlaubtem Lifecycle aus. Ein
fehlender Credit erzeugt keinen negativen oder angeblich schon ausgeführten
Rez-State: Der zukünftige Branch gilt nur unter seiner Funding-Vorbedingung.
Das ist keine Zusage, dass eine zusätzliche Finanzierungsaktion verfügbar
ist. Die Quotes gelten für genau diesen Creditframe; eine beliebige weitere
Erhöhung zugunsten einer Reserve wird nicht als invariant bezeugt.

Der gemeinsame kanonische Post-Rez-Projektor liefert nun auch seinen
projizierten Zustand. Dieselbe Mechanik verarbeitet die ausdrücklich
gewählte Variable, den Preis und die bisher erlaubten deterministischen
öffentlichen Corp-Creditgewinne. Danach berechnet die Engine sämtliche
bestehenden ICE inklusive relativer Stärke und Subroutinen im wirklichen
Source-Rez-Board erneut. Weitere ungerezzte ICE, unmodellierter Rez-Lifecycle
einschließlich RNG und offene Choices bleiben unvollständig. Ein gequoteter X-Trace enthält
seinen konkreten Tracewert, keine Zusage eines erfolgreichen Traces.
Die bestehenden OnRez-Creditgewinne sind ausschließlich feste öffentliche
Corp-Gewinne mit vollständig bekannten Effektfeldern. Andere OnRez-Effekte,
auch RNG oder Trace, werden nicht ausgeführt. Gedruckte RNG-/Trace-Routinen
werden durch den Rez ebenfalls nicht abgefeuert; ihre gequoteten Typen
behaupten weder einen Würfelwert noch einen späteren Traceerfolg.

`game/view/visible-post-install-source-rez-branches.test.ts` vergleicht die
Branches mit echten Installations- und Rez-Aktionen. Die Regressionen decken
erste ETR mit ehrlicher Finanzierungslücke, beide alternativen Subtypformen,
Minimum-X-Trace, eine durch Source-Rez veränderte relative Bestandsschicht,
feste Quellen einschließlich Dog-Pile-Empfänger, Lifecycle-Grenzen, native
öffentliche und verdeckte Runnerinstallationen, identische private Payloads
bei reinem Hidden-Identitätswechsel und die private DTO-Ausgabe ab. Die
vollständigen Fortwerte werden mit echten Install-/Rez-Aktionen und Replay
verglichen.

## Allgemeine Asset-/Upgrade-Rezfenster

Ein allgemeines Corp-Rezfenster während eines Runs bietet bezahlbare Assets
und Upgrades in allen Corp-Servern an, auch außerhalb des angegriffenen
Servers. ICE-Rez und fortgebundene Sonderfenster bleiben an ihren Server
gebunden. Begegnungen und laufende Traces öffnen kein zusätzliches normales
Rezfenster. Angebot und Ausführung verwenden dieselbe Engine-Revalidierung;
der Hacker-Tracker-Gegenfall ist durch Engine-Regressionen abgesichert.

## Ausführbare Grenzen

Der PlayerView veröffentlicht `bypassFirstIceRemaining` als öffentlichen
Runzustand. Eine aktuelle ICE-Rez-Austauschquote meldet
`current_encounter_bypassed`, wenn die Begegnung tatsächlich übersprungen
wird; sie zertifiziert dann keinen isolierten Breakpreis. Das gilt ebenso
für einen bereits fest gewählten Auto-Pass. Trace-Rez-Stopquotes folgen
derselben Grenze.
Die Post-Rez-Projektion kann während dieses Bypasses eine einzelne feste
innere ICE-Schicht an Run-ID, äußere Instanz und ihren exakten künftigen
Rezpreis binden. Variable Rez-Zweige, Rez-Lifecycle und passive Modifikatoren
bleiben ausgeschlossen. Es entstehen weder neue LegalActions noch eine
Runner-sichtbare Projektion der verdeckten inneren Karte.

`scripts/check-engine-source-structure.mjs` akzeptiert keine relativen
Importzyklen mehr und begrenzt die neuen Run-Module. Die vollständige
Engine-Suite deckt Run, Window, Successful-Run, Replay, StateHash und
Run-End-Continuations gemeinsam ab.
