# Card-Asset-Retention

Stand: 2026-07-10

## Current-State-Vertrag

Der bestehende deutsche Display-Skin nutzt weiterhin ausschließlich
`data/card-assets/localized/de/rendered/full/*.png` aus. Diese Full-PNGs sind
zusammen mit den Art-Rohbildern, dem Frame und `cards.de.json` versioniert.
Sie sind keine Regelautorität und verändern weder LegalActions noch Replay,
StateHash, KI oder Decklegalität.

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
werden. Der Cleanup hat damit die zuvor veraltete Babylon-PNG gezielt mit
ihren aktuellen Lokalisierungsdaten synchronisiert.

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
