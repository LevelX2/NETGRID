# Englische Agenden der drei alten Sets

Stand: 06.12.2026

Alle 47 Agenden besitzen vollständige englische Kartenbilder: 33 Originalset,
zehn Proteus und vier Classic. Die bestehenden Illustrationen und der gemeinsame
blaue Agenda-Rahmen werden übernommen.

- [Vergleichsgalerie mit Sprachwahl, Setfilter und Namenssuche](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-corporation-agenda-gallery.mjs`
unter `output/card-gallery-sheets/corporation-agendas/`.

## Personalabbau

Personalabbau / Corporate Downsizing verwendet das ausgewählte Motiv
**Letzter Arbeitstag**: Ein entlassener Mitarbeiter trägt seine persönlichen
Dinge in einem Karton aus dem Konzerngebäude. Die vollständige Szene läuft
im Querformat 16:9 bis zum oberen Rand durch; Kopf, Hände und Karton bleiben
unterhalb der Titelüberlagerung erkennbar. Dasselbe Rohbild gilt für die
deutsche und englische Vollkarte. Das
[deutsche Quellmanifest](../../../data/card-assets/localized/de/cards.de.json)
bindet die tatsächlichen Erzeugungs- und Kompositionsprompts sowie den Bildhash.

## Quellen und Satz

Die aktuellen CardSpecs führen die englischen Originalnamen, vollständigen
Regeltexte, Untertypen, Entwicklungsanforderungen und gedruckten Agendapunkte.
World Domination zeigt den gedruckten Wert 3 und die zusätzlichen vier Punkte
im Regeltext; Project Babylon behält seinen gedruckten Punkt und die Regel
für zusätzliche Punkte durch Überentwicklung.

Neun englische Regeltexte erhalten Absatztrennung, bereinigte Apostrophabstände,
ausdrückliche Credit-Einheiten oder die vom gemeinsamen Satz unterstützte
Aktionsschreibweise. Die 13 Fähigkeitslabels stehen auf Englisch und
wiederholen den eigenen Kartennamen nicht. Capability-IDs, Mechanik,
Planungsdaten sowie deutsche Texte und Labels bleiben erhalten. Bei Employee
Empowerment wird auch im französischen Tooltip allein der gleichbedeutende
Aktionsmarker `[A]` durch `Action` ersetzt.

Das [Bildmanifest](../../../data/card-assets/corporation-agendas/cards.images.json)
bindet die 47 englischen Vollbilder an CardSpec, Regeltext, Illustration,
bestehende deutsche Vollkarte und gemeinsame Renderquellen. Die Bilddateien
liegen unter `data/local-assets/card-images/generated-corporation-agendas/`.
Die Illustrationen stammen aus dem
[bestehenden deutschen Bildbestand](../../../data/card-assets/localized/de/cards.de.json).
Das deutsche Quellmanifest führt die SHA256-Prüfsumme, Herkunft und
Erzeugungsbeschreibung der jeweils verwendeten Illustration.

Rahmen und Satz folgen dem
[gemeinsamen Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json).
Die gemessene Regelschrift beträgt mindestens 30,5 Pixel, die Titelschrift
mindestens 40,5 Pixel. Alle vollständigen Texte bleiben innerhalb des
Regelfelds. Aktionspfeile und Credit-Münzen stammen aus dem gemeinsamen Renderer.

## Produktion und Einbindung

Die Familie `corporation-agendas` ist in
[`scripts/card-image-manifests.json`](../../../scripts/card-image-manifests.json)
deklariert und als Produktasset klassifiziert. Die gemeinsame Aktivierung
erzeugt die Runtime-Importe nach Prüfung aller Familien. Der Webclient übernimmt
die englischen Vollkarten über `fullCardImageCollections`; die bestehende
deutsche Bildbindung bleibt eigenständig. Katalog, Deckbau und Spielfeld
verwenden dieselbe Sprachwahl und Bildauflösung.

```powershell
node --import tsx scripts/render-corporation-agenda-card-assets.mjs --measure-only
corepack pnpm assets:render corporation-agendas
corepack pnpm check:display-assets
node scripts/build-corporation-agenda-gallery.mjs
node --import tsx --test scripts/lib/corporation-agenda-card-renderer.test.mjs scripts/lib/agenda-card-renderer.test.mjs scripts/lib/localized-expansion-corp-card-renderer.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/corporation-agenda-card-images.test.tsx
```

Die Regression prüft die tatsächlichen WebP-Dateien, API-Auflösung, beide
Kartensprachen, vollständigen Satz und gerenderte Deck-/Spielansichten.
Native Installation, Entwicklung, Wertung, Zugriff und Diebstahl laufen durch
die Engine und Replayprüfung. Die sichtbare Chronik wird in DE/EN/FR aus
beiden Sichten geprüft. Verdeckte Installation und Entwicklung nennen keinen
Kartennamen. Tatsächlich erhaltene Punkte einschließlich Bonus erscheinen
auch im einfachen Modus. Theorem Proof wird zunächst als Programm mit seinem
wirklichen MU-Wert installiert und erst bei der späteren Fähigkeit gewertet.
Öffentlich vorgezeigte Zugriffskarten behalten ihre gebundene Identität;
der Zugriffstag von Marked Accounts bleibt sichtbar.

Mit den acht Agenden aus Wartungsfenster sind alle 55 regulären Agenden
deutsch und englisch vollständig. Den Gesamtbestand führt die
[Design- und Sprachübersicht](../card-design-inventory.md).
