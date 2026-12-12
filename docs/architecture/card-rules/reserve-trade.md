# Offene Ersatzteile mit verzögerter Handelswahl

Gemeinsamer Vertrag: Eine aktive eigene Quelle bindet für die deklarierten
Aktionen genau eine zulässige Handkarte offen in `special.set_aside`.
Die Karte ist weder installiert noch im Heap, benötigt keine MU und hat keine
aktiven Fähigkeiten. Jede Quelleninstanz hat ihre eigene Kapazität eins.
`preparedTurnSerial` bindet die Lieferung an den nächsten eigenen Zugbeginn.

Am Zugbeginn wählt der Runner Verkauf (dauerhaft entfernen und deklarierte
Credits erhalten), direkte Installation zum regulären Preis mit deklariertem
Rabatt bis mindestens null ohne zusätzliche Aktion oder Rücknahme auf die Hand.
Nur verfügbare Installationsvarianten werden angeboten. MU, Hosting,
Zusatzkosten, zweckgebundene Zahlung und Installationsbedingungen bleiben
regulär. Rücknahme ist eine explizite Wahl. Verlässt die Quelle die Installation,
kehrt ausschließlich ihr noch gebundenes Teil in den Heap zurück.

## Umsetzungs- und Prüfplan

- CardSpec: `runnerReserveTrade` bindet Typmenge, Aktionen, Verkaufsertrag und
  Rabatt unabhängig; die Validierung erlaubt Null bei Ertrag/Rabatt.
- Ablage/Lebensdauer: `card-reserve-facts.ts`, `card-reserve-state.ts` und
  `zone-mutation.ts` bleiben gemeinsame Owner für alle Ersatzteilfamilien.
- Zugbeginn/Choice: der bestehende Runner-Zugbeginn ordnet Quellen; die
  Handelswahl bindet Quelle, Teil, Zug und Version. Weitere Startwirkungen
  warten auch auf Zahlungs-, MU- und Installationsauslöser.
- Installation: gemeinsame Programm-/Hardwareangebote, `runner-install-cost.ts`
  und `installCard` tragen Herkunft, Rabatt und Aktionsbefreiung durch direkte
  Installation, Supportzahlung und bezahlte MU-Fortsetzung. Oskar liest den
  echten Wiederinstallationsbeleg; Spindel verwendet die fortlaufende
  Hardware-Zugbedingung. Vorbereitete Karten erzeugen diese Ereignisse nicht.
- KI: `runner.develop_board_and_hand` bewertet die technische Karte und
  Installation im bestehenden Fachpfad; der Choicebinder überträgt nur die
  ausgewählte Option. Die Bedarfsübersicht behält eine offene Reserve als
  `in_reserve`; nur aktuell quotierte Installationen werden als Angebote
  bewertet. Bei MU-Fortsetzungen liefert der bestehende Programmopfer-Owner
  den gebundenen Verlustwert. Künftiger Verkauf finanziert keine heutige Aktion.
  Der gewählte aktuelle Preis nutzt den tatsächlichen Poolanteil des gemeinsamen
  Zahlungsowners, einschließlich kostenloser und zweckgebundener Zahlungen.
- Nachweise: native Vorbereitung, nächster Zugbeginn, drei Ergebnisse,
  Preisminimum und unzulässiger Einbau, MU/Hosting/Zahlung, mehrere Quellen,
  Quellenverlust, Gegenparameter, Replay sowie tatsächliche DE/EN/FR-Chronik
  aus beiden Sichten. Native KI-Wahlen einschließlich finanzierbarem Verzicht
  prüfen fachliche Entscheidung und erfolgreiche Ausführung.
