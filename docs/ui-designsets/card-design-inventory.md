# Kartenbestand nach Design und Sprache

Stand: 05.12.2026

## Was gezählt wird

NETGRID-Design bezeichnet ein vollständiges eigenes Kartenbild mit Rahmen,
Illustration, Titel, Werten und vollständigem Regeltext in der angegebenen
Sprache. Pro Printing-ID und Sprache zählt eine Vollkarte. Rohillustrationen,
Kontaktbögen, übersetzte Tooltips und eine englische Ersatzanzeige erhöhen
keine Sprachabdeckung.

Grundgesamtheit sind die 682 regulären Karten aus Originalset, Proteus,
Classic und Wartungsfenster. Systemidentitäten und interne Testkarten sind
ausgeschlossen. Die gezählten Sprachfassungen sind im aktuellen Checkout
gebunden.

## Sprachabdeckung

| Sprache     | Vorhanden | Fehlt | Gesamt |
| ----------- | --------: | ----: | -----: |
| Deutsch     |       682 |     0 |    682 |
| Englisch    |       391 |   291 |    682 |
| Französisch |         1 |   681 |    682 |

Zusammen sind 1074 vollständige Sprachfassungen vorhanden. Die französische
Fassung ist Argus aus Wartungsfenster, Definition 658, Printing MW-C11.

## Sets und Seiten

| Set             | Seite       | Karten | Deutsch | Englisch | Französisch |
| --------------- | ----------- | -----: | ------: | -------: | ----------: |
| Originalset     | Corporation |    187 |     187 |        0 |           0 |
| Originalset     | Runner      |    187 |     187 |      187 |           0 |
| Proteus         | Corporation |     77 |      77 |        0 |           0 |
| Proteus         | Runner      |     77 |      77 |       77 |           0 |
| Classic         | Corporation |     27 |      27 |        0 |           0 |
| Classic         | Runner      |     27 |      27 |       27 |           0 |
| Wartungsfenster | Corporation |     51 |      51 |       51 |           1 |
| Wartungsfenster | Runner      |     49 |      49 |       49 |           0 |
| Gesamt          |             |    682 |     682 |      391 |           1 |

Die 80 Preps aus den drei alten Sets besitzen jeweils eine neue eigene
Illustration und deutsche sowie englische Vollbilder. Die
[Prep-Galerie](runner-preps/gallery.html) zeigt alle 160 Fassungen mit Sprach-
und Setfilter. Auch die 105 Programme einschließlich 47 Icebreakern aus diesen
Sets besitzen eigene Illustrationen und 210 vollständige DE-/EN-Kartenbilder.
Ihre [Programmgalerie](runner-programs/gallery.html) filtert zusätzlich nach Brechprofil.
Auch die 40 Hardwarekarten besitzen neue Illustrationen und 80 vollständige
DE-/EN-Bilder. Ihre [Hardware-Galerie](runner-hardware/gallery.html) führt alle
Karten aus Originalset (29), Proteus (6) und Classic (5). Auch die 66 Ressourcen
aus Originalset (40), Proteus (21) und Classic (5) besitzen 132 vollständige
DE-/EN-Bilder. Ihre [Ressourcengalerie](runner-resources/gallery.html) zeigt alle
Karten. Damit sind sämtliche 291 Runnerkarten der alten Sets zweisprachig
im eigenen Design vorhanden.

## Kartentypen

| Kartentyp                            | Karten | Deutsch | Englisch | Französisch |
| ------------------------------------ | -----: | ------: | -------: | ----------: |
| Agenden                              |     55 |      55 |        8 |           0 |
| ICE                                  |    121 |     121 |       15 |           1 |
| Nodes                                |     66 |      66 |       10 |           0 |
| Operations                           |     49 |      49 |       11 |           0 |
| Upgrades                             |     51 |      51 |        7 |           0 |
| Programme einschließlich Icebreakern |    123 |     123 |      123 |           0 |
| Preps                                |     93 |      93 |       93 |           0 |
| Ressourcen                           |     75 |      75 |       75 |           0 |
| Hardware                             |     49 |      49 |       49 |           0 |
| Gesamt                               |    682 |     682 |      391 |           1 |

Deutsch sind alle 682 regulären Karten vollständig. Englisch fehlen noch die
291 Corporation-Karten der alten Sets. Alle Runnerkarten und Wartungsfenster
sind deutsch und englisch vollständig.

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
  100 Karten, 200 DE-/EN-Fassungen und Argus auf Französisch.
- [Corporation-Galerien](corporation-de/README.md) und
  [Runner-Rahmen](runner-frames/README.md).

Neue Karten und Sprachfassungen werden anhand dieser aktuellen Quellen in
Sets, Typen und Sprachsummen nachgeführt.
