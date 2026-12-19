# Wartungsfenster – mechanische Integrationstests

Die Tests für aktive Karten verwenden die reguläre CardSpec-Discovery,
Capability-IDs, Supportdaten und KI-Hints von `maintenance-window`.
Zusätzliche Testvarianten prüfen gezielt andere Parameter gemeinsamer
Mechaniken. Dazu gehören die bepreiste Variante von Kavitation und die
isolierte Operation unter `visitor-transfer/`. Diese Fälle belegen die
jeweilige Mechanik. Für MW-C36 gilt der native Test
[`wartungsfenster-nemesis.test.ts`](../../packages/engine/src/index-tests/mechanics/wartungsfenster-nemesis.test.ts).

Die fokussierten Fälle prüfen echte Engine-LegalActions und Zustandsänderungen,
Kosten, Choices, deutsche und englische Texte, Hidden-Information-Grenzen, Replay
sowie die jeweils belegten KI-Owner. Ein bestandener Fall ist keine gespielte
Partie und kein allgemeiner Balance- oder Optimalitätsnachweis.

## Prüfplan: Letzte ICE-Passage und optionales Ziehen

Verträge: [ICE-Passagen](../../docs/architecture/card-rules/ice-passage-history.md)
und [normale HQ-Positionswahl](../../docs/architecture/card-rules/printed-die-rewards-and-ice-placement.md).
Revisor bindet freie normale HQ-Installation, `corp_optional_draw.amount: 1`
und `end_the_run_if_last_passage_resolved`. Diese Parameter bleiben unabhängig.

| Aufrufpfad                                               | Gemeinsamer Owner                                                                              | Nachweis                                                                                                                                                                                                                                                      |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angebot, Kosten, Einfügung und vollständiges Nachherfort | `corp-ice-placement`, normale Installations-/Rezowner, gemeinsame Fortprojektion               | `auditor/engine.test.ts`: alle Positionen, volle Kosten, Sentry/Minotaur, verdeckte Identität, Replay; bestehende Spot-Check-Fälle für andere Installationswirkungen und relative Empfänger                                                                   |
| Begegnung, Passage und neue Runs                         | `ice-passage-history`, Begegnungseintritt, Fortbewegung und tatsächliche Subroutinenausführung | fehlender Vorgänger, Verzicht als Ausführung, getrennte Brüche, vollständig gebrochene, ungerezzte, umgangene und subroutinenlose Passage, Umleitung, Wiederbegegnung, neuer Run                                                                              |
| Ziehwahl und Fortsetzung                                 | `printed-die-reward`, gemeinsame Zieh-/Ersatz- und Ergebnisowner                               | Mengen 1/2, Ziehen/Verzicht, leeres R&D, veraltete Bindung, öffentliche temporäre Dreff-Begegnung; bestehende W6-Aufrufer bleiben geprüft                                                                                                                     |
| Native KI durch DTO und Zugrestsuche                     | `corp.defend_servers`, `corp.hand_and_agenda_management`, `runner.convert_run_window`          | `packages/ai/src/runtime/auditor.native.test.ts`: bezahlte innere Installation, Rez und tatsächliches Runende; fehlender Rezcredit; keine sichere Sperre am ersten ICE; Pflichtziehreserve mit/ohne Ersatz, Handkapazität, temporäre Quelle und native Brüche |
| Native/nummerierte Angebote und sichtbare Chronik        | gemeinsame Aktionspräsentation und `ChroniclePanel`                                            | `apps/web/app/auditor-presentation.test.tsx`: DE/EN/FR, beide Sichten, Positionsmenüs, Auswahlbeginn, Mengen 1/2, Verzicht, Ziehen, erfülltes/nicht erfülltes Runende, keine gezogenen Identitäten                                                            |

Register und Hints werden über ihre Generatoren erneuert. Die betroffenen
Pakettypen, Struktur- und Lokalisierungsgates ergänzen die fokussierten Tests.
Die Tests belegen keine gespielte Balance.

Die kombinierte Regression in `emergency-footbridge.test.ts` verbindet
`consumeNextApproachBypass` mit `recordCompletedIcePassage`: Nach ausgeführter
Credit-Subroutine ersetzt der gerezzte oder ungerezzte umgangene Nachbar den
Passagenbeleg mit null Ausführungen. Der folgende Revisor beendet den Run
nicht; seine eigene Passage zählt anschließend wieder regulär. Replay prüft
die ganze Folge. `auditor.native.test.ts` führt dieselbe Bindung durch den
positiven DTO bis zur nativen Runner- und Korp-Entscheidung; der vorhandene
Gegenfall ohne Bypass verlangt bei ausgeführter Vorpassage einen echten Bruch.

