# Ressourcen der drei alten Sets

Stand: 05.12.2026

Die 66 Ressourcen aus Originalset (40), Proteus (21) und Classic (5) besitzen
neue eigene Illustrationen und vollständige deutsche sowie englische
Kartenbilder: 132 Fassungen mit 756 × 1056 Pixeln. Deutsche Namen, Regeln und
Fähigkeitslabels führen die regulären CardSpecs; Englisch behält die
Originaltitel. Identitäten, Kosten, Engine-Regeln und Planungsdaten bleiben
unverändert.

- [Galerie mit Sprachwahl, Setfilter, Namenssuche und Großansicht](gallery.html)
- Deutsche Kontaktbögen: [1](review-de-1.png), [2](review-de-2.png),
  [3](review-de-3.png), [4](review-de-4.png), [5](review-de-5.png),
  [6](review-de-6.png), [7](review-de-7.png)
- Englische Kontaktbögen: [1](review-en-1.png), [2](review-en-2.png),
  [3](review-en-3.png), [4](review-en-4.png), [5](review-en-5.png),
  [6](review-en-6.png), [7](review-en-7.png)

## Bild- und Satzvertrag

Alle Karten verwenden den gewählten [Ressourcen-Rahmen](../runner-frames/README.md):
olivgrüne Fassung, gerundetes Textfenster, Kabel und runde Spangen. Die
Bild- und Textflächen stammen aus den gemeinsamen Renderquellen des
[Quellenkatalogs](../../architecture/card-rules/card-authoring-sources.json).
Kosten, Untertypen und Einzigartigkeit folgen den aktuellen CardSpecs.

Die Regelschrift beträgt mindestens 28 Pixel, die Titelschrift mindestens
38 Pixel. Fähigkeiten stehen auf eigenen Zeilen. Längere Texte verwenden
knappen, vollständigen Satz im Standardfenster; insbesondere bleiben bei
Viacox alle sechs Würfelergebnisse und bei Wilson das gemeinsame Ausgabelimit
für Icebreaker und Link erhalten. Die acht einzigartigen Karten, acht
Basis-Link-Karten und 18 verdeckten Ressourcen drucken ihre jeweiligen
Regelhinweise separat. Der zusätzliche Bad-Publicity-Hinweis von Hintertür zu
Netwatch bleibt vollständig erhalten.

Die [66 Illustrationsbindungen](../../../data/card-assets/runner-resources/art/manifest.json)
führen tatsächlichen Prompt, Motiv, Karte, Printing-ID, Dateimaße und SHA-256.
Die Bilder wurden einzeln mit dem eingebauten `image_gen` erstellt. Kontakte,
Personen, Orte, Firmen, Einrichtungen und Netzmetaphern besitzen eigene
Motive. Personen variieren und bleiben vollständig im Kartenausschnitt;
Zusammenhang entsteht durch gemalten Cyberpunk und Konzern-Noir. Illustration,
Rahmen und gesetzte Beschriftung bleiben getrennt.

Das [Bildmanifest](../../../data/card-assets/runner-resources/cards.images.json)
bindet die vollständigen Bilder an CardSpec, Illustration, Renderer,
gemeinsame Renderquellen und tatsächliche PNG-Hashes. Runtime-Datenpaket und
Webclient verwenden diese normalen Bildbindungen. Deckbau und Spiel legen
keinen zweiten Rahmen oder Namen darüber.

Die Regression prüft beide Bildsprachen, native Installationsvarianten samt
Zusatzkosten und HQ-Run-Voraussetzung, deterministisches Replay sowie die
Chronik in DE/EN/FR aus beiden Spielersichten. Verdeckte Installationen nennen
in öffentlichen Einträgen keine Kartenidentität. Der Runner sieht seine
eigene Karte; der Korp bleiben Name und Druckbild verborgen.

## Erzeugen und prüfen

```powershell
node --import tsx scripts/render-runner-resource-card-assets.mjs --measure-only
node --import tsx scripts/render-runner-resource-card-assets.mjs
node --import tsx scripts/render-runner-resource-card-assets.mjs --check
node scripts/build-runner-resource-gallery.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/runner-resource-card-images.test.tsx
```

Die Produktion benötigt alle 66 gebundenen Illustrationen und veröffentlicht
das vollständige Manifest nach dem Satz beider Sprachen atomar. Die Galerie
ordnet ausschließlich die fertigen Kartenbilder an.
