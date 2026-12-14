# Offene Ersatzteile mit verzögerter Einbau- oder Handelswahl

Gemeinsamer Vertrag: Eine aktive eigene Quelle bindet für die deklarierten
Aktionen genau eine zulässige Karte aus der deklarierten Herkunft (`grip`
oder `heap`) offen in `special.set_aside`. Ein optionaler Materialpreis trasht
zusätzlich eine andere Handkarteninstanz des deklarierten Untertyps.
Das Ersatzteil ist weder installiert noch im Heap, benötigt keine MU und hat
keine aktiven Fähigkeiten. Jede Quelleninstanz hat ihre eigene Kapazität eins.
`preparedTurnSerial` erlaubt die Lieferung ab dem nächsten eigenen Zugbeginn.

Am Zugbeginn darf der Runner das Ersatzteil zum regulären Preis mit
deklariertem Rabatt bis mindestens null ohne zusätzliche Aktion installieren.
Am Graumarkt am Ring entscheidet der Runner zwischen dem Einbau mit zwei
Credits Rabatt und dem Verkauf für vier Credits. Der Verkauf entfernt das
Teil aus dem Spiel. Ist kein Einbau möglich, bleibt nur der Verkauf.
Bei der Werkstatt unter Gleis vier legt der Runner für eine Aktion eine
Hardwarekarte aus der Ablage bereit. Alle Handkarten bleiben erhalten.
Zu Beginn eines späteren eigenen Zuges darf er sie mit zwei Credits Rabatt
einbauen oder liegen lassen.
Beim Liegenlassen bleibt der Platz belegt; jeder spätere eigene Zugbeginn
bietet erneut die aktuell zulässigen Möglichkeiten an. Nur verfügbare
Installationsvarianten werden angeboten. MU, Hosting, Zusatzkosten,
zweckgebundene Zahlung und Installationsbedingungen bleiben regulär.
Mehrere Quellen addieren ihre Rabatte nicht auf denselben Einbau. Verlässt
eine Quelle die Installation, kehrt ausschließlich ihr noch gebundenes Teil
in den Heap zurück; schon eingebaute Teile bleiben installiert.

## Umsetzungs- und Prüfplan

- CardSpec: `runnerReserveTrade` bindet Herkunft (`grip`/`heap`), Typmenge,
  Aktionen, optionalen Handkarten-Subtypepreis (`trashGripSubtype`),
  Verkaufsertrag und Rabatt unabhängig. `saleCredits: null` deaktiviert den
  Verkauf. Numerisch null bleibt ein erlaubter Verkauf. `decline` legt fest,
  ob ein Teil liegen bleiben (`keep`) oder zurück auf die Hand gehen darf
  (`return`). Ohne Verzicht (`none`) muss ein Verkauf zulässig sein, damit
  jede Wahl auch bei unbezahlbarem Einbau auflösbar bleibt.
- Vorbereitung: `runner-reserve-trade-actions.ts` bindet Quelle, bereits vor
  Zahlung verfügbares Ziel und gegebenenfalls eine andere Handkarteninstanz.
  `cardReserveTargets` prüft Platz und Herkunft; der gemeinsame Handkarten-
  Trashowner bezahlt den Spender, `placeCardInReserve` legt das Ziel ab.
  Angebot und Ausführung verwenden dieselbe Variantenmenge. Keine Zahlung
  ohne vollständige Ziele, kein installiertes Material, kein sofortiger Einbau.
- Wiederkehrende Wahl: `reserve-trade.ts` verwendet die vorhandenen
  Installationsangebote und den Zahlungsowner; Liegenlassen verändert weder
  Zone noch Bereitstellungsbindung. Das nächste eigene Startfenster bewertet
  Preis, Zulässigkeit und freiwillige Installation neu. Verkaufs- und
  Rücknahmekarten behalten ihre bisherigen Ergebnisse.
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
  Der Entwicklungsowner vergleicht Material und Rückgewinnungsziel mit dem
  vorhandenen Handkarten-Erhaltungswert; akuter Bedarf und aktive Planbindung
  schützen den Spender. Vorbereitung verbraucht in der aktuellen Zugprojektion
  nur die tatsächlich gebundenen Handkarten. Der Quellenaufbau benötigt ein
  produktives Herkunftsziel, zulässiges Material und die heutigen Aktions- und
  Creditkosten; künftige Preise oder Wirkungen werden nicht behauptet.
  Beim Einbau aus der Reserve gilt auch bei positivem Grenznutzen der
  Aufschubgrund der Installationsbewertung, insbesondere zum Erhalt der
  Creditreserve. Das einmalige Installationsangebot aus der Hand nach
  dem Ziehen behält seine eigene Bewertung zum aktuell angebotenen Preis.
  Beide Fälle prüfen `reserve-workshop.native.test.ts` und
  `optional-grip-install.native.test.ts`.
- Nachweise: native Quelleninstallation und Vorbereitung, nächster Zugbeginn,
  Verkauf, Rücknahme, Liegenlassen und Einbau,
  Preisminimum und unzulässiger Einbau, MU/Hosting/Zahlung, mehrere Quellen,
  Quellenverlust, Gegenparameter, Replay sowie tatsächliche DE/EN/FR-Chronik
  aus beiden Sichten. Native KI-Wahlen einschließlich finanzierbarem Verzicht
  prüfen fachliche Entscheidung und erfolgreiche Ausführung.
