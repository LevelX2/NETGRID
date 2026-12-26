# Nachziehen nach dem ersten erlittenen Schaden

Die CardSpec-Familie `firstDamageReward` beschreibt eine optionale Ziehung je
aktiver installierter Runnerquelle nach dem ersten tatsächlich erlittenen
Schadensereignis eines Seitenzuges. Die Karte bestimmt die Ziehzahl. Der Auslöser
ist kein Schadenverhinderungs- oder Flatline-Ersatzfenster.

## Ereignis und Quellenbindung

Der zentrale finale Schadensowner `game/damage/damage-event-resolution.ts`
erfasst `firstRunnerDamageThisTurn` mit `turnSerial` und Schadensereignis-ID.
Netz-, Körper- und Hirnschaden zählen unabhängig vom Verursacher, auch eigener
Schaden. Vollständig verhinderter Schaden verbraucht den Anlass nicht.
Mehrere Punkte desselben Ereignisses erzeugen nur eine Gelegenheit.

Die Erfassung erfolgt auch ohne Belohnungsquelle. Eine spätere Installation,
Neuinstallation oder Reaktivierung holt den Anlass nicht nach. Jeder Korp- und
Runnerzug besitzt eine neue Gelegenheit. Hirnschaden behält seine Handlimitfolge;
nach Flatline wird keine Ziehung angeboten.

Beim Ereignis aktive, offene, gerezzte und nicht überlastete Runnerquellen werden
deterministisch nach Instanz-ID gebunden. Jede Kopie entscheidet unabhängig.
Ablehnen verschiebt die Gelegenheit nicht auf einen weiteren Treffer.
`pendingFirstDamageRewards` bindet Ereignis, Quellen, Ziehzahl, Restkopien und
die zurückkehrende aktive Seite.

## Ausführung und Unterbrechungen

`game/damage/first-damage-rewards.ts` öffnet die öffentliche Runner-Choice
`damage.first_suffered_draw`. Sie unterbricht insbesondere nachfolgende
ICE-Subroutinen. Kosten-, Run-, Zugriff- und Effektfortsetzungen bleiben bei
ihren bisherigen Ownern. Nach Abschluss kehrt die Kontrolle zur gebundenen
Seite zurück. Zugbeginn und Zugende binden ihre Fortsetzung ausdrücklich;
verzögerte Schadensereignisse werden einzeln abgewickelt. Zugwechsel und weitere
Schadensereignisse warten auf die Ziehentscheidung. Zugriffsketten markieren den
bereits veröffentlichten Schaden, bevor die Reaktion beginnt, und setzen danach
beim nächsten Effekt fort. Dasselbe gilt für geordnete On-Play-Effekte:
`card-implementation-runtime-onplay.ts` hält die Restwirkung an der
Schadensreaktion an. `onplay-damage-continuation.ts` veröffentlicht den
Schadensabschluss genau einmal und bindet ihn mit `damageResolved`, auch nach
Prävention. `pending-choice-damage.ts` setzt erst nach allen Kopien und ihren
verschachtelten Ziehfenstern beim nächsten Effekt fort. Spätere Erträge können
deshalb keine vorherige Ziehsteuer bezahlen.

Jede angenommene Ziehung verwendet den normalen Runner-Ziehowner einschließlich
leerem Stack, Ziehsteuer und Ziehersatz. Unterbrechungen werden vollständig
aufgelöst, bevor die nächste Kopie angeboten wird. Der Zustand hält die
tatsächliche Ziehzahl und gegebenenfalls die laufende Ziehsequenz-ID fest.
Choices werden vor Ausführung erneut gegen Seite, Quelle, Optionsmenge und
StateVersion validiert. RNG bleibt beim bestehenden Schadensowner.

Der gemeinsame Nach-Aktions-Owner `performLegalActionTransition` in
`game/apply-action.ts` setzt die Schadensbelohnung nach dem bestehenden
`afterPerformAction`-Hook fort. Native Ausführung und aktuelle Aktionsprojektion
verwenden denselben Übergang; die Wiederaufnahme geordneter Karteneffekte und
deren Ziehsequenzbindung bleiben erhalten.

Die Engine liefert eine side-sichere aktuelle Ziehquote. Der bestehende
Development-Plan bewertet sie; der Payloadresolver übernimmt ausschließlich die
Option des gewählten Executors. Die öffentliche Präsentation verwendet
`first_damage_draw` und `firstDamageDraw*`: Quelle, angebotene beziehungsweise
tatsächliche Ziehzahl, Verzicht und unterbrochener Abschluss. Gezogene Identitäten
werden nicht veröffentlicht; Schadens- und unterbrechende Ziehereignisse behalten
ihre eigenen Ergebnisdaten.

Automatische Korp-Erträge bei Run-Ende oder Wartungseintritt können die
bereits eröffnete Wahl bis zum letzten Credit-Ersatz aussetzen. Nur der
zuständige Ertrag gibt die Wahl mit unveränderter Quelle, Seite und Optionen
zurück. Die neue Zustandsversion bestimmt die neue Wahlkennung. Eine
ausgesetzte Wahl eröffnet während des Ersatzes keine zweite Gelegenheit.
[Run-Ende und Wartung](../../../tests/project-lion/paid-returns.test.ts)
prüfen Rückgabe, veraltete Antworten und Quellenbindung.

## Gezielte Regressionen

- `packages/engine/src/index-tests/mechanics/maintenance-window-first-damage.test.ts`
- `packages/ai/src/runner/hand-development/first-damage-draw.native.test.ts`
- `apps/web/app/first-damage-draw-presentation.test.tsx`

Diese Szenarien dienen der Regel-, Fortsetzungs-, KI- und Präsentationsprüfung;
sie ersetzen keine gespielte Balanceprüfung.
