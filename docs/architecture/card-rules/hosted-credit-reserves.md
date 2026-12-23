# Kartenreserven und erzwungener Creditverlust

## Gemeinsamer Vertrag

Eine Kartenreserve sind Credits auf der Quelle (`bit`-Counter), getrennt
vom sofort zahlbaren Creditpool. Ohne gedruckten Anfangsvorrat beginnt sie
leer. Entnahme überträgt vorhandene Credits in den Pool; Auffüllen aus der
Bank verändert den Pool nicht. Quellenaktivität, nicht ein Kartentitel,
bestimmt die Verfügbarkeit. Verlassen der Installation entfernt die Counter
über den bestehenden Zonen-/Lifecycle-Owner.

`add_hosted_credits.perControllerCredits` multipliziert den unabhängigen
positiven Parameter `amount` mit der Zahl voller Gruppen im aktuellen
Controllerpool. Aktivierungskosten sind vorher vollständig bezahlt.
Gruppengröße und Grundbetrag müssen positive sichere Ganzzahlen sein;
das Ergebnis darf null sein. Ohne Gruppenparameter gilt die feste Addition.
`hostedCreditAdditionAmount` führt die Berechnung für Angebot und Ausführung.
Der Interpreter verwendet denselben Additions-, Counter- und Ergebnisowner
bei Aktivierung, Installation, Rezzen, Ausspielen und Verlustreaktion.

Aktuelle Aktivierungsangebote können eine Folge reiner Additionen exakt
quotieren. Enthält eine poolabhängige Folge weitere Wirkungen, fehlt dafür
noch eine vollständige Vorhersage ihrer Zwischenzustände: Das Angebot
scheitert mit `hosted_credit_pool_quote_requires_direct_additions`, statt
den Ausgangspool als Nachherbeweis zu benutzen. Die Ausführung eines
Einzeleffekts berechnet den Betrag stets aus seinem tatsächlichen Zustand.

`creditLossRecovery` bindet eine aktive, gerezzte Korp-Rootquelle an den
tatsächlichen, durch einen Runner-Karteneffekt erzwungenen Korp-Creditverlust.
`executeCreditLoss` begrenzt den Verlust am vorhandenen Pool und erhält
Controller sowie Definition und gegebenenfalls Instanz der verursachenden
Karte. Normale Zahlungen und eigene Korp-Kosteneffekte sind keine Runnerverluste.
Jede aktive Kopie erhält denselben tatsächlichen Verlust aus der Bank.
Die Reaktion verwendet `executeHostedCreditAddition`; sie verhindert den
Verlust nicht und erzeugt keine sofortige Poolgutschrift.

## Einmalige Runende-Erträge und Bruchstärke

