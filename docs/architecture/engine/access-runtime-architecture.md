# Access Runtime Architecture

Status: Current State seit E12 des Engine Architecture Refresh 2026-07-18

## Zweck

Die Access-Domäne trennt Breach-Navigation, Hidden-Info-Freigabe, die
eigentliche Steal-/Trash-/Install-Auflösung und kartenspezifische Access-Effekte.
Die Aufteilung ist verhaltensneutral und bewahrt die Rules Engine als einzige
Regelautorität.

## Module

| Modul                          | Verantwortung                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `breach-state.ts`              | Deterministischer Queue-Aufbau und Zugriffszählung für Central-, Remote- und Archives-Breaches |
| `access-flow.ts`               | Kleine öffentliche Fassade für Runtime und Tests                                               |
| `access-flow-context.ts`       | Typisierter Host, aktive Run-/Breach-Typen und sichtbarkeitskritische gemeinsame Hilfen        |
| `access-breach-lifecycle.ts`   | Aktuelle Karte wählen, Breach fortschreiben, Archives-Autozugriffe und Access abschließen      |
| `access-resolution-actions.ts` | LegalAction-Dispatch sowie Steal-, Trash-, Agenda-Install- und Decline-Auflösung               |
| `access-actions.ts`            | Erzeugung und Kostenberechnung legaler Access-Aktionen                                         |
| `access-effect-context.ts`     | Host- und Ergebnisverträge kartenspezifischer Access-Effekte                                   |
| `access-effect-execution.ts`   | Deklarative CardImplementation-Bedingungen, Schritte, Choices und Kosten                       |
| `access-effect-legacy.ts`      | Explizit begrenzte Fallbacks für noch nicht deklarativ migrierte Karten                        |
| `access-effect-handlers.ts`    | Öffentliche Effekt-Fassade und Resume-Choice-Orchestrierung                                    |

## Abhängigkeitsrichtung

```text
access-flow-context ---> access-breach-lifecycle ---> access-resolution-actions
          ^                       ^                           |
          |                       |                           v
      breach-state          access-actions               access-flow

access-effect-context ---> access-effect-execution ---> access-effect-legacy
          ^                         ^                         |
          |                         |                         v
          +-------------------------+------------- access-effect-handlers
```

Produktive Consumer importieren weiterhin die beiden Fassaden
`access-flow.ts` und `access-effect-handlers.ts`. Die Unterdomänen sind ein
azyklischer interner Implementierungsschnitt.

## Nicht offensichtliche Verträge

- Die Breach-Queue darf verdeckte Karten intern referenzieren, aber weder ihre
  Identität noch ihre Zone vorzeitig in öffentliche Payloads oder Views tragen.
- `revealAccessedCard` ist der einzige gemeinsame Übergang, der die konkret
  zugegriffene Karte aufdeckt. Queue-Aufbau und Navigation bleiben davor
  side-sicher.
- Die [verzögerte Agenda-Wertung](../../../packages/engine/src/game/access/access-resolution-actions.ts)
  gilt für eine durchgehende Installation im selben Fort. Mehrere Zugriffe
  lassen den ersten Anspruch bestehen. Der [Zonenwechsel der Agenda](../../../packages/engine/src/game/state/zone-mutation.ts)
  löscht den Anspruch sofort, auch wenn dieselbe Instanz später zurückkehrt.
  Das Quell-Upgrade darf das Fort verlassen. Der [Zugbeginn](../../../packages/engine/src/game/turn/delayed-agenda-access.ts)
  bietet nur noch fällige Agenden an und bezeichnet sie über ihren verdeckten Platz.
- Freiwillige Fähigkeiten aus dem erfolgreichen Run-Fenster stehen vor dem
  ersten Zugriff neben der regulären Zugriffsaktion. Bei leerer Breach-Queue
  bleibt der reguläre Abschluss möglich. Nach Beginn des Zugriffs schließen
  sich diese Vorzugriffsoptionen für den laufenden Breach.
- HQ-Auswahl bleibt Seed-/RandomCounter-gesteuert; die Modultrennung erzeugt
  keinen zusätzlichen Zufallszug und verändert keine Zieh-Reihenfolge.
