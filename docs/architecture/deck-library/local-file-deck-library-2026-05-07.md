# Lokale Datei-Deckbibliothek

Stand: 2026-12-14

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

- Ein Einzelspiel gegen den Computer mit expliziter Deckwahl verwendet genau die
  beiden sichtbaren Runner-/Korp-Deckfelder für das Spiel, unabhängig von der
  menschlichen Seite. `features/match-start/deck-selection-payload.ts` bindet
  dieselben validierten Snapshots an beide Teilnehmer. Eine zusätzliche,
  eingeklappte Computer-Deckwahl beeinflusst diesen Einzelspielstart nicht.
- Bei Mensch gegen Computer gilt standardmäßig „Gleiche Decks wie du“. Ein bisheriges
  `selected` ohne eigenes `aiDecks`-Paar gilt ebenfalls als gemeinsame Auswahl.
  Beide Seiten verwenden beim Seitenwechsel dieselben gebundenen Snapshots.
  Die Deckfelder und die Startprüfung verlangen dafür technische Bot-Spielbarkeit (`aiPlayable`) auf
  beiden Seiten.
- „Explizit gewählte Computer-Decks“ legt beim ersten Auswählen eine getrennte
  Kopie der beiden Deckreferenzen an. Gastprofil und Konto speichern das
  Computer-Deckpaar unabhängig von den Beitrittsfeldern. Bei Serien stehen seine
  Felder direkt unter den eigenen Decks. Eine fehlende oder ungültige Seite
  eines angelegten Paars blockiert den Start mit diesem Paar.
  Feste und zufällige Computer-Deckwahl, Computersimulationen und menschliche
  Testkonstellationen bleiben eigene Auswahlen.
- Eine konkrete Deckwahl wird nach einem Lade-, Kartenpool- oder
  Verfügbarkeitsproblem nicht durch ein anderes persönliches oder ein
  Standarddeck ersetzt. Das Feld bleibt unaufgelöst und der Start bricht mit
  einer sichtbaren Meldung ab. Das gilt auch beim Wiederherstellen einer
  ungültigen gespeicherten Auswahl. Die normale Initialauswahl ohne vorherige
  Wahl und die ausdrücklich gewählte Zufallsauswahl bleiben möglich.
- Account-Startpräferenzen prüfen persönliche Deckreferenzen anhand eines
  aktuell validierten Snapshots. Ein gespeicherter älterer
  `validationStatus` allein verwirft weder ein inzwischen gültiges Deck noch
  erlaubt er einen inzwischen ungültigen Entwurf.
- `deck-slot-selection.test.ts`, `deck-slot-display.test.tsx` und
  `deck-selection-payload.test.ts` prüfen Auswahlbindung und fehlende Decks.
  `tests/specs/personal-deck-selection.native.test.ts` führt persönliche
  Account-Snapshots über die Teilnehmer-/Seitenzuordnung bis in den nativen
  Engine-Start, jeweils mit Mensch als Runner und als Korp.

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
  eigene Decks unter getrennten, einzeln einklappbaren Überschriften.
  Stapel und Person kennzeichnen die Gruppen. Vor jedem Decknamen steht
  das individuelle Decksymbol. Die zufällige
  Standarddeckauswahl trägt ein Würfelsymbol. Das Ein-/Ausklappen ändert
  die Deckwahl nicht. Die Auswahl ist auch per
  Tastatur bedienbar und schließt bei Escape oder Verlassen des Felds.

## Decksymbole

Jedes aktive Standarddeck hat über seine `standardDeckId` genau ein eigenes
Motiv in `packages/shared/src/deck-icons.ts`. Die Deckversion spielt dabei
keine Rolle. Bei neuen Zuordnungen auch die Lucide-Komponente in
`DeckIcon.tsx` und die Motivnamen in DE, EN und FR ergänzen. Das Web nutzt
dieselben Symbole in Auswahl, Editor und Spielerleisten.

