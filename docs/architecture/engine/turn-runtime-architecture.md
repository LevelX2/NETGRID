# Turn Runtime Architecture

Status: E09 produktiv

Der zentrale Spielabschluss in `checkWinConditions` entfernt eine noch offene
`pendingChoice`, sobald das Spiel durch Agendapunkte oder einen bereits
feststehenden Gewinner beendet ist. Ein beim terminalen Werten gestarteter
optionaler Folgeeffekt erzeugt nach Spielende keine weitere Eingabe und keine
Choice-Quote ohne LegalAction. Nichtterminale Wertungsfolgen behalten ihre
native Auswahl. `terminal-score-choice.native.test.ts` prüft beide
ICE-Installationsfamilien, beide PlayerViews und das Ereignis-Replay.

Die [Verwaltung gebundener Aktionen](../../../packages/engine/src/game/state/restricted-action-grants.ts)
speichert jede Berechtigung einmal in den Zugdaten der jeweiligen Seite.
Sie verknüpft Karteninstanz und CardSpec mit erlaubter Aktion, Kartentyp,
Restmenge, Kostenprofil und Ablauf. Angebot und Ausführung verwenden
dieselben Bedingungen. Kartenspezifische Zähler in Aktions- und
Ereignisdaten werden daraus abgeleitet.

- Valu-Pak gewährt fünf aufeinanderfolgende Programminstallationen und
  einen temporären Credit, der nur für diese Installationen gilt. Der Club
  der Monatsbeta gewährt drei solche Aktionen ohne Zusatzcredit. Während
  der Folge sind andere klickpflichtige Aktionen auch dann gesperrt, wenn
  noch reguläre Klicks verfügbar sind. Beim Stopp bleiben diese Klicks
  erhalten und ein ungenutzter temporärer Credit verfällt.
- Edgerunner gewährt der Korp drei Installationen. Nur alle drei zusammen
  lassen sich in eine Virusbereinigung umwandeln. Nach der ersten und
  zweiten Installation hat die Korp zuerst Priorität. Im [Fenster](../../../packages/engine/src/mechanics/restricted-install-paid-window.ts)
  sind jeweils zulässige klickfreie Fähigkeiten möglich, bei der Korp
  auch Asset-/Upgrade-Rez und Wertung. Eine Auswahl unterbricht das
  Fenster. Zwei aufeinanderfolgende Pässe beenden es. Jede genutzte
  Fähigkeit, jeder Rez und jede Wertung unterbrechen die Passfolge.
  Nach zwei Pässen kann die Korp die nächste Installation durchführen oder
  auf den Rest verzichten. Reguläre Klicks bleiben erhalten.
- Die klickfreie Hardware-Installation ist optional. Die verbrauchte
  Berechtigung bleibt bis zum Zugende vermerkt, damit ein weiteres
  Exemplar der Quelle keine zweite Aktion gewähren kann.

Bei einer Speicherwahl bleibt die ursprüngliche Berechtigung intern an die
Fortsetzung gebunden. Ziel, Host und Zahlungsvariante bleiben erhalten.

Für eine Runner-Installation mit einer allgemeinen Zusatzaktion aus
`actionEconomy.grants` hält die Engine die Bindung während der Speicherwahl
oder eines Bankfensters privat fest. Vor der Fortsetzung prüft sie Quelle,
Ziel, Zug und Restmenge. Ein Abbruch der Speicherwahl lässt die Verpflichtung
und den Klick bestehen. `spendInstallClick` verbraucht die Zusatzaktion
zusammen mit dem Klick. Der allgemeine Abschluss der Aktion rechnet diese
Installation kein zweites Mal ab. Die Chronik zählt den Klick beim Bezahlen,
auch wenn erst eine Auswahl die Installation abschließt.

Ein gehostetes Programm belegt den Speicher des Hosts. Die öffentliche
Installation nennt den tatsächlich verwendeten Host über `hostDefinitionId`.

Die [Programminstallation](../../../packages/engine/src/game/turn/runner-program-install-offers.ts)
ermittelt die zulässigen Varianten aus `installTargetBinding` einmal je
Programm. Jede zulässige Platzierung erhält die passende Auswahl aus
installiertem ICE oder Icebreaker-Typ. Der Host bleibt ein eigenes Ziel.
Fehlt ein zwingendes ICE, gibt es auch bei freier Hostkapazität kein
Angebot. Die Auswahl wird vor der Aktionskennung gebunden und bleibt
bei einer Zahlungsvariante und bei vorherigem Programmtrash erhalten.

