# Kartenregel-Architektur

`docs/architecture/card-rules/` bündelt releaseübergreifende Regel-, Resolver-, Timing- und Coverage-Artefakte.

## Enthaltene Artefakte

- `card-effect-generic-resolver-analysis-2026-05-17.md`
- `card-rule-text-formatting-spec.md`
- `effect-event-chronicle-visibility-audit-2026-05-17.md`
- `engine-hard-timeout-contract-2026-05-17.md`
- `mechanics-coverage-matrix.md`
- `trace-open-bidding-alignment-plan-2026-05-16.md`

Installierte Node-Zugriffseffekte und deren Rez-Anforderung stehen im
[Access-Vertrag](../engine/access-runtime-architecture.md#aktivierungszustand-von-zugriffseffekten).
Abgeschlossene Kartenfix- und Implementierungsprozesse werden nach Rückführung
in CardSpec, Regressionen und aktuelle Fachverträge entfernt.

## Regel

Diese Dokumente beschreiben Regeln, Gates und Architekturgrenzen. Kartenpromotionen und Releasefreigaben bleiben an konkrete Releaseartefakte, Datenänderungen und Tests gebunden.

## Entwurfsgrundlagen

- [Kriterien und Vorgehen für eigene Erweiterungssets](custom-expansion-design-framework.md):
  Vorschlag für Setzuschnitt, Kartendesign, Mechanikpilot und Balancing;
  keine bestehende Karten- oder Mechanikfreigabe.
- [Maintenance Window Pilotkarten](wartungsfenster-pilot-card-designs.md):
  zwölf englisch benannte Entwürfe mit deutschen Regeltexten, Werten und
  Vergleichskarten als Grundlage der Layout- und Druckstudie. Der
  [Laufzeitvertrag](maintenance-window-pilot-contract.md) führt den spielbaren
  Kartenstand.
- [Maintenance Window: Redline und Override](maintenance-window-redline-failsafe-card-concepts.md):
  zwölf zusätzliche Funktionsentwürfe mit Grundfunktion, Leistungsspitze,
  Ausfall und Reparatur; unterschiedliche Ausgestaltung für Runner und Korp,
  zur Beurteilung vor Bildern, Kartenlayouts und Umsetzung.
- [Maintenance Window Kartenmuster](../../ui-designsets/maintenance-window/README.md):
  wiederverwendbare Rahmen und gesetzte Karten zur visuellen Beurteilung,
  mit Namens- und Motivbegründungen.
