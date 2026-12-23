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

## Neue Auswahl

1. Kennung in `CHOICE_SOURCE_KINDS` ergänzen.
2. Quelle als Literal oder mit `choiceSource(kind, …bindings)` bilden.
3. Owner in `CHOICE_RESOLVERS` oder der passenden Domain-Tabelle eintragen.

## Kompatibilität

`source` gehört zu StateHash und Replay. Vorhandene Kennungen dürfen deshalb
nicht umbenannt werden. Einige ältere Kennungen erzeugt die Engine nicht mehr.
Sie bleiben für gespeicherte Partien eingetragen.

PlayerViews geben `source` als einfachen Text weiter. KI und Oberfläche lesen
ihn nur und lösen keine Auswahl auf.
