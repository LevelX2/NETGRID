# Project Lion – Wege einer Spielerentscheidung

[LION-01 im Arbeitsplan](project-lion.md#arbeitsstand) · Bestandsaufnahme auf
`268a32d805`. Die Tabellen beschreiben den gelesenen Code vor den Änderungen.
Die spätere Abnahme steht bei LION-05 und LION-11.

## Vom Spielzustand zur Antwort

| Weg | Erzeuger und Empfänger | Rückweg und Prüfung |
| --- | --- | --- |
| Gemeinsamer Ausgang | [getPlayerView](../../../packages/engine/src/game/player-view.ts) holt die Aktionen **der abgefragten Seite**. [buildPlayerViewProjection](../../../packages/engine/src/game/view/player-view-projection.ts) liefert Brett, eigene und gegnerische Sicht, Version, Zeitpunkt und nur die eigene offene Wahl. Kartenreferenzen werden vor der Ausgabe projiziert, Ereignisse anhand ihres damaligen Stands. | [getLegalActions](../../../packages/engine/src/game/legal-actions.ts) berücksichtigt auch Unterstützung, zusätzliche Korp-Aktionen vor einem Gebot und gemeinsame Run-Fenster. Weder `activeSide` noch `pendingChoice` allein beantwortet, wer etwas tun darf. |
| Mensch, beide Seiten | [buildSidePayload](../../../apps/server/src/multiplayer-payload.ts) bindet Seite, MatchVersion und sichtbare Chronik. Für KI-Sitze und außerhalb aktiver Partien entfernt es die Aktionen. Der [HTTP- und Socket-Server](../../../apps/server/src/http-server.ts) verpackt die Sicht mit [buildMatchPlayerOffer](../../../packages/engine/src/game/player-offer.ts). Aktion und Optionen erhalten Nummern, die interne Fortsetzung entfällt. | [Webeingabe](../../../apps/web/app/page.tsx) sendet Match, Seite, Aktionsnummer, ggf. nummerierte Auswahl, beide Versionen und Idempotenzkennung. Der [Transport](../../../apps/web/features/match-session/match-transport-connection.ts) prüft den letzten Stand. Der [Matchdienst](../../../apps/server/src/multiplayer.ts) authentifiziert die Seite, erkennt Wiederholungen und prüft beide Versionen. `applyMatchActionOffer` bindet die Nummern gegen die aktuell legalen Aktionen. |
| KI, beide Seiten | Derselbe Dienst erstellt direkt oder per [Eingabeauftrag](../../../packages/ai/src/runtime/ai-decision-input-job.ts) aus Zustand und eigenem Deck eine [Seiteneingabe](../../../packages/ai/src/runtime/ai-decision-input.ts). Die Aufbereitung hat Serverrechte. Nur das DTO, der eigene Speicher und die Rückfragen erreichen die Planung. [Worker](../../../apps/server/src/ai-decision-worker.ts) und Direktpfad verwenden `chooseLiveAiAction`. | Die KI liefert die ID der gewählten Aktion mit gebundener Auswahl oder einen zertifizierten Zufallsauftrag. Der Matchdienst sucht die Aktion in den Angeboten der Seite und setzt die Zustandsversion. Bei Zufall prüft die Engine die Alternativen erneut und zieht selbst. Die [Simulation](../../../packages/ai/src/simulation/engine-selection.ts) besitzt einen eigenen Adapter. |
| Ausführung | [applyAction und applyMatchActionOffer](../../../packages/engine/src/game/apply-action.ts) führen über `applyLegalAction` zur zuständigen Mechanik. Ziele sind am Angebot gebunden. Bei verdeckten Verweisen ordnet `applyAction` die projizierte Antwort den internen Optionen derselben Wahl zu. | Match, Seite, Version, aktuell legale Aktion, Wahl, Kosten und Ziele prüfen. Erst ein erfolgreicher Übergang ersetzt den Zustand. Der Dienst übernimmt Ereignis, Momentaufnahme und neue MatchVersion. Bei Ablehnung bleibt der Regelzustand erhalten. Eine alte Eingabe kann nach Undo trotz gleicher StateVersion an der MatchVersion scheitern. |

### Wer entscheidet bei gleichzeitigen Angeboten?

[Der Matchdienst](../../../apps/server/src/current-side-offers.ts) ermittelt mit
`selectAiDecisionSideForState` beide Aktionslisten. Er wählt für die automatische
Ausführung zuerst die aktive Seite mit Angeboten, sonst die andere. Erst dann
prüft `runAiStep` den Controller. Hat der aktive menschliche Runner Angebote,
kann eine Korp-KI trotz eigener legaler Aktionen warten. In 05 die zeitliche
Reihenfolge getrennt vom tatsächlichen Angebot beider Seiten vergleichen.

Die Aufbereitung entfernt den persönlichen Fensterhalt vor der Prognose.
[Das DTO](../../../packages/ai/src/input-dto.ts) enthält einen abgeleiteten
`variationKey`. Der Seed bleibt beim Server. Der
[Beobachter](../../../packages/ai/src/runtime/turn-plan-observation.ts)
bindet die letzte eigene Aktion anhand des privaten Belegs an Version und
gewählte Optionen. Der Worker gibt Entscheidung und eigenen Speicher zurück.
Der privilegierte lokale Inspektor kann das Ergebnis für den nächsten
KI-Schritt derselben Seite und StateVersion vorbereiten.

## Vier Abläufe durch beide Eingabewege

| Seite und Stellung | Mensch und KI | Wartende Seite und interne Fortsetzung |
| --- | --- | --- |
| Korp, [Hauptaktion](../../../packages/engine/src/game/turn/corp-main-actions.ts) | Ein Klick für `gain_credit` ohne Ersatzeffekt. Der Mensch wählt die Angebotsnummer, die KI die dazugehörige ID. | Ein Credit mehr, ein Klick weniger, keine wartende Fortsetzung. Der Runner sieht nur öffentliche Folgen und seine eigenen Angebote. |
| Runner, [Hauptaktion](../../../packages/engine/src/game/turn/runner-main-actions.ts) | Dieselbe Wahl in `runner_action.main`. Ein Ziel oder eine fremde Antwort ist nicht erforderlich. | Der Runner erhält den Credit. Die Korp kann im selben Timingpunkt eigene bezahlte Angebote haben. |
| Korp, [Fort über Kapazität](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) | Nach bezahlter Aktivierung wählt die Korp aus den gebundenen Karten eine zum Entfernen. Browsernummer und KI-Options-ID bezeichnen denselben Kandidaten. Der Runner erhält die privaten Optionen nicht. | Kosten sind bezahlt. Der [Auflöser](../../../packages/engine/src/game/engine-runtime-internal/pending-choice-runtime-hosts.ts) prüft Fort und Kandidaten, bereinigt die Kapazität, setzt ggf. die bezahlte Aktivierung fort und prüft die Fortsetzung des Zugriffs. Die Zahlung darf nicht erneut anfallen. |
| Runner, [Stresstest](project-lion.md#lion-01a--fehlende-auszahlung) | Nach zwei Schaden kann der Runner mit der Nachtapotheke ziehen. Erst danach kann die Korp über die Umleitung entscheiden. Beide Male gilt nur das aktuelle Angebot der jeweiligen Seite. | Schaden, Ziehen und Wurf stehen vor der Umleitung fest. Die [Auswahlauflösung](../../../packages/engine/src/game/choices/pending-choice-resolution.ts) prüft die Rückkehr zu früh. Die Nachbereitung beendet das Ziehen, die letzte [Schadensbelohnung](../../../packages/engine/src/game/damage/first-damage-rewards.ts) verschwindet. Die ursprüngliche Aktion wartet weiter. Testbeleg in 01a, Behebung in 08. |

## Rückfragen während der Entscheidung

Der [Worker-Pool](../../../apps/server/src/ai-decision-worker-pool.ts) vermittelt vier
Anfragen und optional Maestro. Der Direktpfad in `multiplayer.ts` bindet dieselben
Funktionen an den aktuellen Zustand. Die reguläre Simulation setzt vier Funktionen
in `simulationEngineRuntimeOptions`. Die Eingabe wird vor jeder Antwort auf die
jeweils dokumentierten Bedingungen geprüft. Eine erfolgreiche Anfrage führt keine
Spielaktion aus.

| Quelle und Anlass | Eingabe, Antwort und Fehler auf dem Ausgangsstand | Befund |
| --- | --- | --- |
| [Korp-Strafroute](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts) | In `corp_action.main` Match, Version und Korp, Quellen, Fähigkeiten und Schritte. Liefert Grenzen für Tags, Schaden und Kosten. Unbekannte Reaktionen oder unbestätigte Schritte machen die Prognose unvollständig. Fehlt allein die Finanzierung, kann die Route ohne aktuelle Startaktion geprüft werden. Falsche Seite, falsche Version, leere, doppelte oder mehr als sechs Schritte führen zum Fehler. | Fachlich zulässig. In 03 auch die Kopie der ersten Aktion sowie die Bindung an den Anfragenden prüfen. |
| [ICE-Installation](../../../packages/engine/src/game/randomized-ice-install-selection.ts) | Mehrere eigene Installationsaktionen, Zielforts, Planschritt und aktueller Zeitpunkt. Nur exakt legale ICE-Installationen ohne weitere Wahl sind zulässig. Falsche Version, Seite oder Kandidaten scheitern. Antwort enthält auch ganze Aktionen. | Für eigene Karten vorgesehen. In 03 Datenumfang und fremde Anfragen prüfen. |
| [Gewichtete Zugpläne](../../../packages/engine/src/game/randomized-turn-plan-selection.ts) | Aktive Seite, Match, Version, Zeitpunkt, Anlass, Familien, Linien, Aktionen und Gewichte. Leere oder ungültige Gewichte, unbekannte Aktionen und veraltete Anfragen scheitern. Antwort enthält Kandidaten, Fingerabdruck und Kopien der internen Aktionen. | Bestätigter Fehler bei `run.encounter_ice`. Die erlaubte reguläre Streuung und die ungewöhnliche Anfrage in 01b getrennt prüfen. |
| [Verdecktes Gebot](../../../packages/engine/src/game/randomized-trace-bid-selection.ts) | Gebundene Aktion, private Betragswahl, Plan, erlaubte Optionswerte, Gewichte und Bewertung für Trace oder geheimes Raten. Antwort enthält Bewertung, Kandidaten und Auflösungsaktion. Fremde Wahl, ungültige Beträge und falsche Bindung scheitern. | In 03 prüfen, ob der anfragende Spieler zur Wahl gehört und nur seine eigene Auflösung erhält. |
| [Maestro](../../../packages/ai/src/runtime/maestro-forecast.ts) | Nur für die Variante Maestro im freien Hauptfenster der aktiven Korp. `context` und `wait` liefern Kontext und Warteprognose. `start` verlangt eine angebotene Aktion, `next` und `matches` eine gültige Nummer aus dieser Entscheidung. `next` liefert den nächsten Schritt, `matches` einen Wahrheitswert, `position` die Eingabe nach einer bekannten, noch nicht abgeschlossenen Folge. Unbekannte Nummern, fremde Startaktionen und veraltete Zustände scheitern. | [Prognose](../../../packages/engine/src/game/view/corp-action-risk-projection.ts) endet bei unbekannter Information. In 03 verdeckte Alternativen und das Ende der Prognose prüfen. |

### Aufbereitung vor der Planung

- Die [Eingabefunktion](../../../packages/ai/src/runtime/ai-decision-input.ts)
  ergänzt für die Korp Risiko-, Agenda-, Punkte-, Zugende-, Archivschutz- und
  Kreditprognosen, für den Runner Zugriffs-, Gebots-, Reserve-, Hardware- und
  Punkteprognosen. Der Server wählt die Fragen zur aktuellen Stellung.
  Eine fehlende oder unvollständige Prognose gibt keine neue Aktion frei.
  Eigene Deckfakten und öffentliche Ereignisse bleiben von privaten
  Ausführungsbelegen getrennt. In 03 sind auch die Beobachtung vergangener
  Zugpläne und die Tatsachen aus dem internen Ereignisprotokoll zu prüfen.
- [Fortbereinigung](../../../packages/ai/src/input-dto/choice-continuation.ts)
  verlangt und kopiert interne Schrittzähler. Die [Wahlsicht](../../../packages/engine/src/game/view/choice-view.ts)
  reicht die Fortsetzung an die Eingabeaufbereitung weiter. Für die Spieler
  zählen Quelle, Zahlung, Ziel und Kandidaten. Korrektur in 02/03.
- [Normales Vorrücken](../../../packages/ai/src/actions/normal-advance-actions.ts)
  entfernt vorab gebündelte Varianten für die KI. Für die Abnahme in 05
  die Wahl der Zahlungsquellen und die Wirkung einzelner Schritte prüfen.
- Die vier allgemeinen Rückfragen erhalten den Zustand über einen
  Funktionsabschluss. Der anfragende Sitz wird im Adapter auf diesem Stand
  nicht separat gebunden. Eine gültige Seite in einer Anfrage allein belegt
  keine Berechtigung. In 03 den Zugriff in Direktpfad, Worker und Simulation
  prüfen, auch bei Angeboten an die jeweils andere Seite.

## Ergebnis der Kapselung in LION-03

Die Tabellen oben dokumentieren den Ausgangsstand. Für die Umsetzung gilt
der [Spielervertrag](player-contract.md). Die Aufbereitung kennt die echte
Stellung. Der Planer erhält daraus die Sicht seines Sitzes, sein Deckwissen,
seine bisherigen Entscheidungen und begrenzte Fragen zur Stellung.

| Zugriff | Grenze im Arbeitszweig | Nachweis |
| --- | --- | --- |
| Direkt, Worker, Simulation und Entscheidungsaufzeichnung | [playerRuleQueries](../../../packages/engine/src/game/player-rule-queries.ts) schließt Zustand und Sitz ein. Die vier Anfragen dürfen die Seite nicht wechseln. Die Ausführung eines Zufallsauftrags ist nochmals an den Sitz gebunden. Die Demo nutzt denselben Fragenkatalog. | [Worker und Gegenprobe](../../../apps/server/src/ai-turn-plan-quote.native.test.ts), falscher Sitz bei Anfragen und Ausführung. |
| Zugplan, ICE, Strafroute und geheimes Gebot | [Zugpläne](project-lion.md#lion-01b--gegnerische-kartenkennung) enthalten nur die bestätigten Kandidaten. Bei den übrigen Antworten projiziert die Engine auch die zurückgereichte Aktion für den Anfragenden. | Gleiche vollständige Antworten bei [vertauschten Runner-Karten](../../../packages/engine/src/game/randomized-ice-install-selection.test.ts), [verborgenen Beträgen](../../../packages/engine/src/game/randomized-trace-bid-selection.test.ts) und [veränderter verdeckter Stellung](../../../packages/engine/src/game/view/corp-punish-route-quotes.test.ts). |
| Korp-Vorschau | [Maestro und Simulation](../../../packages/ai/src/runtime/maestro-forecast.ts) geben nur bestätigte, bekannte Folgen zur weiteren Planung frei. Die Engine verwendet ihre eigenen Funktionen für den Abgleich mit nativen Folgeaktionen. | [Korp-Eröffnung](../../../packages/ai/src/simulation/corp-early-fort.native.test.ts) mit anderer oberster Karte von F&E. Kontext, Warteprognose, bekannte Schritte, unbekannter Zug und Folgestellung bleiben gleich. Ein eingeschleuster Vergleich erhält keinen Aufruf. |
| Rückblick auf eigene Entscheidungen | Das [Ereignis](../../../packages/engine/src/game/events/build-event.ts) speichert die Verweise des Angebots vor dem Zonenwechsel. Die [Aufbereitung](../../../packages/ai/src/runtime/turn-plan-observation.ts) bindet den eigenen Beleg an Seite und Version. Native Eingabe, Zufallsbeleg und Hash bleiben im privaten Protokoll. | [Gebühr nach erfolgreichem Run und Zugriff](../../../packages/ai/src/runtime/maintenance-window-identification-please.native.test.ts). Vor der Korrektur enthielt die beobachtete Wahl die physische Korp-Kennung. Jetzt bleibt die Installation auch nach dem Trashing über den damaligen Verweis erkennbar. |
| Offene Auswahl | [Wahlkontext](../../../packages/engine/src/game/view/choice-context.ts) und [sichtbarer Typ](../../../packages/shared/src/visible-choices.ts) trennen Anlass und Rückkehr. Der Schlüssel `continuation` in der Spielersicht enthält nur Entscheidungsdaten. | [Fortbereinigung](../../../packages/ai/src/runtime/fort-capacity-cleanup.native.test.ts) ist unabhängig von Schrittzählern. Fremde Quelle, anderes Fort oder veraltete Kandidaten ergeben keine bestätigte Bindung. [Programmtausch](../../../tests/maintenance-window/module-swap/engine.test.ts) und [Installation im Run](../../../packages/engine/src/index-tests/mechanics/maintenance-window-hot-plug-bay.test.ts) laufen ohne private Rückkehrkennung in der Sicht weiter. |
| Aufbereitete Prognosen und Chronik | Feste Fragen zu Deck, Zahlung, Zugriff, Risiko und Zugende laufen vor der Planung. Die Sicht enthält öffentliche Ereignisse der Seite. Die lokale privilegierte Diagnose bleibt vom Spielereingang getrennt. | Der [Vergleich beider Seiten](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts) stellt auch die Rückfragen gegen die jeweils veränderte Stellung. Beim Tausch des Seeds wird der separate Variationsschlüssel für den Vergleich angeglichen. Dieser Test erfasst erreichbare Eingaben der gespielten Folge, die Einzeltests oben erzwingen die speziellen Rückfragen. |
