# UI-Designsets

Stand 27.12.2026

Für die statischen Kartengalerien die [lokale Vorschau](../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
mit `corepack pnpm assets:prepare full` und `corepack pnpm assets:docs`
erzeugen. Die Galerien unter `output/card-asset-docs/docs/ui-designsets/`
zeigen die aktuell ausgewählten Kartenbilder in Deutsch und Englisch.

Dieser Bereich enthält die NETGRID-Markenrichtung unter `branding/` und
aktive Kartenstudien. Die früheren UI-Mockups und ihre Realismusprüfung wurden auf
Nutzerwunsch entfernt. Die aktuelle Oberfläche und ihr
[Strukturguide](../architecture/ui/ui-structure-guide.md) sind der Einstieg für
UI-Arbeit. Historische Entwürfe bleiben über Git nachvollziehbar.

## Gemeinsame Anforderungen

- Runner- und Corp-Oberflächen sind getrennte Side-Views.
- UI-Eingaben werden aus `LegalActions` abgeleitet.
- `StateVersion`, Reconnect, Undo und Event-/Replay-Hinweise werden sichtbar berücksichtigt.
- Verdeckte gegnerische Kartendaten dürfen nicht sichtbar sein.
- Keine offiziellen Artworks, Logos, Card Frames, Card Backs oder externen Kartendatenbank-Stile.

## Branding

- [Branding-Übersicht](branding/README.md)
- [Vorläufige Branding-Entscheidung](branding/BRANDING_DECISION.md)
- [Ausgewählter NETGRID-Lockup](branding/selected-netgrid/netgrid-lockup-selected.png)
- [Aktuelles rechtes Kachel-Icon](branding/selected-netgrid/netgrid-icon-right-tile-redraw-v2.svg)

## Kartenstudien

- [Maintenance Window Kartenmuster](maintenance-window/README.md): zehn eigene
  Rahmen, zwölf gesetzte Pilotkarten, Druckbogen und Erläuterungen zu Namen,
  Effekten und Bezügen zum bestehenden Kartenpool. Reine Entwurfsartefakte.
