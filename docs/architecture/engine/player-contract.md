# Spielervertrag der Engine

Stand 26.12.2026 · Verbindliche Anforderungen für die Kapselung.
Die [Abnahme](project-lion.md#arbeitsstand) zeigt, welche Pfade bereits
nachgewiesen sind. Die [Bestandsaufnahme](project-lion-spielerwege.md)
beschreibt den Ausgangsstand.

## Ein Angebot pro Seite und Spielstand

Die Engine bestimmt getrennt für Korp und Runner, was sie sehen und
welche Eingaben gerade zulässig sind. Ein Mensch, eine KI oder ein
Testspieler kann die Wahl für eine Seite treffen. Wer den Spielstand
nur betrachtet, braucht weder einen Controller noch ein Eingaberecht.

| Empfänger | Darf lesen | Darf zurückgeben |
| --- | --- | --- |
| Anzeige | Die für diesen Betrachter bestimmte Brettsicht und Chronik. Für [Zuschauer](../live-match/README.md#zuschauen-bei-öffentlichen-partien) gilt die eigene Projektion. | Keine Spielentscheidung. |
| Menschliche Bedienung | Die [nummerierten Aktionen und Optionen](../../../packages/shared/src/match-offer-contracts.ts) der eigenen Seite einschließlich eindeutig unterscheidbarer Ziele, Quellen und Varianten. | Eine Angebotsnummer und ggf. die verlangten Optionsnummern mit Beträgen und Reihenfolge. |
| KI oder Testspieler | Das Wissen der eigenen Seite, die angebotenen Aktionen und die eigene Wahl. Für die KI kommen eigenes Gedächtnis, eigene Deckbindung und [Planungsdaten](../ai/controller-contract.md#ai-input) hinzu. | Eine angebotene Aktionskennung mit den gebundenen Werten oder eine von der Engine bestätigte Auswahl zwischen angebotenen Alternativen. |
| Server und Simulationsleitung | Vollständiger Zustand für Aufbereitung, Ausführung und Wiederholung. Beim Server zusätzlich Sitzungen, Spielerverwaltung und Speicherung. | Eine auf die handelnde Seite gebundene Einreichung an die Engine. |

Die [Paketgrenzen](../test-tiers-and-package-boundaries-2026-07-10.md#abhängigkeitsrichtung)
gelten auch für die Rückrichtung. Die Engine kennt weder KI-Planmodule
noch Transport oder Darstellung. Im KI-Paket sind Eingabeaufbereitung und
Simulationsleitung privilegierte Aufrufer der Engine. Sie dürfen dem
Planungscode keinen direkten oder mittelbaren Zugriff auf den tatsächlichen
Zustand geben. Auch ein zweiter Auftrag im selben Worker erhält nur die
zulässige Eingabe und das eigene Gedächtnis. Die [lokale Diagnose](../ai/controller-contract.md#debug-ausnahme-des-lokalen-betreibers)
ist ein getrennter Empfänger.

## Vom Angebot zur nächsten Entscheidung

1. **Sicht.** Die Engine projiziert Brett, Chronik und legale Angebote
   für die gebundene Seite. Geheime Karten, physische Kennungen des
   Gegners, Seed, vollständige Zustandsprüfsummen, Rückkehradressen
   und private Daten der anderen Seite bleiben intern. Die
   [Sichtregeln](hidden-information-architecture.md) legen fest, welches
   Wissen erworben wurde und wie lange eine Referenz gültig bleibt.
2. **Auswahl.** Aktionsart, Ziel, Variante und Kosten gehören zum Angebot.
   Ist das Ziel schon gebunden, genügt die Aktionskennung. Eine offene
   Wahl gehört nur der berechtigten Seite. Andere gleichzeitig legale
   Eingaben wie die Unterstützung einer Zahlung bleiben erhalten.
   Die automatische Reihenfolge im Matchdienst ändert die Legalität nicht.
3. **Einreichung.** Der Server prüft Sitzung, Seite und Matchstatus unter
   der Sperre der Partie. Bei menschlichen Eingaben binden MatchVersion
   und StateVersion die Nummern an dasselbe Update. Dieselbe Seite erhält
   für eine gespeicherte Idempotenzkennung ihre Quittung erneut. Nach Undo
   entfallen Quittungen späterer Zustände. Ein erneuter Versuch mit
   alter MatchVersion scheitert auch bei wiederkehrender StateVersion.
   Der Server verwirft vorbereitete KI-Entscheidungen bei
   einem Wechsel des Verlaufs. Die Simulation bindet eine Entscheidung
   unmittelbar an ihren aktuellen Zustand.
4. **Regelprüfung.** [Die Engine](../../../packages/engine/src/game/apply-action.ts)
   ordnet die Nummer oder Kennung dem aktuellen Angebot zu und prüft
   Seite, Version, Zeitpunkt, Kosten, Ziele und Choice-Werte. Bei
   Ablehnung bleiben Spielzustand und Zufallsverbrauch unverändert.
   Eine angenommene Eingabe erzeugt genau eine neue StateVersion und
   ein Ereignis. Der Server aktualisiert die MatchVersion und verteilt
   die neu projizierten Sichten.
5. **Unterbrechung.** Eine Entscheidung endet mit der Antwort. Die Engine
   setzt die Regel fort und veröffentlicht das nächste gültige Angebot.
   Ein Spieler braucht keine Kenntnis des intern wartenden Aufrufers.
   Nach [Wiederverbindung](../live-match/README.md#spielupdates-und-aktionsbindung)
   zählt die aktuelle Sicht mit ihrem Eingaberecht.

Die [Einreichungsprüfungen](../../../tests/project-lion/action-submission.test.ts)
gelten für native Kennungen und nummerierte Angebote. Ziele bindet die
Engine bereits mit der Aktion. Bei `start_run` darf die Eingabe das
gebundene öffentliche Fort als `serverId` bestätigen. Ein anderes Fort
oder zusätzliche Zielangaben sind ungültig. Eine offene Auswahl beantwortet
nur `resolve_choice`. Auch während einer Zahlungsunterstützung darf eine
andere Aktion keine Auswahl mitgeben. Pro Antwort ist höchstens eine
Liste von Optionen erlaubt. Beträge sind an die jeweilige Zahlungsfrage
gebunden. Vor der Ausführung übernimmt die Engine die bestätigten Werte in
ein eigenes Objekt. Die zulässigen Listennamen ergeben dieselbe geordnete
Liste `selectedOptionIds`. Spätere Änderungen an der Eingabe verändern
weder Zahlung noch Ereignis, Spielerbeleg oder Replay. Eine Ablehnung
erfolgt vor Ausführung und Ereigniserzeugung.

## Entscheidungskontext am Beispiel einer Fortbereinigung

Die Korp muss erkennen, welches Fort betroffen ist, welche Karte die
Bereinigung ausgelöst hat, ob bereits für eine Fähigkeit bezahlt wurde
und welche Karten zur Wahl stehen. Das [Handmanagement](../ai/corp-plan-contracts.md#10-corphand_and_agenda_management)
prüft Quelle, Zahlungskontext, Ziel und aktuellen Vorgang. Eine bereits
gewählte Planinstanz darf an ihre eigene vorherige Aktion anknüpfen.

Die Engine übersetzt den internen Fortsetzungszustand in diese fachlichen
Angaben. Eine andere Nummerierung der Effekte oder der Gutschrift verändert
weder das Angebot noch die Entscheidung. Der Spieler erhält keine Kopie des
ursprünglichen internen Aktionsinhalts und keine Anweisung zur Fortsetzung.
Bei falscher Quelle, fremdem Fort, ungültigen Kandidaten oder veralteter
Bindung darf die KI keine Ersatzwahl treffen.

Das gilt auch bei verschachtelten Unterbrechungen. Die Engine besitzt den
[Ausführungsstapel](execution-stack.md) allein. Weder der Webclient noch
die KI wählen einen Rückkehrpunkt oder erfahren die Stapeltiefe. Nach
einer Antwort gilt das nächste Angebot der Engine. Bei Wiederverbindung
oder Undo wird es aus dem dann gültigen Zustand neu gebildet.

## Rückfragen und Zufall

Die vier allgemeinen Rückfragen und die Maestro-Prognose sind in der
[Wegbeschreibung](project-lion-spielerwege.md#rückfragen-während-der-entscheidung)
mit ihren Anlässen erfasst. Maßgeblich für die Zulassung sind der gebundene
Spieler, das aktuelle Angebot und das Fenster. Die Schnittstelle selbst
muss diese Grenzen auch für eine ungewöhnliche Anfrage einhalten.

| Anfrage | Prüfpflicht des zuständigen Aufrufers und der Engine |
| --- | --- |
| Strafroute der Korp | Nur für die aktive Korp in `corp_action.main`. Quellen und Fähigkeiten gegen die Stellung prüfen. Fehlende Informationen oder Antworten begrenzen die Aussage. Fehlt allein die Finanzierung, ist eine Prognose ohne aktuelle Startaktion möglich. Sie erteilt kein Ausführungsrecht. |
| ICE-Installation | Gleichverteilte Wahl zwischen mindestens zwei eigenen legalen Korp-Installationen auf die gebundenen Forts mit vollständigen Kosten. |
| [Gewichteter Zugplan](../ai/controller-contract.md#gewichtete-zugplanauswahl) | Nur im eigenen freien Aktionsfenster. Jede Alternative muss für die Seite angeboten und ohne weitere Eingabe ausführbar sein. |
| Geheimes Gebot oder Raten | Nur die zur aktuellen Wahl berechtigte Seite. Aktionskennung, Wahl, Optionen, Beträge und Verfahren müssen zusammenpassen. Die Antwort offenbart kein gegnerisches Gebot. |
| Maestro | Nur die freigeschaltete Korp-Entscheidung. Vorschauen enden vor neuem verdecktem Wissen, ausstehendem Zufall oder offener Reaktion. Nur bestätigte Folgen dürfen eine weitere Prüfung eröffnen. |

Eine Anfrage ändert weder Zustand noch Zufallszähler. Bei ICE-Installation,
Zugplanauswahl und Gebot oder Raten bindet die Engine vor dem Ziehen alle
Kandidaten erneut. Sie
verbraucht genau eine Ziehung im vorgesehenen Zufallsstrom und führt eine
Aktion aus. Die konkrete Wahl und der Zufallsbeleg bleiben für das
[Replay](../../../packages/engine/src/game/replay.ts)
reproduzierbar. Die öffentlichen Folgen müssen denen dieser Aktion entsprechen.

## Wiedergabe und Nachspielansicht

Während der Partie gilt die Sicht der jeweiligen Seite auch für
Wiederverbindung, Rücknahme und die Projektion ihrer Ereignisse.
Die [Zuschauersicht](../live-match/README.md#zuschauen-bei-öffentlichen-partien)
richtet sich nach den Beteiligten. Die öffentliche Nachspielansicht
steht erst nach Abschluss einer öffentlichen Partie bereit. Sie zeigt
für beide Seiten die eigene Hand der jeweiligen Seite und enthält
keine legalen Aktionen. Der Seed bleibt intern. Die Berechtigung zur
[lokalen KI-Diagnose](../ai/controller-contract.md#debug-ausnahme-des-lokalen-betreibers)
ist davon unabhängig.

Der [Server-Test](../../../apps/server/src/multiplayer.test.ts) prüft
die Ablehnung vor dem Ende und die freigegebenen Ansichten danach.
Ein übereinstimmender Endhash belegt weder die richtige öffentliche
Effektquelle noch den Sichtschutz. Dafür werden die Ereignisse und
Spielersichten der betroffenen Schritte gesondert verglichen.

## Prüfkriterien

Für die gleiche Seite und die gleiche Fenstersteuerung müssen zulässiges
Wissen und regelkonforme Entscheidungen erhalten bleiben. Texte, technische
Kennungen und Bewertungen dürfen abweichen. Bei gebündelten und einzelnen
Aktionen die Zahlungsquellen, Zwischenentscheidungen und Wirkung vergleichen.
Der [persönliche Fensterhalt](hidden-information-architecture.md#persönlicher-fensterhalt)
hat einen eigenen Vergleich mit neutraler Warteansicht.

Zwei für den Spieler ununterscheidbare Stellungen müssen auch nach
Rückfragen dieselben Auskünfte oder dieselbe Ablehnung liefern. Gleiche
Entscheidungen aus derselben Stellung führen zu gleichen Kosten, Zielen,
sichtbaren Folgen und nächsten Angeboten. Diesen Vergleich vor und nach
der internen Änderung wiederholen. Die [Abnahmefälle](project-lion.md#lion-05--kapselung-abnehmen)
umfassen außerdem Fehlversuche, Undo und Wiederaufnahme.
