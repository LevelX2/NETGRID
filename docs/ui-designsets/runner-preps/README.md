# Preps aus Originalset, Proteus und Classic

Stand: 05.12.2026

Alle 80 Preps der drei alten Sets besitzen eine eigene Illustration und
vollständige deutsche und englische Kartenbilder im gewählten auberginefarbenen
Prep-Rahmen mit Kupfersteg und Kontaktmodulen.

| Set         | Karten | Deutsch | Englisch |
| ----------- | -----: | ------: | -------: |
| Originalset |     43 |      43 |       43 |
| Proteus     |     27 |      27 |       27 |
| Classic     |     10 |      10 |       10 |
| Gesamt      |     80 |      80 |       80 |

Die [Galerie](gallery.html) bietet Sprachwahl, Setfilter, Namenssuche und eine
vergrößerte Einzelansicht mit Pfeiltastennavigation. Deutsche und englische
Namen sind beide durchsuchbar.

| Sprache  | Kontaktbögen der vollständigen Karten                                                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deutsch  | [1–10](review-de-1.png) · [11–20](review-de-2.png) · [21–30](review-de-3.png) · [31–40](review-de-4.png) · [41–50](review-de-5.png) · [51–60](review-de-6.png) · [61–70](review-de-7.png) · [71–80](review-de-8.png) |
| Englisch | [1–10](review-en-1.png) · [11–20](review-en-2.png) · [21–30](review-en-3.png) · [31–40](review-en-4.png) · [41–50](review-en-5.png) · [51–60](review-en-6.png) · [61–70](review-en-7.png) · [71–80](review-en-8.png) |

## Quellen und Bildgestaltung

Titel, Regeln, Kosten und Untertypen kommen aus den regulären CardSpecs.
Englisch behält die ursprünglichen Titel; Deutsch führt die aus Motiv,
Funktion und vorhandenen Kartenerklärungen entwickelten Namen in
`text.localizations.de`. Die deutschen Tooltipkataloge verwenden denselben
Regelwortlaut. Identitäten, Engine-Regeln, Kosten, Printings und
KI-Planungsdaten bleiben unverändert.

Das [Illustrationsmanifest](../../../data/card-assets/runner-preps/art/manifest.json)
bindet alle 80 eigenen PNG-Motive an ihre Karten. Es führt die tatsächlichen
Erzeugungs- und Bearbeitungsprompts, das integrierte ImageGen-Werkzeug,
Abmessungen und SHA-256. Die Sprachfassungen einer Karte teilen dieselbe
Illustration. Beschriftungen, Logos und störende Bildüberlagerungen wurden
entfernt; enge Figurenmotive erhielten zusätzlichen Umgebungsraum.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
führt Rahmen, Satz und Symbole. Der normale Rahmen aus
[frames.mjs](../maintenance-window/frames.mjs) und
[runner-card-frame.mjs](../../../scripts/lib/runner-card-frame.mjs) behält das
Standardbildfenster von 676 × 528 Pixeln. Hauptregeln erreichen mindestens
33 Pixel, Titel mindestens 39 Pixel. Die vollständigen Hinweise zu
Doppel-Preps und Schlechter Publicity werden getrennt kleiner gesetzt.
Nullkosten und variable Creditbeträge in den Regeln bleiben sichtbar.

## Bildanbindung und reproduzierbare Prüfung

Das [Bildmanifest](../../../data/card-assets/runner-preps/cards.images.json)
bindet 160 vollständige Bilder mit 756 × 1056 Pixeln an ihre Printing-ID,
Sprache, aktuelle CardSpec-Quelle und den Inhaltshash. Die PNGs liegen unter
`data/local-assets/card-images/generated-runner-preps/`. Katalog, Deckbau,
Spiel und Chronik verwenden die gemeinsame Bild- und Namenspräsentation.

- `node --import tsx scripts/render-runner-prep-card-assets.mjs` setzt und
  veröffentlicht alle 160 Bilder über die gemeinsamen Rahmen- und Satzquellen.
- `node --import tsx scripts/render-runner-prep-card-assets.mjs --measure-only`
  prüft den vollständigen DE-/EN-Satz im Standardrahmen.
- `node --import tsx scripts/render-runner-prep-card-assets.mjs --check`
  prüft Quellenbindung, Illustrationen, Vollbilder, Hashes und Abmessungen.
- `node --import tsx scripts/build-runner-prep-gallery.mjs` aktualisiert die
  Galerie und ihre 16 Kontaktbögen aus den veröffentlichten Vollbildern.

Die Regression
[runner-prep-card-images.test.tsx](../../../apps/web/app/runner-prep-card-images.test.tsx)
prüft den exakten 80-Karten-Bestand, beide Bildsprachen, tatsächliche
Dateiauflösung, Deck- und Spielansichten sowie die Kartennamen in der
DE-/EN-/FR-Chronik aus beiden Spielersichten. Native Chronikprüfungen für
Folgeruns, Creditverlust, erzwungenen Rez und Ziehen bleiben ergänzend aktiv.
