# Einkommen nach aktuellem Creditstand

## Regel und Lebenszyklus

`gain_credits` kann eine Bedingung `controller_credits_at_most` mit unabhängigem
Grenzwert `maximumCredits` und Ertrag `amountIfMet` führen. Der normale `amount`
gilt oberhalb des Grenzwerts. Grenze und beide Erträge sind nichtnegative ganze
Zahlen; null ist zulässig. Charity Work (1198) verwendet Grenze 2, Ertrag 6 und
Alternativertrag 2. Der Betrag ist ein aktueller Ertrag, kein fester Kartenwert.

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
