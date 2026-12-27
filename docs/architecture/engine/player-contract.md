# Spielerisolation – der Spielervertrag der Engine

**Die Engine entscheidet, was erlaubt ist. Der Spieler wählt aus den
erlaubten Aktionen.** Menschen, KI und Testspieler können dieselbe
Seite steuern. Die Anzeige des Bretts funktioniert auch ohne
Eingaberecht. Wer eine Entscheidung trifft, braucht weder den vollständigen
Spielzustand noch Wissen darüber, wie die Engine eine unterbrochene
Aktion fortsetzt.

## Das Problem am Beispiel einer verdeckten Abwehr

Die Korp erwägt, dem Runner einen Tag zu geben. In zwei
[Beispielstellungen](../../../packages/engine/src/test-fixtures/corp-forecast-twins.ts)
sieht sie dasselbe Brett. Verdeckt liegt beim Runner einmal Karte 190,
einmal Karte 198. Nur mit 198 kann er den Tag abwehren. Würde
die Vorschau nur bei vorhandener Abwehr abbrechen, könnte die Korp
bereits vor ihrer Aktion erkennen, welche Karte dort liegt.

Die [Vorschau](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
bestimmt deshalb anhand des öffentlichen Anlasses und der gewählten
Variante, ob eine private Reaktion möglich ist. An dieser Stelle endet
die Prognose in beiden Fällen mit derselben Auskunft. Auch die Begründung
einer Ablehnung darf nichts verraten. Erst beim tatsächlichen Spielen
erhält der Runner die zu seiner Karte passenden Optionen.

Der [Vergleich der beiden Stellungen](../../../packages/engine/src/game/view/corp-forecast-twins.test.ts)
prüft die Vorschau, die Reaktion und den Zugwechsel. Der
[KI-Vergleich](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
prüft die gesamte Eingabe einschließlich Planungsfingerabdruck.
So fallen auch Unterschiede in technischen Kennungen auf, die am
Spieltisch unsichtbar bleiben.

## Ein Angebot pro Seite und Spielstand

Die Engine erzeugt für jede Seite eine [Spielersicht](../../../packages/engine/src/game/player-view.ts)
und bestimmt ihre [legalen Aktionen](../../../packages/engine/src/game/legal-actions.ts).
`PlayerView` beschreibt, was die Seite erfahren darf. Eine `LegalAction`
beschreibt eine zulässige Handlung mit ihren Bedingungen. Eine
`PlayerAction` ist die eingereichte Entscheidung, die die Engine erneut
prüft.

| Aufgabe | Wer bekommt welche Informationen? | Wer darf was auslösen? |
| --- | --- | --- |
| Anzeigen | Brett, Chronik und sichtbare Fragen der berechtigten Seite. [Zuschauer](../live-match/README.md#zuschauen-bei-öffentlichen-partien) erhalten eine eigene Sicht. | Die Anzeige allein gibt kein Recht, eine Wahl zu beantworten. |
| Menschliche Eingabe | Die [Weboberfläche](../../../apps/web/features/match-session/human-action.ts) erhält das aktuelle [nummerierte Angebot](../../../packages/shared/src/match-offer-contracts.ts) mit unterscheidbaren Quellen, Zielen, Varianten und Kosten. | Aktionsnummer und bei Bedarf Optionsnummern mit Beträgen und Reihenfolge zurückgeben. |
| KI oder Testspieler | Eigene Sicht, legale Angebote und eigene Wahl. Die KI erhält zusätzlich eigenes Gedächtnis, eigene Deckinformationen und [zulässige Planungsdaten](../ai/controller-contract.md#ai-input). | Eine angebotene Aktion mit den geforderten Werten wählen oder ein von der Engine zugelassenes Auswahlverfahren anfordern. |
| Spielbetrieb und Simulation | Matchdienst und Simulationsleitung dürfen zur Aufbereitung, Ausführung und Wiederholung den privaten Zustand lesen. | Entscheidungen dem richtigen Sitz und Spielstand zuordnen und an die Engine übergeben. |
| Regelausführung | Nur die Engine bestimmt aus dem vollständigen Zustand die zulässigen Aktionen, Zufallsziehungen und Folgen. | Die Eingabe prüfen, die Regel auflösen und die nächsten Sichten erzeugen. |

Die Trennung verläuft auch **innerhalb** des KI-Pakets. Die
[Eingabeaufbereitung](../../../packages/ai/src/runtime/ai-decision-input.ts)
kennt die tatsächliche Stellung. Die Planung erhält daraus die für
ihre Seite bestimmten Daten. Das gilt im direkten Aufruf, im
[Worker](../../../apps/server/src/ai-decision-worker.ts) und in der
[Simulation](../../../packages/ai/src/simulation/engine-selection.ts).
Ein Folgeauftrag im selben Worker darf kein Wissen aus einem fremden
Sitz oder einer anderen Partie übernehmen. Die Engine selbst ist
[unabhängig von KI, Transport und Darstellung](../test-tiers-and-package-boundaries-2026-07-10.md#abhängigkeitsrichtung).

## Vom Angebot zur nächsten Entscheidung

1. **Sicht bilden.** Die Engine filtert Karten, Referenzen, Ereignisse und
   Wahlmöglichkeiten für den Empfänger. Private gegnerische Kennungen,
   unbekannte Karten, Seed, vollständiger StateHash und interne Rückwege
   bleiben außerhalb der Spielersicht. Die [Sichtregeln](hidden-information-architecture.md)
   legen fest, welches Wissen erhalten bleibt und wie lange eine
   Kartenreferenz gültig ist.
2. **Handlungsrecht feststellen.** Nur die berechtigte Seite kann ihre
   offene Wahl beantworten. Zugleich können andere Aktionen legal sein,
   etwa die Unterstützung einer Zahlung. Weder `activeSide` noch
   `pendingChoice` allein beantwortet, wer handeln darf. Die
   [Ausführungsreihenfolge des Servers](../../../apps/server/src/current-side-offers.ts)
   bei zwei Angeboten lässt die Rechte beider Seiten bestehen.
3. **Antwort binden.** Der [Matchdienst](../../../apps/server/src/multiplayer.ts)
   prüft unter der Sperre der Partie Sitzung, Seite und Matchstatus.
   Im Web binden `matchVersion` und `stateVersion` die
   [Angebotsnummern](../../../packages/engine/src/game/player-offer.ts)
   an den angezeigten Stand. Die Simulation bindet die gewählte Aktion
   unmittelbar an ihren aktuellen Stand.
4. **Regel prüfen.** [`applyMatchActionOffer` und `applyAction`](../../../packages/engine/src/game/apply-action.ts)
   gleichen die Entscheidung mit dem aktuellen Angebot ab. Partie,
   Seite, Version, Aktion, Timing, Kosten, Ziele und Auswahl müssen
   stimmen. Bei Ablehnung bleiben Zustand, Zufallsverbrauch und
   Ereignisfolge unverändert. Eine angenommene Eingabe erzeugt einen
   Versionsschritt und ein Engine-Ereignis.
5. **Regel fortsetzen.** Die Engine verarbeitet die Folgen bis zur
   nächsten Entscheidung oder zum Spielende. Der Server verteilt die
   aktualisierten Sichten. Der [Ausführungsstapel](execution-stack.md)
   gehört allein der Engine. Weder Webclient noch KI erfahren seine
   Tiefe oder bestimmen, wo die Ausführung weitergeht.

Im Beispiel des [Bezahlten Stresstests](execution-stack.md#das-problem-am-beispiel-der-fünf-credits)
wählt der Runner, ob er zieht. Die Korp entscheidet gegebenenfalls über
ihre eigene Gutschrift. Keine Seite muss die fünf Credits für den Runner
anfordern. Die Engine schuldet sie aus der ursprünglichen Aktion.

### Was zu einer gültigen Antwort gehört

Ein Ziel, das die Engine bereits an die Aktion gebunden hat, kann der
Spieler nicht austauschen. Bei `start_run` darf `serverId` das angebotene
öffentliche Fort bestätigen. Ein anderes Fort oder zusätzliche Ziele
sind ungültig. Nur `resolve_choice` beantwortet eine offene Wahl. Eine
gleichzeitig zulässige Zahlungsunterstützung darf keine Antwort auf diese
Wahl enthalten.

Pro Antwort gilt höchstens eine Optionsliste. Die Engine übernimmt
bestätigte Werte in ein eigenes Objekt und erhält die Reihenfolge in
`selectedOptionIds`. Beträge gelten nur für die zugehörige Zahlungsfrage.
Die [Einreichungsprüfungen](../../../tests/project-lion/action-submission.test.ts)
decken beide Eingabewege ab. Spätere Änderungen am Eingabeobjekt dürfen
weder Zahlungen noch Ereignisse oder Replay verändern.

Bei einer Fortbereinigung muss die Korp beispielsweise Fort, Quelle,
bereits geleistete Zahlung und wählbare Karten erkennen. Das
[Handmanagement](../ai/corp-plan-contracts.md#10-corphand_and_agenda_management)
kann daran seine Entscheidung anknüpfen. Eine interne Effektnummer hat
für diese Wahl keine Bedeutung. Bei einer falschen Quelle oder einem
veralteten Angebot darf die KI keine Ersatzwahl erfinden.

## Rückfragen und Zufall

Die Engine legt die Spielseite für die [vier allgemeinen Regelabfragen](../../../packages/engine/src/game/player-rule-queries.ts)
vorab fest. Fordert die Anfrage eine Auskunft für die Gegenseite an,
lehnt die Engine sie ab. Auch die separate [Maestro-Vorschau](../../../packages/ai/src/runtime/maestro-forecast.ts)
bleibt an das Wissen der Korp gebunden.

| Anfrage | Grenze |
| --- | --- |
| Strafroute der Korp | Nur für die aktive Korp in `corp_action.main`. Quellen und Fähigkeiten müssen zur Stellung passen. Fehlt allein die Finanzierung, darf die Vorschau einen möglichen Weg beschreiben. Er ist dadurch noch nicht spielbar. |
| ICE-Installation | Gleichverteilte Wahl zwischen mindestens zwei legalen eigenen Korp-Installationen mit gebundenen Forts und vollständigen Kosten. |
| [Gewichteter Zugplan](../ai/controller-contract.md#gewichtete-zugplanauswahl) | Nur im eigenen freien Aktionsfenster. Jede Alternative muss angeboten und ohne weitere Eingabe ausführbar sein. |
| Geheimes Gebot oder Raten | Nur für die aktuell berechtigte Seite. Aktionskennung, Frage, Optionen, Beträge und Verfahren müssen zusammenpassen. Das gegnerische Gebot bleibt geheim. |
| Maestro | Nur die freigeschaltete Korp-Entscheidung. Die Vorschau endet vor unbekannter Information, ausstehendem Zufall oder offener Reaktion. Auch ein indirekt berechnetes Zugende unterliegt dieser Grenze. |

Eine Anfrage ändert weder Zustand noch Zufallszähler. Erst bei Ausführung
eines zugelassenen Zufallsauftrags bindet die Engine die Alternativen
erneut, verbraucht eine Ziehung im vorgesehenen Zufallsstrom und führt
eine Aktion aus. Wahl und Zufallsbeleg bleiben für das
[Replay](../../../packages/engine/src/game/replay.ts) reproduzierbar.

## Wiederverbindung und Rücknahme

Nach einer [Wiederverbindung](../live-match/README.md#spielupdates-und-aktionsbindung)
zählt das neu übermittelte Angebot. Bei einer wiederholten Einreichung
mit gespeicherter Idempotenzkennung erhält dieselbe Seite ihre Quittung
erneut. Nach Undo entfallen spätere Quittungen. Eine alte Antwort
scheitert an der Matchversion, selbst wenn Zustandsversion und
Aktionsnummer wieder denselben Wert haben. Auch vorbereitete
KI-Entscheidungen aus dem verworfenen Verlauf verlieren ihre Gültigkeit.

## Wiedergabe und Nachspielansicht

Während der Partie gilt die Sicht der jeweiligen Seite auch für frühere
Ereignisse und Undo-Vorschauen. Die [öffentliche Nachspielansicht](../../../apps/server/src/multiplayer.test.ts)
steht erst nach Ende einer öffentlichen Partie bereit. Sie bietet beide
Seitenansichten mit der jeweils eigenen Hand und ohne legale Aktionen.
Der Seed bleibt intern.

Die [lokale KI-Diagnose](../ai/controller-contract.md#debug-ausnahme-des-lokalen-betreibers)
darf dem berechtigten Betreiber die Hand und Planung der aktiven KI
zeigen. Die menschliche Hand bleibt dort verborgen. Diese Berechtigung
gilt ausschließlich für die Diagnose. Öffentliche Ereignisse, reguläre
Verbindungen, Betriebslogs und Clientfehler bleiben davon unberührt.

## Grenzen und mögliche Erweiterungen

- **Zeitpunkt einer Entscheidung.** Bei `off` und `normal` kann schon
  das Anhalten in bestimmten Run-Fenstern auf eine verdeckte Option
  schließen lassen. Der [verstärkte Fensterhalt](hidden-information-architecture.md#persönlicher-fensterhalt)
  bietet bei festgelegten öffentlichen Anlässen auch ohne passende
  Karte einen Verzicht an. Die Gegenseite sieht eine neutrale
  Warteansicht. Die KI übernimmt diese persönliche Taktung nicht.
- **Austauschbarkeit.** Gleiche Spielrechte erlauben unterschiedliche
  Strategien und Bedienformen. Ein Wechsel des Controllers mitten in
  einer Partie ist damit nicht zugesichert.
- **Externer Spieler.** Ein künftiger Adapter könnte einer externen KI
  die freigegebene Sicht und das aktuelle Angebot übergeben. Ihre
  Antwort müsste denselben Prüfweg nehmen. Vor einer Anbindung wären
  insbesondere der zulässige Gesprächsspeicher je Partie und Seite,
  sein Verhalten bei Undo und der Umgang mit verspäteten Antworten zu
  klären. Der Spielervertrag legt keinen externen Dienst fest.

## Prüfkriterien

- [Gleiche Entscheidung auf drei Wegen](../../../tests/project-lion/player-contract.test.ts).
  Bei gleicher Seite, Stellung und Fenstersteuerung müssen Webangebot,
  KI-Eingabe mit vorgegebener Entscheidung und Testspieler dieselben
  legalen Alternativen eröffnen. Zahlungen, Zwischenfragen, Ziele,
  sichtbare Folgen und nächste Angebote vergleichen.
- [Verdeckte Varianten](hidden-information-architecture.md#zwillingstest).
  Nur eine dem Spieler unbekannte Information ändern. Bis zur erlaubten
  Unterscheidung müssen Sichten, Angebote, Antworten und Ablehnungsgründe
  gleich bleiben. Die berechtigte Gegenseite behält ihre echten Optionen.
- [Alte oder fremde Eingaben](../../../apps/web/features/match-session/human-action.test.ts).
  Sitzungswechsel, Undo und wiederverwendete Nummern prüfen. Dazu
  beide Sichten und ihre Ereignisse vergleichen.
  Ein übereinstimmender Endhash allein belegt keinen Sichtschutz.
