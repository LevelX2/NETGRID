# Messbetrieb und Fortsetzung

Produktbasis: `3c8970b2f5331ce51f7b590232f9f694796b2194`, Rechnungsstand
und Eingabe-SHA-256 siehe Prüfmanifest. Node 24, Corepack, pnpm 10.33.2,
keine zusätzlichen Produktabhängigkeiten. Vom Repository-Root:

```bash
D=docs/diagnostics/wartungsfenster-deckvergleich
PRIVAT=/absoluter/pfad/ausserhalb/des/checkouts
corepack pnpm install --frozen-lockfile
python "$D/report.py"
node --import tsx "$D/run.mts" validate "$PRIVAT"
MW46_WORKERS=4 node --import tsx "$D/run.mts" pilot "$PRIVAT"
MW46_WORKERS=4 node --import tsx "$D/run.mts" run "$PRIVAT"
node --import tsx "$D/run.mts" status "$PRIVAT"
python "$D/report.py" "$PRIVAT" "$D/ergebnisse" --script ef1ce01eff4a8095c0c77868db65c423c0c4f3d5
```

Pilot und Hauptmessung niemals gleichzeitig gegen dasselbe Verzeichnis
starten. Gleiches Node, Produkt, Messskripte und Eingaben erforderlich.
Prozessgrenze 900 s pro Partie; unverändert 2.000 spielinterne Aktionen.
Unterbrechung während einer Partie hinterlässt keinen gültigen Datensatz.
Ein abgeschlossener Versuch wird per atomischer Umbenennung gespeichert und
beim Resume nicht überschrieben; technische Abbrüche bleiben eigene Status.
Ein Pilotfall wird mit und ohne Beobachter abgeglichen; nur die beobachtete
Variante zählt. Pilotfälle zählen nicht erneut in der Hauptmessung.
Der technische Kontrollseed wird außerhalb der 420 geführt.

## Wirtschaftlicher Quellenschlüssel

Historischer Kern: 718, 1224, 690, 727, 728 (Ereignisse/Operationen),
1222, 1238, 1244, 1227, 1245, 1239, 726 (Einrichtung und Nutzung),
1241 (Geldfähigkeit nach Wertung) und Grundgeld. Erweiterung:
632 (Einmalertrag), 633 (Credit bei erfolgreicher Hardware-Enthüllung),
693 (Transfer), 698 (Ersatzertrag Archiv ohne Zugriff), 1233 (Ertrag nach
erfolglosem Run), 1321 (Abwurf-, Geld- und Ziehaktion), 1327 (Einrichtung
und Zahlung aus dem exakt zugeordneten Fortbank-Enginebeleg). Außerhalb:
unspezifische Run-Erträge, gebundenes Guthaben ohne Auszahlung, Rabatt
ohne tatsächliche Bewegung, Klickgewinne, Schaden und Ziehen. Bei 727
zählt eine Einrichtung auch ohne Auszahlung als Aufwand. Zahlungen hinter
Choices werden nur beim tatsächlichen Übergang gezählt; die Quellbindung
stammt bevorzugt aus dem Aktionsbeleg bzw. der fortgesetzten Quelle.
638, 688 und 1241 werden zusätzlich als Geldagenden in einer separaten
Sensitivität geführt. Nicht zuordenbare positive Bewegungen werden als
Messgrenze ausgewiesen; in so einer Partie bleibt die Wirtschaftsquote leer.

Der Fortvergleich erfasst legale Optionen aus der damaligen Akteuransicht.
Ein legales ICE am selben Ziel ist allein weder Nachweis ausreichenden Schutzes
noch Beweis einer Fehlentscheidung. Die engere Zählung verlangt zusätzlich
eine vom Planer ausgegebene Schutzdiagnose. Keine Alternativtraces, Hände,
Zugangsdaten oder privaten Dateien aus dem Arbeitsverzeichnis veröffentlichen.

Ergänzende Auswertung nach `report.py`:

```bash
python "$D/kontraste.py" "$D/ergebnisse"
python "$D/bericht.py" "$D/ergebnisse"
```

`vierer-gewichtet.csv` benutzt die alte Gegnergewichtung. Fehlende
Zellen und die Abdeckung je Kennzahl bleiben sichtbar. `wechselwirkung.csv`
berechnet je Seed aus vollständigen Viererblöcken die beiden isolierten
Runner- und Korp-Effekte sowie C−X−Y+B. Für Tempo in diesem Kontrast
werden nur vier endliche Zeiten verwendet.
