# Card Image Architecture

Dieser Ordner beschreibt die geltenden Verträge und das geplante Ziel für die Kartenbilder.

## Führende Dokumente

- [Bestand und Aufbewahrung der Kartenbilder](../card-asset-retention-2026-07-10.md) – heute gültige Quellen, Renderpfade und Ausnahmen.
- [Künftige Verwaltung der NETGRID-Spielbilder](netgrid-asset-management.md) – Zielarchitektur und [Umstellungsplan](../../runbooks/netgrid-asset-migration.md). Die Umstellung steht noch aus.
- [Personal Card Image Import](personal-card-image-import.md) – lokaler Import, Maintenance-Zugriff, Verzeichnis-/ZIP-Pakete, HTTPS-Härtung und Variantenverwaltung.
- [Card Image Performance Architecture Requirements](card-image-performance-architecture-requirements.md) – Laufzeit-, Darstellungs- und Performancevertrag.

## Leitplanken

- Der Server liefert im Spiel ausschließlich NETGRID-Bilder aus.
- Persönliche IMG07-Pakete werden im Browser aufbereitet. Der
  Dateisystembestand der Wartung bleibt von der Spieloberfläche getrennt.
- Produktionsquellen bleiben erhalten. Dient eine Vollkarte selbst als Quelle, gilt derselbe Schutz. Eine Neuberechnung gilt erst nach geprüftem Vergleich als reproduzierbar.
- Historische Umsetzungsprozesse, Prompts und Abschlussreviews liegen ausschließlich in der Git-Historie.
