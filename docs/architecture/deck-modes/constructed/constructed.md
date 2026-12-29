# Constructed

[Deckmodi](../README.md) · [Deckbibliothek](../../deck-library/README.md)

In Constructed tritt jede Seite mit einem bereits zusammengestellten Deck
an. Der gewählte Kartenpool legt fest, welche Karten in der Begegnung
zulässig sind. Eine Person braucht dafür keine Zuteilung einzelner Exemplare.
Die Regeln für Kopien und Agendapunkte ergeben sich aus dem
[Regelformat](../../deck-library/format-validation.md#quellengebundene-regeln).

## Vom Deck zur Partie

1. **Rahmen wählen.** Beim Erstellen der Begegnung Regelformat und
   Kartenpool festlegen. Unlimited ist die Vorgabe. Bei einem Beitritt
   übernimmt die Auswahl den aktuellen Kontext der Lobby.
2. **Deck auswählen.** Für die benötigten Seiten stehen passende persönliche
   Decks und Standardlisten zur Wahl. Die Zufallsauswahl berücksichtigt
   geeignete Standarddecks. Wenn ein Bot eine Liste spielen soll, muss
   sie zusätzlich vom Bot unterstützt werden.
3. **Auswahl prüfen.** Für jede Seite gelten der aktuelle Listenstand,
   das vereinbarte Format und der Kartenpool. Eine unpassende Auswahl
   bleibt mit ihrem Ablehnungsgrund erkennbar. Ein Entwurf kann weiter
   bearbeitet werden. Vor dem Start ist eine zulässige Auswahl nötig.
4. **Deckstand binden.** Der Server prüft die Auswahl und bindet die
   konkrete Fassung an die Partie. Bei zwei Menschen bleiben die Auswahlen
   beider Konten getrennt. Änderungen an der Bibliotheksliste wirken sich
   auf eine bereits gebundene Partie nicht aus. Bei der
   [Wiederaufnahme](../../live-match/encounter-storage.md) gilt der
   gespeicherte Stand.

**Beispiel.** Ein eigenes Korp-Deck mit Tycho Extension kann unter
Unlimited zulässig sein. Wechselt der Gastgeber vor dem Erstellen der
Lobby zu Revised Constructed, ist diese Karte verboten. Die Liste bleibt
in der Bibliothek erhalten. Für das Spiel muss die Person das Deck
anpassen oder eine andere zulässige Liste wählen.

## Auswahl und Prüfung im Code

Die [Deckauswahl](../../../../apps/web/features/match-start/resolve-match-deck-pair.ts)
löst eigene Listen, Standarddecks und Zufallsauswahl für die jeweilige
Seite auf. Die [Prüfung beim Matchstart](../../deck-library/format-validation.md#lobby-match-und-automatische-deckwahl)
beschreibt, welche Angaben der Server erneut prüft. Für den
[Start mit zwei Menschen](../../live-match/README.md#zufall-und-deckbindung-bei-zwei-menschlichen-spielern)
bestimmt der Server die zufälligen Decks und Seiten.

Bei Änderungen die [Auflösung pro Seite](../../../../apps/web/features/match-start/resolve-match-deck-pair.test.ts)
und die [Zuordnung zu den Beteiligten](../../../../apps/web/features/match-start/deck-selection-payload.test.ts)
prüfen. Die [Bedienprüfung](../../../runbooks/deck-editor-local-check.md#constructed)
deckt den Wechsel zwischen Matchstart, Standarddeck und persönlicher Kopie ab.
