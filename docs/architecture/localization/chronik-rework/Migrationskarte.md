# Spielchronik · Migrationskarte

**CHR-01a · Inventar** für `9414023c88` ab lokalem main, 165 Commits nach dem nächstgelegenen lokalen Tag `v1.0.12913`. Pilot D ist ein eigener Vergleichsstand. Die Proben unten sind Abnahmeziele. Eine Zuordnung bedeutet noch keine erfolgreiche Umstellung.

Aktuellen Gesamtstand, Reihenfolge und Abnahme führt das
[Chronik-Rework](Projektblatt.md). Diese Karte bleibt die technische
Referenz für Erzeuger, Verbraucher, Gegenproben und einzelne Teilabnahmen.

[Projektseite](Projektblatt.md) · [Präsentation](../engine-presentation-boundaries.md) · [Ereignisse](../../engine/public-event-payload-architecture.md) · [Sichtschutz](../../engine/hidden-information-architecture.md) · [Bedienung](../../ui/ui-structure-guide.md)

## Weg eines Ereignisses

Pfade relativ zu `packages/engine/src/game`, `packages/shared/src`, `apps/server/src` und `apps/web/features`. Im Web liegen die Formatierer unter `chronicle/model`. Die folgenden Stationen gelten für alle Fachtabellen. **Öffentlich** bedeutet an der jeweiligen Station nach Sichtfilter für Korp, Runner und Beobachter. Private Ergebnisse kommen nur in der berechtigten Sicht vor. Jede Probe umfasst die bis dahin zulässigen Angaben im Live-Fenster und im Replay, für beide Spielseiten in DE/EN/FR. Menütexte und die Beschriftung der Gruppe dürfen keine Fakten erzeugen.