- Steal-, Trash- und Install-Aktionen revalidieren Zustand, Kosten und Choices
  bei der Ausführung. LegalActions sind keine Autorisierung durch Vertrauen in
  den Client.
- Installations-MU-Prüfungen verwenden für bereits installierte Programme die
  effektive Instanzform `installedAsRunnerProgram.memoryCost` vor gedruckten
  MU. Zulassung und spätere Trash-Auswahl teilen diese Fakten auch bei Access-,
  Such- und sonstigen Installationsfortsetzungen. Fehlende Kartenbindungen und
  ungültige MU scheitern sichtbar statt stillschweigend ersetzt zu werden.
- Beim Stehlen werden installierte Counter zuerst durch den kanonischen
  Zonenwechsel entfernt. Erst danach werden neue Agenda-Punktboni auf der
  gestohlenen Karte angelegt und für Punkteschulden ausgewertet. Ein
  Remote-Steal darf diese neu entstandenen Boni nicht wieder löschen;
  Advancement-Historie wird vor dem Zonenwechsel erfasst.
- CardImplementation-Effekte und Legacy-Fallbacks sind gegenseitig exklusiv.
  Dadurch wird derselbe Karteneffekt nicht doppelt ausgeführt.
- Die installierte Quelle eines verzögerten Agenda-Access-Ersatzes muss beim
  Auslösen gerezzt sein. Erst dann entsteht der Run-Effekt. Dieser bleibt nach
  dem Trashing der Quelle für denselben Run bestehen; ein neuer Run übernimmt
  ihn nicht. Die verzögerte Wertung am nächsten Runner-Zugbeginn bleibt an die
  im selben Remote verbliebene Agenda gebunden.
