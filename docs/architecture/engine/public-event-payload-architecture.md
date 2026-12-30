# PublicEvent- und Payload-Architektur

Status: Current State nach Engine Architecture Refresh E10  
Stand: 03.12.2026

## Ergebnis

NETGRID unterscheidet jetzt ausdrücklich zwischen internen
Ausführungsdiscriminatoren und dem öffentlichen Ereignisvertrag:

1. `LegalAction.payload` darf einen aktuell benötigten
   Ability-Discriminator tragen, wenn der Runtime-Dispatch ihn benötigt.
2. `buildPublicAbilitySchemaContext` leitet daraus die gemeinsamen Felder
   `abilityId`, `abilityFamily`, `effectKind`, `amounts`, `targets` und
   `visibility` ab.
3. `buildEventWithHost` entfernt die internen Discriminator-Schlüssel vor der
   Veröffentlichung.
4. Chronicle, Replay-Projektion, Server, Webclient und KI lesen den gemeinsamen
   `PublicEventPayload`-Vertrag.

`publicContextForAction` ruft die fachlichen Projektionen in definierter
Reihenfolge auf. Run, Installation, Choice, Trace, Schaden, verdeckte Zonen,
Kartenfähigkeiten, Advancement und öffentliche Kartenpositionen haben eigene
Projektionsmodule unter `game/events`. Die Module lesen den Zustand und
schreiben in den Kontext des aktuellen Ereignisses.

Bei öffentlicher Creditverteilung erzeugt `public-credit-gain-context.ts`
zu jedem Beleg in `creditGainReplacement` einen Bezug in `chronicleParts`.
Ein Abschluss kann im selben Ereignis vor einer neuen Verteilung stehen.
Die Herkunft stammt jeweils aus der typisierten öffentlichen Auswahl.
Endet die Partie schon in der auslösenden Aktion, beendet
`clearTerminalChoices` auch die ausstehende Verteilung. Für sie entstehen
weder eine offene Frage noch eine Gutschrift.
Die Chronik referenziert den Beleg im selben Ereignis. Kartenpositionen
und private Auswahlparameter sind kein Teil des Bezuges. Siehe
[Ablaufvertrag](../localization/chronik-rework/Ablaufvertrag.md).

Die private Replay-Aktion bleibt unverändert im `privatePayload`. Sie wird beim
Replay strukturell validiert und darf deshalb nicht mit dem side-sicheren
öffentlichen Payload verwechselt werden.

Auch ein KI-Entscheidungstrace ersetzt diese originale Replay-Aktion nicht.
Die ausgewählte normale ICE-Installation kann aus einem privaten
`engine_randomized_ice_install_selection`-Command hervorgehen. Replay und
kompakte lokale Sicherungen erhalten dessen vollständige Action-Union samt
Auswahlquote und Zufallswirkung; sie rekonstruieren sie nicht aus der
nachträglich ausgewählten `LegalAction`.

## Verträge

Die Shared-Schicht definiert die gemeinsamen Typen:

- `LegalActionPayload`: primitiver Aktionspayload plus aktuelle interne
  Ability-Discriminatoren und normalisierte Ability-Metadaten.
- `PublicEventPayload`: erweiterbarer öffentlicher Payload mit typisierten
  gemeinsamen Feldern.
- `PublicAbilityFamily` und `PublicAbilityVisibility`: gemeinsame Semantik für
  Engine, KI und UI.
- `ResolvedGameEffect`: typisierter, side-sicherer Effektvertrag für Chronicle,
  Replay und automatische Effekte.

`PublicEventPayload` bleibt für fachlich spezifische Eventfelder erweiterbar.
Neue querschnittliche Semantik darf aber nicht als paralleler, anders benannter
Vertrag ergänzt werden. Für Ability-Identität, Mengen, Ziele, Sichtbarkeit und
aufgelöste Effekte sind die gemeinsamen Felder verbindlich.

### Würfelgebundene Run-Rückversetzung

Der Encounter-/Choice-Owner erzeugt `rezzedIceRewind` ausschließlich nach
dem tatsächlichen Wurf bzw. der aufgelösten Wahl. Der typisierte Beleg bindet
Run, Fort, öffentliche Quellendefinition und installierte oder temporäre
Quellposition; 1–3 öffnen die Wahl mit unveränderter Zielposition und
Choice-ID/-Version, 4–6 belegen keine Wirkung. Der Abschluss bindet dieselbe
Wahl aus der vorhandenen mechanischen Pending-Bindung (keine zusätzliche
gehashte RunState-Persistenz) und unterscheidet Abbruch, Rückversetzung und Fortsetzung ohne installiertes
ICE. Öffentlich bekannte Zieldefinitionen werden am Owner einmal erfasst,
verdeckte Ziele nur über die Position. Der PublicEvent-Owner projiziert
ausschließlich diese Felder; keine physischen Quellen-/Ziel-IDs, keine
Rekonstruktion nach Cleanup/Runende, kein zweiter Würfelwurf.
Die erforderliche mechanische Choice-Bindung wird vor Auflösung und jedem
Schreibzugriff geprüft. Fehlt sie oder widerspricht sie Quelle, Wahl oder Ziel,
scheitert die Auflösung mit der neutralen Diagnose
`run_rewind_binding_invalid`; sie setzt die Aktion nicht ohne Beleg fort.

## Aktuelle Discriminatoren

`ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS` ist keine historische
Kompatibilitätsliste. Sie enthält nur Schlüssel, die aktuelle
`LegalAction`-Producer erzeugen und deren Runtime-Pfade noch auf diesen
Discriminator angewiesen sind. Neue generische Mechaniken sollen bevorzugt
`abilityId` verwenden.

Im Zuge von E10 wurden entfernt:

- `v1919AssetAbility`: kein aktueller Producer.
- `v1919UpgradeAbility`: kein aktueller Producer.
- `v181RunnerProgramAbility`: seine aktuellen Run-End-Pfade verwenden direkt
  `abilityId`.
