# Handkarten als geordnete Wirkung abwerfen

`discard_from_grip` ist ein generischer Runner-Effekt mit positiver ganzzahliger
`amount` und `visibility: "hidden_info_barrier"`. Er gehört zur geordneten
Effektfolge einer aktivierten Fähigkeit oder einer On-play-Fähigkeit.
Er ist kein Aktivierungspreis und setzt keine Mindesthandgröße voraus.

Der Runner wirft genau `min(amount, aktuelle Handgröße)` verschiedene Karten
seiner Wahl aus der gesamten aktuellen Hand auf den Heap ab. Bei leerer Hand
entsteht keine Auswahl; die nächste Wirkung läuft trotzdem weiter. Alte
Handkarten und gerade gezogene Karten sind gleichermaßen zulässig. Eine
Typbeschränkung oder freiwilliges Überspringen besteht nicht.

## Reihenfolge und Fortsetzung

Der vorhandene Ziehowner beendet zunächst den gesamten Ziehvorgang einschließlich
Ziehsteuern, Prävention und Ziehersatz. Crash Everetts Auswahl aus den tatsächlich
gezogenen Karten bleibt eine eigene, frühere Entscheidung. Erst danach öffnet
der Abwurfowner seine neue Auswahl aus der dann vorhandenen Hand.

Die bezahlte Fortsetzung bindet Quelleninstanz, Definition, kanonische Fähigkeit,
Effektindex, nächsten Index, Credit-Gewinnordinal und ursprüngliche Aktionsparameter.
Die Choice bindet zusätzlich Ursprung, Version und Optionen. Nach gültigem
Abwurf führt derselbe Effektinterpreter am nächsten Effekt weiter. Aktions- und
Creditkosten werden dabei nicht erneut bezahlt. Fehlende oder widersprüchliche
Bindungen scheitern sichtbar; es gibt keinen stillen Ersatzabwurf.

Die Quelle kann beim Ausspielen bereits auf dem Heap liegen. Ihr Ort wird aus
dem jeweiligen Einstieg übernommen; er wird nicht aus der Anzahl verfügbarer
Handkarten abgeleitet. Andere Aufrufer benötigen einen ausdrücklichen
Fortsetzungsvertrag; der Interpreter lehnt einen fehlenden Abwurfcallback ab.

## Gemeinsame Owner und Prüfanschlüsse

| Vertrag                          | Owner und Aufrufpfade                                                                                                                            | Ausführbarer Nachweis                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Geordnete Wirkung und Teilmenge  | `ability-engine/hand-discard.ts`, `effect-families/draw-effects.ts`; aktivierter und On-play-Interpreter                                         | `hand-discard.native.test.ts`, `hand-discard-parameters.native.test.ts`: normale Wirkung, leere Zonen, unabhängige Mengen, beide Einstiege                              |
| Bezahlte Fortsetzung             | `game/choices/card-effect-discard.ts`, `game/card-implementation/resume-card-effect-draw.ts`                                                     | Crash: Trash und Rücklage; getrennte Ziehsteuern; nur einmalige Kosten; Replay und StateHash                                                                            |
| Zonenänderung                    | `game/state/zone-mutation.ts#discardHandCard`; Karteneffekt und normale Handbereinigung                                                          | Abwurf tatsächlicher ausgewählter Karten, ungültige Auswahl und veraltete Version abgelehnt                                                                             |
| Mengenprojektion                 | `ordered-hand-projection.ts` verwendet vorhandenen Ziehowner und `gripDiscardCount`; Angebote beider Einstiege                                   | Parametertest einschließlich weniger Ziehkarten als Abwürfen; `action-economy-projection.test.ts` für negative Handbilanz                                               |
| KI-Bewertung                     | `runner.develop_board_and_hand`, `runner/hand-development/hand-discard-choice.ts`; vorhandene Handwertbewertung und sequenzielle Abwurfbewertung | `runtime/hand-discard.native.test.ts`: frei gewählter Aktivierungskopf, Crash-Fortsetzung, tatsächlicher Abwurf und Erhalt sofort nutzbarer Finanzierung bei Geldmangel |
| Ausführung gebundener KI-Auswahl | Planinstanz → Zugprojektion → `selected-choices-for-decision.ts` → `applyAction`                                                                 | Quelle, Action, StateVersion und Optionsliste müssen der bewerteten Auswahl entsprechen                                                                                 |
| Sichtbarkeit und Darstellung     | `public-card-ability-context.ts`, gemeinsame Aktions-/Choice-Präsentation und Chronik                                                            | `hand-discard-presentation.test.tsx`: native und nummerierte Angebote, DE/EN/FR, beide Seiten, Auswahlbeginn und Ergebnis mit Parametervarianten                        |

Die Mengenprojektion enthält nur bekannte Anzahlen, keine zukünftigen
Kartenidentitäten oder behaupteten Abwurfentscheidungen. Die Nettohandbilanz
ist vorzeichenbehaftet; Pflichtabwürfe dürfen die Zahl gezogener Karten
übersteigen. Der Verbrauch einer ausgespielten Quelle bleibt separat.
Mehrere ersetzte Ziehpakete behalten die vorhandene exakte Projektionsgrenze,
weil eine dazwischenliegende Rücklage den späteren Stapel verändern kann.

Der Hintcompiler führt den typisierten Abwurfeffekt neben Ziehung und
Creditgewinn. Die konkrete Auswahl bewertet der bestehende Handentwicklungsowner
erst an der aktuellen Engine-Choice. Er nutzt die gemeinsame Handbewertung
einschließlich Liquidität und Duplikaten; der Ausführungsbinder entscheidet
nicht erneut. Bei mehreren Abwürfen wird die verbliebene Hand nach jeder Wahl
neu bewertet.

Öffentliche Ereignisse nennen Quelle, Phase, tatsächliche Abwurfzahl und Heap;
die private Hand und ihre Optionswerte bleiben privat. Creditgewinn und
Ziehergebnis stammen weiterhin von ihren vorhandenen Ergebnisownern.
Die gemeinsame Aktionspräsentation der Folge Ziehen–Abwerfen–Creditgewinn
verwendet strukturierte Mengen, ohne den eigenen Kartennamen zu wiederholen.
