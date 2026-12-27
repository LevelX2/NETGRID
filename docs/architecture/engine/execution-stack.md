# Ausführungsstapel der Engine

**Wie findet die Engine nach einer Unterbrechung zur richtigen Aktion zurück?**
Sie merkt sich, welche Arbeit noch aussteht und worauf sie wartet. Wird
auch diese Arbeit unterbrochen, geht es von innen nach außen weiter.
Die Spielregeln bestimmen, was jeweils passieren darf. Der Stapel ordnet
die Rückkehr. [Mensch und KI](player-contract.md) beantworten nur die
gerade angebotene Frage.

## Das Problem am Beispiel der fünf Credits

Der Runner spielt [**Bezahlter Stresstest**](../../../packages/cards/src/specs/maintenance-window/mw_r50_paid-stress-test.card-spec.ts).
Auf zwei Punkte Netzwerkschaden folgen fünf Credits. Der erste
erlittene Schaden im Zug kann die Nachtapotheke auslösen.
Zieht der Runner eine Karte, kann die Korp während dieser Ziehung über
eine eigene Gutschrift entscheiden. Nach ihrer Antwort muss die Engine
erst die Ziehung abschließen und dann zur ausgespielten Karte zurückkehren.
Ein direkter Wechsel zur nächsten Spielaktion würde die Auszahlung an
den Runner überspringen.

| Stand im Beispiel | Gemeinsamer Stapel, unten → oben | Was als Nächstes passieren darf |
| --- | --- | --- |
| Der Schaden ist verbucht. Die Apotheke bietet eine Karte an. | `on_play_damage` | Der Runner zieht oder verzichtet. |
| Der Runner zieht. Die Korp muss über ihre Gutschrift entscheiden. | `on_play_damage` → `first_damage_draw` | Die Korp beantwortet ihre Frage. Der Runner wartet weiter auf seine fünf Credits. |
| Die Ziehung ist abgeschlossen. | `on_play_damage` | Eine weitere berechtigte Apotheke kommt gegebenenfalls an die Reihe. |
| Alle Reaktionen sind abgeschlossen und die Partie läuft weiter. | Der letzte Eintrag wird entnommen. | Die bezahlte Aktion zahlt **genau einmal fünf Credits** aus. Der Stapel ist leer. |

Im [ausführbaren Beispiel](../../../packages/engine/src/index-tests/mechanics/paid-stress-test-return.test.ts)
bleibt es bei einem verbrauchten Klick. Die Engine spielt die Karte kein
zweites Mal aus und wiederholt weder die Abwürfe noch die Ziehung.
Jede Unterbrechung lässt sich speichern und wieder aufnehmen.

## Welche Arbeit auf dem Stapel wartet

`GameState.executionStack` enthält [typisierte Daten](../../../packages/shared/src/execution-stack.ts).
Im Array steht der älteste Eintrag vorn. Der letzte ist obenauf. Ist
keine Rückkehr offen, fehlt das Feld. Die Regelmodule liefern die
ausführbaren Funktionen erst zur Laufzeit.