- `v1922CorpAgendaAbility`: die aktuelle Install-/Rez-Sequenz verwendet direkt
  `abilityId`.
- `questForCattekinOutcome`: nur noch ein Test-/UI-Fallback ohne aktuellen
  Producer; `randomEffectOutcome` ist der aktuelle Vertrag.
- `v1911HiddenZoneAbility`: Die aktuellen Kartenaktionen verwenden ihre
  CardSpec-Capabilities. Der alte Dispatch und die UI-Auswertung sind entfernt.

Die für Action-IDs relevante Teilmenge heißt
`ACTION_ID_ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS`. Ihre Reihenfolge bleibt
deterministisch, enthält aber ebenfalls nur aktuelle Producer.

Ein vor dem Ausspielen gebundenes Trace-Erfolgsziel gehört ebenfalls zur
Aktionsidentität: `makeActionId` berücksichtigt `traceSuccessTargetCardId`.
Mehrere Ressourcenziele derselben Operation erhalten damit unterschiedliche
IDs. Sichtbare Karten verwenden ihre bestehende Kartenreferenz, verdeckte
Ressourcen ihren side-sicheren Slot; die ID-Bildung führt keine private
Definition oder zusätzliche Identität ein. Die Regression prüft bekannte
Ziele und Slots am ID-Owner sowie beide nativen Angebote von Underworld Mole
samt Trace-Ausgang, Replay und gerenderter DE-/EN-/FR-Chronik.

Variable Rez-Varianten und der Pflichttrash vor einer Runner-Installation
werden anhand der LegalAction-Felder `variableRezKind`, `variableRezValue`
und `runnerProgramTrashBeforeInstall` ausgewertet. Bei Playful AI bindet die
Engine die Aufteilung an den numerischen Optionswert und
`metadata.secondaryAmount`. Falsch oder unvollständig gebundene Werte
scheitern bei der Auflösung.

## ResolvedGameEffect

Die Start-of-Turn-Resolver hatten sieben Effektobjekte über
`as ResolvedGameEffect` am Typvertrag vorbeigeführt. Die tatsächlich
publizierten Felder für Zufall, Schaden, Tags, Bad Publicity und eingeschränkte
Aktionen sind nun Teil des Shared-Vertrags; die sieben Casts wurden entfernt.

Der Engine-Strukturguard verbietet neue Type Assertions auf
`ResolvedGameEffect`. Ein Effekt muss damit beim Producer vollständig gegen den
gemeinsamen Vertrag typgeprüft werden.

Beim verzögerten Korp-Kartenabgang am Runner-Zugende meldet der vorhandene
Zugende-Mutationsowner jeden tatsächlich ausgeführten Archivwechsel über einen
`ResolvedGameEffect` mit `kind: trash_card`,
`reason: delayed_corp_installed_trash_at_turn_end`, `side: corp` und
`amount: 1`.
Er vergibt die getrennte Effektidentität vor der öffentlichen Projektion.
Eine erlaubte `cardDefinitionId`/`cardTitle` stammt erst aus der tatsächlichen
offenen Archivlage; andernfalls bleibt nur der öffentliche redigierte Abgang
ohne Definition, Titel oder interne Kartenkennung. Die native Regel legt
auch eine vorher verdeckte Quelle beim tatsächlichen Trash offen. Vormerkung,
doppelte oder vorher abgegangene Instanz erzeugen keine weitere Quittung.
Dass der äußere `resolve_choice` statt `end_turn` lautet, ändert den Beleg
nicht. Bereits erfolgte Schäden und Auszahlungen behalten ihre eigenen
Effekt-IDs; der Archivdienst bleibt an seine eigene Trash-Attribution gebunden.
Es gibt keinen zweiten flachen öffentlichen CSV-Ergebnisvertrag.

Eine aufgelöste Trace-Subroutine führt ihren gedruckten Wert `Trace N` als
`ResolvedGameEffect.traceLimit`. Der gemeinsame Subroutinenowner übernimmt
ihn aus der tatsächlich ausgeführten Subroutine. Die lokalisierte Chronik
kann dadurch Quelle, Subroutinennummer und Wert auch im eigenen Effekteintrag
anzeigen. Gebote, effektives Limit und Endstärken bleiben getrennte
Trace-Ereignisfelder; der gedruckte Wert verrät kein verdecktes Gebot.
Die native Regression unter `tests/maintenance-window/barn-owl/` und
`apps/web/app/barn-owl-chronicle.test.tsx` prüft öffentliche Projektion,
Replay und gerenderte DE-/EN-/FR-Einträge aus beiden Sichten.

## Schadenspakete und Verkaufserlös

Bei Abgangs-, Marker- und Tag-Schaden summieren `damageAmount` und
`cardsTrashed` die abgeschlossenen Schadensbelege der jeweiligen Aktion.
`damageType` ist nur bei gleicher Art gesetzt. Eine spätere Antwort zählt
frühere Pakete nicht erneut. Die Chronik zeigt die einzelnen Effekte aus
`resolvedEffects` in Auflösungsreihenfolge. Der separate Effekt
`runner_installation_sale` mit `kind: gain_credits` belegt eine nachgeholte
Gutschrift aus der Verkaufskarte. Er lässt einen gleichzeitig vom
Schadensersatz gemeldeten Gewinn unberührt.

Bei zwei aufeinanderfolgenden Umleitungen beschreibt
`creditGainReplacement.resolved` die beantwortete Verteilung und
`creditGainReplacement.opened` die neue. Die Wahlkennungen sind verschieden.
Die privaten Journalfelder `departureProgress` und `runEndCreditProgress`
gehören ausschließlich zum Engine-Ereignis.

## Auswahlbeginn und Effektergebnis

