# Sealed-Deckeditor: sichtbare lokale Abnahme S6

Die Komponententests prüfen Status, Mengen, zulässige Aktionen und eigene
Deckdaten, aber keine tatsächliche Überlappungsfreiheit. Die nachfolgenden
Schritte sind die visuelle und interaktive Gegenprüfung nach Integration von
S6. Keine echten Konten oder produktiven Spielstände verwenden.

## Isolierte Firefox-Instanz

Verwende einen Checkout der S6-Basis mit angewendetem S6-Patch, vollständigen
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
Deckwahltest als S6-Abnahme werten. Nach manueller Abnahme den Debug-Lauf
beenden. Der Starter räumt ausschließlich seine temporäre Instanz auf.
Für eine zweite synthetische Person in einem separaten Browserkontext die
bestehende Testeinladungsfolge aus `tests/e2e/menu-logout.spec.ts` verwenden;
keine produktiven Zugangsdaten übernehmen. Die App-Sprache über Optionen
auf DE, EN und FR setzen.

## Klickwege und Nachweise

1. **Wartephase und synchroner Bau:** Spiel → Sealed → Solo, synchron,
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
   und prüfen, dass ungespeicherte Karten, Filter und Bot-Auswahl erhalten
   bleiben. Asynchronen Pool ohne Bauuhr prüfen. Serie/Seitenwechsel in der erlaubten
   Zwischenbauphase prüfen; feste/frozen Runde bleibt nicht editierbar.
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

Für die drei Originalansichten (Warten, lange gescrollte Kartenliste,
registrierter Stand) und die entsprechende Tischansicht je Sprache bei
**1440×900**, **1280×720** und **390×844 CSS-Pixel** prüfen. Größe im Firefox
Responsive Design Mode setzen und mit `window.innerWidth`/`innerHeight`
bestätigen. Je Ansicht einen tatsächlichen Screenshot speichern, mit
`S6-{vorher|nachher}-{Sprache}-{Breite}x{Höhe}-{Klickweg}.png` beschriften.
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
