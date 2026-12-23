# Register der offenen Auswahlen

Status: aktueller Vertrag

`ChoiceRequest.source` beginnt mit einer festen Kennung. Dahinter können mit
`:` getrennte Bindungen stehen, zum Beispiel `runner_draw.draw_tax:7:card_1:0`.
`packages/shared/src/choice-source.ts` listet alle Kennungen. Der Typ
`ChoiceSource` lässt beim Erzeugen einer Auswahl keine andere zu.

## Auflösung

`CHOICE_RESOLVERS` in `choices/pending-choice-resolution.ts` ist die einzige
Zuordnung von der Kennung zum Owner. Die Tabelle ist über
`Record<ChoiceSourceKind, …>` vollständig. Eine Kennung ohne Owner kompiliert
nicht.

- Verglichen wird die ganze Kennung, nie ein Präfix.
- Unbekannte Kennungen und Owner, die ablehnen, enden mit
  `MissingChoiceResolverError`. Der Zustand bleibt unverändert.
- Hidden Zone, Corp-Zonen und gewertete Agenden führen eigene Tabellen mit
  denselben Kennungen. Das Register übernimmt sie über `choiceEntriesOf`.
- Der Owner prüft Seite, StateVersion, Quelle und Bindungen weiterhin selbst.

## Bindungen

`packages/shared/src/choice-bindings.ts` beschreibt je Kennung, welche Werte
in welcher Reihenfolge folgen. Nur diese Datei setzt den Text zusammen und
zerlegt ihn.

- `bindChoiceSource(kind, { … })` schreibt die Quelle mit benannten Werten. Ein
  Wert, der sich nicht unverändert zurücklesen ließe, bricht ab.
- `readChoiceBindings(source, …kinds)` liest die Werte einzeln. Bei einer
  anderen Kennung ist das Ergebnis `undefined`, ebenso jeder fehlende oder
  fehlerhafte Wert. Der Owner weist die Auswahl dann ab.
- `readCompleteChoiceBindings(source, …kinds)` liefert nur ein Ergebnis, wenn
  die ganze Quelle stimmt und nichts übrig bleibt.
- `isBoundChoiceSource(source, kind, { … })` vergleicht mit genau einer Kennung
  und genau diesen Werten. Fehlende oder unmögliche Werte passen zu keiner
  Quelle und brechen nicht ab.
- `isChoiceSourceOf(source, …kinds)` prüft allein die Kennung.

`pnpm check:choice-source-access` meldet Code, der Quellen selbst zerlegt,
zusammensetzt oder am Textanfang erkennt. Der Lauf ist Teil von
`check:engine-source-structure` und umfasst Engine, KI, Server und Oberfläche.
Ausnahmen gibt es nicht.

## Neue Auswahl

1. Kennung in `CHOICE_SOURCE_KINDS` ergänzen.
2. Trägt sie Werte, das Layout in `choice-bindings.ts` und ein Beispiel im
   zugehörigen Test eintragen.
3. Quelle als Literal oder mit `bindChoiceSource` bilden.
4. Owner in `CHOICE_RESOLVERS` oder der passenden Domain-Tabelle eintragen.

## Kompatibilität

`source` gehört zu StateHash und Replay. Vorhandene Kennungen dürfen deshalb
nicht umbenannt und vorhandene Layouts nicht umgestellt werden. Der Test
`choice-bindings.test.ts` hält die Schreibweise jedes Layouts fest. Einige ältere Kennungen erzeugt die Engine nicht mehr.
Sie bleiben für gespeicherte Partien eingetragen.

PlayerViews geben `source` als einfachen Text weiter. KI und Oberfläche lesen
ihn nur, mit denselben Funktionen, und lösen keine Auswahl auf.