Bei der Umwandlung von Entwicklungsmarkern in Run-Credits belegt die
Aktivierung den Abgang der Quelle. Die Auswahl der einzelnen Marker
gehört der Korp. Die Antwort veröffentlicht `advancementCounterCount`,
`advancementRunCredits`, Quelle und Fort. Auch ein Verzicht hat einen
Abschluss mit null entfernten Markern und null neuen Credits.

Bei einer variablen erzwungenen Rez-Entscheidung erhält die Korp für
eine Variante mit Reserven die zugehörige `forcedIceRezPayment`.
Sie beschreibt verfügbare und verpflichtende Beiträge. Die
`forcedIceRezQuote` bleibt einer vollständig projizierbaren Variante
vorbehalten. Die Wahl der Quelle, Zahlung und tatsächliche Enthüllung
erfolgen über die bestehende Rez-Abwicklung.

Zugbeginn-Reihenfolgen veröffentlichen `turnStartOrderOpened` mit Seite und
aktueller StateVersion. Der Ereignisowner leitet `turnStartOrderResolved`
aus der tatsächlich aufgelösten vorherigen Choice und der aktuellen
LegalAction ab. Er prüft Seite, Choice-ID und StateVersion erneut. Die
Bindung enthält keine privaten Quellenidentitäten und bleibt bei einer im
gleichen Ereignis neu geöffneten Reihenfolge oder anderen Folgechoice
eigenständig. Die Chronik entfernt damit abgeschlossene Zwischenfragen,
während Engine-Journal, Replay und öffentliche Einzelwirkungen vollständig
bleiben.

Öffentliche ICE-Sortenwahlen beim Rezzen führen Wahlbeginn und Ergebnis mit
getrennten Karteninstanz- und Definitionsbindungen. Ein bereits gewählter
Subtyp bleibt dadurch seiner Quelle zugeordnet, auch wenn dieselbe Aktion
eine weitere Pflichtwahl öffnet. Unvollständige Quellenbindungen scheitern
im Ereignisprojektor; die Chronik benennt beide Schritte in DE/EN/FR.

Eine offene Auswahl veröffentlicht noch kein abgeschlossenes Effektergebnis.
Bei Priority Requisition bleiben die Identitäten der möglichen ICE
privat. Nach der Entscheidung nennt der öffentliche Beleg die Agenda
und den Verzicht oder das gerezzte ICE mit Fort, Position, zusätzlichen
Kosten und gegebenenfalls der neuen Archivwahl. Die interne Zielkennung
bleibt in der Engine. Bei Data Fort Reclamation zählt
`temporaryCreditsSpent` den bisherigen Verbrauch des Agendabudgets.
`corpCreditsSpent` erfasst die zusätzlichen Kosten der aktuellen Aktion
einschließlich einer unmittelbar folgenden Installation.

Beim Werten von Corporate Downsizing kennzeichnet
`hiddenZoneAction: scored_agenda_hq_agenda_shuffle_credits_choice` ausschließlich
den Auswahlbeginn. Der Chronikeintrag meldet die bereits erfolgte Wertung.
Erst die bestätigte Auswahl veröffentlicht
`hiddenZoneAction: scored_agenda_hq_agenda_shuffle_credits` mit vorgezeigten
Agenden, kombinierter Punktesumme, tatsächlich erhaltenen Credits und der Zahl
der nach R&D gemischten Karten. Das gilt auch für eine bestätigte leere Auswahl.
Gibt es keine wählbare HQ-Agenda, ist keine Auswahl nötig und das sofortige
Ergebnis enthält für alle vier Mengen ausdrücklich null.

## Sichtbarkeit und Determinismus

`imminentEventId` verknüpft die Fenster desselben drohenden Schadens,
Tags oder Verlusts installierter Runner-Karten. Pro Übergang kann nur ein
solcher Vorgang offen bleiben. Seine Kennung verwendet Art und
Zustandsversion bei Eröffnung, auch wenn weitere Entscheidungen die
Fensternummer ändern. Die Zuordnung gilt innerhalb des jeweiligen
Verlaufs. Interne Quellen und Karteninstanzen bleiben in der Engine.
Mehrere sofort abgewickelte Schadenspakete beim Verlassen des Spiels
erhalten eigene Effektkennungen in ihrer tatsächlichen Reihenfolge.

Bei einer Reaktion auf einen bezahlten Icebreaker-Einsatz bleiben die
Zahlung und die Kosten an der Runner-Aktion. Die Korp-Antwort trägt den
tatsächlichen Ausgang in `resumedBreaker`, wenn der Einsatz fortgesetzt wird.
`strength` nennt die eingesetzte Verstärkung, die Dauer und die danach wirksame
Stärke. `broken` nennt ausschließlich die in diesem Schritt durch den Breaker
gebrochenen Subroutinen. Bei einer weiteren Reaktionsmöglichkeit nennt
`reaction` die noch offenen Ziele. Quelle der Reaktion, private Optionen,
Aktionsschlüssel und physische Kartenkennungen bleiben aus dem Beleg heraus.
Die Projektion nutzt die gebundene Fortsetzung sowie den Zustand vor und nach
der Antwort. Sie benötigt keinen Zugriff auf frühere Chronikeinträge.

Bei rungebundenen Subroutine-Mehrkosten erhält der Auflösungsowner jede
tatsächliche Quelleninstanz mit Definition und Betrag bis zum Runende.
`quoteBreakSubroutineCostModifiers` bündelt die aktuellen Quellen, einschließlich
mehrerer Exemplare derselben Definition, und unterscheidet pro Subroutine,
pro Aktivierung und nur ausgewählte Subroutinen. Der validierte Kostenowner
bindet `breakCostReceipt` erst nach erfolgreichem Einzug an die ausgeführte
Break-Aktion. Der Beleg nennt Run, Fort, Ziel-ICE, ausgewählte Anzahl, Basispreis
und öffentliche Ursachen mit dem tatsächlich berechneten Zuschlagsbetrag. Er
enthält keine physischen Quellenkennungen. `breakerCreditsPaid` samt
Finanzierungssplit bleibt davon getrennt und prüft die Summe. Offenes
Finanzierungsfenster, fehlgeschlagene Aktion und bereits bezahlte Fortsetzung
erzeugen keine weitere Zahlung. Die öffentliche Projektion leitet auch das
generische Pro-Subroutine-Quellenfeld aus diesem Beleg ab. Gegenprobe:
`index-tests/mechanics/per-card-longtail.test.ts` (Virizz und tatsächliche
Multi-Break-Fortsetzung), `tests/cards/virizz/fixture.ts`.

