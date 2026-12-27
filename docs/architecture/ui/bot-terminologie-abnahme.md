# Bot-Terminologie und Deckstrategie · lokale Sichtabnahme

Aktueller Prüfauftrag: DE, EN und FR, stummer isolierter Firefox, 360 und
1280 Pixel Breite, helles und dunkles Farbschema. Die Browserprüfung und
echte aktualisierte Screenshots stehen im Dot-Cloud-Arbeitsstand offen:
Firefox ist dort nicht verfügbar. Kein Chromium-Ersatz, keine gerenderte
Attrappe, keine Bildänderung als vermeintlicher Sichtnachweis. Der frühere
Repo-Starter scheiterte zudem vor der Testausführung an der `tsx`-Unix-IPC
(`listen EPERM`). Nicht wiederholen, bis die lokale Umgebung den wirklichen
Firefox-Starter bereitstellt. Keine produktiven Konten oder Spieldaten.

## Lokale Vorbereitung

- Den geprüften Terminologiepatch auf die bestätigte Basis mit bereits
  einmal angewandter Deckanzeigevorlage übernehmen. Neuere Änderungen an
  Sealed, Matchstart und Chronik gezielt abgleichen. Frozen Lockfile,
  native Firefox-Installation und isolierte Testdaten nach
  [Testregeln](../../runbooks/testing.md) verwenden. Gültige bestehende
  Ergebnisse nicht durch Gesamtläufe ersetzen.
- Vom Repo-Root beispielsweise die direkt relevanten nativen Firefox-Fälle
  ausführen: `corepack pnpm test:e2e -- --project=firefox
  --workers=1 tests/e2e/match-start-ai-switch.spec.ts
  tests/e2e/match-start-advanced.spec.ts`; für den Sichtschutz nur den
  benannten Fall: `corepack pnpm test:e2e -- --project=firefox --workers=1
  tests/e2e/browser-match.spec.ts -g 'Zufälliges KI-Deck bleibt'`.
  Technische Testnamen bleiben Suchselektoren, auch wenn sichtbare Labels
  geändert werden. Vor lokalem Lauf die aktuelle Deklaration verifizieren.
- Für die Matrix einen frischen Browserkontext je Sprache/Sicht benutzen.
  Breite per Viewport setzen, `document.documentElement.scrollWidth <=
  innerWidth` für tatsächlich nicht horizontal scrollende Oberflächen
  prüfen, erlaubte Karten-/Fort-Scroller nicht mit Seitenüberlauf verwechseln.
  Kein künstliches Stutzen französischer Texte. Native Fokusreihenfolge,
  sichtbarer Fokus, Enter/Space-Auswahl und Schließung per Escape prüfen.
  Farbe darf keine Zustandsinformation allein vermitteln.

## Matrix (alle Zeilen offen bis nativer Sichtprüfung)

Jede Zeile für 360 und 1280 px, DE/EN/FR, hell/dunkel; pro tatsächlicher
Spielersicht prüfen. Markierung „offen“ bedeutet nicht, dass die
unabhängigen Unit-, API- oder SSR-Prüfungen ebenfalls offen sind.

| Ansicht | Konkreter Sicht- und Bediennachweis | Status |
| --- | --- | --- |
| Start/Lobby | Alle drei Modi in Auswahl und Zusammenfassung, menschliche Namen unverändert, Runner/Korp, Seitenlosung und Seitenwechsel, Computer A/B stabil, Oldboy 0.9 Default und Maestro 0.1 experimentell, Versionen aus bestehender Quelle | Offen |
| Verdecktes Deck | `hideAiDeck` aus/an; manuelle, feste und zufällige Wahl; Startmeldung, Spielerleisten, Partiedetails, Revanche und Wiederaufnahme; keine gegnerischen Metadaten oder Strategie über DOM, öffentliche Antwort oder Tooltips | Offen |
| Deckstrategie | TRQ 14 Alpha / 14 Mantis Ungeprüft, Sofortsieg nur Details; vier kontrollierte Stufen, keine Farbabhängigkeit, gemischte Wege, Abruffehler ohne Stufe, veraltete Antwort nicht sichtbar; Diagnose aus/an; menschlicher Platz und verdeckte Zufallswahl ohne Profilanfrage | Offen |
| Sealed | Einzelspiel und Einladung, Deckbau-Bot eigener Pool vs. tatsächlicher Spielbot, keine Gegenpool- oder Karteninformation; beide Spielseiten | Offen |
| Partie/Chronik | Runner- und Korp-Perspektive, eigene Anrede, Artikel/Possessivformen, Statusmarken, Aktionshinweise, Simulation aus Korp-Sicht, Einzelaktion, Pause/Abbruch; gleiche fachliche Events/Replay | Offen |
| Ergebnis/Listen/Replay | Meine Spiele, öffentliche Partien, historische Anzeigen, Replay, Serien und Statistikfilter; menschliche Konten mit botähnlichen Namen bleiben Menschen; keine Änderung statistischer Gruppen | Offen |
| Optionen/Administration/Hilfe | Tempo, Entscheidungsprotokoll, Fehler, Unterbrechungen, Admin, Diagnose, Tutorial, Katalog, Editor und Deckanleitung; technische KI-Systembegriffe sachlich belassen | Offen |

## Echte Screenshots

Erst nach erfolgreicher lokaler Matrixprüfung neu aufnehmen. Bestehende
Dateinamen/Linkziele in [`docs/screenshots`](../../screenshots/) bleiben
stabil. Primäre neu zu prüfende Beschriftungen: `de-setup.jpg`, `en-setup.jpg`,
`fr-setup.jpg`, `de-ai.jpg`, `en-ai.jpg`, `fr-ai.jpg`, `en-private.jpg`.
Eine lesende OCR-Sichtung der vorhandenen Bilder hat alte Spielart-Texte in
`de-setup.jpg`, `fr-setup.jpg`, `en-private.jpg` und eine Runner-IA-Zeile in
`fr-ai.jpg` erkannt. OCR (nur englisches Modell verfügbar) ist kein
vollständiger Sichtnachweis für die übrigen Sprachen oder Ansichten. Zusätzlich die
vorhandenen `de/en/fr-{runner,corp,decks}.jpg`, `en-private.jpg`,
`en-replay.jpg` und `en-phone.jpg` am realen neuen UI vergleichen und nur
bei tatsächlich abweichender sichtbarer Beschriftung erneuern. Keine
Aufnahmen unbeteiligter Kartenbilder oder historischen Belege verändern.
Pro Datei Sprache, Ansicht, Auflösung, Farbmodus, sichtbare Änderung und
SHA-256 notieren. Für die neue Strategieanzeige bei Bedarf aktuelle
Referenzaufnahme aus einem echten kontrollierten Matchstart, ohne
verborgene Daten. Keine Screenshot-Aktualisierung behaupten, ehe diese
Dateien wirklich von diesem Stand aufgenommen und geprüft sind. Die
bestehenden README/Wiki-Bilder sind ausdrücklich als ältere Oberfläche
kenntlich; die Anleitung verwendet die neuen Texte.