- [Zugriffsschaden](execution-stack.md#welche-arbeit-auf-dem-stapel-wartet)
  unterbricht ausschließlich die Folge der aktuellen Karte. Der Eintrag
  `access_damage` bindet Run, Zone, Karte, Definition, Aktivierung, Preis und
  nächsten Schritt. Die Warteschlange des Zugriffs bleibt unverändert. Bei
  gestaffelten Preisen bleibt die ursprünglich gekaufte Schadensmenge am
  Ereignis erhalten. Teilprävention senkt den Schaden. Der Preis bleibt gleich.
  Die [Prüfung der Bindung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
  verwirft bei der Antwort einen unpassenden Beleg, bevor das Fenster
  verschwindet. Das gilt auch beim Einlesen gespeicherter Partien.
- Ein Zahlungsvorschlag für die Korp kann am Schadenspaket enden. Diese
  [Vorschau](../../../packages/engine/src/game/view/visible-corp-access-damage-payment-quote.ts)
  hinterlässt keinen fortsetzbaren Auftrag. Im Spiel liefert `finish_damage`
  den Beleg für den tatsächlichen Schaden oder den Ersatz. Bei einer Flatline
  hat die Schadensauflösung den Run bereits beendet. Danach bleibt nur der
  Beleg. Wartet die Nachtapotheke, führt `continue_effects` erst nach der
  letzten Reaktion den Folgeeffekt aus. Dieser erhält wieder den öffentlichen
  Zugriffskontext der Quelle. Bei TRAP kann anschließend ein eigenes
  Tagfenster öffnen. Maßgeblich für den Beleg ist die Zahl erhaltener Tags
  vor einem möglichen Entfernen.
- Die [TRAP-Fälle](../../../packages/engine/src/index-tests/mechanics/trap-damage-return.test.ts)
  sichern auch die nächste R&D-Karte, den Verzicht auf Zahlung, die Zuordnung
  der Quelle und den Abbruch ohne weitere Folge. Die
  [gestaffelte Zahlung](../../../packages/engine/src/mechanics/rip-lingering-brain-death.native.test.ts)
  und die [feste Zahlung](../../../packages/engine/src/index-tests/mechanics/sealed-shipment.test.ts)
  durchlaufen dieselbe Schadensauflösung.
- Archives-Autozugriffe verwenden dieselbe Queue und denselben Abschluss wie
  interaktive Zugriffe; nur Karten ohne Entscheidung oder Effekt werden
  automatisch übersprungen.

## Installierte Ziele, freiwillige Zahlung und wählende Seite

Der gemeinsame CardSpec-Vertrag ergänzt `on_access.condition` um
`runner_has_installed_cards.target` (Hardware, Programm oder Daemon).
Die Bedingung ist unabhängig vom Zieltyp des späteren Effekts. Sie liest
denselben installierten Kandidatenbestand wie der Trash-Effekt; Wartung
macht eine weiterhin installierte Zielkarte nicht unzulässig.

`trash_installed_runner_cards.chooser` legt die wählende Seite fest; ohne
Angabe wählt wie bisher die Korp. Die Runnerwahl bleibt auch bei nur einer
zulässigen Karte eine native Pflichtwahl. Feste Mengen und Mengen aus
Entwicklungsmarkern bleiben getrennt: Fester Trash erfindet keine
Entwicklungsmarker in Ergebnis oder Chronik.

Owner und Aufrufpfade des Umsetzungs- und Prüfplans:

- `access-effect-execution.ts` prüft Quellenzone, Aktivierungszustand und
  Bedingung vor dem Angebot. `access-effect-handlers.ts` revalidiert dieselben
  Fakten vor einer bezahlten Fortsetzung. Preis, Zieltyp, Menge und Chooser
  bleiben unabhängig; eine neue Bedingung ist keine bloße Quellenbindung.
- `corp-runtime-resolvers.ts` bindet Quelle, berechtigte Ziele, wählende Seite,
  Anzahl und Reihenfolge im bestehenden Multi-Trash-Vertrag. Der gemeinsame
  Batch-/Präventionsowner führt den Verlust durch; der normale Checkpoint
  verarbeitet anschließend verlorene passive Speicherkapazität.
  Die Zugriffskarte bleibt bis zum regulären Trash-/Steal-Abschluss gebunden.
- Die KI bewertet freiwillige Zahlungen im vorhandenen Ambush-Owner und
  Runneropfer im gebundenen Runwindow-Owner. Für die Runnerwahl vergleicht sie
  bekannte Installationsinvestition und gespeicherte Marker; das ist eine
  Materialheuristik, keine Aussage über einen unveränderten späteren ICE-Pfad.
  Der gewählte Zahlungspreis wird in `boundCurrentStepProjection` gebunden;
  die Folge endet an einer Engine-Fortsetzungsgrenze.
- Installation als Falle und aktuelle Reaktion behalten getrennte Horizonte.
  Eine gewöhnliche feste Selbsttrash-Auszahlung wird vom Economy-Owner
  erkannt; der vorbereitende Rez behauptet noch keinen aktuellen Creditgewinn.
  Die tatsächliche Auszahlung verwendet ein neues natives Angebot.
  Ein bereits gebundener Economy-Kopf darf keine widersprüchliche terminale
  Punish-Klassifikation erhalten.
- Öffentliche Ereignisse benennen Zahlung, tatsächlichen Chooser, Quelle und
  getrashte Ziele. Gemeinsame Aktions- und Choice-Präsentation verarbeitet
  Beträge und Mengen in DE/EN/FR sowie in nummerierten Angeboten; neue Karten
  benötigen keine eigenen UI-Labels.

Die Parameterregression in `access-effect-handlers.test.ts` kreuzt Zieltyp,
Chooser, feste/markerabhängige Menge und direkte/kostenlose/bezahlte
Fortsetzung einschließlich unabhängiger negativer Zielbedingung.
`index-tests/mechanics/recall-container.test.ts` prüft native Wirkung,
Zonen-/Rezgrenzen, ungültige Choices, Wiederholung, Speicherbereinigung,
Selbsttrashkosten, Credit-Fortsetzung und Replay.
`runtime/recall-container.native.test.ts` prüft echte KI-Zahlung und
begründeten Verzicht, Runnerwahl, Installation, Rez und Auszahlung.
`recall-container-presentation.test.tsx` prüft native/nummerierte Angebote
einschließlich der Selbsttrashkosten und die tatsächlich gerenderte Chronik
aus beiden Spielersichten. Die Parameterfälle in
`card-capability-action-translations.test.ts` erhalten den gemeinsamen
Formatter für gewöhnlichen Creditgewinn und Selbsttrash-Auszahlung getrennt;
beide verwenden den tatsächlichen Betrag, einschließlich null, und die
passende Singular-/Pluralform. Die gemeinsame Fähigkeitsprüfung liest
strukturierte Zieh-/Abwurffolgen, Messwerte und gewählte Creditmengen aus
den Engine-Payloads statt zusätzliche statische Kartenlabels zu verlangen.
Die nativen Präsentationsregressionen für Handabwurf, Korp-Handabwurf,
Messvorbereitung, Belegschaftskasse und Reservehandel sichern die
angrenzenden Aufrufpfade in DE/EN/FR.
`localizedCardCapabilityActionLabel` entfernt im Kartenkontext Namenspräfixe
nur an den Ausgaben, deren Erzeuger einen Quellennamen voranstellt.
Allgemeine Wirkungslabels tragen keinen solchen Namen; Kostenpräfixe wie
„Diese Karte trashen:“ bleiben daher auch im Kontextmenü erhalten.

## Privater Blick statt sämtlicher Zugriffe

`private_look.insteadOfAccess` verwendet das bestehende `access_start`-Fenster
vor Archives-Aufdeckung und Breach-Aufbau. Die Engine bietet Aktivierung oder
reguläre Fortsetzung auch bei leeren Zonen an. Eine Aktivierung schließt das
Fenster für alle Quellen, bindet den aktuellen privaten HQ-/R&D-Schnappschuss
und beendet nach dessen Bestätigung den erfolgreichen Run ohne Zugriff.
Leere Blickzonen beenden ihn unmittelbar. Root- und zusätzliche Zugriffe
entfallen ebenso; Erfolgsreaktionen bleiben erhalten. Ein bereits angewandter
vollständiger Zugriffsersatz öffnet dieses Fenster nicht erneut.

Die Bedingung `current_run_server.serverBasis: "successful_run"` bindet das
erfolgreiche Fort einschließlich `successfulRunServerOverride`; ohne diese
Angabe prüft die bestehende Bedingung weiter das Zugriffsziel. Damit wird ein
als HQ-Erfolg geltender Archives-Run nicht als Archives-Erfolg behandelt.

Nur der Runner sieht die unveränderlichen Kartenoptionen. Öffentlich werden
Quelle, Fort, Blickzone, Anzahl sowie Angebot, Verzicht und Abschluss
projiziert. Das Bestätigen ist keine Kartenwahl und erzeugt keinen Zugriff.
Die Kartenregression unter
`tests/maintenance-window/the-walls-have-ears/` prüft Wirkung, Grenzen,
native KI-Auflösung und Replay; die Chronikregression prüft DE/EN/FR aus
beiden Spielersichten.

## Zugriffsschutz im Datenfort

`one_per_fort` beschränkt die Installation derselben Definition je Fort,
auch ungerezzt. `install/corp-root-placement.ts` prüft Angebot und Platzierung.
Es gelten die gewöhnlichen Fortziele für Upgrades (HQ, F&E und Nebenforts).

`successfulRunFollowups.corp_stored_access_limit` bindet eine aktive, gerezzte
Quelle mit `target: "fort_contents"`, positiver Obergrenze und
`upgradeAccess: "source_only"`. Nach Erfolgsreaktionen und Boni hält
`run/corp-stored-access-limit.ts` die Wirkung vor dem Aufbau der Zugriffe
am Run fest. Das Erfolgsfort muss das Zugriffsfort sein. Vollständiger
Zugriffsersatz führt zu keinem Zugriff. Es gibt keine Wahl oder Selbstkosten.

- `access/breach-state.ts` lässt von den installierten Upgrades nur die Quelle
  zu. Sie zählt separat. In Nebenforts bleiben bis zur Obergrenze Agenden
  und Datenknoten in der bestehenden Zugriffsreihenfolge erreichbar.
- `access/stored-access-limit.ts` begrenzt gespeicherte Karten nach den Boni
  und vor der HQ-Zufallsauswahl. Ein aus HQ oder F&E aufgedecktes Upgrade
  zählt als gespeicherte Karte. Der Kartentyp steuert diese Auswahl nie.
- Andere installierte Upgrades bleiben aktiv. Sicherheitszone erhöht den
  Trashpreis der Quelle. Simon Francisco löst ohne eigenen Zugriff nicht aus.
  Trashen der Quelle öffnet im laufenden Run keine weiteren Zugriffe.
- `events/public-run-context.ts` veröffentlicht die gerezzte Quelle, das Fort
  und die Grenze. Verdeckte Empfänger und die private Vorbereitungsquote
  bleiben außerhalb der öffentlichen Chronik.

Die Regel- und Replayfälle stehen in
`tests/maintenance-window/one-at-a-time/engine.test.ts`, der native
Verteidigungsplan in `packages/ai/src/runtime/one-at-a-time.native.test.ts`
und die Chronik für beide Seiten in `apps/web/app/one-at-a-time-chronicle.test.ts`.

## Öffentlicher Zugriffsfortschritt

`access-progress.ts` projiziert die tatsächliche Breach-Queue in den gemeinsamen
`AccessProgress`-Vertrag. `serverCardsAccessed` / `serverCardsTotal` zählen die
Karten aus HQ, R&D, Archives oder einem Remote. `installedUpgradesAccessed` /
`installedUpgradesTotal` zählen separat die installierten Central-Root-Karten.
`currentAccessGroup` benennt den aktuellen Bereich, `serverCardOrigin` dessen
Serverkartenquelle. Die Positionen schließen die aktuell zugegriffene Karte ein;
die nächste noch ausstehende Karte wird in der Spieleransicht nicht vorab mitgezählt.
Die bestehenden Gesamt- und Bonuszahlen behalten ihre bisherige Bedeutung.
`accessIndex` bindet Zugriff und Abschluss an denselben Platz der
ursprünglichen Queue. Verlässt eine ausstehende Rootkarte das Fort,
bleibt dieser Platz erhalten. Die Chronik und das Zugriffsfenster nutzen
für Position und Ende die Summen der beiden öffentlichen Bereiche.
Nach zwei solchen Entfernungen kann der vierte Zugriff den Index 5 haben.

Access-Ereignisse und ihre Steal-/Trash-/Decline-Abschlüsse veröffentlichen
diese primitiven Anzeigefakten; `PlayerView.run.breach.accessProgress` liefert
dieselbe Projektion für den aktuellen Zustand und Wiederverbindungen. Eine
leere Queue erhält keinen Fortschritt. Ungültige Indizes oder zonenfremde
Einträge scheitern mit einer konkreten `access_progress_*`-Diagnose.

Die Gruppierung liest ausschließlich Server und Queue-Zone, keine verdeckten
Kartentypen. Ein Upgrade aus R&D zählt als R&D-Karte. Remote-Inhalte bleiben
gemeinsam „installierte Karten“; eine Vorabaufteilung in Knoten, Agenden und
Upgrades würde verdeckte Typen verraten. Weder Kartenidentitäten noch
Queue-Einträge werden mit den Fortschrittsdaten veröffentlicht.

Das Zugriffsfenster zeigt für jeden nichtleeren Bereich einen eigenen Zähler.
Der aktuelle Bereich trägt eine Hervorhebung und `aria-current`; erledigte
andere Bereiche tragen ein Häkchen. Der aktuelle Kartenzähler ist nach Herkunft
beschriftet. DE/EN/FR verwenden dieselben strukturierten Daten. Unvollständige
oder inkonsistente Fortschrittsdaten werden nicht durch einen geschätzten
Gesamtzähler ersetzt.

## Aktivierungszustand von Zugriffseffekten

Installierte Nodes (Corp-Assets) und Upgrades benötigen für ihre
Zugriffseffekte grundsätzlich einen gerezzten Zustand. Ausnahmen benötigen
ausdrücklichen Kartentext oder eine führende Einzelregel. `Virus Test Site`
verursacht installiert und ungerezzed genau einen Net Damage, unabhängig
von Advancement-Countern. Zugriffe aus HQ, R&D und Archives werden getrennt
vom Aktivierungszustand installierter Karten behandelt. Führende Regelquelle
ist `docs/source/Netrunner Errata 1.70.md`; CardSpec und die Node-Access-
Regressionen sichern die Ausführung ab.

## Zugriffsbedingte Runsperre bis Zugende

Der deklarative Schritt `prohibit_accessed_fort_runs_until_turn_end` bindet
das tatsächlich zugegriffene `breach.serverId`, die Quelleninstanz und
-definition, den Zugriffseffektindex sowie den aktuellen `turnSerial`.
Der gemeinsame Access-Executor erzeugt ihn erst nach dem tatsächlichen
Zugriff. Zugriffszonen und `installedSourceActivation` bleiben unabhängige
Parameter des vorhandenen `on_access`-Vertrags; bloßes Expose löst nichts aus.

Der Mutationsowner `run/server-run-start-restrictions.ts` hält die aufgelöste
Wirkung unabhängig vom späteren Ort oder Aktivierungszustand der Quelle.
`evaluateRunStartEligibility` und `assertRunStartEligible` verwenden dieselbe
Sperre für Standardaktionen, Run-Ereignisse und aktivierte Runfähigkeiten,
einschließlich bezahlter Fortsetzungen. Der laufende Run und weitere Zugriffe
seiner Queue bleiben erhalten. Beide Zugstartowner entfernen die Wirkung beim
Zugwechsel; der Zonenowner entfernt Bindungen an endgültig verschwundene
Remotes, damit eine später wiederverwendete Fort-ID die Sperre nicht erbt.

`prohibit_server_run` veröffentlicht erst nach dem Zugriff Quelle, Fort und
Dauer mit einer nativen Effekt-ID. Fortstatus und Chronik zeigen dieselben
Fakten. Eine verdeckte HQ-/R&D-Instanzkennung wird dabei weder im Status noch
im aufgelösten Effekt veröffentlicht. Die intern gebundene Definition darf
als bereits zugegriffener Kartenname sichtbar bleiben.

Der Umsetzungs- und Prüfpfad führt vom CardSpec über den Access-Executor zum
gemeinsamen Runstartowner, zur Zustandsvalidierung und Spielerprojektion sowie
zu Aktionspräsentation und Chronik. Die Szenarien unter
`tests/chrysalid-matrix/remote-retinal-scan/` prüfen zentrale Inhalte,
installierte Quellen in beiden Rez-Zuständen, Quellentrash, Mehrfachzugriff,
umgeleitete Zugriffe, Fort-ID-Wiederverwendung, normale und kartengestützte
Runstarts, veraltete Aktionen, Ablauf,
Hidden Info und Replay/StateHash. Normale Upgrades bleiben gemäß gemeinsamem
Installationsvertrag auf HQ, R&D und Remotes beschränkt; Archives wird als
Zugriffszone geprüft. Die Webregression
`apps/web/app/remote-retinal-scan-chronicle.test.tsx` rendert Chronik und
Fortstatus in DE/EN/FR aus beiden Sichten. Der vorhandene Ambush-Owner führt
Vorbereitung und Rez-Abwägung; dessen nativer Plan- und Ausführungsnachweis
liegt in derselben Szenariogruppe.

## Fortgebundene Trashpreise: Vertrag und Prüfschnitt

Der gemeinsame Modifier `trash_cost` trennt drei unabhängige Parameter:
`targetScope` (Standard `installed`, zusätzlich `stored_and_installed`),
`includeSource` und `persistsUntilRunEndIfSourceTrashed` (beide standardmäßig
false). Die gespeicherte Karte gehört zum Fort ihrer tatsächlichen HQ-/R&D-/
Archives-Zone, nicht automatisch zum angegriffenen Fort. Kartentyp und lokale
Quellenbindung gelten auch nach dem Trash. Mehrere aktive Quellen addieren sich.
Agenden und ICE werden durch diesen Node-/Upgrade-Vertrag nicht erfasst.

| Vertrag / Owner                                    | Betroffene Aufrufpfade und Nachweis                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ability-engine/trash-cost-modifiers.ts`           | Derselbe Preis für installierte und zentrale Access-Angebote, Zahlungsrevalidierung und bedingte Vorbereitung. Kostenlose Trashwirkungen bleiben kostenlos.                                                                                                                                                                                  |
| `lifecycle-runtime.ts` → `trash-cost-lifecycle.ts` | Vor dem gemeinsamen installierten Corp-Trash aktive Beiträge mit Originalfort und Run-ID festhalten; kein Snapshot bei Derez, Uninstall, inaktiver Quelle oder außerhalb eines Runs.                                                                                                                                                         |
| `run-end-cleanup.ts`                               | Beiträge beim Ende genau dieses Runs löschen; nachfolgende Runs übernehmen nichts. Öffentliche Lifecycle-Ergebnisse nennen nur die bereits öffentliche Quelle, Fort und Betrag.                                                                                                                                                              |
| `view/visible-trash-protection-quote.ts`           | Privater Klon führt normale Installation und Rez einschließlich Kosten aus. Der gemeinsame Preisowner berechnet danach bekannte HQ-/Root-Empfänger neu; Quelle, Action, StateVersion, Fort, Run und aktuelle Kartenlisten bleiben gebunden. R&D-Inhalte bleiben ausdrücklich unbekannt. Unvollständige Vorbereitung trägt keine Zahlenwerte. |
| `corp/defense/fort-trash-protection.ts`            | Vorhandener Defense-Owner bewertet diese Fakten und Reserven. Vorbereitung und aktuelle Rezreaktion bleiben getrennt; die Quote behauptet weder Runstopp noch einen unveränderten ICE-/Breaker-Pfad.                                                                                                                                         |
| `chronicle-trash-protection.ts`                    | DE/EN/FR zeigen tatsächliche Access-Preise und Fortbestand/Ende aus öffentlichen Engine-Ergebnissen.                                                                                                                                                                                                                                         |

Fokussierte Regressionen: `central-trash-tax.test.ts` und
`central-trash-tax-parameters.test.ts` prüfen HQ/R&D, mehrere Quellen, alle
acht Parameterkombinationen mit abweichendem Betrag, kostenlose Wirkungen,
Zahlungsgrenzen, Hidden Info und Replay/StateHash.
`visible-trash-protection-quote.test.ts` prüft bezahlte Vorher-/Nachherpreise,
Unverändertheit des Ausgangszustands und unbekannte R&D-Inhalte.
`fort-trash-protection.native.test.ts` führt Installation, Rez und begründeten
Verzicht sowie Runner-Zugriffsentscheidungen nativ aus.
`fort-trash-protection-chronicle.test.tsx` rendert die echte Chronik für beide
Seiten. Die bestehenden Security-Zone-/New-Galveston-Szenarien behalten die
Standardparameter und bleiben gemeinsame Regression.

## Ausführbare Strukturgrenzen

`scripts/check-engine-source-structure.mjs` verlangt die acht neu geschnittenen
Access-Module und setzt pro Verantwortung ein Zeilenlimit. Die vorhandenen
Access-, Breach-, Archives-, Hidden-Info-, Replay- und vollständigen
Engine-Tests schützen die Verhaltensparität.

## HQ-Umschichtung und Archivreaktion

`game/hidden-zone/corp-hand-archive.ts` besitzt die private Auswahl für
`corp_draw_then_discard`, `corp_faceup_archives_card_to_rd_bottom`,
`corp_hq_bottom_then_draw` und die Wiederaufnahme einer während des Zugriffs
vom Runner getrashten anderen installierten Node-/Upgrade-Karte.

Die HQ-Reaktion liegt nach dem erfolgreichen Run und vor dem ersten Zugriff,
auch vor Root-Zugriffen. Passen bezahlt nichts. Eine Auswahl bezahlt
Quellwartung vor dem geordneten Verschieben und verwendet danach den normalen
Corp-Ziehowner einschließlich Strategic Planning Group. Erst dessen Abschluss
setzt den Zugriff fort. Vollständige Zugriffsersatzentscheidungen liegen vor
diesem Fenster: Auszahlung beendet den Run bei Creditwahl ohne HQ-Reaktion;
die Zugriffswahl setzt den normalen Pfad fort. Die bereits entschiedenen
Quellen sind am Run gebunden, sodass auch Passen kein zweites Angebot erzeugt.
Die Archivreaktion bindet das tatsächlich getrashte
installierte Ziel, seine aktuelle Archivlage und die weiterhin aktive Quelle;
Credit und Quellwartung werden vor der Rücknahme bezahlt. Weitere Quellen
prüfen dasselbe Ziel erneut. Eigener Trash und uninstallierte HQ-Karten lösen
diese Reaktion nicht aus. Ziele und Reihenfolge bleiben private Choice-Daten;
öffentliche Ergebnisse tragen nur zulässige Quellen- und Mengenangaben.