Beim Rez der Reaktionskarte verknüpft `canceledBreaker` das Programm
mit dem abgebrochenen Versuch. Bei einem Bruch nennt der Beleg das
ICE und die ausgewählten Subroutinen. `rezCostPaid` gehört zur Korp
und enthält auch einen Preis von null. Ob das Programm verloren geht,
entscheidet die Ablage. Öffnet sich ein Schutzfenster, bleibt die
aufgedeckte Reaktionskarte als `trashPreventionCauseDefinitionId`
gebunden. Die Schutzkarte und die bedrohten Ziele haben eigene Felder.
Die abschließende Schutzentscheidung setzt den Einsatz nicht fort.

Direkte und fortgesetzte Verstärkungen verwenden während der Begegnung
`runnerCurrentEncounterBreakerStrength`. Damit gehen unter anderem
ICE-Position, permanente Marker und Verschleiß in derselben Reihenfolge
wie bei der Freigabe des Bruchs ein. Außerhalb der Begegnung gilt die
verbleibende sichtbare Kartenstärke.

Stärkeänderungen tragen die tatsächliche Ablaufgrenze des erzeugenden Effekts
in `iceStrengthBonusExpires`: `encounter_end` oder `turn_end`. Der öffentliche
Projektor darf diese Grenze nicht aus dem gemeinsamen Mengenfeld
`iceStrengthBonusApplied` ableiten. Begegnungsänderungen sind vorzeichenbehaftet
und ungleich null; der begrenzte Verdopplungspuls bis Zugende ist nicht negativ
und kann an seiner Obergrenze null betragen. Sein Producer veröffentlicht auch
in diesem Fall die Ablaufgrenze und das öffentliche ICE-Ziel, ohne einen
Stärkemodifikator anzulegen. Fehlende oder widersprüchliche Ergebnisfelder
scheitern strukturiert. Private Zielidentitäten anderer Fähigkeiten werden
dadurch nicht freigegeben.

Der Standardpurge entfernt Karten-/Server-Viren und registrierte
Runner-Virusvorräte. Sein öffentliches Ereignis enthält die tatsächlichen
Counteränderungen beider Bereiche, jeweils nach Countertyp und öffentlichem
Ort aggregiert. Der zusätzliche Proteus-Purge veröffentlicht nur die von ihm
entfernten registrierten Vorräte. Die Projektion vergleicht den echten Vorher-
und Nachherzustand; die Actionbezeichnung darf keine ausgeführte Entfernung
aus der Evidence ausschließen.

`PublicGameEvent.eventId` ist eine positive Ganzzahl pro Partie. Die Engine
vergibt `stateVersionAfter + 1`, beginnend mit `1` für `game_created`. Der
Server vergibt für das Ereignis bei Zeitablauf die nächste Nummer. Die
Versionsfelder dieses Ereignisses zeigen den letzten Engine-Zustand.

Nach einem Undo werden die Ereignisse des verworfenen Spielverlaufs entfernt.
Neue Aktionen können die freigewordenen Nummern belegen. Eine Undo-Anfrage
bindet deshalb Match, MatchVersion und Ereignisnummer. Ein Replay prüft die
Nummer jedes Engine-Ereignisses gegen dessen StateVersion. `game_created` ist
einmalig am Anfang eines Replays ab Version 0 zulässig. Sein StateHash muss
zum Startzustand passen. Bei jedem Aktionsereignis müssen Typ und StateHash mit
der Neuausführung übereinstimmen. Der öffentliche Actor muss zur Seite der
privaten Aktion beziehungsweise der gebundenen Zufallsauswahl passen. Die
Engine bricht beim ersten fehlerhaften Eintrag ab und vergleicht bei
erfolgreichem Durchlauf den berechneten Endhash mit dem Journal. Die
Replay-Ansicht des Servers verwendet dieselbe Prüfung.
Sie erhält pro geprüftem Ereignis nur die Hashprüfung, einen etwaigen
Fehlercode und die Grenzen der Engine-Zufallszähler.

Die öffentliche Ereignisprojektion und die Replayprüfung prüfen auch
verschachtelte Objekte und Listen auf private Labels und verdeckte
Kartenlisten. Ein unzulässiger Payload in der Aktionsantwort führt zu einem
Invariantenfehler, bevor der neue Zustand zurückgegeben wird.

Ein innerhalb einer Karte oder Choice neu begonnener Run veröffentlicht einen
öffentlichen `ResolvedGameEffect` vom Typ `start_run`: `runId`, angegriffene
`serverId` und tatsächliche `accessServerId` stammen aus dem aufgelösten
Engine-Runzustand. Vorhandene Nebeneffekte bleiben erhalten. Die äußere Aktion
bleibt unverändert; ein normaler `start_run` benötigt keinen doppelten Effekt.
Runstarts erhalten `abilityFamily: run-access` und `effectKind: run`, auch wenn
ein allgemeiner Schadenswrapper eine Nullschadensauflösung protokolliert.
Zugriff, Trash und Steal veröffentlichen das tatsächliche Zugriffsziel aus dem
Breach beziehungsweise dem aufgelösten Run. Installierte Karten behalten ihre
konkrete öffentliche Position. Serverlabels sind keine maschinelle Bindung.
Die KI-DTO erhält die öffentlichen Runbindungen ohne private Replay-Daten.

