# Deutsche Kartenbilder für Originalset-Agenden

Stand: 29.11.2026

Der Bestand umfasst alle 33 Originalset-Agenden mit je einer eigenen separaten
Illustration und einem vollständigen deutschen Kartenbild. Die Kartenbilder
sind reine Anzeigequellen; CardSpecs und Rules Engine führen weiterhin die
Regelidentität und Mechanik. Die Printing-ID bindet die Bilddatei.

## Erste Tranche im gemeinsamen Agenda-Rahmen

| Definition | Originaltitel              | Deutscher Titel          | Entwicklung / Punkte |
| ---------- | -------------------------- | ------------------------ | -------------------- |
| 400        | AI Chief Financial Officer | KI-Finanzvorstand        | 5 / 2                |
| 415        | Hostile Takeover           | Feindliche Übernahme     | 3 / 1                |
| 424        | Priority Requisition       | Priorisierte Anforderung | 5 / 3                |
| 426        | Project Babylon            | Projekt Babylon          | 3 / 1                |
| 432        | Tycho Extension            | Tycho-Erweiterung        | 4 / 4                |

Die fünf Namen bleiben nach Prüfung von Bedeutung, deutscher Form und lokalen
Titelkollisionen erhalten. Ihre vollständigen deutschen Texte stehen als
`text.localizations.de` in den jeweiligen Originalset-CardSpecs. Bildmanifest
und deutscher Tooltipkatalog enthalten denselben Wortlaut. Originaltitel und
Mechanik bleiben erhalten. Bei Tycho Extension bedeutet „Keine zusätzliche
Fähigkeit.“ dieselbe fähigkeitslose Agenda wie im englischen CardSpec.

`frameId: maintenance-window-agenda-v1` wählt für diese fünf Karten den
gemeinsamen eigenen Rahmen aus
`docs/ui-designsets/maintenance-window/frames.mjs`. Eine breite gemusterte
kobaltblaue Platte umschließt das opake helle Textfenster. Der erhöhte Ansatz
oben rechts und die blauen Seiten erzeugen das gewünschte Agenda-Signal.
Die Form greift die allgemeine Lesestruktur der privat vorhandenen
Originalagenda auf; Textur und Rahmen sind eigene Vektorgeometrie. Die fünf
Wartungsfenster-Agenden verwenden denselben Rahmen in Deutsch und Englisch.

Die übrigen 28 Originalset-Agenden behalten ihren älteren blauen
`project-frame-v1` mit Draft-Übersetzung. Dessen Begriffe wie „Gridmark“ und
„aktivieren“ sind kein Maßstab für weitere Tranchen. Neue Bildtexte erhalten
ausdrückliche Wertungszeitpunkte und verwenden Credits, rezzen,
Entwicklungsbedarf, Entwicklungsmarker und Agendapunkte.

## Quellen und Renderprozess

- `cards.de.json`: Bindung von Definition, Printing, Titel, Text, Werten,
  Bildquelle, Rahmenfamilie und vollständigem Kartenbild.
- `art/`: 33 unveränderte eigene Illustrationen ohne Rahmen und Beschriftung.
- `rendered/full/`: einzige versionierte Laufzeitbilder.
- `frames/project-frame-v1.*`: älterer Rahmen und seine Koordinaten.
- `scripts/lib/card-face-layout.mjs`: gemeinsame Messung und vollständiger
  Textumbruch für Studio und Agenda-Kartenbilder.
- `scripts/lib/agenda-card-renderer.mjs`: gemeinsamer Agenda-Rahmen und Satz.

Gezielt eine Originalset-Karte aus ihrer aktuellen Quelle aktualisieren:

```powershell
node --import tsx scripts/generate-localized-agenda-skin-data.mjs --card 424
node scripts/render-localized-card-assets.mjs --card 424
```

Ohne `--card` wird der gesamte Agenda-Bestand aktualisiert beziehungsweise
gerendert. Für die fünf neuen Fassungen sind vollständige deutsche CardSpec-
Texte erforderlich. Eine unbekannte Rahmenfamilie oder fehlende Fassung
bricht den betroffenen Renderpfad mit einer konkreten Diagnose ab.

Die vorhandenen Wartungsfenster-Agenden werden separat aus normalem Katalog,
gebundener eigener Illustration und dem gemeinsamen Rahmen aktualisiert:

```powershell
node --import tsx scripts/render-maintenance-window-agendas.mjs
```

Die normale Studio-Vollkartenproduktion nutzt denselben Rahmen und dieselbe
Layoutmessung. Alte Originalset-Bilder haben 1488 × 2079 px, die fünf neuen
Fassungen und Wartungsfenster 756 × 1056 px. Das Kartenformat bleibt 63 × 88 mm.
SVG-Zwischenstände, Kontaktbögen und Vorschauen sind lokale Review-Derivate.

`node scripts/check-card-asset-retention.mjs` prüft die 33 Bildbindungen.
`node --import tsx --test scripts/lib/agenda-card-renderer.test.mjs` prüft die
fünf kanonischen Fassungen, Werte, Namenskollisionen, vollständigen Textsatz
und das sichtbare Blau der gerenderten Karten.

Es werden keine offiziellen Illustrationen, Logos, Kartenrückseiten oder
Originalrahmen in diese eigenen Kartenbilder übernommen.
