# Begrenzte Stack-Sichtung mit typgefilterter Handaufnahme

Status: aktueller Regel- und Umsetzungsvertrag

`look_top_stack_take_matching` sichtet höchstens `count` vorhandene oberste
Stackkarten privat. Der Runner darf passende Karten auf die Hand nehmen;
`allowedTypes`, `maxTaken` und `costPerTaken` sind unabhängige Parameter.
Ohne `maxTaken` begrenzen Treffer und bezahlbare Gesamtkosten die Auswahl.
Nur tatsächlich gewählte Karten werden vorgezeigt. Die Aufnahme ist kein
Ziehen und erlaubt keine kostenlose Installation. Ein leerer Stack erzeugt
keine Auswahl und verhindert einen bereits bezahlten Installationseffekt nicht.

Bei `shuffleRemainder: true` mischt der bestehende Shuffle-Owner den restlichen
Stack. Bei `false` legt der Runner alle nicht genommenen gesichteten Karten
in selbst gewählter Reihenfolge unter den unveränderten übrigen Stack.
Position 1 dieser Gruppe wird zuerst gezogen. Ab zwei Restkarten öffnet die
Engine eine private, vollständige Permutationsauswahl. Keine Identitäten oder
Reihenfolgen dieser Gruppe gelangen in öffentliche Ergebnisse.

## Gemeinsame Owner und Prüfumfang

| Vertrag / Aufruf                  | Owner und Nachweis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deklaration                       | `packages/cards/src/engine/definition-effect-contracts.ts`; Zahlen, Filter und Restpolitik bleiben mechanische CardSpec-Daten.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Aktivierung und Spiel             | `effect-families/hidden-zone-resource-effects.ts`, `card-implementation-runtime-activated-resolve.ts` und `card-implementation-runtime-onplay.ts` reichen dieselben Parameter an `hidden-zone-runtime-deps.ts` weiter.                                                                                                                                                                                                                                                                                                                         |
| Tatsächliche Installation         | `card-implementation-runtime-lifecycle-immediate.ts` bindet `on_install` nach Platzierung und vollständiger Zahlung. Direkte, effektvermittelte und verzögerte Installation teilen diesen Einstieg. Automatische Installationen tragen den Sichtungsbeginn über den vorhandenen Effekt-Collector des Zugwechsels; sie benötigen keine künstliche Spieleraktion. Bloßes Hosting als inaktives Ersatzteil löst ihn nicht aus.                                                                                                                    |
| Private Sichtung und Handaufnahme | `search-choice-activations.ts`, `search-choice-resolvers.ts` und `topn-move-intents.ts` besitzen Angebot, aktuelle Auswahlprüfung, Zahlung, Bewegung und öffentliche Offenlegung.                                                                                                                                                                                                                                                                                                                                                              |
| Restreihenfolge                   | `stack-inspection-remainder.ts` bindet die konkret verbliebenen Instanzen und prüft eine vollständige, duplikatfreie Permutation vor der Bewegung. Ohne Mischen bleibt der Zufallszähler unverändert.                                                                                                                                                                                                                                                                                                                                          |
| KI                                | `runner.develop_board_and_hand` bewertet die gegenwärtige Auswahl und Restreihenfolge mit seiner vorhandenen Handbewertung (`discardKeepScore`); gemeinsame Choice-Helfer liefern nur die zulässigen Optionen. Ein Resolver überträgt ausschließlich die gebundene Auswahl. Unbekannte Treffer werden vor der Sichtung nicht behauptet. Einmalige Installationssichtung ist ein eigener Installationsnutzen, keine fortdauernde Suchfunktion im Rig; eine bereits verbrauchte Kopie erfüllt diesen Nutzen für eine weitere Installation nicht. |
| Darstellung                       | Der gemeinsame Choice-Vertrag kennzeichnet die Ablage unter dem Stack. Öffentliche Ereignisse tragen Quelle, tatsächliche Aufnahme und Restanzahl; DE/EN/FR-Chronik und Seitenansichten erhalten keine privaten Restidentitäten.                                                                                                                                                                                                                                                                                                               |

Die fokussierte Regression kreuzt Sichtungszahl, Auswahlobergrenze, Preis und
Restpolitik, erhält die bisherigen Shuffle-Aufrufer und prüft Installation,
Wiederinstallation, kurzen/leeren Stack, Nichttreffer, Verzicht, ungültige
Auswahl, private Reihenfolge, native KI-Choices und deterministischen Replay.

Der gemeinsame Suchpräsentationsvertrag führt `costPerTaken` einschließlich
Null aus demselben Choice-Erzeuger wie die Ausführung. Native und nummerierte
Angebote, der positive KI-DTO-Leser und die DE/EN/FR-Auswahl übernehmen ihn.
Die Handentwicklung vergleicht den beobachteten Kartenwert mit dem
Aufnahmepreis; sie bindet Auswahl und tatsächliche Ausgabe gemeinsam.
`boundStackInspectionProjection` übernimmt diese Bindung ohne neue Bewertung
in die Zugprojektion. Native Gegenfälle prüfen eine nützliche bezahlte
Aufnahme und einen Verzicht trotz ausreichender Credits. Die Chronikprüfung
prüft Preis 0 mit Aufnahmegrenze 1 sowie Preis 2 mit Aufnahmegrenze 2,
einschließlich Verzicht und leerem Stack.
