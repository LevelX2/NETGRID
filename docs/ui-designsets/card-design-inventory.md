# Kartenbestand nach Design und Sprache

Stand: 03.12.2026. Die Übersicht berücksichtigt den Hauptcheckout und die in
diesem Arbeitsbranch fertiggestellten deutschen Corporation-Karten.

## Was gezählt wird

**NETGRID-Design** bezeichnet ein vollständiges eigenes Kartenbild mit Rahmen,
Illustration, Titel, Werten und vollständigem Regeltext in der angegebenen Sprache.
Eine einzelne Illustration, ein übersetzter Tooltip oder die englische Ersatzanzeige
bei fehlender Sprachfassung zählt nicht als eigene Kartenfassung dieser Sprache.
Pro Printing-ID und Sprache zählt genau ein Vollbild; Vorschaubilder und Varianten
erhöhen den Bestand nicht.

**Manuell geladenes Design** bezeichnet die separate persönliche Bildsammlung,
hier die geladenen Originalkarten. Diese Bindungen werden nicht als NETGRID-Design
gezählt. Eine Karte kann in beiden Beständen vorhanden sein.

Grundgesamtheit sind die 649 regulären Karten aus Originalset, Proteus, Classic und
Wartungsfenster. Systemidentitäten, interne Testkarten und Demoillustrationen sind
nicht enthalten.

## NETGRID-Design: Sprachabdeckung

| Sprache | Vorhanden | Fehlt | Gesamt |
| --- | ---: | ---: | ---: |
| Deutsch | 358 | 291 | 649 |
| Englisch | 67 | 582 | 649 |
| Französisch | 1 | 648 | 649 |

Die französische Karte ist **Argus**, Wartungsfenster, Corporation-ICE, MW-C11,
Definition 658.

## NETGRID-Design: Sets und Seiten

Die Sprachspalten zeigen vorhandene Vollbilder. Die Kartenzahl gibt jeweils den
vollständigen Bestand an; die Differenz ist die Zahl der noch fehlenden Fassungen.

| Set | Seite | Karten | Deutsch | Englisch | Französisch |
| --- | --- | ---: | ---: | ---: | ---: |
| Originalset | Corporation | 187 | 187 | 0 | 0 |
| Originalset | Runner | 187 | 0 | 0 | 0 |
| Proteus | Corporation | 77 | 77 | 0 | 0 |
| Proteus | Runner | 77 | 0 | 0 | 0 |
| Classic | Corporation | 27 | 27 | 0 | 0 |
| Classic | Runner | 27 | 0 | 0 | 0 |
| Wartungsfenster | Corporation | 33 | 33 | 33 | 1 |
| Wartungsfenster | Runner | 34 | 34 | 34 | 0 |
| **Gesamt** | | **649** | **358** | **67** | **1** |

Wartungsfenster umfasst bereits 67 Karten. Der nächste Großauftrag / The Next Big
Contract (688) und Briefkasten Null / Mailbox Zero (689) besitzen im Hauptcheckout
ebenfalls deutsche und englische Vollbilder.

## NETGRID-Design: Kartentypen über alle vier Sets

| Kartentyp | Karten | Deutsch | Englisch | Französisch |
| --- | ---: | ---: | ---: | ---: |
| Agenden | 53 | 53 | 6 | 0 |
| ICE | 116 | 116 | 10 | 1 |
| Nodes | 62 | 62 | 6 | 0 |
| Operations | 45 | 45 | 7 | 0 |
| Upgrades | 48 | 48 | 4 | 0 |
| Programme einschließlich Icebreakern | 117 | 12 | 12 | 0 |
| Preps | 89 | 9 | 9 | 0 |
| Ressourcen | 72 | 6 | 6 | 0 |
| Hardware | 47 | 7 | 7 | 0 |
| **Gesamt** | **649** | **358** | **67** | **1** |

## Welche Fassungen fehlen

