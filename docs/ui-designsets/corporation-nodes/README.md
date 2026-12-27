# Englische Nodes der drei alten Sets

Stand: 05.12.2026

Alle 56 Nodes besitzen vollständige englische Kartenbilder: 41 Originalset,
elf Proteus und vier Classic. Die bestehenden Illustrationen, der gemeinsame
grüne Platinenrahmen und sämtliche deutschen Vollbilder bleiben erhalten.

- [Vergleichsgalerie mit Sprachwahl, Setfilter und Namenssuche](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-corporation-node-gallery.mjs`
unter `output/card-gallery-sheets/corporation-nodes/`.

## Quellen und Satz

Englische Originalnamen, vollständige Texte, Untertypen, Rezkosten und
Trashkosten führen die aktuellen CardSpecs. Der kanonische Typ `asset`
wird als Node gesetzt. Der redundante Untertyp `node` wird in der Typzeile
ausgelassen; alle anderen Untertypen bleiben sichtbar.

18 englische Regeltexte erhalten getrennte Fähigkeitszeilen, separate
vollständige Einzigartigkeitshinweise beziehungsweise die fehlende
Credit-Einheit von Hacker Tracker Central. Die 22 Fähigkeitslabels von
18 Karten sind auf Englisch gesetzt und wiederholen den eigenen Namen
nicht. Deutsche Texte und Labels, Capability-IDs, Mechanik und Planungsdaten
ändern sich nicht.

Das [Bildmanifest](../../../data/card-assets/corporation-nodes/cards.images.json)
bindet alle 56 englischen Vollbilder an CardSpec, Regeltext, Illustration,
bestehendes deutsches Bild und gemeinsame Renderquellen. Die Bilddateien
liegen unter `data/local-assets/card-images/generated-corporation-nodes/`.
Die Illustrationen stammen direkt aus dem
[bestehenden deutschen Bildbestand](../../../data/card-assets/localized/de/cards.de.json).
Es entstehen keine weiteren Illustrationskopien oder deutschen Vollbilder.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
führt Rahmen und Satz. Die gemessene Regelschrift liegt zwischen 28,5 und
36 Pixeln, die Titelschrift bei mindestens 38 Pixeln. Lange Texte verwenden
die bestehende gemessene Node-Geometrie. Nevinyrral und Strategic Planning
Group behalten den vollständigen Einzigartigkeitshinweis im getrennten
Serifenabsatz. Mehrfache Aktionen, Selbsttrash, schwarze Credit-Münzen und
sichtbare Nullkosten stammen aus dem gemeinsamen Renderer.

## Produktion und Einbindung

Die Familie `corporation-nodes` ist in
[`scripts/card-image-manifests.json`](../../../scripts/card-image-manifests.json)
deklariert und als Produktasset klassifiziert. Die gemeinsame Aktivierung
erzeugt die Runtime-Importe erst nach vollständiger Prüfung aller Dateien.
Der Webclient übernimmt die Familie automatisch über
`fullCardImageCollections`. Englisch verwendet die neue Vollbildbindung;
Deutsch behält seine bestehende lokalisierte Fassung. Deckbau und Spielfeld
legen keine weiteren gedruckten Namen oder Rahmen über die Bilder.

```powershell
node --import tsx scripts/render-corporation-node-card-assets.mjs --measure-only
corepack pnpm assets:render corporation-nodes
corepack pnpm check:display-assets
node scripts/build-corporation-node-gallery.mjs
node --import tsx --test scripts/lib/corporation-node-card-renderer.test.mjs scripts/lib/localized-node-card-renderer.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/corporation-node-card-images.test.tsx
```

Die Prüfungen verbinden tatsächliche WebP-Dateien, API-Auflösung, beide
Kartensprachen, vollständigen Satz und gerenderte Deck-/Spielansichten.
Native Installationen bleiben anonym; Sirens sofortiger öffentlicher Rez
ist sichtbar. Native Rezzes und Replay sowie die gerenderte Chronik werden
in DE/EN/FR aus beiden Spielersichten geprüft. ACME Savings and Loan nennt
auch den gezahlten Agendapunkt, die zwölf Credits, Selbsttrash und die
weiterlaufende Zahlungsverpflichtung im einfachen und vollständigen Modus.