## Prüfplan: Rabatt bei der nächsten Annäherung

Vertrag: [instanzgebundener Rezrabatt](../../docs/architecture/card-rules/next-approach-rez-discount.md).
Vorschaltrelais bindet die vorhandene normale HQ-Positionsberechtigung und
den neuen gemeinsamen Subroutinenparameter `amount: 2`.

| Aufrufpfad                                              | Owner                                                                                         | Nachweis                                                                                                                                                                                                           |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| HQ-Installation, Position und vollständiges Nachherfort | `corp-ice-placement`, normale Installationskosten und bestehende Fortprojektion               | Reguläre Karteninstallation, alle Positionen und Replay; bestehende Spot-Check-Szenarien für Jenny Jett und relative Empfänger                                                                                     |
| Subroutine, Zielbindung, Rezpreis, Zahlung und Ablauf   | `next-approach-rez-discount`, `quoteCorpRezCost`, `rezCard`, Begegnung/Passieren/Runende      | `packages/engine/src/index-tests/maintenance-window/prestage-relay.test.ts`: getrennte Brüche, kein Nachbar, Quelle/Ziel, Rabatt 0/2/9, Kalibrierstation, variable Preise, bezahlte Choice, Sichtschutz und Replay |
| Effektgetriebener kostenloser Rez                       | derselbe Kosten- und Rezabschlussowner                                                        | `rez-card.test.ts`: Parameter 0/2/8, kein Gewinn, tatsächlicher Verbrauch                                                                                                                                          |
| Native Vorbereitung und aktuelle Reaktion               | `corp.defend_servers`, generierte Semantik, gemeinsame LegalAction-Preise und Zahlungsbindung | `packages/ai/src/runtime/prestage-relay.native.test.ts`: Installationskopf, Rez, Preisgrenze, optionaler Vorratsverbrauch und begründeter Verzicht trotz Guthaben                                                  |
| Angebote und tatsächlich gerenderte Chronik             | normale Aktionspräsentation, `build-event` und gemeinsame Chronik                             | `apps/web/app/prestage-relay-presentation.test.tsx`: DE/EN/FR, beide Seiten, native/nummerierte Angebote, Parameter und Ablauf                                                                                     |

Fokussierte Prüfungen laufen in den regulären Engine-, AI- und Web-Paketpfaden.
Die gemeinsamen Typoberflächen, Register und Hints erhalten ihre betroffenen
Typechecks und Strukturgates. Die bestehenden Karten und Bildquellen bleiben
eigenständige Quellen.

## Prüfplan: Verdeckte Tagvermeidung mit Ziehfolge

