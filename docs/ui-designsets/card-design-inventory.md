# Kartenbestand nach Design und Sprache

Stand: 12.12.2026

## Was gezählt wird

NETGRID-Design bezeichnet ein vollständiges eigenes Kartenbild mit Rahmen,
Illustration, Titel, Werten und vollständigem Regeltext in der angegebenen
Sprache. Pro Printing-ID und Sprache zählt eine Vollkarte. Rohillustrationen,
Kontaktbögen, übersetzte Tooltips und eine englische Ersatzanzeige erhöhen
keine Sprachabdeckung.

Gezählt werden die 729 regulären Karten der sechs Sets in den
[aktiven Bildfamilien](../../scripts/card-image-manifests.json).
Systemidentitäten und interne Testkarten bleiben separat. Die Vollkarten
sind verlustfreie WebP-Dateien mit 756 × 1056 Pixeln. Deutsch und Englisch
teilen sich jeweils das PNG-Motiv. Argus aus Wartungsfenster hat zusätzlich
eine französische Fassung. Zusammen sind es 1459 Vollkarten.

## Sprachabdeckung

| Sprache | Vorhanden | Fehlt | Gesamt |
| --- | ---: | ---: | ---: |
| Deutsch | 729 | 0 | 729 |
| Englisch | 729 | 0 | 729 |
| Französisch | 1 | 728 | 729 |

## Sets und Seiten

| Set | Konzern | Runner | Deutsch | Englisch | Französisch |
| --- | ---: | ---: | ---: | ---: | ---: |
| Originalset | 187 | 187 | 374 | 374 | 0 |
| Proteus | 77 | 77 | 154 | 154 | 0 |
| Classic | 27 | 27 | 54 | 54 | 0 |
| Wartungsfenster | 60 | 60 | 120 | 120 | 1 |
| Repeat Intrusion Patterns | 8 | 4 | 12 | 12 | 0 |
| Chrysalid Matrix | 10 | 5 | 15 | 15 | 0 |
| Gesamt | 369 | 360 | 729 | 729 | 1 |

## Kartentypen

