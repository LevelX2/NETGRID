# Sealed-Deckeditor in Firefox prüfen

Der [Projektstand](../architecture/deck-library/sealed-mvp.md) beschreibt
die erwartete Funktion. Hier geht es um direkt beobachtbare Bedienung,
Überlappungen und Tastaturfokus. Die zur Änderung passenden Schritte wählen.
Keine echten Konten oder produktiven Spielstände verwenden.

## Isolierte Firefox-Instanz

Verwende den zu prüfenden Checkout mit vollständigen
regulären lokalen Kartenassets und installierter, zum Lockfile passender
Playwright-Firefox-Version. Der vorhandene E2E-Starter wählt freie Loopback-Ports,
legt ein eigenes Runtime-/SQLite-Verzeichnis an, bootstrappt ein ausschließlich
synthetisches Testkonto und nutzt standardmäßig stummen Firefox (siehe
[Testing](testing.md#ton-bei-browserprüfungen)). Keine bestehenden Konten oder
Speicherpfade angeben. Für die manuelle Abnahme kann der bestehende fokussierte
Deckwahl-Test als interaktiver Einstieg benutzt werden:

```sh
corepack pnpm e2e tests/e2e/deck-match-selection.spec.ts --project firefox --debug
```

Im Inspector schrittweise bis zur geladenen Spielstartansicht nach der
synthetischen Anmeldung (`openMatchStart`) gehen und pausieren. Die folgenden
Klickwege im geöffneten Browser ausführen; nicht den restlichen ursprünglichen
Deckwahltest als Sealed-Abnahme werten. Nach manueller Abnahme den Debug-Lauf
beenden. Der Starter räumt ausschließlich seine temporäre Instanz auf.
Für eine zweite synthetische Person in einem separaten Browserkontext die
bestehende Testeinladungsfolge aus `tests/e2e/menu-logout.spec.ts` verwenden;
keine produktiven Zugangsdaten übernehmen. Die App-Sprache über Optionen
auf DE, EN und FR setzen.

## Klickwege und Nachweise

1. **Wartephase und synchroner Bau**
   Spiel → Sealed → Neues Spiel → Mensch gegen Computer wählen. Der Start
   ist zunächst ohne Uhr. Als Runner den Korp-Bot wählen, Bauzeit aktivieren,
   „Boostermischung prüfen“ wählen, Details auf- und zuklappen. Nach
   Mengenänderung muss vor der Zuteilung erneut geprüft werden.
   Vorbereitung erzeugen. Vor Baubeginn die Seite mit „Deckbaustatus aktualisieren“
   und „Baubeginn bestätigen“ erfassen; beide Aktionen vollständig lesbar und
   ohne Überdeckung. Beginn bestätigen; eigener Pool und Bauuhr erscheinen.
   Die Uhr/Serverfrist beim Wechsel zu Meine Decks und Rückkehr vergleichen.
   Keine zweite Zuteilung oder zweite Vorbereitung durch bloßen Moduswechsel.
2. **Auswahl und Schutz:** persönliches Deck erstellen, Namen ändern. Sealed
   öffnen, „Hier bleiben“ prüfen (Name/Ansicht bleiben), „Verwerfen“ prüfen
   (gespeicherte Version), danach „Speichern und wechseln“ prüfen (neuer Name
   nach Rückkehr). Für die fehlgeschlagene Speicherung lokal mit der
   Browser-Testinterception eine einmalige 503 auf den konkreten eigenen
   PUT-Speicherrequest antworten lassen, keine dauerhafte Netzwerkblockade:
   Namenseingabe, Filter, gewählte Liste/Tisch und Kontext bleiben erhalten.
   Dieselben Schritte für einen Sealed-Entwurf in Richtung Meine Decks und
   eines zweiten gespeicherten Pools wiederholen. Die Pools besitzen getrennte
   Auswahl/Filter/Ansicht. Im Constructed-Startdialog ein Standarddeck direkt
   im Tisch ansehen, danach ein persönliches Deck direkt öffnen: jeweils
   angefordertes Deck, nicht der zuvor aktive Pool. Ohne vorhandene Sealed-
   Vorbereitung führt der klare Vorbereitungsweg zur Einrichtung, ohne eine
   neue Zuteilung durch die Navigation. Meine Spiele und Kontowechsel prüfen;
   der alte Pool darf nicht erscheinen.
3. **Status und Mengen:** In Liste und Tisch je eine Karte auswählen, über
   Plus/Minus und per Tastatur die Menge ändern. Keine Menge größer als
   Besitz, keine fremden Karten; Herkunft in Detailvorschau und Kartentooltip
   mit Fokus sowie Touch prüfen. Beim Scrollen bleibt die eingeklappte
   Leiste mit Seite, Bauzeit und Fortschritt, bei Corp auch Agenda, sichtbar.
   Mit Klick und Tastatur öffnen. Pool, Phase, Deckname, Bereichswechsel
   und Aktionen müssen gemeinsam im Rahmen erreichbar sein. Wieder schließen
   und prüfen, dass ungespeicherte Karten, Filter und Auswahl erhalten
   bleiben. Asynchronen Pool ohne Bauuhr prüfen. Bei Seitenwechsel den
   erlaubten Umbau der nächsten Seite prüfen. Ein festgeschriebener
   Deckstand für die laufende Partie bleibt unveränderlich.
4. **Registrierung:** Entwurf mit einer Runner-Karte und unvollständiges
   Corp-Deck speichern. Steuerung aufklappen und genau eine Registrierung
   prüfen. Fehlende Karten und Agendapunkte stehen unmittelbar neben der
   Registrierung. Auswahl für Fristablauf getrennt
   von Registrierung und persönlicher Kopie prüfen. Bei legalem Runner-Deck
   mit 45 Karten und legalem Corp-Deck (45 Karten / mindestens 18 Punkte)
   jeweils speichern und die Registrierung aufrufen; keine zweite
   Registrierungstaste oder stillschweigende persönliche Kopie. Unregister
   nur solange die serverseitige Bauphase dies erlaubt; eingefrorene/aktive
   Partie nicht editierbar. Version in zweitem Testfenster ändern und alte
   Version speichern/registrieren: Versionkonflikt sichtbar; Eingaben bleiben,
   nach bewusstem Abgleich erneut versuchen. Nach Rückkehr dieselbe Serverfrist.
   Solo- und PvP-Starttaste bei gültigen registrierten Decks und sonstigen
   Voraussetzungen prüfen, auch bei einem anderen ungespeicherten persönlichen
   Deck; reale Zugangs-/Kapazitätssperren dürfen weiter greifen. Nur Bereitschaft
   und Startgates prüfen; keine komplette Partie spielen.
5. **Bibliothek und Tisch**
   Mit geschlossenen Optionen nach einem Begriff suchen, unter „Filter“
   ICE auswählen und unter „Ansicht“ nach Kosten sortieren. Den letzten
   Bestand eines Titels verbauen, die schraffierte Null durch Ausschalten
   von „Nur verfügbare Karten“ sichtbar machen und eine Kopie zurücklegen.
   Stapelmengen, Setsymbol und Vorschau nahe dem unteren Fensterrand prüfen.
   Den Trenner im persönlichen und im Sealed-Tisch ziehen, mit Escape
   abbrechen und mit Pfeiltasten verschieben. Oberhalb von 1180 CSS-Pixeln
   bleiben Karten und Auswahl erhalten, bei 1180 und darunter entfällt der
   Trenner. Erneut verbreitern und die gespeicherte Aufteilung prüfen.
6. **Einladung und Fortsetzung**
   Asynchron einladen, vor der Annahme bauen, im zweiten Kontext den Code
   unter „Einladung annehmen“ ansehen und erst danach zusagen. Mit beiden
   Konten über „Vorbereitung fortsetzen“ öffnen. Bei synchronem Deckbau
   müssen beide Pools bis zum zweiten bestätigten Baubeginn verborgen sein.
   Prüfen, dass ein einzelner Abbruchwunsch die gemeinsame Vorbereitung
   erhält und die zweite Bestätigung sie beendet.

Für die drei Originalansichten (Warten, lange gescrollte Kartenliste,
registrierter Stand) und die entsprechende Tischansicht je Sprache bei
**1440×900**, **1280×720** und **390×844 CSS-Pixel** prüfen. Größe im Firefox
Responsive Design Mode setzen und mit `window.innerWidth`/`innerHeight`
bestätigen. Je Ansicht einen tatsächlichen Screenshot speichern, mit
`Sealed-{vorher|nachher}-{Sprache}-{Breite}x{Höhe}-{Klickweg}.png` beschriften.
Bei 1440/1280 muss bei geöffneter Bauphase der Deckbau im ersten sichtbaren
Bereich beginnen. Navigation, Statusleiste und darunter fokussiertes
Bedienelement dürfen sich nicht verdecken; bis zu unteren Karten scrollen,
Tab/Shift-Tab verwenden, lange Beschriftungen, Bildschirmbreite und
Mengentasten kontrollieren. Die normale Constructed-Liste und der Tisch
müssen nach der Rückkehr unverändert nutzbar bleiben.

## Gezielte automatisierte Begleitprüfung

```sh
corepack pnpm --filter @netgrid/web exec vitest run features/decks/deck-workspace-switch.test.ts features/decks/standard-deck-table-navigation.test.ts features/decks/account-deck-writes.test.ts features/decks/sealed-editor-layout.test.tsx features/decks/deck-library-search.test.tsx features/match-start/sealed-ui.test.tsx features/match-start/sealed-play.test.tsx features/match-start/sealed-series.test.tsx features/match-start/sealed-pvp.test.tsx
corepack pnpm --filter @netgrid/server exec vitest run src/sealed-sessions.test.ts -t 'allows independent variants|rejects foreign drafts|withholds both pools|invalid chosen drafts'
node scripts/check-web-i18n.mjs
```

Die vollständige Web-Typprüfung läuft gemäß den
[Testregeln](testing.md#typescript-prüfungen) auf GitHub.

Erst tatsächliche Browserbeobachtung und gespeicherte Bilder schließen die
visuelle Abnahme ab; ein grüner automatisierter Begleitlauf ersetzt sie nicht.
