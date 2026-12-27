# Englische Operations der drei alten Sets

Stand: 06.12.2026

Alle 38 Operations besitzen vollständige englische Kartenbilder: 27 Originalset,
acht Proteus und drei Classic. Sie übernehmen die vorhandenen Illustrationen
und den festgelegten asymmetrischen Kupferrahmen.

- [Vergleichsgalerie mit Sprachwahl, Setfilter und Namenssuche](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-corporation-operation-gallery.mjs`
unter `output/card-gallery-sheets/corporation-operations/`.

## Quellen und Satz

Die aktuellen CardSpecs führen die englischen Originalnamen, vollständigen
Regeln, Untertypen und Spielkosten. Acht englische Texte erhalten
Satzkorrekturen: getrennte Absätze für die beiden Doppeloperationshinweise,
einheitliche Trace-Satzzeichen und die ausdrückliche Credit-Einheit von
Efficiency Experts. Mechanik, Planungsdaten, Capability-IDs sowie deutsche
Texte und Vollbilder bleiben erhalten.

Die Regelschrift liegt zwischen 32 und 36 Pixeln, die Titelschrift bei
mindestens 40,5 Pixeln. Sämtliche Regeln passen vollständig in den gemeinsamen
Rahmen. Feste Kosten, Nullkosten und die beiden gedruckten X-Kosten werden aus
dem jeweiligen Kostenmodell gebunden. Unbekannte Modelle brechen die
Produktion ab. Schwarze Credit-Münzen und Aktionssymbole stammen aus den
[gemeinsamen Renderquellen](../../architecture/card-rules/card-authoring-sources.json).

Accounts Receivable übernimmt seinen bereits kanonischen englischen
Stimmungstext „You may keep the coffee. For now.“ in kleinerer, kursiver
Serifenschrift unter den Regeln. Das
[Bildmanifest](../../../data/card-assets/corporation-operations/cards.images.json)
bindet jede Vollkarte an CardSpec, Regeltext, Stimmungstext, Illustration,
bestehendes deutsches Bild und gemeinsame Renderquellen. Die Illustrationen
stammen unverändert aus dem
[deutschen Quellmanifest](../../../data/card-assets/localized/de/cards.de.json).
Die englischen WebP-Dateien liegen unter
`data/local-assets/card-images/generated-corporation-operations/`.

## Produktion und Einbindung

Die Familie `corporation-operations` ist in
[`scripts/card-image-manifests.json`](../../../scripts/card-image-manifests.json)
deklariert und als Produktasset klassifiziert. Die gemeinsame Aktivierung
erzeugt die Runtime-Importe erst nach vollständiger Prüfung aller Familien.
Katalog, Deckbau und Spielfeld übernehmen die Sprachfassungen gemeinsam über
`fullCardImageCollections`. Die deutsche Bildbindung bleibt eigenständig.

```powershell
node --import tsx scripts/render-corporation-operation-card-assets.mjs --measure-only
corepack pnpm assets:render corporation-operations
corepack pnpm check:display-assets
node scripts/build-corporation-operation-gallery.mjs
node --import tsx --test scripts/lib/corporation-operation-card-renderer.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/corporation-operation-card-images.test.tsx
```

Die Regression prüft die tatsächlichen WebP-Dateien, API-Auflösung, beide
Kartensprachen, vollständigen Satz, Stimmungstext und gerenderte Deck-/Spielansichten.
Alle 38 Operations werden aus vorbereiteten Testzuständen nativ ausgespielt
und ihre Auswahlen aufgelöst. Replay und StateHash stimmen überein. Die
sichtbare Chronik wird in DE/EN/FR aus beiden Sichten und in beiden Detailmodi
geprüft, einschließlich Trace-Erfolg und -Misserfolg, variabler Beträge und
beider Ressourcenziele von Underworld Mole. Dessen zielgebundene Angebote
besitzen durch den gemeinsamen Aktions-ID-Owner unterschiedliche IDs;
bekannte Karten und verdeckte Slots bleiben an ihre bestehenden Referenzen gebunden.

Mit den elf Operations aus Wartungsfenster sind alle 49 regulären Operations
deutsch und englisch vollständig. Damit besitzen alle 682 Karten aus
Originalset, Proteus, Classic und Wartungsfenster vollständige DE-/EN-Bilder.
Den Gesamtbestand führt die [Design- und Sprachübersicht](../card-design-inventory.md).
