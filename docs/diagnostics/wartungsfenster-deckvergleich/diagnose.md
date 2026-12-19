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
