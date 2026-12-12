# Programme aus Originalset, Proteus und Classic

Stand: 05.12.2026

Alle 105 Programme der drei alten Sets besitzen eine eigene Illustration und vollständige deutsche und englische Kartenbilder. 47 sind Icebreaker, 58 sonstige Programme.

| Set         | Karten | Deutsch | Englisch |
| ----------- | -----: | ------: | -------: |
| Originalset |     75 |      75 |       75 |
| Proteus     |     23 |      23 |       23 |
| Classic     |      7 |       7 |        7 |
| Gesamt      |    105 |     105 |      105 |

Die [Galerie](gallery.html) bietet Sprachwahl, Set- und Profilfilter, Suche nach deutschen und englischen Namen sowie eine vergrößerte Einzelansicht mit Pfeiltastennavigation.

| Sprache  | Kontaktbögen der vollständigen Karten                                                                                                                                                                                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deutsch  | [1–10](review-de-1.png) · [11–20](review-de-2.png) · [21–30](review-de-3.png) · [31–40](review-de-4.png) · [41–50](review-de-5.png) · [51–60](review-de-6.png) · [61–70](review-de-7.png) · [71–80](review-de-8.png) · [81–90](review-de-9.png) · [91–100](review-de-10.png) · [101–105](review-de-11.png) |
| Englisch | [1–10](review-en-1.png) · [11–20](review-en-2.png) · [21–30](review-en-3.png) · [31–40](review-en-4.png) · [41–50](review-en-5.png) · [51–60](review-en-6.png) · [61–70](review-en-7.png) · [71–80](review-en-8.png) · [81–90](review-en-9.png) · [91–100](review-en-10.png) · [101–105](review-en-11.png) |

## Kartenquellen und Namen

Titel, Regeln, Kosten, MU und Stärke kommen aus den regulären CardSpecs. Englisch behält die Originaltitel. Deutsch führt die aus Motiv und Funktion entwickelten Namen und spielbaren Texte in `text.localizations.de`; die deutschen Tooltipkataloge verwenden denselben Regelwortlaut. Vorhandene native Fähigkeitslabels sind ebenfalls deutsch und englisch gebunden und wiederholen den eigenen Kartennamen nicht. Identitäten, Engine-Regeln, Kosten, Printings und KI-Planungsdaten sind unverändert.

## Illustrationen und Programmrahmen

Das [Illustrationsmanifest](../../../data/card-assets/runner-programs/art/manifest.json) bindet 105 eigene PNG-Motive an ihre Karten. Es enthält die tatsächlich verwendeten Prompts, das integrierte ImageGen-Werkzeug als Erzeugungsquelle, Abmessungen und SHA-256. Beide Sprachfassungen teilen dieselbe Illustration. Die Motive verbinden gemalten Cyberpunk, industrielle Technik, Kreaturen und surreale Netzmetaphern ohne offizielle Artworks, Logos oder Bildbeschriftung.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json) führt Rahmen, Satz und Symbole. Der normale [Programmrahmen](../runner-frames/README.md) behält das Standardbildfenster von 676 × 528 Pixeln. Hauptregeln erreichen mindestens 28 Pixel, Titel mindestens 40 Pixel und Typzeilen mindestens 23,5 Pixel. Allgemeine Virus- und Publicity-Hinweise stehen vollständig in einem kleineren kursiven Absatz.

Das Profil folgt den nativen Brechzielen in der CardSpec: 8 Code-Gate-, 13 Wall-, 16 Sentry- und 10 Universal-/Spezialbreaker. Hundefänger verwendet für seine Sentry-Untertypen das Sentry-Profil. Die 58 Programme ohne Brechfähigkeit zeigen das Technikfenster ohne Stärkewert. KI-Segen / AI Boon druckt entsprechend seinem nativen Würfelmodell W6 beziehungsweise D6; der Regeltext erklärt die Stärkeermittlung.

## Bildanbindung und reproduzierbare Prüfung

Das [Bildmanifest](../../../data/card-assets/runner-programs/cards.images.json) bindet 210 vollständige Bilder mit 756 × 1056 Pixeln an Printing-ID, Sprache, aktuelle CardSpec-Quelle, Illustration und Inhaltshash. Die WebP-Dateien liegen unter `data/local-assets/card-images/generated-runner-programs/`. Katalog, Deckbau, Spiel und Chronik verwenden die gemeinsame Bild- und Namenspräsentation.

- `node --import tsx scripts/render-runner-program-card-assets.mjs` setzt und veröffentlicht alle 210 Bilder über die gemeinsamen Rahmen- und Satzquellen.
- `node --import tsx scripts/render-runner-program-card-assets.mjs --measure-only` prüft den vollständigen DE-/EN-Satz im Standardrahmen.
- `node --import tsx scripts/render-runner-program-card-assets.mjs --check` prüft Quellenbindung, Header, Illustrationen, Vollbilder, Hashes und Abmessungen.
- `node --import tsx scripts/build-runner-program-gallery.mjs` aktualisiert Galerie und 22 Kontaktbögen aus den veröffentlichten Vollbildern.

Die Regression [runner-program-card-images.test.tsx](../../../apps/web/app/runner-program-card-images.test.tsx) prüft den exakten 105-Karten-Bestand, beide Bildsprachen, native Werte und Profile, tatsächliche Dateiauflösung sowie Deck- und Spielansichten. Für jede Karte führt sie alle angebotenen Installationsvarianten über LegalActions aus, prüft Replay und öffentliche Ereignisse und setzt daraus die sichtbaren Kartennamen in der DE-/EN-/FR-Chronik aus beiden Spielersichten.
