# Ability Contract Structure

Status: current

## Ziel

Die CardImplementation-Verträge sind eine rein deklarative, engine-lokale
Sprache. Sie beschreiben zulässige Fähigkeiten, Effekte und Modifikatoren,
führen aber keine Regeln aus, lesen keinen `GameState` und enthalten keine
konkreten Karten-IDs.

`definition-types.ts` bleibt als kleiner Kompatibilitätsknoten bestehen. Neue
Imports dürfen ihn weiter verwenden; neue Verträge werden jedoch in der
passenden Familie definiert.

Öffentliche Eigenboni eines gerezzten installierten ICE können dessen aktuelle
Position `outermost` oder `only` verlangen. Ein geschlossener
`for_each_installed_ice`-Repeat zählt ausschließlich die außerhalb der Quelle
installierten ICE desselben Forts, unabhängig von deren Identität, Rez- oder
Wartungszustand. Engine-Stärke und Laufzeitquotes lesen dieselbe aktuelle
Fortreihenfolge. Der Post-Install-Rez-Beweis prüft den Repeat vollständig: Ein
Rez verändert diese bereits installierten Positionen und Anzahlen nicht.

## Familien

Getaggtenabhängiger Meat-Schaden aus der bestehenden Scored-Agenda-Domäne
erzeugt eine `activated_card_ability` mit kanonischer Capability-Bindung,
explizitem Schadenempfänger und null Creditgewinn. Die Engine-Quote
zertifiziert dieselbe Score-Zone, Bedingung, Kosten und Schadenswirkung wie
die Ausführung. Über die Handgrößenreduktion entscheidet die
[abschließende Schadensauflösung](damage-runtime-architecture.md#nicht-offensichtliche-verträge)
auch nach Ersatz oder Prävention. Der AI-DTO erhält den Empfänger. Der Kosten-Owner trennt
ausgehenden Schaden von Eigenkosten. Die vorherige `gain_credit`-Projektion
wird ersetzt und nicht als parallele Legacy-Aktivierung weitergeführt.

`RunState.startOfRunIceRepositionOpen` markiert das Fenster vor der ersten
Begegnung beziehungsweise Passage. Die Engine bietet kanonische mobile
ICE-Aktionen auch vor bereits gerezztem äußerem ICE und vor dem Zugriff auf
einen ICE-leeren Fort an. Begegnung, Passage und das Schließen des leeren
Startfensters entfernen die Markierung; eine spätere Approach-Position öffnet
sie nicht erneut. Der Dispatcher führt auch
`move_self_to_outermost_position_on_other_fort` über den Fort-Run-Resolver aus.
Das ist keine allgemeine Root-Rez-Freigabe am Runstart. Eine bereits geöffnete
Corp-Priorität führt nach der letzten verfügbaren Root-Rez am leeren Fort
regulär in das Runner-Fortsetzungsfenster zurück.

Für mobiles ICE quotiert
`game/view/visible-mobile-ice-move-quote.ts` die physische Bewegung und Zahlung
sowie den öffentlichen ICE-Pfad vor und nach dem Zonenwechsel. Die Quote
`corpMobileIceMoveQuoteJson` bindet Action, Quelle, Herkunfts-/Zielfort und
StateVersion. Version `corp-mobile-ice-move-v2` bindet zusätzlich einen nötigen
festen Rez und die Credits sowie Agenda-Punkte nach der vollständigen Folge.
Die Projektion der ungerezzten eigenen Quelle verwendet die bestehenden
Rez-Kosten- und Post-Rez-Verträge. Agenda-Punkte bezahlt sie auf ihrem eigenen
State-Klon mit derselben deterministischen Transition
`game/state/corp-agenda-point-cost.ts` wie die Ausführung. Ungerezzte weitere
Zielschichten, variable Rezzes und unprojizierte On-Rez-Effekte bleiben
unvollständig. Die Quote ist Corp-privat; gegnerische Handkarten werden nicht
projiziert. `applyAction` validiert und bezahlt weiterhin jeden tatsächlich
angebotenen Schritt erneut.

Die normale Runner-Run-Aktion kann eine akteursprivate
`runnerPostBreakTrashQuoteJson` tragen. Der Producer
`game/turn/runner-post-break-trash-quote.ts` bindet eigene Hand-/Rig-Quellen und
aktuell gerezzte ICE-Ziele an Aktion, Server und StateVersion. Die Kosten kommen
aus demselben `rezCostForCard` wie das spätere Post-Pass-Fenster; unbekannte
ICE-Identitäten und gegnerische Handkarten werden nicht projiziert. Diese Quote
garantiert keine zukünftige Legalität. Die später tatsächlich angebotene
Post-Pass-Trash-Aktion trägt ihre kanonische Capability-ID und `abilityRef`;
`applyAction` validiert und bezahlt die aktuelle Engine-Aktion erneut.

| Modul                              | Verantwortung                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `definition-core-contracts.ts`     | gemeinsam verwendete Blattverträge für Bedingungen, Kosten, Limits, Access-Zonen und Subroutinen |
| `definition-effect-contracts.ts`   | von der Rules Engine interpretierte Effektkommandos                                              |
| `definition-modifier-contracts.ts` | Kosten-, Stärke-, Prevention-, Trace- und Encounter-Modifikatoren                                |
| `definition-ability-contracts.ts`  | On-play-, Activated-, Lifecycle- und direkte Ability-Verträge                                    |
| `definition-domain-contracts.ts`   | Access-, Run-, Utility-, Lifecycle- und Scored-Agenda-Domänen                                    |
| `definition-card-contracts.ts`     | oberste Ability- und Modifier-Unions für CardImplementations                                     |

Die Abhängigkeitsrichtung verläuft von den Blattverträgen zu Effekten und
Modifikatoren, anschließend zu Ability-/Domänenverträgen und zuletzt zu den
obersten Card-Unions. Zwischen den Familien existiert kein Importzyklus.

`all_of` verknüpft eine nichtleere Liste deklarativer Bedingungen. Die
On-Play-Prüfung wertet sie beim Angebot und bei der Ausführung gegen denselben
aktuellen Zustand aus. `credit_pool_at_least` bindet Seite und nichtnegative
ganzzahlige Mindestmenge an deren aktuellen Creditvorrat, ohne gehostete
Spezialvorräte hinzuzurechnen. Ungültige Schwellen und leere Verknüpfungen
scheitern bei der CardSpec-Validierung und im Engineowner sichtbar.
„Falsch zugestellt“ (MW-R36) kombiniert die Bedingung
`corp_has_installed_unrezzed_ice` mit mindestens zwei aktuellen Korpcredits.
`lose_credits` und `gain_credits` lösen in dieser Reihenfolge innerhalb
desselben Preps auf. Ohne erfüllte Bedingungen gibt es keine Teilwirkung.
Beide tatsächlichen Änderungen verwenden die normale öffentliche
Effektprojektion und den normalen Credit-Gain-Pfad einschließlich Replacements.

`corp_general_credits_at_most` bindet eine nichtnegative ganzzahlige Schwelle
an den aktuellen allgemeinen Corp-Creditvorrat. Der bestehende Producer
`corpGeneralCreditAvailability` wird über die Runtime-Dependency injiziert und
zieht die ausdrücklich zweckgebundene
Installations-/Rezreserve ab. Die On-Play-Legalität wird beim Angebot und
bei der Ausführung erneut geprüft; ein anschließender Creditgewinn muss die
Schwelle nicht weiter erfüllen. Die Bedingung erzeugt weder neue Credits noch
einen dauerhaften Status. C26 und C27 gehören zur normalen CardSpec-Discovery
des Sets `maintenance-window`; ihre direkten mechanischen Tests unter
`tests/maintenance-window/neutral-operations/` verwenden den regulären Katalog
ohne Testadapter.

Bei Corp-ICE-Installkosten übernimmt die Engine die Richtung jedes aktiven
Modifikators in `CostModifierQuote.kind`: `increase` bleibt Aufschlag,
`reduce` wird `reduction`. Quote, LegalAction-Kosten und Payload müssen dieselbe
Aufteilung und denselben Endbetrag ausweisen. Ein Aufschlag darf weder als
Reduktionsbetrag noch als Reduktionsquelle erscheinen. Die Defense-KI prüft
diese Übereinstimmung vor der Zulassung ihrer Installationsroute.

Bei einem Versuch des Runners, installiertes ICE zu trashen, öffnet
`openInstalledIceTrashAttempt` das gemeinsame Schutzfenster. Bei Bootstrap
sind Klick und Abwurf dann bereits bezahlt. Nach dem Verzicht auf den ersten
Schutz kann eine weitere Entscheidung über Damage Control Center folgen.
Solange das ICE noch auf diese Entscheidung wartet, meldet die Engine nur
den Versuch. Der ursprüngliche Akteur bleibt auch bei späterer Ablage
gebunden.

Die [Sperre neuer Forts](../../../packages/engine/src/game/turn/corp-data-fort-lock.ts)
gilt für das Angebot, die erneute Prüfung einer Auswahl und für
`createRemote` selbst. Data Fort Reclamation kann in einem vorhandenen
Fort gewertet werden. Bei aktiver Sperre entfällt die HQ-Auswahl. Eine
leere Auswahl beendet die Folge vor der Installationsvorprüfung.
In beiden Fällen und bei fehlenden Zielen geht das gesamte temporäre
Budget zurück.

Bei erlaubter Erstellung prüft Data Fort Reclamation jede verdeckte
HQ-Karte gegen ein leeres Fort. Für ICE gilt die normale Platzierungsregel,
für Agenden, Assets und Upgrades die reguläre Root-Regel. Die Engine prüft
anschließend die gewählte Reihenfolge auf dem entstehenden Server. So
bleiben reine Zentral-Upgrades wie Simon Francisco bereits aus dem Angebot
ausgeschlossen. Die öffentliche Chronik nennt das Fort und die Zahl der
Installationen. Ein optionaler Rez gibt die Kartenidentität erst nach
erfolgreicher Zahlung frei.

Data Fort Reclamation verwendet für Installation und Rez zuerst das
Budget der Agenda. Die Restzahlung läuft über
[`spendCorpInstallRezCredits`](../../../packages/engine/src/game/payment/corp-install-rez-payment.ts).
So verbrauchen auch Restkosten die verfügbaren Mittel aus Government
Contract. Am Zugende verfällt nur der unverbrauchte Teil.

Bei einem Rez durch eine Agenda prüft die Engine die ausgewählte Variante
und das aktuelle ICE. Dann schließt sie die verbrauchte Auswahl vor dem
Rez. Eine Folgeauswahl wie die Archivwahl von Scrap Eater bleibt bis zur
eigenen Antwort offen. Ein Verzicht beendet nur die jeweilige Wahl.

Die gemeinsame Korp-Zahlung für Installation und Rez verbraucht auch
rungebundene Credits.
Alle temporären Pools sind bereits im angezeigten Guthaben enthalten.
Eine Zahlung wird daher nur einmal zugeordnet: zuerst dem aktuellen
Tracepool, danach dem Runpool, zuletzt dem Installations-/Rez-Pool des Zuges.
Die jeweilige Abschlussbereinigung entfernt ausschließlich ungenutzte Reste.
Beim [erzwungenen Korp-Verlust](../../../packages/engine/src/ability-engine/credit-loss.ts)
verbraucht die Engine zuerst das Guthaben außerhalb des Run-Anteils.
Nur der darüber hinausgehende Verlust mindert den verbleibenden Run-Anteil.
Ein späterer Gewinn erhöht ihn nicht. Der öffentliche Rückgabebeleg nennt
den tatsächlich verbliebenen Betrag.

## Exklusive Operationseffekte beim Ausspielen

Mehrere `on_play`-Capabilities einer Korp-Operation sind nur mit der
ausdrücklichen Kennung `playSelection: "choose_one"` exklusive Spielmodi.
Jeder Modus erhält vor der Zahlung eine eigene kanonisch gebundene
`play_operation`. Eine ungebundene Standardaktion wird nicht angeboten.
Die aktuelle geschlossene Familie erlaubt mindestens zwei Modi mit festen
gedruckten Kosten, je einem öffentlichen positiven Creditgewinn für den
Controller oder einem verhinderbaren Schadenspaket gegen den Runner.
Eine optionale `runner_is_tagged`-Bedingung gilt nur für ihren Modus.
Andere Bedingungen, Zusatzkosten und Effektfolgen werden sichtbar abgewiesen.

`ability-engine/on-play-ability-selection.ts` prüft Familie und Identität;
`game/play/corp-on-play-selection.ts` bindet die aktuellen Angebote.
`applyAction` validiert Seite, Version, Zeitpunkt, Kosten und Modus erneut.
Die normalen Zahlungs-, Credit-Gain- und Schadensowner führen ausschließlich
den gewählten Effekt aus. Die gedruckten Credits und eine Aktion werden
vorher bezahlt; zukünftiger Gewinn finanziert die Zahlung nicht.
Credit-Ersatz und Schadensprävention behalten ihre normalen Fenster.
Vollständig verhinderter Schaden wechselt nicht zum Creditmodus.
Tags werden durch die Bedingung nicht verbraucht. Ohne zusätzliche
Kartengrenze darf jede weitere Kopie erneut bezahlt und gespielt werden.

Ressourcenpayload, KI-Kandidat und Punish-Quote binden dieselbe Capability.
Ein Creditmodus derselben Karteninstanz kann keinen Schadensschritt erfüllen;
Schaden nennt ausdrücklich seinen Empfänger. Das Aktionsmenü übersetzt
Effekt und Betrag aus strukturierten Daten, ohne den eigenen Kartennamen
zu wiederholen. Die öffentlichen Ereignisse zeigen nur tatsächliche Folgen
beziehungsweise ein ausdrücklich noch offenes Schadensfenster.
Die Vertragsgrenzen prüft `on-play-ability-selection.test.ts`; native
Engine-, KI- und Replay-Szenarien liegen unter
`tests/maintenance-window/field-operations-budget/`.

## Gebündelte HQ-Upgradeinstallation

`install_hq_upgrades_same_fort_then_draw` verwendet den normalen Root-
Installationsowner. Bauhof Sieben / Assembly Yard Seven (707, MW-C46)
bezahlt eine Aktivierungsaktion und installiert ein oder zwei verschiedene
HQ-Upgrades auf einem gemeinsamen Fort. Die erste verpflichtende private
Auswahl bindet das Fort, einschließlich eines neu angelegten Remotes.
Weitere Installationen sind freiwillig; jede prüft aktuelle Kosten,
Einzigartigkeit, Zielbeschränkungen und Regionsersetzung erneut.

`game/install/hq-upgrade-install-sequence.ts` hält die bezahlte Quelle,
die ursprünglichen HQ-Karten, tatsächliche Installationen und das konkrete
Fort im deterministischen Zustand. Normale Installationsfolgen dürfen die
Sequenz unterbrechen. Der Nach-Aktions-Abschluss setzt sie erst nach deren
Auflösung fort. Ohne erste legale Installation wird keine Aktivierung
angeboten. Nach mindestens einer Installation folgt genau ein normaler
Ziehvorgang; Ziehersatz hält den Abschluss offen, leeres F&E folgt der normalen
Niederlage. Gezahlte Schritte werden nicht wiederholt. Neu gezogene Karten
gehören nicht zur laufenden Installationsauswahl.

Die öffentliche Chronik nennt Quelle, Fort, tatsächliche Anzahl, Kosten und
Ziehstatus; unbekannte HQ- und Ziehkarten bleiben privat. Die nativen
Szenarien liegen unter `tests/maintenance-window/assembly-yard-seven/`;
`assembly-yard-seven-chronicle.test.ts` prüft DE/EN/FR aus beiden Sichten.

## Karten aus dem Spiel bewegen

`moveCard` in `game/state/move-card.ts` ist der gemeinsame Owner für den Wechsel
einer Karte in eine Zone außerhalb der Installation. Die Funktion liest die
Karte erst nach `removeFromAllZones`. Marker, Hosting, Stärke und Quittungen
der bisherigen Installation können deshalb nicht zurückgeschrieben werden.
Das gilt auch für Programme auf Microtech Backup Drive und für Agendas, die
als Programm lagen oder verspätet gewertet werden.

Verhinderung, MU, gehostete Karten, Austrittseffekte und öffentliche Ergebnisse
bleiben beim aufrufenden Ablauf. Wechsel zwischen zwei installierten Positionen
gehören nicht hierher, weil die Installation bestehen bleibt. Neue Wege aus dem
Spiel verwenden `moveCard`; bestehende Einzelwege werden bei der nächsten
fachlichen Änderung umgestellt.

## Stärke beim Verlassen der Runner-Installation

Die Runner-Lifecycle-Pfade für Trash, Batch-Trash, Rückgabe und Entfernung aus
dem Spiel bereinigen die Stärke der verlassenen Installation nach dem
Zonenwechsel. Dasselbe gilt beim Ablegen eines Programms auf Backup-Speicher.
`clearDepartedBreakerStrength` entfernt den Instanzmodifikator sowie an dieses
Ziel gebundene Run-/Zugboni und aufgelöste Runstart-Stärke. Andere Ziele und
deren bereits erzeugte Boni bleiben erhalten, auch wenn die verlassene Karte
deren ursprüngliche Quelle war. Eine Wiederverwendung derselben Karten-ID
übernimmt keine Stärke aus der früheren Installation. Die PlayerView zeigt
den bereinigten Engine-Zustand; die UI kaschiert keine verbliebenen Boni.

## Verfügbarkeit gebundener Effektziele

`canResolveOnPlayCardImplementationAbility` prüft vor dem Erzeugen einer
LegalAction, ob der deklarierte Effekt seine erforderlichen aktuellen Ziele
noch auflösen kann. Ein erfolgreicher Run bleibt Turnhistorie, auch wenn der
betroffene Remote beim anschließenden Trash seiner letzten Karte verschwindet.
Der Effekt `trash_rezzed_ice_on_last_successful_run_fort_and_add_tags` benötigt
dagegen weiterhin einen existierenden Fort. Ein existierender Fort ohne rezzed
ICE erfüllt diese Zielbindung; dessen leere Zielmenge wird regulär gequotet.
Quote und Ausführung behalten ihre strikten Bindungsprüfungen.

## Verzögerte Programminstallation

Beim letzten Shell-Counter prüft die verzögerte Installation legale
Program-Hosts über den gemeinsamen `canHostProgramOnDaemon`-Vertrag. Die
Zielquote berücksichtigt ausdrücklich entfernbare installierte Programme im
jeweiligen Host. Auch ein voller Host bleibt damit wählbar, wenn die neue
Karte nach entsprechendem Trash dessen MU- und Kartenanzahlgrenzen einhält.
Karteneignung und übrige Hostingregeln werden dabei nicht gelockert.

Der Runner wählt vor Counterentfernung und Installation zwischen normalem
Programmspeicher und einem passenden installierten Host. Reicht dessen
Kapazität nicht aus, folgt eine an diesen Host gebundene Programmtrashwahl;
sie bietet ausschließlich dessen installierte Programme an. Das Freigeben
von Hostspeicher verändert die normalen Runner-MU nicht. Die normale
Installation verwendet weiterhin ihre eigene MU-Freigabe.

Hostexistenz, ausgewählte Programme, verbleibende Kapazität, Zielkarte,
Quelle und letzter Counter werden bei der Auflösung erneut validiert.
Unzureichende, fremde, doppelte und veraltete Auswahlen scheitern ohne
Zustandsänderung. Erst nach erfolgreicher Freigabe werden letzter Counter
und Installation abgeschlossen. Die gemeinsame Rig-Finalisierung setzt `hostedOn` und
belastet bei Hosting keine Runner-MU; On-install-Effekte bleiben erhalten.
Bezahlte Counterentfernung und Zugbeginn nutzen dieselbe Platzierungswahl;
der Zugbeginn wird erst nach abgeschlossener Platzierung beziehungsweise
anschließender Speicherfreigabe fortgesetzt. Die Originalset-Regressionen
prüfen volle/freie normale MU, bezahlte und Startzug-Installation, Evil Twin,
Cloaks Installations-Credits, Mehrfachtrash, Revalidierung und Replay/StateHash.

## Öffentliche Runner-Vorbereitung

`visibleProgramHostInstallVariants` projiziert aus sichtbarem Programm und Rig
freie zulässige Hosts, belegte MU, Anzahlgrenzen, Subtypgrenzen und die resultierende
Breaker-Stärke. Unbekannte erforderliche Fakten liefern eine explizite unvollständige
Quote. Dies autorisiert keine Installation; LegalActions und applyAction bleiben
maßgeblich. Die Projektion umfasst freie Hostplätze, keine zukünftigen Programm-
Trash- oder Austauschentscheidungen.

Die PlayerView veröffentlicht außerdem `runnerNextTurnCreditClicks` als konservativen
Basishorizont: normale nächste Runner-Aktionen abzüglich bestehender Aktionsschuld
und eines reservierten Run-Klicks. Zusätzliche freiwillige Kartenaktionen, neue
Handkarten und optionale Einkommen sind nicht enthalten. Die Projektion liest
keine gegnerische Hand und verändert den Spielzustand nicht.

`runnerNextRunBadPublicityCredits` zeigt beiden Seiten den öffentlichen
Pool für den nächsten Runstart, sofern dieser unter derselben Regel wie der
tatsächliche Runstart verfügbar und positiv ist. Der laufende Run führt
seinen eigenen verbleibenden Betrag. Beide Werte beziehen sich ausschließlich
auf Run-Zahlungen. Die allgemeinen Credits bleiben unverändert.

## Encounter-Zahlungsgruppen

Eine Encounter-Continue-Action unterscheidet ihre unmittelbar aufzulösende
Gruppe (`encounterSubroutineIds`, `unbrokenSubroutineCount`) von der ganzen
noch offenen Menge (`encounterRemainingSubroutineIds`,
`encounterRemainingSubroutineCount`). Die zweite Quote entfernt bereits
gebrochene, aufgelöste, ignorierte und durch Trode Set ausgeschlossene
Subroutinen. Sie enthält auch Wirkungen hinter einer weiteren Zahlungsgrenze.
Beide Quotes stammen aus demselben aktuellen Encounter. Die Zusatzfakten
ändern weder Action-ID, tatsächliche Teilkosten, Auflösungsreihenfolge noch
StateHash und werden nur über die aktuelle actor-private LegalAction geliefert.

## Verpflichtende Kreditzahlungen

Im aktuellen ICE-Approach kann eine kostenlose reine Root-Rez die gebundene
Discount-Rez des bereits angegriffenen ICE vorbereiten. Die actor-private
`CorpRootRezDiscountedIceQuote` verwendet dieselben Quellenlimits und
`quoteCorpRezCost` wie die wirkliche nächste Aktion. Sie verändert keinen
Zustand und enthält keine zukünftige Action-ID. Rezz-Effekte außerhalb der
reinen Discount-Fähigkeit, variable ICE und Zusatzkosten erhalten diese
begrenzte Quote nicht. Ausführung und StateHash bleiben unverändert; jede
tatsächliche Folgeaktion wird nach dem Rez neu erzeugt und validiert.

Aktive verpflichtende Corp-Kreditzahlungen stammen aus dem aktuellen
Engine-Zustand, nicht aus Karten im Archiv oder historischen Kreditaufnahmen.
Die eigene Corp-PlayerView trägt bei aktiver Verpflichtung
`corpEndTurnCreditObligation` mit aktuellem Betrag, StateVersion,
Corp-Zugende als Deadline und Niederlage bei Nichtzahlung. Die Runner-Sicht
erhält dieses private Planungsfeld nicht. Projektion und Anwendung verändern
die bestehende Zahlungs- und Ablöseregel nicht.

## Agenda-Anforderung

`effectiveAgendaDifficulty` verbindet die gedruckte Anforderung mit aktiven
deklarierten `agenda_difficulty`-Modifikatoren und dem ausdrücklich gebundenen
Server-Run-Counter-Zuschlag. PlayerView, Installations-/Score-Quotes,
LegalActions und Ausführung verwenden diese gemeinsame Berechnung.
Bekannte Agendas im Remote-Root erhalten in der Kartenansicht bei einer
Änderung zusätzlich `agendaDifficultyModifier`. Der Wert ist die Differenz
zwischen der wirksamen Anforderung nach der Untergrenze von null und der
gedruckten Anforderung. Das Karten-Badge zeigt diese vorzeichenbehaftete
Differenz. Der Tooltip nennt den gedruckten und den aktuellen Wert.
`fortRunWindows` beschreibt ausschließlich Run-Zulässigkeit; daraus wird kein
Agenda-Rabatt abgeleitet. Ein Regionsrabatt wie Washington wird nur einmal über
den deklarierten Modifikator angewendet.

## Gleichzeitige Lifecycle-Fähigkeiten

`CardLifecycleTriggeredAbilityImplementation.simultaneousResolution` ist eine
ausdrückliche Autoren-Garantie, keine aus den Effekten geratene Optimierung.
`order_independent_between_copies` erklärt ausschließlich, dass gleichzeitig
fällige Kopien derselben Kartendefinition unter dem aktuellen Regelvertrag in
beliebiger Reihenfolge aufgelöst werden dürfen.

Eine Runtime darf diese Garantie nur verwenden, wenn alle offenen Quellen
Kopien derselben Definition sind, jede fällige Lifecycle-Fähigkeit die Garantie
trägt und keine Quelle einen zusätzlichen Startpfad besitzt. Gemischte,
unmarkierte oder mehrdeutige Mengen bleiben fail-closed bei der regelkonformen
Spielerwahl. Der Vertrag autorisiert weder Karten-ID-Sonderfälle noch eine
allgemeine Äquivalenzanalyse beliebiger Effekte.

## Optionale Tag-Entfernung beim Spielen

Ein gedruckter Runner-On-Play-Effekt `remove_tags/up_to_amount` bietet jede
zulässige Menge von null bis zum kleineren Wert aus vorhandenen Tags und
gedrucktem Maximum als eigene `play_event`-Aktion an. Die Auswahl bleibt an
Quelle, kanonische Fähigkeit, `removeTagAmount`, Action-ID und StateVersion
gebunden. Die Engine erzeugt diese Angebote; der Spieler sendet ausschließlich
die gewählte Action-ID. Die Credit- und Aktionskosten bleiben für alle Mengen
gleich. Nachfolgende normale Effekte werden unverändert ausgeführt.

Der aktuelle Mengengenerator behandelt genau einen Tag-Entfernungseffekt an
erster Effektposition. Mehrdeutige oder vorangehende Effekte scheitern mit
einer strukturierten Diagnose. Die Ausführung revalidiert die gewählte Menge
gegen die aktuelle Tagzahl und dasselbe gedruckte Maximum. Die Modi `amount`
und `all` erhalten keine zusätzliche Mengenauswahl. Null ist eine ausdrücklich
gewählte Wirkung; ein fehlender oder ungültiger Wert ist keine Nullauswahl.
Die normalen Testfälle für Classic Meat Upgrade erhalten damit Draw und
Double-Kosten bei jeder erlaubten Entfernung. Das schaltet keine neuen
Karten in den normalen Pool frei.

## Guard

`check:engine-source-structure` begrenzt `definition-types.ts` auf 20 Zeilen,
erwartet genau sechs Familienmodule, begrenzt jedes auf 1.200 Zeilen und
verwirft ausführbare Statements. Damit kann weder der frühere Monolith noch ein
neuer Runtime-Seiteneffekt unbemerkt zurückkehren.

## Aktivierte Fähigkeiten nach der letzten Runneraktion

Die Runner-Hauptphase hält bezahlbare deklarative aktivierte Fähigkeiten
auch bei null verbleibenden Basisaktionen offen. Der kanonische Generator
prüft Timing, aktuelle Kosten, Counter, Ziele und Limits; eine fehlende
Basisaktion sperrt nur tatsächlich aktionspflichtige Fähigkeiten. Vor dem
Zugende stehen daher kostenlose Socket-Konversionen weiter zur Verfügung.
`applyAction` revalidiert unverändert Seite, StateVersion und Kosten.

## Suche auf die Hand und Entfernung als Aktivierungskosten

`search_stack_to_grip` kann mit `non_icebreaker_program` und `optional: true`
eine freiwillige Nicht-Icebreaker-Suche ausdrücken. Derselbe reine Filter
prüft Angebote und aktuelle Choice-Ziele. Auch null gewählte Karten und ein
leerer Stack führen durch den normalen Shuffle-/Replay-Pfad; es entsteht
kein erfundenes Kartenziel. `search_trash_to_grip` mit `faceup_program` bindet
nur aktuell offene Heap-Programme. Der aktive Offer-Owner veröffentlicht diese
zulässigen Instanz-IDs für die eigene KI; die Choice prüft sie erneut.

`remove_source` ist eine einmalige Kostenart für eine installierte
Runnerquelle. Der normale Lifecycle-Owner führt Leave-Play-, Hosting-, MU-
und Counter-Cleanup aus und bewegt die Quelle direkt in die öffentliche
Removed-from-game-Zone. Das ist kein Trash und kein vorübergehender Heap-Zugriff.
Währung, Aktion und Quellenzustand werden vor Bezahlung erneut geprüft.

`trash_runner_resources` ist die öffentliche Corp-Operationsfamilie mit einer
Mindestzahl offener Ressourcen und genau einem Ziel. Die vorhandene Multi-Trash-
Choice und die normalen Prevention-Fenster lösen sie auf. Die getrennte
getaggte Ressourcenfamilie behält ihre Tagbedingung und ihre bisherigen Grenzen.

## Enthüllte Stack-Installation und Selbsttrash

`game/hidden-zone/revealed-stack-install-trash.ts` bindet nach der Programmwahl
Quelle, Run und ursprüngliche Choice in `pendingRevealedStackProgramInstall`.
Der Selbsttrash nutzt das gemeinsame Installed-Trash-Fenster und dessen
Finalresolver. Nach Schutz, Verzicht oder Backup-Zielersatz wird dieselbe
Auswahl genau einmal fortgesetzt. Die tatsächliche Quellposition entscheidet
über freigewordene MU; eine erhaltene Box bleibt speicherpflichtig. Benötigte
Speicherbereinigung nutzt die bestehende Hidden-Search-Installationschoice,
ohne Quelle erneut zu trashen, Programmauswahl zu öffnen oder Kosten zu zahlen.
Die Nutzungssperre bleibt an Quelle und aktuellen Run gebunden.

Der private Fortsetzungszustand wird nicht projiziert. Öffentliche Ereignisse
tragen nur die zuvor enthüllten Definitionen, den aktuellen Installationsstatus
und tatsächliche Schutz-, Zahlungs- oder Backup-Folgen. Schutzreceipts werden
vor On-install-Effekten gebunden, damit diese den verursachenden Schutz und
seine Kosten nicht überschreiben. Nach einer MU-Unterbrechung wird der bereits
veröffentlichte Schutz nicht nochmals als neue Zahlung erzählt.
`mystery-box-trash-prevention.test.ts` prüft die native Auflösung und Replay.
