# Card-Asset-Retention

Stand: 2026-11-29

## Current-State-Vertrag

Der bestehende deutsche Display-Skin nutzt weiterhin ausschließlich
`data/card-assets/localized/de/rendered/full/*.png` aus. Diese Full-PNGs sind
zusammen mit den Art-Rohbildern, Rahmenquellen und `cards.de.json` versioniert.
Sie sind keine Regelautorität und verändern weder LegalActions noch Replay,
StateHash, KI oder Decklegalität.

## Deutscher Bestand für Originalset-Agenden

Die Bestandsprüfung vom 29.11.2026 bestätigt alle **33 Agenden des
Originalsets**, Collector-Nummern 188–220 und aktuelle Definitions-IDs 400–432:
`data/card-assets/localized/de/cards.de.json` enthält pro Karte einen
deutschen Titel, Regeltext, Originalreferenz und Bildpfade. Alle 33
separaten Illustrationen unter `art/` und alle 33 vollständigen Kartenbilder
unter `rendered/full/` sind vorhanden. Die ursprünglichen Entwürfe stammen
vom 24.05.2026. Der Bestand ist über
`apps/web/app/card-image-manifest.ts` in die deutsche Kartensprache eingebunden.

Alle **33 Originalset-Agenden** sind im gemeinsamen Wartungsfenster-Rahmen
neu gesetzt, Definitions-IDs 400–432. Der
[Asset-Einstieg](../../data/card-assets/localized/de/README.md) führt die
vollständige Tabelle aus Originaltiteln, deutschen Namen und gedruckten Werten.
Sie verwenden unveränderte eigene Illustrationen und die breite kobaltblaue
Einfassung um ein opakes helles Textfenster. Die vollständigen deutschen
Namen und Regeln stammen aus `text.localizations.de` der jeweiligen CardSpec.
Entwicklungsbedarf und Punkte entsprechen den Originalkarten. Setidentität
und Printing bleiben Originalset. Alle Bilder haben 756 × 1056 px.

Der Tooltipkatalog
`apps/web/i18n/card-rule-translations/originalset-v1.de.json` enthält für diese
33 Karten exakt denselben deutschen Regeltext wie die CardSpecs und das
Bildmanifest. Insgesamt führt er 374 deutsche Originalset-Regeltexte, keine
Kartentitel oder Bilder. Der alte Agenda-Rahmen mit redaktionellen Drafttexten
und sein Renderpfad sind entfernt.

Die Familie aus zehn Typrahmen liegt in
`docs/ui-designsets/maintenance-window/frames.mjs`; der zugehörige Vollkarten-
Renderer ist `tools/set-design-studio/scripts/render-type-card-previews.mjs`.
`scripts/lib/card-face-layout.mjs` misst den vollständigen Text für Studio
und Agenda-Kartenbilder gemeinsam. Der Asset-Einstieg führt die gezielten
Generierungs- und Renderkommandos.

## Originalset-Upgrades: Ausgangsbestand

Das Originalset enthält 26 Upgrades, Collector-Nummern 349–374 und
Definitions-IDs 561–586. Für diese Karten sind bisher keine eigenen
Illustrationen oder deutschen Vollkarten gebunden. In den lokalen
Illustrationsbeständen wurden ebenfalls keine eigenen Upgrade-Motive gefunden.

Der private Importbestand enthält alle 26 englischen Originalkartenbilder.
Die 26 verwalteten Master der Sammlung `personal` sind nach dem Decodieren
pixelgleich mit diesen Importbildern; sie sind keine eigenen Illustrationen.
Der eigene silberne Upgrade-Rahmen ist bereits vorhanden und im
[Typrahmenvertrag](../ui-designsets/maintenance-window-studio/type-card-previews.md)
beschrieben. Für die deutschen Originalset-Upgrades müssen eigene Motive
erstellt und die deutschen Namen und vollständigen Regeltexte je Karte
redaktionell geprüft und an ihre Autorenquelle gebunden werden.

Für die ersten fünf Karten, Collector-Nummern 349–353, liegt ein gebundener
[Text- und Motivvorschlag](../ui-designsets/originalset-upgrades/README.md)
vor. Diese Illustrationen und deutschen Vollkarten sind noch nicht erzeugt.

## Vollkarten und Renderprozess

Zusätzliche vollständige Setkarten werden für Deutsch und Englisch unter
`data/local-assets/card-images/generated-maintenance-window/` ausgeliefert.
`data/card-assets/maintenance-window/cards.images.json` bindet ihre normale
Printing-ID, Sprache und den SHA256 der jeweiligen PNG-Datei. Der Export läuft
über `@netgrid/runtime-data/display-assets`; Manifest und diese präzise
PNG-Pfadfamilie sind als `product_optional` klassifiziert. Karten- und
Tooltip-Sprache wählen ihre Fassung unabhängig voneinander und von der
Oberflächensprache (`de`, `en`, `fr`; fehlende Fassungen verwenden Englisch).
Die URL-Version und der ETag verwenden den
jeweiligen Contenthash. Diese Vollkarten enthalten bereits Rahmen, Titel,
Werte, Text und Symbole; die UI ergänzt keine gedruckten Kartenoverlays und
keinen zweiten Set-Badge. Tatsächliche Spielzustände bleiben die bestehenden
separaten Zustandsanzeigen.

Der Renderer `scripts/render-localized-card-assets.mjs` erzeugt deshalb nur
noch die benötigten Full-PNGs direkt aus Art, Frame und Kartendaten. SVG-
Zwischenstände, Previews, Thumbnails, Kontaktbögen und Style-Varianten sind
lokale Review-Derivate und werden nicht versioniert.

Einzelne Karten können ohne einen vollständigen Binär-Rewrite mit
`node scripts/render-localized-card-assets.mjs --card <cardId>` regeneriert
werden. `frameId: maintenance-window-agenda-v1` bindet den gemeinsamen Rahmen.
Der Generator bezieht deutsche Namen, Texte und Zahlen aus dem Katalog und
erhält die vorhandenen Illustrationsbindungen samt Herkunft aus dem Manifest.
Fehlende Illustrationen oder kanonische deutsche Texte sowie unbekannte
Rahmen brechen den Pfad ab; es entstehen keine Ersatzbilder.

`corepack pnpm check:card-asset-retention` prüft fail-closed, dass jede Karte
genau eine vorhandene Art-Quelle und ein Full-PNG im gemeinsamen Rahmen mit
756 × 1056 px besitzt, der Bestand alle 33 Agenden umfasst und Git keine
weiteren Renderformate führt.