Verträge: [generische Engine-Primitive](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig),
[Tagvermeidung mit Ziehfortsetzung](../../docs/architecture/engine/damage-runtime-architecture.md#bezahlte-verhinderung-mit-wartung-oder-ziehfortsetzung)
und [Präventionsbewertung](../../docs/architecture/ai/runner-plan-contracts.md#bewertung-von-verzicht-und-verhinderungsfolgen).

Nicht meine Adresse bindet die vorhandenen Parameter `hidden`,
`avoid_tag.amount = 1`, `trash_source` und `onAvoid.draw_cards.amount = 1`;
ohne `activeOnlyDuring` gilt keine Runbeschränkung. Es entsteht kein neuer
Mechanikowner.

| Pfad                                             | Gemeinsamer Owner                                                                                                      | Nachweis                                                                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Installation und Quellenkosten                   | normale Runner-Installation, Hidden-Ressourcenvertrag, `prevention-sources.ts` und Runner-Zonentransition              | bezahlte verdeckte Installation, öffentlicher Heap, fremder Trash ohne Ziehen                                                    |
| Angebot, Revalidierung und tatsächliche Tagmenge | `prevention-window.ts`, Tag-Receipt-Owner                                                                              | Einzel-/Mehrfach-Tags, Kopien, Verzicht, vorhandene Tags, kein Resttag, veraltete Aktion                                         |
| Gebundene Ziehung und Fortsetzung                | `tag-avoidance-followup.ts`, normaler Runner-Ziehowner                                                                 | City Surveillance, leeres Deck, gespeicherte Fortsetzung, Replay; keine Auszahlung für vermiedene Tags bei Offene Rechnung       |
| Vorbereitung und native Reaktion                 | bestehende Runner-Defense-/Rig-Pläne, `runner.convert_run_window` und `runner.defense_and_recovery` außerhalb des Runs | `packages/ai/src/runtime/not-my-address.native.test.ts`: tatsächliche Installation und angewandte Choice                         |
| Sichtbare Angebote und Chronik                   | gemeinsame Choice-Präsentation, PublicEvents und `ChroniclePanel`                                                      | `apps/web/app/not-my-address-presentation.test.tsx`: DE/EN/FR, beide Seiten, verdeckter Auswahlbeginn und tatsächliches Ergebnis |

Die Engine-Szenarien liegen in
`packages/engine/src/index-tests/maintenance-window/not-my-address.test.ts`.
Bestehende Tagvermeidungs-/Ziehregressionen bleiben unverändert.

## Prüfplan: Creditgewinn mit Bypass des inneren ICE

Verträge: [generische Engine-Primitive](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig),
[Positionswahl und gebundener Bypass](../../docs/architecture/card-rules/printed-die-rewards-and-ice-placement.md#creditgewinn-mit-gebundenem-bypass-des-inneren-ice)
und [öffentliche Engine-Präsentation](../../docs/architecture/localization/engine-presentation-boundaries.md).

| Pfad                                                       | Gemeinsamer Owner                                                                                               | Nachweis                                                                                                                                                                                     |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normale Installation aus HQ, Angebot, Kosten und Einfügung | unverändert `corp-ice-placement.ts` und `install-card.ts`                                                       | alle Positionen, gleicher Preis, fehlende Mittel und veraltete Aktion; bestehende Spot-Check-Fälle sichern relative ICE und Jenny Jett                                                       |
| Gedruckte und dynamisch kopierte Subroutine                | Cards-Projektion, `printed-subroutine-implementations.ts`, `next-approach-bypass.ts`, gewöhnlicher Creditgewinn | gerezzter/verdeckter Nachbar, kein Nachbar, Bruch, Mengen 0/3/5, Ersatzwahl mit und ohne Umleitung                                                                                           |
| Zielbindung, Annäherung, Entfernung und Runende            | `run-movement.ts`, `zone-mutation.ts`                                                                           | kein Retarget, Quellenverlust, Fortwechsel mit/ohne Rückkehr, Neuinstallation, zweite Annäherung, Jackout, Replay und Hash                                                                   |
| Native Entscheidung und Kostenfolgen                       | `runner.convert_run_window`, bestehende Defense, `corp.economy`                                                 | echter angewandter Run-Kopf mit Receipt, Jackout ohne Receipt, bezahlbarer aber nutzloser Aufbau/Rez bleibt ungewählt; reale Credit-Ersatzwahl und gebundene Zugprojektion mit/ohne Pfändung |
| Native/nummerierte Angebote und tatsächliche Chronik       | gemeinsame Aktionspräsentation und `ChroniclePanel`                                                             | DE/EN/FR, beide Seiten, Quelle/Fort/Position, öffentliche und verdeckte Ziele, Beträge 0/3/5 und wirkungsloser Fall                                                                          |

Die Engine-Fälle liegen in
`packages/engine/src/index-tests/maintenance-window/emergency-footbridge.test.ts`,
die nativen KI-Fälle in
`packages/ai/src/runtime/emergency-footbridge.native.test.ts` und die
Darstellung in `apps/web/app/emergency-footbridge-presentation.test.tsx`.
Kontrollierte Topologie- und Kopiersnapshots sind als solche gekennzeichnet;
ihre folgenden Aktionen und Replayprüfungen sind nativ. Der kontrollierte
Aufbau vor dem Rez-Gegenfall ist kein positiver KI-Installationsnachweis.
Die Karte erzeugt selbst keine optionale Zahlung oder neue Auswahl.
Die bestehende Credit-Ersetzung bleibt beim Wirtschaftsowner.
Die gemeinsame Ablaufprobe mit einem bereits gebundenen Rezrabatt prüft,
dass der Bypass das Ziel ungerezzt passiert und dabei beide einmaligen
Bindungen über den normalen Runbewegungsowner verbraucht.
Betroffene Typoberflächen, Register, Hints und Paketgrenzen werden mit
den bestehenden Gates geprüft. Es werden keine Balancepartien behauptet.

## Prüfplan: Positionswahl und W6-Erträge

Vertrag: [W6-Erträge und freie ICE-Installationspositionen](../../docs/architecture/card-rules/printed-die-rewards-and-ice-placement.md).

| Pfad                                                                             | Gemeinsamer Owner                                                                                                 | Nachweis                                                                                                                                                                                        |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normales HQ-Angebot, Zahlung, Einfügung und bedingtes Fort nach Installation/Rez | `corp-ice-placement.ts`, `install-card.ts`, `visible-post-rez-run-quote.ts`; Defense liest die gebundene Position | `spot-check/engine.test.ts`: alle Positionen, unveränderte Kosten, Boreas/Minotaur, verdeckte Identität, Jenny Jett; `spot-check/ai.native.test.ts`: sämtliche Varianten und vertauschte Quotes |
| Tatsächliche Subroutine, Creditersatz, optionale Ziehung und Fortsetzung         | `printed-die-reward.ts`, bestehende Credit-/Ziehowner und `corp-draw-public-result.ts`                            | `spot-check/engine.test.ts`: sechs W6-Werte, Bruch, Mengen-/Gegenfälle, Ersetzungen, Niederlage, Drift und Replay                                                                               |
| Vorbereitung, Rez und aktuelle Ziehentscheidung                                  | `corp.defend_servers`, `corp.hand_and_agenda_management`; gemeinsame Semantikprofile und positive DTO-Fakten      | `spot-check/ai.native.test.ts`: tatsächlicher Plan-Kopf bis Anwendung, Ziehen/Verzicht, nächste Pflichtziehung, Wiederholungen                                                                  |
| Native/nummerierte Angebote und öffentliche Ergebnisse                           | gemeinsame Aktionspräsentation und Chronik                                                                        | `apps/web/app/spot-check-presentation.test.tsx`: DE/EN/FR, beide Seiten, wirklicher Panelinhalt                                                                                                 |

Fokussierte Ausführung:
`pnpm exec vitest run tests/maintenance-window/spot-check/engine.test.ts tests/maintenance-window/spot-check/ai.native.test.ts --maxWorkers=1`
und
`pnpm --filter @netgrid/web exec vitest run app/spot-check-presentation.test.tsx`.
Die geänderten gemeinsamen Typoberflächen, Registergeneratoren und
Paketgrenzen werden zusätzlich mit den jeweiligen bestehenden Gates geprüft.

## Prüfplan: Passive positionsgebundene ICE-Unterstützung

Verträge: [generische Engine-Primitive](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig),
[Positionsmodifikatoren](../../docs/architecture/card-rules/maintenance-window-pilot-contract.md#weitere-mechanik--und-integrationsverträge)
und [öffentliche Engine-Präsentation](../../docs/architecture/localization/engine-presentation-boundaries.md).
Gegenlager bindet den gemeinsamen Modifikator mit `position: innermost`,
`sameServerAsSource: true`, `increase: 2` und gerezzter Root-Quelle.
Es entstehen weder ein neuer Trigger noch eine Karten-Choice.

| Pfad                                              | Gemeinsamer Owner                                                         | Nachweis                                                                                                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec, Register und Hintparameter              | Cards-Validator, Importindex- und Hintgenerator                           | Exakte freigegebene DE/EN-Texte, Definition/Printing/Studiohash; unabhängige Position, Fort, Subtyp und Vorzeichen                                                                                                                  |
| Sicht, Stärkequote, Angebot und Revalidierung     | `ice-strength-modifiers.ts`, bestehende Run- und Breakerowner             | `packages/engine/src/index-tests/mechanics/backstop.test.ts`: Stapelung, Abschaltung, verdeckte innere Installation, Herman-Neuordnung, wirkliche Brechschwelle, Verschleiß und Replay                                              |
| Bewegung und bezahlte Fortsetzung                 | reguläre Zonentransitionen, Forttausch und Upgrade-Austausch              | `backstop-movement.test.ts`: beide Forts und temporäre HQ-Begegnung; `backstop.test.ts`: bezahlter Upgrade-Austausch ohne automatischen Rez                                                                                         |
| Generische Parameterkombinationen                 | derselbe Stärkeowner                                                      | `packages/engine/src/ability-engine/ice-strength-position.test.ts`: synthetische Parameterbindung für Position × Fort × Subtyp × Begegnung × Vorzeichen sowie Eigenquellenbindung; keine Änderung regulärer Karten                  |
| Vorbereitung und aktuelle Reaktion                | native Installationsprojektion, `corp-rez-cost.ts`, `corp.defend_servers` | `packages/ai/src/corp/defense/backstop.native.test.ts`: nativer Plan-Kopf mit Zugrestsuche, Installation und anschließender Rez; Verzicht bei bezahlbarer Quelle, aber unfinanziertem innerem Empfänger vor Installation und im Run |
| Native/nummerierte Angebote und sichtbare Chronik | gemeinsame Aktionspräsentation, PublicEvents, `ChroniclePanel`            | `apps/web/app/backstop-presentation.test.tsx`: Installation, Rez und Entfernung durch Austausch, DE/EN/FR und beide Seiten; keine Offenlegung verdeckter Installation                                                               |

Cards-, Engine- und KI-Typprüfung sowie betroffene Register-, Hint-,
Struktur- und Paketgrenzengates sichern die gemeinsamen Anschlüsse.
Diese Szenarien sind keine gespielte Balancebewertung.

## Prüfplan: Forschungsbedingte ICE-Position bei Wertung

Vertrag: [ICE-Installationspositionen](../../docs/architecture/card-rules/printed-die-rewards-and-ice-placement.md).
Der vorhandene `score_install_hq_ice_on_distinct_forts`-Vertrag erhält eine
positive Kartenanzahl und den optionalen Parameter
`anyPositionIfPreviouslyScoredSubtype`. Menge und Subtypbedingung sind unabhängig.

| Pfad                                       | Gemeinsamer Owner                                                                                                     | Nachweis                                                                                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vorher-Bedingung und Wertung               | `scored-agenda-flow.ts` erfasst Subtypen vor Zonenbewegung und On-Score-Effekten                                      | eigene Forschung, frühere Kopie, fremde/entfernte/nicht passende Agenda, keine Selbstqualifikation                                                                             |
| Angebot, Kosten und Fortsetzung            | `distinct-fort-ice-install-sequence.ts`, normale Installationskosten und `finalizeCorpIceInstallAfterExternalPayment` | alle Lücken, unveränderte Kosten, null Credits am neuen Fort, Verzicht, fehlendes ICE, Revalidierung, serialisierte Fortsetzung, Replay                                        |
| Platzierung und vollständige Nachherfakten | `corp-ice-placement.ts`, `corp-ice-install-choice-quote.ts`, `visible-post-rez-run-quote.ts`                          | Position bis zur realen Einfügung; Boreas und Minotaur auf demselben neu abgeleiteten Brett                                                                                    |
| Native KI-Auswahl                          | `corp.score_agenda` wertet, `corp.defend_servers` bewertet die bestehenden Installationsrouten                        | `packages/ai/src/corp/defense/from-prototype-to-production.native.test.ts`: Kopf, bezahlte Choice, finanzierbarer Verzicht, DTO und Positionsdrift                             |
| Sicht und Chronik                          | öffentliche Ergebnisprojektion, gemeinsame Choice-/Chronikformatter                                                   | `apps/web/app/from-prototype-to-production-presentation.test.tsx`: Quelle, Fort, Position, Preis und Verzicht in DE/EN/FR, beide Seiten, native/nummerierte Angebote und Panel |

Die Engine-Regressionsdatei liegt unter
`packages/engine/src/index-tests/maintenance-window/from-prototype-to-production.test.ts`.
Bestehende Szenarien für An allen Fronten, Bauplan nach Maß und normale
Positionswahl bleiben Teil der fokussierten gemeinsamen Prüfung.
Die Zusammenführung mit Reservehalle Delta verwendet denselben nullbasierten
Einfügeindex in den Optionsmetadaten: innen `0`, außen die bisherige ICE-Anzahl.
`corpScoredIceInstall` bewahrt unabhängig davon den Vorher-Snapshot und den
Sequenzfortschritt; `CorpIceInstallChoiceQuote` bindet die gewählte Position
weiter an Quelle, Option und Version. Die vorhandenen
`scored-ice-reserve.test.ts`- und `scored-ice-reserve-boundaries.test.ts`-Fälle
prüfen den äußeren Reserveeinbau samt Rabatt, Zahlung und Fortsetzung.
Die native KI- und DE/EN/FR-Präsentationsprüfung umfasst beide Kartenpfade.