Neue eigene Decks und Kopien erhalten ein zufälliges Symbol. Bei vorhandenen
Decks ohne Auswahl bestimmt die Deck-ID dauerhaft den Vorschlag. Die Galerie
in Listen- und Tischansicht übernimmt Änderungen in den Entwurf. Speichern
schreibt `iconId` in das lokale Deck oder das Kontodeck. JSON-Export und
Import erhalten die Wahl. Nur bekannte Motiv-IDs sind gültig.

Die private Momentaufnahme hält die Auswahl beim Start fest. Da das Motiv
ein Standarddeck verraten kann, enthält `ApiSidePayload.deckIcons` nur die
für den Empfänger sichtbaren Seiten. Jeder Spieler erhält sein eigenes
Symbol. Für ein menschliches Gegenüber fehlen Symbol, Deckname und
Standarddeck-ID. Bei einem Computergegner entscheidet die
[Startoption](../ui/options-defaults.md#ki-bei-spielstart) gemeinsam über
das Symbol, `deckMetadata.opponent.deckName` und `aiOpponentStandardDeckId`.
Bei Computer gegen Computer bleiben beide gespielten Decks sichtbar.

Die Projektion in `buildSidePayload` gilt auch bei Wiederverbindung.
Bei einem Seitenwechsel folgt das Symbol dem zugewiesenen Deck, das Porträt
der Person. Die Symbolwahl fließt weder in `deckHash` noch in den
Engine-Zustand ein.

## Bearbeitungsstände im Browser

Der Deckeditor merkt sich das zuletzt geöffnete eigene Deck im Browser,
getrennt nach Gast und Account. Die ausdrückliche Auswahl „Kein Deck
ausgewählt“ bleibt auch nach dem Neuladen erhalten. Nur ohne gespeicherte
Auswahl öffnet der erste erfolgreiche Bibliotheksabruf das erste Deck.
Ist ein zuvor gewähltes Deck nicht mehr vorhanden, bleibt die Auswahl leer.
Ladefehler überschreiben die gespeicherte Auswahl nicht. Die Auswahl im
Deckeditor ist unabhängig von den Deckfeldern für den Spielstart.

Die gespeicherte Basis eines persönlichen Decks und sein laufender Entwurf
sind getrennte Zustände. Eine Speicherantwort verändert ausschließlich das
betroffene Deck. Andere offene Entwürfe bleiben erhalten, auch beim Anlegen,
Kopieren, Importieren oder Löschen eines Decks.

`features/decks/account-deck-writes.ts` führt Account-Schreibaufträge in
Reihenfolge aus und verwendet dabei die zuletzt bestätigte Deckversion.
Der erste erfolgreiche Bibliotheksabruf muss abgeschlossen sein, bevor
Schreibvorgänge zugelassen werden. Während des Ladens oder nach einem
Ladefehler bleiben die entsprechenden Schaltflächen gesperrt. So kann eine
verspätete initiale Liste kein inzwischen angelegtes Deck ersetzen.
Der gespeicherte Fingerprint wird nach erfolgreicher Antwort aktualisiert.
Der sichtbare Entwurf wird nur ersetzt, wenn sein Fingerprint noch dem
eingereichten Stand entspricht. Während des Speicherns entstandene Änderungen
bleiben damit sichtbar und ungespeichert. Normales Speichern ändert die
aktuelle Deckauswahl nicht.

Jeder Auftrag gehört zum Accountkontext, in dem er begonnen wurde. Nach einem
Kontextwechsel dürfen ausstehende Antworten weder die neue Bibliothek noch
deren Meldungen oder Ladezustand verändern; noch nicht begonnene Aufträge des
alten Kontexts werden nicht mehr gesendet. Ein fehlgeschlagener aktueller
Speicherauftrag zeigt eine Fehlermeldung und erhält den Entwurf. Nachfolgende
ausdrückliche Aufträge bleiben ausführbar.
