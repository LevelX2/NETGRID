# Ausführungsstapel der Engine

[Project Lion](project-lion.md#lion-07--gemeinsame-stapeloperationen-festlegen)
verwendet den Stapel für unterbrochene Aufrufer. Die
[Bestandsaufnahme](project-lion-ablaeufe.md) erklärt, warum die gleichrangigen
Quellen einer Belohnung und die Zugriffskarten ihre Reihenfolge behalten.

## Speichern und Fortsetzen

`GameState.executionStack` enthält nur [typisierte Daten](../../../packages/shared/src/execution-stack.ts).
Der älteste Aufrufer steht zuerst. Außerhalb einer Unterbrechung fehlt das
Feld. Die [Aktionskopie](../../../packages/engine/src/game/apply-action-state.ts)
umfasst alle Einträge. Sie gehören zum gespeicherten Zustand und zum Hash.
Sie gehören weder zur [Spielersicht](player-contract.md) noch zum öffentlichen
Ereignis. Die Anzeige erhält die projizierte Frage und die öffentlichen Folgen.
Die Anzahl der Fortsetzungen und ihre Reihenfolge sind intern. Der
[Persistenzvertrag](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
regelt die Wiederaufnahme bei erneutem Öffnen und nach Undo.

Die [Stapeloperationen](../../../packages/engine/src/mechanics/execution-stack.ts)
benötigen nur den Stapel und das Spielergebnis. Die Regelmodule liefern zur
Laufzeit die Funktionen für Bereitschaft, Rückkehr und Abschluss bei Spielende.
Keine Funktion oder Referenz auf eine laufende Partie wird gespeichert.

1. `suspendExecution` hält eine tatsächlich unterbrochene Arbeit mit ihrem
   nächsten Schritt fest. Der Schaden kann bereits verbucht sein. In diesem
   Fall wartet nur noch der Folgeeffekt.
2. `currentExecution` zeigt ausschließlich den innersten Eintrag. Solange
   dessen Eingabe, Prävention, Ersatz oder abhängige Ziehung aussteht, bleibt
   der äußere Auftrag unberührt.
3. `advanceExecutionStack` nimmt einen bereiten Eintrag vor der Rückgabe ab.
   Der Empfänger prüft seine Bindungen und darf weitere Arbeit unterbrechen.
   Danach entscheidet der neue oberste Eintrag. Ein weiterer Wartezustand muss
   an ein tatsächlich offenes Fenster oder einen inneren Vorgang gebunden sein.
   Kein Eintrag darf sich unverändert als sofort ausführbar zurücklegen.
4. Bei Spielende erhält nur ein oben liegender `finish_damage`-Eintrag
   das noch zu verbuchende Schadens- oder Ersetzungsergebnis. Alle
   abhängigen Restaufträge entfallen. Kein weiterer Eintrag wird angelegt.
   Eine Flatline darf den Schadensbeleg auch nach dem Entfernen des Runs
   nicht verlieren.
5. Scheitert eine Bindung, geht die Diagnose an die
   [Aktionsgrenze](../../../packages/engine/src/game/apply-action.ts).
   Dort scheitert die Aktion strukturiert mit dem unveränderten Ausgangsstand.
   Die teilweise bearbeitete Kopie wird verworfen. Ein erfolgreicher Aufruf
   erzeugt weiterhin genau einen Versionsschritt und ein Ereignis, unabhängig
   von der Zahl der inneren Rückgaben.

## Grenzen der Verschachtelung

Für den gemeinsamen Schadensstapel sind höchstens **zwei Einträge** gültig.
Die [Bindungsprüfung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
legt fest, welche Rückwege zusammengehören. Die Schleife in
`advanceExecutionStack` gibt keine allgemeine Höchsttiefe für Spielvorgänge vor.

- Außen kann eine ausgespielte Karte, ein Zugriff, ein Run-Start-Marker
  oder das Trashing der Schadensquelle warten. Solange das Schadensergebnis
  selbst aussteht (`finish_damage`), bleibt der Aufrufer allein.
- Als innerer Eintrag ist nur `first_damage_draw` mit derselben
  Schadenskennung zulässig. Diese Ziehung kann auch allein stehen.
- Die Engine verwaltet weitere Abhängigkeiten gesondert. Dazu gehören die
  [Tag-Reaktionen](../../../packages/engine/src/game/damage/tag-damage-reactions.ts)
  und die [Ziehungen nach Tag-Vermeidung](../../../packages/engine/src/game/damage/tag-avoidance-followup.ts).
  Gleichrangige Marker und Belohnungen folgen nacheinander. Ihre Anzahl
  sagt wenig darüber aus, wie viele Aufrufer gleichzeitig warten.

### Gegenproben auf `a999207bba`

Die Versuche liefen im Speicher ab [vorbereiteten Stellungen](../../../tests/project-lion/marker-fixture.ts).
Geprüft wurden die angebotenen Aktionen ab dieser Stellung, die Zustände
und der Vergleich des Endhashs mit dem Replay. Die Versuche belegen keine
vollständige Partie ab Deckaufbau.

| Versuch | Beobachtung |
| --- | --- |
| 32 Cerberus-Marker, fünf Handkarten, Agenda 64, keine Apotheke | Die Korp ersetzte jedes Paket von zwei Netzschaden vollständig. 32 Entscheidungen ergaben 64 PDCA-Marker. Alle fünf Handkarten blieben erhalten. Höchstens ein gemeinsamer Eintrag. |
| [M7 aus Lion 3](project-lion-3.md#abschlussbericht-lion-22) mit unveränderten Karten und Spielziel sieben | Cerberus → Nachtapotheke → Ziehsteuer der Stadtüberwachung → Notfallvollmacht → Ersatzentscheidung der Korp. Vier Aufrufer warteten bei zwei gemeinsamen Einträgen. Nach den übrigen Markern erreichte der Runner mit einer Handkarte und einem Tag die ICE-Annäherung. |
| Zusätzliche Ziehung nach Tag-Vermeidung, nur im Test | Bei drei verschachtelten Vermeidungen warteten drei Ziehungen auf die vierte. Der gemeinsame Stapel hielt zwei Einträge, der gesonderte Tag-Stapel drei. Nach der letzten Zahlung waren beide leer. Der Run ging mit neun Handkarten und einem Tag weiter. |

Für den dritten Versuch erhielt Fall Guy (373) nur im Test die
[Zusatzwirkung](../../../tests/maintenance-window/repair-reactive-group/avoidance-draw-fixture.ts),
während eines Runs nach einer Tag-Vermeidung zwei Karten zu ziehen.
Diese Fähigkeit gehört nicht zur gedruckten Karte. Ausgangslage waren
ein Cerberus-Marker, fünf Handkarten, eine Nachtapotheke, drei Kopien
von 373, eine aktive Stadtüberwachung und die gewerteten Agenden 64 und 724.
Nach dem unersetzten Cerberus-Schaden zog der Runner über die Apotheke.
Bei den ersten drei Steuerfragen wählte er jeweils den Tag und vermied
ihn mit einer Kopie. Den vierten Tag erhielt er. Die Korp ersetzte einen
der beiden Schadenspunkte von 724. Für die jeweils zweite Karte der
drei Zusatzziehungen zahlte der Runner von innen nach außen je einen Credit.
Auch die Varianten mit einer und zwei Kopien erreichten die ICE-Annäherung.

### Abgewiesene Rückwege

In Kopien von M7 vor der Ersatzwahl für 724 führte ein zusätzlicher
Zieh- oder Elterneintrag bei der Zustandsprüfung und bei der nächsten
Antwort zu `execution_return_order_invalid`. Der Ausgangszustand blieb
unverändert. Zwei direkte Aufrufe der internen Stapeloperationen prüften
weitere Grenzen. Ein fremder Schadensauftrag aus dem bezahlten Stresstest
scheiterte an `damage_caller_reward_mismatch`, ein weiterer Run-Start am
bereits belegten Stapel an `run_start_damage_stack_invalid`.
Diese Eingriffe waren künstlich. Bei den geprüften Spieleraktionen mit
unveränderten Karten trat kein Überlauf auf.

### Entscheidung für neue Karten

Der bestehende Stapel bleibt erhalten. Vor einer Erweiterung ist zu prüfen,
welche Arbeit tatsächlich unterbrochen wird und was nach der inneren
Entscheidung genau einmal weiterlaufen muss. Drei hypothetische
Karteneffekte zeigen unterschiedliche Anforderungen.

| Kartenidee | Vor der Umsetzung zu klären |
| --- | --- |
| Während einer Schadensreaktion eine Vorbereitung mit eigenem Schaden ausspielen | Können beide unabhängigen Schadensquellen, Zahlungen und Folgeeffekte über die innere Prävention hinweg gebunden bleiben? |
| Während einer ICE-Begegnung einen zweiten Run beginnen | Wie ruhen Fort, ICE-Position, temporäre Credits und Zugriffsrechte des ersten Runs bis zur Rückkehr? |
| Nach jeder Ziehung eine Karte abwerfen, um zwei weitere zu ziehen | Welche Ressource begrenzt die Folge, wenn eine weitere Wirkung abgelegte Karten zurückmischt? |

Diese Entwürfe wurden nicht als vollständige Karten ausgeführt. Eine neue
Architekturuntersuchung lohnt sich, sobald ein legaler Ablauf einen
Rückweg verliert oder verdoppelt oder mehrere Mechaniken dieselbe
Fortsetzung getrennt implementieren müssten.

## Bindungen der beiden Piloten

| Eintrag | Gebundene Arbeit und Ergebnis | Abbruch und Rest |
| --- | --- | --- |
| `on_play_damage` | Bezahlte Ursprungsaktion mit Quelle, Definition, Wahl, Schadensindex, nächstem Effekt und Credit-Index. | Die regelgerechte Kartenbewegung beim Ausspielen lässt die Bindung bestehen. Bei anderer Definition oder ungültigem Index scheitert die Aktion. Der nächste Effekt verwendet die bezahlte Aktion ohne erneutes Ausspielen. |
| `first_damage_draw` | Ein wartender Ziehvorgang der gebundenen Erstschadenquelle mit Schadenskennung, Menge, tatsächlich gezogenen Karten als Anzahl und gegebenenfalls Ziehfolgenkennung. | Die Ziehung gehört zum erfassten Auslöser. Sie bleibt auch nach einer Zwischenentscheidung an ihre Quelle gebunden. Nach dem Ergebnis entscheidet die nächste Kopie oder der Aufrufer. Verzicht startet keine Ziehung. |
| `access_damage` | Run, Zugriffskarte, Definition, Ursprungszone, bezahlte Credits, Effekt, Schadensschritt und Folgeschritt. | Beim normalen Fortsetzen müssen Run und aktuelle Zugriffskarte zusammenpassen. Eine verlorene Bindung ist ein Fehler. Nach tödlichem Schaden bleibt nur der Beleg. Kein Tag, kein neuer Zugriff. |

Bei beiden Schadensaufrufern darf nur `finish_damage` das Ergebnis der
Prävention oder Ersetzung entgegennehmen. Die Schadenskennung bezeichnet
den auslösenden Vorgang. `continue_effects` hält fest, dass die Entscheidung
schon verbucht ist. Die tatsächlichen Werte stehen im zugehörigen Ereignis.
Ein Ersatz erzeugt keinen erfundenen Schadenswurf. Ein späterer Antwortender
übernimmt weder die Quelle noch den Zahlungsauftrag. Welche Reaktionen
nach Schaden, Ersatz oder vollständiger Prävention zulässig sind, entscheidet
weiter die [Schadensauflösung](damage-runtime-architecture.md).

Die [Prüfung der Stapeloperationen](../../../packages/engine/src/mechanics/execution-stack.test.ts)
deckt eine blockierte Rückgabe über Speichern und Laden, eine neu geöffnete
Wahl, Spielende und den Abbruch durch eine ungültige Bindung ab. Die
Integration der Regelmodule ist über echte Spieleraktionen belegt in [LION-08](project-lion.md#lion-08--pilot-mit-dem-bezahlten-stresstest)
und [LION-09](project-lion.md#lion-09--trap-und-entscheidung-über-den-umfang).

## Ablauf im Spiel

Die [gemeinsame Rückkehr](../../../packages/engine/src/game/choices/advance-execution.ts)
prüft nach einer Antwort und nach automatischen Teilschritten den obersten
Eintrag. Das ist wichtig, wenn die Korp-Entscheidung beendet ist, die
zugehörige Ziehung aber erst danach abgeschlossen wird. Die Abfrage ohne
Stapel kostet einen Feldzugriff. Nur bei einer wartenden Antwort prüft
die [Bindung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
die zugehörigen Quellen und Kennungen. Diese Prüfung berührt bei den Piloten
höchstens zwei Einträge. Sie verhindert zum Beispiel das Wiederholen
derselben Zahlung bei einem doppelt gespeicherten Rückweg oder eine Antwort
für eine andere Zugriffskarte. Ein unpassender Auftrag wird abgelehnt.
Die ausführlichere Prüfung importierter Zustände bleibt getrennt.

Die Erstschadenfolge bindet die Art ihres Aufrufers bereits beim Angebot
in `pendingFirstDamageRewards.returnTo`. Bei einem verschachtelten Aufruf
müssen der unterste Eintrag und die Schadenskennung dazu passen. Eine
eigenständige Ziehung etwa nach ICE-Schaden hat ausdrücklich
`standalone` als Ziel. Die Bindung liegt außerhalb des Stapels.
Der [Import- und Antworttest](../../../packages/engine/src/index-tests/mechanics/paid-stress-test-return.test.ts)
entfernt in Kopien den äußeren Eintrag oder den ganzen Stapel. Die Prüfung
verwirft diese Kopien vor der Antwort des Runners beziehungsweise der Korp.
Für die Integrität des gesamten Verlaufs bleiben StateHash und Replay
maßgeblich. Eine ältere offene Erstschadenfolge ohne Bindung wird abgelehnt.

Wartet der Runner-Zugbeginn oder das Runner-Zugende auf die Apotheke,
hält das private Engine-Ereignis in `firstDamageTurnReturn` die
Schadenskennung, Zugnummer und Fortsetzung fest. Die Prüfung vergleicht
die aktuelle Fortsetzung mit diesem Eintrag auch an einem weiteren
Halt für die Ziehsteuer. Ohne einen solchen Auftrag ist kein zusätzlicher
Zugwechsel zulässig. Die [Gegenproben](../../../tests/project-lion/turn-return.test.ts)
prüfen beide Richtungen mit unverändertem Journal.

Die [Ausspielfolge](damage-runtime-architecture.md#geordnete-on-play-effekte)
verwendet wieder die ursprünglich bezahlte Aktion. Der
[Zugriff](access-runtime-architecture.md) bleibt am aktuellen Run und der
gewählten Wirkung der Karte gebunden. Die Verarbeitung einer nachträglichen
Tag-Vermeidung und die Reihenfolge weiterer Zugriffskarten behalten eigene
Zuständigkeiten.

Beim erfolglosen Run ermittelt der [Run-Abschluss](../../../packages/engine/src/game/run/run-end-counter-triggers.ts)
die berechtigten Quellen im angegriffenen Fort und die Kartenbeträge.
Erstmaligkeit und Aktivität gelten für diesen Zeitpunkt. Bei Umleitung
bleibt die Run-ID auch am laufenden Ertrag erhalten. Das private
Engine-Journal bindet mit `runEndCreditProgress` diese Verteilung und
die ausstehenden Quellen samt Beträgen in der erteilten Reihenfolge.
Import und erste Antwort vergleichen nur den offenen Auftrag. Die Prüfung
verhindert eine falsche Gutschrift und eine vorzeitige Rückgabe der
geparkten Entscheidung auch bei entfernter Restliste. Bei der letzten
Verteilung ist eine leere Restliste korrekt. Die [Auflösung](../../../packages/engine/src/game/economy/run-end-credit-rewards.ts)
gibt die geparkte Wahl danach einmal mit neuer Versionsbindung zurück.

## Schlaghund nach einem Treffer

Der dritte Aufrufer [Schlaghund](../../../packages/engine/src/game/corp/special-damage-abilities.ts)
wartet ausschließlich auf das Trashing der auslösenden Karte.
`trash_damage_source` hält die Karte und Definition sowie Quelle und
Versionsstand der bezahlten Aktion. Die Schadenskennung gehört zu dieser
Aktivierung. Das ist bei einer verdeckten Reaktion nach Fleischschaden
wichtig. Die Reaktion kennt die abgeworfene Menge und kann auch beim
zweiten Schaden desselben Zuges auftreten. Sie identifiziert die
auslösende Installation nicht.

Nach der letzten offenen Antwort erhält die
[Regel für die Quelle](../../../packages/engine/src/game/corp/damage-source-trash.ts)
genau diese Karte zurück. Ein erfolgter Ersatz lässt das Trashing bestehen.
Eine aus dem Spiel ausgeschiedene Quelle hat keinen Ersatz durch eine
andere Kopie. Bei Spielende verfällt der Eintrag. Der Schadensbeleg gehört
bereits der Schadensauflösung.

Die Korp ist auch dann für das Trashing verantwortlich, wenn der Runner
die letzte Antwort gegeben hat. Er erhält dafür keine Belohnung für das
Trashen gegnerischer Karten. Für die spätere Bewegung der Quelle geht
ein eigener öffentlicher `trash_source`-Beleg an beide Seiten. Bis dahin
meldet die [Chronik](../../../apps/web/app/chronicle-schlaghund.test.ts)
nur den Wurf und den jeweiligen Stand der Schadensentscheidung.

## Run-Beginn und Erstschaden

[Run-Start-Schaden](../../../packages/engine/src/game/run/run-start-damage.ts)
legt nur bei einer Unterbrechung einen `run_start_damage`-Eintrag ab.
`run.startDamage` bindet die anfänglichen Typen, Mengen und die Zahl
abgeschlossener Pakete je Typ. Nach den eigenen Runner-Quellen bestimmt
die Korp bei mehreren verbleibenden Typen den nächsten Marker. Die
[Wahl](../../../packages/engine/src/game/run/marker-order.ts) hat eine
eigene Kennung und keinen wartenden Schadensaufruf. Gleiche Kopien
verbrauchen keine Entscheidung. Erst nach allen Reaktionen zählt ein
Paket als abgeschlossen. Der Run hält bei Schutz und anschließendem
PDCA-Ersatz den Restbetrag. Eine angeforderte Beendigung bindet ihre
Quelle auch am wartenden Marker. Der Eintrag bezeichnet Run, Zug, Definition, Typ
und laufende Nummer. `finish_damage` erhält den Ausgang der Schadensregel
noch in der abschließenden Aktion. Beim Spielende genügt dafür der
verbliebene Eintrag. `continue_effects` wartet ausschließlich auf die
zugehörige Erstschadenreaktion und erhält keinen zweiten Schadensbeleg.

Einziges mögliches Kind ist `first_damage_draw`. Die Belohnung führt
die gestartete Kopie in `drawing` mit der noch laufenden Ziehfolgenkennung.
Der Ziehabschluss entfernt diese Kennung gemeinsam mit der am Kind. Die
Kopie bleibt bis zur letzten Folgeentscheidung gebunden. Die geparkte
Elternziehung des separaten Tag-Stapels ist dabei zulässig. Die nächste
Kopie kommt aus der verbleibenden Quellenliste. Die erfasste Instanzfolge
und die Zahl der Antworten binden die verbleibenden Quellen. Die Ziehzahl
bleibt auch während einer Wahl nach Abschluss der Ziehsequenz prüfbar. Fehlende Einträge, fremde
Quellen und vertauschte Reihenfolgen scheitern beim Import und vor der
Antwort. Bei einem offenen Marker müssen Art, Seite und Kennung der
Wahl zum konkreten Präventions- oder Ersatzfenster und zu dessen
Eröffnungsversion passen. Die anschließende Erstschadenreaktion darf
keinen Auftrag zum Zugwechsel übernehmen. Beim Spielende verfallen
abhängige Arbeiten.
