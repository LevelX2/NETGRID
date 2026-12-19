# Geprüfte Einzelfälle der Wartungsfenster-Messung

## Zoll oder Zunder: `fluss-1812-1-7`

| Variante | Erstes legales Agendaangebot | Erster Agendaeinbau | Erste Entwicklung | Erste Wertung | Ergebnis |
|---|---:|---:|---:|---:|---|
| B, alte Listen | Aktion 3 | 234 | 235 | keine | Runner 7:0, 271 Aktionen |
| C, neue Listen | Aktion 47 | 97 | 98 | 118 | Korp 7:0, 266 Aktionen |

Beide Zusatzreplays stimmen jeweils mit Endhash, Ausgang und Aktionszahl
der ursprünglichen Messpartie überein und zählen nicht als weitere Partien.
In B nutzt die Korp für die Agenda ein bestehendes Fort; in C auch für
alle drei Agendaeinbauten. In B gab es vier Geldklicks bei mindestens
zehn liquiden Credits und legalem Agendaangebot. In drei Fenstern fehlte
ein legales ICE-Angebot am selben Fort. In einem Fenster war ein
gleichgerichtetes ICE-Angebot vorhanden, die zugehörige Alternative
war ausdrücklich ausgeschlossen und die Begründung enthielt ein
Schutzsignal. Beim ersten Geldfenster (Aktion 132) waren ein Klick,
zehn Credits und sechs Agendaangebote verfügbar, aber kein legaler
ICE-Einbau. In C trat kein Geldklick im definierten Fenster auf.

Das ist weder eine allgemeine Einbaupflicht noch ein Nachweis, dass die
Deckliste allein den Siegerwechsel bewirkte. In B und C wechseln beide
Listen. B/X und Y/C bzw. B/Y und X/C trennen anschließend die Seiten.

## Technischer Abbruch: C/0/`fluss-1812-0-7`

Ein zusätzlicher Wiederholungslauf ohne Beobachter bestätigte denselben
Endzustand, dieselbe Abbruchstelle nach 186 Aktionen und ein erfolgreiches
Replay des ausgeführten Präfixes. Der Simulator klassifizierte
`missing_plan_module_coverage` beim Corp-Planmodul in
`corp_action.main`, ohne illegalen Zug. Kein Sieger; `finalBaseGames = 0`.
Die ursprüngliche Zeile bleibt als technischer Abbruch bestehen. Das
Wiederholen dient nur der Diagnose und ersetzt den Schlüssel nicht.

Die übrigen Messungen bleiben auf identischer Produktbasis; keine
Reparatur oder Regeländerung wird in diesem Entwurf vorgenommen.

## Weitere nachgespielte Fälle: Big Dig gegen Zoll oder Zunder

Die acht Wiederholungen besitzen denselben Endhash, Gewinner und dieselbe Aktionszahl wie die jeweiligen Originalpartien. Big Dig bleibt in B und C unverändert; hier wechselt nur die Liste von Zoll oder Zunder. Werte in der mittleren Spalte sind Aktionsnummern, nicht Zugnummern.

| Seedende | Liste | Angebot / Einbau / Entwicklung / Wertung | Geldklicks / ohne legales ICE am selben Ziel / mit abgelehntem ICE und Schutzsignal | Agendapunkte Korp:Runner |
|---|---|---|---|---|
| 7-1 | B | 15 / 54 / 55 / 68 | 3 / 0 / 3 | 7:0 |
| 7-1 | C | 15 / 188 / 189 / 203 | 21 / 0 / 21 | 8:0 |
| 7-7 | B | 3 / 60 / 61 / – | 71 / 2 / 69 | 0:9 |
| 7-7 | C | 40 / 41 / 42 / 68 | 18 / 0 / 18 | 8:4 |
| 7-3 | B | 3 / 5 / 19 / 22 | 0 / 0 / 0 | 7:6 |
| 7-3 | C | 238 / 239 / 240 / 262 | 0 / 0 / 0 | 8:1 |
| 7-6 | B | 3 / 5 / 117 / 273 | 21 / 0 / 21 | 9:6 |
| 7-6 | C | 3 / 5 / 89 / 111 | 0 / 0 / 0 | 9:6 |

7-7 bestätigt eine problematische Kombination: 69 Geldklicks in B mit angebotenem, laut Planbegründung abgelehntem ICE und Schutzsignal, trotz späterer Agendaeinbauten keine eigene Wertung. C wertet früh und gewinnt. Bei 7-1 dagegen kam C deutlich später zur ersten Wertung und hatte siebenmal so viele Geldklicks in solchen Fenstern wie B (21 statt 3); trotzdem gewinnt die Korp in beiden Varianten. Die Fälle stützen weder eine Geldklick-Schwelle als Fehlertest noch eine pauschale ICE-Pflicht. Die Fälle mit festem Big Dig ergänzen die Kreuzgruppen mit wechselnden Gegnerlisten.