Beim Ersetzen einer Node enthält das öffentliche Installationsereignis
`replacedRootIndices` mit den entfernten nullbasierten Root-Positionen und
`rootReplacementSingleMainSlot` für Remotes mit genau einem Platz für eine
Agenda oder Node. Bei Node gegen Node bindet die private Corp-Aktion die
konkrete Karte, die ersetzt wird.

Ein HQ-Zugriff und eine Änderung der HQ-Größe veröffentlichen die Kartenzahl
vor und nach genau diesem Ereignis, ohne Angaben zu den Karten. Ein
abgeschlossener Corp-Draw belegt die Zahl der aus der Spitze von R&D nach HQ
verschobenen Karten. Bei einer noch offenen Ersetzungsentscheidung oder einer
unbelegten Reihenfolge enthält das Ereignis stattdessen den entsprechenden
öffentlichen Status. Die KI verwendet diese Fakten aus dem jeweiligen Ereignis
für die historischen Hand- und Deckbeobachtungen.

- Nur der normalisierte öffentliche Payload wird in PlayerViews, Chronicle,
  PublicEvents, Serverprojektionen und KI-Inputs übernommen.
- Hidden-Info-Felder werden weiterhin durch die bestehenden positiven
  Allowlist-, Redaction- und Event-Visibility-Pfade begrenzt.
- `stateHashAfter` gehört nur zum internen `GameEvent`. `PublicGameEvent` hat
  kein solches Feld, weil der Hash verdeckte Karten und den Seed umfasst.
