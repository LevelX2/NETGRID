# NETGRID-Spoilerlisten

Stand 18.12.2026 · 976 Karten in sechs Sets · alle 976 spielbar

Der Setname öffnet die vollständige Liste. Die Zahlen in den Spalten **Korp**
und **Runner** springen direkt zur jeweiligen Seite. Innerhalb der Listen
sind die Karten nach Typ und dann nach Sammlernummer geordnet.

| Set                                                       |                                    Korp |                                    Runner |  Gesamt | Spielbar | Nur Quelle |
| --------------------------------------------------------- | --------------------------------------: | ----------------------------------------: | ------: | -------: | ---------: |
| [Originalset](originalset-v1.md)                          |           [187](originalset-v1.md#korp) |           [187](originalset-v1.md#runner) | **374** |      374 |          0 |
| [Proteus](proteus.md)                                     |                   [77](proteus.md#korp) |                   [77](proteus.md#runner) | **154** |      154 |          0 |
| [Classic](classic.md)                                     |                   [27](classic.md#korp) |                   [27](classic.md#runner) |  **54** |       54 |          0 |
| [Wartungsfenster](maintenance-window.md)                  |        [83](maintenance-window.md#korp) |        [83](maintenance-window.md#runner) | **166** |      166 |          0 |
| [Chrysalid Matrix](chrysalid-matrix.md)                   |          [37](chrysalid-matrix.md#korp) |          [37](chrysalid-matrix.md#runner) |  **74** |       74 |          0 |
| [Repeat Intrusion Patterns](repeat-intrusion-patterns.md) | [77](repeat-intrusion-patterns.md#korp) | [77](repeat-intrusion-patterns.md#runner) | **154** |      154 |          0 |
| **Gesamt**                                                |                                 **488** |                                   **488** | **976** |  **976** |      **0** |

## Legende

- Alle Karten führen Sammlernummer, deutsche und englische Namen sowie
  beide Regeltexte. Gleiche Namen stehen nur einmal da. Bei spielbaren
  Karten verlinkt die **ID** die jeweilige CardSpec.
- **Nur Quelle** kennzeichnet noch nicht umgesetzte Karten. Die deutschen
  Namen und Regeltexte sind Übersetzungen für diese Spoilerlisten. Die
  englischen Texte, Untertypen und Werte stammen aus den Originalkarten.
  Diese Karten haben noch keine NETGRID-ID.
- Die Wertezeile nennt Typ, Untertypen, gegebenenfalls Einzigartigkeit, Kartenwerte
  und Seltenheit. **0** ist ein echter Wert. Felder ohne Anwendung entfallen.
  Stärke und Kosten sind Ausgangswerte. Zusätzliche Kosten und Änderungen im
  Spiel stehen im Regeltext.
- **MU** sind Speichereinheiten, **W6** ein sechsseitiger Würfel.
  **X** bezeichnet einen variablen Wert. Grenzen und Bedingungen ergeben sich
  aus Wertezeile und Kartentext.
- In Kosten stehen `[2]` für zwei Credits, `[X]` für X Credits,
  `A` für eine Aktion und `T` oder `[T]` für das Trashen der Karte selbst.
  `*`, `[Subroutine]`, `->` und `→` kennzeichnen Subroutinen.
- **DE** und **EN** kennzeichnen die Sprache des Regeltexts. Bei Argus gibt
  es zusätzlich **FR**. Gemeinsame Begriffe erläutern das
  [Regelglossar](../architecture/card-rules/card-rule-translation-glossary.md)
  und die [Kartenmechaniken](../architecture/card-rules/README.md#gemeinsame-kartenmechaniken).

## Umfang und Quellen

Classic enthält die 52 ursprünglichen Karten sowie **Protected Resources**
und **Phone Freak** aus Silent Impact v2.2b. Für diese beiden Karten fehlt
in den CardSpecs die Seltenheit. Die [historischen Spoiler](../source/README.md)
bleiben als Quellen erhalten.

Chrysalid Matrix v1.1e2 und Repeat Intrusion Patterns V0.5 sind vollständig
erfasst. Für beide Sets steht am Anfang jeder Spielerseite ein Link zum
[lokalen Original-PDF](../runbooks/netrunner-expansion-sources.md).
Seite, Zeile und Spalte zählen ab 1, beginnend oben links. Die Schreibweise
von Subroutinen, Trace-Werten, Satzzeichen und Zeilenumbrüchen ist für die
Textansicht vereinheitlicht. Der [Leitfaden zu beiden Erweiterungen](../runbooks/imported-expansion-cards.md)
erklärt die Zuordnung zu CardSpecs, Regelentscheidungen und Bildern. Interne System- und Testkarten
gehören zu keinem der sechs Spielsets.

Die technische Fraktionskennung `faction` bezieht sich nur auf spielbare Karten.
Das Originalset und Repeat Intrusion Patterns verwenden `onr1996_neutral`,
Proteus `onr_proteus`, Classic `onr_classic` und Wartungsfenster `neutral_demo`.
Bei Chrysalid Matrix führen 73 Karten `onr1996_neutral` und nur Berlin City
Grid (CM-C018) `neutral_demo`.

## Aktualisierung

Die Listen sind ein datierter Auszug. Bei Änderungen am Kartenbestand zuerst
den [Importindex](../../packages/cards/src/generated/card-spec-import-index.ts)
mit `node scripts/generate-card-spec-import-index.mjs --check` prüfen.
Für aktive Basis- und Zusatzsets die spielbaren Karten aus
[`listPublicCardViews()`](../../packages/cards/src/server/index.ts) nach
`printings[].setId` zuordnen. Die [Setdefinitionen](../../packages/cards/src/sets/)
bestimmen die Setrolle. Die Typzeilen folgen dem
[Kartenkatalog](../../apps/web/features/cards/card-text-lines.ts).

Bei einer Übernahme den vorhandenen Eintrag anhand seiner Quellkennung
aktualisieren und die PDF-Position erhalten. Alle übrigen Quellkarten
bleiben in der Liste. Für jede spielbare Karte Titel, Sprachfassungen, Werte und Verweis auf die
[CardSpec](../../packages/cards/src/specs/) prüfen. Danach die Kartenanzahl
je Seite und Set sowie den Stand aktualisieren. Die CardSpecs führen Texte und
Werte. Die Rules Engine entscheidet über die Ausführung im Spiel.
