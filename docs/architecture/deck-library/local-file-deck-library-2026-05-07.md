# Lokale Datei-Deckbibliothek

Stand: 2026-12-01

## Entscheidung

Persönliche, bearbeitbare Decks werden nicht mehr nur im Browser-`localStorage` als primärer Speicher betrachtet. NETGRID speichert eigene Decks über die Web-App in einer lokalen Datei-Deckbibliothek.

## Speicherorte

- Standard Windows: `%APPDATA%\NetGrid\Decks`
- Konfigurierbar: `NETGRID_DECK_LIBRARY_PATH` hat Vorrang vor den Standardorten.
  Der Wert wird mit den nativen Pfadregeln des laufenden Betriebssystems
  normalisiert und absolut aufgelöst; relative Pfade beziehen sich auf das
  Arbeitsverzeichnis des Prozesses. Windows-Pfade werden unter Linux nicht
  als Windows-Speicherorte interpretiert.
- Fallback außerhalb Windows: lokaler Benutzer-Datenordner beziehungsweise `~/.netgrid/decks`

Jedes Deck wird als eigene JSON-Datei gespeichert. Der Dateiname basiert auf der lokalen `deckId`.

## Abgrenzung

- Versionierte Vorlagen, Demo-Decks und Standardsnapshots bleiben unter `data/decks/`.
- Match-Snapshots und private Matchdaten bleiben in der Multiplayer-SQLite-Datenbank.
- Die Datei-Deckbibliothek enthält bearbeitbare persönliche Decks, nicht den autoritativen Matchzustand.
- Beim Matchstart validiert NETGRID das gespeicherte Deck erneut und friert daraus einen unveränderlichen Snapshot für das Match ein.

## Produktverhalten

- `Speichern` validiert und ersetzt genau das gewählte Deck. `Löschen` ist
  eine eigene Operation für genau eine Deck-ID. Die Route prüft die Identität
  einer vorhandenen Datei vor dem Ersetzen oder Löschen.
- Schreibvorgänge für dieselbe Datei werden prozessübergreifend serialisiert.
  Eine gültige Datei wird durch atomare Umbenennung ihrer vollständig
  geschriebenen Nachfolgerin ersetzt. Andere Decks und fremde Dateien im
  Ordner bleiben beim Speichern unberührt.
- Ungespeicherte Änderungen bleiben sichtbar.
- Ein lokales Deck mit ungespeicherten Änderungen wird vor dem Matchstart blockiert, bis es gespeichert wurde.
- Importierte und kopierte Decks werden ebenfalls in der Datei-Deckbibliothek abgelegt.
- Die Deckauswahl beim Matchstart und Beitritt gruppiert Standarddecks und
  eigene Decks unter getrennten, einzeln einklappbaren Überschriften. Ein
  Stapel- beziehungsweise Personensymbol kennzeichnet den Decktyp vor dem
  Namen; die Einträge zeigen als Text nur den Decknamen. Die zufällige
  Standarddeckauswahl trägt ein Würfelsymbol. Das Ein-/Ausklappen ändert
  die Deckwahl nicht. Die Auswahl ist auch per
  Tastatur bedienbar und schließt bei Escape oder Verlassen des Felds.
