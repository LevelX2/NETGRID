# Deutsche Operations

Stand: 06.12.2026

Alle 38 Operations aus Originalset, Proteus und Classic liegen mit eigenen
Illustrationen, vollständigen deutschen CardSpec-Texten und ursprünglichen
Spielkosten als fertige Kartenbilder vor.

Alle 38 Operations besitzen zusätzlich englische Vollkarten mit denselben
Illustrationen und Rahmen. Die [englische Vergleichsgalerie](../corporation-operations/gallery.html)
führt beide Sprachen, Setfilter und Namenssuche. Der
[englische Satzvertrag](../corporation-operations/README.md) beschreibt
Quellenbindung, Stimmungstext, feste und variable Kosten sowie die Einbindung.

| Set | Karten | Sammlernummern |
| --- | ---: | --- |
| Originalset | 27 | 281–307 |
| Proteus | 8 | P046–P053 |
| Classic | 3 | C016–C018 |

Die [vollständige Galerie](../../../data/card-assets/localized/de/rendered/review/operations-complete/index.html)
zeigt alle Karten in dieser Reihenfolge, mit vergrößerbaren Einzelbildern
und Navigation per Schaltfläche oder Pfeiltaste. Die
[Vollkartenübersicht](../../../data/card-assets/localized/de/README.md#operations-vollständiger-bestand)
bindet jeden Titel, seine Werte und seine Bilddatei.

## Freigegebener Rahmen und Bildsatz

Der gemeinsame asymmetrische Kupferrahmen besitzt eine hochgezogene Ecke,
eine 50 Pixel breite und 178 Pixel lange linke Metallzunge sowie ein größeres
rechtes Technikmodul mit Übergang in warmes gebürstetes Metall. Beiger
Hintergrund reicht bis zum linken und unteren Innenrand; die Unterkante
bleibt offen. Die gemeinsame Quelle ist
[operation-card-frame.mjs](../../../scripts/lib/operation-card-frame.mjs),
eingebunden in die führenden gemeinsamen Renderquellen.

Die Operations besitzen eigenständige Bildmotive und bilden keine
fortlaufende Geschichte mit derselben Hauptfigur.
Geräte, Architektur, Beobachtung und Arbeitsteams tragen jeweils den Vorgang
der Karte. Wo Personen auftreten, unterscheiden sie sich in Alter,
Erscheinungsbild, Kleidung und Rolle. Die Galerie wird auf ähnliche Gesichter,
Frisuren, Posen und Bildaufbauten geprüft.

Forderungseinzug zeigt eine Pfändung beim Frühstück: Ein wohlhabender
Geschäftsmann im Seidenmorgenmantel hält verdutzt seine kleine Espressotasse,
während sein schwebender Sportwagen neben der Dachterrasse in einer roten
Pfändungsklammer abtransportiert wird. Die Forderung wird am persönlichen
Luxus des Schuldners sichtbar. Gesicht, Tasse, vollständiger Wagen und
Klammer bleiben im fertigen Kartenausschnitt erkennbar.
Der Stimmungstext „Den Kaffee dürfen Sie behalten. Vorerst.“ stammt aus
der deutschen CardSpec-Fassung und steht vollständig in kleinerer, kursiver
Serifenschrift unter den Regeln. Die lokalisierte Bildprojektion übernimmt
ihn als `localizedFlavorText`; Bildfenster und Regelschrift bleiben erhalten.

Gesichter, Hände und wichtige Bauteile erhalten schon im Bild echten Abstand
zu Titelzeile und Bildrändern. Das gefüllte Bildfenster verwendet weiterhin
`xMidYMid slice`. Alle 38 Motive wurden mit dem eingebauten Imagegen-Werkzeug
erzeugt. Vollständige Prompts, Dateipfade und SHA-256-Werte führt das
[Bildmanifest](../../../data/card-assets/localized/de/cards.de.json).

## Satz und Quellenbindung

Die 38 vollständigen Regeltexte passen mit 30 bis 36 Pixeln ins normale
Textfenster. Schwarze Credit-Münzen und die vorhandenen Aktionssymbole
stammen aus den gemeinsamen Renderquellen. Das Kopfkostenfeld führt die
Spielkosten unter „KOSTEN“, einschließlich 0 und X. Feste Werte und die
beiden variablen X-Kosten stammen aus den jeweiligen CardSpecs; unbekannte
Kostenmodelle scheitern mit einer konkreten Diagnose.

CardSpecs und Tooltipkatalog führen dieselben deutschen Texte. Regeln,
Werte, Bedingungen und Engine-Fähigkeiten werden durch diese Bildfassungen
nicht verändert. Ein übersetzter Selbstbezug wird ausdrücklich an den
lokalisierten CardSpec-Titel gebunden. Die Prüfungen decken Originalwerte,
Bildhashes, vollständigen Satz, sichtbare Kosten, eindeutige SVG-IDs und die
Galeriebedienung ab. Alle fertigen Kartenausschnitte wurden als Galerie
visuell kontrolliert.

Der gemeinsame Rahmen gilt auch für die Wartungsfenster-Operations
in DE/EN. Für Einmal durchwischen erweitert der gemeinsame Satzalgorithmus den
Textraum nach Messung, sodass beide Modi vollständig bei mindestens
28 Pixeln lesbar bleiben.

## Reproduzieren

```powershell
node --import tsx scripts/generate-localized-card-skin-data.mjs
node scripts/render-localized-card-assets.mjs --type operation
node docs/ui-designsets/originalset-operations/render-gallery.mjs
node --import tsx --test scripts/lib/localized-operation-card-renderer.test.mjs
```

Review-HTML und Kontaktbögen sind lokale Derivate; die versionierten
Laufzeitbilder liegen ausschließlich in `rendered/full/`. Die freigegebenen
Vorschlagsquellen und doppelten Illustrationsdateien sind durch die
kanonischen Bildbindungen und den gemeinsamen Rahmen ersetzt.
