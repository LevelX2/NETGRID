# Computer, Bots und Deckstrategie in Firefox prüfen

Die [Begriffe für Computerspieler](../localization/translatable-ui.md#computer-player-terminology)
gelten von der Auswahl bis zum Replay. Die [Bewertung je Siegweg](../deck-library/first-blood/deckauswahl.md)
ist unabhängig von der technischen Spielbarkeit.

## Sichtprüfung

Nach den [Testregeln](../../runbooks/testing.md) mit isolierten Testdaten
und stummgeschaltetem Firefox arbeiten. Je einen frischen Browserkontext
für Deutsch, Englisch und Französisch bei 360 und 1280 Pixeln in beiden
Farbschemata verwenden. Fokus, Umbrüche, Tooltips und Seitenbreite prüfen.
Kartenbereiche mit eigenem Scrollen getrennt von der Seitenbreite beurteilen.

| Ansicht | Prüfpunkte |
| --- | --- |
| Start und Lobby | Alle drei Modi, feste und zufällige Seite, Seitenwechsel, Computer A/B, Oldboy als Standard und Maestro mit Versionsangabe. Auswahl, Zusammenfassung und Spielefilter müssen zusammenpassen. |
| Deckauswahl | Standarddeck in Auswahl und Hinweis gleich übersetzt, eigener Deckname unverändert. Kein Profilabruf für menschliche Plätze oder verdeckte Zufallsdecks. Keine Metadaten über Meldung, Leiste, Tooltip, Partiedetails, Wiederaufnahme oder Revanche offenlegen. |
| Strategie | Bei Alpha / 14 Mantis für Faked Hit „Ungeprüft“ direkt anzeigen. Nur das aufklappbare Detail beschreibt den vorbereiteten Abschluss. Mit Enter und Leertaste bedienen, Auswahl mit Escape schließen. |
| Gegenproben | Mit kontrollierten Antworten alle vier Stufen und mehrere Wege zusammen anzeigen. Die Beschriftung trägt die Aussage auch ohne Farbe. Bei Abruffehler keine Einstufung anzeigen. Nach einem Bot- oder Deckwechsel darf eine alte Antwort die neue Auswahl nicht überschreiben. |
| Sealed | Einzelspiel und Einladung, beide Seiten und Seitenwechsel. Der Deckbau-Bot verwendet seinen eigenen Pool. Der Spielbot spielt anschließend das Deck. Hilfen auch mit der Tastatur öffnen. |
| Partie | Beide Seiten und Simulation aus Korp-Sicht. Eigene Anrede, Artikel, Besitz, Status, Aktionshinweise, Pause, Einzelschritt und Abbruch prüfen. |
| Listen und Replay | Ergebnis, Meine Spiele, öffentliche Partien, historische Namen, Serien und Statistikfilter nach Spielart prüfen. Botähnliche Kontonamen unverändert lassen. Perspektive im Replay wechseln und die Hash-Anzeige prüfen. |
| Optionen und Hilfe | Tempo, Entscheidungsprotokoll, Administration, Diagnose und Unterbrechungen einbeziehen. Kartennamen und Untertypen mit KI, AI oder IA in Katalog und Editor erhalten. |

## Referenzbilder

Die [Screenshots](../../screenshots/) zeigen echte Spielsituationen ohne
eingespielte Strategieantworten. Für die Anleitungen beim Austausch
Dateinamen erhalten und die Bildbeschreibungen mitprüfen.

- `de-setup.jpg`, `en-setup.jpg`, `fr-setup.jpg` zeigen den Runner gegen den Computer.
- `en-private.jpg` zeigt den Zugang zur privaten Lobby.
- `en-strategy.jpg` zeigt den geöffneten Nachweis für Alpha / 14 Mantis.
- `de-ai.jpg`, `en-ai.jpg`, `fr-ai.jpg` zeigen eine angehaltene Simulation mit Oldboy und dem Runner-Bot.
- `en-replay.jpg` zeigt ein Replay aus der Runner-Perspektive.

Runner-, Korp-, Editor- und Telefonbilder bei Änderungen sichtbarer
Bezeichnungen ebenfalls vergleichen. Für die lokale Abnahme je Aufnahme
Sprache, Ansicht, Auflösung, Farbschema und SHA-256 im Prüfbericht erfassen.