| Eintrag | Was er bindet | Was nach der Unterbrechung noch zu tun ist |
| --- | --- | --- |
| [`on_play_damage`](damage-runtime-architecture.md#geordnete-on-play-effekte) | Ursprünglich bezahlte Aktion mit Quelle, Modus, Zielen, Position des Schadens und nächstem Effekt samt Gutschriftindex | Die restlichen Karteneffekte ausführen. |
| [`access_damage`](../../../packages/engine/src/index-tests/mechanics/trap-damage-return.test.ts) | Run, aktuelle Zugriffskarte, Definition, Zone, Preis und Effektschritt | Die Wirkung dieser Karte abschließen. Erst danach darf die [Zugriffsfolge](access-runtime-architecture.md) vorrücken. |
| [`run_start_damage`](../../../packages/engine/src/game/run/run-start-damage.ts) | Run, Zug, Markertyp, Definition, laufende Nummer und ggf. Quelle einer angeforderten Beendigung | Das laufende Paket beenden und über den weiteren Run entscheiden. |
| [`trash_damage_source`](../../../packages/engine/src/game/corp/damage-source-trash.ts) | Konkrete Installation, Definition, Ursprung und Version der bezahlten Fähigkeit | Die auslösende Karte nach dem Treffer trashen. |
| [`first_damage_draw`](../../../packages/engine/src/game/damage/first-damage-rewards.ts) | Quelle, Schadenskennung, angeforderte und tatsächlich gezogene Menge, ggf. Kennung der Ziehfolge | Die unterbrochene Ziehung abschließen. Weitere Kopien warten in der Quellenliste. |

Die ersten drei Einträge unterscheiden zwei Zeitpunkte. Bei `finish_damage`
steht noch das Ergebnis von Schutz oder Ersatz aus. Bei `continue_effects`
ist der Schaden bereits abgerechnet. Dann fehlen nur noch die Reaktionen
oder Folgeeffekte. Die [Schadensregel](damage-runtime-architecture.md)
entscheidet über Schaden, Verhinderung, Aufschub, Ignorieren und Ersatz.
Sie veröffentlicht das Ergebnis in der Aktion, die es feststellt.

## Ablauf im Spiel

1. **Unterbrechen.** `suspendExecution` legt nur die noch ausstehende
   Arbeit ab. Eine reine Zahlungsvorschau hat keinen wartenden Spieler
   und hinterlässt keinen Eintrag.
2. **Warten.** Nach einer Antwort und nach abhängigen automatischen
   Schritten prüft der [zuständige Regelcode](../../../packages/engine/src/game/choices/advance-execution.ts)
   die Bereitschaft des obersten Eintrags. Eine offene Prävention, Wahl
   oder Ziehung kann die Rückkehr weiter blockieren.
3. **Fortsetzen.** [`advanceExecutionStack`](../../../packages/engine/src/mechanics/execution-stack.ts)
   nimmt den bereiten Eintrag **vor** der Rückgabe ab. Öffnet die
   Fortsetzung eine neue Frage, gilt deren Wartebedingung. Andernfalls
   prüft die Engine erneut den jetzt obersten Eintrag. Ein unverändert
   sofort ausführbarer Eintrag darf sich nicht selbst zurücklegen.
4. **Spielende.** Bei einer Flatline verfällt die restliche Arbeit. Nur
   ein oben liegendes `finish_damage` darf noch das letzte Ergebnis
   verbuchen, auch wenn der Run bereits entfernt ist. Es folgen weder
   Auszahlung noch Tag noch weiterer Zugriff.

Die [Bindungsprüfung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
vergleicht die noch offene Arbeit beim Import und vor der Antwort mit
dem erwarteten Vorgang. `pendingFirstDamageRewards.returnTo` hält das
Rückkehrziel außerhalb des Stapels fest. So lässt sich auch ein fehlender
äußerer Eintrag erkennen. Eine eigenständige Ziehung, etwa nach einem
ICE-Treffer, hat das Ziel `standalone`. Eine fremde Quelle, eine falsche
Reihenfolge oder eine zweite Rückkehr für dasselbe Ergebnis führen zur
Ablehnung. Diese gezielte Prüfung braucht keinen vollständigen Durchlauf
durch den Spielzustand nach jeder Aktion.

Bei einer unterbrochenen Apothekenziehung müssen die aktive Kopie in
`pendingFirstDamageRewards.drawing`, die gezogene Menge und die Kennung
der Ziehfolge zum oberen Eintrag passen. Selbst wenn die letzte Karte
schon gezogen ist, kann noch eine Entscheidung über ihre Folgen ausstehen.

### Run-Beginn und Erstschaden

`run.startDamage` hält die anfänglichen Markermengen und den Fortschritt
je Typ fest. Nach den Runner-Quellen wählt die Korp bei unterschiedlichen
verbleibenden Typen den [jeweils nächsten Marker](../../../packages/engine/src/game/run/marker-order.ts).
Cerberus, Mastiff, Cerberus ist möglich. Gleiche Kopien allein erfordern
keine Wahl. Die Reihenfolgefrage hat eine eigene Kennung.

Pro Marker kommt der Schutz des Runners zuerst. Die Korp darf bei
[berechtigtem Ersatz](../../../tests/project-lion/marker-pdca.test.ts)
nur den Restbetrag ersetzen. Vollersatz führt zu keinem Schadensabwurf
und keiner Apotheke. Erst nach allen Reaktionen zählt das Paket als
erledigt. Bis dahin darf weder der nächste Marker noch die Annäherung
oder der Zugriff beginnen. Auch ein zweiter Run ist gesperrt.

Bei verschachtelten Tags entscheidet der **Auslöser** über die Reihenfolge.

- Verursacht die erste von zwei Notfallvollmachten den ersten Schaden,
  darf der Runner die Apotheke vor dem zweiten Treffer nutzen.
  `pendingFirstDamageRewards.tagReturn` hält die restlichen Quellen und
  die unterbrochene Tag-Folge fest. Im [Prüffall](../../../tests/project-lion/tag-priority.test.ts)
  überlebt der Runner nach dem Ziehen mit leerer Hand. Bei Verzicht
  verliert er die Partie.
- Zieht der Runner bereits wegen eines Markers und erhält durch die
  Ziehsteuer einen Tag, gehören die dadurch ausgelösten Treffer zur
  laufenden Ziehung. Sie enden vor der [nächsten Apotheke](../../../tests/project-lion/marker-nested.test.ts).
  Die äußere Ziehung behält ihre eigene Quelle und Abrechnung.

### Schlaghund nach einem Treffer

Beim [Schlaghund](../../../packages/engine/src/index-tests/mechanics/schlaghund-damage-return.test.ts)
prüft die Engine nach Erhöhung oder Verzicht der Korp die
[Abwehr des Runners](damage-runtime-architecture.md#nicht-offensichtliche-verträge).
Auf dem Stapel wartet nur das Trashing der ursprünglichen Installation. Diese
Pflicht bleibt bei Ersatz bestehen. Ist die Karte bereits fort, tritt
keine andere Kopie an ihre Stelle. Auch nach einer Antwort des Runners
bleibt die Korp für das Trashing verantwortlich. Der spätere öffentliche
Beleg `trash_source` ist vom Schadensbeleg getrennt.

## Warum weitere Zustandsfelder nötig sind

Das Präfix `pending` im [Spielzustand](../../../packages/shared/src/game-state.ts)
bedeutet lediglich, dass etwas aussteht. Für die
Datenstruktur zählt, **welche Information den nächsten Schritt bestimmt**.

| Frage | Passender Zustand | Beispiel |
| --- | --- | --- |
| Wer darf jetzt welche Antwort geben? | Offene Wahl mit Optionen und Version | `pendingChoice` kann neben einem wartenden Aufrufer bestehen. |
| Welche gleichrangige Quelle folgt? | Geordnete Liste oder Wahl der Reihenfolge | Weitere Apotheken, Zugriffskarten oder Erträge am Run-Ende. Die Spielregel legt fest, welche Quelle als Nächstes drankommt. |
| Wie weit ist ein Vorgang gekommen? | Phase, Zähler oder eigener Teilzustand | Run mit Fort und ICE-Position, verbliebene Marker oder ein Verkauf mit ausstehendem Erlös. |
| Wohin geht es nach einem inneren Vorgang zurück? | Gebundene Fortsetzung | Ein wartender Schadensaufrufer auf dem Stapel oder eine fachlich eigene Rückgabe wie `pendingCorpDraw`. |

Ein Feld kann mehrere Aufgaben haben. Bei erfolglosem Run hält
[`pendingRunEndCreditRewards`](../../../packages/engine/src/game/economy/run-end-credit-rewards.ts)
die Quellen und Beträge in der erteilten Reihenfolge und gegebenenfalls eine
ausgesetzte Wahl. Erst nach der letzten Verteilung kommt diese Wahl mit
neuer Versionsbindung zurück. Bei [gleichzeitigen Abgängen](damage-runtime-architecture.md#abgänge-und-verkauf)
laufen erst die fälligen Folgen, dann kommt der Verkaufserlös.

## Speichern und Fortsetzen

Der Stapel gehört zur [privaten Aktionskopie](../../../packages/engine/src/game/apply-action-state.ts),
zum gespeicherten Zustand und zum StateHash. Scheitert eine Bindung,
verwirft [`applyAction`](../../../packages/engine/src/game/apply-action.ts)
die Kopie. Zustand, Zufallsverbrauch und Ereignisfolge bleiben unverändert.
Eine angenommene Eingabe erzeugt einen Versionsschritt und ein
Engine-Ereignis, auch wenn mehrere Rückgaben darin stattfinden.

Das private Journal hält besonders kritische Rückwege separat fest.
`firstDamageTurnReturn` bindet [Zugbeginn oder Zugende](../../../tests/project-lion/turn-return.test.ts)
über eine Ziehsteuer hinweg. `runEndCreditProgress` schützt die
Ertragsverteilung vor einer falschen Quelle, einem geänderten Betrag
oder einer verkürzten Restliste. Für Abgänge und
[Publicity](../card-rules/runner-bad-publicity.md) gibt es eigene Belege.
Der Vergleich eines beschädigten Spielstands setzt ein unverändertes
Journal voraus.

Bei Wiederverbindung erhalten die Spieler die aktuelle Sicht mit der
offenen Frage. Ein zulässiges Undo stellt auch die wartende Arbeit und
die bis dahin verbrauchten Zufallsziehungen wieder her. Die
[Speicherregeln](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
und die [SQLite-Prüfungen](../../../tests/project-lion/stack-persistence.test.ts)
decken diese Übergänge ab. Ein gleicher Replay-Hash allein beweist weder
die richtige öffentliche Quelle noch die richtige Spielersicht.

## Grenzen der Verschachtelung

Der gemeinsame Schadensstapel erlaubt **höchstens zwei Einträge**.
Diese Grenze gilt für die [zulässigen Kombinationen](../../../packages/engine/src/game/damage/damage-execution-binding.ts).

- Ein Aufrufer mit `finish_damage` wartet allein.
- Über `continue_effects` oder `trash_damage_source` darf nur
  `first_damage_draw` mit derselben Schadenskennung liegen. Die Ziehung
  darf auch allein stehen.
- [Tag-Reaktionen](../../../packages/engine/src/game/damage/tag-damage-reactions.ts)
  halten ihre eigene Folge fest. Eine [Ziehung nach Tag-Vermeidung](../../../packages/engine/src/game/damage/tag-avoidance-followup.ts)
  parkt die äußere Ziehung und Tag-Fortsetzung in `tagAvoidanceDrawFrames`.
  Die innerste abgeschlossene Ziehung gibt genau ihren eigenen Vorgänger frei.

**Die gesamte Spielabfolge kann tiefer sein.** Im
[Messfall mit Cerberus](../../../tests/project-lion/measure-depth.ts) folgen
Nachtapotheke, Ziehsteuer der Stadtüberwachung, Notfallvollmacht und die
Ersatzwahl der Korp aufeinander. Vier Vorgänge warten gleichzeitig, zwei
davon auf dem gemeinsamen Stapel. Umgekehrt brauchten 32 nacheinander
vollständig ersetzte Cerberus-Marker höchstens einen Eintrag.

Eine [künstliche Testfähigkeit](../../../tests/maintenance-window/repair-reactive-group/avoidance-draw-fixture.ts)
erzeugte zusätzlich drei geparkte Ziehungen auf dem separaten Tag-Stapel.
Diese Fähigkeit gehört nicht zur gedruckten Karte. Die Beispiele prüfen
vorbereitete Stellungen. Sie liefern keine allgemeine Höchsttiefe für
künftige Karten.

## Wann sich eine Erweiterung lohnt

Für die bekannten Abläufe reichen zwei gemeinsame Einträge aus. Eine
neue Prüfung lohnt sich, wenn ein legaler Ablauf eine Fortsetzung verliert
oder doppelt ausführt. Das gilt auch, wenn mehrere Regelmodule dieselbe
Rückkehrlogik nachbauen müssten. Ein zweiter unabhängiger Schadensauftrag
während einer offenen Prävention bräuchte beispielsweise zwei getrennt
gebundene Quellen, Zahlungen und Ergebnisse.

Vor einer Erweiterung festlegen, wer unterbricht, welches Ergebnis
zurückkommt, welche Schritte bereits bezahlt oder verbucht sind und
wann der Auftrag verfällt. Den kürzesten betroffenen Ablauf mit
Unterbrechung, Gegenfall ohne Unterbrechung, Spielende, Speichern und
Wiederaufnahme prüfen. Dabei Kosten, Quellen, sichtbare Folgen, beide
Spielersichten und Replay vergleichen.