- **Deutsch:** alle 291 Runner-Karten aus Originalset (187), Proteus (77) und
  Classic (27): 105 Programme einschließlich Icebreakern, 80 Preps,
  66 Ressourcen und 40 Hardwarekarten.
- **Englisch:** alle 582 Karten aus Originalset, Proteus und Classic, auf
  Corporation- und Runner-Seite. Wartungsfenster ist vollständig.
- **Französisch:** alle 582 Karten der drei alten Sets sowie die übrigen
  66 Wartungsfenster-Karten. Dort fehlt jede Karte außer Argus.

Die deutschen Corporation-Karten der drei alten Sets sind vollständig:
47 Agenden, 106 ICE, 56 Nodes, 38 Operations und 44 Upgrades.

## Manuell geladenes Design

| Set | Karten | Vorhandene Bindungen | Fehlt |
| --- | ---: | ---: | ---: |
| Originalset | 374 | 374 | 0 |
| Proteus | 154 | 154 | 0 |
| Classic | 54 | 54 | 0 |
| **Gesamt** | **582** | **582** | **0** |

Die persönliche Sammlung führt diese Bilder nach Printing-ID und ohne getrenntes
Sprachfeld. Sie ist deshalb kein Nachweis zusätzlicher deutscher oder französischer
Sprachfassungen. Die Laufzeit behandelt sie als persönliche Basisbilder.
Wartungsfenster besitzt 67 eigene Karten und keine Bindungen in dieser Sammlung.

## Erstellt und im Hauptcheckout vorhanden

Die Sprachübersicht zählt den fertig erstellten Bestand über beide Arbeitsstände.
Im Hauptcheckout sind gegenwärtig 165 deutsche Corporation-Karten der alten Sets
und 67 deutsche Wartungsfenster-Karten gebunden: **232 deutsche NETGRID-Kartenbilder**.

Weitere **126 fertige deutsche Karten** liegen im Arbeitsbranch
`codex/operations-de-originalset-01-20261203`, Kartenstand `c8b807b1a`:

| Bereits erstellt, noch nach main zu übernehmen | Karten |
| --- | ---: |
| Nodes aus den drei alten Sets | 56 |
| Operations aus den drei alten Sets | 38 |
| Proteus- und Classic-Agenden | 14 |
| Proteus- und Classic-Upgrades | 18 |
| **Gesamt** | **126** |

Für diese 126 Karten steht die lokale Integration aus. Die noch fehlenden 291
deutschen Runner-Fassungen müssen erst erstellt werden.

## Quellen und Prüfung

- Regulärer Kartenbestand: CardSpec-gestützter Katalog im Hauptcheckout,
  `packages/catalog/src/index.ts#createRuntimeCardsById`.
- Deutsche alte Corporation-Karten:
  [cards.de.json](../../data/card-assets/localized/de/cards.de.json) im Arbeitsbranch.
- Aktuelle Wartungsfenster-Sprachfassungen:
  [cards.images.json](C:/Projekte/NETGRID/data/card-assets/maintenance-window/cards.images.json)
  im Hauptcheckout.
- Persönliche Sammlung: `CardImageStore.readCollection("personal")`,
  Revision 59, 582 bekannte Printing-IDs.
- [Corporation-Bildübersicht und Galerien](corporation-de/README.md).

Alle 426 gezählten NETGRID-Vollbilder sind auf Dateibindung, PNG-Format und
756 × 1056 Pixel geprüft; bei den 135 Wartungsfenster-Sprachfassungen zusätzlich
auf den im Manifest gebundenen SHA-256. Die 582 persönlichen Vollbildbindungen
sind über den vorhandenen Store samt Bild-Hash geprüft. Es gab keine unbekannten
Bindungen oder beschädigten Bilddateien. Ein englischer Sprachfallback wurde
an keiner Stelle als zusätzliche Sprachfassung gezählt.

Bei neuen Karten, zusätzlichen Sprachfassungen oder der Übernahme nach `main`
diese Übersicht aus den genannten aktuellen Quellen aktualisieren.

