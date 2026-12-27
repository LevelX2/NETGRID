# Englische Upgrades der drei alten Sets

Stand: 05.12.2026

Alle 44 Upgrades besitzen vollständige englische Kartenbilder: 26 Originalset,
13 Proteus und fünf Classic. Sie verwenden die vorhandenen Illustrationen und
den festgelegten silbernen Geräte-Rahmen.

- [Vergleichsgalerie mit Sprachwahl, Setfilter und Namenssuche](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-corporation-upgrade-gallery.mjs`
unter `output/card-gallery-sheets/corporation-upgrades/`.

## Quellen und Satz

Die aktuellen CardSpecs führen die englischen Originalnamen, vollständigen
Regeln, Untertypen, Rezkosten und Trashkosten. Das
[Bildmanifest](../../../data/card-assets/corporation-upgrades/cards.images.json)
bindet jede Vollkarte an CardSpec, Regeltext, Illustration, bestehendes
deutsches Vollbild und gemeinsame Renderquellen. Die englischen WebP-Dateien liegen
unter `data/local-assets/card-images/generated-corporation-upgrades/`.
Die Illustrationen stammen unverändert aus dem
[deutschen Quellmanifest](../../../data/card-assets/localized/de/cards.de.json).

23 englische Regeltexte erhalten Satzkorrekturen. Die vollständigen
Standardregeln aller 13 Regionen stehen in einem eigenen, kleineren und
aufrechten Serifenabsatz. Kostenfähigkeiten und die zusätzliche Subroutine
von Tesseract Fort Construction erhalten eigene Zeilen. Fünf lange Texte
sind gleichbedeutend gestrafft: Dr. Dreff, Jenny Jett, Namatoki Plaza,
Obfuscated Fortress und Raymond Ellison. Alle Kosten, Auslöser, Ziele,
Begrenzungen und Folgen bleiben erhalten.

Sechs Fähigkeitslabels von fünf Karten stehen auf Englisch und wiederholen
den eigenen Namen nicht. Capability-IDs, Mechanik, Planungsdaten sowie deutsche
Texte und Labels bleiben unverändert. Im französischen Tooltip von Tesseract
Fort Construction steht dieselbe zusätzliche Subroutine ebenfalls als eigene
Pfeilzeile; Zahlen und Wirkung bleiben gleich.

Rahmen und Satz folgen dem
[gemeinsamen Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
und dem [Upgrade-Satzvertrag](../../architecture/card-rules/card-rule-text-formatting-spec.md#originalset-upgrades).
Die Regelschrift liegt bei mindestens 28,5 Pixeln, die Titelschrift bei
mindestens 40,5 Pixeln. Alle vollständigen Texte bleiben innerhalb des
Standardfelds; die Trashkosten bleiben frei. Typverweise, Aktionspfeile,
Selbsttrash und schwarze Credit-Münzen stammen aus dem gemeinsamen Renderer.
Auch gedruckte Nullkosten sind sichtbar.

## Produktion und Einbindung

Die Familie `corporation-upgrades` ist in
[`scripts/card-image-manifests.json`](../../../scripts/card-image-manifests.json)
deklariert und als Produktasset klassifiziert. Die gemeinsame Aktivierung
erzeugt die Runtime-Importe erst nach vollständiger Prüfung aller Familien.
Katalog, Deckbau und Spielfeld übernehmen die englischen Vollbilder über
`fullCardImageCollections`. Die deutsche Fassung bleibt separat gebunden.

```powershell
node --import tsx scripts/render-corporation-upgrade-card-assets.mjs --measure-only
corepack pnpm assets:render corporation-upgrades
corepack pnpm check:display-assets
node scripts/build-corporation-upgrade-gallery.mjs
node --import tsx --test scripts/lib/corporation-upgrade-card-renderer.test.mjs scripts/lib/upgrade-card-renderer.test.mjs scripts/lib/localized-expansion-corp-card-renderer.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/corporation-upgrade-card-images.test.tsx
```

Die Regression prüft die tatsächlichen WebP-Dateien, API-Auflösung, beide
Kartensprachen, vollständigen Satz und gerenderte Deck-/Spielansichten.
Native Installation und Rezzen aller 44 Karten laufen durch Engine und
Replayprüfung. Die sichtbare Chronik wird in DE/EN/FR aus beiden Sichten und
in beiden Detailmodi geprüft. Verdeckte Installation bleibt anonym;
Regionsinstallation und andere verpflichtende Rezzes nennen die öffentlich
bekannte Karte. Pavit Bharat wird nach einem nativ passierten letzten ICE
im vorgesehenen Rezfenster samt Auswahlbeginn geprüft.

Mit den sieben Upgrades aus Wartungsfenster sind alle 51 regulären Upgrades
deutsch und englisch vollständig. Den Gesamtbestand führt die
[Design- und Sprachübersicht](../card-design-inventory.md).
