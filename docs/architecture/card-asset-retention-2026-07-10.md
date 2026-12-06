# Card-Asset-Retention

Stand: 2026-12-05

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

## Originalset-Upgrades

Das Originalset enthält 26 Upgrades, Collector-Nummern 349–374 und
Definitions-IDs 561–586. Alle 26 besitzen eigene, mit dem integrierten
Imagegen-Werkzeug erzeugte Illustrationen und vollständige deutsche
Vollkarten im aktuellen silbernen Wartungsfenster-Geräterahmen. Die
[Motiv- und Promptquelle](../ui-designsets/originalset-upgrades/README.md)
bindet alle Bilder, tatsächlichen Generierungsprompts und deutschen Texte.

Der gemeinsame Upgrade-Rahmen enthält seitliche Gerätegehäuse, ein großes
Typfeld und mattschwarze Creditsymbole. Bildfenster (676 × 528 px) und
Standardtextfeld bleiben unverändert. Zu lange Regeltexte werden vor der
Übernahme zusammen mit dem Nutzer gleichbedeutend gekürzt. Sämtliche
freigegebenen Volltexte passen mit 28 bis 36 px.
Standardregeln der neun Regionen erscheinen vollständig in einem kleineren,
aufrechten Serifensatz unter der Kartenfähigkeit. Karten- und Subtypreferenzen
einschließlich deutscher Beugungen werden entsprechend den 26 Originaldrucken
fett gesetzt; der [Satzvertrag](card-rules/card-rule-text-formatting-spec.md#originalset-upgrades)
führt die genaue Zuordnung. Der Regelwortlaut bleibt erhalten.
Die deutschen CardSpecs, das Bildmanifest und der Tooltipkatalog führen
denselben Wortlaut. Die Originalwerte
bleiben erhalten; Bizarre Verschlüsselung, Dr. Dreff und Mobiles U-Boot
berücksichtigen die einschlägigen Errata. Mechanik und englische Identität
ändern sich durch die Bildproduktion nicht.

`cards.de.json` bindet insgesamt 59 Karten: alle 33 Agenden und alle
26 Upgrades. Typ- und Umfangsangaben weisen den vollständig gebundenen
Bestand aus; der Status lautet `complete_originalset_cards_display_only`.
`scripts/generate-localized-card-skin-data.mjs` erhält die Illustrationsbindungen
und aktualisiert die Anzeige aus den kanonischen Autorenquellen.

Der private Importbestand enthält alle 26 englischen Originalkartenbilder.
Die verwalteten Master der Sammlung `personal` sind nach dem Decodieren
pixelgleich mit diesen Importbildern. Sie dienen als Originalreferenz und
werden nicht als eigene Illustrationen übernommen.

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

Neue Bildfamilien werden in `scripts/card-image-manifests.json` mit erwartetem
Kartenumfang und Pflichtsprachen deklariert. Diese Entwicklungsquelle wird
von der App nicht importiert. `corepack pnpm assets:render <Bildfamilie>`
führt den hinterlegten vollständigen Renderer und dessen Quellenprüfung
(`--check`) aus und aktiviert anschließend die Bildmanifeste. Nach separater
Produktion und Quellenprüfung dient `corepack pnpm assets:activate` als
derselbe gemeinsame Aktivierungsschritt.

Die Aktivierung prüft alle deklarierten Familien, Pflichtsprachen, eindeutigen
Karten-/Printing-Bindungen, Produktklassifikationen sowie jede Bilddatei auf
Inhaltshash, PNG-Abschluss und Vollkartengröße. Erst nach vollständigem Erfolg
ersetzt sie `packages/runtime-data/src/display-assets.ts` atomar. Bei Fehlern
bleibt die bisherige Einbindung unverändert; die Diagnose nennt Code und Pfad.
`corepack pnpm check:display-assets` prüft zusätzlich, dass die Laufzeitimporte
exakt der geprüften Konfiguration entsprechen. CI prüft diesen Vertrag und
die Regressionen für fehlende Manifeste, Sprachen und Bilddateien sowie
abgebrochene Renderausgaben.

`display-assets.ts` wird nicht von Hand bearbeitet. Der Webclient bindet die
geprüften Familien über `fullCardImageCollections` gemeinsam ein; neue
Familien benötigen dort keine weiteren Importe. Auch bei laufendem Devserver
erhält damit erst eine vollständig erzeugte Bildfamilie einen Laufzeitimport.

Der Renderer `scripts/render-localized-card-assets.mjs` erzeugt deshalb nur
noch die benötigten Full-PNGs direkt aus Art, Frame und Kartendaten. SVG-
Zwischenstände, Previews, Thumbnails, Kontaktbögen und Style-Varianten sind
lokale Review-Derivate und werden nicht versioniert.

Einzelne Karten können ohne einen vollständigen Binär-Rewrite mit
`node scripts/render-localized-card-assets.mjs --card <cardId>` regeneriert
werden. `frameId` bindet den blauen Agenda- oder silbernen Upgrade-Rahmen.
`scripts/lib/corp-card-renderer.mjs` verwendet dafür dieselbe Typgeometrie,
Symbolquelle und vollständige Satzmessung wie das Wartungsfenster-Studio.
Der Generator bezieht deutsche Namen, Texte und Zahlen aus dem Katalog und
erhält die vorhandenen Illustrationsbindungen samt Herkunft aus dem Manifest.
Fehlende Illustrationen oder kanonische deutsche Texte sowie unbekannte
Rahmen brechen den Pfad ab; es entstehen keine Ersatzbilder.

`corepack pnpm check:card-asset-retention` prüft fail-closed, dass jede Karte
genau eine vorhandene Art-Quelle und ein Full-PNG im passenden Typrahmen mit
756 × 1056 px besitzt, alle 33 Agenden erhalten sind, der Upgrade-Umfang zum
Manifest passt und Git keine weiteren Renderformate führt.
