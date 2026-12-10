# Permanente −1-Stärkemarker auf Icebreakern

## Gemeinsamer Vertrag und Owner

Der bestehende CounterType `breaker_strength_penalty` bezeichnet gewöhnliche
−1-Stärkemarker (EN: −1 strength counters). Jeder Marker senkt die vom
Engine-Ableitungsowner berechnete Breaker-Stärke um 1, auch unter 0.
Pump-Boni werden weiterhin durch dieselbe Engine-Ableitung addiert.
Die Marker sind weder Virus-, Puzzle-, Acid-, Leech- noch Verschleißmarker.
Virus-Purge und Run-Ende entfernen sie nicht. Der Zonenwechsel des Trägers
räumt sie über den bestehenden Zonenowner auf; das Entfernen der Quelle
ändert bereits gelegte Marker nicht. Sie lösen keinen Selbsttrash aus.

`CardResolvedPrintedSubroutineImplementation.add_icebreaker_strength_penalty`
bindet einen positiven ganzzahligen Betrag. CardSpec-Projektion und
`printed-subroutine-implementations.ts` reichen denselben Betrag in die
effektive Subroutinenfolge. Es gibt keine zusätzliche Zahlung.
`game/run/installed-breaker-strength-counters.ts` besitzt Zielangebot und
Fortsetzung; `addCardCounter`, die vorhandene Stärkeableitung und
`state/zone-mutation.ts` behalten Speicherung, Wirkung und Lebenszyklus.

Zulässig ist jeder offene, installierte, vom Runner kontrollierte Icebreaker,
einschließlich gehosteter Programme und deaktivierter Wartungsquellen.
Breaker-Nutzung, Begegnungskompatibilität und aktuelle Stärke begrenzen den
Zielsatz nicht. Die Korp trifft die zwingende öffentliche Einzelwahl.
Ohne Ziel wird die Subroutine mit tatsächlich null gelegten Markern beendet;
nachfolgende Subroutinen bleiben wirksam. Brechen verhindert nur die jeweilige
Subroutine.

Normaler Run, temporäre Begegnung und vervielfachte Subroutinen verwenden
`resolveEncounterPrintedNonTraceEffect`. Die Choice bindet Run, physische
Quelle, Definition, effektiven Subroutinenindex und -ID, Betrag, Option und
StateVersion. Ihre Fortsetzung revalidiert diese Fakten vor der Mutation.
Ein modaler Aufruf ist durch den engeren bestehenden Modusvertrag nicht erlaubt.

## KI, Darstellung und Prüfansatz

Der Hintcompiler überführt Betrag und Effekt in
`persistent_counter_effect / installed_program / strength`; das gemeinsame
Semantikprofil reicht ihn an `corp.defend_servers`.
`corp/defense/installed-breaker-counter.ts` bewertet die gegenwärtigen
öffentlichen Ziele: aktive vor abgeschalteten Breakern, positive vor bereits
erschöpfter Stärke, dann Installationskosten und stabile Options-ID.
Das ist eine begrenzte aktuelle Materialbewertung, keine behauptete
hypothetische Abdeckungs- oder Runpreisberechnung. Eine zusätzliche eigene
Stärkeformel existiert nicht.

Die Phase `resolve_breaker_counter` bindet das Ziel vor TurnPlanner und
Executor. Die Laufzeit behandelt dieses Fenster als Fachplanentscheidung;
der Choice-Helfer übernimmt nur dessen exakte Bindung. Der Runner liest nach
der tatsächlichen Mutation neu erzeugte Engine-Fakten für Pumpen und Brechen.
Installation und Rezzen verwenden die vorhandenen Defense-Routen.

Auswahlbeginn ersetzt den vorläufigen Auflösungsbeleg durch einen konkreten
öffentlichen Choice-Effekt. Das Ergebnis nennt Quelle, Ziel, gelegten Betrag
und Gesamtbestand über `publicCounterMutation`. DE/EN/FR verwenden dieselben
Fakten für native und nummerierte Menüs, Marker und sichtbare Chronikeinträge.
Ein durch diesen vollständigen Effekt abgedeckter generischer Ereigniseintrag
wird nicht zusätzlich angezeigt.

Fokussierte Nachweise:

- `packages/engine/src/game/run/installed-breaker-strength-counters.test.ts`:
  freie Zielwahl, unabhängige Subroutinen, leere Ziele, kumulative Kopien,
  signed Stärke/Pumpen/Zonenwechsel, ungültige Choices, Betragsvariante,
  normale und temporäre Begegnung sowie deterministisches Replay.
- `packages/engine/src/game/counters/proteus-purge-foundation.test.ts`:
  der vorhandene Purgeowner erhält gewöhnliche Breaker-Strafmarker.
- `packages/ai/src/corp/defense/installed-breaker-counter.native.test.ts`:
  echte Plan-Köpfe für Installation und Rezzen, unterschiedliche Zielbewertungen,
  native Zielanwendung und anschließendes Pumpen/Brechen samt Replay.
- `apps/web/app/little-blinking-light-chronicle.test.tsx`:
  Beträge 1 und 2, native/nummerierte Auswahl und gerenderte Chronik in allen
  drei UI-Sprachen aus beiden Sichten, einschließlich des leeren Zielsatzes.

Die konkrete Kartenquelle und unveränderte Kartentexte bleiben in der CardSpec;
Importindex, Capability-IDs und KI-Hints entstehen aus den vorhandenen Generatoren.