Die [gemeinsame Zielauswahl](../../../packages/engine/src/game/install/runner-program-install-targets.ts)
unterscheidet eine Installation ohne Ziel von einer Pflichtwahl ohne
legales Ziel. Bei der privaten Stack-Suche folgt die Zielwahl auf eine
eventuelle Speicherfreigabe. Die Bindung enthält die physische
Programmkarte. Bei verzögerter Installation wird das Ziel zusammen mit
dem Host gewählt und über die Speicherfreigabe hinweg gehalten. Das
letzte Entfernen eines Shell-Counters erfordert ein zulässiges Ziel.
Bei der Auflösung prüft die Engine die Instanz und ihre Installation
erneut. Die Spielersicht erhält für verdecktes ICE nur Fort und Position.

Ein Daemon darf bei der Installation in einem anderen Daemon liegen und
selbst Programme aufnehmen. Das gilt auch für zwei Exemplare von Afrit.
Jeder Host zählt nur die MU seiner direkten Gäste. Für die Stärke eines
Icebreakers zählt ausschließlich sein direkter Host. Ein voller Daemon
erlaubt eine Installation mit Programmtrash, wenn das neue Programm nach
dem Entfernen direkter Gäste hineinpasst. Das Angebot bindet den Daemon über
`hostOnCardId` und nennt die fehlenden MU in `runnerHostMemoryToFree`.
Die Fortsetzung behält Host, Ziel und Zahlung. Vor dem Bezahlen prüft die
Engine die gewählten Gäste und die erreichbare Kapazität erneut. Ein
ausgewählter Gast wie die Zetatech-Installationshilfe kann gemäß seinem
Zahlungsvertrag noch zur Installation beitragen. Nach dem Trash prüft die
normale Installation den Host am aktualisierten Brett. Die Runner-MU
bleiben dabei unverändert. Bereits installierte Programme lassen sich durch diese
Aktion nicht umhängen. Siehe [Errata 1.70, Afreet](../../source/Netrunner%20Errata%201.70.md#L1448).
`canHostProgramOnDaemon` prüft das Angebot und die Ausführung,
`visibleProgramHostInstallVariants` die öffentliche Projektion. Verlässt der
äußere Daemon das Spiel, erfasst der Programmtrash auch die nachgeordneten
Programme. Für die [Rückgabe installierter Programme](#rückgabe-installierter-programme)
gilt derselbe Ablauf für die Gäste.

Fehlen im Rig MU und ist beim allgemeinen Programmtrash kein Host vorgegeben,
ermittelt die Engine aus den angebotenen Karten die möglichen Austauschziele
in `programInstallMemory.daemonTargets`. Das gilt auch beim Fortsetzen einer
offenen Auswahl. Sind alle markierten Programme direkte Gäste desselben
geeigneten Daemons und benötigt die Installation dort Platz, wird dieser
Daemon zum Ziel. Es zählen nur die dort frei werdenden MU. Bei ausreichenden
Rig-MU bleibt das Rig Ziel der allgemeinen Aktion. Ein ausdrücklich gewählter
Host bleibt gebunden. Die Engine berechnet die Ziele vor der Zahlung erneut.

Direkte Runner-Ziehaktionen veröffentlichen dieselbe aktuelle Brutto-/Abgabe-/
Nettoquote für Basisdraw, Event und installierte Fähigkeit. Die Quote zählt
den begrenzten Stackbestand und die verpflichtende Ersatzkartenabgabe; der
Verbrauch einer gespielten Eventkarte bleibt ein zusätzlicher eigener Preis.
Nur gerezzte installierte Corp-Rootquellen zählen als sichtbare Drawsteuer.
Eine weitere separate Ziehsequenz hinter einer noch offenen Rücklegewahl
erhält keine erfundene exakte Gesamtquote und scheitert strukturiert.

Gemischte Geld-/Ziehfolgen erhalten zusätzlich `runnerDrawTaxQuote`, gebunden
an Aktion, Quelle, Kosten und StateVersion. Der gemeinsame Ability-Producer
verwendet injizierte Ausführungsports für Zahlung und Creditgewinn und zählt
nur die aktuelle direkte Ziehfolge. Spätere Corp-Rez- und Tagantworten sind
nicht vorweggenommen; nicht geschlossene Effektfolgen bleiben ausdrücklich
unbekannt. Event und aktivierte Fähigkeit teilen diesen Producer. Private
Quotes werden aus nummerierten öffentlichen Angeboten entfernt.

`CardEffectDrawContinuation` bindet bei unterbrochenen On-play- und
Aktivierungseffekten Quelle, Effektposition, ursprünglichen Payload und
Creditgewinnordinal. Corp-Ziehen nutzt die bestehende Corp-Drawtransaktion;
Runner-Ziehen hält `pendingCardEffectDrawContinuation`, bis Draw und
verschachtelte Choices abgeschlossen sind. Der bestehende After-Action-Hook
setzt den Rest genau einmal durch denselben Interpreter fort. Kosten werden
nicht erneut bezahlt. Eine dabei neu gestartete Runner-Ziehfolge erhält ihre
Origin-Action erst nach diesem Hook. Zustandsvalidierung und deterministisches
Replay prüfen die Bindungen.

`runnerVirusCounterEffectThreshold` veröffentlicht als statischen öffentlichen
Regelfact die kleinste positive Wirkungsschwelle eines nativen Countertyps.
Die Quelle sind die aktuellen mechanischen CardSpec-Projektionen, einschließlich
expliziter Schwellen, Countergruppen und Per-Counter-Formeln. Unbekannte oder
widersprüchliche Mechaniken scheitern strukturiert. Der Fact behauptet weder
einen aktuellen Trigger noch einen sicheren Ertrag und benötigt keine
verdeckten Spielzustandsdaten. Globale Poolwirkungen bleiben von der
fortdauernden Installation des ursprünglichen Programms getrennt.

## Ziel

Die Turn-Runtime bildet mehrere eigenständige Zustandsmaschinen ab. Sie darf
nicht wieder zu einem Resolver-Monolithen zusammenwachsen, weil Turn-Ende,
Discard, Corp-Turnstart, Runner-Turnstart und automatische Effekte
unterschiedliche Fortsetzungs- und Sicherheitsverträge besitzen.

## Aufteilung

| Modul                                    | Verantwortung                                                      |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `turn-runtime-resolvers.ts`              | kleiner Composition Root und öffentliche Port-Vollständigkeit      |
| `turn-effect-runtime-resolvers.ts`       | typisierte automatische Effekte und Public-Payload-Metadaten       |
| `turn-end-runtime-resolvers.ts`          | End-of-Turn, Tag-Fortsetzung, Discard und temporäre Rückgaben      |
| `turn-corp-start-runtime-resolvers.ts`   | Corp-Turnstart, wiederkehrende Corp-Effekte und Virus-Counter      |
| `turn-runner-start-runtime-resolvers.ts` | Runner-Turnstart, Delayed Access und Zufallseffekte               |
| `turn/runner-start-virus-look.ts`         | fällige private Blicke aus gemeinsamen Viruszählern                |
| `turn-runner-start-ordering.ts`          | konservative Automatik und Sicherheitsgrenze für Startquellen      |
| `turn-corp-start-ordering.ts`            | aktive Korp-Quellen und zusätzliche Startpfade für die Kopienprüfung |
| `turn-start-copy-ordering.ts`            | gemeinsame deterministische Auswahl unabhängiger Korp-/Runner-Kopien |
| `turn-action-economy-runtime.ts`         | bereits separierte Aktionsökonomie und Restricted-Action-Grants    |
| `turn-start-tag-continuation.ts`         | persistierte Fortsetzung nach Tag-Präventionsfenstern              |

Der Composition Root baut alle Teilports über ein stabiles `TurnRuntimePort`-
Link-Objekt auf. Ein Teilresolver liest einen fachfremden Link erst bei der
späteren Ausführung einer Aktion. Während der Factory-Erzeugung wird kein Link
aufgerufen und keine Momentaufnahme des unvollständigen Ports angelegt.

## Invarianten

Eine Pending Choice bindet die Aktion zunächst an ihre aktuelle Choice-ID.
Die Engine leitet sie an den zuständigen Resolver weiter. Der Schadenspfad
besitzt eigene Handler für Prävention, Ersatz und Wiederaufnahme. Eine
Auswahl ohne zuständigen Resolver führt zu `ERR_INVALID_CHOICE`. Auswahl
und Zustand bleiben dabei erhalten.

Die aktuelle Corp-Score-LegalAction einer Agenda mit verpflichtendem
Startdraw enthält eine StateVersion-gebundene Quote der bisherigen und
zusätzlichen Pflichtdraws sowie der tatsächlichen Punkte nach dem Score.
`mandatory-agenda-draw-sources.ts` und `corp-mandatory-virus-draw-count.ts`
speisen sowohl die wirkliche Startauflösung als auch diese Projektion.
Optionale Draws, weitere Ersatzwirkungen und gegnerische Folgeaktionen sind
damit nicht als sicher zertifiziert. Die Projektion verändert keine
Legalität, Karten oder Zufallszähler und erscheint nur in eigenen Corp-Actions.

- Turn-Ende schließt verzögerte Schäden, temporäre Installationen,
  Verpflichtungen und Discard in der bestehenden Reihenfolge ab.
- Tag-Präventionsfenster setzen nur über die persistierten Continuation-Verträge
  fort; Cursor und Quellenidentität werden erneut validiert.
- Automatische Effekte bleiben der gemeinsame typisierte Nachweis für
  Chronicle, Replay und öffentliche Payloads.
- Zufall am Turnstart verwendet weiterhin Seed, RandomCounter und die
  bestehenden RandomDrawRecords.
- Private Corp- oder Runner-Kartenauswahlen werden nicht durch automatische
  Effektmetadaten öffentlich gemacht.
- Mehrere Korp- oder Runner-Startquellen werden nur dann ohne Choice in sortierter
  Karteninstanz-Reihenfolge aufgelöst, wenn der deklarative Ability-Vertrag
  alle offenen Quellen als reihenfolgenneutrale Kopien derselben Definition
  ausweist und keine Quelle einen weiteren Startpfad besitzt. Vor jeder
  Auflösung gelten die bestehenden Fälligkeits- und Quellenprüfungen erneut.
  Ein verschachteltes Auswahlfenster hält die Auflösung unmittelbar an.
- Die Teilmodule enthalten keine neue Kartenregel; sie verdrahten nur die
  bereits vorhandenen Turn-Verträge.

## Kostenloser Rez am Runner-Zugende

Der [erneute Rez](../../../packages/engine/src/game/turn/temporary-named-ice-rez.ts)
verbraucht das aktuelle Ziel vor der Ausführung. Öffnet der Rez eine
[Archivwahl](../../../packages/engine/src/game/rez/corp-archives-ice-host-rez.ts),
bleibt die Korp am Zug. Die Fortsetzung `temporary_named_ice_rez` bindet
Ursprungsaktion, Version, ICE-Instanz, Definition, Fort und Position.
Die Engine prüft die Nullkosten beim Rez und den Standort vor der
Archivwahl. Nach der Wahl fährt sie mit der übrigen Liste fort oder
beginnt die Ablagephase des Runners. Frühere Zugende-Effekte werden
nicht erneut ausgeführt. Die Archivwahl beim Annähern an ICE führt
weiterhin in die Begegnung.

## Rückgabe installierter Programme

[Zugende](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts)
und Zugriff verwenden für Sneak Preview und Viral Breeding Ground dieselbe
[Programmrückgabe](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts#L435).
Sie löst zuerst den [Programmtrash](../../../packages/engine/src/game/state/runner-program-trash.ts)
für die installierten Gäste aus. Verschachtelte Gäste verlassen das Rig von
innen nach außen. Der Daemon geht anschließend auf die Hand. Nur tatsächlich
belegte Runner-MU werden frei. Das entspricht den
[Errata zu Afreet](../../source/Netrunner%20Errata%201.70.md#L1461).

Die Rückgabe durch [Sneak Preview](../../source/Netrunner%20Errata%201.70.md#L2385)
gilt für die ursprüngliche Installation. Beim [Abgang aus dem Rig](../../../packages/engine/src/game/state/zone-mutation.ts)
verfällt der Eintrag in `temporaryProgramInstallReturns`, auch beim Ablegen
auf Microtech Backup Drive. Eine spätere Neuinstallation derselben Karte
bleibt davon unberührt.

Viral Breeding Ground meldet die Anzahl der getrashten Gäste in
`daemonHostedTrashCount`. Bei der temporären Rückgabe nennt das öffentliche
Ereignis die zurückgenommenen Programme in `returnedCardDefinitionIds`.
Nur bei tatsächlichem Trash kommen `trashedCount` und
`trashedCardDefinitionIds` hinzu. Die Chronik kann so zwischen Rückgabe
und Trash unterscheiden, ohne private Instanzkennungen zu verwenden.

## Begonnene Runs des letzten Runnerzugs

`runnerTurnFlags.runAttemptsLastTurn` bleibt über den Korpzug und den
folgenden Runner-Zugbeginn einschließlich offener Reihenfolgeauswahlen
erhalten. Erst der nächste Runner-Zugabschluss ersetzt den Wert durch
`runAttemptsThisTurn`, auch durch null Runs. Der Initialwert null Runs
berechtigt keine positive Mindestschwelle. `startRun` zählt ausschließlich
tatsächlich ausgeführte Runstarts; Erfolg, Runende und Jack-out ändern
diesen Nachweis nicht.

Lena zahlt pünktlich / Lena Pays on Time (717, MW-R47) verwendet die
bestehende Bedingung `runner_attempted_run_last_turn` und den normalen
`gain_credits`-Effekt am Runner-Zugbeginn. Jede aktive installierte Kopie
zahlt einen Credit, unabhängig davon, ob sie beim damaligen Run installiert
war. Installation zahlt nichts. Sind ausschließlich mehrere Lena-Kopien
fällig, weist ihre CardSpec `order_independent_between_copies` aus; die
bestehende Automatik löst jede Kopie einzeln ohne Reihenfolgefrage auf.
Gemischte Quellen verwenden weiterhin die Reihenfolgeauswahl und deren
`rules.window_resolution`-KI. Beide Seiten kennzeichnen diese Auswahl mit
`presentationKey: turn_start_order`.
Die Szenarien unter `tests/maintenance-window/lena-pays-on-time/` prüfen
Historie, Quellen, native Auswahl und Replay; die gerenderte Chronikregression
liegt in `apps/web/app/lena-pays-on-time-chronicle.test.tsx`.

`VisibleCard.turnStartOrderSide` beschreibt die Fähigkeit einer bekannten
installierten beziehungsweise gewerteten Quelle, an ihrer eigenen
Zugbeginnreihenfolge teilzunehmen. Der View-Owner leitet sie aus den
mechanischen Lifecycle- und bestehenden Spezialpfaden ab, unabhängig davon,
ob die konkrete Bedingung heute erfüllt ist. Sie ist keine Fälligkeitsquote
und erweitert keine Legalität. Verdeckte unbekannte Karten erhalten den Fact
nicht. Die Browserpräferenz wählt ausschließlich aus der aktuellen LegalAction;
die normalen Aktionen bilden Reihenfolge, StateHash und Replay weiterhin ab.

## Zugbeginn mit mehreren Kopien

Bei Rechenzeit zu vermieten (706, MW-C45) zählt der aktuelle Vorrat
auf der Karte. Er wächst bei Runnerzugbeginn um zwei Credits und wird
bei jedem erfolgreichen Run auf das Fort geleert. Bei Korpzugbeginn
prüft `source_has_hosted_credits`, ob etwas auszuzahlen ist.
Für die Auszahlung gilt
`order_independent_between_copies` am normalen Korp-Lifecycle. Sind nur
solche Kopien fällig, löst die gemeinsame Kopienprüfung sie ohne
Reihenfolgefrage einzeln auf. Gemischte Quellen bleiben wählbar; nach der
manuellen Auflösung einer anderen Quelle darf der verbleibende unabhängige
Kopiensatz automatisch fortsetzen. Counter-Einkommen und optionale
Agenda-Draws sind zusätzliche Pfade und erfüllen den reinen Lifecycle-Nachweis
nicht. Die nativen Tests unter `tests/maintenance-window/cycles-for-lease/`
prüfen zwei und drei Kopien, gemischte Quellen, öffentliche Einzelbeträge
und deterministisches Replay.

## Örtliche Runerfolge des letzten Runnerzugs

`mechanics/runner-turn-run-history.ts` führt erfolgreiche Fort-IDs in
`GameState.runnerTurnRunHistory.current` und `.previous`. `null` bedeutet
keinen laufenden beziehungsweise noch keinen abgeschlossenen Runnerzug;
ein leeres Array bedeutet einen tatsächlichen Zug ohne Runerfolge. Der
Runner-Zugbeginn eröffnet `current`, der vollständige Zugabschluss nach
Discard überträgt ihn vor dem Korp-Zugbeginn nach `previous`.

Die Erfolgstransition erfasst das regelgültige Erfolgsfort vor Zugriffen und
Erfolgsauswahlen, einschließlich Zugriffersatz und Umleitung. Run-Ende
vervollständigt Sonderpfade idempotent. Nur Runs innerhalb des Runnerzugs
zählen. `cleanupEmptyRemotes` entfernt die Historie kollabierter Forts,
bevor ihre IDs erneut vergeben werden können. Rez und Derez löschen sie
nicht. Die allgemeine Historienbedingung verwendet die aktuelle Quellenposition.
Die Historie wird mit dem Zustand gespeichert und gehasht, aber nicht in
PlayerViews projiziert. Fehlende Historie oder Quellenbindung scheitert
mit strukturierter Diagnose, ohne eine einkommensberechtigende Annahme.

## Grundentwicklung und durchgehende Installation

`mechanics/corp-development.ts` führt `GameState.corpDevelopment`: die
Korp-Zugseriennummer, die Zahl tatsächlich ausgeführter Grundaktionen
Entwickeln und die seit Zugbeginn durchgehend installierten eigenen Karten.
Der Korp-Zugstart eröffnet den Nachweis vor Startwirkungen. Der zentrale
Zonenentferner entfernt eine Karte beim Verlassen der Installation; eine
Neuinstallation derselben Instanz fügt sie nicht wieder hinzu. Installierte
Ortswechsel sowie Rez/Derez lassen den Nachweis bestehen. Diese private
Historie wird gespeichert und gehasht, aber nicht in PlayerViews veröffentlicht.

Der generische Modifikator `basic_advance_cost` reduziert für die deklarierte
Zahl `firstActionsPerTurn` den Grundpreis bis mindestens null. Alle aktiven
Quellen teilen dieselbe Aktionszählung, auch nach späterem Rez, Quellenwechsel,
Überlastung oder Wartung. Zusätzliche Aktionen eröffnen keine neuen Plätze.
Angebot und Ausführung verwenden dieselbe Quote und prüfen Ressourcen erneut;
ausschließlich die tatsächlich bezahlte Grundaktion erhöht den Zähler.

`distribute_advancement_counters.installedSinceTurnStart` filtert die normalen
eigenen entwickelbaren Ziele mit diesem Installationsnachweis. On-play und Activated reichen den vollständigen Effekt an dieselbe Zielquote
weiter. Der generische Abilityowner prüft die vollständige Zielbindung vor der Zahlung. Der bestehende
Verteilungsowner bindet die Einschränkung an seine Choice und prüft das gewählte
Ziel erneut. Diese Choice bleibt privat für die Korp; einzelne Ziele binden ihr
Fort, damit auch gleichnamige Kopien im Menü unterscheidbar bleiben. Die Öffentlichkeit erhält
Quelle, Markerzahl und Fort sowie ausschließlich bereits öffentliche Zielnamen.
Markerlegen ist keine Grundaktion Entwickeln und löst deren zusätzliche
Wirkungen nicht aus.

Eine als Preis überlastete Quelle hält ihre bereits bezahlte Markerwirkung.
Ein Credit-Ersatzfenster nach Überlastung setzt exakt dieselbe Verteilungschoice
fort, ohne erneute Kosten oder erneute Überlastungsbelohnung. Die Engine- und
nativen KI-Szenarien unter `tests/maintenance-window/prototype-works/` sowie
`apps/web/app/prototype-works-chronicle.test.tsx` prüfen diese Grenzen,
gewöhnlichen Markergebrauch, Replay und sichtbare DE/EN/FR-Einträge.

## Zusätzliche Aktionen und Zugbeginn

Project Venice speichert seinen Overadvance-Wert beim Scoren und gewährt
die daraus folgenden zusätzlichen Corp-Aktionen bereits im Score-Zug sowie
in späteren Corp-Zügen. Remote Facility gewährt beim Rezzen im eigenen
Corp-Zug sofort eine zusätzliche Aktion; die spätere Zugstartwirkung bleibt
erhalten.

Bargain with Viacox beginnt im nächsten Runner-Zug nach seiner Installation.
Der deterministische Wurf bindet den Zusatzklick an eine Aktion. Ist diese
unmöglich, verbraucht die Auflösung genau den bereits gewährten Klick
und meldet den Verlust mit Quelle und Betrag. Dabei laufen Aktionszähler
und Run-Sperre genau einmal weiter. Bei einer Pflichtstrafe werden
verfügbare erzwungene Zusatzklicks vor freien Klicks aus demselben
Vorrat verwendet. Bereits bezahlte Bindungen entfallen sofort. Ohne
gewährten Klick, etwa bei Wurf 5 ohne Neben-Datenfort, entfällt auch
die Abbuchung. Die [Regeltests](../../../packages/engine/src/index-tests/proteus/action-economy-debt-suite.test.ts)
und die [Prüfung der Aktionsstrafen](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.test.ts)
decken diese Unterschiede ab.

### Fortsetzung nach einem Zugbeginn-Angebot

`openCorpStartTurnRestrictedActionOffers` ermittelt die passenden
gewerteten Agenden in stabiler Instanzreihenfolge. Das aktuelle Angebot
bindet den tatsächlichen Wurf, die Quelle und die Einschränkung.
`pendingOffer.remainingSourceIds` enthält nur noch ungewürfelte Kopien.
Annahme und Verzicht durchlaufen dieselbe Auflösung. Erst nach der
Antwort würfelt die nächste Quelle. Jeder angenommene Klick erhält eine
eigene Bindung, auch bei gleicher Einschränkung.

Alle Angebote werden in `corp_draw.mandatory_draw` vor der Pflichtziehung
entschieden. Bis zur letzten Antwort stehen nur Annahme und Verzicht
für die aktuelle Kopie zur Verfügung. Auch die automatische Ziehung und
ein Ziehersatz warten. Entfällt die Ziehung vollständig, schließt die
letzte Antwort den Zugbeginn ab. Angenommene Klicks bleiben während
der Ziehphase gebunden und sind erst in der Aktionsphase nutzbar.

Nach den übrigen Runner-Startquellen und Incubator ermittelt
[`runner-start-virus-look.ts`](../../../packages/engine/src/game/turn/runner-start-virus-look.ts)
die fälligen privaten Blicke aus den CardSpecs und den aktuellen
gemeinsamen Viruszählern. Die erste Auswahl bindet die Stichprobe.
`remainingVirusLookSources` speichert ausschließlich die Definitionen
der weiteren fälligen Quellen. Der [Abschluss](../../../packages/engine/src/game/engine-runtime-internal/choice-hidden-zone-resolvers.ts)
setzt nur diese Folge fort. Er startet weder die übrigen Zugbeginn-Effekte
noch eine neue HQ-Stichprobe. Leere Zonen entfallen. Die Korp sieht
Quelle, Zone und Anzahl, aber keine Auswahl des Runners.

Beide Folgen sind Teil des Spielzustands. Bei privaten Blicken kommt HQ
vor F&E. Die offene Frage nach freier
Reihenfolge ist in [Proper Engine](proper-engine.md#ergebnisse-und-nächste-schritte-aus-rge-01)
festgehalten.

## Wachstumsgrenzen

`turn-runtime-resolvers.ts` bleibt unter 150 Zeilen. Jedes fachliche Teilmodul
bleibt unter 1.000 Zeilen. Neue Turnmechaniken werden im besitzenden
Fachmodul ergänzt; ein neuer Cross-Domain-Link ist nur zulässig, wenn seine
Ausführungsreihenfolge und Continuation-Semantik hier nachvollziehbar bleiben.
