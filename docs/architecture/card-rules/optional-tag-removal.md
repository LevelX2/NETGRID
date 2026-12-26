# Freiwillige Tagentfernung beim Ausspielen und Aktivieren

`remove_tags` mit `mode: "up_to_amount"` verwendet eine tatsächliche
Mengenauswahl von null bis zum kleineren Wert aus gedruckter Höchstmenge und
aktuellen Tags. Null ist ein ausdrücklicher Verzicht. Die Mutation und ihre
öffentlichen `remove_tags`-Ergebnisse bleiben beim gemeinsamen Effektowner.

Steht der Effekt am Anfang der On-Play-Folge, bindet die normale Spielaktion
die Menge vor der Zahlung. Steht er später, entscheidet der Runner erst,
nachdem alle vorausgehenden Effekte abgeschlossen sind. Das Ausspielen
projiziert diese spätere freiwillige Entfernung nicht als bereits gewählte
Tagreduktion. Aktuell unterstützt die gemeinsame Mengenauswahl genau einen
optionalen Tagentfernungseffekt je Fähigkeit.

Bei einer aktivierten Fähigkeit mit alleiniger optionaler Tagentfernung
bindet jede angebotene Aktion ihre eigene Menge vor der Kostenzahlung.
**Danshis Zweitidentität** setzt mindestens einen Tag voraus. Der Runner
wählt zwischen null und höchstens drei vorhandenen Tags. Jede Aktivierung
kostet eine Aktion und die Ressource selbst, auch bei der Wahl von null.
Die Engine prüft die Menge gegen den aktuellen Tagbestand, die Fähigkeit
und den Ausführungsparameter. Die KI bewertet die tatsächliche Reduktion.

Eine vorausgehende Runner-Ziehfolge darf für Rezfenster, Ziehsteuer,
Tagvermeidung und Ziehersatz unterbrechen. `pendingRunnerOnPlay` bindet die
bereits gespielte Quelle im Heap, Ursprungsaktion, Seitenzug, nächsten
Effektindex und Credit-Gain-Ordinal. Die Fortsetzung bezahlt oder zieht
bereits abgeschlossene Schritte nicht erneut. Sie wartet auch auf eine
private Ziehersatzauswahl, nachdem die eigentliche Ziehsequenz beendet wurde.
Snapshot und StateHash erhalten diese Bindung; PlayerViews erhalten sie nicht.

Die Ablaufgrenze liegt im gemeinsamen On-Play-Interpreter
`executeOnPlayCardImplementationAbility`: Nur eine noch ausstehende spätere
Tagwahl verwendet diese Prep-Fortsetzung. Andere unterbrochene On-Play- und
aktivierte Ziehfolgen behalten `pendingCardEffectDrawContinuation` und den
Owner `resumePendingCardEffectDraw`. Der gemeinsame Post-Action-Pfad ruft
beide Fortsetzungsowner auf; ursprüngliche Payload, Effektindex und
Credit-Gain-Ordinal bleiben gebunden. Die Validierung prüft beide Zustände
unabhängig. `ordered-draw-tax.native.test.ts` prüft den generischen Gegenpfad
mit nachfolgenden Ressourcenwirkungen.

Unterbrochener Schaden beim Ausspielen verwendet `on_play_damage` auf dem
[Ausführungsstapel](../engine/execution-stack.md). Die Engine übergibt dessen
Ergebnis an `resumeOnPlayCardImplementationAfterDamage`. Die Tagfortsetzung
behält ihren eigenen Aufrufpfad. Im Defense-Owner bleibt die allgemeine
Phase `replace_damage` neben `choose_tag_removal` erhalten.

Nach der vollständigen Ziehauflösung verwendet
`runner.on_play_remove_tags` ausschließlich den dann aktuellen Tagbestand.
Ohne Tags geht die Folge mit tatsächlicher Entfernung null weiter; das
Ziehen bleibt auch bei leerem Stack legal. Die Wahl kostet keine zusätzliche
Aktion oder Credits und ist nach der letzten Spielaktion ausführbar.
Die Engine prüft bei der Auflösung Quelle, Fähigkeit, Effekt, Seite,
StateVersion, Optionsmenge und gewählte Menge erneut.

Die Defense-KI bewertet die kostenlose aktuelle Tagreduktion im bestehenden
Owner `runner.defense_and_recovery`. Ihr Step bindet die konkrete Option;
der Payloadresolver prüft und übernimmt diese Bindung ohne neue Entscheidung.
Vorausgehende verdeckte Ziehergebnisse bleiben eine Beobachtungsgrenze.
Die Vorbereitung aus der Hand konsumiert die geordnete Engine-Ressourcenquote
mit `deferredTagRemoval`; diese Beschreibung ist keine vorzeitig gewählte
Entfernung. Defense benötigt einen vorhandenen Tagbedarf und ein bezahltes
Präfix ohne zusätzliche Ziehsteuer-Tags. Unvollständige Präfixe bleiben
unbekannt. Die spätere tatsächliche Auswahl verwendet unverändert den dann
aktuellen Tagbestand und ihre eigene frische Bindung.

Die Oberfläche verwendet `on_play_remove_tags` für native und nummerierte
Angebote. Die öffentliche Chronik nennt Auswahlbeginn, Entfernen oder
Verzicht, Quelle und verbleibende Tags in DE/EN/FR. Ziehsteuer und Ziehersatz
behalten ihre eigenen tatsächlichen Ergebnisse; verdeckte Kartenidentitäten
werden nicht veröffentlicht.

Nachweise:

- `activated-tag-removal.test.ts`, `tag-removal-variants.native.test.ts`
  und `activated-tag-removal-presentation.test.tsx` prüfen Aktivierung,
  Kosten, Replay, KI-Auswahl, nummerierte Aktionen und beide Chroniksichten.
- `packages/engine/src/index-tests/mechanics/one-step-ahead.test.ts`: Wirkung,
  knapper Stack, beide Entscheidungen, Ziehsteuer/-ersatz, Revalidierung,
  Snapshot und Replay.
- `packages/ai/src/runtime/one-step-ahead.native.test.ts`: native Entscheidungen
  bereits vor dem Spielkopf sowie am wirklichen Enginefenster, mit DTO,
  Defense-/Step-/Actionbindung, Budgetgegenfällen und Anwendung.
- `apps/web/app/one-step-ahead-presentation.test.tsx`: native und nummerierte
  Auswahltexte und gerenderte Chronik aus beiden Spielersichten.
- `packages/engine/src/index-tests/mechanics/paid-stress-test.test.ts` und
  `packages/ai/src/runtime/paid-stress-test.native.test.ts`: bestehende
  Schadensfortsetzung und native Defense-Entscheidung am gemeinsamen Aufrufpfad.
- `packages/ai/src/runner/defense-recovery/grip-damage-replacement.test.ts`:
  allgemeine Schadensersatzphase mit realer Engine-Anwendung.
