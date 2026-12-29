# Deckmodi

**Woher kommen die Decks für diese Begegnung?** Das entscheidet der
Deckmodus. In der Startmaske stehen Constructed und Sealed zur Wahl.

| Deckmodus | Was wird vorab festgelegt? | Wann entsteht das Spieldeck? |
| --- | --- | --- |
| [Constructed](constructed/constructed.md) | Regelformat, zugelassener Kartenpool und Auswahl der vorgefertigten Listen | Ein eigenes Deck oder Standarddeck liegt schon vor. Auch eine Zufallsauswahl wählt eine fertige Liste. |
| [Sealed](sealed/sealed.md) | Boostermischung, Zusatzpaket und Bedingungen für den Deckbau | Jede Person baut und registriert ihre Decks aus ihrem einmalig zugelosten Bestand. |
| [Booster Draft](booster-draft/booster-draft.md) · Idee | Noch keine verbindlichen Regeln | Die Beteiligten würden Karten aus weitergereichten Boostern auswählen und anschließend aus ihrer Auswahl bauen. |

**Limited** ist der Sammelbegriff für Sealed und Booster Draft. In beiden
Fällen ist der Deckbau auf die Karten beschränkt, die eine Person für
diese Begegnung erhält. Bei Sealed entscheidet die Zuteilung über diesen
Bestand. Beim Draft würde jede Person selbst Karten auswählen. Von diesen
beiden Limited-Modi ist in NETGRID bislang Sealed spielbar.

## Deckmodus, Spielart und Regeln

Die [gemeinsame API](../../../packages/shared/src/api-contracts.ts) trennt
vier Fragen. Eine Begegnung kann zum Beispiel Sealed gegen einen Menschen
mit Seitenwechsel unter Unlimited sein.

| Frage | Angabe | Beispiele |
| --- | --- | --- |
| Wie entstehen die Decks? | `ApiMatchDeckMode` | `constructed`, `sealed` |
| Wer spielt? | `ApiMatchMode` | Zwei Menschen, Mensch gegen Bot |
| Wie läuft die Begegnung ab? | `ApiMatchFormat` | Einzelpartie, Serie mit festen Seiten oder Seitenwechsel |
| Nach welchen Deckregeln wird geprüft? | `rulesFormatId` | Unlimited, Revised Constructed, 1/15 |

Die zulässigen Kombinationen ergeben sich aus dem jeweiligen Modus.
**Revised Constructed** bezeichnet dabei ein Regelformat. Auch eine
Constructed-Partie kann unter Unlimited stattfinden. Der bisherige
Sealed-Modus verwendet ausschließlich Unlimited.

## Gemeinsame Zuständigkeiten

- Die [Deckbibliothek](../deck-library/README.md) verwaltet persönliche
  Decks und Standardlisten. Die [Formatprüfung](../deck-library/format-validation.md)
  bewertet eine konkrete Liste. In Sealed kommt die Prüfung des persönlichen
  Bestands hinzu.
- Der [Deck-Editor](../ui/ui-structure-guide.md#deckeditorlayout) bietet
  Liste und Tisch für beide Modi. Die [Firefox-Prüfanleitung](../../runbooks/deck-editor-local-check.md)
  beschreibt gemeinsame und modusspezifische Prüfungen.
- [Live-Match](../live-match/README.md) übernimmt die gebundenen Decks für die
  Partie. Für Speicherplätze, Fristen und Wiederaufnahme gilt die
  [gemeinsame Speicherung](../live-match/encounter-storage.md).
- In der Spieleübersicht zählt die gespeicherte Herkunft der Decks.
  Fehlt ein eindeutiger Nachweis, bleibt der Modus unbekannt. Die verwendeten
  Sets, Decknamen oder die Art des Gegenübers reichen für eine Zuordnung nicht aus.
