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

## Startzugauswahl und Fortsetzung

`start_of_corp_turn.chooseHostedCreditAmount` ergänzt einen einzelnen
öffentlichen `take_hosted_credits`-Effekt mit
`up_to_amount_if_available` und der Bedingung
`source_has_hosted_credits`. Die gültigen Optionen sind alle ganzen Mengen
von null bis zum Minimum aus Effektmaximum und vorhandenem Vorrat.
Leere Quellen öffnen keine Auswahl. Null ist ein ausdrücklich gültiger
Verzicht; das Leeren trasht die Quelle nicht.

`hosted-credit-withdrawal.ts` bindet Quelle, Definition, Choice-ID,
StateVersion und vollständige Optionen. Nach erneuter Prüfung führt der
bestehende Take-Owner die gewählte Menge aus. Der gemeinsame
Startzugresolver setzt anschließend seine Reihenfolge fort, ohne den
bereits begonnenen Trigger erneut auszulösen. Mehrere Kopien bleiben
eigenständige Quellen.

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

## Prüfplan und bleibende Nachweise

`packages/engine/src/ability-engine/hosted-credit-reserve.test.ts`
prüft native Wirkung und Grenzen: HQ-Installation, vollständige
Vorbereitungskosten, Nullertrag und Gruppenschwellen, unabhängige
Gruppen-/Betrags-/Kostenparameter und Interpreteraufrufe, alle Entnahmemengen,
variable Entnahmegrenze, Quellenaktivität, Zahlungen als Gegenfall,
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
