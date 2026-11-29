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

Im gemeinsamen Rahmen sind **fünfzehn Originalset-Agenden** neu gesetzt:
Definitions-IDs 400–410, 415, 424, 426 und 432. Dazu gehören
KI-Sicherheitsdirektoren, Biowaffenentwicklung, Schwarz-ICE-Qualitätssicherung,
Konzernbonus und Konzernputsch (Collector-Nummern 189–193) sowie Personalabbau,
Betriebsausflug, Konzernkrieg, Datenfort-Rückgewinnung und Polizeivertrag
Detroit (194–198).
Sie verwenden unveränderte eigene Illustrationen
und den gemeinsamen Wartungsfenster-Agenda-Rahmen mit breiter kobaltblauer
Einfassung um ein opakes helles Textfenster. Die vollständigen deutschen
Namen und Regeln stammen aus `text.localizations.de` der jeweiligen CardSpec.
Entwicklungsbedarf und Punkte entsprechen den Originalkarten. Setidentität
und Printing bleiben Originalset. Die fünfzehn Bilder haben 756 × 1056 px.

Die übrigen 18 Bildtexte bleiben redaktionelle Entwürfe im älteren eigenen
`project-frame-v1` mit 1488 × 2079 px. Sie sind teilweise verkürzt und
verwenden ältere Begriffe wie „Gridmark“, „aktivieren“ und „Projekt“.
Davon getrennt enthält
`apps/web/i18n/card-rule-translations/originalset-v1.de.json` 374 deutsche
Regeltexteinträge für das Originalset; dieser Katalog enthält keine deutschen
Kartentitel und keine Kartenbilder.

Für eine spätere Neuauflage mit der Optik von Wartungsfenster sind die
separaten Illustrationen wiederverwendbares Ausgangsmaterial. Die aktuelle
Familie aus zehn Typrahmen liegt in
`docs/ui-designsets/maintenance-window/frames.mjs`; der zugehörige Vollkarten-
Renderer ist `tools/set-design-studio/scripts/render-type-card-previews.mjs`.
`scripts/lib/card-face-layout.mjs` misst den vollständigen Text für Studio
und Agenda-Kartenbilder gemeinsam. Weitere Tranchen prüfen Titel,
vollständige Regelbedeutung, aktuelle Begriffe und Motivzuschnitt je Karte.
Der [Asset-Einstieg](../../data/card-assets/localized/de/README.md) führt
die fünfzehn Fassungen und die gezielten Generierungs- und Renderkommandos.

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
werden. `frameId` bindet die jeweilige Rahmenfamilie; unbekannte Rahmen oder
fehlende kanonische deutsche Texte der neuen Fassungen brechen den Renderpfad ab.

`corepack pnpm check:card-asset-retention` prüft fail-closed, dass jede Karte
genau eine vorhandene Art-Quelle und Full-PNG besitzt und Git keine weiteren
Renderformate führt.

## Bereinigungsmatrix

| Bestand vor Cleanup           |    Größe | Entscheidung                                   |
| ----------------------------- | -------: | ---------------------------------------------- |
| Art-Rohbilder                 |  93,0 MB | behalten; Quelle für reproduzierbare Full-PNGs |
| Full-PNGs                     | 113,3 MB | behalten; einziger Runtime-Consumer            |
| SVG-Zwischenstände            | 124,5 MB | entfernen                                      |
| Preview-PNGs                  |  10,1 MB | entfernen                                      |
| Thumb-PNGs                    |   2,9 MB | entfernen                                      |
| Kontaktbögen und Einzelchecks |  17,9 MB | entfernen                                      |
| Style-Varianten               |  27,1 MB | entfernen; abgeschlossener visueller Prototyp  |
| Generierte Basis-Kartenbilder |  49,2 MB | behalten; aktiver Manifest-/Fallback-Consumer  |

Damit sinkt der versionierte Kartenasset-Bestand von rund 438,1 MB auf rund
255,5 MB. Die Git-Historie wird nicht umgeschrieben; die Reduktion wirkt auf
aktuelle Checkouts und künftige Änderungen.

## Worktrees

Fremde Worktrees werden nicht anhand ihres Namens oder Alters gelöscht. Ein
Worktree darf erst entfernt werden, wenn sein Arbeitsstatus sauber ist und
sein Eigentümer beziehungsweise der zugehörige Prozess nachweislich beendet
ist. Am 2026-07-10 existieren mehrere Worktrees mit uncommittetem oder nicht
normal auflösbarem HEAD sowie ein aktiver paralleler Teststand auf `main`.
Sie bleiben deshalb unangetastet. Nur der diesem Cleanup gehörende Worktree
wird nach erfolgreicher Main-Integration entfernt.