Die [gemeinsamen Stealth-Zahlungsregeln](#stealth-zahlungen-und-verzögerte-brechvergütung)
gelten auch für eine ohne Anfangsladung beginnende, selbstgebundene Reserve.
Bei `onEmpty: "retain"` bleibt sie nach dem letzten Credit installiert.
Ohne eigenen Lifecycle-Effekt wird sie weder an Run- noch Zuggrenzen aufgefüllt.

`mark_run_end_source_counter_award` bindet Countertyp (`power` oder
`bit`) und positiven ganzzahligen Betrag. Mindestens ein tatsächlicher
Bruch durch die Instanz verdient genau einen Ertrag am Runende, unabhängig
vom Runerfolg und von der Zahl ihrer Brüche. Alle Fähigkeiten einer Quelle
verwenden hierfür dasselbe Ertragsprofil; widersprüchliche Profile scheitern
geschlossen. Pumpen allein verdient nichts. Fortwechsel-Reset bleibt ein
separater `onUse`-Effekt. Beim Verlassen der Installation erlöschen
Bruchzähler, Runstärke und Ertragsbeleg. Der bestehende Stärkeeffekt zählt
jede gebrochene Subroutine auch bei Gruppenbrüchen und bezahlter Fortsetzung.

## Startzugauswahl und Fortsetzung

`start_of_corp_turn.chooseHostedCreditAmount` ergänzt einen einzelnen
öffentlichen `take_hosted_credits`-Effekt mit
`up_to_amount_if_available` und der Bedingung
`source_has_hosted_credits`. Die gültigen Optionen sind alle ganzen Mengen
von null bis zum Minimum aus Effektmaximum und vorhandenem Vorrat.
Leere Quellen öffnen keine Auswahl. Null ist ein ausdrücklich gültiger
Verzicht. Die unabhängige `restrictedHostedCreditSource.onEmpty`-Angabe
bestimmt, ob die Quelle bei Entleerung erhalten bleibt oder getrasht wird.
Eine leere `usableFor`-Liste erlaubt keine direkte Zahlung. ICE-Rezangebote
lesen nur Quellen mit dem tatsächlichen Zweck `rez_ice`.

Der gemeinsame Korp-Leercheckpoint `hosted-credit-checkpoint.ts` prüft
aktive `corp_rezzed_root`-Quellen nach der vollständigen Aktion, also nach
der Rezbefüllung. Er verwendet den bestehenden Interpretereffekt
`trash_source_when_empty`, dessen Zonenowner und öffentliche Ergebnisse.
Er gilt auch nach fremder Entleerung; ungerezzte oder abgeschaltete Quellen
bleiben bestehen. Er erzeugt keine Restgutschrift.

Startzugentnahmen bleiben während ihrer gesamten Reihenfolge und Mengenwahl
im normalen Startzugfenster. Der gemeinsame Credit-Gain-Owner schließt dort
Investment-Firm-Umleitungen aus. Die Auswahlfortsetzung erhält dieses
Timing; sie wird nicht als gewöhnliche Hauptzugaktivierung ausgeführt.

`hosted-credit-withdrawal.ts` bindet Quelle, Definition, Choice-ID,
StateVersion und vollständige Optionen. Nach erneuter Prüfung führt der
bestehende Take-Owner die gewählte Menge aus. Der gemeinsame
Startzugresolver setzt anschließend seine Reihenfolge fort, ohne den
bereits begonnenen Trigger erneut auszulösen. Mehrere Kopien bleiben
eigenständige Quellen.

### Automatische Auszahlung bei Nordkai Leasing (MW-C61)

Nordkai Leasing erhält bei jedem tatsächlichen Rez neun Credits. Zu Beginn
des Korpzugs zahlt die Karte drei Credits aus, bei kleinerem Rest den
gesamten Rest. Der normale Effekt `take_hosted_credits` mit
`up_to_amount_if_available` begrenzt die Auszahlung am Vorrat. Ohne
`chooseHostedCreditAmount` gibt es keine Mengenwahl. Die Credits auf der
Karte sind nicht direkt ausgebbar. Beim letzten Credit greift der gemeinsame
Leercheckpoint.

Nur gleichzeitig fällige Kopien dieses Datenknotens werden gemäß
`order_independent_between_copies` ohne Rückfrage einzeln abgewickelt.
Bei gemischten Quellen bleibt die Reihenfolge wählbar.
`north-quay-leasing.test.ts` prüft auch den erneuten Rez, externe
Entleerung, den Verlust durch Zugriff und Replay. Die Chronik zeigt
die öffentlichen Effekte mit Quelle, tatsächlicher Entnahme und Leertrash.
Die wählbare Entnahme von lady@butterfield.bm bleibt unabhängig davon.

## Aktivierte Mengenwahl

`take_hosted_credits.mode: "chosen_up_to_amount"` bietet jede ganze Menge
von null bis zum Minimum aus `amount` und tatsächlichem Vorrat als eigene
Variante derselben aktivierten Fähigkeit an. Null verbraucht die normalen
Aktivierungskosten. Der geschlossene Vertrag erlaubt einen öffentlichen
Take-Effekt, optional gefolgt von `trash_source_when_empty`, die Bedingung
`source_has_hosted_credits` und unabhängige Aktions-/Creditkosten.
Andere Effekte und Aufrufarten werden bei der CardSpec-Validierung abgewiesen.

Der gemeinsame Parameterowner `engine/hosted-credit-selection.ts` in Cards
validiert Profil, Obergrenze und Auswahl. Engine-Angebot, Revalidierung und
Interpreter verwenden ihn. `hostedCreditTakeAmount` bindet die gewählte Menge
an die native Action; zusammen mit `gainCreditsAmount` quotiert es genau diese
Variante einschließlich null. Die Engine führt die gewählte Menge außerdem
als [Ausführungsparameter](../ai/turn-campaign-planner.md#12-routendefinierende-invocation).
Damit behalten gleich teure Angebote derselben Fähigkeit im Zugplan und
bei der Beobachtung der ausgeführten Aktion getrennte Identitäten.
Zahlung und Transfer verwenden unverändert
die Aktivierungskosten- und Hosted-Credit-Owner. Bezahlte Fortsetzungen
erhalten die ursprüngliche Actionpayload. Der generierte Semantikhint
kennzeichnet den Ertrag als dynamisch und erhält `withdrawalMaximum`;
`runner.credit_bank` bewertet die aktuell quotierten Beträge.
Der DTO erhält die endliche Wiederholungsgrenze. Der Bankowner darf eine
stärkere Auszahlung an einen bestehenden P6-Liquiditäts- oder
Portfolioreservebedarf binden. Er übernimmt dessen Wert, Version und Route;
`runnerNeutralFundingNeedValue` führt den gemeinsamen Elternwert.
Die Mengenwahl erzeugt weder einen eigenen Bedarf noch Vorrang vor einem
bereits sinnvollen Run.

Eine endliche `restrictedHostedCreditSource` mit leerer `usableFor`-Liste
erlaubt keine direkte Zahlung. Ihre Entnahmefähigkeit bleibt unabhängig.
`availability: "runner_installed"` und `onEmpty: "trash_source"` verwenden
den bestehenden Nachaktionscheckpoint auch nach fremder Entleerung, erst
nach vollständiger Installation und initialer Ladung. Vorzeitiger Trash
zahlt keinen Rest aus.

Prüfplan: `workers-fund.test.ts` prüft Installation und Wiederinstallation,
0/1/2/3, Restmengen, unabhängige Kopien, Leercheckpoint, nativen Trash,
Revalidierung und Replay. `selected-hosted-credit.test.ts` variiert
Obergrenze und Kosten unabhängig, prüft beide Seiten und die bezahlte
Fortsetzung. `hosted-credit-selection.test.ts` sichert den geschlossenen
Autorenvertrag ab.
`workers-fund.native.test.ts` prüft native Aufbau-/Auszahlungsköpfe des
Bankowners samt tatsächlichem Betrag und Gegenfall. Native und nummerierte
Mengen sowie gerenderte Chronik in DE/EN/FR aus beiden Sichten werden durch
`workers-fund-presentation.test.tsx` geprüft. Bestehende feste Take-Aufrufer
behalten ihre automatische, am Vorrat begrenzte Entnahme.

## Owner und Aufrufpfade

- Autorenvertrag: `packages/cards/src/engine/definition-effect-contracts.ts`,
  `definition-domain-contracts.ts`, `card-mechanical-contracts.ts`;
  CardSpec-Projektion und generierte Capability-/Hintregister.
- Effektbetrag, Mutation, Ergebnis:
  `packages/engine/src/ability-engine/hosted-credit-amount.ts`,
  `hosted-credit-addition.ts`, `card-implementation-effect-adapters.ts`.
- Verlustursache: `ability-engine/credit-loss.ts` und
  `game/economy/credit-loss.ts`; Interpreter, erfolgreiche Runs samt
  bezahlter Fortsetzung, Runintervention und Startzug-Viruscounter.
- Auswahl: Lifecycle-Start, `hosted-credit-withdrawal.ts`,
  Pending-Choice-Host und Wiederaufnahme der Korp-Startzugreihenfolge.
- Vorbereitung: `game/economy/hosted-credit-reserve-quote.ts` verwendet
  `placeCorpRoot` wie beide Installationspfade, normale Paymentmutation
  und die anschließend neu berechnete gemeinsame Root-Rez-Quote.
  Bindung: Aktion, Version, Quelle, Fort, Phase und ausdrückliche Annahme
  einer Installation samt Rez und einzelner späterer Ladung ohne
  dazwischenliegende Wirkung. Ungeklärte Zusatzwirkungen, Kosten oder
  zweckgebundene Mittel ergeben `reserveQuoteComplete: false` ohne
  numerische Nachherbehauptung. Diese Quote beweist keine Invarianz eines
  Verteidigungs- oder Runpfads.
- KI: `corp.economy/hosted-credit-reserve.ts` bewertet Vorbereitung,
  Ladung und aktuelle Entnahme; `hosted-credit-reserve-facts.ts` bindet
  generierte typisierte Semantik an Engineangebote. Einzelheiten stehen im
  [Economy-Vertrag](../ai/corp-plan-contracts.md#6-corpeconomy).
- Darstellung: Native und nummerierte Angebote verwenden die gemeinsame
  Aktionspräsentation. Interne Vorbereitungsquotes werden aus nummerierten
  Spielerangeboten entfernt. Der öffentliche Ereignisowner
  `public-hosted-credit-withdrawal-context.ts` liefert Quelle, Beginn,
  Betrag, verbleibende Reserve und tatsächlichen Pool für die Chronik in
  DE/EN/FR. Verdeckte Quellen werden dadurch nicht veröffentlicht.

- Breakerpfade: `run-duration-payment.ts` führt Quellenprüfung, Angebot,
  Zahlung und Zahlungsfortsetzung; `runner-breaker-action-execution.ts`
  bindet tatsächliche Einzel-/Gruppenbrüche und bezahlte Wiederaufnahme.
  `run-end-cleanup.ts` verwendet für Credit-Erträge den bestehenden
  `executeHostedCreditAddition`-Owner. `temporary-breaker-strength.ts`
  bereinigt Installationsbelege; `public-icebreaker-strength-changes.ts`
  meldet tatsächlichen Runstärkegewinn und dessen Ende.
- KI-Breakerbudget: generiertes typisiertes Breakerprofil und Engine-
  Encounterquote führen die Zahlungsbeschränkung. Der bestehende Owner
  `runner.convert_run_window` verwendet `runner-encounter-credit-budget.ts`
  und `visible-run-credit-budget.ts`. Instanzgebundene Stealth-Reserven
  sind separate Konten, keine allgemeinen Credits und keine Mittel für
  andere Kopien. Die aktuelle Zugprojektion und Restpfadsuche verbrauchen
  dieselben gebundenen Beträge. Wartungs- und Tag-Quotes erhalten die
  Bindung; unvollständige Wartungsmodelle behaupten keine freie Verwendung.

## Prüfplan und bleibende Nachweise

`packages/engine/src/index-tests/mechanics/snowball-beta.test.ts`
prüft native Installation, Stärke über mehrere Begegnungen, erfolgreiche
und abgebrochene Runs, genau einen Ertrag, Zugpersistenz, Kopientrennung,
gemischte Stealth-Zahlung, leere und entfernte Quellen, Revalidierung,
Replay sowie freie und abweichende Preise/Ertragsmengen für beide erlaubten
Countertypen. Der gemeinsame Ausführungstest prüft zusätzlich die bereits
bezahlte Gruppenfortsetzung.
Eigenbindung wird mit endlicher Reserve (Erhalt/Trash) und Auffüllung geprüft.

`packages/ai/src/runner/run-window/snowball-beta.native.test.ts`
führt den nativen Installationskopf mit anschließender Runplanung bis zum
Zugriff aus. Pumpen und Brechen bleiben an aktuelle Plan-, Step-, Routen-
und Versionsbindungen gebunden. Der Gegenfall verwirft einen bezahlbaren
Pump, wenn erst ein späterer Runendertrag den nötigen Bruch finanzieren
könnte. Aktuelle und folgende Pfadbudgets schließen fremde Eigenvorräte aus.
Die Quellenbindung wird nach dem positiven DTO-Durchlauf geprüft; die
Planungsidentität des normalen Input-Builders bleibt erhalten.
`apps/web/app/snowball-beta-presentation.test.tsx` prüft native und
nummerierte Angebote sowie die gerenderte Chronik für variable Preise,
Gruppenstärke und Ertragsmengen in DE/EN/FR aus beiden Sichten.

`packages/engine/src/ability-engine/hosted-credit-reserve.test.ts`
prüft native Wirkung und Grenzen: HQ-Installation, vollständige
Vorbereitungskosten, Nullertrag und Gruppenschwellen, unabhängige
Gruppen-/Betrags-/Kostenparameter und Interpreteraufrufe, alle Entnahmemengen,variable Entnahmegrenze, Quellenaktivität, Zahlungen als Gegenfall,
tatsächlichen statt nominellen Verlust, bezahlte Runfortsetzung,
Virusursache über Zuggrenzen, mehrere Kopien und Trashverlust.
Stale Actions, Hidden Info und Replay/StateHash gehören zu diesen Szenarien.

`packages/ai/src/corp/economy/hosted-credit-reserve.native.test.ts`
weist echte `chooseAiAction`-Köpfe durch Kostenprüfung und Zugrestsuche
bis zur Anwendung nach: Installation, Rez, Ladung, Entnahme, Mehrquellenreihenfolge
und begründeter Ladeverzicht trotz Guthaben. Eine neue Wartungs- oder
Reparaturfähigkeit wird einer Quelle ohne solchen Kartenvertrag nicht gegeben.

`apps/web/app/hosted-credit-reserve-presentation.test.tsx` prüft variable
Beträge, native und nummerierte Choices sowie die tatsächlich gerenderte
Chronik in DE/EN/FR aus beiden Spielersichten. Gemeinsame Änderungen behalten
außerdem die fokussierten Interpreter-, Aktivierungs-, Runfortsetzungs-,
Installations-, Angebots- und KI-Auswahlregressionen sowie die Typ- und
Strukturprüfungen der betroffenen Pakete. Die vollständige mechanische
Familienklassifikation in `packages/cards/src/prospective-capabilities.test.ts`
führt `creditLossRecovery` ausdrücklich als `requires_engine_quote`: Eine
statische Vorschau darf keinen noch nicht eingetretenen Runnerverlust als
sicheres Reserveeinkommen ausweisen.

## Stealth-Zahlungen und verzögerte Brechvergütung

`icebreakerCreditSourceRestriction: "stealth"` bindet die vollständigen
Brecherkosten an Stealth-Quellen. Poolcredits, Bad Publicity, allgemeine
Runcredits und Entnahmehilfen ersetzen diese Quellen nicht. Mehrere
zulässige Quellen dürfen gemeinsam zahlen. Die unabhängige Quellenoption
`requireSelfBreakerForIcebreakerUse` bindet eine Reserve an genau ihre
eigene Instanz; sie ist weder eine Auffüllregel noch eine Verfallsregel.
`availability`, `refresh`, `onEmpty`, Verwendungszweck und gegebenenfalls
Hostbindung bleiben eigenständige Bedingungen.

`add_source_credits_at_run_end.amount` im erfolgreichen Brecheffekt ist ein
positiver ganzzahliger Ertrag je tatsächlich gebrochener Subroutine, unabhängig
vom bezahlten Preis. Pumpen, abgelehnte Aktionen und noch nicht aufgelöste
bezahlte Unterbrechungen erzeugen keinen Ertrag. Der Run hält die Quittung
mit Instanz und Definition bis zu seinem erfolgreichen oder erfolglosen Ende.
Verlassen der Installation entfernt sie; Wiederinstallation übernimmt sie
nicht. Eine solche Quittung ist vor Runende kein verfügbares Zahlungsmittel.

Gemeinsame Owner und Aufrufpfade:

- `run-duration-payment.ts` führt Angebotskapazität, Zahlung und erneute
  Kostenprüfung einschließlich Stealth-Sperren und Instanzbindung.
- `icebreaker-abilities.ts` übersetzt den parametrisierten Brecheffekt.
  `runner-breaker-action-execution.ts` meldet bestätigte Einzel-, Gruppen-,
  freie und erfolgreiche Zufallsbrüche sowie bezahlte Fortsetzungen an
  `run-end-breaker-credit-awards.ts`.
- `run-end-cleanup.ts` löst die Quittung einmalig über den vorhandenen
  `executeHostedCreditAddition`-Mutations- und Ergebnisowner auf.
  `zone-mutation.ts` verwirft Quittungen ausgeschiedener Installationen.
  Zugbeginn verwendet weiterhin den gewöhnlichen Lifecycle-Interpreter.
- `CounterCreditPool`, CardView und KI-DTO erhalten dieselbe Selbstbindung.
  Im Fachowner `runner.convert_run_window` verwenden aktueller
  Begegnungsplan und Restpfad die vorhandenen
  `runner-encounter-credit-budget.ts`/`visible-run-credit-budget.ts`.
  Der gemeinsame Helfer `stealth-credit-payment.ts` filtert Quellbindungen;
  er wählt keine Aktion. Am Runende verfallende Quellen werden zuerst,
  danach am Zugbeginn wiederkehrende Quellen und zuletzt angesparte
  Reserven ausgegeben; innerhalb jeder Gruppe gilt stabile Instanzreihenfolge.
- Die eingeschränkte statische Wartungsvorschau hat für solche gebundenen
  Quellen noch keinen Nachherbeweis. Sie kennzeichnet diesen Fall ausdrücklich
  als unvollständig; sie behauptet keine Finanzierung mit gewöhnlichem Geld.
- Native und nummerierte Aktionen sowie die DE/EN/FR-Chronik verwenden die
  bestehenden Brech-, Stärke- und Reserveergebnisse, ohne Kartensondertexte.

Prüfplan: `patience.test.ts` belegt native Installation, Zugladung,
gemischte Stealth-Zahlung, Stärkegrenze, mehrere Brüche, erfolgloses Runende,
Quellenverlust, Wiederinstallation, Null-/Mehrkosten und variablen Ertrag,
Stale-Revalidierung sowie Replay/StateHash. Die Ownerregressionen in
`run-duration-payment.test.ts` und
`runner-breaker-action-execution.test.ts` prüfen unabhängige
Quellenparameter, unzulässige Finanzierung und die bezahlte Fortsetzung.
`patience.native.test.ts` prüft tatsächliche `chooseAiAction`-Köpfe
des Runowners bis zur Anwendung, finanzierten Bruch und Nichtfinanzierbarkeit
trotz Poolguthaben. `patience-chronicle.test.tsx` prüft beide Sichten,
alle drei UI-Sprachen und nummerierte Angebote. Eine Kombination mit einer
noch nicht registrierten Begleitkarte ist kein durch diese Tests behaupteter
nativer Nachweis; gemeinsame Quellenparameter werden separat geprüft.

Der gemeinsame Prüfplan umfasst außerdem die Komposition einer
selbstgebundenen wiederkehrenden Stealth-Quelle mit festem Einzelbruch:
`one-hand-clapping.test.ts` prüft Installation, gleiche und unzureichende
Stärke für alle ICE-Klassen, externe Stärke, getrennte Kopien, gemischte
Zahlung, Erschöpfung ohne Trash, Wiederinstallation, Auffüllung ausschließlich
zum eigenen Zugbeginn und Replay. Dafür bleiben `on_install`,
`restrictedHostedCreditSource` mit `requireSelfBreakerForIcebreakerUse`
und `icebreakerCreditSourceRestriction` eigenständige bestehende Verträge.
Standard- und Effektinstallation verwenden `executeOnInstall`; die
wiederkehrende Auffüllung gehört weiterhin zu `refreshRecurringCredits`.
`one-hand-clapping.native.test.ts` führt den echten Runowner-Kopf bis zum
bezahlten Bruch aus und prüft das unfinanzierbare Gegenfenster trotz Poolgeld.
Es entsteht kein zusätzlicher KI-Owner.

Tatsächliche Brechzahlungen erhalten ihren Ergebnisbeleg direkt in
`spendRunnerRunCredits`, einschließlich Nullpreis und sämtlicher
öffentlicher Kartenanteile, Pool-, temporärer und Bad-Publicity-Credits.
Ein noch offenes Finanzierungsfenster erhält keinen Zahlungsbeleg.
Die Quittung bleibt in der bezahlten Action gebunden; eine Fortsetzung
zahlt nicht erneut. `applyPublicSubroutineBreakContext` prüft Quellenlisten,
positive Teilbeträge und deren Summe vor der Veröffentlichung.
Verdeckte Quellen geben keine Definitionen oder Instanzen preis.
Die gemeinsame Chronik zeigt diese tatsächlichen Anteile auch im einfachen
Modus. `one-hand-clapping-chronicle.test.tsx` prüft Installation, Bruch und
Auffüllung mit Preisen 0, 2 und 3 in DE/EN/FR aus beiden Sichten sowie native
und nummerierte Angebote; die Zahlungsowner-Regression prüft auch
gemischte Pool-/Runmittel und inaktive verdeckte Quellen.

## Rungebundene Zahlungsreserven

`restrictedHostedCreditSource.refresh` unterstützt zusätzlich
`{ timing: "run_start", mode: "reset_to_capacity" }` mit
`expires: "run_end"`. Die positive ganzzahlige Kapazität ist unabhängig
von Verwendungszweck, Stealth-Eigenschaft und optionaler Selbst-/Hostbindung.
Eine solche Quelle erhält weder bei Installation noch am Zugbeginn Credits.
Sie bleibt nach Verbrauch installiert; die Verfallsregel ist kein Selbsttrash.

`game/payment/run-scoped-hosted-credits.ts` führt den gemeinsamen
Mutationsowner: Nach Erzeugung eines Runs lädt er die aktiven installierten
Quellen über `executeHostedCreditAddition`; die zentrale Runerzeugung
bindet sowohl Basisaktionen als auch Karten-Runs. Die zentrale Runbereinigung
gibt ungenutzte Credits vor verzögerten Brechvergütungen zurück, bei Erfolg,
Abbruch und erzwungenem Runende. Eine erst nach Runbeginn eingetretene
Installation erhält keine rückwirkende Ladung. Zonenwechsel und Deckersetzung
übernehmen keine Counter. Normale Deckersetzung reicht die verursachende
LegalAction an den bestehenden Leave-Lifecycle- und Schadensowner weiter.

`CounterCreditPool.runStartQuote` ist eine bedingte Nachherquote für eine
bereits installierte Quelle außerhalb eines laufenden Runs. Sie verwendet
denselben Ladungsowner auf einer isolierten Counterkopie und bindet Instanz,
Definition und StateVersion. Der Auffüllmodus bindet zusätzlich die Kapazität
und die ausdrückliche Annahme `next_run_starts_with_source_active`.
Für eine Quelle ohne Kapazität, Auffüllung und Runendverfall erfasst
`next_run_starts_with_accumulating_source_active` stattdessen den separaten
`creditGain`: Nachherbetrag gleich aktuelle Counter plus tatsächlicher
Runstart-Zuwachs. Der Owner unterstützt dafür ausschließlich unbedingte
quellenlokale `add_hosted_credits`-Effekte und führt dasselbe native
Additionsprimitiv auf der isolierten Counterkopie aus. Eine erschöpfte
installierte Quelle bleibt mit dieser Quote sichtbar.

Die Quote ist kein aktueller Vorrat und keine Nachherquote einer noch
ausstehenden Installation. Im aktiven Run gelten ausschließlich die
tatsächlich verbleibenden Counter; die Quelle lädt innerhalb dieses Runs
nicht erneut. Unbekannte oder inaktive Quellen
liefern keine solche Quote. Der KI-DTO prüft Quellen-, Versions- sowie je nach
Variante Kapazitäts- oder Zuwachsbindung; der gemeinsame Runbudgetowner
übernimmt diese Fakten ohne doppelte Ladung.
Die gemeinsame Tag-/Rigbindung erhält Verfall und vollständige Runstart-Quote.
Die eng begrenzte statische Wartungseintrittsquote unterstützt diese
Runstart-Ladung noch nicht und meldet dafür ausdrücklich
`unsupported_entry_mechanics` statt aktueller Nullcounter als Nachherbudget.

Die fachliche Vorbereitung bleibt bei `runner.develop_board_and_hand`
beziehungsweise `runner.recurring_economy`. Eine eingeschränkte
Creditfunktion darf einen konkret gebundenen Speicherbedarf derselben Karte
nicht verdecken. Ohne diesen Bedarf bleibt die unabhängige Investition im
bestehenden Economy-Bewerter abwägbar. Der Runowner verwendet aktuelle
Angebotskosten und dieselbe Quellenreihenfolge wie die Engine. Es gibt keinen
neuen Chooser und keine zukünftige Reserve als allgemeines Installationsgeld.

Ladung, tatsächliche Zahlung je Quelle und Rückgabe liefern gemeinsame
öffentliche Reserve-/Counterergebnisse. Eine Zahlungsquittung nennt die
konkrete Quelle, den benutzten Breaker, den bezahlten Betrag und den Rest.
Die gemeinsame Chronikdarstellung lokalisiert diese Ergebnisse in DE/EN/FR.

Prüfplan und bleibende Nachweise:

- `tenebrum-runabout.test.ts`: native Installation einschließlich verzögerter
  Installation während eines Runs ohne rückwirkende Ladung, Basis- und Karten-Runs,
  Kapazitäten 1 und 3, mehrere Runs, alle Runendarten, gemischte Zahlung mit
  einer instanzgebundenen Eigenreserve, Pumpen eines Breakers ohne
  Stealth-Untertyp, unzulässige Zahlungszwecke, Deckersetzung einschließlich
  Leave-Schaden, Revalidierung sowie Replay/StateHash.
- `run-duration-payment.test.ts`: dieselben Verwendungsgrenzen einschließlich
  verrauschender Breaker und die unabhängige Selbstbindung auch beim
  Runstart-Auffüllmodus. `runner-breaker-action-execution.test.ts` erhält
  die Prüfung bezahlter Fortsetzungen am gemeinsamen Zahlungsowner.
- `tenebrum-runabout.native.test.ts`: tatsächlicher Installationskopf des
  Aufbauowners durch Kostenprüfung und Zugrestsuche, begründetes Zurückstellen
  ohne Speicherbedarf, native Begegnungsentscheidung und Anwendung mit
  gemischter Stealth-Zahlung, Gegenfall ohne Quelle trotz Poolguthaben,
  erschöpfte Reserve sowie Quellen-/Versions-/Betragsdrift im DTO.
- `tenebrum-chronicle.test.tsx`: tatsächlich gerenderte Ladung, Zahlung und
  Rückgabe aus beiden Sichten in DE/EN/FR sowie native und nummerierte
  Brechangebote mit Kapazitäten 1 und 3.
- Die gemeinsamen nativen Kombinationen verwenden die registrierten
  Begleitkarten: One Hand Clapping zahlt aus Runabout und Eigenvorrat;
  Looking Glass passt seine Stärke in beide Richtungen an und bricht nur
  bei Gleichheit. Zwei tatsächliche Brüche ergeben bei Patience zwei,
  bei Snowball in Beta genau einen eigenen Runende-Credit.
  Die KI startet außerdem einen durch die bedingte Runstart-Quote
  finanzierten Run und führt denselben Pfad bis zum tatsächlichen Zugriff
  aus, einschließlich gemischter Zahlung und Replay.