Die Galerien der einzelnen Kartentypen zeigen die 582 Karten aus Originalset,
Proteus und Classic. Die Summen enthalten zusätzlich die 147 Karten der
drei anderen Sets. Die [gemeinsamen Bildvorgaben](../set-design/knowledge/set-design-defaults.md#unterschiedliche-handschriften-im-selben-set)
beschreiben den Wechsel zwischen Malerei, Collage, Videobild, Zeichnung und
früher Computergrafik. Die tatsächlich verwendeten Prompts stehen bei den
Konzernkarten in der deutschen Bildquelle und bei den Runnerkarten im
jeweiligen Illustrationsmanifest.

| Kartentyp | Deutsch | Englisch | Französisch |
| --- | ---: | ---: | ---: |
| [Agenden](corporation-agendas/gallery.html) | 58 | 58 | 0 |
| [ICE](corporation-ice/gallery.html) | 134 | 134 | 1 |
| [Nodes](corporation-nodes/gallery.html) | 69 | 69 | 0 |
| [Operations](corporation-operations/gallery.html) | 52 | 52 | 0 |
| [Upgrades](corporation-upgrades/gallery.html) | 56 | 56 | 0 |
| [Programme einschließlich Icebreakern](runner-programs/gallery.html) | 133 | 133 | 0 |
| [Preps](runner-preps/gallery.html) | 96 | 96 | 0 |
| [Ressourcen](runner-resources/gallery.html) | 78 | 78 | 0 |
| [Hardware](runner-hardware/gallery.html) | 53 | 53 | 0 |
| Gesamt | 729 | 729 | 1 |

## Persönliche Sammlung

Manuell importierte Originalkarten werden separat nach Printing-ID geführt.
Ihre Bindungen zählen als persönliche Bildquelle. Sie werden bei der
NETGRID-Sprachabdeckung nicht mitgezählt. Eine Karte kann in beiden
Bildquellen vorhanden sein. Die gewünschte Bildquelle und Kartensprache
folgen dem [gemeinsamen Anzeigevertrag](../architecture/card-images/personal-card-image-import.md#bevorzugte-bildquelle).

## Führende Quellen

- Regulärer Kartenbestand: CardSpec-gestützter Katalog,
  [createRuntimeCardsById](../../packages/catalog/src/index.ts).
- Deutsche Corporation-Vollkarten der alten Sets:
  [cards.de.json](../../data/card-assets/localized/de/cards.de.json), 291 Fassungen.
- Englische ICE der alten Sets:
  [cards.images.json](../../data/card-assets/corporation-ice/cards.images.json),
  106 Fassungen mit denselben Illustrationen und Rahmen wie im Deutschen. Siehe
  [Bild- und Satzvertrag](corporation-ice/README.md).
- Englische Nodes der alten Sets:
  [cards.images.json](../../data/card-assets/corporation-nodes/cards.images.json),
  56 Fassungen mit denselben Illustrationen und Rahmen wie im Deutschen. Siehe
  [Bild- und Satzvertrag](corporation-nodes/README.md).
- Englische Agenden der alten Sets:
  [cards.images.json](../../data/card-assets/corporation-agendas/cards.images.json),
  47 Fassungen mit denselben Illustrationen und Rahmen wie im Deutschen. Siehe
  [Bild- und Satzvertrag](corporation-agendas/README.md).
- Englische Upgrades der alten Sets:
  [cards.images.json](../../data/card-assets/corporation-upgrades/cards.images.json),
  44 Fassungen mit denselben Illustrationen und Rahmen wie im Deutschen. Siehe
  [Bild- und Satzvertrag](corporation-upgrades/README.md).
- Englische Operations der alten Sets:
  [cards.images.json](../../data/card-assets/corporation-operations/cards.images.json),
  38 Fassungen mit denselben Illustrationen und Rahmen wie im Deutschen. Siehe
  [Bild- und Satzvertrag](corporation-operations/README.md).
- Zweisprachige Preps der alten Sets:
  [cards.images.json](../../data/card-assets/runner-preps/cards.images.json),
  80 Karten und 160 Fassungen; [Bild- und Satzvertrag](runner-preps/README.md).
- Zweisprachige Programme und Icebreaker der alten Sets:
  [cards.images.json](../../data/card-assets/runner-programs/cards.images.json),
  105 Karten und 210 Fassungen. Erzeugen mit
  `node --import tsx scripts/render-runner-program-card-assets.mjs`, prüfen
  mit demselben Befehl und `--check`. Der Renderer benötigt alle 105
  vollständigen Originalillustrationen und schreibt das Manifest erst nach
  dem vollständigen Satz beider Sprachen atomar. Runtime-Daten und Webclient
  verwenden dieses vollständige Manifest. Der
  [Bild- und Satzvertrag](runner-programs/README.md) führt Galerie und Kontaktbögen.
- Zweisprachige Hardware der alten Sets:
  [cards.images.json](../../data/card-assets/runner-hardware/cards.images.json),
  40 Karten und 80 Fassungen; [Bild- und Satzvertrag](runner-hardware/README.md).
- Zweisprachige Ressourcen der alten Sets:
  [cards.images.json](../../data/card-assets/runner-resources/cards.images.json),
  66 Karten und 132 Fassungen; [Bild- und Satzvertrag](runner-resources/README.md).
- Wartungsfenster:
  [cards.images.json](../../data/card-assets/maintenance-window/cards.images.json),
  120 Karten, 240 DE-/EN-Fassungen und Argus auf Französisch.
- [Repeat Intrusion Patterns](../../data/card-assets/repeat-intrusion-patterns/cards.images.json) mit zwölf Karten und 24 Sprachfassungen.
- [Chrysalid Matrix](../../data/card-assets/chrysalid-matrix/cards.images.json) mit 15 Karten und 30 Sprachfassungen.
- [Corporation-Galerien](corporation-de/README.md) und
  [Runner-Rahmen](runner-frames/README.md).

Neue Karten und Sprachfassungen werden anhand dieser aktuellen Quellen in
Sets, Typen und Sprachsummen nachgeführt.
