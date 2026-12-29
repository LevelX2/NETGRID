# Deck-Editor in Firefox prüfen

Diese Anleitung gilt für Liste und Tisch in Constructed und Sealed.
Den [Bedienvertrag](../architecture/ui/ui-structure-guide.md#deckeditorlayout)
und die [Testregeln](testing.md) zugrunde legen. Für Änderungen an der
gemeinsamen Oberfläche in beiden Modi prüfen. Bei einer Änderung an einem
einzelnen Ablauf die betroffenen Schritte und den Rückweg prüfen.

[Vorbereitung](#vorbereitung) · [Liste und Tisch](#liste-und-tisch) ·
[Constructed](#constructed) · [Sealed](#sealed) ·
[Darstellung und Nachweise](#darstellung-und-nachweise)

## Vorbereitung

Mit den regulären Kartenbildern und der zum Lockfile passenden
Playwright-Firefox-Version arbeiten. Für die manuelle Prüfung bietet der
[Deckwahltest](../../tests/e2e/deck-match-selection.spec.ts) einen Einstieg
über eine isolierte Instanz mit freien Loopback-Ports, eigener SQLite-Datei
und synthetischem Konto. Firefox [stumm lassen](testing.md#ton-bei-browserprüfungen).
Keine persönlichen Profile, echten Konten oder produktiven Spielstände verwenden.

```sh
corepack pnpm e2e tests/e2e/deck-match-selection.spec.ts --project firefox --debug
```

Im Playwright-Inspector nach der Anmeldung bis zum ersten abgeschlossenen
`openMatchStart` gehen und dort pausieren. Die folgenden Schritte im
geöffneten Browser ausführen. Für eine zweite Person die Einladungsfolge
aus [menu-logout.spec.ts](../../tests/e2e/menu-logout.spec.ts) in einem
separaten Browserkontext verwenden. Am Ende den Debug-Lauf beenden.
Der Starter räumt seine temporäre Instanz auf.

## Liste und Tisch

1. **Suchen und sortieren.** Mit geschlossenen Optionen nach einem Titel
   oder Typ suchen. Bei einem Korp-Deck unter „Filter“ ICE wählen und unter
   „Ansicht“ auf- und absteigend nach Kosten sortieren. Prüfen, ob Suche,
   Filter und Reihenfolge nach dem Schließen der Optionen und beim Wechsel
   zwischen Liste und Tisch erhalten bleiben.
2. **Mengen und Stapel.** In beiden Ansichten Karten mit Plus, Minus und
   Tastatur hinzufügen und entfernen. Eine Karte zwischen Stapeln verschieben.
   Die beiden Stapelzähler ändern sich um je eins, die Decksumme bleibt
   gleich. Einen benannten und einen leeren Stapel einbeziehen.
3. **Aufteilung.** Oberhalb von 1180 CSS-Pixeln den Trenner ziehen, während
   des Ziehens mit Escape abbrechen und anschließend per Pfeiltasten ändern.
   Nur die abgeschlossene Änderung bleibt beim erneuten Öffnen erhalten.
   Karten und Auswahl bleiben unverändert. Bei 1180 Pixeln und darunter
   stehen die Bereiche ohne Trenner untereinander. Erneut verbreitern und
   die gespeicherte Aufteilung prüfen.
4. **Kartendetails.** Bei kleinen und überlappenden Karten Setsymbol,
   Kosten und Mengenanzeige kontrollieren. Die Vorschau per Maus, Fokus
   und Touch öffnen. Auch am unteren Rand muss die Karte lesbar bleiben.
5. **Ungespeicherte Eingaben.** Einen Namen ändern und den Bereich wechseln.
   „Hier bleiben“ erhält Eingaben und Ansicht, „Verwerfen“ zeigt bei Rückkehr
   den gespeicherten Stand, „Speichern und wechseln“ den neuen Namen.
   Im isolierten Test für genau einen eigenen PUT-Speicheraufruf eine
   HTTP-Antwort mit Status 503 simulieren. Name, Filter, Ansicht und Entwurf
   müssen offen bleiben. Anschließend wieder regulär speichern.

## Constructed

Für die Zuordnung der ausgewählten Listen zur Partie gilt
[Constructed](../architecture/deck-modes/constructed/constructed.md).

- Am Matchstart ein Standarddeck direkt auf dem Tisch öffnen. Die Anordnung
  ändern und ohne Kopie verlassen. Das Standarddeck bleibt unverändert.
  Erneut öffnen und „Als eigenes Deck kopieren“ wählen. Nun muss eine
  unabhängige, bearbeitbare Kopie mit der gewählten Anordnung erscheinen.
- Unter „Meine Decks“ einen persönlichen Entwurf anlegen, speichern und
  erneut öffnen. Auch ein unvollständiges Deck bleibt bearbeitbar. Bei einem
  Versionskonflikt im zweiten Fenster darf die ältere Version den neueren
  Stand nicht überschreiben. Für Kontolimits und Schreibrechte gilt der
  [Bedienvertrag im Deckeditor](account-alpha-operations.md#bedienvertrag-im-deckeditor).
- Nach einem Besuch im Sealed-Editor vom Constructed-Start aus erst ein
  Standarddeck und dann ein persönliches Deck direkt öffnen. Jeweils muss
  das angeforderte Deck erscheinen. Die bisherige Matchauswahl kontrollieren.

## Sealed

Der [Sealed-Spielmodus](../architecture/deck-modes/sealed/sealed.md)
beschreibt Poolbindung, Bauzeiten und die Voraussetzungen für den Start.
Für die Prüfung zusätzlich die [Bereichswechsel und Statusleiste](../architecture/ui/ui-structure-guide.md#persönliche-und-sealed-editorbereiche)
berücksichtigen.

### Vorbereitung und Bauuhr

1. Über „Spiel → Sealed → Neues Spiel“ gegen den Computer als Runner beginnen.
   Beide Uhren sind anfangs aus. Korp-Bot wählen und Bauzeit aktivieren.
   „Boostermischung prüfen“ aufrufen, Details öffnen und schließen. Nach
   einer Mengenänderung muss vor der Zuteilung erneut geprüft werden.
2. Vor dem Beginn „Deckbaustatus aktualisieren“ und „Baubeginn bestätigen“
   auf Lesbarkeit und Überdeckung prüfen. Erst nach Bestätigung erscheinen
   eigener Pool und Bauuhr. Zu „Meine Decks“ wechseln und zurückkehren.
   Die Serverfrist bleibt gleich und es entsteht keine zweite Zuteilung.
3. Asynchron einladen und vor der Annahme ohne Bauuhr bauen. Im zweiten
   Kontext den Code unter „Einladung annehmen“ ansehen und erst danach
   zusagen. Mit beiden Konten über „Vorbereitung fortsetzen“ öffnen.
   Bei einer synchronen Einladung müssen beide Pools bis zur zweiten
   Bestätigung des Baubeginns verborgen bleiben.
4. Für den Abbruch eine eigene Vorbereitung mit offener Erstregistrierung
   verwenden. Ein einzelner Abbruchwunsch erhält die gemeinsame Vorbereitung.
   Erst die zweite Zustimmung beendet sie.

### Wechsel, Status und Bestand

- Ohne vorhandene Vorbereitung den Weg zur Einrichtung prüfen. Navigation
  allein erzeugt keinen Pool. Die Prüfung ungespeicherter Eingaben in beide
  Richtungen und zwischen zwei Vorbereitungen wiederholen. Auswahl, Filter
  und Ansicht bleiben je Pool getrennt. „Meine Spiele“ und Kontowechsel
  prüfen. Das andere Konto darf den bisherigen privaten Pool nicht sehen.
- Die eingeklappte Steuerung zeigt Seite, Fortschritt, gegebenenfalls
  Bauzeit und bei der Korp Agendapunkte. Per Klick und Tastatur öffnen.
  Pool, Phase, Deckname, Bereichswechsel und Aktionen müssen gemeinsam
  erreichbar sein. Einklappen erhält ungespeicherte Karten und Filter.
- Nur eigene Karten bis zur zugeteilten Menge hinzufügen. Herkunft aus
  Booster oder Vital-Paket in Vorschau und Tooltip prüfen. Bei zwei Kopien
  nach dem ersten Hinzufügen „1/2“ kontrollieren. Die letzte Kopie verbauen.
  Der Titel verschwindet. „Nur verfügbare Karten“ ausschalten und die
  schraffierte Null kontrollieren. Eine weitere Kopie ist gesperrt. Eine
  Karte zurücklegen und prüfen, ob der Titel wieder verfügbar ist.

### Registrierung und Spielstart

- Einen Entwurf mit einer Runner-Karte und ein unvollständiges Korp-Deck
  speichern. Es gibt genau eine Registrierungstaste. Fehlende Karten und
  Agendapunkte erscheinen direkt daneben. Auswahl für den Fristablauf,
  sofortige Registrierung und persönliche Kopie einzeln prüfen.
- Ein legales Runner-Deck mit 45 Karten und ein legales Korp-Deck mit
  45 Karten und mindestens 18 Agendapunkten speichern und registrieren.
  Es entsteht keine automatische persönliche Kopie. Die Registrierung
  lässt sich nur zurücknehmen, solange die Bauphase das erlaubt.
- Vor der Registrierung die Version in einem zweiten Fenster ändern.
  Speichern und Registrieren des alten Stands müssen einen sichtbaren
  Versionskonflikt auslösen. Eingaben bleiben erhalten. Nach bewusstem
  Abgleich erneut versuchen und dieselbe Serverfrist prüfen.
- Die Starttaste im Solo und mit zwei Konten bei gültigen Registrierungen
  kontrollieren. Ein anderer ungespeicherter persönlicher Entwurf darf den
  Start nicht verhindern. Zugangs- und Kapazitätsgrenzen bleiben wirksam.
  Für diese Prüfung genügt die Startbereitschaft.
- Bei einer Serie mit Seitenwechsel und vereinbartem Umbau nur die nächste
  eigene Seite ändern. Feste Decks und die Deckstände einer laufenden
  Partie bleiben für den Umbau gesperrt.

## Darstellung und Nachweise

Die betroffenen Ansichten über die Optionen auf Deutsch, Englisch und
Französisch prüfen. Im Firefox-Modus für responsives Design **1440×900**,
**1280×720** und **390×844** CSS-Pixel einstellen und über
`window.innerWidth` und `innerHeight` kontrollieren.

- In Liste und Tisch bis zu den letzten Karten und zurück scrollen. Mit Tab
  und Umschalt+Tab navigieren. Navigation, Statusleiste und fokussierte
  Felder dürfen sich auch bei umgebrochener Navigation und langen Texten
  nicht verdecken. Mengenregler müssen erreichbar bleiben.
- Für Sealed die Warteansicht, die lange gescrollte Kartenliste und den
  registrierten Stand auch im Tisch prüfen. Bei 1440 und 1280 Pixeln muss
  der Deckbau nach Freigabe im ersten sichtbaren Bereich beginnen. Nach der
  Rückkehr müssen Constructed-Liste und Tisch unverändert bedienbar sein.
- Je geprüfter Ansicht einen tatsächlichen Screenshot sichern, zum Beispiel
  `{Modus}-{vorher|nachher}-{Sprache}-{Breite}x{Höhe}-{Klickweg}.png`.
  Den beobachteten Ablauf und verbleibende Abweichungen festhalten.

## Gezielte automatisierte Begleitprüfung

Nur die jeweils betroffenen Prüfungen auswählen. Die folgenden Befehle
gruppieren gemeinsame Editorfunktionen, Sealed und die serverseitige
Versions- und Fristprüfung.

```sh
corepack pnpm --filter @netgrid/web exec vitest run features/decks/deck-workspace-switch.test.ts features/decks/standard-deck-table-navigation.test.ts features/decks/account-deck-writes.test.ts features/decks/deck-library-search.test.tsx
corepack pnpm e2e tests/e2e/deck-editor-selection.spec.ts --project firefox -g "keeps sorting|resizes the table"
corepack pnpm --filter @netgrid/web exec vitest run features/decks/sealed-editor-layout.test.tsx features/decks/sealed-restbestand-ui.test.tsx features/match-start/sealed-ui.test.tsx features/match-start/sealed-play.test.tsx features/match-start/sealed-series.test.tsx features/match-start/sealed-pvp.test.tsx
corepack pnpm --filter @netgrid/server exec vitest run src/sealed-sessions.test.ts -t 'allows independent variants|rejects foreign drafts|withholds both pools|invalid chosen drafts'
node scripts/check-web-i18n.mjs
```

Die vollständige Web-Typprüfung läuft gemäß den
[Testregeln](testing.md#typescript-prüfungen) auf GitHub.
Automatisierte Ergebnisse allein belegen weder Überlappungsfreiheit noch
die reale Bedienung mit Tastatur und Touch.
