# Wartungsfenster – mechanische Integrationstests

Diese Tests verwenden die reguläre CardSpec-Discovery, Capability-IDs,
Supportdaten und KI-Hints des aktiven Sets `maintenance-window`. Es gibt keine
Registry-Mocks, besonderen Startflags oder separaten Aufnahmeadapter.

Die fokussierten Fälle prüfen echte Engine-LegalActions und Zustandsänderungen,
Kosten, Choices, deutsche und englische Texte, Hidden-Information-Grenzen, Replay
sowie die jeweils belegten KI-Owner. Ein bestandener Fall ist keine gespielte
Partie und kein allgemeiner Balance- oder Optimalitätsnachweis.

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
