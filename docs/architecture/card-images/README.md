# Card Image Architecture

Dieser Ordner enthält nur die aktuellen Architekturverträge für Kartenbilder.

## Führende Dokumente

- [Personal Card Image Import](personal-card-image-import.md) – lokaler Import, Maintenance-Zugriff, Verzeichnis-/ZIP-Pakete, HTTPS-Härtung und Variantenverwaltung.
- [Card Image Performance Architecture Requirements](card-image-performance-architecture-requirements.md) – Laufzeit-, Darstellungs- und Performancevertrag.

## Leitplanken

- Der Server liefert im Spiel ausschließlich NETGRID-Bilder aus.
- Persönliche IMG07-Pakete werden im Browser aufbereitet. Der
  Dateisystembestand der Wartung bleibt von der Spieloberfläche getrennt.
- Source-Dateien sind kanonisch; abgeleitete Varianten können reproduzierbar neu erzeugt werden.
- Historische Umsetzungsprozesse, Prompts und Abschlussreviews liegen ausschließlich in der Git-Historie.
