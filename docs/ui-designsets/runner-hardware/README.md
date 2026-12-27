# Hardware der drei alten Sets

Stand: 05.12.2026

Alle 40 Hardwarekarten aus Originalset (29), Proteus (6) und Classic (5)
besitzen eine neue eigene Illustration und vollständige deutsche sowie
englische Kartenbilder: 80 Fassungen mit 756 × 1056 Pixeln. Deutsch verwendet
die lokalisierten Namen und Regeln aus den regulären CardSpecs; Englisch
behält die Originaltitel. Identitäten, Kosten, Regeln und Planungsdaten
bleiben unverändert.

- [Galerie mit Sprachwahl, Setfilter, Namenssuche und Großansicht](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-runner-hardware-gallery.mjs`
unter `output/card-gallery-sheets/runner-hardware/`.

## Bild- und Satzvertrag

Der gewählte [Hardware-Rahmen](../runner-frames/README.md) besteht aus dunklem
gebürstetem Stahl, Messingquerträgern, großen Schrauben und der gelb-schwarzen
Warnleiste. Bildfenster, Textfenster und Kostenfeld stammen aus den gemeinsamen
Renderquellen des [Quellenkatalogs](../../architecture/card-rules/card-authoring-sources.json).
Kosten und Untertypen kommen aus den aktuellen CardSpecs.

Die Regelschrift beträgt mindestens 28 Pixel, die Titelschrift mindestens
38 Pixel. Sehr lange Originaltitel dürfen im gemeinsamen Titelfeld um
höchstens zehn Prozent horizontal verdichtet werden; der vollständige Name
bleibt erhalten. Omnitech „Spinal Tap“ verwendet für seine Fähigkeiten eigene
Zeilen ohne zusätzliche Absatzabstände. Die Schadensfolge beim Verlassen des
Spiels bleibt von seinem unverhinderbaren Würfelschaden getrennt.

Die 40 Illustrationen wurden einzeln mit dem eingebauten `image_gen` erstellt.
Das [Illustrationsmanifest](../../../data/card-assets/runner-hardware/art/manifest.json)
bindet tatsächlichen Prompt, Motiv, Karte, Printing-ID, Dateimaße und SHA-256.
Die Motive zeigen erkennbare Geräte, Fahrzeuge, Speicher und Cybertechnik in
gemalten Szenen, technischen Zeichnungen und frühen Computergrafiken.
Schrift und Rahmen setzt der Kartenrenderer.

Das [Bildmanifest](../../../data/card-assets/runner-hardware/cards.images.json)
bindet jede Sprachfassung an CardSpec, Illustration, Renderer, gemeinsame
Renderquellen und tatsächlichen WebP-Hash. Die Bilder werden über das reguläre
Runtime-Datenpaket und dieselbe Bild-API wie die übrigen Vollkarten ausgeliefert.
Deckbau und Spiel legen keinen zweiten Titel oder Rahmen darüber. Die
zugehörige Regression prüft beide Bildfassungen, native Installationsvarianten,
Replay und die sichtbaren Kartennamen in DE/EN/FR aus beiden Spielersichten.

## Erzeugen und prüfen

```powershell
node --import tsx scripts/render-runner-hardware-card-assets.mjs --measure-only
node --import tsx scripts/render-runner-hardware-card-assets.mjs
node --import tsx scripts/render-runner-hardware-card-assets.mjs --check
node scripts/build-runner-hardware-gallery.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/runner-hardware-card-images.test.tsx
```

Die Produktion benötigt alle 40 gebundenen Illustrationen und veröffentlicht
das vollständige Manifest nach dem Satz beider Sprachen atomar. Die Galerie
ordnet ausschließlich diese fertigen Kartenbilder an.
