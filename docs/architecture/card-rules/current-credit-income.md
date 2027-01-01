# Einkommen nach aktuellem Creditstand

## Regel und Lebenszyklus

`gain_credits` kann eine Bedingung `controller_credits_at_most` mit unabhängigem
Grenzwert `maximumCredits` und Ertrag `amountIfMet` führen. Der normale `amount`
gilt oberhalb des Grenzwerts. Grenze und beide Erträge sind nichtnegative ganze
Zahlen; null ist zulässig. Charity Work (1198) verwendet Grenze 2, Ertrag 6 und
Alternativertrag 2. Der Betrag ist ein aktueller Ertrag, kein fester Kartenwert.

## Credits je gezählter Einheit

`gain_credits` zahlt mit `per` den gedruckten `amount` je gezählter Einheit.
`per.of` nennt die öffentliche Menge, zum Beispiel Runs in diesem Zug,
gerezzte Nodes und Upgrades oder Entwicklungsmarker auf der Quelle.
`per` und `condition` schließen sich aus. Unbekannte Mengen und negative oder
gebrochene Beträge weist die CardSpec-Prüfung zurück.

[`credit-gain-count.ts`](../../../packages/engine/src/ability-engine/credit-gain-count.ts)
macht aus `per` eine Zahl. Auslöser bleibt der Zeitpunkt, an dem die Karte den
Effekt führt: beim Spielen, als Aktivierung, am Zugbeginn oder am Zugende des
Runners. Eine neue Karte mit vorhandener Menge braucht beim Spielen, als
Aktivierung und am Zugbeginn keinen Engine-Code. Am Zugende des Runners sind
nur die beiden Mengen für gerezztes ICE und Runs zugelassen. Eine neue Menge
braucht einen Eintrag in `CreditGainCount` und einen Zählfall.

| Menge | Karten |
| --- | --- |
| `source_advancement_counters` | Information Laundering |
| `runner_runs_this_turn` | Surveillance |
| `corp_ice_rezzed_this_turn` | Field Reporter for Ice and Data |
| `rezzed_corp_root_cards` | Blackball, Major Rocker |
| `corp_agenda_points_scored_last_turn` | Insider Trading |
| `stolen_agenda_advancement_last_runner_turn` | Silver Lining Recovery Protocol |
| `installed_runner_resources` | Teamwork |

Beim Werten gilt dieselbe Schreibweise: `gain_credits_on_score` zahlt mit
`per.of: "corp_score_area_agenda_points"` je Agendapunkt nach der Wertung
(The Next Big Contract).

Leser, die `amount` als festen Ertrag verwenden, müssen `per` ausschließen.
Field Reporter zahlt zu Beginn des Zugendes, Surveillance beim Abschluss des
Zuges. Diese Zeitpunkte sind unverändert und stehen in
[`runner-end-turn-income.ts`](../../../packages/engine/src/game/turn/runner-end-turn-income.ts).
`maximumPlaysPerTurn` an einer On-Play-Fähigkeit begrenzt alle Kopien einer
Karte gemeinsam, gezählt am öffentlichen Spielverlauf.

Bewusst nicht umgestellt: Poppy zahlt je einzelnem Trash-Ereignis, Corporate
Negotiating Center verlangt eine Auswahl aus HQ, Finders Keepers würfelt, On
the Fast Track wählt zwischen zwei festen Beträgen. Butcher Boy nutzt die
gemeinsame Zählung der Virusmarker mit `perCounters`.

## Ausführung

Die Engine prüft den Creditstand unmittelbar beim jeweiligen Effekt, nach
tatsächlichen Spiel-/Aktivierungskosten und vorherigen Effekten. Sie zahlt über
den normalen Credit-Owner aus: Quellen wie Elena beeinflussen den tatsächlichen
Gewinn und ihre bereits verbrauchte Erstnutzung bleibt erhalten. Kopien prüfen
den nach der vorherigen Auszahlung veränderten Zustand erneut.

## Engine, KI und Darstellung

Der positive CardSpec-Reader `stateDependentCreditEffect` führt den geschlossenen
Vertrag. Die geordnete Ressourcenquote verwendet dieselben Zahlungs- und
Credit-Owner wie die Ausführung. Ein späterer Gewinn finanziert keine frühere
Zahlung. Unaufgelöste Reaktionen und neue private Informationen behalten ihre
explizite Grenze; nominale Werte ersetzen keine fehlende vollständige Quote.
Aktivierungsangebote veröffentlichen den Creditbetrag deshalb erst aus der
vollständigen geordneten Quote. Bei einer unquotierten Effektfolge bleibt auch
der nominelle Alternativertrag aus dem Angebot entfernt.

Die bestehenden Runner-Owner vergleichen den Engine-belegten Ertrag. Bei
offener endlicher Portfolioreserve führt Economy die Finanzierungswahl. Ein
gleich teures reines Einkommensereignis mit höchstens dem Ertrag des gebundenen
aktuellen Kopfs erhält keine zweite, höher priorisierte Entwicklungsroute.
Andere Kosten, zusätzliche Wirkungen und eigenständige Ownerbindungen behalten
ihre Bewertung. Nötige Zieh-Vorgänger, frische Zustandsquotes und der geschützte
Handpuffer bleiben erhalten. Hints markieren die Zustandsabhängigkeit, während
Chronik und öffentliche Ergebnisse nur die tatsächlich erfolgte Auszahlung
zeigen. Die Regel benötigt keine namensabhängige Kartenheuristik.

Die nativen Nachweise variieren Schwellen, Erträge, tatsächliche Kosten,
vorherige Ressourcenänderungen und Creditmodifikatoren. KI-Gegenfälle prüfen
die bessere Alternative ober- und unterhalb der Schwelle sowie die echte
Fortsetzung von 2 auf 3 Credits; Replay bleibt deterministisch.
