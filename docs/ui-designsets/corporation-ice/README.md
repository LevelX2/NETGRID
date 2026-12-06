# Englische ICE der drei alten Sets

Stand: 05.12.2026

Alle 106 ICE besitzen vollständige englische Kartenbilder: 60 Originalset,
35 Proteus und 11 Classic. Die vorhandenen Illustrationen und gemeinsamen
Sentry-, Wall- und Code-Gate-Rahmen werden unverändert übernommen. Die
deutschen Vollkarten bleiben als eigene Sprachfassung erhalten.

- [Vergleichsgalerie mit Sprachwahl, Set- und Typfilter sowie Namenssuche](gallery.html)
- Englische Kontaktbögen: [1](review-en-1.png), [2](review-en-2.png),
  [3](review-en-3.png), [4](review-en-4.png), [5](review-en-5.png),
  [6](review-en-6.png), [7](review-en-7.png), [8](review-en-8.png),
  [9](review-en-9.png), [10](review-en-10.png), [11](review-en-11.png)

## Quellen und Satz

Englische Originalnamen, vollständige Texte, Untertypen, Rezkosten und Stärke
führen die aktuellen CardSpecs. Bei 36 Texten trennen
Zeilenumbrüche die Fähigkeiten und Subroutinen; Trapdoor verwendet außerdem
einen kürzeren vollständigen englischen Wortlaut. Installation nur an R&D
oder HQ, Umleitung, äußerstes gerezztes ICE, Fort ohne gerezztes ICE und
automatischer Bruch ohne Nebenfort bleiben erhalten. Engine-Daten,
Identitäten und Planungsdaten ändern sich nicht. Zwei fehlende englische
Credit-Angaben und kleine englische Schreibfehler sind korrigiert. Die fünf
Fähigkeitslabels von Digiconda, Iceberg und Riddler sind auf Englisch gesetzt;
die bestehenden deutschen Fassungen und Capability-IDs bleiben erhalten.

Das [Bildmanifest](../../../data/card-assets/corporation-ice/cards.images.json)
bindet alle 106 englischen Vollbilder an CardSpec, Regeltext, Illustration,
bestehendes deutsches Bild und gemeinsame Renderquellen. Die Bilddateien
liegen unter `data/local-assets/card-images/generated-corporation-ice/`.
Die Illustrationen stammen direkt aus dem
[bestehenden deutschen Bildbestand](../../../data/card-assets/localized/de/cards.de.json);
es entstehen keine zweiten Illustrationskopien oder deutschen Vollbilder.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
führt Rahmen und Satz. Die gemessene Regelschrift liegt zwischen 29 und
36 Pixeln, die Titelschrift bei mindestens 47 Pixeln. Die Typzeile nennt
die englischen Untertypen. Digiconda und Homing Missile behalten X als
gedruckte Stärke. Zitierte Subroutinen erhalten ein Referenzsymbol im Satz
und zählen nicht als zusätzliche echte Subroutine.

Runtime-Datenpaket und Webclient registrieren die englischen Vollbilder im
normalen Bildmanifest. Die gemeinsame Sprachauflösung prüft jede Fassung
einzeln: Englisch verwendet die neue Bildbindung, Deutsch das vorhandene
lokalisierte Vollbild. Eine beschädigte registrierte Bildbindung scheitert
weiterhin sichtbar. Deckbau und Spielfeld legen keine zweite Beschriftung
über die fertigen Vollbilder; verdecktes ICE erhält kein Kartenbild.

## Erzeugen und prüfen

```powershell
node --import tsx scripts/render-corporation-ice-card-assets.mjs --measure-only
node --import tsx scripts/render-corporation-ice-card-assets.mjs
node --import tsx scripts/render-corporation-ice-card-assets.mjs --check
node scripts/build-corporation-ice-gallery.mjs
node --import tsx --test scripts/lib/corporation-ice-card-renderer.test.mjs scripts/lib/localized-ice-card-renderer.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run app/corporation-ice-card-images.test.tsx
```

Die fokussierten Prüfungen verbinden tatsächliche PNG-Dateien, API-Auflösung,
beide Kartensprachen und gerenderte Deck-/Spielansichten. Native
Installationen bleiben in öffentlichen Ereignissen anonym. Alle nativen
Rez-Varianten werden einschließlich Replay und tatsächlich gerenderter
Chronik in DE/EN/FR aus beiden Spielersichten geprüft.