| Station und Erzeuger | Eingabe, Empfänger und bestehende Ausgabe | Ziel und Gegenprobe |
|---|---|---|
| Engine `apply-action.ts`, `events/build-event.ts` | `buildEventWithHost` bündelt aufgelöste Aktion, `../public-context.ts` mit geordneten Projektionen, Kosten, Aktionsverbrauch, `resolvedEffects` und erlaubte Kartenbindungen aus `public-card-bindings.ts`. Shared `events.ts` trennt Journal und öffentliches Ereignis. | [03b.1–4](Ablaufvertrag.md) und 03c · Gleichzeitiger Abschluss und Neubeginn, zwei Wirkungen derselben Quelle. Endhash nur intern gegen Replay vergleichen. |
| Engine `view/public-event-view.ts` | `toPublicEventForSide` kann eigene Bindungen und private Angaben ergänzen. `redactPublicEventForSide` entfernt beim verdeckten F&E-Zugriff Name und Definition für Korp. | 03c · Zwillinge mit anderer verdeckter Karte, auch Kartenlinks und Effektkennungen vergleichen. |
| Server `event-projection.ts`, `public-event-history.ts` | `projectEngineEventToServerRecord` versieht den öffentlichen Teil mit der damaligen Revision. Der Hash bleibt am internen Datensatz. Verlauf vor/nach der Aktion und Zugkontext im Server. | 02a, 03a · Grenze bei späterem Abwurf, gleicher Index nach Undo mit gültigem alten Anfang. |
| `multiplayer-payload.ts`, `chronicle-turn-context.ts` | `buildSidePayload` holt die Brettsicht ohne Ereignisse. `visibleEventTail` projiziert die letzten 80 Serverereignisse je Seite, ergänzt gespeicherten Kontext oder berechnet ab Präfix. Dieser Weg ergänzt nicht automatisch die privaten Felder aus `toPublicEventForSide`. | 02a, 03c · Vollstand und erneuter Beitritt ab erstem Aubrey-Run mit und ohne gespeicherten Kontext. Private Auswahl getrennt im erlaubten PlayerView prüfen. |
| `http-server.ts` → Shared `match-chronicle.ts` → `match-session/match-transport-connection.ts` | Socketcursor, `buildMatchChronicleDelta` und `applyMatchChronicleDelta` binden Match, Seite, Versionen, Vorereignis mit Revision und Anzahl. `state_update_delta` nutzt latestState. Bei Opt-in prüft der Server zudem `buildMatchViewDeltaV1` in Shared `match-view-delta.ts` und sendet die kleinere Variante. `state_update_view_delta_v1` nutzt wireState und denselben Chronikabgleich. Bei fehlendem Anschluss fordert der Client den Vollstand an. | 03a/c · Beide Varianten, 80→80, falscher Anker, Wiedereinstieg und Undo über isolierte Verbindung. Nur den angenommenen Verlauf projizieren. |
| `spectator-view.ts`, `multiplayer.ts` → `spectate/SpectatorMatch.tsx`, `SpectatorTable.tsx` | `spectatorEvent` wendet beide Redaktionen an, entfernt KI-Metadaten und behält öffentliche Effekte. `spectatorViewAfter` liefert Nachlauf oder sichtbaren Stand. `useSpectatorMatch.ts` hängt in `nextSpectatorState` nur bei onlyNewEvents an, begrenzt auf 80 und verwirft bei Unterbrechung die Sicht. Betrachter observer. | 03c · Wechsel des Cursors bei Undo, privater Effekt zwischen zwei öffentlichen, keine neue Nummerierung. |
| `multiplayer.ts`, `event-projection.ts` → `app/replays/page.tsx`, `replay/ReplayBoard.tsx` | `projectReplayEventsForPerspective` filtert nach Seite, lokale Analyse ist gesondert. `replayChronicleEvent` entfernt KI-Debug. `replay-player-model.ts` begrenzt mit `publicEventsThroughReplayFrame` auf die aktuelle StateVersion. Das Board reicht publicEvents auch als Zugkontext durch. | 02a/b, 03c · Gleicher Verlauf bis Replayposition, gleiche Gruppen und Ergebnisse wie live. Keine spätere Kenntnis vorziehen. |
| `app/page.tsx` → `match-rail/MatchPanels.tsx` → `ChroniclePanel.tsx` | Nach Katalogbereitschaft zwei Eingaben für Anzeige und Zugkontext. `forced-rez-presentation.ts` verdichtet beide, `ai-pump-presentation.ts` die Anzeige. | 03a.1, 12.2 · [Lieferungen](../engine-presentation-boundaries.md#lieferungen-der-spielchronik) vor beiden Schritten abgleichen. Der Konfliktvergleich aus D liegt jetzt vor der ersten Zusammenfassung und gilt auch außerhalb der Pilotfamilien. Karte 298 mit doppeltem Start bzw. Ziel, zwei echte Pumpaktionen mit Nebenwirkung. |
| `projection.ts`, `chronicle-choice-progress.ts` | `chronicleEventProjectionPlan` verlagert Aktionsmarken, überschreibt und unterdrückt Fortschritt. Zugbeginnreihenfolge, Wartung, Zugriff, Installation/MU, Programmtausch, Stack-Rest, Wertung, Root-Rückgabe, Begegnung, Rez, Subroutinenmodus, ICE-Verstärkung, Versetzen, Tausch und Aufdecken am Runstart. Weitere Sonderwege für Ziehen mit Installation und Einzelenthüllung; HQ-Preis in 05b.1 an den gemeinsamen Belegweg gebunden. | 03b, 05b/c, 06b, 07b, 12.7 · Unterbrechung und Lücke je Verbindung, eigenständige Folge am ersetzten Schritt erhalten. |
| `chronicleAccessOutcomePlan`, `shouldSuppressChronicleEventItem` | Zugriff geht ggf. in Trash oder Übernahme auf. Offene, verdeckte, abgelehnte und bereits gemeldete Ergebnisse werden unterschiedlich behandelt. Das Panel verwendet das bereits ermittelte Wahlergebnis. Aufrufe ohne aufbereitetes Ergebnis siehe 12.9c.5b. | 02b, 12.3, 12.7 · Wahl ohne Ergebnis gegen offene Wahl und Verzicht mit eigener Mutation abgrenzen. |
| `chronicleContextByEventId`, `action-use.ts`, `grouping.ts`, `chronicle-grouping.ts` | Zugnummer, Zugseite, handelnde Seite, Klicks, Kartenwissen und Run-Fort. Panel bestimmt Run-Zugehörigkeit, Ende und Klappschlüssel teilweise aus Text und Katalog. | 02a/b, 12.1 · Credit, HQ, Abbruch, Credit. Zwei Archiv-Runs, Umleitung, Sprachwechsel und nachgeladene Karten. Auch `orderChronicleEntriesForDisplay` für Virusbereinigung und ausgesetzte Aktionen sowie `locations.ts` für Fort und Bereich prüfen. `chronicle-public-location.ts` übersetzt das angezeigte Fort. Ältesten Eintrag im React-Schlüssel und Fort-Symbol erhalten. **02b** · `chronicle-navigation.test.tsx` prüft die [strukturierten Gruppen](../../ui/ui-structure-guide.md) und den Filter für konkrete und leere Entscheidungen. Die frühere Titelsuche, `chronicleDeduplicatedGroupLabel` und `chroniclePaymentSupportFollowingRunGroupLabel` sind entfallen. |
| `chronicle.ts`, `event.ts`, `localized-event.ts` | Mit Übersetzer Basistitel, `event-detail.ts` mit Fakten aus `event-detail-context.ts`, `detail-payload.ts` und `payload.ts`, Teilangaben laut `detail-types.ts`, erstem Treffer und geordneten Ergänzungen, Titelersatz, `event-supplements.ts`, weitere Nachträge und `chronicle-narration.ts`. Quelle, Ziel und fremder Akteur bleiben unterscheidbar. | 05a · Hauptmeldung ersetzen, weitere Belege vorher und nachher einmal erhalten. `chronicle-detail-composition.test.ts` und `chronicle-merged-outcomes.test.tsx`. |
| `effects.ts`, `effect-outcomes.ts`, `card-summary.ts`, `resolved-choices.ts` | Sicht, bereits gemeldete Choices, Quellenzusammenfassung, Zahlungsunterstützung, Zugende und zusätzliche Einträge. `localized-effect.ts`, `effect-detail.ts`, `effect-details.ts` liefern Text. | 03b, 05a · Original-effectId am Ursprung, nicht Position nach Filter. Zwei echte gleiche Effekte und mehrere Belege einer Folge. |
| `event-facts.ts`, `actions.ts`, `effect.ts` | Ohne Übersetzer eigener deutscher Pfad mit action-abilities, action-access, action-cards, action-economy, action-encounter, action-run, action-turn, choice-*, `access.ts`, `installation.ts`, `purge.ts`, `counters.ts`, `wording.ts`. Er wird auch außerhalb des Panels ausgewertet. | 02b, 12.9 · Gleiche Fakten ohne Textsteuerung, Beschreibungen und Kategorien vor Ablösung mit der lokalisierten Ausgabe vergleichen. |
| `actions/useActionCueEvents.ts`, `app/action-cues.ts`, `OpponentCueTitle.tsx`, `TurnActionBadge.tsx` | Eigene Auswahl und Verdichtung, Aktionsverbrauch, direkter Ereignisaufruf und lokalisierte sowie deutsche Effekte. Hinweise behalten Akteurspräfix. 03a.2 verwendet für Hinweis, Schadensbestätigung und Aktionsgeräusch den angenommenen Verlauf. Vorgemerkte Zugriffe in `useAccessEvents` und ihre Schadensbestätigungen sind an dieselbe Identität gebunden. In 12.3 die Zugriffsergebnisse prüfen und in 12.9 die bisher numerische Auswahl von `useActionCardPreview` nach Rücknahme prüfen. | 03a.2, 12.9 · Gleiche letzte Nummer nach Undo prüfen. `app/action-cues.test.ts` mit Fremdaktion, verborgenem Ziel und automatischer Folge. Keine doppelte Benachrichtigung. |
| `turn-start-income.ts`, Panel und `ChronicleEntry.tsx` | Benachbarte Einkünfte verschiedener öffentlicher Kopien derselben Definition mit passender Effektart und gleichem Grund, ausklappbare Einzelquellen und Summen, Effekt kann bereits zum nächsten Zug gehören. | 12.5 · `turn-start-income.test.tsx` mit gleicher vs. unterschiedlicher Definition, derselben Kopie und dazwischenliegender Reaktion. |
| `chronicle-public-card-ids.ts`, `chronicle-card-references.ts`, `card-details.ts`, `card-titles.ts` | `catalog/useCatalogWorkspace.ts`, SpectatorMatch und die Replayseite sammeln Detailanfragen. Replay sammelt aus dem gesamten übergebenen Verlauf vor dem Framefilter. Sichtbare Links, Übersetzungen, `ChronicleCardTrigger.tsx`, Detailkontext, Tooltip und `chronicle-interaction.ts`. Redigierte Einträge verlieren Kartenfelder. | 03c, 14a · `chronicle-card-references.test.tsx` und `chronicle-tooltip-interactions.spec.ts`. Hover, Fokus, Nachladen und private Identität. |
| `match-rail/reading-position.ts`, Panel, Entry | data-read-key aus item.id, lokaler oder übergebener Klappzustand. | 14a · Im stummen Firefox breit und schmal bei Zusammenfassung, Fensterwechsel und Undo derselben Handlung folgen. |
| `settings/settings-model.ts`, `useCardPreferences.ts`, `OptionsPanel.tsx` | simple, medium, full über `lib/storage-keys.ts`, `profile-storage.ts`, `PreferenceStorageNotice.tsx`, `replay/replay-board-settings.ts`, Seiten und Zuschauer. `usePersistentPreference.ts` und `replay/useReplayBoardSettings.ts` berücksichtigen Konto oder lokalen Speicher. Shared `profile-options.ts` prüft über `isProfileOptions` in `account-ui-preferences.ts` sämtliche Optionsschlüssel einschließlich chronicle. Breite und Rail-Layout sind unabhängig. | 14b · Nach Vollständigkeitsprüfung nur Modus entfernen, Einstellungen und Replay neu öffnen, in einem Testprofil mit chronicle und weiterer Option die unabhängige Einstellung prüfen. Persönliche Daten unverändert lassen. |

## Fachliche Ergebnisse und Gegenproben

Paketnummern tragen das Präfix CHR-. In der Spalte Erzeuger steht der fachliche Anschluss vor `buildEventWithHost`. Kurzformen wie `run` bezeichnen `events/public-run-context.ts`, analog für install, choice, advancement, hidden-zone, trace, damage und card-ability. Die Ausgabe nennt das jeweilige Modul unter `event-details/` oder den direkten Leser. Nach der Umstellung gehört ein Einzelergebnis in eine Zeile, mehrere Folgen in geordnete Punkte unter ihrer Quelle. Eigene Reaktionen und offene Entscheidungen erhalten eigene Einträge. Der jeweilige Schritt prüft auch den entsprechenden deutschen Pfad in action-* oder choice-* und die Effekte in `effects.ts`.

| Schritt | Erzeuger und sichtbare Fakten | Bisherige Ausgabe und konkrete Probe |
|---|---|---|
| 04a | `run/run-duration-payment.ts`, install, rez-state-cost, hosted-credit-withdrawal, trace · Zahlung, Poolanteil, Kartenguthaben, wiederkehrender Teil, temporär, Publicity | payments, trace-link-payment-chronicle, Supplement und Saldo. Interface Upgrade 8+2, wiederkehrender Anteil mit Markerabgang einmal, verdeckte Kopien nicht zuordnen. |
| 04b | `public-credit-gain-context.ts`, card-ability, creditChanges und aufgelöste Beträge | payments, card-summary, effect-outcomes, event-supplements. WuTech, Insider Trading, kontrollierter Tausch 2 gegen 6 mit 4→10, zwei eigenständige Gewinne zu 6. |
| 05a | Ereignisbau, Choice und Effekte · Aktion, unabhängige Zusatzfolgen, Quelle und Reihenfolge | Vorgezogen 05a.1 für gebundene Entnahmen und Gewinne in sequence-presentation und event-detail. Danach Gesamtprüfung über localized-event, resolved-choice-detail, event-supplements, effects. C1/D1/D2 an jeder Position und ohne Ablaufbindung, je ein Gewinn und eine fremde Reaktion. |
| 05b | `turn/runner-discard-price-hq-inspection.ts`, vorhandener Cursor/öffentlicher Belegowner · Preis/Anzahl öffentlich, Einsicht nur Runner | 05b.1: `discardPriceHq` im gemeinsamen Sammler und fachlichen Leser; alte Nachbarverdichtung ersetzt. Thane Kent mit Druckpreis 5 bei 0/1/2 HQ-Karten, offene und bestätigte Ansicht. FINAL-v2 lokal unabhängig abgenommen und integriert; aktuelle Herkunft vor Mutation verbindlich. |
| 05c | `hidden-zone/search-choice-activations.ts`, `search-choice-handlers.ts`, `install/runner-draw-install*.ts` · Suche, Vorzeigen, Hand, Mischen, Angebot, Installation | search-reveal, draws, resolved-choices. Ersatzteilkatalog mit Pico, zweiter Fund bleibt auf der Hand, private Folge nur Runner. Alle Fensterschnitte, leer, unmöglich, behalten. CHR-05c.1: genau öffentlich vorgezeigte Stack→Grip-Suche mit installFoundCard in Nacharbeit 1 / FINAL-v2 migriert und lokal gezielt geprüft; übrige Suchprofile bleiben unverändert. |
| 06a | Gemeinsame native Stack-/Heap-Suche mit aktueller Herkunft, Slot 7, geschlossenem Beleg und Ergebnisliste | CHR-06a.1 bis .5 lokal fachlich abgenommen; .5 ergänzt den tatsächlichen Grip-Trash als Vorstufe derselben privaten Suche. [Profilmatrix und Restzuordnung](#gemeinsame-suche-in-stack-und-heap) ordnen alle zehn aktuellen CardSpecs und getrennte Vorstufen zu. Ressourcen-/Hardwareparameter nativ ergänzt; keine neue Mechanik im Produktpfad |
| 06b | hidden-zone, choice, run · Vorzeigen, Aufdecken, Reihenfolge, Mischvorgang | search-reveal, choice-reveal-and-run, projection, chronicle-hq-operation-review. Eine Enthüllung mit Aktivierung, private Durchsicht, Abbruch und zweite Quelle. |
| 07a | install, hidden-zone, installed-position · Installation, Fort/Position, Abgang und Rückkehr | card-movement, installation, accessed-ice-installation, central-pile-shunt-receipt, local-install-die-receipt. Sichtbarer Ortswechsel, verdecktes Root und Suche ohne Vorzeigen aus `spare-parts-catalogue/parameters.test.ts`. |
| 07b | install, ordered-program-host, runner-deck-host, program-reserve und ice-reserve · Speicher, Ersatz, Hosting und Reserve | card-movement, chronicle-deck-host, ordered-program-host-outcome, chronicle-program-reserve, chronicle-ice-reserve, chronicle-hosted-operations. MU-Wahl, Abbruch, Tausch und ersetzte Decks mit Kosten. |
| 07c | card-ability, run, corp-resource-trash und choice · Trash, Kontrolle, Ersatz oder Schutz | chronicle-trash-protection, fort-trash-protection-receipt, chronicle-installed-ice-protection, resource-control-receipt, chronicle-corp-resource-trash, chronicle-runner-trash-reward. Erfolg und Verhinderung mit eigener Auszahlung. |
| 08a | card-ability, advancement, counterMutations · Typ, Ziel, Zu-/Abgang, Bestand | counters, counter-detail, software-marker-receipt, rip-counter-sink-receipt, chronicle-strength-counter-transfer. Bugmarker neben Auszahlung, Quality-/LDL-Verbrauch, Umleitung. |
| 08b | card-ability und choice · Säuberung, Auswahl und Sabotage | purge, counters, chronicle-selective-virus-removal, chronicle-counter-sabotage. Mehrere Arten, Teilmenge, null und Kosten. |
| 09a | hidden-zone, choice, card-ability · Ziehen, Ersatz, Steuer, zusätzliche offene Ziehentscheidung | draws, chronicle-corp-draw, chronicle-first-damage-draw. `chronicle-runner-draw.test.ts`, leere Zone, unterbrochene Teilmenge. |
| 09b | Hand-/Archivprojektion und Zugende · Abwurf, offene Korp-Ablage und Rückholung | draws, faceup-corp-hq-discards, archive-service-chronicle. Später Abwurf, öffentlich bekannte gegen private Karten, weitere Wirkung. |
| 10a | damage, run und choice · Schaden, Ersatz, Prävention, Rest und Verbrauch | damage-tags, prevention, damage-and-tags, cyber-psychosis-receipt, effect-detail. Fenster offen, ganz/teilweise verhindert, Quellentrash und Flatline. Quest for Cattekin mit allen sechs Würfen und Flatline im Zugwechsel siehe 12.9c.3. |
| 10b | run, damage und card-ability · Schadensreaktionen, Zugriff, Hardware und Folgezahlung | effect-outcomes, corpHardwareThenDamageDetail, effect-details. Zugriffsschaden mit verdeckter Quelle und zusätzlicher Reaktion, unverhinderbarer Schaden. |
| 11 | choice, run, card-ability · Tags, Schutz, Entfernung, Zahlung | damage-tags, chronicle-tag-shield, tagGainChronicleItem. Freiwilliger Tag gegen Credits, Verzicht, Tag-Maut und Bestand. |
| 12 | `../public-context.ts`, card-ability, choice · Publicity, Verhinderung und Tausch | chronicle-runner-bad-publicity, event-supplements, effect-detail. Beide Richtungen, Null und Marker, Kontrolle aus 04b. |
| 12.1 | run und Runstartänderungen · Fort, Start, Umleitung, Ende, Erfolg, Sperre und Rückzahlung | run-start, run-progress, run-details, resource-sacrifice-remote-run, fort-last-ice-loop-receipt, chronicle-aubrey-run-pair, chronicle-cyberpunk-breach. Zweimal gleiches Fort, Umleitung und Abbruch ohne Zugriff. 02b prüft die Navigation vor und nach Finanzierung eines HQ-Runs. In 12.1 außerdem bei mehreren Zahlungsquellen das Fenster bis zur tatsächlichen Ausführung, Beträge und Aktionshinweise mit 04 abgleichen. |
| 12.2 | run, rez-state-cost, ice-measurement, icebreaker-strength-changes · ICE, Position, Rez, Brechen, Stärke, Subroutine | encounters, run-progress, encounter-rd-exchange-receipt, chronicle-random-break, chronicle-ice-measurements, chronicle-temporary-named-ice-rez, chronicle-run-rez-surcharge, chronicle-next-approach-rez-discount. `blink-chronicle.test.tsx`, Aufschlag, gewählter Subtyp, tatsächliche Subroutine. |
| 12.3 | run, stored-access-trash und choice · Zugriffsziel, Ersatz, private Alternative, Trash | access, choice-program-and-access, chronicle-access-trash, stored-access-trash. `chronicle-access-source-visibility.test.ts`, Verzicht, Übernahme und verdecktes F&E-Ziel. |
| 12.4 | advancement, choice und card-ability · Fortschritt, Wertung, Raub, Tausch und Punkte | advancement, chronicle-advancement-placement, event-supplements. Corporate Downsizing vor Wahl und nach leerer/bestätigter Wahl, Punktebonus und fremde Reaktion. |
| 12.5 | Zugstartresolver, maintenance-completion, run · Einkünfte, Reparatur und Wartungsabschluss | maintenance, maintenance-payment-chronicle, maintenance-completion-detail, chronicle-turn-start-order und Einkommensgruppe. Hardware-Suche bis Verzicht bzw. Fund, erste Auszahlung des nächsten Zuges. |
| 12.6 | trace, run, choice · gedruckter Wert, Link, Gebote und Ausgang | trace, choice-trace, localized-choice, chronicle-paid-break-countertrace. `barn-owl-chronicle.test.tsx`, verdecktes Gebot, Offenlegung, Gegen-Trace und Folgeschaden. |
| 12.7 | choice, card-ability · Auswahlbeginn, Unterbrechung, Würfel, geheime Ausgabe und Abschluss | resolved-choices, resolved-choice-detail, choice-card, choice-remaining, choice-prevention-and-rez, murphy-receipt. Zwei gleichzeitige Übergänge, Social Engineering vor und nach Raten, verdeckter Betrag. |
| 12.8 | `create-game.ts` für game_created, Server `multiplayer.ts` mit `timeExpiredEventRecord` für time_expired (gleiche StateVersion, eventId = StateVersion + 2), beide außerhalb applyAction. Sonst Ereignisbau, Zugende, runner-connection-programme · Vorbereitung, Mulligan, Uhr, Aktionsschuld, Zusatzaktionen und Spielende | turn-actions, action-turn, choice-setup-and-bid, runner-connection-programme, terminalFlatlineChronicleItem. `chronicle-system-grouping.test.ts`, Aktion aussetzen, Zeitablauf und letzte Folge. |
| 12.9 | Öffentliche Meldungen und Effekte der vorigen Zeilen · Aktionshinweise und deutscher Direktaufruf | Vorgezogen gemäß [Projektseite](Projektblatt.md#vorgezogene-arbeiten-während-chr-04a) in 12.9a (Korpus), 12.9b (erzwungene Hinweise) und 12.9c (Direktaufrufe und Auswahlfilter). Verbleibende Aufrufer aus der Stationstabelle abschließend prüfen. `chronicle-actor-prefix.test.tsx`, `action-cues.test.ts` und deutscher Aufruf mit identischer Eingabe. |
| 13 | Erlaubte Fakten aller Zeilen, `messages/{de,en,fr}.json` | `Chronicle`, Menü und Kartentexte. Französische Titel für Zug, Run, Agenda sowie Anzahl 0/1/mehrere prüfen. |

### Gemeinsame Suche in Stack und Heap

Der Bestand in `a537fadda594636567c358fc4e1b8392003a4cee` enthält acht CardSpecs mit
`search_stack_to_grip` und zwei mit `search_trash_to_grip`. Das ist
die Bestandsaufnahme dieses Stands, keine Obergrenze für neue Karten.
Definitionen benennen Quellen und Proben; der produktive Anschluss folgt
der tatsächlichen Fähigkeit und ihren Parametern, keinen Karten-IDs oder
fertigen Texten.

| CardSpec / Definition | Native Parameter | Gültiger Anschluss und Nachweis |
| --- | --- | --- |
| [Temple 326](../../../../packages/cards/src/specs/originalset-v1/onr_v1_114_temple-microcode-outlet.card-spec.ts) | Ausspielen, 1 Credit; Stack/Programm, Pflichtfund 1, öffentlich, Mischen | CHR-06a.1; aktueller nativer Web-Verbraucher Suche 326 |
| [Short Circuit 389](../../../../packages/cards/src/specs/originalset-v1/onr_v1_177_the-short-circuit.card-spec.ts) | Aktivieren, 1 Aktion + 1 Credit; Stack/Programm, Pflichtfund 1, öffentlich, Mischen | CHR-06a.1, zwei echte bezahlte Aktivierungen; aktuelle native Web-Suche 389 |
| [Tool Index 661](../../../../packages/cards/src/specs/maintenance-window/mw_r09_tool-index.card-spec.ts) | Aktivieren durch Quellentrash; Stack/Nicht-Icebreaker-Programm, optional 1, öffentlich, Mischen | CHR-06a.1; aktueller nativer Web-Verbraucher 661 mit einmaligem Quellentrash |
| [Word on the Street 1213](../../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r036_word-on-the-street.card-spec.ts) | Ausspielen, 1 Credit; Stack/Cyberpunk-Ressource, optional bis 3 Kopien, öffentlich, Mischen | Native `rip-word-on-the-street.test.ts`: tatsächliche Kopien, leere Auswahl und Herkunftsablehnungen. CHR-06a.6 prüft zusätzlich 0/1/2/3 tatsächliche Funde und den gemeinsamen Panelpfad in allen Sprach-/Sicht-/Moduskombinationen; lokal unabhängig abgenommen, vier neue Engine- und sechs Webfälle frisch grün |
| [EuroTheater 1271](../../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r070_the-eurotheater.card-spec.ts) | Aktivieren, 1 Aktion/0 Suchcredits, einmal je Quelle/Zug; Stack/Ressource, optional 1, öffentlich, Mischen | CHR-06a.4: Treffer und leer, gemeinsame Herkunft/Beleg/Liste; Unterhalt bleibt eigenständig |
| [Rustbelt 1272](../../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r071_the-rustbelt.card-spec.ts) | Aktivieren, 1 Aktion/0 Suchcredits, einmal je Quelle/Zug; Stack/Hardware, optional 1, öffentlich, Mischen | Dieselbe CHR-06a.4-Probe; der ungewählte Gegenkandidat ist eine tatsächlich auswählbare zweite Hardware |
| [Mantis 311](../../../../packages/cards/src/specs/originalset-v1/onr_v1_099_mantis-fixer-at-large.card-spec.ts) | Ausspielen, 3 Credits; Stack/beliebig, Pflichtfund 1, privat, Mischen | CHR-06a.2; aktuelle native Zwillinge und zwei Ausspielvorgänge; nur Fundanzahl öffentlich |
| [Ersatzteilkatalog 1247](../../../../packages/cards/src/specs/maintenance-window/mw_r73_spare-parts-catalogue.card-spec.ts) | Ausspielen, 1 Credit; Stack/Hardware, optional bis 2 verschiedene Titel, öffentlich, Mischen, optionaler Installationsgrant | CHR-05c.1; native Entscheidung/Zahlung und kontrollierte aktivierte Grant-Parameter über denselben Herkunftsowner |
| [Backup-Chip 299](../../../../packages/cards/src/specs/originalset-v1/onr_v1_087_forgotten-backup-chip.card-spec.ts) | Ausspielen, 0 Credits; Heap/Programm, Pflichtfund 1, öffentlicher Fund, kein Mischen | CHR-06a.3: zwei echte Ausspielvorgänge, JSON/Replay, atomare Herkunftsablehnungen und Panel |
| [Gideon 301](../../../../packages/cards/src/specs/originalset-v1/onr_v1_089_gideons-pawnshop.card-spec.ts) | Ausspielen, 2 Credits; Heap/beliebig, Pflichtfund 1, öffentlicher Fund, kein Mischen | Derselbe CHR-06a.3-Parameterpfad als unabhängige Gegenprobe für den zweiten Filter |

Der gemeinsame Effektadapter in `game/card-implementation/hidden-zone-runtime-deps.ts`
öffnet `search-choice-activations`. Derselbe
`handleCardImplementationSearchToGripChoice` und die vorhandenen
Auswahl-/Bewegungsowner führen aus. `revealedSearchOrigin` bindet aktuelle
Quelle, Fähigkeit, Filter, Menge und Zone mechanisch. Geschlossener Beleg,
`readRevealedSearchInstallReceipt` und Shared-Sammler führen in dieselbe
Ergebnisliste. Nur der reine Ablaufcursor ist vom mechanischen Hash
ausgenommen; kein zweiter Verlaufsscan wird eingeführt.

Die neue `chronicle-search-parameters-native.test.tsx` prüft beide
Territory-Parameter über echte LegalActions und tatsächliche Auswahl:
Treffer und zulässiges Leerresultat, Aktionspunkt ohne Suchcredits,
Fähigkeitsbindung, Mischen, Once-per-turn und Replay-Endhash.
DE/EN/FR, Runner/Korp/Beobachter sowie simple/medium/full zeigen Quelle,
Ergebnis und Aktionsmarke einmal und keinen ungewählten zulässigen Fund.
Die bestehenden 40 gebundenen Integrationsvarianten bleiben für die
unveränderten übrigen Owner gültig. Ausschnitt, Konflikte, Revisionen,
JSON-/Replay-Fortsetzungen und unabhängige Folgen wurden dort geprüft;
sie wurden hier nicht wegen der Paketnummer erneut ausgeführt. Die privaten
Detailnachweise binden Logs und relevante Quellenhashes. Diese Zuordnung
ist keine vollständige Such-/Look- oder Gesamtabnahme.

| Weitere Ownergrenze | Begründete Behandlung |
| --- | --- |
| Grip-Trash vor privater Suche (aktuell Boostergang Connections 38) | In CHR-06a.5 an denselben Suchowner angeschlossen. Kanonische Longtail-Capability, tatsächliche Trashmenge und Pflichtauswahl bleiben aktuell hashwirksam; leerer Stack oder null Gripkarten schließen ohne Choice in Slot 7/Schritt 0 ab. Native Gegenproben und gemeinsame Ergebnisliste belegt; keine Karten-ID-Regel |
| Begrenzte Stack-Inspektion: aktiviert 363/381/387 und on_install 1236 | Derselbe `startLookTopStackTakeMatchingActivation` / `handleCardImplementationLookTopStackTakeMatchingChoice` / `topn-move-intents.ts`; `stack-inspection-remainder.ts` ordnet den privaten Rest. Vier aktuelle CardSpecs: drei Aktivierungen mit Zahlung je Fund und Mischen, Pico mit maximal einem kostenlosen Hardwarefund und Rest unten. Gemeinsamer Anschluss einschließlich CHR-06b.1c N2 abgenommen, keine separate Pico-Implementierung |
| Öffentliche Stackvorlage mit direkter Installation (aktuell Mystery Box 255) | Bestehender Owner `look_top_stack_show_to_corp_then_install_matching`: öffentliche Vorlage/Korp-Bestätigung, direkte Stack→Rig-Installation, Quelltrashschutz/MU und Mischen. CHR-06b.2 hat den gemeinsamen Anschluss anhand vorhandener Belege/Installationsowner und zweier nativer Minimalverläufe unabhängig geklärt; CHR-06b.3 ist mit nativen Phasenbelegen und Shared-Leser lokal unabhängig abgenommen; CHR-06b.4 N1 verbindet den vorhandenen Beleg mit der gemeinsamen Ergebnisliste; lokal unabhängig abgenommen, Gesamtabnahme offen |
| Weitere Installationsprofile | Andere Entscheidungen, Zahlungen und Verbleibe bleiben getrennt zugeordnet; sie sind nicht durch die normale Suche oder die begrenzte Stack-Inspektion abgenommen |
| Junkyard BBS | Sofortige öffentliche Rücknahme mit eigenem Owner; kein neuer Suchablauf dieser Teilabnahme |
| projectSearch | Migrierte native Stack-/Heap-Ereignisse sind durch vorhandenen Marker oder Receipt-Claim von alter Paarverdichtung ausgeschlossen, auch bei beschädigtem Marker. Am aktuellen Stand nur Stack-/Heap-Einzelfundpaar; kein Look-Zweig mehr. Restzuordnung unten; keine Entfernung und kein historischer Fallback hinzugefügt |

**CHR-06b.2 – Öffentliche Stackvorlage mit Installationsfortsetzung (Zuschnitt, keine Umsetzung).** Basis `ea2e6de7cc`. Der Parameter Mystery Box 255 ist kein Familienselektor. Fachlicher Einstieg ist `look_top_stack_show_to_corp_then_install_matching`; das heutige CardSpec bindet eine öffentliche Vorlage bis fünf Karten, genau eine freie Programminstallation bei Treffer, Quelltrash mit regulärer Schutz-/Ersetzungslogik und Mischen. Legalität verlangt einen aktiven Run und einen nicht leeren Stack, nicht einen vorher ermittelten Treffer. CardSpec `onr_v1_043_mystery-box.card-spec.ts` bindet `costs:[]` und `once_per_run_per_source`: die kostenlose Aktivierung verbraucht bereits am Vorlagestart die einmalige Nutzung dieser Quelleninstanz, auch bei Nullabschluss. Kein Klickzeichen allein aus Besitz eines Aktionsereignisses. `programFound` bezeichnet **installierbar**; die gedruckte Programmanzahl kann davon abweichen. Die Auswahl ist bei installierbarem Programm verpflichtend (min=max=1), keine Skip-/Verzichttaste. Beim echten Nullresultat bestätigt Korp und mischt; es erfolgt weder Runner-Auswahl noch Quelltrash. Leerer Stack ist bereits beim Einstieg unzulässig.

Die folgende Tabelle ordnet den mechanischen Owner an der festen Basis zu. Die Spalte öffentliche Fakten bezeichnet die aus demselben akzeptierten Ereignis zu prüfenden Belege, nicht eine neue UI-Quittung. R/K/O = Runner/Korp/Beobachter; die öffentlichen Fakten müssen allen dreien gemeinsam sein; nur der jeweilige Akteur erhält das aktuelle ausführbare Choice-Angebot. Beobachter sehen nach `apps/server/src/spectator-view.ts` ausschließlich den gemeinsamen Tisch ohne Choice/LegalActions und die redigierten öffentlichen Ereignisse; keine physischen verdeckten Stack-IDs, privaten Listen oder Choice-Bindungen in der Chronik.

| Übergang / Besitzer | Tatsächlicher Eingang und Mutation | Öffentliche Quittung und Aktionsbesitz | Unabhängige Folgen / Grenzen |
| --- | --- | --- | --- |
| 0 Vorlage – `startLookTopStackShowToCorpThenInstallMatchingActivation` / Aktivierungsowner | Reale Runner-Aktivierung im Run; top=min(5, Stack), CardSpec/Quelle/Run bindet unveränderte Folge; öffnet öffentliche Korp-Review mit nicht wählbaren Karten und genau `done` | R/K/O: Quelle, sichtbare Definitionsliste (auch Nichtprogramme), tatsächliche Anzahl, Programmanzahl, kostenlose Aktivierung, Review offen, noch kein Mischen/Installieren. R-Aktivierung ist der einzige primäre Aktionsbesitz dieses Schritts (kein Klickverbrauch); Korp sieht das Reviewangebot | Aktivierung muss bei leerem Stack unzulässig bleiben. Nicht aus dem Anzeige-Label oder Kartennamen auf Wirkung schließen |
| 1 Korp-Bestätigung mit Treffer – `handleRevealedStackProgramInstallCorpReviewChoice` | Korp `resolve_choice/done`, prüft Quelle, Run, gebundene unveränderte Spitze; baut Runner-Choice mit legal installierbaren Programmen (min=max=1) | R/K/O: bestätigte Vorlage, Runner-Auswahl offen, noch kein Mischen/Installieren; Runner erhält nur echtes Auswahlangebot. Korp-Bestätigung ist kein neuer Runner-Aktionsverbrauch | Nicht eine bereits angezeigte Karte als installiert ausgeben. Keine automatische oder freiwillig leere Runner-Choice |
| 1 Nullabschluss – derselbe Korp-Review-Owner | `done`, kein installierbares Programm; reservierter RNG-Mischowner mit Bindung [42, Quelle, Run]; schließt Review, keine Kartenbewegung ins Rig | R/K/O: `programFound:false`, installierte Anzahl 0, `selfTrashed:false`, tatsächlich gemischt; vorhandene Vorlage bleibt öffentlich. Abschluss auf dem echten Korp-Choice-Ereignis, kein künstlicher Runner-Schritt | Kein erfundener Preis, kein Trash, keine Auswahl, kein Stack→Grip-Fund. Nicht mit leerem Stack verwechseln |
| 2 Runner-Auswahl – `handleLookTopStackShowInstallChoice` / `trashRevealedStackInstallSource` | Genau ein angebotenes Programm, Prüfung der aktuellen Top-Bindung und nativen Installierbarkeit; bindet Quelle, Programm, ursprüngliche Choice und Run in `pendingRevealedStackProgramInstall` vor Quelltrash. Ohne Unterbrechung kann derselbe Schritt unmittelbar installieren und mischen | R/K/O: gewähltes Programm erst nach realer Auswahl, Beleg `revealedStackInstallStatus:trash_prevention` wenn offen, noch nicht installiert. Primär bleibt der Ursprung, Choice ist Fortsetzung | Separates Schutz-/Ersetzungsereignis, echte Quellenzahlung und eventuelle weitere Wirkung behalten ihre eigene Quittung; keine doppelte Trashmeldung |
| n Trashschutz/-ersetzung – `resumeRevealedStackInstallAfterTrash` / bestehende Event-Modification-/Replacement-Owner | Nur tatsächlich angebotene Apply-/Pass-/Ziel-Choices; exakte native Bindung bleibt. Erst wenn keine offene Choice, Modification oder Replacement mehr besteht, `recordSourceTrashResult` prüft tatsächliche Destination Heap/Rig/Backup-set-aside. Reaktiviert dieselbe ursprüngliche Auswahl, nie neues Programm | R/K/O: aktueller erlaubter Schutz-/Ersetzungsbeleg, echte Quelle/Disposition/Anzahl und tatsächlich gezahlte Credits, gewählte Installation noch ausstehend oder im selben Ereignis tatsächlich abgeschlossen. Besitzer des Schutzes bleibt sein Mechanikowner, nicht die Box-Aktivierung | Joan (Retention/Return), Umbrella (Trash), erlaubter Quelltrash, Backup Drive (Destination) bestehend belegt. Offene Schutzphase ohne endgültiges Ergebnis bleibt offen; keine vorzeitige Erfolgsmeldung |
| n MU – `deferHiddenSearchProgramInstallForMemory`, `handleHiddenSearchProgramInstallMemoryChoice` | Bei verbleibender MU-Lücke echter `runner.program_install_memory:hidden_search`-Pfad; bindet target und ursprüngliche Choice. Nur ausgewählte tatsächliche Programme werden entsorgt; Fortsetzung revalidiert dieselbe Installation | R/K/O: `revealedStackInstallStatus:memory` und echte Auswahl/Trashquittung, anschließend Installation nur wenn wirklich vollzogen. Keine zweite primäre Aktivierung. Eigener MU-Trash bleibt separate unabhängige Folge | Keine freie stumme Installation oder erfundenes Opfer; `runnerProgramTrashBeforeInstallResolved` und `trashedCount` sind die wirkliche zusätzliche Mutation |
| n Abschluss – `handleLookTopStackShowInstallChoice`, `installRunnerProgramFromZoneWithoutClick`, `completeRevealedStackInstallSourceTrash` | Wirklicher Stack→Rig-Transfer kostenlos, kein zusätzlicher Klick, danach nativer Shuffle [43, choice.stateVersion], abgeschlossene Quellenentscheidung aus gebundenem Ergebnis; löscht pending Bindung. Nur der tatsächliche Abschluss meldet installierte Anzahl 1 | R/K/O: `installed:true`, Definition, tatsächliche Anzahl, Shuffle, `selfTrashed` sowie ggf. Backup-/Prevention-Fakten; tatsächliche Zone/Installpreis aus dem nativen Beleg, soweit öffentlich vorhanden (null Credits und null zusätzliche Klicks im Zustand belegt, kein erfundener Preis aus einer Anzeige); tatsächlicher Choice-Akteur bleibt erhalten. Separat gebundene Folgeeffekte der Installation bleiben einzeln | Keine zusätzliche Aktion, kein Ersatzschritt; keine separate Host-/ICE-/Subtype-Wahl als Box-Fortsetzung: `hidden-zone-search-runtime.ts` prüft zulässige Ziele/erreichbare MU und führt ohne weitere InstallSelection direkt den nativen Installations- und on_install-Lifecycle-Owner aus. Mögliche Lifecycle-Folgen bleiben dort, nicht als zusätzliche Box-Phase |

**Beleg- und Shared-Entscheidung:** Die vorstehenden nativen Felder aus Aktivierung, Bestätigung und Abschluss werden bereits vom tatsächlichen Owner erzeugt und durch `public-card-ability-context.ts`/öffentlichen Ereignisowner transportiert. Die Schutz-/Backup-/MU-Statusfelder sind bereits die gebundenen Tatsachen. Vorhandenes `revealedSearchInstall` (Startslot 7) verlangt den zugehörigen Suchowner/Marker/Zone und ist für diesen Look/Show-Owner nicht gültig; `stackInspection` verlangt `look_top_stack_take_matching` und Stack→Grip/Restordnung, ebenfalls unzutreffend. Die installierende Wirkung ist ein echter Stack→Rig-Transfer, nicht eine Suche und kein zweiter Start. Ein neuer geschlossener Belegtyp für **diesen mechanischen Übergang** am vorhandenen Owner ist erforderlich: Vorschlag `revealedStackInstall` mit Phasen Vorlage/Review/Quelltrashschutz/MU/Abschluss/Nullabschluss. Der typisierte Verweis enthält ausschließlich Phase/ggf. exakte vorhandene Wirkungs-ID, keine Nutzdaten, keine privaten Choice-/Karteninstanz-IDs. Native Origin-Bindung und öffentlicher konfliktfreier Startslot, lückenlose Schrittfolge über die realen Fortsetzungsereignisse; `part.owner=runner` über alle Phasen konstant, auch bei tatsächlichem Actor Korp. Genau ein Beleg je Ereignis und Ablauf, Phase nach tatsächlicher akzeptierter Mutation: gleichzeitige Auswahl/Schutz-/MU-Auflösung und Installation erzeugen keine künstlichen Schritte. Quelle der Gruppe bleibt die Box-Familienquelle aus `revealedStackInstallSourceDefinitionId` bzw. geprüfter Startbindung; generisches `sourceDefinitionId` kann die Schutz-/Installationsquelle bedeuten. `programFound:true` ist nicht garantiert öffentlich, nur false wird transportiert; positive Review-/Auswahlphasen ausschließlich aus tatsächlichen Owner-Übergängen belegen, niemals aus fehlendem false ableiten. Nur die reine Ablaufkoordinate ist nicht hashwirksam. Die tatsächliche pending Installations-/Quellen-/Run-Bindung bleibt mechanisch und hashwirksam. Fehlende/inkonsistente facts nicht erfinden: lokal gültige Originalquittungen bleiben einzeln sichtbar, fehlender Anfang/Schritt ist eine Diagnose, nicht Anlass für einen neuen Historyscan. Ein einzelner Abschluss kann mehrere unabhängige Effekte enthalten; der bestehende `chronicleReceiptSlots`-Besitz beansprucht nur die exakt gebundene Hauptfolge, schließt doppelte Belegbesitzansprüche aus. Bei Bedarf genau ein zusätzliches geschlossenes öffentliches Faktenfeld am selben mechanischen Owner, für den bislang fehlenden expliziten Phasen-/Abschlussnachweis (keine Kopie der existierenden Preis-/Definition-/Zahlungsfelder). Kein kartenspezifischer Start, kein zweiter Sammler.

`chronicle-sequence.ts`, `chronicle-receipt.ts`, `projectChronicleSequences` sowie Web-`result-list.ts` sind die bestehenden Anschlussstellen. Der Shared-Leser validiert Phase, Actor, Typ, Quelle, erlaubte Facts, tatsächliche Mutations-/Abschlussbindung und Übergang; er trägt weder Preis noch Titel selbst. Web verwendet dieselbe Ergebnisliste mit lokal geprüftem Claim und getrennten unabhängigen Folgebesitzen; dauerhaft entfällt nur die **doppelte eigene Darstellung** des nachweislich migrierten Belegs in `event-details/search-reveal.ts`, nicht die übrigen Legacy-Owner. In dieser Etappe wird weder die Produktdarstellung geändert noch ein neuer Claim implementiert. Die genaue Phase/öffentliche Basis der beiden Minimalverläufe folgt in der Nachweisetappe. Der vorhandene native Vorlagestart, Treffer, öffentliche Choice, verdeckte IDs, Once-per-run, Replay sowie Nullabschluss in `packages/engine/src/index-tests/originalset/agenda-scorearea-recurring.test.ts` (1765–1920) sind ebenfalls gebundene Vorbelege; ergänzt werden nur durchgehende Sicht- und Null-Replay-Belege. Die bestehenden Engine-Varianten in `mystery-box-trash-prevention.test.ts` (Backup, Joan/Umbrella, Pass, MU, Rückgabe und 1 Credit) und die 3 Sprachgruppen × 7 Varianten × beide Spielersichten in `apps/web/app/mystery-box-chronicle.test.tsx` (simple, echte Installation) bleiben als Quellenbeleg gültig. Beobachter, medium/full und gemeinsame Ergebnislisten-Integration noch offen; keine Wiederholung der Schutzfälle um der Zahl willen.


**CHR-06b.2 native Nachweise der zwei Minimalverläufe:** `mysteryBoxRevealPosition` trennt nun den vorhandenen Fixture-Einstieg vor Korp-Bestätigung, die bisherige `mysteryBoxPosition` liefert weiterhin identisch die bestätigte Stellung. Für den Nullfall wird ausschließlich im künstlichen Startzustand die Spitze aus fünf vorhandenen Nichtprogrammen gebildet. Keine neue mechanische Mutation. Danach ausschließlich native LegalActions und Choices.

| Fall | Öffentliche native Phasen (Event-ID, Akteur) | Bewegung, Kosten und Replay |
| --- | --- | --- |
| Installierbar | 6 R: Vorlage 223,309,150,223,223, 4 Programme; Korp sieht 5 nicht wählbare Karten und einziges `done`, R sieht keine ausführbare Choice. 7 K: Bestätigung; R hat genau 4 auswählbare Instanzen, eine verpflichtend. Keine Mischung in 6/7. 8 R: Cloak 223 tatsächlich ins Rig, Box in Heap, installierte Anzahl 1, `selfTrashed:true`, `revealedStackInstallStatus:installed`, Shuffle. | 20 Poolcredits / 3 Klicks in allen Phasen (Run vorher 1 Klick); Zufallszähler 98→135 erst im Abschluss. **Unabhängige native Lifecycle-Wirkung:** Cloak `resolvedEffects[effectId=0]` add_hosted_credits, exakt 3 Bit auf Cloak, kein Box-Poolgewinn. Diese Wirkung darf nicht von einem Box-Hauptclaim verschluckt werden. Anfang `fnv1a:dfccb47a`, Ende und Replay `fnv1a:0aa337e2`. |
| Nicht installierbar | 6 R: Vorlage 309,358,309,309,309, 0 Programme; öffentlich `programFound:false` bedeutet hier **noch offenes Korp-Review** (`choiceVisibility:corp_review`, nicht gemischt). 7 K: `done`, erst jetzt abgeschlossen, installierte Anzahl 0, `selfTrashed:false`, Shuffle, keine Runner-Choice. | Rig und Heap unverändert, Stack-Menge unverändert, 20 Credits/3 Klicks; Zufallszähler 98→136 erst im Abschluss. Keine neue Nutzung derselben Quelle in diesem Run. Anfang `fnv1a:6769fc94`, Ende und Replay `fnv1a:a1d04586`. |

Native Engine-Test prüft beide echten Übergänge, Karten-/Quellenbewegung, tatsächliche Pool-/Klickbilanz, öffentliche Facts, nur einmaliges Mischen und Gleichheit der öffentlichen Replay-Ereignisse. Zusätzlich wurden mit denselben zwei künstlichen Ausgangsstellungen `buildSpectatorPlayerViews` und `spectatorEvent(toPublicEvent(...))` aus dem echten Server-Tisch-Owner geprüft: keine Choice oder LegalActions in Beobachtersicht, alle öffentlichen relevanten Belege gleich R/K, keine verdeckten Stackinstanz-IDs, öffentlicher Beobachter-Replay-Verlauf identisch. Private Auswahlberechtigungen im PlayerView bleiben für den Akteur. Keine Aussage über echte Browser-/Layoutabnahme. Dot hat die oben verlinkten Schutz-/MU-/Backup-Vorbelege unverändert wiederverwendet. Codex hat wegen der geänderten gemeinsamen Fixture anschließend sechs bestehende Enginefälle und drei Web-Sprachgruppen frisch grün geprüft, zusätzlich zu den zwei neuen nativen Minimalfällen und dem tatsächlichen Server-Beobachter-Proof.

**CHR-06b.3 – nativer und Shared-Vertrag abgenommen.** Der vorhandene Owner erzeugt geschlossene Phasenbelege über den bestehenden Outputkontext und Sammler. Die nachstehende Beschreibung führt die tatsächlichen Zuständigkeiten und Grenzen. Die bisherige Webdarstellung bleibt unverändert; der native Beleg übernimmt noch keine Web-Darstellungshoheit.

**Erzeugter Vertrag:** `revealedStackInstall` trägt ausschließlich die geschlossene Phase `opened`, `offered`, `trash_prevention`, `memory`, `installed` oder `empty` am bestehenden dynamischen `originStateVersion/startId/step`-Vertrag. Die Öffnung reserviert ihren Slot im tatsächlichen `ChronicleOutputContext`. Der bestehende Choice-Quellenstring, die Quellen-/Programm-/Runbindung und die tatsächliche Once-per-run-Nutzung führen weiter die Mechanik. Nur die Präsentationskoordinate in der aktuellen bzw. geparkten Choice ist hashneutral. Schutz und MU prüfen die gebundene Wahl sowie tatsächliche zulässige physische Ziele vor Auswahlverbrauch/Zahlung/Trash; die Angebotssuche erhält davor eine strukturierte Ablehnungsgrenze. Ein synchroner Installationsabschluss meldet nur den Abschluss. Die öffentliche Shared-Lesefunktion bindet Phase, Actor, Quelle, vorgezeigte Karten/Programmzahl, gewähltes Programm, echten Poolpreis, Schutz-/Backup-Fakten und Mischung; vollständige erhaltene Quellen brauchen einen tatsächlichen Schutz-/Ersetzungsbeleg. Bei wiederholter MU-Fortsetzung bleiben die bereits belegten Folgen getrennt. Die Hauptquittung beansprucht nur ihren Ereignisslot, nicht unabhängige `resolvedEffects` wie Cloaks 3 Bit. Unvollständige oder widersprüchliche Belege ergeben keinen kontinuierlichen Claim; gültige lokale Originalquittungen bleiben erhalten. Web-Laufzeit/Darstellung unverändert: der bestehende ResultList-Owner übernimmt diese noch nicht unterstützte Receipt-Familie vollständig nicht. Die Typgrenze des bisherigen Fensterlesers benennt ausschließlich dessen tatsächlich unterstützte Fensterarten, statt jede künftige Receipt-Variante als Kreditfenster zu behandeln. Sichtbarer Anschluss und Modusrückbau sind nicht Teil dieses Pakets.

Ein expliziter öffentlicher Negativbeleg `programFound:false` darf ab positiver Auswahl-/Schutz-/MU-/Installationsphase keinen gültigen Beleg oder kontinuierlichen Ablauf begründen. Die lokale Codex-Gegenprobe war in drei Schutzvarianten vor der Korrektur rot; die gemeinsame Lesergrenze verwirft den Widerspruch jetzt. Zulässige eröffnete Nullsuche und ihr späterer Korp-Nullabschluss bleiben erhalten.

**Sichtbarer Anschluss (CHR-06b.4 N1) abgenommen.** Derselbe Shared-Leser/Sammler und dieselbe ResultList führen die tatsächlichen öffentlichen Phasen. Eigene Alttexte und der frühe Paarweg treten nur für den neuen nativen Besitz zurück; gültige lokale Originalfakten und unabhängige Folgen bleiben. Quelle, Disposition und Aktionsmarke sind einmalig. Die lokale Abnahme umfasst 18 Webfälle einschließlich sechs gegen A roter Gegenproben, drei gemeinsame Claim-/Konfliktfälle und I18n 5956/3/74; tatsächliche öffentliche Replay-Panels und unabhängig erwartete geordnete Ergebniszeilen sind enthalten. Native/Shared-Nachweise gelten über unveränderte Quellbäume weiter. Kein Browser-/Gesamtnachweis.

**CHR-06b.5 – Restzuordnung der drei ausgewählten Grenzen.** Geprüfte Basis `d23945a257198df22df966a7d93bd06e639d4fe4`, Baum `425826043368eabdebc4d90fd97c24bb48e53ca7`. W = `apps/web/features/chronicle/model`, E = `packages/engine/src/game`, S = `packages/shared/src`, C = `packages/cards/src/specs`. Die tatsächliche Reihenfolge der Detailbesitzer führt `W/event-detail.ts` (u. a. revealedStackInstallationDetail vor programInstallationMemoryDetail und stackAndHeapSearchDetail, danach exposeDetail, revealedReorderAndInstallationDetail); `W/chronicle-choice-progress.ts` (Aufruf bei Zeile 250) ruft `W/resolved-choices.ts::projectResolvedChoice` auf; dieser verwendet projectSearch nur unter dessen Actor-/Clean-Grenzen. `projectSearch` enthält am geprüften Stand **keinen Look-Zweig mehr**: nach Claim-Ausschluss ausschließlich Stack-/Heap→Grip mit derselben Quelle, Zone, maximal einem Fund und konkreter Reveal-/Shuffle-Quittung. Die folgenden Zuordnungen sind statische aktuelle Quellnachweise, keine neue native Abnahme.

| Zweig / Status | Nativer Besitzer, Fähigkeit, öffentliche Fakten und verbleibende Grenze |
| --- | --- |
| `projectSearch` und `stackAndHeapSearchDetail`: p3_37 Stack-/Heap-Suche mit Einzel-/Mehrfachfund, Cyberpunk, Resource, Hardware, öffentliche/private Auflösung, Start | Migriert. `E/hidden-zone/search-choice-activations.ts::startSearchStackToGripActivation/startSearchTrashToGripActivation`, `search-choice-handlers.ts::handleCardImplementationSearchToGripChoice` (Source/Filter, optional/pflichtig, Auswahl/Mischen und ggf. installFoundCard), `applyResolvedSearchToGripMoves`, Slot 7 / Shared `revealedSearchInstall`. Nur tatsächliche öffentliche Definitionen oder private Fundzahl, Preis und Mischen. Profile und Nachweise 05c.1/06a.1–6 oben; der alte Paarweg wird auch bei beschädigtem Marker ausgeschlossen, Detailtexte bleiben für unbeanspruchte Altquittungen. Kein neuer Parametersatz aus Cyberpunk-/Territory-Sondertext ableiten. |
| `stackAndHeapSearchDetail`: Heap-Rücknahme und unmittelbare gehostete Programmrücknahme | CHR-06b.15 N1 verbindet beide aktuellen atomaren Rücknahmen im gemeinsamen Ergebnisweg; Ersatz für die lokal nicht abgenommene erste Lieferung, lokale N1-Codex-Abnahme offen: Junkyard BBS (C/originalset-v1/onr_v1_165_junkyard-bbs), `E/hidden-zone/arrange-choice-handlers.ts::moveTopTrashToGripForCardImplementation`, und Microtech Backup Drive (C/onr_v1_131_microtech-backup-drive), `moveTopHostedProgramToGripForCardImplementation`. Beide führen die tatsächliche Topinstanz unmittelbar nach Grip; Quellzone heap/hosted_on_source als Parameter desselben Ergebnisses. Vorhandene Kosten-/Mutationsowner bleiben zuständig, keine Suchauswahl oder neue Hostingmechanik. |
| `stackAndHeapSearchDetail` search_stack / v1911_short_circuit_search; `revealedReorderAndInstallationDetail` v1911_aujourdoui_top5 | Alttexte noch im Detailbesitzer. Heutige Short Circuit und Aujourd'Oui CardSpecs (C/originalset-v1/onr_v1_177 und onr_v1_151) verwenden search_stack_to_grip bzw. look_top_stack_take_matching, gemeinsame aktuelle Besitzer und oben nachgewiesene Receipt-Profile. Historische `HIDDEN_ZONE_SEARCH_CHOICES` (v098/v1911/v1912.search_stack, v1911.search_stack_card, runner.stack_search_to_grip, v1911.aujourdoui_top5) bleiben tatsächlich registriert, Handler erzeugen search_stack/runner_stack_search_to_grip bzw. v1911_aujourdoui_top5; alte Top-5-Auflösung prüft Programmauswahl, zahlt je Fund, bewegt und mischt. Startfunktionen sind noch Bootstrap-Abhängigkeit, kein heutiger Aufrufer aus den genannten CardSpecs nachgewiesen; v1911_short_circuit_search ist nur ein verbleibender Text-/Economy-Zweig, kein belegter aktueller Emittent. Offene importierte Choices/Alt-Ereignisse nicht als unerreichbar behandeln. Rückbau nur nach gesonderter Freigabe und Klärung unterstützter Altstände. |
| `revealedReorderAndInstallationDetail` und `revealedStackInstallationDetail` Mystery Box / revealedStackInstallStatus | Migriert 06b.4 N1. Native `startLookTopStackShowToCorpThenInstallMatchingActivation` / `handleLookTopStackShowInstallChoice` / öffentliche Installation und MU-/Trashschutzfortsetzung. Shared `revealedStackInstall` und ResultList übernehmen Phasen, Quelle, öffentlich gezeigte Karten, tatsächliche Installation/Null, Mischen und Quellendisposition. Schutz-/MU-Zusatz im card-movement-Zweig ist unabhängige lokale Folge, kein entfernbarer Zweitowner; unbeanspruchte Alttexte keine neue Abnahme. `programInstallationMemoryDetail` unterdrückt nur den bereits übernommenen Installationsschritt. |
| `exposeDetail` single review/finish | Bereits vorhandener gemeinsamer **exposure**-Beleg, nicht bloß Sonderfall eines Credit-Withdrawals. `E/engine-runtime-internal/corp-zone-runtime-hosts.ts::exposeInstalledCorpCardForImplementation` erzeugt Slot expose, `startExposeInstalledCorpCardReviewChoice` / `resolveExposeInstalledCorpCardsChoice` und Prävention reportExposure; C u. a. Mouse/SeeYa/Arc Lamp (expose_installed_card). S/chronicle-receipt.ts prüft Phase, Quelle, echte Position und genau die zulässige öffentliche Definition; W/result-list.ts beansprucht diese skalaren Fakten und rendert review/prevented/closed; keine zweite Einzelchronik entwickeln. Scope-Fort-Batches benutzen ausdrücklich keinen solchen Cursor pro Element. |
| `exposeDetail` multi_expose_installed_corp_cards / expose_installed_cards_single_fort | Aktiv, gewöhnliches Profil in CHR-06b.6 einschließlich enger Claim-Korrektur lokal unabhängig abgenommen; Fortvorwahl ist in CHR-06b.7 als enger Parameteranschluss lokal unabhängig abgenommen. `E/card-implementation/hidden-zone-runtime-deps.ts::startExposeInstalledCorpCardsChoice` → `corp-zone-runtime-hosts.ts::start/resolveExposeInstalledCorpCardsChoice`, C Hunt Club BBS (onr_v1_091: 0–3, beliebige installierte verdeckte Karten) und ICE and Data Special Report (onr_proteus_111: 0–5, einzelnes Fort, vorher private Fortwahl/Verzicht). Tatsächliche ausgewählte Anzahl, öffentliche Definitionen plus zugeordnete Server-/Positionsfakten (`E/mechanics/installed-corp-exposure.ts::installedCorpExposureBindings`, `public-hidden-zone-context.ts`: exposedServerIds/exposedPositionKeys und Label); ungewählte Optionen bleiben privat. Vor CHR-06b.6 las exposeDetail:176–188 die Menge und positionalen Titel/Labels in einem Einzeltext. Gewöhnliche Wahl mit nativen Claims wird jetzt über denselben Exposure-Receipt und ResultList dargestellt; auch Einzel-Fort mit aktuellen nativen Claims verwendet in CHR-06b.7 denselben Weg; alte unbeanspruchte Texte bleiben, skalares Einzelreview unverändert. Separater alter startMultiExposeInstalledCorpCardsChoice/Resolve-Eintrag hat eigene Choice-Registrierung, keine aktuelle CardSpec-Zuordnung behauptet. |
| `exposeDetail` schematics_search_engine_expose_installed_cards_review/finish | CHR-06b.8 N1: vorhandene Fähigkeit `hq_access_expose_all_installed_corp_cards` am tatsächlichen HQ-Breach (auch R&D→HQ-Pile-Shunt); keine Play-/Zielwahl. `E/access/access-breach-lifecycle.ts` meldet native geordnete eigene Ziele und vereinigte öffentliche Beobachtungen an den bestehenden Exposure-Cursor/OutputContext; `corp-zone-runtime-hosts.ts::resolveExposeInstalledCorpCardsChoice` prüft die exakte aktuelle native Quelle, Zielreihenfolge, Run/Breach/Choice/Version, das beim tatsächlichen Reviewbeginn gespeicherte Fort-/Pile-Paar und wirklichen done-Abschluss vor Verbrauch. Keine Rekonstruktion aus aktuellem Breach oder History. Gemeinsamer Shared-Leser und bestehende ResultList/Formatter/Panel/Claims führen Quelle und echtes Ergebnis einmal, reine Bestätigung ohne neue Offenlegung. Vorher schon vorhandene, nicht vom Owner erfasste Positionen werden neutral ausgewiesen. Ohne Quelle/Ziele keine native Quittung, ohne Review kein Abschluss. Alte direkte Nicht-Breach-Access-Familie bleibt außerhalb. N1 lokal unabhängig abgenommen; exakter nativer Ownerfehler und vollständiger Rückgabestate sowie sichtbare geordnete Listen/Run-Überschrift/Marke belegt. |
| Scope-Expose (ein gemeinsamer Batch) | CHR-06b.10 bindet beide CardSpec-Parameterprofile `all_ice_single_fort` und `one_card_each_of_distinct_forts` am tatsächlichen on_play-/Choice-Owner an denselben bestehenden Exposure-Cursor/OutputContext, Shared-Leser/Sammler und ResultList/Formatter/Panel/Claims. Ursprüngliche Slots, Source/Turn/Action/Version und wirkliche Präventionsreaktionen gebunden; echte neue öffentliche Positionen und tatsächlicher Null-/Reviewabschluss. N1 lokal unabhängig abgenommen einschließlich tatsächlicher Heap-Grant-Quelle, phasengültiger Spiegel, vollständiger Fehlerpfadmatrix und unabhängiger Aktionsordinale; B9 war reine Vorbereitung. |
| `programInstallationMemoryDetail`: search_stack mit install_program, self_modifying_code_install_program, hidden_stack_program_install, sneak_preview_install_program | Alt-Installationsbeschreibungen, keine neue Suchfamilie. Der direkte Stack→Rig-Pfad hat heutigen Besitzer `startSearchStackInstallActivation` und `handleSearchStackInstallChoice` (p3_38_search_stack_install), C Self-Modifying Code und Airport Locker jeweils mit `installCost: normal`, zusätzlicher gebundener Zwei-Credit-Reservepfad aus `E/choices/runner-uninstall-for-stack-install.ts` (Recombinant Source Code). Tatsächliche Auswahl, offener MU-/Zielschritt, Zahlung/Reserve und erst bei Erfolg öffentliche Definition, Mischen; nicht derselbe Stack→Grip→Installationsgrant wie 05c. Der aktuelle p3_38-Marker wird am gemeinsamen Direct-Stack-Receipt gelesen, nicht über historische Namen. Die allgemeine Aktions-/Installationsdarstellung bleibt; `W/event-supplements.ts` meldet die alte Reservefolge nur außerhalb des übernommenen aktuellen Direct-Stack-Primärpfads, `programMemoryStep` liest allgemeine MU-Schritte. CHR-06b.12 bindet den aktuellen p3_38-Pfad an einen nativen direkten Stack→Rig-Receipt mit privater Quellen-, Turn-, Aktions-, Versions-, MU-/Ziel-/Preis- und Reservebindung. Alle drei aktiven Starts verwenden denselben Cursor und denselben Shared-/ResultList-Anschluss; RSC gibt seine tatsächliche Grip- oder Heap-Grant-Herkunft bereits an der Vorstufe weiter. Echte Zahlung, Quelltrash, Deinstallationen, MU-Trash, Installationsposition und Reservefolge bleiben getrennt. Nur tatsächliche Installation veröffentlicht die gewählte Definition, Nichterfolg bleibt privat. N1 schließt die native free-Umkodierung auch ohne Präsentationsmarker, kanonisiert nur den tatsächlich redundanten gültigen Cursor im Regelhash und bindet die zulässigen Profile/Phasen und eigenen Spiegel. Tatsächlicher Preis, Reserve und zurückgegebene Programmdefinitionen mit Mischen werden durch den lokalen Beleg desselben Owners auch bei einem anderen beschädigten Primärteil unabhängig geprüft. N1 lokal unabhängig abgenommen; gezielte Native-/Web-/Gegenproben und strikte Roots bestanden, Zusammenführung mit main325d8a99 samt betroffenen Native-/Sicht-/Webpfaden und ursprünglichen Gegenproben gezielt geprüft; die genannten Alt-Literale sind nicht der aktuelle p3_38-Pfad. `v1911.hidden_stack_program_install` und runner.program_free_memory bleiben registriert (paid handler, `search-install-intents.ts::buildPaidStackProgramInstall*Payload`, public reveal, Erfolg/abgelehnt/MU); startHiddenStackProgramInstallActivation nur ungenutzte Host-Abhängigkeit gefunden, kein aktueller Kartenstart erwiesen. Klassifizierung als offener Alt-/Importzweig, keine Löschung. Das typisierte `free` hat keinen aktuellen direkten CardSpec-Start; die drei realen Starts konvergieren im selben p3_38-Fortsetzungsowner (CHR-06b.12). |
| `programInstallationMemoryDetail`: p3_38_stack_or_trash_program_install / temporary_program_install / temporary_program_install_end_turn_return; `stackAndHeapSearchDetail`: sneak_preview_choose_source | CHR-06b.13 N2 lokal unabhängig abgenommen und integriert: Sneak Preview, C/onr_v1_110, choose_stack_or_trash_program_install, gratis, Stack mischen, Rückgabe am Zugende. `startStackOrTrashProgramInstallActivation` → private Quellenwahl `handleTemporaryProgramInstallSourceChoice` → `handleTemporaryProgramInstallChoice` / `resolveTemporaryProgramSearchInstallIntent`; MU über hidden-search continuation, tatsächliche Installation/Definition und Stack-Vorzeigen, Heap-Herkunft ohne fingiertes Vorzeigen; `post-install-side-effects.ts`, `E/engine-runtime-internal/turn-end-runtime-resolvers.ts` meldet reale Rückgabe/ggf. Hosted-Trash. Alttexte sneak_preview_* nicht heutige emittierte Literale; alte v1911.temporary... Choice-Registrierung bleibt. Gemeinsamer nativer/Shared-/ResultList-Anschluss mit eigenständigem Rückgabeergebnis und geprüfter aktueller Herkunft; siehe CHR-06b.13 N2 und Messung. Kein Teil 06b.4. |
| `corpHiddenZoneMovementDetail`: v1922_corp_archives_to_hq | CHR-06b.14 (P2) gemeinsamer Produktanschluss, lokal unabhängig abgenommen: aktiver Korp-Archives→HQ Owner `E/hidden-zone/nonsearch-choice-handlers.ts::startCorpArchivesToHqChoice` und Auflösung, corp_archives_to_hq (u. a. Reclamation Project, Off-Site Backups, Golden Master Security, Department of Plausible Deniability). Öffentlich tatsächliche Bewegungsmenge (movedCount), Definitionen und Reveal-Menge nur bei revealToRunner, inkl. Null; privater Zweig darf keine Identität oder Kandidaten verraten. Reclamation-Detail nur mit archivesRevealCount; eigener Bewegungsowner, kein Stack-/Heap-Suchprofil. |
| `upgradeAndScoreBuildDetail`: upgrade_exchange | Aktiver R&D-Suchanschluss an Installations-/Rez-Sequenz: C/mw_c63 Replacement by Parts List, exchange_rezzed_upgrade_from_rd; `E/install/corp-upgrade-exchange.ts::startUpgradeExchange/resolveUpgradeExchange/resumeUpgradeExchange`. Predecessor, Fort, tatsächlicher Poolpreis, Verzicht oder tatsächliche Replacement-Definition/Rez; `public-hidden-zone-context.ts` übernimmt nur belegte öffentliche Installationsfakten. Verdeckte Suchoptionen nicht Teil der Ergebnisliste. Eigener Korp-Fort-Owner; nicht den übrigen Score-/Installationszweig ausweiten. |
| `securityPurgeDetail` | CHR-06b.11: vorhandene Fähigkeit `reveal_top_rd_install_and_rez_ice_trash_rest` am tatsächlichen Score- und Choice-Owner `E/corp/scored-agenda/agenda-purge-install-target-sequence.ts`, mit nativer öffentlicher Vorlage, Runner-Review, Pflichtziel-/Rez-Variantenwahl und wirklichem Install-/Rez-/Trashabschluss. Eigener fachlicher `agendaPurge`-Beleg im gemeinsamen Cursor, Shared-Leser/Sammler und ResultList/Formatter/Panel/Claims; keine per-ICE Folge. Echte Score-/Reaktions- und Zusatzkostenfolge erhalten, auch bei Installationsunterbrechung. Unbeanspruchte alte Einzeltexte bleiben; kein Rückbau. Eigenständige Agenda-/Installationsfolge, nicht mit öffentlicher Stackvorlage gleichsetzen. Lokal unabhängig abgenommen; tatsächliche Zusatzkosten, verzögerte Reaktion und Installationsunterbrechung sowie sichtbare Sprach-/Sicht-/Modusmatrix geprüft. |
| Abgrenzung | `shuffle_source_into_corp_rd` ist reale Quellbewegung (Bel Digmo/Stereogram Antibody, encounter-trace-movement-effects/access-effect-execution, corp-zone-runtime-hosts), keine Suche/Vorlage. `heapInstallationAndProgramSwapDetail` (Afterimage, install_faceup_heap_program, tatsächliche öffentliche installCostPaid/Definition), reguläre Installation/MU, Ice-Position, Fortrebuild, HQ-Retention, Grip-/HQ-Mischen, Swap, Ressourcen-Trash und allgemeine Zonenwechsel bleiben eigene Familien. Keine Inventur oder Rückbau dieser übrigen Zweige. |

**CHR-06b.6 – gewöhnliche gewählte öffentliche Mehrfachaufdeckung (lokal unabhängig abgenommen).** Basis `c068090a15f538bab39531368c9e77fd72d79886`. Nur das on_play-Profil `expose_installed_cards`, gewählte installierte Korp-Karten ohne Fortvorwahl und mit öffentlichen Ergebnissen. Gemeinsames `ordinaryChosenExposureProfile` bindet die Fähigkeit an den tatsächlichen Play-Zahlungsowner sowie native Eröffnung/Fortsetzung; die aktuelle Parameterprobe 0–3 ist kein Karten-/Mengen-Selektor. Bei fehlenden legalen verdeckten Zielen wird die Aktion nicht angeboten (kein künstlicher Sofortabschluss); zulässige leere Auswahl schließt wirklich ab. Der vorhandene `exposureChronicle`-Cursor auf der gebundenen Choice ist presentation-only und wird ausschließlich für diese Choice aus dem mechanischen Hash ausgeblendet. Phase selection (step 0) trägt den realen Play-Poolpreis; selected (step 1) trägt die geordnete öffentliche Definition-/Fort-/Bereich-/Positionsmenge aus den tatsächlich ausgewählten Karten. Gleiche Definitionen an unterschiedlichen Positionen bleiben getrennte Ergebnisse. Der Shared-Leser fordert tatsächliche Quelle, Actor, Aktionsart, Herkunft, Phase und gleiche Flat-Mengen/Positionen; keine vorzeitigen Targetfakten beim privaten Beginn, kein Rohinstanzwert in den typisierten Zieltuples. Skalares exposure einschließlich Messung, Prävention, Review und Reaktionspreis bleibt unverändert. Web verwendet denselben Shared-Sammler, ResultList und Direktformatter, dieselben Positionsbausteine sowie die tatsächliche lokale Aktionsmarke. Nur native gewählte Claims/ihre gleichen Spiegel werden übernommen oder bei fehlender/ungültiger notwendiger Bindung diagnostiziert; historische unbeanspruchte Einzelquittungen, unabhängige Effekte und echte lokale bezahlte Aktionen bleiben sichtbar. Fehlender Anfang darf nicht den vorherigen Preis erfinden. Auf diesem Stand waren Fortvorwahl/einzelfort, Scope-Präventionsbatches, Schematics/Breach, Security Purge und direkte Installationsketten ausdrücklich noch nicht migriert. Die lokale Korrektur erkennt verbleibende native Quellenmarker zusammen mit der gewöhnlichen Aktion auch bei fehlender Phase/Ablaufteil als beschädigten aktuellen Beleg; direkte und Panel-Gegenprobe zuvor zweimal rot, danach grün. Ungebundene Alt-, Skalar- und Fortfälle bleiben abgegrenzt. Aktuelle gezielte Prüfungen in Messung.md; kein Rückbau.

**CHR-06b.7 – Fortvorwahl als Parameter desselben Exposure-Belegs (lokal unabhängig abgenommen).** Basis `3c4d586df93dabec931433eb396eab0a73dc454c`. Derselbe Fähigkeitserkenner (`chosenExposureProfile`), Play-Zahlungsowner, Cursor/Shared-Beleg, Sammler und ResultList führen native Fortvorwahl, echten Übergang zur Zielwahl, tatsächlichen Abschluss oder Verzicht. Fort_none liefert nativ Anzahl null ohne Fort, echte Fortwahl mit null Zielen enthält dagegen das bereits öffentlich projizierte Fort. Öffentliche Definition-/Positionspaare unverändert in ihrer Reihenfolge, keinen privaten Kandidaten spiegeln. Die tatsächliche Quellinstanz ist in beiden Choices als vorhandenes natives Quellenfeld unabhängig vom Quellenstring gebunden; ein alter gleichartiger Heap-Quellentausch wird abgelehnt. Exakt gleiche Quellen-Spiegel bleiben im Hash über die vollständige bestehende Quellenbindung mechanisch vertreten; widersprüchliche Spiegel sind hashwirksam. Alte bereits offene Zustände ohne neue Herkunft sind nicht ausführbar. Keine Änderung der Actor-Sicht. Aktuelle Marker diagnostizieren auch ohne Phase/Teil; tatsächliche lokale Klicks bleiben beim Entfernen ihrer Darstellungsspiegel sichtbar. Andere Profile, alte unbeanspruchte Einzel-Fort-Meldungen und skalare Fälle nicht pauschal beansprucht. Keine Folgefamilie; Messung und gezielte Prüfungen in Messung.md.


**CHR-06b.9 – historische Ausgangszuordnung vor B10, Vorbereitung ohne Produktänderung.** Basis `f3b1b87369`. Die aktiven CM-CardSpecs binden über die deklarierte on_play-Fähigkeit die zwei Parameterprofile desselben Owners, nicht eine Karte oder eine Titel-/Mengenerkennung. `card-implementation-runtime-legality.ts` behandelt beide Scope-Werte mit vorhandenem Fortbestand; der Kartenbedingungen-Owner fordert beim Distinct-Profil zusätzlich den tatsächlichen erfolgreichen Archiv-Run dieses Runner-Zugs. `card-implementation-runtime-onplay.ts::startExposeInstalledCards` reicht min/max/scope und tatsächliche Quellinstanz/-definition an `corp-zone-runtime-hosts.ts::startExposeInstalledCorpCardsChoice` weiter. Der native Ausspielowner play-card-execution.ts prüft den LegalAction-Preis gegen fixedPlayCostCredits, zahlt die reale Aktion und die Credits über spendRunnerEventCredits (zulässige gebundene Hosted-Finanzierung) bzw. den Pool; gedruckt 1/2 Credits sind nicht grundsätzlich identisch mit Poolanteil; Eröffnung, Auswahl, Präventionsantwort und Reviewabschluss dürfen nicht je als erneutes Ausspielen zählen.

| Gemeinsamer Verlauf | Tatsächlicher Owner und heutige Bindung bzw. Grenze |
|---|---|
| Fortwahl (`all_ice_single_fort`, gedruckt 1 Credit) | `scoped_exposure.choose_ice_fort`, private Runner-Choice mit Quellinstanz/-definition und aktueller Version; alle vorhandenen Forts einschließlich ohne ICE als Optionen mit Anzahl, min/max der CardSpec 0/0 sind keine Zielzahl. Auswahl verlangt genau ein angebotenes Fort, aktuelle Version, Runner, Quelle im Heap, keinen parallelen Batch. Erst dann bildet sie in Fortreihenfolge die tatsächlichen ICE-Instanzen und Positionspaare. Kein am Start gespeicherter Slotbestand/Turn-/Cursorbeleg oder vollständige unabhängige Quellenherkunft. |
| Positionswahl (`one_card_each_of_distinct_forts`, gedruckt 2 Credits) | `scoped_exposure.choose_one_per_fort`, 0–5 verschiedene Forts, private Runner-Choice mit `scopedExposureTargets` (Turnserial, Option, Instanz, Fort, Bereich, Index). Nur installierte noch verdeckte Ziele (ICE und Root), erneute Archiv-/Turn-/Versions-, Heap-/Quellen- und Optionsprüfung, keine duplizierten IDs/Forts; Positions- und Verdecktheitsprüfung vor Batch. Ohne Kandidaten Abschlussmarker mit Anzahl 0 bereits beim Ausspielen, keine Choice/Review. Leere legale Wahl ist ein tatsächlicher Nullabschluss, kein erfundener späterer done. Distinct-Profil hier nur aus Quelle zugeordnet, nicht nativ durchgespielt. |
| Gemeinsamer Batch | `pendingScopedExposure` (Shared game-state.ts): sourceCardId/sourceDefinitionId, geordnete remaining-Tupel, current und revealed als private Instanzen. `advanceScopedExposure` prüft Quellendefinition, entnimmt dann per shift den nächsten Eintrag und prüft dessen tatsächliche Fort-/Bereich-/Indexlage vor der Aufdeckung; applyAction verwirft bei Fehler die Arbeitskopie; bereits gerezzte, offene oder öffentlich bekannte Ziele werden übersprungen (keine neue Exposition). Kein vollständiges Scope-/Origin-/Turn-/Versions-/Aktionspreis-Receipt im Batch (der ursprüngliche Profile-Parameter fehlt, any_installed ist nur der skalare Zielbereich); current und revealed halten nicht jeweils den vollständigen Positionsbeleg. |
| Reaktion und tatsächliche neue Aufdeckung | `exposeInstalledCorpCardForImplementation` verwendet dieselbe vorhandene Ziel-/Prevention-Mechanik; bei Scope ausdrücklich **kein skalarer exposureChronicle-Cursor je Ziel**. `corp.expose_prevention` kodiert Quelle/Definition, Ziel und skalaren Scope; Choice-Version steht separat im ChoiceRequest. Der Reaktionsresolver selbst bindet nicht unabhängig die ursprüngliche Source-Version bzw. Position vor pass/use; tatsächliche offene Korp-Option: pass führt zur neuen Aufdeckung, gegebenenfalls echter Sonder-Rez mit Preis und erneuter Reaktionswahl, use bezahlt den tatsächlichen Präventionspreis und setzt kein Reveal für dieses Ziel. `startExposeInstalledCorpCardReviewChoice` sammelt bei pass/neuer Aufdeckung nur die Instanz in revealed und beendet current; die Karte wird nicht gerezzt/umgedreht. `resolveExposePreventionChoice` setzt bei use only current zurück und setzt den Batch fort, kein zweiter Sammler. Die Reaktionskosten sind tatsächliche unabhängige Korp-Mutationen, nicht der Runner-Spielpreis. Im heutigen Flat-Payload kann advanceScopedExposure die Reaktionsquelle beim nächsten Öffnen oder finalen Ergebnis überschreiben; der typisierte skalare reportExposure entfällt bewusst, also gibt es hierfür noch keinen getrennten Scope-Reaktionsbeleg. |
| Gesammelte öffentliche Ergebnisse, Review / tatsächlicher Nullabschluss | Nach leerem remaining entfernt advanceScopedExposure den Batch und schreibt `scoped_fort_exposure`, `scopedFortExposureResolved`, `revealedCount`, bei positivem Ergebnis die geordneten Definitionen und `installedCorpExposureBindings` (Fort/Bereich/Index); doppelte Definitionen an unterschiedlichen Positionen sind eigene Ergebnisse. Leeres Fort, ausschließlich bekannte/übersprungene oder komplett verhinderte Ziele führen zu 0 und keiner Review. Nur positive Liste öffnet `p3_36.expose_installed_cards_review` mit Instanzliste, Quelle und aktueller Version; Runner sieht in deren Review die tatsächlich aufgedeckten Positionen, keine ungewählten Identitäten. Echter done schließt die Review, ohne erneute Offenlegung. Der gemeinsame Reviewzweig benutzt heute auch für Scope den Schematics-Finishmarker; die HQ-Breach-Prüfung greift nur bei dessen gebundener Fortsetzung. Scope prüft vorhandene Instanzen/Quelle/Definition/done, hat aber noch keinen eigenen vollständigen Ursprungs-/Scope-/Slot-/Cursorbeleg. Gleichartiger Abschlussmarker allein ist keine HQ-Herkunft. |

Der tatsächliche Ausgabeweg bleibt `events/public-hidden-zone-context.ts` (allgemeine Flat-Fakten) und insbesondere `events/public-card-ability-context.ts` Z.248–254, das scopedFortExposureResolved, scopedFortExposureSourceDefinitionId, scopedFortExposureCount und die tatsächlichen Positionslisten veröffentlicht. Web `event-supplements.ts` Z.367 zeigt Quelle/Menge als scopedFortExposure-Zusatz, `projection.ts` Z.268 erkennt ihn als kompaktes Ergebnis; keine eigene Primärbindung für Scope. `public-hosted-credit-withdrawal-context.ts::publicBoundContinuationContext` trägt den typisierten Exposure-Output der bereits migrierten Profile, noch nicht Scope. Shared `chronicle-sequence.ts` (ExposureReceipt/ExposureTarget), `chronicle-receipt.ts::readChosenExposureReceipt` und der bestehende Sammler führen die anderen Exposure-Phasen, noch nicht Scope. Web `result-list.ts::hasChosenExposureClaim/chosenExposurePart`, gemeinsame Formatter/Panel/Claims lesen diese vorhandenen Teile; der alte direkte Reveal-/Reviewweg (`event-details/search-reveal.ts`) kennt den gemeinsamen Finishmarker, keine automatische Scope-Übernahme. Geordnete Positionen kommen aus echten nativen Bindings, nie durch Titel, Label, Saldo oder Rohinstanzen rekonstruiert.

**Damals festgelegter produktiver Anschluss:** Den einen Scope-Batch an den bereits vorhandenen gemeinsamen Exposure-Cursor und dessen OutputContext binden: tatsächliche bezahlte Eröffnung, Scope/Turn/Origin und aktuelle Auswahl-/Positionsfortsetzung, geordnete neue Aufdeckungen und tatsächlich verhinderte/übersprungene Ziele fachlich trennen, aktuelle Reaktionsquelle/Kosten separat erhalten, Null-/Review-/done-Phasen nur wenn wirklich erzeugt. Die bisher fehlende vollständige native Herkunft, Positions- und Versionsbindung muss vor der Mutation am bestehenden Owner geschlossen werden; kein Historyscan, zweiter Cursor je Ziel, Kartenzweig oder neuer Sammler. Dann in derselben produktiven Einheit Shared-Leser/Sampler und vorhandene ResultList/Formatter/Panel/Claims mit passenden, gebundenen Phasen anschließen, ohne eigenständige lokale Aktionsmarken/Folgen zu verlieren oder fremde Schematics-Claims zu übernehmen. Private remaining/current/ungewählte IDs bleiben privat; keine neue Öffentlichkeit aus bloß vorhandenen Daten. Keine isolierte native Vorabaktivierung.

**Native Minimalverläufe für den Folgeanschluss (lokal unabhängig abgenommen):** Die vorhandene Fixture `tests/chrysalid-matrix/what-you-dont-know/fixture.ts::scopedExposureMinimal` verwendet dieselbe reale CardSpec-Fähigkeit und die vorhandenen nativen LegalActions-/PlayerActions-Helfer. In `engine.test.ts` werden zwei tatsächliche Folgen mit zwei ICE gleicher Definition an Position 0/1 geprüft: ohne Prävention beide in der gesammelten Review, mit echter rezzter Präventionsquelle ein Credit Korp und nur Position 1 neu aufgedeckt. Öffnung kostet einmal 1 Runner-Credit und Aktion, die nachfolgenden aktuellen Choice-Antworten keine weitere Runner-Aktion; echte Review und done, vollständige öffentliche Definition-/Fort-/Bereich-/Positionsquittung, beide Spielersichten und aus replay.state projizierte Ereignisse stimmen überein. Je Fall kontrollierter ungewählter verdeckter Twin im anderen Fort; gleiche öffentlichen Ereignisse, aber unterschiedliche legitime Korp-Eigensicht. Der bestehende Leer-/bereits-bekannt-Fall bleibt grün. Die gezielte synthetische Fort-Option-Wert-Abweichung wird bei gültiger aktueller Choice-ID am tatsächlichen Owner atomar mit unverändertem result.state abgelehnt. Keine neue Scope-Receipt-, Web-, Beobachter-, Browser- oder Undo-Abnahme; echte native Distinct-Fort-Fortsetzung erst im gemeinsamen Folgeanschluss erneut abnehmen.



**Nächster gemeinsamer Inspektionsanschluss (CHR-06b.1).** Der geprüfte
Bestand nach `4d67b4a4b8` umfasst genau die vier vorstehenden CardSpecs.
`on_play` ist ein unterstützter synthetischer Parameterpfad in
`stack-inspection-parameters.native.test.ts`, keine fünfte aktuelle
Karte. Die native Installation öffnet denselben Owner direkt, durch ein
Ereignis oder bei Shell Traders; `paid` und `turn_start` sind bereits
mechanisch vorhandene Testpfade. Aktivierungen bei leerem Stack bleiben
nach aktueller Legalität unzulässig; den zulässigen direkten Leerabschluss
über die Installation prüfen.

Der unabhängige Zuschnittreview `chr066_design_review` bestätigt einen
eigenen typisierten Belegplatz des bestehenden Inspektionsowners im selben
Shared-Sammler und derselben Ergebnisliste. Im selben Ereignis kann Slot 7
die Suchinstallation eines Picos abschließen und die Inspektion beginnen.
Ein zweiter Gruppierer oder eine zweite Suchimplementierung ist dafür
nicht erforderlich. Die unabhängige Transportgegenprüfung bestätigt,
dass Startnummern aus einem ausdrücklich weitergereichten, nur für diese
Transition bestehenden Outputkontext reserviert werden müssen. Frische
Kindcollector sehen frühere Geschwister nicht; ihr eigener Prefix reicht
nicht aus. Kein globaler Zähler, keine WeakMap und kein GameState-Tracker.
Der lokale Belegplatz muss zusätzlich die geprüfte Ablaufidentität tragen,
zum Beispiel `stackInspection:<originStateVersion>:<startId>`, und beim
Öffnungs-/Leerbeleg den tatsächlichen `effect:<effectId>` beanspruchen.
Native Reportcarrier bleiben außerhalb des öffentlichen Effekttyps und
werden im Ereignisbau ausdrücklich abgetrennt. Der kurzlebige Rootkontext und seine Checkpoint-/Projektionsoberfläche
und die Erzeugerweiterleitung sind abgenommen; die öffentlichen Belege und
ihr Shared-Leser sind mit b ebenfalls abgenommen. Quelle und kanonische Fähigkeit der Aktivierung
beziehungsweise echte `on_install`-Autorität mit Effektposition bleiben
aktuell mechanisch gebunden; es wird keine gewöhnliche Fähigkeits-ID für
Pico erfunden.

Öffnung, tatsächlicher Fund/Verzicht, Preis je Fund, Mischen oder vollständiger
Restordnungsabschluss sind gemeinsam umzusetzen. Automatische Ausgaben
ohne `LegalAction` verwenden den vorhandenen Effektkanal. Auch mehrere
automatische Leerabschlüsse in einer Transition müssen lokal unterscheidbar
bleiben; die Ein-Inspektion-Annahme ist nicht belegt. Private Top-/Restkarten
und Reihenfolge dürfen nicht veröffentlicht werden. Native Gegenproben
müssen die vier Profile, unabhängige Parameter, Stacklängen 0/1/2/4,
direkte/indirekte/automatische Installation, den gleichzeitigen Slot-7-
Abschluss, aktuelle Snapshotfortsetzung, Herkunftsablehnung und Twin
abdecken. DE/EN/FR, drei Sichten, Ausschnitte und unabhängige Folgen folgen
demselben Panelpfad. Diese Entscheidung ist ein geprüfter Zuschnitt,
keine vollständige Chronikabnahme.

Der erste Herkunftsschritt trägt die tatsächliche kanonische Fähigkeit
beziehungsweise on_install-Autorität mit Effektposition und unabhängigem
Profil über dieselben drei Runtime-Einstiege in die aktuelle Choice und
Restordnungswahl. Fehlende, veränderte oder zeitlich falsche Herkunft wird
vor deren Mutation abgewiesen. Vier reale Profile, vorhandene synthetische
Parameter, direkte/indirekte/automatische Installation, Journal-freie
Fortsetzungen und Replay sind eng nativ geprüft. Startreservierung und Kontextweiterleitung auch bei mehreren Leerstarts sind in a
abgenommen. Der öffentliche Belegkanal (b) ist ebenfalls abgenommen;
die gemeinsame Ergebnisliste und native Vier-Profil-Abnahme sind mit c ebenfalls nachgewiesen.

Die vorhandene Vorstufe `trash_grip_search_stack_to_grip_equal_count`
ist seit CHR-06a.5 ebenfalls im gemeinsamen Suchablauf. Native Proben in
`grip-trash-search-chronicle.test.ts` belegen tatsächliches Trashen,
Pflichtmenge bis zur Stackkapazität, beide direkten Nullabschlüsse,
echtes Zahlungsfenster, aktuelle Herkunft ohne Journal, Twin und Replay.
Die gleichnamige Webprobe belegt DE/EN/FR, drei Sichten und Modi,
Abschlussausschnitt und Schonung unabhängiger Folgen. Der geschlossene
Shared-Beleg erlaubt den direkten privaten Nullabschluss mit tatsächlicher
Zahlung und Trashmenge; positive Fortsetzungen müssen die eröffnete
Pflichtmenge erfüllen. Herkunfts- und Präsentationsverantwortung bleiben
beim bestehenden Owner, Cursor und Sammler. Die übrigen Grenzen der
Tabelle bleiben offen; keine vollständige Such-/Look-Abnahme.

Der unabhängige Routennachweis `chr06b1_context_route` bindet die weitere
Weiterleitung an die vorhandenen pro Aufruf erzeugten Hostfabriken.
`createPerformActionExecutor` verwendet jetzt `hostForState(state, output)`
und reicht denselben Kontext an die betroffenen ausführenden Hostfabriken.
Die wiederverwendete Komposition ist mit zwei getrennten eingehenden
Übergängen und demselben Zustandsinput geprüft. Das ist eine kontrollierte
Dispatcher-/Callbackprobe, kein nativer Inspektionsnachweis. Die bestehenden
Produktionshosts binden den Kontext seit CHR-06b.1a an ihre inneren Erzeuger.
Der Installationshost hat bereits einen zweiten Parameter für einen
Wiederaufnahmegrant. Dieser bleibt an seinem Platz; der Dispatcher reicht
den Kontext separat im dritten Slot und benutzt im normalen Einstieg keinen
Wiederaufnahmegrant. Der kanonische Port führt den vorhandenen Grantparameter.
Aktivierungs- und Playhosts können den Kontext im aktuellen Aufruf binden.
Die Singleton-Komposition in `runtime-bootstrap.ts` darf ihn nicht speichern.
`pendingChoiceServices` in `pending-choice-runtime-hosts.ts` bleibt gecacht;
betroffene Callbacks erhalten ein explizites Aufrufargument oder einen kleinen
pro Aufruf gebundenen Anteil, keinen Neubau des gesamten Serviceobjekts.

Der Zugstartast reicht von End Turn über Tagprävention/Abwerfen und
`startRunnerTurn` bis zu `applyRunnerStartOfTurnEffects`,
`resumeRunnerStartOfTurnOrdering` und Shell Traders. Beide rekursiven
Wiederaufnahmen sowie Startreihenfolgenwahl, Shell-Traders-Platzierungs-/
Zielwahl und spätere automatische Quellen müssen den aktuellen Kontext
behalten. Das gilt auch für Grip-Installation am Zugstart, Reserve Trade,
den automatischen Zugabschluss nach dem Run und
`turn-start-tag-continuation.ts`. Direkter/indirekter Installationspfad und
Slot-7-Koexistenz sind in CHR-06b.1a zusätzlich nativ nachgewiesen. Die
Abnahme stützt sich auf diese Ausführung und die unabhängigen Codeprüfungen;
der frühere Rootkontext allein war dafür kein vollständiger Nachweis.

**Aktueller Anschlussstand nach CHR-06b.1a.** Die vorstehend beschriebenen
Host-, Choice-, Automatik- und Fortsetzungswege reichen denselben aktuellen
Kontext bis zum nativen Inspektionsowner. Der Installationsgrant bleibt separat.
Die abgeschlossene Hijack-Handinstallationswahl wird vor dem Lifecycle
konsumiert; dessen neue Choice bleibt erhalten. 84 enge native Varianten,
45 strikte Roots und frische unabhängige Reviews bestanden.
CHR-06b.1b bindet öffentliche native Inspektionsbelege im bestehenden Übergangskontext.
CHR-06b.1c ist einschließlich N2 abgenommen: derselbe Shared-Sammler und dieselbe
Ergebnisliste übernehmen ausschließlich belegte eigene Primärtexte/Effektplätze.
Lokale Aktionsfakten, unabhängige Gebühren und Effekte bleiben auch bei abgelehntem
Inspektionsclaim erhalten; geerbte Kontextmarken werden nicht als neue Aktion
ausgegeben. Der ungenutzte alte Faltungsindex ist entfernt. Vier aktuelle Profile
sind mit nativen Aktionen/Choices, tatsächlichem Replay und DE/EN/FR, drei Sichten
und drei Modi abgenommen; synthetische Zusatzparameter bleiben entsprechend benannt.
Codex: 21 Webfälle frisch grün, 18 unveränderte Faktennachweise exakt gebunden wiederverwendet.
Browserbedienung CHR-14a und weitere Such-/Look-Abnahmen bleiben offen.
Einzelheiten führt das [Projektblatt](Projektblatt.md).

### Freiwillige und automatische Entnahmen

- CHR-04a.10.2.3 prüft in `chronicle-withdrawal.test.ts` und
  `chronicle-withdrawal-window.test.tsx` den Abschluss der freiwilligen
  Entnahme von lady@butterfield.bm vor Nordkai Leasing. Die Fortsetzung
  sammelt die automatische Auszahlung nach der Wahl und vor der Ablage
  der leeren Karte. Die Gegenprobe mit zwei gleichen Auszahlungen erhöht
  den Pool von 10 auf 14. Bei Verzicht bleibt die automatische Auszahlung
  erhalten. Bei Restguthaben entfällt die Ablage.

### Run-Kosten und angrenzende Zahlungen

04a.12.1 grenzt die Aufrufe von `payRunnerRunStartCreditAmount` vor dem
Run und `spendRunnerRunCredits` im Run ab. Stand der Erhebung ist
`69a86a4361`. Reproduzierbar mit
`rg -n 'spendRunnerRunCredits\(|payRunnerRunStartCreditAmount\(' packages/engine/src -g '*.ts' -g '!*.test.ts'`.
Die Zahlen unten zählen Aufrufstellen im Quelltext. Mehrere können zu
derselben Familie gehören. Sie sagen nichts über die Häufigkeit im Spiel.

- Vor dem Run gibt es drei Aufrufe. Im Run bleiben nach Abzug der Definition,
  der Weiterleitung in `encounter-movement-runtime-hosts.ts` und der drei
  reinen Berechnungen 23 Aufrufstellen mit Ausführungspfad. Die Berechnungen
  sind die Kandidatensuche in `prevention-sources.ts` auf einer Kopie,
  `view/printed-subroutine-followup-quote.ts` und
  `view/runner-run-payment-quote.ts`. Auch Hilfsfunktionen mit echtem
  Ausführungspfad können auf einer Kopie laufen, etwa beim Ermitteln der
  Kosten für Cavitation. Nur die ausgeführte Aktion liefert eine Meldung.
- Beim Start werden Kartenguthaben und Pool belastet. Im Run können vorher
  Bad-Publicity-Credits und befristete Run-Credits verbraucht werden.
  Die Abrechnung bindet die zulässigen Teile beim tatsächlichen Abzug.
  Wiederkehrende Credits sind in der Kartensumme enthalten. Bei verdeckten
  Quellen nur den gemeinsamen Betrag melden. Öffentliche Quellen und
  zugehörige Markerabgänge genau einmal nennen. Die interne Reihenfolge
  der Kartenkennungen ist kein öffentliches Merkmal.
- Ein Zahlungsvorgang erhält seinen fachlichen Bezug beim Erzeuger.
  Mehrere Zahlungen in einer Aktion getrennt erhalten. Ein gemeinsamer
  Einzug für mehrere Subroutinen belegt keine Aufteilung der Quellen nach
  Subroutine. Bei unterbrochener Finanzierung erst die Ausführung buchen.
  Wer die übergeordnete Aktion ausgelöst hat, kann vom Zahler abweichen.

Die Pfade beziehen sich auf `packages/engine/src/game` und auf das
Webmodell unter `apps/web/features/chronicle/model`. Die Prüffälle nennen
Einstiege für die nachfolgenden Schritte. Offen sind jeweils die
vollständige Quellenzuordnung bei der Ausführung und der Nachweis im
sichtbaren Eintrag in DE/EN/FR aus beiden Sichten und im Replay, soweit
kein abgeschlossener Schritt angegeben ist.

| Schritt und Aufrufe | Ausführung und Bindung | Leser und Gegenprobe |
|---|---|---|
| 04a.12.2 · Start, 3 vor dem Run | `run-duration-payment.ts` über `start-run-action-execution.ts`, ferner `fundSignedActivatedRun` und der vorausbezahlte Start in `card-implementation-run-deps.ts`. `runStartTaxCredits` ist der Preis. `runStartTaxPaid` erreicht über `public-card-ability-context.ts` nur einzelne Zweige. | `event-details/run-start.ts`, `chronicle-aubrey-run-pair.ts`, 12.1. Newsgroup Taunting aus `agenda-global-random.test.ts`, Front Money mit und ohne Nachfinanzierung und `rip-skin-inductance-trodes.native.test.ts` mit 544 direkt und nach Bankhilfe. Aktivierung, Gebühr, anschließenden Creditverlust und Start trennen. Beide Runs des Paars prüfen. |
| 04a.11 und 12.2 · Verstärkung und Bruch, 4 | `runner-breaker-action-execution.ts` für Pump, Einzelbruch und erneuten Versuch beim nächsten Wächter, `card-runtime-deps-hosts.ts` für Mehrfachbruch. `recordBreakerCreditPayment` schreibt nur für `pump_breaker` und `break_subroutine`. | `breaker-payment.ts`, `effects.ts`. Grundfälle in 04a.2 und 04a.11 geprüft. In 12.2 beim nächsten freien Bruch die tatsächlich angebotene Wiederholung mit Aufpreis gegen den kostenlosen Fall prüfen, auch bei Gegen-Trace. |
| 04a.12.2c · Verlust beim Start | `applyRunStartCreditLoss` schreibt `lose_credits` mit `reason: start_of_run`. Beim vorausbezahlten Start fehlt der offene Auslöser im Ereignis trotz vorhandener Bindung im Angebot. | Gegenprobe in `chronicle-run-start-tax.test.tsx` mit Front Money, zweimal 544 und 30 im Archiv. Nach +4 und Zahlung 2 steht aktuell „1 Credits durch eine Karte verloren“. Die offene Ursache und den tatsächlichen Verlust (auch 0) in beiden Sichten und im Replay belegen. |
| 04a.12.2d · Run aus aktivierter Hardware | `fundSignedActivatedRun`, öffentliches Ziel und tatsächlich bezahlte Aktivierung. | Nach Bankhilfe bei 1279 wird der Kartentitel in `event-supplements.ts` mehrfach ausgegeben. Ziel, einmalige Aktivierung, Folge und Trash im Zusammenhang mit dem Aufpreis prüfen. Weitere gebundene Starts derselben Familie einbeziehen. |
| 04a.12.3 · Ausstöpseln, 1 | `run-movement.ts` über `payJackOutAdditionalCost`. Nach dem Einzug ersetzt eine ältere Kopie des Payloads die Aktionsdaten. Neue Belege dabei erhalten. | `event-details/run-progress.ts`, `action-run.ts`, 12.1. `rip-shanghai-city-grid-chronicle.test.tsx` und `rip-signal-lock-chronicle.test.tsx`. Kostenlos, Aufschlag, Finanzierung und Abbruch vor dem Zugriff unterscheiden. |
| 04a.12.4 · Eintritt, 1 | `encounter-entry.ts` über `payEncounterTaxForFutureIce`. Auch nach einem Rez der Korp zahlt der Runner, gegebenenfalls über eine eigene Fortsetzung. Beim Kopieren der Daten der Zwischenaktion den Bezug erhalten. | `effect-details.ts` und `effects.ts`, 12.2. Ball and Chain mit 434 vor 488 in `encounter-resolution.test.ts` (kontrollierte Stellung), unbezahlbar vor 589 in `per-card-followups.test.ts`. `encounter-entry.test.ts` prüft die Weitergabe mit Quellenplatzhalter. Offene Finanzierung eigens prüfen. |
| 04a.12.5 · Subroutinen, 2 | `encounter-resolution.ts` über `payEncounterSubroutineRunCost` für die Summe aus Runende und Programmverlust, `printed-subroutine-modes.ts` für die einzelne Wahl. | `event-details/encounters.ts`, `localized-effect.ts`, 12.2. `variable-ice.test.ts`, `chronicle-sibyl-payment.test.ts` und die Moduswahl bei Iris. Zahlung neben abgelehnter und gebrochener Subroutine, tatsächliche Zielpositionen und Fortsetzung prüfen. |
| 04a.12.6 · Nach dem Passieren, 2 | `run-movement.ts` mit `resolvePostPassPayOrEndRun` und `resolvePostPassCancellableFutureStrength`. `paidCredits` und Angebot getrennt halten. | `event-details/run-progress.ts`, 12.2. `run-movement.test.ts`, `fort-pass-post-pass.test.ts` und `variable-ice.test.ts` zur künftigen Stärke. Abbruch und Fortsetzung sowie unterbundene und eintretende Verstärkung gegenüberstellen. |
| 04a.12.7 · Marker und Subtyp, 3 | `fully-broken-pass-counters.ts`, `strength-counter-transfer.ts`, `passed-ice-subtype-conversion.ts`. Kosten neben Zielwahl und Markermutation erhalten. | 08a und 12.2. `cavitation-chronicle.test.tsx`, `chinese-finger-puzzle-chronicle.test.ts` und `chrysalid-matrix-muzzle-to-puzzle.test.tsx`. Bei Cavitation ist der gedruckte Preis 0. Die positiven Preise im Test sind synthetisch. Die vorhandene Aufteilung in `fully-broken-pass-counters.ts` erhalten. Bei der Übertragung von Stärke Zahlung und Aktionsverzicht vergleichen. |
| 04a.12.8 · Durchlass und Lizenz, 2 | `strength-bound-bypass.ts` und `runner-license-encounter-break.ts`. Der erste Pfad schreibt die Kosten an den Effekt, der zweite verbucht gegebenenfalls Wiederholungskosten neben der Aktionsschuld. | `effect-detail.ts`, `event-supplements.ts`, 12.2 und 12.5. Rifle mit Erfolg und Rückschlag, Camouflage mit Stealth, WorldSat License mit und ohne Wiederholung prüfen. |
| 04a.12.9 · Tags und Run, 2 | `scored-run-start-tag-toll.ts` und `successful-run-tag-toll.ts`. `scoredRunStartTollCreditsPaid` bzw. `tagTollCreditsPaid` an die jeweilige Entscheidung binden. | `event-detail.ts`, `resolved-choices.ts`, 12.1 und 12.7. Net Matrix mit weiterer offener Forderung und `identification-please-chronicle.test.tsx` mit Tag, Verhinderung oder Zahlung. |
| 04a.12.10 · Zugriffsersatz, 3 | `successful-run-counter-sabotage.ts` mit zwei Einzügen in alternativen Zweigen und `successful-run-hq-operation-review.ts`. Alle drei rufen die Zahlung ohne Aktionsobjekt auf. Das Ergebnis am Aufrufer übernehmen. Durch bloßes Weiterreichen der Aktion würde auch die Logik für Finanzierungsfenster angesprochen. | `chronicle-counter-sabotage.ts`, `chronicle-hq-operation-review.ts`, 08b und 12.3. Spite or Malice mit beiden bezahlten Varianten und Verschiebung. Raldo's Request mit leerer und bezahlter Auswahl. Verdeckten HQ-Inhalt schützen. |
| 04a.12.11 · Schutz, 3 | `hidden-subroutine-prevention.ts`, `prevention-sources.ts` mit Zuschlag zur Schadensverhinderung ohne Aktionsobjekt sowie Zahlung zum Schutz einer installierten Karte. Den Zuschlag nicht nochmals zum Gesamtpreis addieren. | 07c, 12.2 und 12.7. Inside Information mit Aufdeckung und Kosten-Trash, Malicious AI mit 3 Credits Zuschlag und Grundpreis 0 oder 1 sowie Verzicht in `rip-malicious-ai.native.test.ts` und `rip-malicious-ai-chronicle.test.tsx`, Bodyguard mit Wartung. Quellen und Ziel trotz mehrerer beteiligter Karten unterscheiden. |

**04a.12.6:** Die beiden Runner-Einzüge nach dem Passieren verwenden den bestehenden Run-Zahlungsbeleg. Der native Ausgang des gebundenen Fensters unterscheidet Fortkosten (Fortsetzung/Ende) und künftigen Stärkebonus (verhindert/zugelassen), einschließlich offenem Finanzierungsfenster ohne Einzug. Mehrere öffentliche Kostenursachen bleiben getrennt von den tatsächlichen Geldquellen. Die Chronik verwendet den gemeinsamen, je Darstellung einmal ausgewerteten Leser; Preis und gemischte Finanzierung erscheinen nur an der Entscheidung. Verdecktes passiertes ICE bleibt in Angeboten und öffentlichen Ereignissen ohne Kartenidentität. Die Rücknahme durch die Korp bleibt unverändert. N1 bindet eine laufende Runend-Abwicklung an das tatsächliche Präventionsfenster desselben Runs; die Fort-Ablehnung und die Prävention bleiben sichtbar, ohne vorzeitiges Ende. Bei unabhängiger Gutschrift trägt ihr eigener Effekt die Quelle, während der gemeinsame Leser die Kostenursachen, ihre Multiplikität, Fensterrevision und Quellenaliase prüft. N2 hält Prävention, sofortige (auch vollständig verrechnete) Gutschrift und vorgeschaltete Korp-Verteilung als unabhängige Folgen zusammen. Die Präventionswahl bleibt beim gebundenen Run und darf im ursprünglichen Fenster auch während der Kreditverteilung suspendiert sein; die spätere Wiederaufnahme ist keine neue Eröffnung. Die Verteilung ergänzt den Text, ohne die primäre Kostenquelle zu verdrängen.

**Gemeinsame Run-Zahlungsauswertung.** Pro Darstellung hält
`RunPaymentScope` das Prüfergebnis einschließlich möglicher Fehler
für jedes tatsächlich verwendete Ereignisobjekt fest. Ereignis,
Effekte, Kartenverweise, Finanzierung und Zusatztext nutzen dasselbe
Ergebnis. Eine andere Projektion oder Revision mit derselben Nummer
erhält als neues Objekt eine eigene Prüfung. Eigenständige Aufrufe
prüfen ebenfalls frisch. Die Darstellung speichert keine Kartennamen
oder Übersetzungen im Zahlungsergebnis. [Gegenprobe](Messung.md#gemeinsame-prüfung-von-run-zahlungen).

**04a.12.5 · Gebundene Subroutinenzahlung.** Bei der gewöhnlichen
Abrechnung und der Moduswahl meldet `spendRunnerRunCredits` den
tatsächlichen Einzug mit dem Zweck `subroutine`. Quelle, bezahlte
Indizes und vorheriger Run binden den Beleg. Die Chronik nennt die
Finanzierung einmal bei der Entscheidung. Bei einem gemeinsamen Einzug
gehört sie zur gesamten Gruppe. Verdeckte Quellen erscheinen nur als
Summe. Angebot, Unterstützung, Verzicht und gebrochene Subroutinen
erzeugen keinen Einzug.

Pro Quelle und Index gehört zur gewöhnlichen Zahlung genau ein
aufgelöster Effekt. Der Modusabschluss selbst ist die Auflösung,
auch bei Verzicht. Im Titel stehen Quelle und Nummer. Der gemeinsame
Leser erkennt fehlende, doppelte und widersprüchliche Belege einschließlich
abweichender Preis- oder Phasenangaben. Die Diagnose
`subroutine-payment-invalid` enthält keine Kartenverweise.
Die native Fortsetzung hält bei der ersten Zahlungsentscheidung an.
Die Mehrfachabrechnung ist daher eine kontrollierte Gegenprobe.

**Gegenprobe zum Start.** Aus der Stellung für Newsgroup Taunting (544)
mit einem Poolcredit und Run auf R&D wurden drei Varianten mit
`applyAction` und Replay ausgeführt. Beim Pool blieb 0, bei je einem
kontrolliert gesetzten wiederkehrenden Credit auf einer offenen bzw.
verdeckten Karte blieb 1 und der Marker verschwand. Die letzten beiden
öffentlichen Ereignisse der Korp meldeten denselben Preis und Saldo,
ohne Beleg der offenen Quelle. Die beiden Marker sind synthetische
Prüfdaten. Beim Abgleich in 04a.12.2a hatten alle 27 Definitionen mit
wiederkehrenden Credits eine Zweckbindung, die den regulären Start
ausschließt. Den tatsächlichen Einzug belegt inzwischen
[`runCreditPayments`](../../engine/public-event-payload-architecture.md#bezahlte-run-kosten).

**Run-Kopf und Einzelmeldung (04a.12.4b–c).** Eine sichtbare
Run-Überschrift trägt die gemeinsame Ortsangabe. Gegenproben sind der
Abbruch vor dem Zugriff und der kostenpflichtige Abbruch vor ICE 2 nach
dem Wurf von Stadtnetz von Shanghai. Ohne Kopf bleibt das Fort bei der
Meldung. Ein abweichender Ort bleibt auch innerhalb der Gruppe stehen.
Die [Navigation](../../ui/ui-structure-guide.md) hält auch ohne übergebenen
Zugbeginn eine Reaktion der Korp im selben sichtbaren Run (04a.12.4d).
Bei Fangfalle trifft die Korp die Wahl und zahlt gegebenenfalls zwei
Credits. Die Wirkung nennt den Runner als Betroffenen. In der Gruppe
steht das gewählte Ziel im neuen Kopf, im Einzeltext bei der Wahl.
Der [öffentliche Beleg](../../engine/public-event-payload-architecture.md#bezahlte-run-kosten)
trennt die offene Wahl zum Preis von zwei oder null Credits von der
Zahlung und dem Verzicht. 04a.12.4e.1 prüft außerdem 13 mit und ohne
gerezztes ICE im Archiv, 18 ohne, mit einem und mit zwei Zusatz-Forts und
19 mit zu wenig Credits. `chronicle-deflection.test.tsx` sichert auch die
[Darstellung](../engine-presentation-boundaries.md#fortangaben-und-begegnungskosten-in-der-chronik)
samt Aktionshinweisen, mehreren sichtbaren Exemplaren und einer offenen
Wahl vor dem Einzug (04a.12.4e.2).
**Aktivierte und vorausbezahlte Runs (04a.12.4f.1).** Der Start in
`run-core-execution.ts` bindet das tatsächliche Ziel vor einem möglichen
Sofortende. Bei Panorama und Vorschuss hält `public-run-context.ts` die
offene Finanzierung am angesagten Fort. Bei Ausführung folgen Kennung und
Name dem angegriffenen Fort. Der öffentliche Effekt in `build-event.ts`
erreicht über `activated-run.ts` Kopf, Einzelmeldung und Aktionshinweis.
`chronicle-card-run-start.test.tsx` prüft Wurf und Bankhilfe mit und ohne
Vorlauf. `chronicle-run-start-tax.test.tsx` belegt den sofortigen Erfolg
im leeren Archiv samt Verlust und Aufpreis. `chronicle-activated-run.test.tsx`
prüft Ansage, Umleitung, gesperrtes oder unverändertes Ziel und Abbruch
für die Varianten mit geänderter ICE-Stärke.

**Ereignis-, Pflicht- und Zielwahlstarts (04a.12.4f.2).** Der Beleg aus
`run-core-execution.ts` und `build-event.ts` erreicht über
`card-run-opening.ts` die Hauptmeldung und die einzelnen Effekte.
`chronicle-targeted-run.test.tsx` prüft das gewählte ICE vor dem
ursprünglichen Fort, den tatsächlichen Run, den Abbruch und den
automatischen Archivzugriff samt Sichtschutz und Signal. Die Forderung
durch 1106 bleibt nach der Ansage und einem möglichen Wurf sichtbar.
Die Tests
`required-install-run-presentation.test.tsx` und
`through-the-sparks-chronicle.test.ts` prüfen zusätzlich nummerierte
Pflichtaktionen, Schaden und Flatline. `chronicle-localization.test.ts`
hält einen zweiten Start auch bei gleichem Fort getrennt.

**Run-Paar am Zugende (04a.12.4f.3).** Die Zuggrenze aus 02a bleibt
erhalten. `runner-end-run-pair.ts` ergänzt die eigene Quelle beim
Ergebnis und bei der Aktionsschuld. `chronicle-aubrey-run-pair.ts`
unterscheidet Start, Ausgang und Abschluss. Die native Gegenprobe in
`chrysalid-matrix-aubrey-run-pair.test.tsx` verbindet beide Archiv-Runs,
ICE, Wurf, Sofortabbruch, blockierten zweiten Start und die getrennte
Zuordnung der gestohlenen Agenda oder getrashten Karte beim Zugriff im
ersten und im zweiten Run. In beiden Runs belegt die Entscheidung zum
Umlenken oder zur Zahlung für die Tags auch beim sofortigen Ende ihren
eigenen Ausgang. `siren-chronicle.test.tsx` prüft Angebot und Antwort
mit und ohne Fortwechsel. Die synthetische Mehrfachzugriffsprobe in
`chronicle-localization.test.ts` erhält Positionsnummer und fremdes Ziel.

**Direkte und reservierte Run-Aktionen (04a.12.4f.4).** Die Ausführung in
`run-core-execution.ts` trennt das angesagte Fort vom Ergebnis des Wurfs.
`reserved-run-start.ts` verwendet dieselbe Zuordnung im Panel und im
Einzelhinweis. `chronicle-reserved-run.test.tsx` prüft die drei Forts
des Schulleiters, Rustys reservierten Zugriff, die Einschränkung von
Mateo, die direkte und vorbereitete Aktion von Markus und Jayne sowie
die reguläre Aktion. Bei sofortigem Ende bleibt das tatsächliche Fort
bekannt. Das Ziel des Würfelwurfs ersetzt keine bereits bezahlte Ansage.
`chronicle-run-start-order.test.tsx` und `chronicle-activated-run.test.tsx`
belegen, dass der Creditverlust bei einer zusätzlichen Forderung der
gewerteten Agenda vor dem Wurf liegt, andernfalls nach dem Wurf.
Der Verlust des Breakers beim Bezahlen erscheint einmal im Eintrag.
`little-blinking-light-chronicle.test.tsx` prüft den Gegenfall. Ersetzen
die Folgen die Auswahlzeile, bleiben Marker und anschließender Verlust
als zwei eigenständige Einträge mit ihren jeweiligen Quellen sichtbar.

**Zusatzaktion nur für einen Run (04a.12.4f.5).** Bei
`gain_run_only_action` unterscheidet `reserved-run-start.ts` den
Pflicht-Run von der Zusatzaktion mit gemeinsamem Ausgabenlimit.
`chronicle-reserved-run.test.tsx` prüft beide Quellen mit und ohne
Umlenkung oder Abbruch, die reguläre Aktion und den Soforterfolg.
`chronicle-run-start-tax.test.tsx` prüft den Verbrauch nach Finanzierung.
`app/chronicle.test.ts` prüft die Anzeige ohne irreführende Namenszuordnung.

**Start eines optionalen Bonus-Runs (04a.12.4f.6).** Der Startbeleg
in `build-event.ts` nennt die Quelle aus der ausgeführten Aktion.
`chronicle-reserved-run.test.tsx` prüft All-Nighter, Bodyweight und
Back Online mit und ohne Wurf. Ein erfolgreicher Wilson-Run mit
sofortigem Folgeangebot behält Wilson als Quelle. In
`chronicle-run-start-tax.test.tsx` erfolgt der Verbrauch nach Hilfe
aus Chiba ohne reguläre Aktion. Beim geschützten Zugriff ins Archiv
bleibt allein die Bonusquelle im Titel und Hinweis verlinkt.

**Angebot und Verzicht (04a.12.4f.6b).** Die Quelle bleibt bis zur
Entscheidung gebunden. `chronicle-bonus-run.test.tsx` prüft die
drei Anlässe und das einzige verfügbare Angebot bei gleichzeitigem
All-Nighter und Bodyweight. `chronicle-reserved-run.test.tsx` trennt die
verbrauchte Quelle vom neuen Angebot bei verdecktem Archivzugriff.
Der Hinweis zum Angebot bleibt beim Ausblenden des Zugriffs erhalten.
Hot-Plug Bay mit AutoCyph und die Fortsequenz von Headmaster schieben
die Entscheidung auf. Auch ein nicht ausführbarer Pflicht-Run oder
der Verfall einer Sequenz kann sie freigeben. Eine Sperre kann nur
den Verzicht übrig lassen.

**Reihenfolge beim Start (04a.12.4f.8).** `start-run-action-execution.ts`
zieht den belegten Aufpreis ein, bevor die Zusatzaktion eingesetzt wird.
`reservedRunActionReceipt` ordnet das angesagte Fort zu. Der direkte
Stärkemarker ergänzt die normale Ansage und kann den Icebreaker vor dem
Wurf entfernen. `chronicle-reserved-run.test.tsx` prüft die Zahlung für
Markus, Rusty, Mateo, Jayne und Headmaster mit Umleitung und Abbruch,
bei Markus zusätzlich nach der Finanzierung über Chiba. Eine Vorbereitung
vor dem Run wird beim späteren Einsatz der Aktion nicht erneut bezahlt.

**Fortfolge (04a.12.4f.7a).** `agenda-suite.test.ts` belegt für Pirate
Broadcast den Sofortabschluss im leeren HQ, die erzwungenen Starts,
die separate Wertung neben Marked Accounts und den ausgefallenen
Folgeversuch. `pirate-broadcast-redirect.native.test.ts` prüft die
Umleitung durch Trapdoor mit Erfolg und Abbruch am neuen Ziel. Der
ursprüngliche Versuch zählt in beiden Fällen als verfehlt. Das neue
Ziel bleibt für seinen eigenen Versuch eingeplant. Die Engine liefert
`fortSequenceStart` und `fortSequenceResult` auch bei gleichzeitigem
Zugriff. Nach der gesonderten Rez-Zahlung und dem Verzicht auf den
Gegen-Trace bei Dropp belegen `maintenance-window-rez-reserves.test.ts`
und `agenda-suite.test.ts` den Ausgang an der auflösenden Aktion.

**Anzeige der Fortfolge (04a.12.4f.7b).** Die Chronik zeigt den
Kartenstart und weitere Pflicht-Runs ohne Aktion. Das Ergebnis behält
einen eigenen öffentlichen Eintrag und Hinweis, auch bei geschütztem
Zugriff oder einer Korp-Reaktion. Ein ausgefallener Start ist eine
eigene Entscheidung ohne neuen Run. Das nächste Fort bleibt erkennbar,
auch wenn eine Umleitung dort bereits zum Zugriff geführt hat. Die
Bonus-Entscheidung von Bodyweight bleibt separat. Bei Hunter mit Reißleine
aktualisiert der Hinweis die ältere Trace-Meldung und zeigt zusätzlich
das Ergebnis der Tag-Verhinderung für die Fortfolge. Bei Spielende
entfallen Ankündigungen weiterer Runs oder Aktionen. Gegenproben mit
beiden Sichten, drei Sprachen, Klappzustand und Teilfenster stehen in
`chronicle-fort-sequence.test.tsx`.

**Eigenständiger Zugriff (04a.12.4f.7c).** `accessLocation` bindet eine
Kürzung an die vom Run-Kopf und vom Zugriff bestätigte Fortkennung.
Bei einem Zugriff auf ein Upgrade bleibt der Root unterscheidbar.
Einzel- und Mehrfachzugriffe behalten die sichtbare Karte oder die
geschützte Bezeichnung sowie die Position im Ablauf. Ein Zugriff über
Private LDL Access auf F&E bleibt unter dem HQ-Kopf ausdrücklich
verortet. Ein Ausschnitt ohne Kopf und ein Ortsname ohne Kennung
behalten den Ort. Siehe `chronicle-access-heading.test.tsx` für
DE/EN/FR aus beiden Sichten und `chronicle-localization.test.ts`
für die gemeinsame Darstellung mit Diebstahl und Trash. Nach zwei
Bereinigungen durch Namatoki Plaza ist der Zugriff auf Red Herrings
der vierte von vier, auch beim gemeinsamen Trash. Der Index
5 bindet weiterhin den sechsten Platz der ursprünglichen Reihenfolge.
Die öffentliche `AccessProgress`-Projektion steuert die sichtbare
Zählung und das Gruppenende. Die gespeicherte Zugseite kürzt nur
das Präfix der gerade handelnden Seite im eigenen Zug.

Bei der separaten ICE-Zahlung (12.2) die Bezeichnung der
offenen Wahl vor dem Bezahlen prüfen. Bei `reserve` steht noch „Aktion
ausgeführt“. Die regulären Kosten des Ausspielens mit dem Zahlungsbeleg
für `play_event` prüfen. Bei Marked Accounts in CHR-12.x die Einzahl
für genau einen Tag berücksichtigen.

**Atlas bei Runbeginn (04a.12.4g.1 und 12.2).** Die Engine bindet
`runStartStrength` an Run und Fort. Die bezahlte Überlastung benennt den
Platz der Quelle. Bei einer gleichzeitigen neuen Wahl bleiben die anderen
Exemplare mit ihren eigenen Positionen erhalten. Ein Verzicht gilt für die
angebotenen Exemplare. Die Zielpositionen nennen keine verdeckten Karten.
`atlas-chronicle.test.tsx` prüft Start, Kartenereignis, Aktivierung, Folgeangebot,
Verzicht und Atlas als einziges ICE. `chronicle-run-start-tax.test.tsx`
prüft den Aufpreis davor. Ein passender Run-Kopf oder bereits genanntes
Startziel genügt. Ausschnitte und Einzelhinweise behalten den Ort.
Bei Siren hält `runStartRedirectRunId` das Angebot und die Entscheidung im
selben Run zusammen. Das gemeinsame Passen erhält beide Verzichte. Bezahlen
öffnet gegebenenfalls ein neues Angebot. Eine Umlenkung schließt die alte
Wahl. Gegenprobe in `siren-chronicle.test.tsx`. Die Frage nach dem
Ausgabenlimit von 124 hat eine eigene Quelle, auch direkt nach Atlas.
Die folgenden Belege führen Frage und Abrechnung fort.

**Verschleierte Festung (04a.12.4g.4a).** `runSpendLimitOffer` enthält nur
bereits gerezzte Exemplare in öffentlicher Root-Reihenfolge. Der Abschluss
des Startfensters (`runStartWindowPassed`) verrät keine verdeckte Option.
Bei automatischer Auswahl entscheidet die erste zulässige Root-Position,
auch nach dem Passen. Der Zwilling mit vertauschten Kopien vergleicht
die vollständige Runner-Ausgabe einschließlich des nummerierten Angebots.
Eine manuelle Wahl behält die gewählte Position.
`runSpendLimitRequest` unterscheidet automatische Frage, bewusste Auswahl
und Rez mit gezahltem Preis. `runSpendLimitDeclaration` bleibt neben
einem erneuten Stellwerk-Angebot oder dem Eintritt in 93 oder 703 erhalten.
`runSpendLimitSettlement` enthält die Ansage, den von der Engine angerechneten
Betrag, die Differenz und den tatsächlichen Verlust am Ende. Das Fort
bezeichnet das Runziel bei Abschluss, auch nach einer Umlenkung. Die Quelle
bleibt auch nach ihrem Trash bekannt. Sie ersetzt weder die auslösende
Karte noch eine gleichzeitige Subroutine. Gegenproben mit 473 und 629
sowie 622 in `tests/maintenance-window/switchyard/obfuscated-fortress.test.ts`.
**Ansage der Ausgaben (04a.12.4g.4b).** Die Chronik nennt die
öffentlichen Root-Positionen und unterscheidet den Verzicht ohne
Enthüllung vom Rez, der Aufforderung und der eigentlichen Ansage.
Bei übereinstimmendem Run, Fort, Quelle und Platz ersetzt die Ansage die
offene Frage. Der vorangehende Rez oder eine bewusste Aufforderung
bleiben sichtbar. Die erneute Auswahl nach einer Ansage gehört zum neuen
Ereignis. Ein unmittelbarer Würfelwurf, eine Entscheidung über die
ICE-Stärke oder der Runerfolg folgen der Ansage. Nach dem Passen
zeigt die Chronik nur einen von der Engine gemeldeten Erfolg. Bei
weiterer Rez-Möglichkeit kann der Runner noch ausstöpseln. Einzelhinweise nennen
das Fort, die Gruppe übernimmt es im Kopf. Gegenproben in
`chronicle-run-spend-limit.test.tsx`.

**Abrechnung am Runende (04a.12.4g.4c).** Chronik und Hinweise zeigen
die Ansage, den angerechneten Betrag und den tatsächlichen Verlust
getrennt an. Bei unzureichendem Guthaben ist auch die offene Differenz
sichtbar. Einzelhinweise nennen das letzte Runziel, die Gruppe übernimmt
es nur bei Übereinstimmung. Die Quelle bleibt nach ihrem Trash oder einer
Umlenkung erkennbar. `event-followups.ts` ordnet das Ergebnis der
Fortfolge, die Abrechnung und das Angebot eines zusätzlichen Runs auch bei
einem gemeinsamen Zugriff. Diese Hinweise bleiben beim Öffnen der
Zugriffsauswahl erhalten. Gegenproben mit 14, 622, 473 und 629 sowie
174 und 335 im selben Ereignis in `chronicle-run-spend-limit.test.tsx`. Auch
wenn Aubreys zweiter Run den Zug abschließt, gehört die Abrechnung
noch vor die erste Auszahlung der Korp (706).

**Vorschüsse am Runende (04a.12.4g.4d, 12.1).** Der Einzug in
`run-end-credit-repayment.ts` meldet mit `runCreditRepayment` das
abschließende Fort und für jeden Vorgang Quelle, fälligen und gezahlten
Betrag sowie den tatsächlich ausgelösten Fleischschaden. Die Nummer
`incident` stammt aus der Abrechnung vor der Sichtfilterung. Sie
unterscheidet auch zwei gleich hohe Rückzahlungen derselben Karte.
Private Instanzkennungen bleiben im Spielzustand. Die alte gemeinsame
Summe und die kommaseparierte Quellenliste entfallen.

In der Chronik und den Einzelhinweisen folgen die Zahlungen auf die
Abrechnung einer Ausgabenansage und stehen vor einem Bonusangebot.
Auch bei sofortigem Ende bleibt jede Rückzahlung ein eigener Hinweis,
selbst wenn die eigene Hauptaktion ausgeblendet ist. Ergebnis der
Fortfolge (174), Runpaar (1058) und Einkommen bei Erfolg (378) kommen
vor dem Einzug. Bei einem sofort beendeten Run kann der startbedingte
Verlust durch 30 erst danach verbucht werden. Das belegt die nach
dem Vorschuss aufgelöste Abbuchung im selben Start- und Endereignis.
Ein Gewinn aus dem ausgespielten Ereignis steht vor dem Vorschuss der
Hardware, sofern der öffentliche Effekt vor dem zugehörigen Runstart lag.
`chronicle-run-credit-repayment.test.tsx` prüft die Kombinationen aus
1197, 1277, 124 und 335, ein leeres Archiv und zwei gleichartige Einzüge.
Bei 0 Credits und einem installierten 1277 stehen nach der Ansage von 3
und Verzicht auf Trash von 124 im selben Ereignis 3 verlorene Credits
und 0 von 3 zurückgezahlt.

**Schadensanzeige (04a.12.4g.4e.1, 10a).** Jeder Einzug enthält die
tatsächliche Wirkung mit Kartenverlust und möglicher Flatline oder
`meatDamage: null`. Das Ereignis führt den Hirnschaden am Runende
vor den Einzügen getrennt unter `runEndCoreDamage`. Bei
`runEndDamagePosition: "only"` beschreiben die allgemeinen Felder
diesen Hirnschaden oder bei reinen Einzügen deren Summe. Gibt es
zusätzlich Aktionsschaden, gehören sie der Aktion. Die Schäden am
Runende liegen dann vor oder nach ihr. Die Hinweise im Zugriffsfenster
verwenden je Treffer die öffentliche Quelle, die Kartensprache und eine
eigene Bestätigung. Zwei gleiche Einzüge bleiben getrennt. Geprüft mit
1197, 1277, der vorherigen Wirkung von 310 im leeren Archiv und einem
erfolgreichen Trace durch 440 oder 460 mit und ohne Hardwareziel.
Ein bereits aufgelöster Marker von 439 oder 467 und die erste
Tagreaktion von 724 liefern ihre eigene Quelle vor dem Einzug. Das gilt
auch, wenn nur der öffentliche Effekt den ersten Treffer belegt.
Marker und erste Tagreaktion im selben Start behalten jeweils ihre
Quelle und ihre Schadensart. Bei einer gemeinsamen Schadensart werden
nur die direkt aufeinanderfolgenden Töne zusammengefasst. Bei zwei
Mastiff-Markern belegt jeder Treffer den eigenen Hirnschaden und das
damit erreichte Handlimit. Bei fünf Karten Ausgangslimit folgen vier
und drei, auch wenn beide Treffer im selben Ereignis liegen.

**Separate Regelfrage zu 440 und 460.** Bei 1197 als letzter Handkarte
kann der Einzug die Partie bereits beenden. Im erfolgreichen Trace ruft
`encounter-printed-effects.ts` nach `finishRun` den Handler für
Hardware und Fleischschaden auch nach Spielende auf. Ohne Hardware
wird ein weiterer Treffer berechnet, mit Hardware eine Auswahl vorbereitet,
die am Spielende entfällt. Öffentlich endet die Schadensfolge beim ersten
tödlichen Treffer. Die Regelverarbeitung bleibt unverändert.

**Lucidrine (04a.12.4g.4e.1b).** Beim Zugriff auf F&E bleibt 1101
das Ziel des Agendadiebstahls. Der Hirnschaden gehört zur Quelle 310
und behält die tatsächliche Handgröße und das neue Handlimit.
Die Folge Mastiff, 310 und 1277 bleibt auch bei sofortigem Runende
getrennt. Eine Flatline durch 310 beendet diese Folge. Beim tödlichen
Agendadiebstahl bleibt die Bestätigung an den öffentlichen Diebstahl
gebunden, auch bei zuvor verdecktem Zugriff oder tödlichem Einzug
durch 1277. Zuerst wird jeder Treffer bestätigt, dann die Agenda.
Erst danach erscheint das Ergebnis. Bei erfolgreichem Trace ohne
Hardwareziel folgt der ICE-Schaden erst nach 310.

**Temporäre Run-Credits (04a.12.4g.4e.1c).** Der Runstart mit 310
belegt das reine Run-Guthaben einschließlich der zusätzlichen Credits
von 49. Nur bei offenem Run kündigt der Eintrag den noch ausstehenden
Hirnschaden an. Sein Ergebnis erscheint am Runende vor der Abrechnung
von 124 und vor den Einzügen. Die Rückgabe ist auch bei 0 Credits
sichtbar. Geprüft mit 9, 6, 1 und 0 Restguthaben, sofortigem Runende,
Zugriff, Flatline und Trace. Das Fort entfällt nur im passenden Runblock.
Der öffentliche Beleg bestimmt auch bei abgekürzten Ereignisfolgen und
bei einem anschließenden ICE-Treffer die Reihenfolge.

**Sprachprüfung für die Überarbeitung der französischen Texte.** Beim
Rez von 520 stimmen Kosten und Folgen. Die unveränderten Texte
`actor.corp` und `details.sourceTrashed` ergeben noch „Le Corp“ und
„Caisse … a été effacé“. Für die Korp und Kartennamen eine grammatisch
passende Form prüfen.

**Hardware nach dem Trace.** `traceHardware` bindet 440 und 460 vor dem
Runende an Run, Fort, Trace und gedruckte Subroutine. Die Korp wählt erst
danach die Hardware. Die öffentliche Zieldefinition bleibt bei einem
verdeckten Ziel leer. Nur bei abgeschlossener Schadensauflösung gehört
`damageAmount` zum Treffer des ICE. In der offenen Wahl kann es ein
früherer Rückzahlungsschaden sein. `damagePending` bezeichnet einen
noch ausstehenden Treffer, unabhängig von einem offenen Reaktionsfenster.
Während des Trashschutzes bleibt das ICE die öffentliche Ursache
(`trashPreventionCauseDefinitionId`). Bei bezahltem Schutz gehört
`sourceDefinitionId` zur schützenden Karte, auch wenn im selben Schritt
das ICE trifft. `traceHardware.step = "protectionDecision"` bindet eine
Zwischenentscheidung an den Trace, ohne ein Hardwareergebnis vorwegzunehmen.
Das gilt auch bei Schutz nur des Programms auf einem Spin-Chip. Ein zuvor
gemeldetes Hardwareergebnis wird beim späteren Treffer nicht wiederholt.

`traceHardware.departedPrograms` meldet die tatsächlich verlorenen
Programme der gewählten Hardware in dem Schritt, in dem sie die Ablage
erreichen oder öffentlich aus dem Spiel entfernt werden. Die Bindung
folgt der ursprünglichen Karte auch bei mehreren Exemplaren. Die
Schutzentscheidung alleine sagt über den Verbleib nichts aus. Beim
Spin-Chip (197) kann der Presslufthammer (248) trotz Schutz vor direktem
Trash mit dem Chip verloren gehen. Umgekehrt schützt Lylewood den Chip,
während das ebenfalls bedrohte Programm in die Ablage geht.
Ein geopfertes Programm erhält `paidAsCost` im Zahlungsschritt.
`jukeboxTrace` prüft das mit 1052, 245 und 250 mit und ohne anschließende
Wahl. `trashedCardType` bezeichnet Hardware erst beim direkten Verlust
der gewählten Karte. Die bloße Bedrohung oder der Verlust allein eines
Programms liefern diesen Typ nicht.
Für dieselbe Bindung werden sowohl der Bestand vor der jeweiligen
Trashentscheidung als auch der Verbleib vor jedem Schadensabwurf
festgehalten. Bei Rückgabe von Joan erhält das Ereignis
`returnedSourceToGrip` und die tatsächliche Zahlung. Der spätere
zufällige Abwurf lässt sich aus dem Programmverlust nicht ablesen.

Die eigene Meldung `ordered_program_trashed_with_host` erfasst die
direkten Programme beim Entfernen ihrer Hardware. Die zum Zeitpunkt des
Schadens bereits zurückgegebene obere Kopie des Code-Net-Prototyps
(1182) zählt dort auch bei späterem Abwurf nicht. Die auf der Jukebox
verbliebene zweite Kopie zählt einmal. Gegenproben mit sofortigem und
angehaltenem Schaden in `prototypeTrace` und mit Verlust beider
Programme außerhalb des Trace in `tenebrum-jukebox/engine.test.ts`.

Gegenproben in `per-card-followups.test.ts` und
`chronicle-run-credit-repayment.test.tsx` prüfen beide Spielersichten,
Beobachter und Replay. Die direkte Wahl und den unmittelbaren Schaden
zeigt 04a.12.4g.4e.2b. Die Anzeige der Schutzentscheidungen und des
späteren Treffers folgt in 04a.12.4g.4e.2c.2.

**Decks bei Verlust ihrer Hardware.** `deckHostDepartures` enthält den
tatsächlichen Verbleib der Decks vor einem folgenden Schaden. Bei 1051
mit 1298 kehrt das aktive Deck 1054 auf die Hand zurück, das geparkte
Deck 1053 kommt offen auf die Ablage. Ohne die Lizenz landen beide in
der Ablage. Ein späterer Abwurf verändert die Meldung nicht.
`event-followups.ts` gibt diese Folge bei einem Trace und beim Verlust
außerhalb eines Trace unabhängig von der eigentlichen Aktion an Chronik
und Live-Hinweis weiter. Gegenproben mit 398 und 440 in `deckHostTrace`
und beim Zugriff in `tenebrum-roundhouse/engine.test.ts`.
Bei 511 mit beiden Zielen bindet die erste tatsächliche Rückgabe die
Meldung. Wählt die Korp zuerst den Halter, erscheint die Deckrückgabe
bei diesem. In umgekehrter Reihenfolge hat die Lizenz das Deck schon
direkt zurückgegeben. `sharedDeckTargets` prüft beide Reihenfolgen mit
und ohne Schutzfenster sowie mit einer zweiten Kopie des Halters.

**Separate Regelfrage zu Deck 52.** Mit 511 und X gleich 2, einem Tag
und 1298 scheitert die Auswahl zuerst von 1051 und dann dem aktiven
Deck 52 mit `lifecycle_damage_action_missing`. Der Fehler tritt sowohl
ohne Schutzfenster als auch bei Verzicht mit 398 auf. In umgekehrter
Reihenfolge treten einmal zwei Kernschaden ein. Beim Entfernen des
Halters ruft `zone-mutation.ts` den Abgang des Decks ohne auslösende
Aktion auf. Die Schadensausführung benötigt sie. Die Regelverarbeitung
bleibt unverändert.

**Gemischter Verlust beim Zugriff.** `accessRigTrash` bindet das
installierte Zugriffsziel mit Fort an die Programmwahl und gegebenenfalls
an das folgende Schutzfenster. `choosePrograms` meldet die Anzahl der
auszuwählenden Programme und der bedrohten Hardwarekarten, `protection`
die noch offene Reaktion. Erst `resolved` enthält die tatsächlich durch
die Auflösung verlorenen Karten nach Typ und Zielzone. Die Reihenfolge
folgt öffentlichen Merkmalen, verdeckte Identitäten bleiben leer. Eine
Rückgabe und ein verhinderter direkter Verlust zählen nicht mit. Verliert
der Runner bei 27 trotz Schutz des aktiven Decks den Halter, meldet
`deckHostDepartures` den dadurch bedingten Verlust. Bei Hardware steht
`hostDefinitionId` im Verlustbeleg genau dann, wenn dieselbe physische
Karte bereits beim Abgang ihres Halters gemeldet wird. Bei Schutz des
Halters bleibt der direkte Verlust des aktiven Decks eigenständig.
Die Instanzzuordnung bleibt in der Engine. Gegenproben mit 0
bis 3 installierten Programmen, einem verdeckten Testziel und Schutz durch
398, 1296 und 1298 in `rigTrashAccess`.

Der Zugriff und der Hardwareverlust nach einem Trace verwenden denselben
Bestand der auf den Zielen liegenden Programme. Die Zuordnung erfolgt
nach der Schutzentscheidung und vor dem eigentlichen Verlust. Der
Presslufthammer 248 geht mit dem Spin-Chip 197 auch bei Schutz nur des
Programms verloren. Das auf 343 gesicherte Programm 257 geht mit dem
Laufwerk verloren. `rigTrashHostedProgram` prüft die tatsächliche Folge
mit und ohne Schutzfenster. Die alten Felder für die Trash-IDs entfallen
bei dieser gemischten Auflösung. Der öffentliche Eintrag identifiziert
ein vorher verdecktes Programm auch dann nicht, wenn es anschließend
offen in der Ablage liegt. Der private Zustand des Schutzfensters merkt
sich zuvor verdeckte Ziele auch über eine zwischenzeitliche Sicherung
auf 343 hinweg. Die öffentlichen Angaben zum gewährten Schutz und zum
Verlust verwenden beide diese Sichtgrenze. Das schließt die Angabe des
Halters eines Programms ein. `rigTrashBackupWithChild` prüft 245 mit
257 auf 343 einmal mit offenem und einmal mit künstlich verdecktem
Halter. Eine regulär verdeckte Installation von 245 ist nicht belegt.
`rigTrashJukebox` deckt zusätzlich das gemeinsame Verschwinden von
1052 und 257 ab. Die gesonderte Meldung für ein namentlich bekanntes
Paar aus Halter und Programm setzt zwei sichtbare Karten voraus. Auch
ohne Namen bleibt der tatsächliche Programmverlust im Ergebnis erhalten.

**Anzeige des gemischten Verlusts (04a.12.4g.4e.2c.2a.3).** Die Chronik
und die Live-Hinweise verwenden `accessRigItem` für die Programmwahl,
Schutzentscheidungen und die tatsächlichen Verluste. Nur die beiden
Kartentypen im Verlustbeleg bestimmen die Anzahlen. Die Ablage und das
Entfernen aus dem Spiel bleiben getrennt. Das Fort entfällt nur bei der
passenden sichtbaren Run-Überschrift. Der eigenständige Hinweis zum
Deckhalter nennt die einzelnen Decks. Bei Programmen nennt der Verlust
den unmittelbaren Halter. Die allgemeine Trashmeldung und eine zusätzliche
Meldung desselben Programmabgangs entfallen. Unabhängige Folgen bleiben
erhalten. Der Beleg zur öffentlichen Entfernung aus dem Spiel mit einem
unabhängigen Programmabgang ist eine synthetische Anzeigeprobe.

`rigTrashProtection` prüft das Opfern der Schutzkarte (250), Rücknahme
auf die Hand (1182), Zahlung und Überlastung (712), Sicherungsverzicht
und leere Auswahl (343) sowie die Notstrommarker und das spätere Runende
(1325). Bei einer weiteren Schutzrunde stammen Zielzahl und sichtbare
Namen aus dem verbleibenden Ereignis. Eine zuvor geschützte Karte ist
kein Ziel dieser Folgefrage. Das gilt auch für eine als Kosten geopferte
Schutzkarte (250 vor 1325). Die Auswahl und der gewährte Schutz werden
von automatisch geschützter Hardware getrennt (398 neben 1296). Bei
diesem Zugriff geben die Felder `preventedTrashCount` und
`preventedPublicCardDefinitionIds` bei `apply` nur die Ziele der
gewählten Quelle an. Künstlich verdeckte Ziele und eine bis zur
Zielwahl verdeckte Schutzquelle prüfen die Sichtgrenze. Die Live-Hinweise
behalten die öffentliche Zugriffsquelle, auch wenn der Zugriff selbst
bereits im Zugriffsfenster steht. Sie lösen keinen zweiten Ton aus.
Beim erfolgreichen Run mit 171 und Schutz durch 1325 bleiben die zwei
Tags ein eigener öffentlicher Eintrag mit einem Live-Hinweis und einem
Ton. `runEndTagSourceDefinitionId` bindet die tatsächlich erhaltenen
Tags an die gespielte Run-Karte. Bezahlen und Ablehnen des zweiten
Schutzes ändern diese Quelle nicht. Ein kontrolliert gesetzter
Begegnungszähler für schwarzes ICE prüft zusätzlich die gleichzeitige
schlechte Publicity ab der offenen Schutzfrage, auch bei der Sicherung
durch 343 nach Schutz des Laufwerks. Der Effekt der Run-Karte behält
seine eigene Quelle. Ein verstärktes Fenster kann nur den Pass anbieten.
Bei vollständig geschützter Hardware bleibt der Fensterhinweis neutral
und nennt keine bedrohte Karte.

**Separate Regelfrage zu automatischem Hardwareschutz.** Bei 1296
(Lylewood) und 1298 (EBM License) erledigt
`openRunnerInstalledTrashPreventionWindow` den Schutz oder die Rückgabe
sofort und liefert wie beim offenen Fenster `true`. Der Handler beendet
die Korp-Wahl, ohne den Schaden auszuführen. Die Fortsetzung bleibt im
Zustand stehen, während der Runner bereits wieder normale Aktionen hat.
Reproduzierbar mit `hardwareTrace(440, "noDebt", false, { source: 1296 })`
und entsprechend 1298. Die Chronik zeigt nur den wirklichen Ausgang der
Hardwarewahl. Die Regelverarbeitung bleibt unverändert. Bei einem
angehaltenen Reaktionsfenster löst der Verzicht den Schaden hingegen aus.

`programLostOnLaterRun` belegt eine weitere Auswirkung dieser
stehenbleibenden Fortsetzung. Nach dem automatischen Schutz des leeren
Spin-Chips 197 durch 1296 installiert der Runner 248 auf dem Chip und
läuft auf das HQ. Nach der Wahl durch Banpei 435 und Verzicht auf 398
nimmt `pending-choice-damage.ts` die alte Fortsetzung von 440 auf.
Der verspätete Treffer gehört zur alten Quelle. Das verlorene Programm
gehört zum neuen Run. Nur das tatsächlich zugehörige Trashfenster darf
Programmverluste unter `traceHardware` melden.

**Sichtgrenze der Teststellung.** In der künstlichen Gegenprobe mit
`hiddenTarget: true` trägt die installierte Hardware `faceup: false`.
Ihr Name fehlt im öffentlichen Ergebnis der Schutzentscheidung. Die
vorherige `pendingChoice` der Korp nennt über das bestehende Optionslabel
in `resolveTraceHardwareWreckerSuccess` auch dort den Kartennamen.
Eine reguläre verdeckte Installation dieser Hardware ist nicht belegt.
Die Auswahl selbst liegt außerhalb der Chronikänderung.

**Separate Regelfragen zu 124.** Bei Stellwerk mit einem möglichen
ICE-Transfer zuerst die Ansage erzwingen. Nach der Ansage öffnet die
Engine das gemeinsame Startfenster erneut. Nach Verschieben oder Passen
verlangt sie eine weitere Ansage. `continueRunAfterStartOfRunFortUtility`
und `openStartOfRunFortUtilityWindow` prüfen dabei keine frühere Ansage.
Außerdem lässt `spendRunnerAccessTrashCredits` in
`card-runtime-deps-hosts.ts` die Trashzahlung am Ausgabenzähler vorbei zu.
Gegenprobe über `spendLimitSetup({ credits: 10 })`, Ansage 0, Zugriff auf
Stellwerk, Trash für 3. Guthaben 7, angerechnet 0. Bei Ansage 3 und
danach kostenlosem Trash von 124 verliert der Runner am Ende weitere 3
und behält 4. Keine Änderung an den Spielregeln im Chronikauftrag.

**Verschieben und Tauschen bei Runbeginn (04a.12.4g.2a).**
`run-start-other-fort-ice-move.ts` bindet `runStartIceMovement` an Run und
angegriffenes Fort. Aus den tatsächlich angebotenen Optionen wird je
öffentlichem Upgrade der Preis mit seiner Position im Fort übernommen.
Beim Passen bleibt eine unbezahlbare oder ziellose Fähigkeit außen vor.
Die Zahlung belegt das Herkunftsfort und die benutzte Quelle. Die beiden
ICE-Positionen zählen ab null. Eine mögliche Folgeauswahl führt nur noch
die jetzt nutzbaren Quellen. Private Zieloptionen bleiben in der Korp-Auswahl.
Gegenproben in `switchyard.test.ts` und `cross-coupling.test.ts` mit
gleichartigen Karten, mehreren Angeboten und schrumpfendem Guthaben.
Beim sofortigen Eintritt in Roadblock oder Sheet Pile gehört die Quelle
im Ereignis zum ICE. Für das bezahlte Upgrade gelten Quelle, Preis,
Herkunft und Platz aus `runStartIceMovement.payment`. Der Replay-Nachweis
vergleicht auch die Ereignisse.

**Stellwerk (04a.12.4g.2b).** Beim Bezahlen ersetzt der passende Run-Kopf
nur das neue Fort. Herkunft, beide ICE-Plätze, das gerezzte ICE und der
Preis bleiben sichtbar. Im Ausschnitt bleibt auch das Ziel erhalten.
`chronicle-switchyard.test.tsx` prüft die beiden Reihenfolgen mit Atlas,
gemeinsamen Verzicht und Siren. Bei zwei Credits entfällt die Umlenkung
nach der Zahlung. Bei drei Credits bleibt genau das neue Siren-Angebot.
Ein Angebot verschwindet nur bei gebundener
Zahlung, Verzicht oder Umlenkung. Nach einer Zahlung gelten die Angebote
des neuen Fensters. Bei sofortigem Eintritt in Roadblock belegt
`encounterStrengthRoll` Wurf und tatsächliche Auswirkung. Bei Sheet Pile
bleiben die Kosten neben der Frage und nach ihrer Beantwortung stehen.

**Kreuzkupplung (04a.12.4g.3).** Wie bei Stellwerk folgt der Preis
aus der Zahlung. Angebot, Tausch und Verzicht nennen die Position des
Upgrades im Root. Die Namen der beiden gerezzten ICE stehen mit ihrer
Position vor dem Tausch am jeweiligen Fort. Eine passende Überschrift
ersetzt nur das angegriffene Fort. Bei mehreren Kopien oder gleichzeitigen
Angeboten gelten nach Zahlung die neu angebotenen Positionen und Kosten.
Die zusätzlichen Listen der Definitionen und die Beschriftungen beider
Forts entfallen. `cross-coupling-chronicle.test.tsx` prüft Rücktausch,
gemeinsamen Verzicht, letzte Credits, aufeinanderfolgende Verschiebung
und Tausch sowie die sofortige Begegnung mit 93 und 703.

**Atlas und Siren bei sofortiger Begegnung (04a.12.4g.3b).**
Für die bezahlte Überlastung gilt `runStartStrength.sourceDefinitionId`,
für die Umlenkung `runStartRedirectSourceDefinitionId`. Die spätere
Begegnung darf die allgemeine Ereignisquelle belegen. Die Chronik
ordnet das Ergebnis der angebotenen Karte zu und zeigt nach Annahme
oder Verzicht den Wurf von 93 oder das Angebot von 703 genau einmal.
`chronicle-atlas-siren-encounter.test.tsx` prüft beide Würfelausgänge,
die anschließende Entscheidung, Aktionshinweise, Gruppierung und Replay.
Die Hinweise zu den Entscheidungen im gemeinsamen Runbeginnfenster
markieren das damalige Fort. Ein heutiges Exemplar derselben Definition
oder das angetroffene ICE wäre als Vorschau der Quelle nicht verlässlich.

**Neuordnung vor oder nach Stellwerk (04a.12.4g.2c).** `runStartReorderWindow`
verbindet das Angebot und den Verzicht mit den tatsächlich angebotenen,
gerezzten Quellen. `runStartReorder` belegt Auswahlbeginn, Bestätigung
oder eine unveränderte Lage bei weniger als zwei ICE. Die Bestätigung
ersetzt nur die zugehörige Frage in derselben Partie, im selben Run und
Fort bei gleicher Quelle, Position und Anzahl. Auch eine unverändert
bestätigte Reihenfolge ist gültig. Die Chronik behauptet keinen Tausch.
Die beiden verdeckten Reihenfolgen im Test `chronicle-herman-revista.test.tsx`
ergeben dieselben öffentlichen Ereignisse für beide Seiten und Zuschauer.
Ein neues Angebot nach einer Verschiebung oder der Neuordnung gehört
zum neuen Ereignis. Ein unmittelbarer Wurf oder die Frage nach einer
Verstärkung verdrängt die öffentliche Quelle der Neuordnung nicht.
Auch nach einem gemeinsamen Verzicht auf Stellwerk und Herman Revista
folgt der Eintritt genau einmal hinter beiden Entscheidungen. Öffnet
erst eine private Wahl das öffentliche Angebot, steht es bis zur Antwort
ohne Hinweis auf die private Quelle in der Chronik. Eine tatsächlich
vollzogene Bewegung bleibt als eigener öffentlicher Vorgang erhalten.
Nach Wurf oder beantworteter Verstärkung ist auch die zusätzliche
Subroutine der gewerteten Agenda 702 sichtbar. Die eigene Darstellung
der Herkunft und beider Positionen von Wasserspeier folgt mit 1028.

**Kartenbezug beim direkten Run (04a.12.4g.2d).** Der gemeinsame
Ereignistext hält die Bezeichnung für eine unbekannte Karte im Satz
getrennt vom Kartentitel für Chronik und Aktionshinweis. Ein direkter
Run ohne Kartenquelle und der Bezug eines Credits haben keine zusätzliche
Kartenzeile. Ein tatsächlich übergebener Titel bleibt auch dann erhalten,
wenn seine Schreibweise der Bezeichnung für eine unbekannte Karte entspricht.
`chronicle-reserved-run.test.tsx` prüft daneben die gebundenen Starts,
`chronicle-herman-revista.test.tsx` die private Wahl vor dem Angebot.

Weitere Prüfpfade sind Fortwechsel,
Run-Sequenzen, Zugriffe und eigenständige Karteneffekte.

**Fort und Position bei Begegnungskosten (04a.12.4b → 12.2).** In
`chronicle-encounter-tax.test.tsx` löst das Aktivieren von 535 im ersten
entfernten Fort den Eintritt im HQ aus. Der gleichzeitige Zählwert von
1026 ist auch bei 0 sichtbar. Beim Sofortpass von 93 nach Wurf 6 gehört
die Zahlung an Position 2, die Weiterbewegung führt zu Position 1.
Für 12.2 und 12.5 die eigenständige Darstellung des Wurfs, des
Derez und der automatischen Passage gegen die Stärkeänderung bei 1 bis 5
prüfen. Der native Sofortpass belegt die Positionen über
`passedIcePosition` und `runDestinationIcePosition`. Für die Würfelfolge
alle tatsächlichen öffentlichen Angaben einschließlich `amounts.dieRoll`
prüfen. Ein Kartenname oder der bloße Zielwechsel belegt keine Folge.

**Offene Spielsteuerung bei Headmaster mit Bodyweight (04a.12.4f.6b).**
Headmaster (1061) mit installierter Bodyweight Data Crèche (335).
Nach dem ersten Erfolg im leeren Archiv bietet `runner-main-actions.ts`
die Fortsetzung nach HQ oder F&E an. Beide angebotenen Starts scheitern
in `start-run-action-execution.ts` mit `ERR_INVALID_TARGET`. Dort wird
die Fortsequenz wie eine Entscheidung zum Bodyweight-Run geprüft.
Reproduziert aus `deferred-successful-run` in
`chronicle-bonus-run.test.tsx` vor dem Setzen der Sperre. Die Chronik
meldet die freiwillige Entscheidung erst nach Auflösung des Vorrangs.
Die getrennte Korrektur der Spielsteuerung steht aus.

**Offene Spielsteuerung bei Ghost Town (04a.12.4).** Ghost Town (1323)
mit zwei Virusmarkern, Ball and Chain (434) außen vor aktivem ICE 589 in
HQ. Nach `spend_1`, zweimal „Normal fortsetzen“ und dem Passieren des
äußeren ICE sind für den Eintritt 2 Credits fällig. Mit 5 Poolcredits
gelingt die Zahlung in der letzten Auswahl. Mit einem Poolcredit und
Chiba (191) öffnet sich die Finanzierung, aber `getLegalActions` bricht
vor dem Angebot ab. Die Bankhilfe ist in `encounter-entry.ts` noch
an `resolve_choice` (`rn`) gebunden. `legal-actions.ts` verlangt für
den offenen Eintritt `continue_run` (`r5`). Dieser bereits in der Basis
vorhandene Fehler braucht eine eigene Korrektur der Aktionsbindung.
Die Chronik darf keinen erfolgten Einzug für das offene Fenster anzeigen.

**Weitere Einzüge außerhalb dieser beiden Funktionen.** 04a.13 prüft
`payment/runner-event-payment.ts`, `spendRunnerTagRemovalCredits` in
`state-runtime-resolvers.ts` und `spendRunnerAccessTrashCredits` in
`card-runtime-deps-hosts.ts` jeweils mit Pool und zugelassenem
Kartenguthaben, zusammen mit 07, 12.7 bzw. 12.3. Die Stealth-Verluste in
`fort-run-side-families.ts` gehören zu 04b und 12.2. Installation,
Wartung und Trace verwenden die bereits unter 04a.1, 04a.4–5 und
04a.6–9 geprüften eigenen Zahlungsfunktionen. Der Poolpreis von Aubrey
in `runner-end-run-pair.ts` ist von den Startgebühren getrennt.

### Icebreaker verstärken

- 04a.11.1 bindet die abgebuchten Beträge. 04a.11.2.1 verdichtet die
  Anzeige mehrerer KI-Verstärkungen nur bei durchgehenden, reinen
  Poolzahlungen oder einer durchgehend kostenlosen Folge. Marker und
  verdeckte Beiträge bleiben bei ihrer jeweiligen Aktion.
- 04a.11.2.2 trennt Finanzierung (Chiba) und ausstehende Wirkung nach
  Zahlung (Aardvark). 04a.11.2.3 zieht die Gegenprobe für variable
  Stärke aus 12.2 vor. Bei Japanese Water Torture (249) vor ICE 444
  in den Archiven prüft `chronicle-variable-pump.test.tsx` aus beiden
  Sichten einmal +3 und dreimal +1 mit Zahlungen und ausstehenden
  Aktionen. Der ausgeführte Betrag ersetzt in der Meldung den Einzelwert.
  Die effektive Stärke aus `runnerCurrentEncounterBreakerStrength` bleibt
  auch mit zwei oder drei Strafmarkern erhalten. Bei Stärke 3 ist der
  Bruch möglich, bei Stärke 2 gesperrt. In 12.2 die Wirkungsdauer und
  Endstärke bei der Umstellung der Detailansicht erhalten. In 12.8 die
  tatsächlichen Verluste beim Runende und beim nächsten Zug mit
  `per-card-longtail.test.ts` abgleichen (zwei Aktionen, dann eine).

- Bei der Reaktion auf einen Bruch enthält der bezahlte Preis auch die
  Zusatzkosten. 04a.11.2.2b2.1 belegt einen Credit für die Runner-Hardware
  344 am Rauschwall, der selbst keinen Aufschlag erhebt. Die öffentliche
  Kennung `runnerHardwareAbility` bestätigt die Beteiligung. Der Rest nach
  Abzug der ausgewählten Subroutinen und der Kosten pro Fähigkeit kann
  mehrere Ursachen haben. In 12.2 die Einzelquellen aus der Kostenberechnung
  bis zur Anzeige prüfen, insbesondere die Kombination mit Fort- und
  ICE-Effekten. Die Summe allein belegt keinen Betrag je Quelle.

- Bei der Gegen-Trace nach einem bezahlten Bruch (1037) in 12.2
  `paid-break-countertrace.ts` und `chronicle-paid-break-countertrace.ts`
  zusammen prüfen. Das Ziel muss bis zum tatsächlichen Ergebnis erkennbar
  bleiben. Beim direkten Öffnen mit `paidBreakerReactionWindow` auch den
  vorzeitigen Erfolgston prüfen. Der Weg über den Verzicht der Korp
  meldet in 04a.11.2.2b2.2.2 bereits den noch offenen Versuch.

### Schutz vor dem Verlust installierter Karten

04a.11.2.2b3 belegt nach einem abgebrochenen Einsatz den Rez-Preis,
den unmittelbaren Verlust, ein offenes Fenster und bei Umbrella Policy
Zielwahl, Verzicht oder Schutz mit Verbrauch der Quelle. In 07c die
übrigen Schutzkosten in `damage/prevention-sources.ts` einschließlich
Rückgabe in die Hand, Tap, Überlastung, Marker und Folgefenster mit
04a und 08 abgleichen. Auch den Wechsel des Ablageorts über Microtech
Backup Drive in `damage/prevention-window.ts` vom Schutz und vom
tatsächlichen Verlust trennen. Leere Auswahl und mehrere Programme prüfen.

### Zahlung beim Verlassen des Spiels

- Bei der freiwilligen Ablage am Zugende gehören die öffentliche Wirkung
  `trash_source` mit Grund `end_of_turn` und die Hauptmeldung zur selben
  Handlung. Bei erfolgreicher Zahlung bleibt der Runner in der Aktionsphase.
  CHR-04a.10.4 prüft den Verlust bei neun und die Zahlung bei zehn Credits.
- Die Korp kann die Ressource bei einem getaggten Runner durch
  `trash_resource` entfernen. In derselben Aktion betrifft die Zahlung für die
  Ablage die Korp und die Verpflichtung beim Verlassen des Spiels den Runner.
  CHR-04a.10.5 prüft den getrennten Preis der Korp und die Abgrenzung zum
  bereits belegten Fähigkeitsweg über `trigger_ability`. Gegenprobe
  `chronicle-leave-play-payment.test.tsx` mit 5 → 3 bei der Korp und
  10 → 0 oder 9 → 9 beim Runner. CHR-07c prüft die tatsächliche Kartenbewegung.

### Abhängigkeiten der Trace-Zahlung

- 04a.6 und 12.6 prüfen die vollständige Abrechnung mit vertauschten Kopien und identischer öffentlicher Zahlung. Bei gleicher öffentlicher Zuordnung von 2 und 0 Credits muss auch der Beleg gleich sein. Die laufende öffentliche Auswahl in Modern Open nennt dagegen die tatsächlich gewählte Teilmenge. In beiden Blind-Profilen bleiben diese Angaben bis zum Reveal privat.
- Die Reihenfolge der Zahlungsfragen in `runnerTraceLinkPaymentSourceIds` folgt den nach interner Kennung sortierten Quellen aus `engine-runtime-internal/runtime-bootstrap-support.ts`. Die beobachtbare Reihenfolge in Modern Open kann dadurch von der internen Sortierung abhängen. Eine Umstellung auf Brettreihenfolge betrifft die Betragsangebote in `openRunnerBidPaymentChoice` und die zuerst genutzte Karte bei der KI-Auswahl in `selected-choices-for-decision.ts`. Die Zuständigkeit für Angebote und KI liegt gemäß [Projektblatt](Projektblatt.md) außerhalb der Chronikumstellung. Bei einer Änderung dort die Zwischenstände für unterschiedliche Guthaben und Kartentypen sowie die tatsächliche KI- und Replay-Zahlung mitprüfen.
- 04a.7 prüft den Zeitpunkt der Zahlung vor ausgesetzten Erfolgsfolgen in `run/encounter-printed-effects.ts` bei Programm-Trash, Net-Schadensprävention und Hardware Wrecker. 12.6 prüft den anschließenden Trace-Verlauf.
- Die Gegenprobe aus 04a.7 mit Return Channel und Cinderella (440) öffnet nur eine Hardware-Auswahl. In 12.6 die vorzeitige Zeile mit 0 Hardware und 0 Schaden in `effect-details.ts` ausschließen und die tatsächliche Wahl getrennt prüfen. Bei Fragmentation Storm (458) mit Rundumversicherung (398) in 12.6/12.7 die Zielwahl, die Auflösung ohne erneuten Trace-Start und die Quelle der Verhinderung prüfen. Bei Verhinderung schützt die Versicherung das Programm. Die Run-Sperre stammt vom ICE.
- 04a.9 und 08 prüfen bei ausgesetzter Net-Schadensprävention (72) und Hardware-Auswahl (440) den tatsächlich gebuchten Zuwachs für Hacker Tracker Central. Der frühe Rückgabewert in `encounter-printed-effects.ts` belegt noch keine öffentliche Countermeldung.

### Gewinne mit eigener Berechnungsgrundlage (04b.1)

Bei einem Gewinn für die im letzten Korp-Zug erzielten Agendapunkte
gehören die öffentlichen Punkte und die ausgezahlten Credits zum selben
`gain_credits`-Effekt. `lastCorpScoredPoints` bleibt an dessen `effectId`
gebunden. Ein späterer Punkteverbrauch ändert die Grundlage nicht.
Die Engine zählt über die öffentlichen Spielereignisse weiterhin die Einsätze
im laufenden Runner-Zug. Die Anzeige liest jeden Gewinn in der Reihenfolge
der Effekte. Ein zweiter Gewinn mit demselben Betrag und derselben Quelle
bleibt eigenständig. Der Kontostand erzeugt keine weitere Auszahlung.
Die Probe in `chrysalid-matrix-insider-trading.test.tsx` verwendet zwei
reguläre Aktionen und zusätzlich zwei kontrolliert kombinierte Effekte.

### Getrennte Gewinne und Tausch (04b.2)

Ein abgeschlossener Tausch hat einen eigenen öffentlichen Beleg mit
Quelle, Richtung, entfernter Publicity und tatsächlicher Gegenleistung.
Bei Videorechte belegt der Saldo von 4 auf 10 denselben Gewinn von
6 Credits. Der Saldo allein erzeugt keine Meldung. Zwei aufeinanderfolgende
Tauschvorgänge oder ein zusätzlicher Effekt mit eigener `effectId`
bleiben getrennt, auch bei gleichem Betrag und gleicher Quelle.

Die Chronik zeigt den Tausch im sichtbaren Ergebnis. Ersetzt eine spätere
Antwort die Frage, behält der Tausch seinen Platz am ursprünglichen
Ereignis. Ein öffentlicher Gewinn, der als eigener Effekt erscheint,
verhindert diese Verdichtung nicht. Hängt der Gewinn dagegen am Titel,
bleibt dieser erhalten. Für die Agendapunkte gilt dieselbe Formulierung
in beiden Fällen. Bei der Installation des WuTech-Prototyps über den
Ersatzteilkatalog erscheint die Gutschrift von 1 Credit genau einmal.

`chrysalid-matrix-vid-rights.test.tsx` prüft die echten Tauschvorgänge
und die Installation mit Replay. Die zusätzliche Kombination eines Tauschs
mit dem Anfang, dem Angebot oder dem Abschluss einer Suche ist synthetisch.
Bei Pico und der ICE-Typwahl nach dem Rez übernimmt die Anzeige die
Handlung des vorigen Schritts. Die eigenständige Gegenleistung liest
sie aus dem ursprünglichen öffentlichen Ereignis (`ownOutcomes`).
Die Tests zur Stack-Inspektion und zur Kalibrierstation ergänzen
kontrollierte Tauschbelege. Der Beleg bleibt am Ursprung, auch wenn
die abgeschlossene Handlung in eine spätere Zeile wandert.
Die vollständige Übertragung der Suchfolge bleibt in 05c. Für 12 die
weiteren Publicity-Änderungen und Reaktionen mit dem Tausch abgleichen.

### CHR-05a.2 · Gebundene Ergebnisliste

Einzel-Expose (Puls L-2), optionale freie Wartung (Nur eine Kleinigkeit)
und weitere Kombinationen bereits unterstützter Gewinn-/Ziehbelege:
`chronicle-flow-cursor.ts` und die tatsächlichen Expose-/On-play-Owner
publizieren die Belegbindung vor Unterbrechung. `chronicle-receipt.ts` und
`chronicle-sequence-projection.ts` prüfen Phasen, genaue Effekt-/Messplätze,
Quellen und die kontinuierliche Zielposition. `sequence-presentation.ts`
und `result-list.ts` nutzen die geprüfte Herkunft und strukturieren die
Belege für `ChronicleEntry` als sichtbare Liste unabhängig vom Detailmodus.
Native Engine-/Web-Proben sowie synthetische Misch-/Konfliktgegenproben
siehe [Ablaufvertrag](Ablaufvertrag.md#chr-05a2--öffentliche-ergebnisliste-für-gebundene-fortsetzungen).
Andere Chronikfamilien und die vollständige Ein-Ansicht-Migration bleiben offen.

## Vom Detail in den sichtbaren Eintrag

Die gebundenen Ergebnislisten aus CHR-05a.2 zeigt `ChronicleEntry` zusätzlich als Liste in jedem Detailmodus. Sonstige bisherige Einträge zeigen Titel und Aktionsmarke, ab medium auch Beschreibung, Kategorie, Chips und ergänzende Quelle, bei full zusätzlich Kartentext. Bei zusammengefassten Einkünften ist die vorhandene Beschreibung auch in simple außerhalb des Klappbereichs sichtbar. Nur die Einzelposten liegen darin. Für 14a ist je Zeile die Darstellung **ohne Öffnen** gegen die früheren Angaben zu prüfen. Beträge über die zugängliche Münzdarstellung vergleichen. Reine Kategorie, wiederholte Seite, Satzdaten und Regeltext dürfen als Metadaten oder Karteninformation erreichbar bleiben.

| Leser der Basis | Ergebnis und Ziel der Prüfung |
|---|---|
| `event-supplements.ts` · lines, add und dynamische payments | 04a/07a/b · hostedRemaining, recurringLoaded, rezPaid, installCost, paymentPool/Hosted/Temporary/Extra, replacedDecks, memoryAfter/Freed, returnedPrograms, sourceTrashed in Zahlungs- oder Bewegungsfolge. |
| derselbe Leser | 06/12.3/12.4 · revealedCount, exposedPosition, stackShuffled, storedAccessCount, highlighterAccess, freeAccessTrash, selectedServer, selectedIce, pendingTrash, mergedGain/Lose, zurich, stealCost am konkreten Ziel. |
| derselbe Leser | 08/09/11/12.1/12.2/12.8 · fortIceMoveOffered, pumpTotal/Details, breakCost/Surcharge, passedIce, fangLock, hackerTracker, purgedType, citySurveillance, Tagbestand und debtPaid bei ihrer Handlung. |
| `localized-event.ts`, `localized-choice.ts`, `event-details/run-progress.ts` | 12.1, 12.2, 12.5, 12.6, 12.7 · temporäre Begegnung, Stealth offen/verloren, Abbruchkosten und kein Zugriff, Wartungszahlung, Gebote, Trace-Ausgang und Social Engineering. Quelle und Ziel aus Chips erhalten. |
| `effect-detail.ts`, `localized-effect.ts`, `effect-details.ts`, `effect-outcomes.ts` | 04/08/10/11/12.1–12.3, 12.6, 12.8 · Restguthaben, dauerhafte Aktion, Skivviss, Ziel und Marker, Schaden und Ablagezahl, unverhinderbarer Anteil, Tags und aktueller Bestand, Umleitung, Begegnungssteuer und Fortsetzung, automatisches Passieren, Zugriffszahl, Hardware und Runende. |
| `event.ts`, action-* und choice-* ohne Übersetzer | 12.9 · Abweichende Zusatzangaben wie Verlust nach erfolgreichem Run, Ablaufdauer, Countergrund, Subroutinenfortsetzung und Restschaden mit obigen Fachzeilen abgleichen. Erklärung der Kartenregel und tatsächlich eingetretenes Ergebnis trennen. |

**12.9c.1 · Subroutinen.** Sobald ein Ereignis `resolve_subroutine` enthält,
verwendet `effects.ts` auch beim deutschen Direktaufruf die gemeinsame
Übersetzung. `chronicle-detail-localization.test.ts` vergleicht die
Effektgruppen und prüft TKO 2.0 von der nativen Fortsetzung in
`run-continuation-execution.ts` bis zum Panel und Replay. Runende und
Aktionsverlust stehen an derselben Subroutine. Die nächste Aktion ist bei
vorhandener Ordnungszahl bestimmt, andernfalls bleibt sie vorgemerkt.
Verdeckte Effekte liefern keinen Zusatz. Bei mehreren Schäden belegt die
Ablagezahl des einzelnen Effekts die Folge. Die Prävention des Ereignisses
darf nur einer eindeutig zugehörigen Subroutine zugeschrieben werden.
Bei Spot Check mit Fragmentfänger zeigt bereits das offene Fenster die
drohenden zwei Netzwerkschaden. Ein Fehlwurf erfordert ein entsprechendes
Ergebnis. `chronicle-sibyl-payment.test.ts` prüft die Nummer der Subroutine
und auch bei Verzicht die Forderung aus `amount` getrennt von `paidCredits`.
Die spätere Einlösung der Aktionsschuld bleibt in 12.8.

**12.9c.2 · Ergänzungen und Creditgewinne.** Beide Aufrufe verwenden
dieselben Texte für automatische ICE-Passagen, Begegnungskosten,
zusätzliche Tags, Zugendtrash, Flatline und einzelne Creditgewinne.
Die passende Runüberschrift trägt das Fort. Für 11 und 12.9 die
Tagmeldungen mit den Hinweisen in `action-cues.test.ts` vergleichen.

- **04b** · `successful-run-followups.ts` schreibt für 378 den Ertrag
  pro Quelle als `gain_credits`. Die Summen lösen keine weitere Gutschrift
  aus. Bei 374 gehören Anzahl der Rezzes und auszahlenden Quellen als
  `rezzedIcePayout` zum tatsächlichen Gewinn. Späterer Schaden durch 383
  kann Quelle und Anzahl des Gewinns so nicht verändern.
- **12.2** · `run-flow-runtime-hosts.ts` hält jeden Wurf als eigenen
  `icebreaker_strength_change` mit Quelle, Run, Fort, Wurf, Stärke und
  Zufallsnachweis fest. Das gilt auch bei freier Reihenfolge für 214/145
  oder zwei gleiche Programme. Der auslösende Run von 1279 behält seine
  Quelle. `chronicle-detail-localization.test.ts` prüft diese Fälle und
  die Kombination mit 306 bis ins Panel und zum Replay. Passiert der
  Runner bereits gerezztes ICE sofort, gehen alle Runbeginneffekte
  der Passage voraus. Ihre gewählte Reihenfolge bleibt erhalten.
- **11** · Bei 545 veröffentlicht `resolveAddTagImminentEvent` jeden
  tatsächlich erhaltenen Tag mit Quelle und damaligem Bestand als
  `add_tags`. Im selben Zugende folgen die Belege bei 374, 383 und 545
  in der Reihenfolge Auszahlung, Schaden, Tag. Eine offene Reaktion
  und ein verhinderter Tag erzeugen keinen Erhalt.
- **09b.1 · Verzögerter Korp-Abgang** · Der generische verzögerte
  Korp-Abgang nach Runende wird in `turn-end-runtime-resolvers.ts` erst nach
  dem tatsächlichen Wechsel ins Archiv als einzelner `trash_card`-Beleg
  mit `reason: delayed_corp_installed_trash_at_turn_end` erfasst. Der gemeinsame
  Chronikleser ordnet jeden Beleg seiner ursprünglichen Effekt-ID zu, auch in
  einer Schadens-/Rewardfortsetzung. Vormerkung, bereits abgegangene Quellen
  und Dubletten ohne erneuten Abgang sind keine neuen Ergebnisse. Die
  native Probe in `chronicle-detail-localization.test.ts` verbindet Puzzle,
  zwei physische Kopien, die tatsächliche Profilkopie durch House of Mirrors,
  beide Spielersichten, Zuschauer, Archivsicht, JSON/Replay und DE/EN/FR in
  allen drei Panel-Modi. Reporter und Archivdienst behalten ihren eigenen
  Ergebnisowner. Andere 09b-Familien und Cue-/Audio-Migration bleiben offen.

- **09b.2 · Tatsächlich öffentliche HQ-Abwürfe** · Der bestehende
  terminale öffentliche Beleg `faceupCorpHqDiscards` stammt aus
  `discardHandCard` und dem nach tatsächlichem offenen Archivabwurf
  geschriebenen Quellen-/Zielpaar. Der einmalige gemeinsame Leser
  verlangt kanonische Titel, erhält Erzeugerreihenfolge und physische
  Mehrfachergebnisse gleicher Definition. Eine private Auswahl ist
  keine öffentliche Folge; beschädigte vorhandene Bindungen und
  unvollständige Listen bei den belegten atomaren Auflösungen erhalten
  eine neutrale familienbezogene Ergebnisdiagnose, keine Teilbestätigung.
  Die unabhängigen Zahlungs-, Gewinn-/Verteilungs-, Zieh- und
  Archivdienstowner bleiben erhalten. Die reale Panelprobe
  `chrysalid-matrix-dumpster-cam.test.tsx` prüft diese Familie über
  DE/EN/FR, beide Spielersichten, Beobachter, alle Modi, JSON und Replay.
  Cam-Counter/Schwellen und weitere 09b-Familien bleiben unverändert
  beziehungsweise gesondert offen.

**12.9c.3 · Einzelne Effekte.** `effect.ts` bindet Direktaufrufe und
Panel an denselben Leser. `localized-effect.ts` bildet den Eintrag,
`effect-detail.ts` ergänzt belegte Folgen. Der Korpusvergleich in
`chronicle-detail-localization.test.ts` umfasst sämtliche Effektgruppen.

- **07c und 10b** · Beim Ersetzen einer Region bleibt das Archiv sichtbar.
  `redactedKind` schützt das Ziel auch bei öffentlicher Quelle. Bei
  Zugriffen trägt `chronicle-access-trash.ts` die veröffentlichten Ziele
  genau einmal. Eine aufgedeckte Quelle gibt keine private Folge frei.
  Bei 26 enthält `selfDestructTrashedCount` nur die weiteren Korp-Karten.
  Die Quelle kommt zusätzlich ins Archiv. Bei `damageResolved` liefert
  `damageAmount` gemeinsam mit Art und Ablagezahl den tatsächlichen
  Schaden für alle Sichten. Der Beobachter erhält keinen Effekt hinter
  der Sichtgrenze. Ein offenes Fenster belegt noch keinen Schaden.
- **07b und 10a** · Programmwechsel, Schadensaufschub, Fälligkeit und
  tatsächlicher Schaden stehen ausschließlich am sichtbaren Effekt.
  Die nativen Abläufe bei 1052 und 1049 in den Paneltests
  `chrysalid-matrix-jukebox.test.tsx` und
  `chrysalid-matrix-surge-suppressor.test.tsx` prüfen das Vorkommen
  je Folge. Beim offenen Fenster zählt die öffentliche Schadensursache.
- **08a** · Bei Markern auf allen installierten Icebrechern liefern
  `corp-zone-runtime-hosts.ts` und `access-effect-execution.ts` die Zielzahl,
  die öffentlichen Definitionen und die Summe. Der Leser ermittelt daraus
  die Menge je Ziel. Bei null Zielen meldet er die fehlenden Icebrecher.
  Virusmarker aus `run-end-counter-triggers.ts` nennen Zugang und Bestand.
  Spätere Kosten und Folgen gehören zur jeweiligen Auflösung.
- **10a und 12.5** · `turn-runner-start-runtime-resolvers.ts` veröffentlicht
  den Wurf in `dieRoll`. `turn-start-order-chronicle.test.tsx` prüft für
  384 alle sechs Ergebnisse, beide Spielersichten, Beobachter, DE/EN/FR,
  drei Detailstufen und Replay. Der tödliche Wurf liegt im neuen Zug.
- **11a** · Bei 525 und 545 hält die Chronik die [öffentliche Ursache](../engine-presentation-boundaries.md#tagvermeidung-bei-ziehen-und-zugende)
  vom Schutz und von gleichzeitigen Zahlungen getrennt. Bei 525 sind 347,
  373, 1054 und das erneute Öffnen nach der Korp-Zahlung geprüft, auch mit
  unterbrochenem Ziehen bei 719. Bei 374 und 545 bleiben Einnahme, Wahl,
  Verzicht mit tatsächlichem Tagbeleg oder Vermeidung mit 373 erkennbar.
  `chronicle-navigation.test.tsx` und `chronicle-detail-localization.test.ts`
  prüfen beide Seiten und Replay. Bei 525 mit 1054 und 724 bleibt die
  Ziehquittung auch beim folgenden Schadensfenster mit 273 erhalten.
- **11b** · Bei zwei aktiven Kopien von 545 trennt die öffentliche
  Effektfolge die erste Entscheidung, den tatsächlichen Tag und die
  nächste Frage. `chronicle-detail-localization.test.ts` prüft auch
  zwei direkte Tags, 373, 1054 mit null bis zwei Credits und den Wechsel
  von der Korp zum Runner beim selben Tag. Beide Spielseiten und die
  Beobachtersicht sehen die Belege im einzelnen Ereignis in DE/EN/FR.
  Alle Detailstufen zeigen die Auszahlung vor den Vermeidungen und verlinken
  den Beiwagen auch nach einer Runner-Antwort. Replay und Live-Ereignisse
  stimmen bei offenen und abgeschlossenen Entscheidungen überein.
- **11c.1** · Gewährung und tatsächlicher Verbrauch von 328 werden als
  getrennte öffentliche `tag_prevention`-Belege im selben bestehenden
  Ergebnisowner geführt. Zwei echte Gewährungen bleiben privat an die
  physische Quelle und öffentlich an eigene undurchsichtige Grant-IDs
  gebunden. Bei zwei 545 erscheint der tatsächliche Einmalverbrauch auch
  nach 1054-Zahlung, getrennt von Tagursache, Schildzahlung und Auszahlung;
  ohne durchgelassenen Tag bleibt die Gewährung erhalten. Beide nativen
  Verbrauchswege teilen den Owner, aktuelle JSON-/Replay-Fortsetzung und
  drei Sichten in DE/EN/FR sind geprüft. Der separate 12.9-Cuefall bleibt
  offen; keine Altformat-/historische Hashgarantie.
- **12.9d.1** · Der direkte Zugwechsel unterdrückt nur den Übergang,
  nicht die unabhängigen gebundenen Tagresultate. Vorhandene öffentliche
  Effekt- und Ereignisidentitäten trennen tatsächlichen Tagzugang, offene
  Schutzwahl, automatische Vermeidung und Einmalverbrauch. Der spätere
  bezahlte Abschluss erhält dieselbe öffentliche Ursache; ältere Gewährungen
  werden nicht erneut angekündigt. Cue und direkte Audioentscheidung
  verwenden dieselben bestätigten Ergebnisbelege, auch bei ausgeschaltetem
  Hinweis; Auszahlung und tatsächliche Zahlung bleiben unabhängig. Die
  nativen 374/545/328/1054- und Verzichts-/Nutzungsproben in
  `chronicle-detail-localization.test.ts` sichern beide Spielersichten in
  DE/EN/FR, JSON/Replay und den reinen Zugwechsel. Andere 12.9-Familien
  bleiben separat abzunehmen.

**12.9c.4 · Entscheidungen und Zuggrenze.** `effects.ts` wählt die
sichtbaren Effekte unabhängig von der Sprache aus. `turnStartSideFor`
ordnet Entnahmen, offene Reihenfolge und markierte Effekte demselben Zug
zu wie die Überschrift. Folgen des alten Zugs stehen vor denen des neuen.
Innerhalb jedes Zugs gilt die Reihenfolge der Belege. Ohne Zugkopf nennt
die Wahl die handelnde Seite. Mit Zugkopf entfällt das eigene Präfix.
- `turn-start-order-chronicle.test.tsx` und `turn-start-income.test.tsx`
  prüfen den Wechsel mit und ohne Abwurf, offene und beantwortete Fragen,
  gleiche Quellen und Ausschnitte. Beginnt das Fenster erst mit der
  nächsten Reihenfolgewahl, belegt `turnStartOrderOpened` mit passender
  Zustandsversion die Zugseite. Am Zugwechsel selbst bleibt die Aktion
  im bisherigen Zug. `chronicle-withdrawal-window.test.tsx` prüft Entnahme,
  anschließende Einnahmen und unabhängige Zahlungen.
- Bei 1244 trägt die Entscheidung den Gewinn. Bei Tagentfernung,
  Upgradetausch, Entwicklungsmarkern und dem Brechen einer Subroutine
  stehen die zugeordneten Folgen an der Aktion. Die jeweiligen nativen
  Paneltests vergleichen über `expectDirectDecision` auch Direktaufrufe.
- Bei 720 und 721 bindet `chronicle-advancement-placement.ts` die
  Platzierungen an die Quelle. Bei 721 belegt `corpStartOverloadAdvancePaid`
  zusammen mit dem öffentlichen Aktionsverlust den Verzicht auf die
  erste Aktion. Bei 722 zählt pro bezahlter Platzierung zusätzlich die
  lokale Effektnummer. `expectIndependentPlacement` prüft mit zusätzlichen
  Belegen, dass fremde Marker und Aktionsverluste getrennt bleiben.
- **12.9c.5a** · Bei einer Entscheidung übergibt das Panel an
  `shouldSuppressChronicleEventItem`, ob die aufbereitete Meldung ein
  Ergebnis enthält. Damit entfällt im Panel der zweite, deutsche
  Formatierdurchlauf. Geschützte Einzelfolgen bleiben ohne zusätzliche
  Leerbestätigung erhalten. Auch ein alleiniger Nachtrag wie die
  Hackmarkerwahl ersetzt die Bestätigung. Bei 525 bleibt die offene
  Tagvermeidung ohne vorzeitige Quittung sichtbar. Mit 373 entscheidet
  der Runner, mit 1054 die Korp. Die Folge bleibt beim unterbrochenen
  Ziehen mit 719 erhalten. `chronicle-navigation.test.tsx` prüft nativ
  beide Seiten, Verzicht, Nutzung und Replay mit und ohne 719.
  `chronicle-detail-localization.test.ts` prüft die
  Sichtbarkeit der Wahlbeispiele in allen drei Sprachen.
  **08a.1** · Bei gebrochenem ICE bindet die gemeinsame `counter_change`-
  Quittung je Pattel-Quelle den tatsächlichen Run, die installierte ICE-
  Position und öffentlichen Zielnamen nur bei erlaubter Sicht. Mengen,
  Bestand, offene Prävention, bezahlte Verhinderung und Schutzverbrauch
  werden pro tatsächlichem Ergebnis angezeigt; Pox bleibt unabhängig.
  Ein Zuweisungsergebnis verlangt die vollständigen typisierten Belege;
  vollständig oder teilweise fehlende Herkunft wird diagnostiziert statt
  als Gesamtsumme am ersten Ziel angezeigt. Eine öffentliche Zieldefinition
  verlangt ihren Katalogtitel; nur tatsächlich verborgenes ICE bleibt ohne
  Namen an seiner Position. Die Runbindung gehört zum
  aktuellen Pending-Vertrag und bleibt über Präventionswahlen erhalten.
  Aktuelle native JSON-/Replay-Gleichheit ist geprüft; historische
  Pending-Zustände ohne Pflichtbindung erhalten keinen Ersatzpfad.
- **12.9c.5b.1** · Bei der ersten Gegenprobe mit 103 Wahlereignissen
  wichen zwei Sichtbarkeitsentscheidungen ab. Fall 137 enthält einen
  geschützten Effekt ohne Zahlungsbeleg. Fall 192 belegt die Zahl
  der Marker auf gebrochenem ICE. Die Sichtbarkeit stimmt jetzt zwischen
  Direktaufruf und Panel in DE/EN/FR überein. `accessPaymentDecision` und
  `brokenIceVirusStep` führen die Angaben zur deutschen und übersetzten
  Ausgabe. Die alten deutschen Zweige, einschließlich der aus dem Marker
  abgeleiteten Zahlung bei 126, sind entfallen. `action-cues.test.ts`
  prüft geschützte Folge, Zahlung, Zugriffsschaden und den gemeinsamen
  Tonpfad mit und ohne Hinweis. Beim Runende folgen Markerwahl und
  Markeränderung auf den Zugriff samt Agendapunkten. Bei 1245 nennen
  Chronik und Hinweis die eingesetzten Entwicklungsmarker und den
  tatsächlichen Kreditverlust. `chronicle-detail-localization.test.ts`
  prüft Angebot, Verzicht und Nutzung mit Replay und beiden Spielseiten
  sowie der Zuschauersicht. Im bekannten Runnerzug entfällt das eigene
  Akteurspräfix, die Korp-Antwort und der Hinweis bleiben zugeordnet.
- **12.3a** · Bei 1245 unterschieden sich zuvor Chronik, Zugriffsfenster
  und Preisanzeige der Wahl. Der gemeinsame Leser `access-payment.ts`
  ordnet Marker und Kreditpreis getrennt zu. `access-review-derivation.ts`
  prüft die Antwort ab dem gebundenen Zugriff nur bis zum nächsten Zugriff
  oder Run. Der Markerpreis der Korp-Option folgt derselben Quote wie die
  öffentliche Eröffnung. `match-surface-language.test.tsx` prüft beide
  Sichten, native und nummerierte Wahl, Nutzung, Verzicht, Ableitung ohne
  gespeicherten Zugriff und den Hinweis samt Schaltfläche im Runfenster.
  `access-review-derivation.test.ts` trennt gleichnamige Kopien und Undo.
  Ein Highlighter-Zusatzzugriff behält den Zahlungsbeleg neben dem Hinweis.
- **12.9c.5b.2** · Vor und nach der Speicherwahl bestimmen dieselben
  öffentlichen Angaben die Anzeige, die gebuchte Zahlung und die Zuordnung
  zur Eröffnung. Der Speicherstand erscheint einmal. Ein abgebrochener
  Austausch behält den öffentlich genannten Host nur bei passender Folge.
  Bei einem nachträglichen MU-Limit nennt der Eintrag alle getrashten
  Programme einschließlich Kopien und verlinkt nur ein Einzelziel.
  `program-install-memory-chronicle.test.tsx` prüft die tatsächliche Wahl
  mit und ohne Host, Abbruch, Nullkosten und synthetische Mehrfachziele.
  Die Gegenprobe mit 527 und 357 nach einem Zugriff gehört zu
  `per-card-followups.test.ts`. Die Rungruppe liefert den Fortkontext.
  Beim Tausch über 716 und bei der Reserve 1221 tragen die benannten
  Installationen ihren Preis selbst. Auch dann bleiben die zur Freigabe
  getrashten Programme sichtbar. Die Rückkehr eines anderen Ersatzteils
  folgt der Installation. Der Host kann sich durch die Wahl des Gasts
  ergeben. Gegenproben mit 245, zwei Kopien von 226 und der Installation
  von 227 beziehungsweise 264 stehen in der Speicherprobe und in
  `program-reserve-presentation.test.tsx`.
  Bei der Rückkehr eines Ersatzteils nach einem nachträglichen MU-Verlust
  bleiben Rungruppe und Einzelziel erhalten. Tausch und Reserve nennen
  auch bei vollem Host das tatsächliche Installationsziel.
  Wird die Reserve schon bei der Rückgabe auf die Hand freigesetzt,
  ist sie sowohl im offenen Tausch als auch im zusammengefassten Ergebnis
  sichtbar. Die Anzeige übernimmt diese öffentliche Folge in Ereignisreihenfolge.
- **07b.1 Vollhost-Nachweis** · Ziehen mit Installation bei 719 auf dem
  tatsächlich vollen Imp (2 MU): Der native Erfolg bindet die gewählten
  öffentlichen Gäste, den installierten Ziel- und Hostbeleg, den tatsächlichen
  Preis und keinen weiteren Klick. `drawAndInstallDetail` verwendet die bereits
  gemeinsame Hostdarstellung; die abgelöste offene MU-Fortsetzung darf nicht
  als eigenständige generische Installation mit privatem Ziel zurückfallen.
  Leere Auswahl schützt das verborgene Handziel und lässt Gäste/Kosten unverändert;
  ein unzureichender nichtleerer Teil wird ohne Zustandsänderung abgelehnt.
  Native Fälle in `tests/maintenance-window/look-what-turned-up/` und echte
  Chronik in DE/EN/FR, simple/full, beide Sichten und Beobachter. Andere
  Installationsfamilien bleiben außerhalb dieses Nachweises.
- **12.9c.5b.3** · Beim Passieren gerezzten ICE meldet die Subroutine
  die Pflicht für den weiteren Run. Erst beim Weitermachen entstehen
  in `passIceProgramTrash` pro Auslösung eine Auswahl mit öffentlicher
  Anzahl, eine wirkungslose Auslösung bei null Programmen oder die
  tatsächlichen Verluste. Ein Ergebnis und die nächste Auslösung können
  dieselbe Handlung betreffen. Nur die erste Auflösung bestimmt deren
  Verlustzahl. Für die spätere Auswahl wird kein weiteres Programm gezählt.
  Die angebotenen Aktionen und die privaten Optionen bleiben unverändert.
  `captureRigLosses` und `rigLossText` verwenden dieselben Sichtgrenzen
  und Zielzonen wie beim Zugriff. Programme auf einem Host gehen einzeln
  ein. Verdeckte Namen bleiben auch nach dem Wechsel in die Ablage
  geschützt. Die Chronik übernimmt die Ursache aus dem öffentlichen
  Schritt. Gegenproben mit 488, zwei aktiven Auslösungen, 245 und zwei
  Kopien von 226 in beiden Spieleransichten und als Zuschauer, einschließlich
  künstlich verdecktem Host. Die Verlustmeldung bleibt vor dem
  Ersatzteilangebot von 1324 stehen, die wirkungslose Auslösung vor
  dem Tag-Angebot von 734 oder dem privaten Blick von 698 beim Run
  auf das Archiv. Mit der Antwort entfällt nur die zugehörige Frage.
  Vor dem nächsten ICE und dem Root tragen Eröffnung und
  Entscheidung das angegriffene Fort, sofern die Runüberschrift es
  nicht bereits nennt. Beim Abbruch gilt weiter die getrennte Angabe
  `jackOutAvoidedProgramTrashDefinitionIds`.
- **12.9c.5b.4** · Bei gewerteten Agenden bindet
  `public-choice-context.ts` das öffentliche Angebot an die offene
  Karte im Punktebereich und die Zugvorschau. Die Antwort über
  `scoredAgendaStartDrawDecision` und `selectedAdditionalDrawCount`
  steht für die Wahl einer zusätzlichen Ziehung oder den Verzicht.
  Beim Auslassen der Pflichtkarte trägt die öffentliche Markeränderung
  die Entscheidung. Der private Wahlschlüssel entfällt. Der sichtbare
  Eintrag nutzt in allen Sprachen den Kartentitel aus dem Katalog.
  `chronicle-detail-localization.test.ts` prüft die tatsächlichen
  Spielabläufe von 411, auch mit einer zweiten Kopie, der Auszahlung
  von 410 und dem getrennten Markereinsatz von 1104, in Liveansicht
  und Replay. Auch vor dem Reserveangebot von 1243 bleibt die
  Entscheidung sichtbar. Das Würfelangebot von 25 hat eine eigene
  Quelle und überschreibt die laufende Antwort nicht. Bei abweichendem
  Zug, Markerbestand oder abweichender Menge bleibt die Frage erhalten.
  Die spätere Kartenaktion von 411 bleibt eigenständig.
- **11c.2 · Öffentliche Würfelfolge zu Zugbeginn** · Die native optionale
  Würfelquelle bindet tatsächlichen Angebotsursprung
  `createdAtStateVersion` und physisch geprüften Root-Cursor vor Suspension.
  Bestehender `ChronicleFlowCursor`, geschlossener Receipt `turnStartTagRoll`
  und `projectChronicleSequences` verbinden Angebot/Verzicht/offene Serie/
  exakt beanspruchten terminalen Effekt; keine parallele Verlaufshistorie.
  Frage und Zwischenstand werden ausschließlich bei durchgängig belegter,
  widerspruchsfreier Gruppe verdichtet. Pflichtbeleg fehlt im gelieferten
  Fenster, echter Ausschnitt, Lücke und Konflikt bleiben unterscheidbar.
  Agendaantwort/Zahlung/Schutz und unabhängige tatsächliche Wirkung bleiben
  erhalten; der fachliche Würfeladapter wertet allgemein verworfene Gruppen
  aus, auch bei Ergebnis gegen Verzicht. Widersprüchliche Terminalansprüche
  erzeugen keinen positiven Cue/Ton. Vor jeder Antwort werden Quelle und Serie
  vor Kosten/RNG geprüft.
  Tatsächlicher Empfang kann vor einer eigenständigen Schadens-/Rewardfolge
  eintreten. Der native bestehende Caller behält die tatsächliche Serie und
  Menge; ein einzelner öffentlicher Empfangsmarker belegt den Zeitpunkt ohne
  zweite Entscheidung, Schritt oder mechanische Menge. Der kartenspezifische
  Leser bestätigt Tags erst am genau gebundenen Terminal (kein Doppelton);
  Panel und Cues verwenden dieselbe allgemeine Kontinuitäts-/Segmentauskunft
  der gemeinsamen Ablaufprojektion, auch für akzeptierte gemischte Revisionen.
  Beim isolierten späteren Empfang ohne Quellenbeleg bleiben generische
  Tatsachen. Nur das neue Präsentationscursorfeld in den zwei betroffenen
  Pending-Varianten und derselben exakt geparkten Corp-Fortsetzung bleibt
  außerhalb des mechanischen Hashes; alte fehlende Herkunft wird nicht geraten.
  Null Tags sind tatsächlicher Abschluss.
- **09a.1** · `resolveCorpMandatoryDraw` führt zuerst die Ziehung aus.
  Die Pflichtkarte und vollständig gezogene Zusatzkarten haben jeweils
  eigene Belege. Beim Einsatz des Franchisemarkers von 1104 und Zustimmung
  bei 411 gelangt eine Karte ins HQ. Im Panel steht nur die Wirkung von
  411. Eine Auswahl von 29 hält Karten zunächst zurück. Die passende
  Antwort entfernt die offene Frage. Basis, Zusatzmenge, Rücklage und
  tatsächlicher HQ-Zugang müssen dabei zusammenpassen. Beim Scheitern
  nennt `mandatoryDrawDetail` in allen Detailstufen die erreichte Menge,
  den Ausgang und die Zusatzquellen. Native Proben mit 0 bis 3 Restkarten,
  allen drei Sichten, Sprachen und Replay in
  `chronicle-detail-localization.test.ts`. Direkter und lokalisierter
  Aufruf verwenden denselben Pfad.
- **09a.2** · `corpDrawReplacement` und `groupDrawReplacementDetail`
  verbinden Entnahme, Rücklage und HQ-Zugang der Strategieplanungsgruppe
  für alle drei Sprachen und den deutschen Direktaufruf. Die bisherige
  Schätzung in `choice-card.ts` ist entfallen. `chronicle-detail-localization.test.ts`
  prüft Pflichtziehung, Basisaktion, 411, 500 und 1154 mit Liveansicht,
  Beobachtersicht und Replay. Bei 21 bleibt die spätere HQ-Bewegung
  getrennt. Bei 648 und dem Abwurfprotokoll nennt ein gemeinsamer Eintrag
  beide Quellen. Über `corpDrawResultEffectId` bleibt eine weitere
  gleich große Ziehung derselben Quelle erhalten. Auch beim gleichzeitigen
  Creditgewinn erscheint die Ziehung einmal. Bei 683 steht die Neuordnung
  vor der Ziehung.
  Belege in `chronicle.test.ts`, `optional-score-draw-presentation.test.tsx`,
  `corp-hand-discard-presentation.test.tsx` und `draw-run-alternatives-chronicle.test.ts`.
- **09a.3** · `corpDrawChoiceOpened` beschreibt die Ersatzauswahl für
Pflichtziehung, Basisaktion und Karteneffekte gemeinsam. Die Frage nennt
die öffentliche Quelle und die Anzahl zur Wahl stehender Karten. Der
vorläufige Zieheffekt zählt erst mit der Auflösung. Der Verlauf entfernt
nur die zugehörige Frage und bewahrt eigenständige Folgen wie die zwei
Credits von 507. Bei einer Versionslücke bleibt die Frage bestehen.
Eine Bindung an Quelle und Umfang der Neuordnung bewahrt den Ablauf von
683. Bereits ausgeführte HQ-Bewegung (674), Wahl der Ziehung (697)
und Installation mit Preis (707) bleiben von der Frage getrennt. Sobald
die Ziehung begonnen hat, sind Installationsmenge und Preis fest. Rez und
Abgang der alten Region bleiben bei 652 eigenständig sichtbar. Bei
1252 folgt das neue Reparaturangebot auf die Ziehung. Zwei gleich große
Ziehungen von 628 behalten jeweils ihre eigene Auswahl und Rücklage.
Belege in `chronicle-detail-localization.test.ts`,
`optional-score-draw-presentation.test.tsx`,
`draw-run-alternatives-chronicle.test.ts`, `assembly-yard-seven-chronicle.test.ts`,
`maintenance-window-chronicle.test.ts` und dem Engine-Test zu 1223.
- **09a.4** · Bei der Basisaktion und der Pflichtziehung folgt die Zahl
der Ziehgeräusche der bestätigten Menge. Der Ziehersatz mit 29 zählt
bei der Antwort alle gezogenen Karten einmal, einschließlich der Rücklage.
Die offene Wahl zählt noch nicht. 507 behält das Creditgeräusch und bei
628 kann die erste Auflösung die nächste gleich große Wahl eröffnen.
Belege in `action-cues.test.ts`, `local-action-sounds.test.ts` und
`chronicle-detail-localization.test.ts`.
- **09a.5** · Ziehen vor einer HQ-Bewegung nutzt bei 21 und 1154
`drawCorpCardsForAction`. Ein Ziehersatz hält den Beleg bis zur Antwort
zurück. `afterDraw` führt danach zur privaten Misch- oder Reihenfolgewahl.
Die Chronik nennt beide Quellen und zeigt die tatsächlich gezogene Menge
einmal. Bei vorzeitigem Ende von F&E entfällt die Folgeauswahl auch bei
null gezogenen Karten. Erst wenn die Zusatzziehung scheitert, nennt die
Chronik 29 als Ursache. Bei ausbleibendem Abwurf bleibt der Ziehbeleg
eigenständig. Der deutsche Sonderpfad für das Mischen entfällt.
Belege in `chronicle-detail-localization.test.ts`, `chronicle.test.ts`,
`classic-corp-assets-upgrades.test.ts` und `rip-statistical-analysis.test.ts`.
- **09a.5b** · `projectDrawDecisions` entfernt die HQ-Aufforderung
bei direkt anschließender Antwort mit passender Spielseite, Quelle,
Bewegung und Menge. Der Ziehbeleg bleibt bei der ursprünglichen Aktion
oder der Ersatzwahl. Eigenständige Ziehungen bleiben sichtbar.
`chronicle-detail-localization.test.ts` und
`rip-statistical-analysis-chronicle.test.tsx` prüfen die Ansichten
vor und nach der Antwort, Lücken und abweichende Antworten.
- **09a.6a** · Bei der Basisaktion kommt die Zahl aus dem tatsächlichen
Zugang in die Hand. Eine offene Reaktion vor der ersten Karte meldet nur
den Beginn. Bei regulären öffentlichen Karteneffekten wartet der erste
Ziehbeleg auf die Bewegung. Eine abgeschlossene Leerziehung behält
ihren Nullbeleg. Bei jeder Fortsetzung nennt der gemeinsame Zieheffekt
die ursprüngliche Quelle. Die Wahl der Korp verrät keine verdeckte Karte.
Belege in `chronicle-detail-localization.test.ts` zu 291, 307, 369 und 525
für beide Seiten, Zuschauer, Replay, alle drei Sprachen, Meldungen und Ton.
- **09a.6a.1** · `agenda-global-random.test.ts` prüft die offene
Gebühr sowohl bei freier Wahl als auch bei fehlendem Credit. Erst die Antwort
liefert die tatsächlichen Beträge. `chronicle.test.ts` trennt die erste
gezogene Karte von der späteren Zahlung.
- **09a.6b.1** · `RunnerDrawSummary` enthält für den Ziehersatz
die Quelle und die tatsächlich gezogene Zusatzkarte. Bei kurzem Stack
ist sie null. Die private Auswahl umfasst weiterhin alle gezogenen Karten.
Adapter und Basisaktion verwenden denselben Typ. Der interne Schleifenpfad
überträgt keine Kartenlisten mehr durch jedes Zwischenergebnis.
Neun Gegenproben in `chronicle-detail-localization.test.ts` sichern
leere, kurze und vollständige Ziehungen mit und ohne Gebührenunterbrechung.
- **09a.6b.2a** · Die Ziehgebühr verwendet für Zahlung, Tag und Schutz
denselben deutschen und lokalisierten Textpfad. Die Erkennung der
bestätigten Antwort wahrt das offene Vermeidungsfenster. Der eigenständige
deutsche Zahlungstext aus `choice-card.ts` entfällt. Native Proben prüfen
die Ursache, Verbrauch der Schutzkarte, Ziehgeräusch und jede Detailstufe.
- **09a.6b.2b** · Die bestätigte Ablage durch den Ziehersatz verwendet
den gemeinsamen Textpfad auch im deutschen Direktaufruf. Sechs native
Gegenproben prüfen Trash und Stackanfang mit direkter, unterbrochener und
kartengebundener Ziehung aus allen Sichten, in allen Modi und im Replay.
Die zusätzliche Sondererkennung für Heap-Ablage in `projection.ts` entfällt.
- **09a.6b.2c.1** · Die tatsächliche Rezentscheidung vor einer Runner-Ziehung
veröffentlicht den vorhandenen Effekt `rez_card`. Der gemeinsame Leser
unterscheidet die bewusste Auswahl von automatischem Rezzen und zeigt die
tatsächlichen Kosten. Bei Verzicht fehlt jeder öffentliche Rezbeleg und
die verdeckte Quelle bleibt unbekannt. Native Proben prüfen beide Seiten,
Zuschauer, DE/EN/FR, Replay, alle Detailmodi und die anschließende Ziehung.
- **09a.6b.2c.2.0** · Die Zahl der nach Zwischenabwürfen noch
auswählbaren Crash-Everett-Karten bleibt privat. Der nicht verwendete
öffentliche Kandidatenzähler entfällt am Erzeuger und im Sichtfilter.
Die native Ressourcenkontrollprobe unterscheidet den Abwurf einer alten
von einer gerade gezogenen Karte und prüft beide privaten Auswahlgrößen,
öffentliche Ergebnisse und Replay.
- **09a.6b.2c.2.1a** · Die bestehenden Chronikabläufe erhalten die
Belegarten `drawReplacementOpened` und `drawReplacementResolved`.
Die Engine bindet die tatsächliche Wahl an ihren öffentlichen Ursprung
und die Quelle. Private Anzahlen und Auswahlkennungen bleiben außen vor.
Shared-Proben prüfen Wiederholung, falsche Bindungen und Verlaufslücken.
Sechs native Wege prüfen beide Seiten und Replay. Der gemeinsame
Choice-Erzeuger erhält den Wechsel von Creditfragen und Ersatzwahl.
- **09a.6b.2c.2.1b** · Die vorhandene Anzeigenprojektion entfernt nur die
gebunden abgeschlossene Ersatzfrage. Eine Lücke oder widersprüchliche
Quelle lässt sie eigenständig stehen. Rohereignisse bleiben unverändert.
Ein gemeinsamer Leser zeigt Angebot und tatsächliche Ablage auch neben
Zahlungen, Installation und Wiederinstallations-Belohnung. Die lokalen
Crash-Textblöcke in `draws.ts` und die erste Trefferwahl entfallen.
Zwölf native Abläufe und Spezialproben sichern alle Sichten, Sprachen,
Detailmodi, Replay und den Verbleib unabhängiger Ziehungen ab.
- **09a.6c.0** · Crash-Trash verwendet den gemeinsamen Handtrash-Owner.
Das tatsächlich offen ins Heap gelegte Ziel steht im vorhandenen
`trash_card`-Ergebnis. `drawReplacementTrashEffectId` bindet dessen
ursprünglichen Ereignisplatz vor dem Sichtfilter an die Ersatzquittung.
Der gemeinsame Effektformatter nennt Quelle und Ziel in DE/EN/FR.
Nur dieser genau gebundene Effekt ist bereits im Abschluss gemeldet.
Unabhängige gleiche Trashfolgen bleiben erhalten. Bei Rücklage fehlt der
Verweis zwingend. Shared verwirft fehlende oder widersprüchliche Effekte
und doppelte Ansprüche auf denselben Effektplatz.
Native Gegenproben prüfen beide Antworten, beide Spielersichten,
Zuschauer, Replay und zwei private Rücklagen mit gleicher öffentlicher Ausgabe.
- **09a.6c.1** · Der tatsächliche öffentliche Abwurf durch
Ressourcenkontrolle ergänzt die Zieldefinition im vorhandenen
`discard_cards`-Ergebnis. Der gemeinsame Effektformatter nennt Quelle und
Ziel. Der eigene Abwurftext aus dem Würfelleser und seinen Katalogschlüsseln
entfällt. Ein benannter Abwurf bindet genau eine Karte und scheitert bei
fehlenden oder widersprüchlichen Pflichtdaten. Native Proben prüfen den
unterbrochenen Zugang von einer und anschließend zwei Karten, den
öffentlichen Abwurf, beide Spielersichten, Zuschauer und Replay in allen
Sprachen und Detailmodi. Unausgewählte private Karten bleiben unbekannt.
- **09a.6c.2** · Acht native Kombinationen verbinden den Abwurf einer alten
oder frisch gezogenen Karte mit beiden Crash-Antworten und einer optionalen
Korp-Gutschrift über Investment Firm. Jeder öffentliche Präfix wird gegen
Replay und StateHash geprüft. Ziehmengen folgen der tatsächlichen
Stackbewegung, eine Rücklage wird gesondert berücksichtigt. Der tatsächliche
Abwurf, alle privaten Grenzen, die Entnahme des genau gewählten Ersatzes
und die gebundene Frage bleiben in allen Sichten, Sprachen und Detailmodi
erhalten. Weitere Korp-Antworten setzen die Ziehung fort, ohne doppelte
Ergebnisse. Die privaten Auswahlgrößen von acht beziehungsweise sechs
Optionen erscheinen nicht im öffentlichen Verlauf. Der Würfelbeleg nennt
das Auslösen des Creditgewinns, ohne nach dessen Abschluss eine weiterhin
offene Wahl zu behaupten. Den aktuellen Auswahlstatus führt ausschließlich
der gemeinsame Gutschriftbeleg.
- **09a.6c.3a** · Der echte Zieh-/Installationsablauf verwendet den vorhandenen
öffentlichen Ablaufvertrag mit einem geschlossenen Beleg für seine kanonischen
Ergebnisse. Bei kontinuierlichem Abschluss entfallen nur die früheren
kumulativen Beiträge. Tax, Rez, MU, Ersatz und Creditfolgen bleiben unabhängig.
Herkunft und Aktionsmarke bleiben bei der ursprünglichen Aktion. Native Proben
in `runner-specialized-draw-followups.test.tsx` verbinden alten/frischen
Abwurf, beide Ersatzantworten und Creditzuordnung. Die zusätzliche native
Probe `chronicle-draw-install-sequence.test.tsx` belegt gleichzeitigen
Eltern-/Auswahlstart, Replay, getrennte Nummern, Lücke, abgeschnittenen Anfang,
Undo, doppelte Lieferung und widersprüchliche Bindung. Der deutsche Direktaufruf
verwendet denselben Textpfad. `look-what-turned-up.test.tsx` behält Zahlung,
MU-Verlust, Unterbrechung und die einmalige Aktionsmarke.
- **09a.6c.3b** · Beide Completion-Profile nach Wartung und Wiederinstallation
verwenden denselben typisierten Belegleser und den vorhandenen Cursor.
Die Frage endet bei ihrer Antwort, kumulative Ziehbeiträge beim tatsächlichen
Abschluss. Ergebnis und nächstes Angebot derselben Quelle behalten getrennte
Belegplätze. Der zweite Installationsleser und beide Completion-Nachbarregeln
sind entfernt. Native Gegenproben in `completion-draw-followups-chronicle.test.tsx`
prüfen beide Ersatzantworten, reale Gebühren, Leerziehung, Verzicht sowie
unabhängigen Abwurf und Korp-Creditzuteilung. Wartungsziehen bleibt ausdrücklich
eine kontrollierte Regelvariante; Wiederinstallation verwendet reale Karten.
- **09a.6c.3c** · FirstDamage verwendet das vorhandene CompletionDraw-Profil
mit gemeinsamer Ablösung von Frage und Fortschritt. Der Cursor bleibt bei
Choice-Restoration unverändert und geht bei Ziehunterbrechung in den
vorhandenen Frame über. Eigener fester Startplatz 2 trennt das schon
berichtete Angebot von einer danach in derselben Aktion öffnenden
Korp-Einkommenswahl. Die separate Decoder-Einbindung, das Decision-Flag,
Presenter-Nachträge und die Nachbarregel entfallen. Native Proben in `first-damage-followups-chronicle.test.tsx`
und `first-damage-offer-restoration-chronicle.test.tsx` prüfen ursprünglichen
Schaden und spätere Auszahlung jeweils einmal, Geschwisterangebote,
Gebühren, beide Ersatzantworten, Nullziehung, Verzicht sowie suspendierte
Angebote über mehrere Korp-Zuteilungen. Die frühe Unterbrechung durch
Maintenance-Einkommen erzeugt den öffentlichen Ursprung erst nach dessen
Zuteilung, ohne vorgezogenen oder wiederholten Bericht.
Replay, Hash und Darstellung in
DE/EN/FR aus beiden Seiten und als Zuschauer bleiben erhalten.
- **12.9c.5b.5** · `hasChoiceSummary` verbindet Wartungsfolgen,
HQ-Auswahl, Neuordnung, Wertung mit Kartenwahl und Upgrade-Einbau mit der
gemeinsamen Anzeige und Sichtbarkeitsprüfung. Der deutsche Direktaufruf
enthält bei 1252 das Ziehangebot, bei 674 die HQ-Auswahl und bei 697 und
707 den lokalisierten Kartennamen mit Wahl. Die Wartung einschließlich
Zahlung und Leertrash nutzt durchgehend die Sprachkataloge. Verdeckte
Ziele bleiben in beiden Aufrufen anonym. Bei 683 entscheidet derselbe
Präsentationspfad über Beginn oder Abschluss der Neuordnung. Die Aktivierung
mit null oder einer verbliebenen Karte zeigt unmittelbar die tatsächliche
Ziehzahl. Belege in `draw-run-alternatives-chronicle.test.ts`,
`chronicle-maintenance-payment.test.tsx`, `chronicle-choice-progress.test.tsx`,
`maintenance-window-state-chronicle.test.ts` und `maintenance-window-chronicle.test.ts`.
- **12.9c.5b.6** · `deriveEventPresentation` entscheidet für jede
bestätigte Aktion über Hinweis und primären Ton. `useActionCueEvents`
verwendet die Auswertung desselben Ereignisses auch bei ausgeblendetem
Hinweis. Bereits lokal vertonte Aktionen erzeugen kein zweites Echo.
Schaden und eigenständige Ressourceneffekte behalten ihren Tonpfad.
Belege in `action-cues.test.ts` und `action-cue-history.test.ts`.
- **12.9c.5b.6a** · Bei öffentlicher Reparaturanzahl oder der Antwort auf
das zusätzliche Angebot nutzen auch deutsche Direktaufrufe den gemeinsamen
Wartungstext. Die Antwort fasst nur die durch `effectId` gebundene Reparatur
zusammen. Ein weiterer Effekt derselben Quelle bleibt sichtbar.
Belege in `while-were-at-it-chronicle.test.tsx`, `chronicle-overhaul.test.ts`
und `maintenance-window-chronicle.test.ts`.
- **12.9c.5b.7a** · Die vorhandenen gemeinsamen Choice-Owner erhalten
die vor dem Rückbau fehlenden öffentlichen Fakten: Installationshindernis,
Herkunft einer temporären Installation, Post-Bid-Linkfortschritt einschließlich
weiterer angebotener Wahl sowie die Zuordnung jedes Purge-ICE zu seinem Fort.
Offene Finanzierungs- und Erfolgsreaktionsphasen behaupten noch keinen
Linkfortschritt; nur ein tatsächlicher Fortschritts- oder Abschlussbeleg
verlangt dessen Mengen.
`chronicle-choice-facts.test.tsx` prüft die vier Gegenfälle, gleiche ICE an
verschiedenen Forts und beschädigte Bindungen. Die native SMC-Probe prüft
die Abweisung eines unbezahlbaren Ziels; gelieferte Abbruchgründe sind als
synthetische Eingaben gekennzeichnet. Native Signpost-/Springboard-Folgen
prüfen Enginebeleg, Replay und beide Sichten
sowie Zuschauer in DE/EN/FR. Keine neue Engine-Schnittstelle oder Paarregel.
- **12.9c.5b.7b** · Alle `resolve_choice`-Aufrufe verwenden denselben
lokalisierten Darsteller, einschließlich des deutschen Direktaufrufs.
Frühe Rig-/Hardware-Ergebnisse markieren ihren Ergebnisentscheid ausdrücklich.
Panel und Cues reichen ihn an die Unterdrückung weiter; die Effektanzeige
verlangt deren endgültigen Entscheid. Der Unterdrücker formatiert keine
zweite Wahlmeldung. Die sieben alten Choice-Dateien und vier ausschließlich
dafür benötigten Hilfsfunktionen sind nach ausdrücklicher Löschfreigabe
entfernt. Es gibt keinen Ersatzkatalog von Ergebnisfeldern.
Die Gegenprüfung erhält Ziel und genaue Position bei Einzelaufdeckung,
Karten-Ort-Paare bei Mehrfachaufdeckung, vollständige öffentliche Namenslisten
bei Teilkatalogen, tatsächliches Vorzeigen aus dem Stack auch vor MU-Klärung,
neue Würfelentscheidungen und die Zieh-/Mischfakten der Top-Five-Auswahl.
Leere Archiv- und Agendaauswahlen erfinden keine Kartenbewegung.
Archivtitel verwenden am Erzeuger und im gemeinsamen Leser dieselbe
Pipe-Titelliste wie die bestehende Archivaufdeckung; Kommas in einzelnen
Kartennamen bleiben erhalten. Native Department-/Washington- und
Reclamation-Proben prüfen Veröffentlichung, Teilkatalog, Replay und Hash.
Gypsys Agenda-Fortsetzung folgt dem veröffentlichten ID-Beleg, auch bei
einem fehlenden Katalogtitel; die gesamte öffentliche Namensliste bleibt erhalten.
Private Stackziele bleiben auch in Chips anonym; öffentlich verwendeter
Base Link und kostenlos gerezztes ICE behalten ihren eigenen Kartenbezug.
Die vorhandenen Direktproben prüfen Fakten, Sicht, Kategorie und Metadaten
mit den gemeinsamen Formulierungen; veraltete Würfel- und MU-Fixtures
verwenden aktuelle Belege. Neue Gegenfälle stehen in
`chronicle-choice-facts.test.tsx`, Kartenlinks in
`chronicle-card-references.test.tsx`. Dies schließt den Choice-Rückbau,
nicht die übrigen Fachfamilien oder die spätere Gesamtabnahme.

- **12.9c.6a** · Vor dem verbliebenen primären Ereigniseinstieg werden die
gemeinsamen Fakten vervollständigt. Bezahlte Runner-Trace-Markerentfernung
erhält ihre Markerart aus dem bestehenden Counter-Owner und ihre tatsächlich
bezahlten Credits aus dem gemeinsamen `paidCredits`-Beleg. Der
Ausführungsowner veröffentlicht ihn erst nach der Zahlung; Angebotskosten
und Nettoänderungen des Pools dienen nicht als Ersatzbeleg.
Zeitablauf und Agenda-Raub bleiben kritisch, der Spielstart bleibt in
der Systemvorbereitung. `chronicle-entry-facts.test.ts` prüft DE/EN/FR
für beide Spielseiten und Beobachter, ausdrückliche Nullzahlung,
fehlenden Zahlungsbeleg trotz Angebotswert, verschiedene Markerarten
sowie native Data-Raven-/Doppelganger-Aktionen durch Sichtprojektion,
JSON-Transport, Replay und Hash. Dies bereitet den Rückbau vor; der
verbleibende deutsche Ereigniseinstieg wird erst in 12.9c.6b umgeschaltet.

- **12.9c.6b.1 · Verzögerte Installation.** Der vorhandene Shell-Counter-Owner
  meldet die tatsächlich vorbereitete Menge und die aufgrund der validierten
  Zahlung ausgeführten Entnahmen. Die letzte bezahlte Entnahme mit offener
  MU- oder Zielwahl meldet 0 entfernt, 1 vorhanden und den bezahlten Credit;
  erst der tatsächliche Installationsabschluss meldet 1 entfernt, 0 vorhanden.
  Der Abschluss bindet Quelle und Zieldefinition getrennt, einschließlich der
  tatsächlich getrashten Programme, der gewählten endgültigen Unterart, des
  tatsächlich installierten Hosts und gegebenenfalls des bezahlten Agendapunkts. Installiert, entfernte Zielkarte
  und offenes Fenster sind ausdrückliche Ergebnisse; null Counter allein
  bedeutet keine Installation. Der automatische Zugstart veröffentlicht dieselben
  Ergebnisse in seiner vorhandenen Counter-Wirkung, auch bei einer offenen Wahl.
  Eine öffentliche numerische Bindung an den tatsächlich erzeugten Effektplatz
  verhindert die doppelte Darstellung desselben Belegs bei einer Startzugwahl,
  ohne spätere unabhängige Wirkungen gleichartiger Quellen zu unterdrücken.
  Die tatsächliche Entfernungshandlung (Zugstart oder bezahlt) bleibt auch
  beim Abschluss einer Ziel-/MU-Wahl gebunden. Der abgeschlossene Zugstart
  verlangt den Wirkungsslot; Preisfelder und Ziel müssen übereinstimmen.
  Widersprechen sich doppelt gelieferte flache und verschachtelte Belege,
  meldet der fachliche Leser den Konflikt. Der gemeinsame Chronikdarsteller verwendet den Zielkartenbezug und nennt die
  Quelle, Zahlung und gesicherte Folge im Titel für DE/EN/FR und den einfachen
  Modus. Der normale Installationspreis entfällt, nicht belegte Zusatzkosten
  werden nicht verschwiegen oder erfunden. Fehlende/widersprüchliche Belege
  führen zur Diagnose. `chronicle-delayed-install-facts.test.ts` verfolgt echte
  Aktionen, Sichtgrenzen, beobachtete Zahlungen, JSON und Replay; kontrollierte
  Eingabefehler sind getrennt markiert. Kein globaler Wechsel des deutschen
  Primäreinstiegs und keine Migration anderer Mechanikfamilien.

- **12.9c.6b.2 · Fort-Virusmarker nach Erfolgsruns.** Der vorhandene
  `virus_counter`-Owner mit Scope `attacked_server` bindet die tatsächlich
  wirkende öffentliche Quelle sowie den über `successfulRunServerId`
  feststehenden Erfolgsfort. Pox und Fait Accompli liefern je Quelle eine
  eigene öffentliche numerisch identifizierte Wirkung am tatsächlichen
  Run-Ende, statt das bisherige flache Aktionsfeld zu überschreiben.
  Der Beleg nennt Ist-Menge, Fort, Counterart und Rest; ein offenes
  Präventionsfenster weist die noch offenen Einheiten aus. Die Queue erhält
  Quelle und Ursprungsrun vor der Unterbrechung und meldet das Ergebnis
  bei `pass`, bezahltem Verhindern und automatischem Ladungsverbrauch,
  ohne aus einem späteren Run zu rekonstruieren. Null hinzugefügt ist
  ein nachgewiesenes Ergebnis, nicht der unterstellte Ausgang einer offenen
  Wahl. Positive Änderungen tragen die bestehende öffentliche Fortmutation;
  ihre widersprüchliche Bindung, fehlende Pflichtfelder und ungültige
  Wirkungsnummern werden diagnostiziert. Die gemeinsame Effektzeile nennt
  Menge, Rest, Quelle, lokalisiertes Fort und tatsächliche Präventionskosten
  auch im einfachen Modus. Mehrere gleichartige Quellen bleiben getrennt.
  `chronicle-fort-virus-counter-facts.test.ts` prüft native Run-/Zugriffs- und
  Präventionsaktionen, Sichtprojektionen, JSON, Replay-Hash und den echten
  ChronicleEntry DE/EN/FR; der enge Run-End-Owner-Test deckt die zulässige
  und unzulässige Erfolgsfort-Umleitung ab. Keine Änderung der Spielregeln,
  anderer Counter-Scopes oder des globalen deutschen Primäreinstiegs.

- **12.9c.6b.3 · Rungebundene Subroutine-Mehrkosten.** Der bestehende
  Quote-/Kostenowner erhält jede tatsächlich aufgelöste Runquelle samt Instanz,
  Definition und Betrag. Mehrere Exemplare bleiben getrennt; die gemeinsame
  Kostenberechnung trennt Subroutine-, Aktivierungs- und selektive Zuschläge.
  Erst erfolgreiche Revalidierung und Zahlung binden die öffentlichen
  Verursacher, Mengen und Bezug zum tatsächlichen Run/Fort/ICE in
  `breakCostReceipt`. Finanzierung bleibt `breakerCreditsPaid` mit eigenem
  Split; offenes Fenster oder schon bezahlte Fortsetzung erzeugt keinen weiteren
  Beleg. Die gemeinsame Ergebnisliste zeigt Betrag, Ziel und jede Ursache
  im einfachen und vollständigen Modus, DE/EN/FR, beide Sichten und Beobachter.
  Fehlende/widersprüchliche Bindungen werden diagnostiziert, nicht aus Preisen
  oder Kartennamen erschlossen. Nativ: `per-card-longtail.test.ts`,
  `chronicle-run-break-surcharge-facts.test.tsx` (zwei Virizz, bedingte andere
  Runquelle, tatsächlicher Mehrfachbruch und Gegen-Trace-Fortsetzung/Replay).
  Die bisherigen KI-Verbraucher behalten ihre ursprünglichen Quellenteilmenge
  über Positionsbezug zu den bestehenden Quote-Zeilen; keine Strategie-,
  Preis- oder Regeländerung und kein globaler Primäreinstiegswechsel.


- **12.9c.6b.4 · Würfelgebundene Run-Rückversetzung.** Encounter-/Choice-Owner
  und öffentliche Runprojektion liefern ein gemeinsames typisiertes Ergebnis
  vor Runende bzw. temporärem Cleanup. Ein offener Wurf ist kein Ergebnis.
  Gemeinsamer Chronik- und Cue-Reader unterscheidet Nichtwirkung, Wahl,
  tatsächlichen Abbruch, Rückversetzung und Fortsetzung ohne installiertes ICE.
  Native Gegenprobe: Vacuum Link auf installiertem und temporärem ICE,
  einschließlich verdeckter Zielposition und fehlendem Ziel; native
  Ereignisse durch PlayerViews/Beobachter, DE/EN/FR und simple/full.


- **12.9c.6b.5 · Gemeinsamer öffentlicher Primäreinstieg.**
  `formatChronicleEvent` normalisiert den optionalen Translator einmal
  auf `germanChronicleTranslate`; die bestehenden Diagnose-/Access-/Trace-
  und Rig-Owner erhalten diesen Kontext, alle übrigen Ereignisse gehen in
  denselben semantischen Formatter. Die redundante Inline-Routingliste und
  zweite deutsche Ausführung sind stillgelegt. Native Gegenproben binden
  wirkliche Counterentfernung und Zahlung, verdeckte Corp-Installation,
  Credit-Verlust/Access-Ersatz einschließlich unabhängig gutgeschriebener
  Runnercredits und zuvor abgenommene offene/abgeschlossene Run-Rückversetzung
  an vollständige Default-/Explizit-DE-Items und verbleibende Effektitems;
  DE/EN/FR, beide Seiten/Beobachter, Replay und relevante Panel-/Cue-Fakten
  bleiben maßgeblich. Eine unvollständige Quittung erhält keine Karte oder
  einen falschen Erfolgston. Neu hinzukommende Karten liefern die jeweils
  echte öffentliche mechanische Quittung an die vorhandenen Owner, nicht
  neue Falllisten am Eintritt. Weitere Fachfamilien, globale Detailmodi und
  Löschung verbliebener Legacy-Dateien/-Funktionen sind nicht Teil dieses
  Schrittes und bleiben gesondert offen.

## Zuordnung der aufgelösten Effekte

Der Ereignisbau vergibt lokale Nummern vor dem Sichtfilter. `chronicleEffectVisibility` unterscheidet öffentlich, eigene Seite und redigiert. Die Tabelle ordnet den gesamten Typ `ResolvedGameEffectKind` den Proben oben zu. Die Dateinamen nennen Einstiegspunkte unter `packages/engine/src`. Nicht jede Karte erzeugt eine eigene Effektzeile. Der Leser kann einen Beleg an eine bestehende Handlung binden.

| Schritt | Effektarten | Beispiele für Erzeuger |
|---|---|---|
| 04a | `add_hosted_credits`, `take_hosted_credits`, `pay_credits_or_lose_game` | `ability-engine/hosted-credit-addition.ts`, `ability-engine/effect-families/hosted-credit-effects.ts`, `ability-engine/effect-families/credit-effects.ts` |
| 04b | `gain_credits`, `lose_credits` | `ability-engine/effect-families/credit-effects.ts`, `game/engine-runtime-internal/turn-end-runtime-resolvers.ts` |
| 06a | `look_top_stack_take_matching`, `runner_stack_recall` | `ability-engine/card-implementation-runtime-lifecycle-immediate.ts`, `game/state/runner-stack-recall.ts` |
| 07a | `corp_hq_install_sequence` | `game/install/corp-hq-install-sequence.ts` |
| 07b | `ordered_runner_program_host` | `game/turn/runner-ordered-program-host.ts` |
| 07c | `prevent_runner_ice_trash`, `prohibit_installed_runner_trash`, `return_installed_hardware_instead_of_trash`, `trash_card`, `trash_source_when_empty`, `trash_source` | `game/corp/damage-control-reactions.ts`, `game/install/runner-corp-trash-prohibition.ts`, `game/install/runner-hardware-trash-replacement.ts`, `ability-engine/card-implementation-runtime-activated-costs.ts`, `ability-engine/hosted-credit-checkpoint.ts`, `game/turn/tagged-runner-end-source-trash.ts` |
| 08a | `counter_change` | `mechanics/single-virus-counter-removal.ts` |
| 08b | `purge_counters` | Säuberung über Aktionspayload, siehe unten |
| 09a | `draw_cards` | `ability-engine/effect-families/draw-effects.ts` |
| 09b | `discard_cards`, `matched_hand_discard`, `corp_root_departure` | `game/corp/resource-control-draw.ts`, `ability-engine/matched-hand-discard-window.ts`, `game/install/corp-root-departure.ts` |
| 10a | `damage`, `damage_pending` | `ability-engine/onplay-damage-continuation.ts`, `game/damage/turn-end-deferred-damage.ts` |
| 10b | `run_unbroken_subroutine_damage`, `fort_trash_damage` | `game/run/run-unbroken-subroutine-damage.ts`, `game/run/fort-trash-damage.ts` |
| 11 | `add_tags`, `remove_tags` | `ability-engine/effect-families/tag-effects.ts` |
| 12 | `add_bad_publicity`, `remove_bad_publicity`, `bad_publicity` | `ability-engine/effect-families/bad-publicity-effects.ts`, `game/corp/damage-control-reactions.ts` |
| 12.1 | `prohibit_server_run`, `required_install_run_pending`, `start_run` | `game/access/access-effect-execution.ts`, `ability-engine/card-implementation-runtime-lifecycle-immediate.ts`, `game/run/hardware-trash-restricted-run.ts` |
| 12.2 | `rez_card`, `icebreaker_strength_change`, `ice_strength_copy`, `runner_strength_bound_bypass`, `runner_breaker_stealth_drain`, `runner_strength_bound_ice_trash`, `runner_run_ice_rez_lock`, `bypass_ice`, `prevent_ice_subroutine`, `resolve_subroutine` | `game/install/install-card.ts`, `game/events/public-icebreaker-strength-changes.ts`, `game/engine-runtime-internal/run-flow-runtime-hosts.ts`, `game/run/encounter-strength-copy.ts`, `game/run/strength-bound-bypass.ts`, `game/engine-runtime-internal/card-runtime-deps-hosts.ts`, `game/run/strength-bound-stealth-trash.ts`, `game/card-implementation/card-implementation-run-deps.ts`, `game/run/next-approach-bypass.ts`, `game/run/hidden-subroutine-prevention.ts`, `game/run/encounter-resolution.ts` |
| 12.4 | `score_agenda`, `prevent_scored_agenda_bonus`, `steal_agenda` | `game/engine-runtime-internal/turn-effect-runtime-resolvers.ts`, `game/corp/scored-agenda/runner-score-bonus-interrupt.ts` |
| 12.7 | `negotiated_exchange` | `game/choices/negotiated-exchange.ts` |
| 12.8 | `lose_actions`, `gain_actions` | `game/turn/corp-start-overload-advance.ts`, `ability-engine/effect-families/resource-cost-link-effects.ts` |

Für `purge_counters`, `steal_agenda` und `bad_publicity` gibt es Leser in `effect-detail.ts`. Die Suche nach literalen kind-Zuweisungen in der Engine belegt für diese drei keinen eigenen Erzeuger. Die Fachprobe prüft die tatsächliche Mutation bzw. Aktion (Säuberung, `access/access-resolution-actions.ts`, Publicity-Zu-/Abgang) und trennt kontrollierte Effektproben davon. `negotiated_exchange` mit Punkten bzw. Publicity gehört zusätzlich in 12.4 bzw. 12, `resolve_subroutine` mit Trace in 12.6.

Zusätzliche Zeilen aus `effects.ts` außerhalb der Abbildung einzelner Effekte mitprüfen. 12.2 übernimmt Begegnungssteuer und automatisches Passieren. 12.6 den Hardwareverlust nach Trace, 11 den Tagbestand, 09b den Zugendtrash, 12.5 die Reihenfolgewahl, 12.8 das Aussetzen und 10a Flatline. Auch bei entfallender Hauptmeldung müssen eigenständige Folgen sichtbar bleiben.

## Drei durchgehende Proben

1. **Aubrey** · `run/runner-end-run-pair.ts` erzeugt bei zwei Credits und null regulären Klicks `end_turn` mit `runnerEndRunPairReceipt=paid`. Erst `engine-runtime-internal/turn-end-runtime-resolvers.ts` kann `runnerEndRunPairTurnClosed` setzen. Der Servercursor reagiert bereits auf die Aktion, die Webberechnung in `chronicleEndedSide` unterscheidet den Beleg. Die Kontextüberschreibung im Panel beeinflusst beide Seiten live, im Replay wird neu gerechnet. Zwei Archiv-Runs müssen unter Runner-Zug 2 verschwinden. D ändert diese Grenze nicht. Einstieg `chrysalid-matrix-aubrey-run-pair.test.tsx` plus Serverkontext. **02a umgesetzt** · [Gemeinsame Zuggrenze](../engine-presentation-boundaries.md#zuggrenze-in-der-spielchronik) über `nextTurnSide` und `atTurnStart`. Native Gegenprobe mit beiden Sichten, allen drei Modi, gespeichertem und berechnetem Präfix, Replay und Einklappen.
2. **Angel Gibson** · Die Engine veröffentlicht über `public-run-context.ts` Quelle, abgeworfene Definition, Druckpreis, HQ-Anzahl und choose/empty, danach shown/done. Bei positivem count wählt die Korp privat die Karten aus. Der Runner sieht sie anschließend privat und bestätigt. Serverfenster, Delta und Replay brauchen nur die erlaubten Quittungen. Vor 05b.1 band `isCompletedDiscardPriceHqReview` drei benachbarte Schritte; D führte stattdessen `paid_hq_review` im Sequenzmodell. **05b.1 (Nacharbeit 1)** verwendet den vorhandenen typisierten Cursor mit verbindlicher aktueller Herkunft in beiden nativen Choices, Shared-Belegleser, neutrale History und akzeptierten vollständigen Ablauf. Fehlende oder beschädigte aktuelle Herkunft wird vor Offenlegung oder Abschluss abgelehnt; kein Ersatzpfad. `isCompletedDiscardPriceHqReview` prüft nur diese Gruppe; `projection.ts` verschiebt ihre einzige Aktionsmarke, `discardPriceHqChronicle` liest die fachlich geprüfte Quittung. Unabhängige Folgen, Ausschnitt und Diagnose bleiben separat. Einstieg `rip-angel-gibson-chronicle.test.tsx` und `rip-angel-gibson.native.test.ts`.
3. **Ersatzteilkatalog** · `applyResolvedSearchToGripMoves` in der Suchauflösung, Mischen und `queueFoundGripInstall` führen von der Suche zur optionalen Installation. Auf der Basis lesen search-reveal und draws Einzelmeldungen, `isSupersededDrawInstallProgress` prüft die Fortsetzung. D führt `revealed_search_install` über Suchzustand und Installationswahl bis `chronicle-sequence-format.ts`. Die gemeinsame sichtbare Folge braucht bei zwei Credits den Suchpreis 1, beide vorgezeigten Handkarten, Mischen, kostenlose aktionsfreie Installation von Pico und Verbleib der F&E-Schnittstelle. Die folgende private Inspektion darf bei Fensterwechsel und Replay keine fremden Referenzen erzeugen. Einstieg `app/spare-parts-catalogue.test.tsx` und `tests/maintenance-window/spare-parts-catalogue/engine.test.ts`. CHR-05c.1 verwendet den gemeinsamen Cursor/Slot 7, den fachlichen Leser und die vorhandene Ergebnisliste statt der alten Suchfortschreibung. Die native Prüfung bindet Suchzahlung, leeren/einen/zwei Funde, tatsächliches Mischen, Verzicht/Unverfügbarkeit und den tatsächlichen Installationspreis einschließlich echter unterbrochener Zahlungsfortsetzung; FINAL-A scheiterte am legitimen Replay aus finanziertem Snapshot mit verkürztem Journal. Nacharbeit 1 bindet aktuelle Herkunft am tatsächlich geöffneten nativen Zahlungsfenster statt an ältere Journaleinträge; tatsächliche gekürzte und JSON-Fortsetzung sowie beide öffentlichen Abschlussfakten geprüft, 27 kontrollierte Herkunftsfehler (bisherige 20 plus 7) bleiben atomar abgelehnt. Die bisherigen übrigen Suchprofile und Picos eigene Sichtgrenze bleiben unverändert. Die gezielten Webproben behandeln beide Spieler/Beobachter, DE/EN/FR und alle drei Modi, Ausschnitte, kontrollierte Konflikte/Revisionen und unabhängige Folgen. Die Dot-Lieferprüfung ist keine lokale Codex-Abnahme.

**CHR-05c.2 · Suche und Inspektion am 80er-Fenster.** Nach fünf
Pilotereignissen und 75 Credit-Aktionen steht der Suchbeginn am Fensterrand.
Fünf weitere Aktionen verdrängen die Pilotereignisse einzeln. Für beide
Spielseiten liefern sechs aufeinanderfolgende Deltas jeweils den aktuellen
Vollstand. Gespeicherter Verlauf, `publicHistoryPrefix` und Replay ergeben
dieselbe zugelassene Chronik. Die Beobachtersicht wird separat projiziert.

Im Panel erscheinen Aktionsmarke, Suchpreis, beide Funde, Mischung,
aktionsfreie kostenlose Pico-Installation, gewählte Karte, Nullzahlung
und Abschluss der Restordnung jeweils nur mit dem verbliebenen Beleg.
Private Identitäten und Reihenfolge bleiben geschützt. Alle drei gezielten
Sprachfälle (DE/EN/FR) bestanden bei Dot und lokal in beiden Detailstufen.
Die unabhängige Abnahme umfasst statisches Markup und Delta-Anwendung.
Browser und Socket bleiben offen. Der Produktcode ist unverändert.

**CHR-05b.2 · Private HQ-Teilmengen und Transport.** Aus derselben
Sechserhand wählt die Korp zweimal in getrennten Verläufen je fünf Karten.
Die beiden Auswahlen unterscheiden sich. Die öffentliche Chronik bleibt für
jede Perspektive gleich. Nur die Korp erhält die Auswahl, nur der Runner
die anschließende private Ansicht. Nach Bestätigung endet das Angebot.

Die Installation vor der Aktivierung liefert den Startpunkt für die Deltas.
Bei allen drei Übergängen je Variante und Spielseite ergeben Chronikdelta
und View-Delta V1 nach JSON-Übertragung den jeweiligen Vollstand. Der
Wiedereinstieg aus gespeicherten JSON-Daten und beide Replays bestätigen
die Sichtgrenzen. Die Aktivierung trägt genau eine Aktionsmarke.
Alle drei gezielten Sprachfälle (DE/EN/FR) bestanden bei Dot und lokal in
beiden Detailstufen. Die unabhängige Abnahme umfasst statisches Markup.
Browser, Socket und Datenbank bleiben offen. Der Produktcode ist unverändert.

**CHR-05bc.3 · Gemeinsame Pilotprüfung und einmalige Auswertung.**
Der sichtbare Verlauf entscheidet, welche Belege zusammengehören.
Der längere Zugkontext liefert Züge und Klicks. Das Panel übergibt den von
`chronicleSequencePresentation` geprüften HQ-Plan an
`chronicleEventProjectionPlan`. Auch eine leere Liste ist verbindlich.
Nur der eigenständige Aufruf ohne Plan ermittelt die Gruppen selbst.

- **HQ-Durchsicht.** Die bisherigen Nachweise decken 0, 1 und 2 Karten
  sowie eine private Fünferauswahl ab. Ist bei vollständigem Zugkontext
  nur der Abschluss sichtbar, bleibt dessen Aussage erhalten. Er übernimmt
  keine Aktionsmarke aus dem ausgeblendeten Beginn.
- **Suche und Inspektion.** Beide Funde, Mischung, kostenlose Installation,
  Verbleib der anderen Karte und private Folge bleiben im rollenden Fenster
  und im Replay an die jeweils sichtbaren Belege gebunden.

Beide Kernfälle sind unabhängig abgenommen. Lokal und bei Dot bestanden
sechs gezielte Fälle in DE/EN/FR mit den Detailstufen `simple` und `full`.
Für `medium` gelten die früheren Nachweise. Kontrollierte Revisionen belegen
noch keine Rücknahme über den Server. Browser, Socket, Datenbank und die
vollständige Zahlungsprüfung bleiben getrennt zu prüfen.

**CHR-05bc.4 · Rücknahme nach privater Einsicht.** Vier gezielte
Dienstfälle prüfen HQ-Durchsicht und Pico jeweils mit Standardeinstellung
und mit der lokalen Option `allowHiddenInfoUndo: true`. Der native Verlauf
reicht bis zur offenen Runner-Entscheidung. Der Dienst erzeugt den
Abschluss und den zugehörigen Snapshot.

Standardmäßig bleibt der Abschluss erhalten. Der Dienst vermerkt den
gesperrten Rücknahmeversuch. Mit lokaler Freigabe stellt er die offene
Entscheidung wieder her. Die früheren Ereignisse behalten ihre Revision.
Der erneute Abschluss erhält dieselbe Ereignis-ID mit höherer Revision.
Eine andere gültige private Pico-Reihenfolge ändert den öffentlichen
Abschlussbeleg nicht.

Beide Spielersichten und die separate Beobachterprojektion binden die
Gruppe an denselben Anfang. Die vier Fälle bestanden bei Dot und lokal.
Die unabhängige Abnahme gilt für `InMemoryMatchStorage` mit manueller
KI-Taktung. Socket, Browser und Datenbank bleiben offen.

## Herkunft des Piloten und Abgleich

**D vom Erzeuger bis zur Anzeige** · Bei beiden Piloten prüft `events/build-event.ts` die einzelne legalAction.chronicleSequence über `readPublicChronicleSequence`. Im damaligen `event-projection.ts` gelangt stateHashAfter ins öffentliche Ereignis. D projiziert den Ausschnitt direkt in `buildSidePayload`, die Delta-Prüfung in `match-chronicle.ts` verwendet previousStateHash. Der Replaypfad redigiert je Seite. Das D-Panel erwartet Side, die Basis zusätzlich den Beobachter über ChronicleViewer. In D liefert `projectChronicleSequences` aus projection.ts die Angaben für sequencePresentation und sequenceOpeningCredits. `formatChronicleSequence` übersetzt den Verlauf, retainSequenceSupplement schützt Zusatzfolgen beim Ausblenden. Erst nach der Verdichtung prüft deliveredEvents nur eventId. Bei wiederholtem Ausspielen vor der Zielwahl kann dadurch das konkrete ICE entfallen. Diese Transport- und Identitätsannahmen nicht übernehmen. Für Aubrey nutzt D weiterhin die bisherige Serverfortschreibung.

Keiner der drei Produktcommits ist Vorfahr der Basis. Der Vergleich ab `e874dea3a6` ergibt 26 beidseitig geänderte Dateien einschließlich Nichtproduktdateien. `git merge-file --object-id -p` mit Basisstand, gemeinsamem Vorfahren und D meldet sieben Konflikte.

| Stand | Gezielte Übernahme und Grenzen |
|---|---|
| `8506e00d45` | Shared `chronicle-sequence.ts`, Bindung in Engine und Choices, Kartenverweise, Projektion, Lokalisierung, Tests beider Piloten. 03b übernimmt den Ablaufgedanken mit mehreren Bezügen je Ereignis und eigenen Folgen. Ein einzelnes family/data-Feld und Gruppierung nur nach originStateVersion reichen nicht. 05b/c ersetzen die bisherigen Wege erst mit Nachweis. |
| `ce13ac0f89` | 05a · Hauptmeldung von Zusatzwirkung trennen, `replaced_step` und Übertragung der Aktionsmarke prüfen. Ergänzungen aus demselben Ereignis behalten. |
| `c567325660` | 03a/b, 04a, 05a–c · Lücken, Teilfenster, Zusatzfolgen, Poolanteil und native Fensterproben. `chronicle-sequences.ts:62` liest zweimal den hier internen stateHashAfter. In der aktuellen Oberfläche öffentliche Identität vor Verdichtung verwenden. D löst weder C3/C4 noch den Verbleib des zweiten Fundes. |
| Webkonflikte | `app/rip-angel-gibson-chronicle.test.tsx`, `features/chronicle/model/localized-event.ts` und `types.ts`. Aktuelle öffentliche Typen, weitere Ergebnisse und beide Sprach-/Sichtproben erhalten. |
| Enginekonflikte | `events/build-event.ts`, `hidden-zone/search-choice-activations.ts`, `hidden-zone/search-choice-handlers.ts`, `install/runner-draw-install-state.ts`. Sichtbindungen, bestehende Suchparameter und Fortsetzungen einschließlich Speicherwahl prüfen. |
| Parallelstand | Lion von `ecb80b0778` bis `bd0c058e82` berührt u. a. multiplayer.ts, replay-action-payload.ts, Shared index.ts und im Ereignisbau private actorReferences. Spielerzugriff, Eingabe und private Replay-Aktion bleiben getrennt von der Chronik. Keine Übernahme von Lion, Auftrags-, CI- oder Übernahmecommits. |

Zur Gegenprüfung alle Module unter `apps/web/features/chronicle` ohne Tests, Aufrufer von `formatChronicleEvent`, `formatChronicleEffectItems` und `ChroniclePanel`, Discriminatoren in `events.ts` und Schreibstellen von description/chips gegen diese Karte abgleichen. Die Zuordnung führt keine Laufzeitliste ein.


## Prüfeinstiege je Familie

Diese aus der ursprünglichen Prüfplanung übernommene Tabelle nennt konkrete
Einstiege, keine pauschal noch offenen Aufgaben und keine Gesamtabnahmen.
Aktuellen Stand und Reihenfolge führt die [Projektseite](Projektblatt.md#roadmap-und-abnahme).
Für jeden betroffenen Schritt nur die fachlich nötigen Titel auswählen,
vorhandene gültige Nachweise wiederverwenden und Pfade am aktuellen Stand
prüfen. A = apps/web/app, C = apps/web/features/chronicle, S = apps/server/src;
Endungen je nach vorhandener Datei .test.ts oder .test.tsx.

| CHR | Direkte Einstiege und zu ergänzender Nachweis |
|---|---|
| 02a | S chronicle-turn-context, C chrysalid-matrix-aubrey-run-pair. Kontext ab Präfix und gerendertes Einklappen nach echter Zahlung, Abwurf und Folgewirkung. |
| 02b | C chronicle-run-group-icons, chronicle-jack-out, A chronicle-system-grouping. Schalter mit und ohne Run, Sprachwechsel, Katalog und Klappschlüssel. |
| 03a | C chronicle-forced-rez, A action-cues. Doppelte Einzelschritte, Widerspruch und wiederverwendete Nummer. |
| 03b | A chronicle-visitor-transfer, maintenance-window-security-pays-chronicle, chronicle-choice-progress. C3/C4 vor dritter Familie mit zwei Starts, Verschachtelung und getrennten Folgekennungen. |
| 03c | S event-projection, spectator-view, match-join-contract und Web features/match-session/match-transport-connection. Zwillinge, beide Deltas, Zuschauer, Undo, Reconnect und Replay. Etappenreview ab Basis. |
| 04a | A rip-interface-upgrade-chronicle, C chronicle-sibyl-payment. Pool, Karte, Marker und verdeckte Quellen gegen echte Abbuchung. |
| 04b | A rip-wutech-memory-prototype-chronicle, C chrysalid-matrix-insider-trading und chrysalid-matrix-vid-rights. Saldo plus Tausch synthetisch und zwei unabhängige Gewinne. |
| 05a | Vorgezogen für 05a.1 C chronicle-withdrawal-window und die Gewinnfälle. Für die Gesamtabnahme C chronicle-detail-composition, chronicle-merged-outcomes, A chronicle-resolved-choices. Pilotproben aus D zu Zusatzfolgen und Fenstern gezielt übernehmen. |
| 05b | 05b.1 gezielte native HQ-Inspektion und rip-angel-gibson-chronicle; Shared drei bestehende Kontinuitätstitel; 0/1/2, Preis0, private Wahl, Bestätigung, Replay, getrennte Aktivierungen und kontrollierte Ausschnitte/Revisionen. Nacharbeit 1 prüft in beiden nativen Phasen fehlende und widersprüchliche Herkunft mit unveränderter vollständiger Choice, Zustand, Version, Journal und Sichten. Lokale Codex-Abnahme bestanden; die Pilot-Gesamtabnahme bleibt eigenständig. |
| 05c | A spare-parts-catalogue und tests/maintenance-window/spare-parts-catalogue/engine.test.ts. Zwei Funde und Pico, C2/C5, Etappenreview seit 03c. |
| 06a | A chronicle-stack-search. Weitere Suchmengen, privater Rest, kein Fund. |
| 06b | A hardware-reveal-chronicle, chronicle-choice-progress. Vorzeigen gegen private Durchsicht, Mischen und Unterbrechung. |
| 07a | A spare-parts-catalogue, genannter Parametersatz ohne Vorzeigen, öffentliche Bewegung und gezahlter Preis. |
| 07b | A program-install-memory-chronicle, program-reserve-presentation. Speicherfreigabe, Ersatz, Verzicht. |
| 07c | A fort-trash-protection-chronicle, access-program-trash-chronicle. Ersetzung, Reaktion, Kontrollwechsel. |
| 08a | C chronicle-mw-counter-bypass. Betrachterabhängige Referenz, Mutation neben Auszahlung, mehrfaches Ziel. |
| 08b | C chrysalid-matrix-selective-virus-removal, A chronicle (purgedCounterSummary). Teilentfernung und Reihenfolge der ausgesetzten Aktionen. |
| 09a | C chronicle-runner-draw, A first-damage-draw-presentation. Teilmenge, Ersatz und Unterbrechung. |
| 09b | A hand-discard-presentation, corp-hand-discard-presentation. Öffentliche und private Ablage, später Zugabschluss. |
| 10a | A prevention-draw-outcomes-chronicle, C chronicle-rip-unpreventable-damage. Verbrauchten Schutz und Rest an der Quelle prüfen. |
| 10b | A rip-damage-control-center-chronicle und Zugriffsprobe mit Folgereaktion. |
| 11 | A activated-tag-removal-presentation, prevention-draw-outcomes-chronicle. Gewinn, Kosten, Schutz, freiwilliger Verzicht und Endbestand. |
| 12 | C chrysalid-matrix-vid-rights. Tausch beider Richtungen, Null und unabhängige Mutation. |
| 12.1 | C chronicle-run-lock, chronicle-run-group-icons, chronicle-jack-out. Zwei Ausführungen, Status und Umleitung. |
| 12.2 | A blink-chronicle, C chronicle-forced-rez. Position, Brecherpreis, gewählte und tatsächlich ausgeführte Subroutinen. |
| 12.3 | A chronicle-access-source-visibility, rip-rd-access-shunt-chronicle. Private Alternative und tatsächliches Zugriffsziel. |
| 12.4 | A chronicle-localization (Corporate Downsizing), C chronicle-rd-agenda-tooltip. Wertung, Raub, Tausch und Reaktion. |
| 12.5 | A maintenance-audit-native-chronicle, turn-start-order-chronicle, C turn-start-income. Wartungsabschluss und Quellenreihenfolge. |
| 12.6 | A barn-owl-chronicle. Trace, verdeckte Gebote, Link, Gegen-Trace und Ergebnis. |
| 12.7 | A chronicle-choice-progress, chronicle-resolved-choices. Wahl mit gleichzeitigem Abschluss und neuem Fenster, Abbruch, Würfel und verdeckte Beträge. |
| 12.8 | A chronicle (time_expired), chronicle-system-grouping. Start, Zeitablauf ohne Versionssprung, Schuld und Ende. |
| 12.9 | Vorgezogen für 12.9a/b A chronicle-detail-localization (358, 416–418), an-open-tab-presentation und action-cues. Für 12.9c auch C chronicle-actor-prefix und betroffene Auswahlfilter. Direkte deutsche und übersetzte Aufrufe mit gleichem Ergebnis, keine textgesteuerte Klassifizierung. |
| 13 | A chronicle-detail-localization, chronicle-localization. Sprachschlüssel, Grammatik und natürliche Mengen in drei Sprachen. |
| 14a | C chronicle-card-references, tests/e2e/chronicle-tooltip-interactions.spec.ts. Stummer Firefox, Live und Replay, Leseposition und Fokus. Unabhängige Vollständigkeitsprüfung vor 14b. |
| 14b | S account-ui-preferences, Web features/replay/replay-board-settings und betroffene Bedienproben aus 14a. Einzelansicht bei erhaltener Breite und unabhängigen Einstellungen. |
| 15 | Bestand und Fachzuordnung unabhängig neu erheben. Messungen und direkt betroffene Gegenfälle wiederholen, Überschneidungen mit aktuellem main dokumentieren, Abschlussreview. |

**CHR-06b.4/N1 – sichtbarer Listenanschluss (lokal unabhängig abgenommen):** Der vorhandene Shared-Leser und Sammler führen die Vorlage und ihre laufenden/abgeschlossenen Phasen über den gemeinsamen result-list.ts-Besitzer; kein zweiter Historyscan. Die bestehende Primärgrenze bindet exakt denselben aktuellen Beleg und der frühere Paarweg darf dessen native Claims (auch beschädigte Marker) vorab nicht verdichten. Bei einer Lücke oder zurückgewiesenen Gesamtbindung bleiben nur einzeln gültige aktuelle Quittungen sichtbar; unzulässige lokale Claims erzeugen eine Diagnose, keine rekonstruierte Installation. Nur die bestätigten Flat-/gleichen Envelope-Spiegel der Hauptfolge werden übernommen; die tatsächliche Wahl des Korp bleibt dessen lokaler Actor, der gemeinsame Ursprungsowner Runner. Lokale Schutzkosten/Quellendisposition der Schutzkarte und echte MU-Trashfolge bleiben gesonderte belegte Ergebnisse, ebenso unabhängige resolvedEffects (z. B. Cloak). Direkter Einzelereignisformatter verwendet dieselbe Liste und tatsächliche lokale Klick-/Ordinaldaten; kein Klickbadge aus bloßer Aktivierung oder geerbtem Kontext. N1 bindet die Quellendisposition generisch an die bereits benannte Quelle und unterdrückt die von der Liste beanspruchte Öffnungsaktion als gewöhnlichen Primäreintrag; tatsächliche unbeanspruchte lokale Aktionen bleiben sichtbar. Die öffentliche Replay-Darstellung nutzt denselben vorhandenen Owner und wird gegen native Sollzeilen geprüft. Bei beschädigter Hauptquittung werden die unabhängigen Ergebnisse nicht durch deren Diagnose verschluckt. Keine Änderungen an Engine, Regel, Sicht, RNG, Shared-Belegvertrag oder Modus.


**CHR-06b.10 N1 – gemeinsamer Scope-Anschluss (lokal unabhängig abgenommen).** Feste Basis `91eea356fa65048b0d8d26499bda1e9a42a47400`. Ein nativer `pendingScopedExposure` besteht vom tatsächlichen bezahlten Play bis Nullabschluss oder echtem Review/done. Der CardSpec-Fähigkeitserkenner `scopedExposureProfile` wird am echten Play-Zahlungsowner und Scope-Owner verwendet. Einmaliger echter legaler Playpreis, kein Preis aus Saldo. Private Originbindung enthält tatsächliche Quellinstanz/-definition, Profile, Turnserial, originStateVersion, native Action-ID und bezahlten Betrag. Action-ID wird am bestehenden kanonischen Action-ID-/CardSpec-Owner geprüft. N1 bindet außerdem tatsächliche Heap-Play-Grants mit Instanz und Definition an diesen privaten mechanischen Ursprung: regulär aus dem Grip gespielte Quelle im Heap, tatsächlich durch den aktiven Grant gespielte Prep öffentlich RFG mit demselben Turnmarker. Quelle und Grant werden am vorhandenen Owner bei Fortsetzung geprüft; keine Herkunft aus Historie, Titel oder späterem Ergebnis rekonstruiert. Die ursprünglichen Kandidaten/Forts, tatsächliche geordnete Auswahl, remaining/current/revealed und processed (revealed/prevented/known) verbleiben privat im Batch. Die echte Auswahl wird unabhängig in der jeweils aktuellen Choice gespiegelt; All-ICE umfasst genau die vollständigen ursprünglichen ICE-Slots des gewählten Forts, Distinct höchstens einen tatsächlichen Slot pro Fort. Vor Verbrauch/Mutation werden Choice-ID/-Version, Actor, Herkunft, aktuelle Optionen, Slot/Profil, Reihenfolge und Quelle geprüft. Fehler verwerfen die Arbeitskopie; kein per-Ziel-Cursor oder Historyscan.

Die reale Korp-Reaktion gehört zum selben bereits vorhandenen Exposure-Cursor: `scopeSelection` (echte Spielöffnung), `scopePrevention` (wirklich offene Reaktion), `scopeReview` (tatsächliche neue geordnete öffentliche Ziele), `scopeResolved` (wirklicher Nullabschluss ohne Review) und `scopeClosed` (tatsächlich bestätigtes done ohne erneute Offenlegung). Bereits bekannte/übersprungene oder verhinderte Ziele sind keine neuen Aufdeckungen. Gleiche Definition an verschiedenen Positionen bleibt mehrmals erhalten. `pass` sowie tatsächlich ausgewählter `use` und Sonder-Rez haben einen eigenen kleinen Reaktionsbeleg (Quelle/Preis bei use/rez) im gemeinsamen Receipt und unabhängig prüfbaren öffentlichen Spiegel, nicht über die überschriebene Flat-Quelle oder Saldo abgeleitet. Die reale vorherige Choice/Option, native Kosten und Rez-Fortsetzung sind am Owner gebunden. Private Ziel-/Kandidaten-/Rohinstanzdaten verlassen den Batch nicht. Die mechanischen Herkunfts-/Slot-/Ergebnisdaten bleiben im Hash; nur exakt übereinstimmende redundante Choice-Spiegel und Cursor werden kanonisiert. Alte offene ungebundene Scope-Zustände werden nicht migriert; historische Hash-Zwischenstände mit der früher fehlenden mechanischen Herkunft sind nicht als kompatibel behauptet. Neue echte Replay-Verläufe geprüft. Keine neue Engine-Regel oder sichtbare Spieleroption.

Der gemeinsame `publicBoundContinuationContext` publiziert die typisierte Scope-Ergebnisfolge und die bisherigen tatsächlichen Flat-Definition-/Position-/Mengenfakten. Shared verlangt dieselbe Quelle, Scope, Actor, Version, Status, wirkliche Phase und exakt zugeordnete Spiegelfakten; der Ergebnisquellspiegel fehlt zwingend in Auswahl, Prävention und Abschluss und stimmt in Review/Nullabschluss exakt mit der Primärquelle überein. Der bestehende Sammler akzeptiert nur die gebundenen Übergänge. `result-list.ts` führt Quelle, einmaligen Preis, echte Korp-Antwort und tatsächliche geordnete Ergebnisse zusammen; gemeinsame Claims/Direktformatter/Panel behalten tatsächliche unabhängige Aktionen und Folgen. Der alte gemeinsame Finishmarker allein beweist weder HQ-Breach noch Scope, alte unbeanspruchte Meldungen bleiben abgegrenzt. Fehlende/defekte aktuelle Belege werden diagnostiziert und nicht als alte Ausführung rekonstruiert. Kein zweiter Sammler, kein Modus-/Layout-Rückbau und keine andere Migration. Gezielte Abnahme und Grenzen in Messung.md.


**CHR-06b.11 (P2): öffentliche Agenda-Vorlage mit ICE-Installation.** Der gemeinsame native/Shared/Web-Anschluss bleibt eng auf die vorhandene Score-Fähigkeit begrenzt. Der öffentliche Phasenbeleg bindet echte Score-Herkunft auch beim verzögerten tatsächlichen Runner-Pass, den vorgezeigten R&D-Präfix in Reihenfolge und die angebotene verpflichtende Korp-Zielwahl bis zum wirklichen Ergebnis. Erlassene Install-/Rez-Grundkosten sind keine Aussage über tatsächlich gezahlte Zusatzkosten; ein nativer Hook, der die Installation unterbricht, erzeugt weder erfundene Rez-Meldung noch einen falschen Trash-Rest. Tatsächliche Orte und Kosten sowie unabhängige Ergebnisse bleiben am gemeinsamen Owner. Die noch unbeanspruchten Altquittungen verwenden weiterhin ihren bisherigen Leser. Kein Runner-Stack-/MU-/Quellentrashpfad, Rückbau oder Moduswechsel. Lokale Codex-Abnahme der gemeinsamen Fassung bestanden; gezielte Prüfungen und Grenzen siehe Messung.md.

**Lokal abgenommene produktive Einheit CHR-06b.12 (P2): direkte Stack→Rig-Programminstallation.** Self-Modifying Code und Airport Locker verwenden beide den Normalpreis; tatsächliche Quellkosten und Quellentrash stammen aus der Aktivierung. Recombinant Source Code gibt nach zwei öffentlichen Programm-Deinstallationen mit two_reserved_credits an denselben p3_38-Owner weiter. Ein gemeinsamer fachlicher Beleg führt private Pflichtauswahl, echte MU-/Zielweiterführung, Zahlung/Installation/Mischen und verbrauchte oder zurückgegebene Reserve. Beim Reserve-Nichterfolg bleibt das ausgewählte Programm verborgen; der Normalpfad ohne legale Ziele wird nicht angeboten. Free ist nur typisiert, Test Spin/Sneak Preview bleiben andere Owner. Vorhandene Such-/Installationsbausteine wiederverwenden und nur exakt übernommene eigene runnerRecombinedInstallResolved-Primärfakten ablösen. Keine neue Karten- oder Preisvariantensonderlösung; genaue Quellen und Prüfklassen im gebundenen Dot-Auftrag.

Auch der tatsächlich angebotene Heap-Play von Recombinant Source Code über den generischen Prep-Grant gehört zu derselben CHR-06b.12-Kette. Bereits vor der Zwei-Deinstallations-Vorstufe sind ursprüngliche Aktion, Quelle, Turn, Version, Disposition und vollständiges Grantpaar privat durch die gemeinsamen Play-/Grant-Owner zu binden und durch MU-/Ziel-/Reservefortsetzungen zu tragen. Der zulässige RFG-Ablagebeleg allein genügt nicht. Konkrete positive/negative Herkunftsproben stehen im Dot-Auftrag; keine pauschale RFG-Zulassung oder eigener Kartenowner.


**CHR-06b.13 N2 (P2, Ersatz der nicht abgenommenen A- und N1-Fassungen): temporäre Stack-/Heap-Programminstallation und Zugendrückgabe.** Gemeinsamer nativer/Shared-/Web-Anschluss am vorhandenen `choose_stack_or_trash_program_install`-Owner, Stack und Heap als Parameter desselben Ablaufs. `play-card-execution.ts` bindet tatsächliche Zahlung und aktuelle Quellplatzierung; `temporary-program-install-origin.ts` führt die echte Grip-/Heap-Grant-Herkunft, die unabhängige aktuelle Quellmarke, die private Wahl und MU-Fortsetzung. Die bestehende Zielzulassung aus `temporary-program-install-targets.ts` verwendet für Aktivierung und aktuelle Prüfung denselben reinen `hidden-zone-program-admission.ts`-Owner (ohne Runtime-Layer-Verletzung). `search-choice-activations.ts` und `search-choice-handlers.ts` melden die tatsächliche Quellenöffnung, private Auswahl, ggf. MU sowie die kostenlose Installation mit tatsächlich erfolgtem Mischen. `post-install-side-effects.ts` bindet die bestehende mechanische Rückgabepflicht und deren privaten Installationsanker an der tatsächlich installierten Karte; `lifecycle-runtime.ts` liefert tatsächliche Programmrückgaben und dazugehörige gehostete Trashfolgen in nativer Reihenfolge. `turn-end-runtime-resolvers.ts` meldet die spätere Rückgabe als eigenständigen abgeschlossenen Beleg, nicht als zweite Spielaktion; die generische tatsächliche Ende-Fortsetzung (etwa Tag- oder Schaden-/Belohnungsfortsetzung) bindet das wirkliche Abschlussereignis und meldet die Rückgabe erst nach deren nativer Ausführung. `zone-mutation.ts` löscht erloschene Pflichten und Quellmarker beim tatsächlichen Abgang.

Die native Quelle und der vorhandene öffentliche Phasen-/Local-Beleg werden über `chronicle-sequence.ts`, `chronicle-receipt.ts` und denselben Shared-Sammler in der gemeinsamen `result-list.ts` verarbeitet. Jede noch fällige native Rückgabepflicht braucht ihre aktuelle Kontext-/Ankerbindung; auch der gemeinsame Verlust beider Bindungen oder eine beschädigte Pflicht unter mehreren gültigen Pflichten beendet die Aktion vor jeder Rückgabemutation. Kein Ausweichen in einen unbelegten Altpfad. Die aktuell gebundenen eigenen Primärspiegel einschließlich Actor/Aktion in jeder Phase, Stack/Heap und tatsächlichem Mischen werden exakt beansprucht; der beim Heap nicht emittierte Kartenalias ist auch mit passender Definition kein gültiger Primärbeleg. Der native Installationsowner emittiert in beiden Zonen `installedProgramDefinitionId`, nicht `installedCardDefinitionId`; ein solches zusätzliches Feld flach, in `targets` oder in `amounts` verwirft der gemeinsame lokale Primärleser unabhängig vom Wert. Auch `searchedZone` ist kein eigener nativer Installationsalias; die Zone stammt aus der typisierten Receipt-Bindung. Die separat gebundene tatsächliche Installation und MU-Folge bleiben erhalten. Getrennt belegte tatsächliche Zahlungen, Installations-, MU-/Hosted-Trash- und weitere Folgen bleiben bei Lücken und beschädigten Primärteilen sichtbar. Beschädigte Host-/Quellzuordnungen führen nur zu den unabhängig belegten flachen Rückgabe- und Gastdefinitionen; keine neue Zuordnung aus bloßer Mengen-/CSV-Übereinstimmung. Private Auswahl- und Grantdetails bleiben an ihrem mechanischen Owner. Keine historische oder neue kostenlose B12-Familie, keine Kartenklone oder allgemeine Hostingmigration. Test Spin hat einen anderen Run-/Strafeowner und bleibt getrennt. Lokale unabhängige N2-Paketabnahme bestanden: 69 gezielte Dauerfälle, 22 getrennte unveränderte Rootproben, strikte 25 Native-/13 Web-Einstiege und betroffene Gates. Die eigene searchedZone-Negativprüfung ist nativ, ohne separaten gerenderten Einzelfall. Integration bleibt gesondert; konkrete Bindungen und Grenzen in [Messung](Messung.md).


**CHR-06b.14 (P2): gemeinsame Archives→HQ-Rücknahme.**
Der vorhandene Start-/Auflösungsowner `corp_archives_to_hq` führt die vier
aktuellen CardSpec-Parameter: private Pflicht-1, öffentliches ICE mit
freiwilliger Null-/Mehrfachauswahl sowie aktivierte öffentliche ICE- und
Upgrade-Pflicht-1-Rücknahmen. Die native Zahlungs- und Herkunftsbindung
entsteht in `play-card-execution.ts` bzw. `installed-archives-recovery.ts`;
`corp-archives-recovery-origin.ts` hält die tatsächliche, validierte
Operationsherkunft (HQ oder gewertete Agenda), Aktivierungsplatzierung,
Quellfähigkeit, Aktionsidentität, Zahlung und die gebundene aktuelle
Choice. Verbrauchte Hostingrechte werden nicht bei der Folge erneut
verlangt. `nonsearch-choice-handlers.ts` führt den einzigen Start und
Abschluss einschließlich echter freiwilliger Nullwahl. Nicht aktuelle
oder ungültige Phasen, Quellen und Optionen werden vor der Mutation
abgelehnt. Die tatsächliche Auswahl bleibt mechanisch privat.

Der gemeinsame `ChronicleFlowCursor`-Slot `corpArchivesRecovery`, der
Shared-Leser/Sammler und die vorhandene `result-list.ts` führen Öffnung,
tatsächlich gezahlte Credits und Klicks, offene Wahl und tatsächliche
Rücknahme in dieselbe Ergebnisliste. Öffentlich ist bei privater Rücknahme
nur die tatsächliche Menge; bei öffentlicher Rücknahme werden geordnete,
nativ veröffentlichte Definitionen und Titel geführt. Kein Rückgriff auf
spätere Handkarten, private Instanz-/Host-IDs oder Journalhistorie.
Der lokale Leser und die unabhängigen Fakten prüfen die eigenen
Phasen-/Quell-/Zahlungs-/Mengen-/Sichtspiegel; widersprüchliche Belege
werden diagnostiziert. Die Aktivierungs- und Operationshistorie bleibt
nur bei eigenem gültigem Claim ersetzt; unabhängige Folgen, tatsächliche
Aktionsmarken und bestehende übrige Chronikpfade bleiben erhalten.
Keine neue Hostingmechanik, Schutz-/Bad-Publicity-Abwehr, Archives-Breach-
Aufdeckung, Junkyard- oder Test-Spin-Migration. Lokale unabhängige Paketabnahme bestanden; Commit- und Upstreamnachweise
werden getrennt geführt; [Prüfung](Messung.md),
[detaillierter Auftrag](https://chatgpt.com/space/page_91379adbb8988191b3c4f5cdc1336ff8).

**CHR-05a.6 · Gemeinsame Feldbereinigung.** Archiv-Rücknahme und
temporäre Programminstallation verwenden `removeClaimedValue` in
`result-list.ts`. Gehört ein Anzeigefeld vollständig zum Hauptbeleg,
entfallen auch abweichende oder ausschließlich verschachtelte Kopien
in `targets` und `amounts`. Die ursprünglichen Daten bleiben für die
fachliche Prüfung erhalten. Bei einem bereits erklärten einzelnen Wert
entfernt `removeExplainedValue` dagegen nur wertgleiche Kopien.

In den Gegenproben mit widersprüchlichen Kopien bleiben die belegte
Archivbewegung beziehungsweise der belegte Abwurf für Speicherplatz
und zwei gleich hohe unabhängige Effekte sichtbar. Eine unbelegte
Installation oder falsche Zielidentität erscheint nicht. Die beiden
gezielten Fälle bestanden bei Dot und lokal in DE/EN/FR für beide
Spielseiten und Beobachter.

**CHR-06b.15 (P2): unmittelbare Runner-Rücknahme nach Grip.**
Junkyard BBS und Microtech Backup Drive verwenden denselben atomaren
`runnerGripReturn`-Beleg, parametrisiert durch Heap oder Quelle als Host.
Der vorhandene LegalAction-/Aktivierungsowner revalidiert vor Zahlung
die tatsächliche physische Topinstanz einschließlich Zone, Zuordnung,
öffentlicher Quelle und aktueller Bezahlbarkeit. Der Kostenowner berichtet
die wirklich konsumierten Credits und Aktionen einschließlich explizit
null Credits. `arrange-choice-handlers.ts` bewegt die konkrete Instanz
nach Grip und entfernt beim gehosteten Programm ausschließlich ihre
tatsächliche Host-/Ordnungsbindung. Die verbleibende Reihenfolge und
übrige Bindungen bleiben erhalten. Keine Auswahlhistorie oder neue
Hostingmechanik.

Der allgemeine Effect-Receipt trägt keine konkrete Kartenbewegung mit
Ziel Grip; eine geschlossene atomare Ergebnisform (abgeschlossen, Schritt
0) verwendet den bestehenden `PublicChroniclePart`, Shared-Sammler und
die vorhandene ResultList-/Formatter-/Panel-/Claims-Pipeline. Quelle,
tatsächlich gezahlter Betrag, Aktionsmarke und öffentlich zulässige
Rückgabeidentität werden genau einmal und ohne weitere Hand-/Hostkarten
gezeigt. Microtech hat keinen nativen searchedZone-Spiegel; unzulässige
flache und nested Aliasfelder bleiben auch bei gleicher Definition
ungültig. Bei fehlendem oder beschädigtem eigenen Primärbeleg werden
Fakten je Folge anhand eigenständig gültiger nativer Belege und
Spiegel übernommen. Fehlende innere Felder in Local oder Part dürfen
keinen gültigen Beleg der anderen Quelle verdrängen; fachlich gebundene
Widersprüche bleiben für ihre eigene Folge wirksam. Fehlen beide
Belegquellen, werden keine Fakten ergänzt. Die Primärdiagnose bleibt
erhalten. Fremde Runner-Locals beeinflussen keine Archives-Zahlung;
die gemeinsame Web-Claim-Erkennung bindet die positiv bestätigte
Archives-Quelle am Originalereignis, unabhängig von der Anzeigeprojektion.
Unbelegte Runner-Aliasse werden weiterhin am bestehenden Kartenleser
ausgeschlossen, unabhängige öffentliche Effekte bleiben erhalten. Der alte unmittelbare Heap-Text ist gezielt
abgelöst; der andere Suchpfad bleibt unverändert. Keine Änderung an
Regeln, LegalActions, Speicher-/Trashaustausch oder weiteren Familien.
[Auftrag und Abnahme](https://chatgpt.com/space/page_81fcc9c89cdc81919f1e373c2e548447);
[Prüfungen](Messung.md). Lokale enge Codex-Prüfungen und drei unabhängige Produktreviews sind bestanden: 38 Native-/Sharedfälle einschließlich unveränderter 16 Root-Gegenproben, 43 Webfälle sowie strikte vier/neun Einstiege ohne Diagnose. Vier unveränderte Native-Nachbarfälle sind quellengebunden wiederverwendet. Frischer Paketabschlussreview und konfliktfreier aktueller main-Abgleich sind unabhängig bestanden. Nach dem Abgleich dieselben 38/43 Fälle sowie sechs zusätzliche Präsentations-Grenzfälle erneut grün; die tatsächliche Übernahme und Upstreambestätigung werden im privaten Integrationsnachweis geführt.

**CHR-06b.16 (P2): atomare öffentliche Heap→Rig-Installation.**
Der vorhandene Fähigkeitseffekt install_faceup_heap_program /
recover_faceup_heap_program nutzt denselben direkten Installationsvertrag
mit geschlossenem atomarem Profil `heap_discount`. Die vorhandenen
Aktivierungs-/Kostenowner revalidieren aktuelle Quelle, Aktion/Version,
offenes physisches Ziel, Host und Zahlungsoption vor Verbrauch. Der
tatsächliche Quellenabgang, Klickverbrauch und das Ergebnis der inneren
InstallAction (einschließlich null und tatsächlichem gehostetem Anteil)
werden am jeweiligen Owner berichtet. Die gemeinsame Installation erfasst
vor OnInstall die physische Platzierung; Hostzone/-ordinal und öffentliche
ICE-/Subtypebindung bleiben unabhängige Dimensionen. Eigenständige
Quell-/Host-/OnInstall-Folgen und Pflichtfortsetzungen bleiben erhalten.
Der bestehende ChronicleFlowCursor, Shared-Leser/Sammler und dieselbe
ResultList-/Claims-/Panel-Pipeline führen den abgeschlossenen Schritt 0;
keine neue Karten-Receiptfamilie, kein Such-/Shuffle- oder MU-Wahlpfad.
Eigene Spiegel werden nur bei tatsächlicher Bindung beansprucht, unabhängige
gültige Zeugen bleiben bei anderen defekten Feldern sichtbar, echte
Widersprüche bleiben begrenzt; ohne Primärbeleg Diagnose, keine Rekonstruktion.
Nicht gebundene fremde oder verdeckte Identitäten bleiben ausgeschlossen.
Der bisherige Stackzweig behält seine strengen Phasenbindungen; Programmswap
und weitere Familien bleiben außerhalb. [Auftrag und Lieferstatus](https://chatgpt.com/space/page_fc882ae143008191a6106c35dc64306d);
[Cloud-Prüfungen und Grenzen](Messung.md). Lokal 40 Native-/Shared- und 41 Webfälle grün, strikte 17/12 Einstiege mit 2459/2736 Dateien ohne Diagnose; drei frische unabhängige Produktreviews bestanden. Frischer Paketabschlussreview und konfliktfreier aktueller main-Abgleich sind unabhängig bestanden. Nach dem Abgleich dieselben 40/41 Fälle und strikten 17/12 Einstiege erneut grün. Tatsächliche Übernahme und Upstreambestätigung werden im privaten Integrationsnachweis geführt.