- Die Erzeuger dürfen keine verdeckten `CardInstanceId` veröffentlichen.
  `assertNoConcealedCardReference` prüft das ausschließlich im
  [Audit der Spielersichten](hidden-information-architecture.md#audit-der-spielersichten).
- `stateHashAfter`, Eventreihenfolge, `RandomCounter`, `RandomDrawRecords` und
  private Replay-Aktionen werden durch die Normalisierung nicht verändert.
- Interne Discriminator-Schlüssel bleiben im privaten Replay-Input erhalten,
  damit die aktuelle Aktion deterministisch erneut angewendet werden kann.

Dr. Dreffs temporäre HQ-Begegnung veröffentlicht ausschließlich die tatsächlich
aufgedeckte ICE über `publicRevealKind: reveal` und
`publicRevealDefinitionId`. Der Chronik-Consumer verbindet diesen Reveal mit
der öffentlichen Quelle und zeigt die zusätzliche Begegnung auch im
lokalisierten Pfad an. Nicht gewählte HQ-Karten und die privaten Choice-Optionen
bleiben verborgen; ein Verzicht enthält keine Reveal-Identität.

## Wartungsregeln

1. Einen neuen Ability-Discriminator nur ergänzen, wenn aktueller
   Runtime-Dispatch nicht mit `abilityId` auskommt.
2. Jeden Discriminator gleichzeitig in Producer, Registry und gegebenenfalls
   Action-ID-Teilmengen prüfen.
3. PublicEvent-Consumer verwenden `abilityId` und niemals einen versionierten
   Discriminator.
4. Neue gemeinsame Effektfelder werden in `ResolvedGameEffect` typisiert; ein
   Cast ist kein zulässiger Migrationsweg.
5. Event-spezifische Felder dürfen den allgemeinen Payload erweitern, aber
   keine versteckten Karteninstanzdaten oder private Choices veröffentlichen.
6. Entfernte Version-0-Felder erhalten ohne aktuellen Consumer keinen
   Kompatibilitätsalias.

## Einzahlung aus dem Creditpool

Beim Transfer vom Pool auf die aktivierte Karte trägt die öffentliche Wirkung
`add_hosted_credits` zwei Beträge. `amount` ist die übertragene Menge,
`paidCredits` der bereits bezahlte Aktivierungspreis aus den validierten
Kosten. Beide belasten den Pool. Nur `amount` erhöht das Kartenguthaben.
Der Saldo belegt die Gesamtänderung und ist keine weitere Zahlung.
Beim Aufladen aus der Bank fehlt diese Transfergebühr. In der Gegenrichtung
zeigt `take_hosted_credits` die tatsächliche Entnahme. Die Buchung im Pool
kann von einer Folgeentscheidung oder einem Einbehalt abhängen.

## Bezahlte Run-Kosten

`runCreditPayments` enthält die tatsächlich ausgeführten Zahlungen des
Runners in ihrer Reihenfolge innerhalb des Ereignisses. Die Engine sammelt
sie beim Einzug auf der ausgeführten Aktion. Der Beleg gehört weder zum
Angebot noch zu den vom Client übermittelten Parametern.

Für `startTax` nennen die `causeDefinitionIds` die aktiven öffentlichen
Quellen des Aufpreises einschließlich mehrfacher Exemplare. Ein normaler
Run, ein Run aus einer Kartenfähigkeit und ein vorausbezahlter Run verwenden
denselben Einzug. Das Öffnen eines Zahlungsfensters und die Bankhilfe
erzeugen noch keinen Beleg für den Run. Kartenpreis, Gutschrift und
anschließender Verlust bei Runbeginn sind eigene Vorgänge. Der Saldo des
Creditpools kann deshalb trotz Zahlung steigen.

Bei `encounterTax` zahlt der Runner für den Eintritt in die nächste
Begegnung. Das Ereignis kann von der Korp stammen, auch nach Wahl der
Rez-Reserven. Rez- und Runner-Zahlung bleiben getrennt. Bei einem Rez
in einem anderen Fort bezeichnet `serverId` weiterhin die Position der
aktivierten Karte. Das angegriffene Fort `encounterTaxServerId`, das
ICE `targetIceDefinitionId`, die offene Ursache `encounterTaxSource`
und der Gesamtpreis `encounterTaxForFutureIce` sind bereits bei der
Finanzierungsfrage bekannt. Im offenen Fenster fehlt `encounterTaxPaid`.
Die Runner-Fortsetzung meldet dieselbe Fensterkennung und die tatsächlich
bezahlten Anteile. Null als Zahlung bedeutet, dass der Preis unbezahlbar
war und der Run endet. In diesem Fall gibt es keinen Einzugsbeleg.

Bei einer Umleitung durch `deflect_run` bezeichnet `deflectorCost` den
öffentlichen Preis der Wahl. Null verlangt eine kostenlose Zielwahl, falls
mehrere Forts zulässig sind. Während `deflectorChoiceOpened` bleibt der
Runner beim bisherigen ICE. Die aktuelle Position ist kein neues Ziel.
Deshalb fehlen zunächst `runDestination`, `runDestinationIcePosition`
und der Zahlungsbeleg. Bei der Entscheidung ist die Korp der Akteur.
`paidCredits` beziffert die ausgeführte Zahlung. Die Wirkung selbst
betrifft den Runner. Eine automatische Umleitung oder ein Verzicht kosten
nichts. `selectedServerId` bindet das Ziel nach der Umleitung. Bei einem
Verzicht bleiben `serverId` und `serverLabel` an das bisherige Fort
gebunden. So kann auch der isolierte Entscheidungsbeleg das betroffene
Fort benennen, wenn die Partie inzwischen fortgeschritten ist.

`deflectorBlocked` trennt ein fehlendes legales Ziel (`noTarget`) von
einem unbezahlbaren Angebot (`insufficientCredits`). Für Letzteres gilt
weiterhin der ausgewiesene Preis, der Einzug beträgt null. Der offene
Preis stammt ausschließlich aus der abgewickelten Subroutine. Bei fehlender
Bindung stoppt die Projektion mit `public_deflector_cost_missing`, damit
kein kostenloser Vorgang vorgetäuscht wird. Private Ziele, Instanzkennungen
und Listen verfügbarer Zahlungsquellen bleiben außerhalb des Belegs.

Bei `jackOut` bezeichnet `runId` den verlassenen Run. Während der
Finanzierung bleibt er offen. Erst der Abbruch belegt die Position vor
dem nächsten ICE oder vor dem Zugriff und bei einem Aufpreis den Einzug.
`jackOutAvoidedProgramTrashDefinitionIds` nennt unabhängig vom Preis die
offenen Quellen einer noch ausstehenden Programmwahl, sofern Programme im
Rig liegen. Aus einem Aufpreis allein folgt kein drohender Programmverlust.

`amount` setzt sich aus `poolCredits`, der Summe der offenen Beiträge
in `reserves` und dem Gesamtbetrag `hiddenHostedCredits` zusammen.
Im laufenden Run zählen außerdem `temporaryCredits` und
`badPublicityCredits` zum bezahlten Betrag.
Offene Beiträge enthalten Kartendefinition, Markerart, Betrag und Rest.
Ihre Sortierung hängt nur von diesen öffentlichen Angaben ab. Verdeckte
Beiträge enthalten weder Einzelzeilen noch Kartenreferenzen. Die
Sichtprobe setzt gezielt freie Guthaben auf Testkarten. Die gedruckten
wiederkehrenden Credits des aktuellen Kartenbestands sind zweckgebunden.

Öffnet der Runstart ein Zahlungsfenster, erscheint die öffentliche
`runnerCostPenaltySupportWindowId` beim Öffnen und erneut beim Einzug.
Der für eine vorausbezahlte Aktivierung verbrauchte Klick gehört zur
Aktivierung. Normale und gebundene Starts verbrauchen ihren Klick erst
beim Abschluss. Die Chronik zeigt den offenen Status bis zum zugehörigen
bezahlten Start. Dafür müssen die Fenster-ID und der lückenlose Verlauf
über die Bankaktionen im sichtbaren Ausschnitt zusammenpassen. Die
Aktivierung selbst und die Bankaktionen bleiben erhalten.

### Vorausbezahlter Run

Bei einer ausstehenden Finanzierung enthält das Ereignis das angesagte
Fort. Erst bei der Ausführung hält die Engine den Start vor einem möglichen
Sofortende fest. Der öffentliche `start_run`-Effekt trägt die offene
`sourceDefinitionId`, die Run-ID und beide Fortkennungen. `serverId` und
`serverLabel` des Ereignisses benennen dann das tatsächlich angegriffene
Fort. Bei einer Umleitung bleibt die Ansage am Würfelergebnis derselben
Run-ID erhalten. `endedRun` und `runBecameSuccessful` unterscheiden den
Sofortabbruch vom erfolgreichen Abschluss im leeren Archiv. Auch nach
Bankhilfe bleibt die vorherige Aktivierung eine eigene Handlung.

### Run aus Ereignis, Installation oder ICE-Wahl

`cardRunStart` hält das angegriffene Fort, das Zugriffsziel und die
Run-ID innerhalb der Ausführung fest. Die Run-ID entspricht der
`stateVersionAfter` der erzeugenden Aktion. Sie bindet den Wurf und
den Start auch neben Ergebnissen anderer Runs im selben Ereignis.
Bei einem ausgespielten Ereignis
oder einer ICE-Wahl führt `build-event.ts` den Start als öffentlichen
Effekt. Bei einem Pflicht-Run nach Installation ist bereits die Handlung
`start_run` der Beleg. Endet der Run im selben Schritt, trägt der Effekt
`endedRun` beziehungsweise die Starthandlung `result: "ended"`.
`runBecameSuccessful` kennzeichnet den Erfolg auch bei automatischem
Archivzugriff. Der Sichtschutz des Zugriffs bleibt bestehen. Das
installierte Programm ist über `sourceDefinitionId` öffentlich bekannt.

### Direkt gestartete Runs und reservierte Aktionen

Alle ausgeführten `start_run`-Aktionen erhalten denselben Startbeleg.
Die bloße Eröffnung einer Finanzierung startet keinen Run.
`cardRunStart.declaredServerId` hält die Ansage vor einem möglichen
Wurf fest. Der öffentliche Start nennt unter `serverId` das tatsächliche
Ziel. In `resourceSacrificeRemoteRun` und `strengthMarkerCentralRun`
sowie unter `storedAccessTrashServerId` und `distinctFortRunServerId`
nennt der Aktionsbeleg das Fort der Ansage. Die Einschränkung nach
Hardware-Trash trägt diese Ansage am Effekt
`restricted_run_nontrace_damage_started` samt `runId`.
Wurf und Einschränkung gehören nur bei derselben Run-ID zum Start.
Vorbereitung und Verbrauch bleiben eigenständige Handlungen.

Für einen tatsächlich gestarteten optionalen Bonus-Run bezeichnet
`optionalBonusRunSourceDefinitionId` die offene Quelle. Sie stammt
aus der gebundenen Aktion mit `optionalBonusRun`. Ein Angebot oder eine
noch offene Finanzierung erhält diesen Beleg nicht. Andere Aktionen
ohne regulären Aktionsverbrauch, etwa die verpflichtende Sequenz,
gelten nicht als optionaler Bonus-Run. Die interne Kennung für ein
neu ausgelöstes Angebot nach einem Erfolg steht gesondert unter
`successfulRunExtraRunSourceDefinitionId`. Sie darf die Quelle
der auslösenden Aktion auch beim Soforterfolg nicht überschreiben.

Beim Ende eines Runs bleibt die öffentliche Quelle bis zur Entscheidung
in `runnerTurnFlags.runEndBonusRun` gebunden. Falls Erfolg und
Run-Ende gleichzeitig ein Angebot auslösen, gehört die einzige offene
Entscheidung wie in den LegalActions dem Erfolgsangebot. Erst beim
ersten freien Entscheidungsfenster nach vorrangigen Pflicht-Runs oder
deren Verfall setzt die Engine `openedAtStateVersion`. Nur dieses Ereignis
enthält `runEndBonusRunOfferDefinitionId`. Bei Spielende entfällt das
Angebot. Für die Wartung belegt `normalMaintenanceRunSourceDefinitionId`
das Angebot. Auch bei einer Run-Sperre kann ein Verzicht erforderlich sein.
`bonusRunDecline` verwendet die vor dem Verzicht gebundene Definition.
`afterRun` unterscheidet den Run-Abschluss von einer Wartung. Start und
Verzicht lösen die Bindung. Instanzkennungen sind dafür nicht erforderlich.

### Runs auf alle Forts

`fortSequenceStart` nennt die öffentliche Quelle, Run-ID, das vorgesehene
Fort, den ersten oder einen weiteren Start und die Anzahl noch ausstehender
Versuche. Auch bei sofortigem Ende bleibt der erste Start ein Karten-Run.
`fortSequenceResult` trennt den Erfolg am tatsächlich angegriffenen Fort
vom Versuch für die Folge. Nach einer Umleitung auf ein anderes Fort
bleibt das ursprüngliche Ziel verfehlt. Bei `pending` stehen das nächste
Ziel, die verbleibende Anzahl und ein bisheriger Fehlschlag fest.
`unavailable` bezeichnet einen ausgefallenen Versuch ohne Run-ID.
Erst der Abschluss belegt den zusätzlichen Agendapunkt (`scored`) oder
den Verzicht auf eine künftige Aktion (`failed` oder `unavailable`).
Die separat gewertete Ereigniskarte behält ihre eigene Bindung. Sie
überschreibt weder die gestohlene Agenda noch die Quelle der Aktion,
die den Run beendet. Beide Belege enthalten keine Instanzkennungen.
Bei einer gesonderten Rez-Zahlung oder einem Gegen-Trace wird die
ursprüngliche Aktion intern fortgesetzt. Den Ausgang hält die Engine
deshalb am eigenen Zustandsobjekt dieses Übergangs bis zur Ereignisbildung
fest (`fort-sequence-result.ts`). Der Beleg bleibt außerhalb von
Spielstand und Hash. Das Replay erzeugt ihn beim tatsächlichen Ende neu.

### Zwei aufeinanderfolgende Runs am Zugende

Bei einem Run-Paar hält die direkte Starthandlung das angegriffene Fort
ebenso bis zum Sofortende fest. `runnerEndRunPairLaunchServerId` benennt
die Ansage, `serverId` beim Start das tatsächliche Ziel und
`runnerEndRunPairResultServerId` beim Abschluss das Ergebnisfort.
`runnerEndRunPairRunId` und die Ordinalzahl unterscheiden beide Runs.

Ein Ergebnis oder eine Aktionsschuld ergänzt die auslösende Handlung
über `runnerEndRunPairSourceDefinitionId`. Die allgemeine Kartenkennung
und Quelle bleiben bei der Handlung. Beim Stehlen bleibt also die Agenda
die gestohlene Karte, auch wenn dieselbe Aktion den zweiten Run beendet.

### Aktivierter Run mit geänderter ICE-Stärke

Bei einem aktivierten Run mit gebundener Begegnungsstärke nennt der
öffentliche `start_run`-Effekt zusätzlich `sourceDefinitionId`, die tatsächlich
für die Aktivierung eingesetzten Poolcredits in `paidCredits` (auch null)
und gegebenenfalls `sourceTrashed`. Der reguläre Aufpreis für den Run
bleibt ein eigener Beleg in `runCreditPayments`. Bei offener Finanzierung
ist noch keine Aktivierung bezahlt. Nach dem Einzug verbindet die Chronik
die Kosten, das angegriffene Fort, die gewählte Stärkeänderung und ein
eventuelles Folgeangebot in dieser Reihenfolge. Nur der gebundene
Starteffekt wird über seine `effectId` im Haupteintrag aufgeführt.
Die Runerzeugung hält Run-ID und Ziel auch dann fest, wenn der Run noch
in derselben Aktion endet. Dann trägt der Effekt `endedRun`. Bei
`runBecameSuccessful` zeigt die Chronik den erfolgreichen Abschluss.
Eine Umleitung oder ein Sofortabbruch durch einen Wurf wird über dieselbe
Run-ID zugeordnet. Die Ansage und das tatsächliche Ziel sind getrennt.

### Verlust bei Runbeginn

Bei einem Verlust durch Tags bezeichnen `runStartLossSourceDefinitionIds`
die beim Start gebundenen offenen Quellen im angegriffenen Fort.
`runStartLossCredits` nennt den möglichen Verlust. Den tatsächlichen
Abgang belegen `runStartLossApplied` und der öffentliche Effekt
`lose_credits` mit `reason: start_of_run`. Er kann auch null betragen.
Die Engine begrenzt den Gesamtverlust auf die verfügbaren Poolcredits.
Treffen Verlust und Vorschuss zusammen, bindet `runStartLossAfterAdvance`
die Reihenfolge an den Zeitpunkt der Abbuchung. Bei einem vorgezogenen
Verlust bleiben die später gewährten Credits verfügbar. Die Chronik zeigt
das anschließende Zahlungsangebot der Agenda erst nach beiden Buchungen.
Mehrere Auslöser teilen sich dieses Ergebnis. Die Chronik übernimmt
die Wirkung anhand ihrer `effectId` genau einmal, unabhängig vom
Preis des Runs und vom Saldo der ganzen Aktion.

## Bankhilfe im Zahlungsfenster

Die Eröffnung über `runnerCostPenaltySupportWindowOpened` enthält bei
Verstärkung und Brechen bereits Angaben zur beabsichtigten Aktion.
Die Chronik zeigt an dieser Stelle nur den Zahlungsbeginn mit dem Ziel.

Bei der Aktivierung einer Bank mit `runner_cost_penalty_support` enthält
`paymentSupport` den tatsächlich gezahlten Aktivierungspreis (`paidCredits`,
einschließlich null). `gainEffectId` bindet die erste Kartenwirkung
`gain_credits` an die öffentliche Auszahlung `gainedCredits`. Die
Zuschauerprojektion enthält die gemeinsamen Beträge und den Verweis,
während sie die Wirkung mit Sichtschranke herausfiltert.
Das gilt für Chiba Bank Account,
Liberated Savings Account und beide Varianten von Swiss Bank Account.
Die Chronik bindet daran die aufgedeckte und getrashte Quelle. Nur diese
`effectId` ist damit bereits berichtet. Der Sichtstatus der Wirkung bleibt
`hidden_info_barrier`. Die vor der Aktivierung verdeckte Karte bleibt
im Eröffnungsereignis unbekannt. Die spätere Bezahlung der ursprünglichen
Aktion ist eine eigene Buchung.

Ob eine Variante angeboten wird, hängt vom erreichbaren Restbetrag ab.
Swiss Bank Account darf auch die kleinere Auszahlung anbieten, wenn sie
zusammen mit den übrigen Quellen reicht. Nach dem Trash stehen weitere
Varianten derselben Karte nicht mehr zur Verfügung. Die Chronik zeigt
nur die gewählte Variante.

## Zahlung vor dem direkten Run

Bei noch offenen Abgangsfolgen meldet `resourceSacrificeRemoteRun` mit
`stage: "paid"` die Zahlung für Jayne ohne einen gestarteten Run.
Erst das Ereignis des tatsächlichen Starts belegt das Fort und meldet
`spent`. Bei sofortigem Start bleibt es bei `direct`. Bei Flatline fehlt
ein Startereignis. Die Chronik darf die Zahlung weder als Run gruppieren
noch die Ressource beim späteren Beginn ein zweites Mal abbuchen.

## Normale Wartung

Bei `repair_card` weist `normalMaintenancePayment` den tatsächlich gezahlten
Poolanteil aus, auch bei null Credits. Ohne angebotenes Kartenguthaben ist
`sources` leer. Bei angebotenen Karten bleibt die Reihenfolge einschließlich
der abgelehnten Kopien erhalten. Nur die zahlenden Quellen erscheinen mit
ihrem Beitrag, Rest und gegebenenfalls Ablage in der Chronik.

Beim Einsatz einer Korp-Reserve steht der endgültige Poolpreis ausschließlich
in `maintenanceCompletionChanges` beim Eintrag `reserve`. Dessen
`reserveEffectId` bindet die öffentliche Markerentfernung im selben Ereignis.
Sie liefert Position und Restbestand der Reserve. Weitere Markeränderungen
behalten ihre eigenen Effekt-IDs. Das gewartete Ziel bleibt bei verdeckter
Karte auf die öffentliche Ortsangabe beschränkt. Zahlungsbeleg und Entfernung
der Überlastung bleiben auch vor einer weiteren Wahl sichtbar.

## Wartungsoperationen

Die native Auflösung von `repair_maintained_cards` auf einer Operation bindet
nach der Markerentfernung `repairedCardCount` und `paidRepairCredits` an das
tatsächliche Ergebnis. Eine Zahlung von null Credits bleibt ausdrücklich
öffentlich. `targetCardDefinitionId` wird nur bei offenem oder gerezztem Ziel
veröffentlicht; ein verdecktes Ziel behält seine öffentliche Fortposition.
Die Chronik nennt in DE/EN/FR Quelle, zulässige Zielidentität, Fort,
Markerentfernung und Zahlung aus beiden Spielersichten. Die Regression liegt
in `apps/web/app/chronicle-overhaul.test.ts`.

## Verifikation

E10 wird mindestens über folgende Nachweise abgesichert:

- Shared-, Engine-, KI- und Web-Typecheck.
- vollständige Engine-Suite einschließlich Hidden Info, Replay, StateHash und
  deterministischem Zufall.
- Chronicle-, Action-Cue- und AI-Input-Tests.
- Event-Builder-Test: `abilityId` ist öffentlich, der interne Discriminator
  nicht; die private Replay-Aktion bleibt vollständig.
- Engine-Strukturguard und Selftest ohne `ResolvedGameEffect`-Assertion und
  ohne unregistrierte versionierte Ability-Payloadfelder.
