# Klassische Deckformate und Validierung

Die Produktformate sind `unlimited`, `revised_constructed` und `one_fifteenth`.
IDs, Zeichen und die Regelrevision `classic-2026-12-06` führt
`packages/shared/src/rules-format.ts`. Die drei Profile liegen in
`packages/decks/src/classic-formats.ts`; der einzige Deckvalidator in
`packages/decks/src/index.ts`.

## Quellengebundene Regeln

| Format              | Zeichen | Kopien gleicher Regelkarten | Zusätzliche Formatregeln                                                                                           |
| ------------------- | ------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Unlimited           | ∞       | unbegrenzt                  | allgemeine Errata und gedrucktes Unique                                                                            |
| Revised Constructed | RC      | unbegrenzt                  | Tycho Extension 432 und Enterprise, Inc., Shields 144 verboten; Scaldan 152 und Viral Pipeline 157 erhalten Unique |
| 1/15                | 1/15    | `floor(Deckkarten / 15)`    | keine Übernahme der Revised-Verbote oder seiner zusätzlichen Unique-Eigenschaften                                  |

Das Sechserpaket aus [TRQ 9](https://www.arasaka.de/content/articles/trq/trq09/article1.html)
enthält außerdem die allgemeinen Errata für Code Viral Cache 367 und Precision
Bribery 204: Die von der Korp bezahlte Zerstörung darf in **allen** Formaten
nicht verhindert werden. Die mechanischen Parameter `trashCannotBePrevented` und
`corpTrashSourceCannotBePrevented` binden diese konkreten Pfade. Andere
Zerstörungen behalten ihre jeweiligen Regeln.

Die aktuellen Regeltexte und Tooltips nennen die Errata. Historische
Originalabbildungen können weiterhin ihren ursprünglichen Drucktext zeigen;
sie sind Quellenabbildungen und keine Regelautorität.

Die [französische Formatbeschreibung](https://www.arasaka.de/content/articles/trq/trq09/article7.html),
TRQ 25 und zeitgenössische Originalbeiträge belegen 1/15. Vier Kopien werden bei
60 Karten zulässig; nach Entfernen einer anderen Karte können sie wieder
unzulässig werden. Gleiche Karten über mehrere Zeilen und Druckfassungen zählen
gemeinsam anhand ihrer kanonischen Engine-ID. Gezählt wird die volle Liste.

Jedes Format bindet seine **eigene** Agenda-Policy. Die recherchierten Fassungen
verwenden jeweils mindestens 45 Karten pro Seite und für Korp mindestens
`2 * ceil(Deckkarten / 5)` Agendapunkte, ohne zusätzliche Punkteobergrenze:
18 bei 45, 20 bei 46–50, 22 bei 51–55 und 24 bei 56–60 Karten.
Die Übereinstimmung folgt aus den Quellen; der gemeinsame Algorithmus
vereinheitlicht keine Formatwerte. Führend ist das
[Originalregelbuch](../../source/PrivateScans/top-runners-quarterly/rules/original-netrunner-rulebook-v1.txt).
Die neutralen Engine-Anker 587 und 3 sind keine Deckkarten. Android-Identitäts-,
Fraktions- und Einflussregeln gelten für diese klassischen Formate nicht.

Tycho Extension ist die 4/4-Agenda ohne Zusatzfähigkeit. Sie ist im dokumentierten
Revised verboten, in Unlimited erlaubt und in 1/15 seiner Mengenregel unterworfen.

## Unique während des Spiels

Unique begrenzt gleichzeitig installierte Kopien beim Spieler, nicht Deckmengen.
Der offizielle Netrep Skipper Pickle erklärte am
[13.04.1998](../../source/PrivateScans/classic-format-rules/messages/unique-1998-04-13-pickle.txt)
und [14.04.1998](../../source/PrivateScans/classic-format-rules/messages/unique-1998-04-14-pickle.txt):
Eine weitere Kopie darf installiert werden. Nach Installation und Kosten wählt
der Spieler sofort die verbleibende Kopie und trasht alle anderen. Alte oder neue
Kopie darf bleiben. Das gilt auch bei Bargain with Viacox.

`unique-checkpoint.ts` bindet die Pflichtauswahl an die aktuellen installierten
Instanzen und den Zustand. Gedrucktes Unique wirkt in allen Formaten; das
zusätzliche Unique der beiden Revised-Programme nur in Revised. Ungerezzte
Korp-Karten und Karten in Wartung zählen mit. Andere gewöhnliche Aktionen
bleiben während der Bereinigung gesperrt. Die normalen Lifecycle-Pfade führen
Zonen-, Hosting-, Memory- und Leave-play-Folgen aus. Unique erhält keine erfundene
globale Ausnahme von allen Schutzregeln.

Konkrete Instanzen und private Bindungen sieht nur der Besitzer. Öffentliche
Ergebnisse nennen nur regelgemäß bekannte Kartendaten und tatsächliche Folgen.
Die KI löst die aktuelle Pflichtauswahl über ihre bestehenden Development-/Hand-
Owner und einen exakt gebundenen Executor-Schritt auf.

## Prüfung, Entwurf und Oberfläche

Eine gespeicherte `formatProfileId` ist die Präferenz des Entwurfs.
`validateClassicFormats` prüft dieselbe Liste unabhängig dagegen unter allen drei
Formaten. Neue klassische Decks und Spiele beginnen mit Unlimited. Die Berichte
trennen `formatLegal`, `playable` und `aiPlayable`. Unbekannte Karten oder fehlende
Regelwerte ergeben `unverifiable`. Fehlende technische Spielbarkeit, KI-Fähigkeit
oder Karten außerhalb des gewählten Pools sind eigenständige Hindernisse; sie
blockieren den betroffenen Start, ändern aber keine historische Formatregel.

`POST /api/decks/formats` vergleicht nur lesend.
`POST /api/decks/validate` akzeptiert das ausdrückliche Zielformat und den
Zielpool; `snapshot: false` prüft ohne Match-Snapshot. Die Verwendung im Match
erzeugt separat einen unveränderlichen Snapshot mit Zielformat, Regelrevision,
Pool und Inhaltshash. Der Server prüft diese Bindungen und den Inhalt erneut.
Öffentliche Metadaten müssen denselben Namen, dieselbe Seite, Identität,
Pool- und Formatbindung wie der Snapshot führen. Auch ein neu berechneter Hash
legitimiert widersprüchliche Angaben nicht; die gemeinsame Prüfung meldet
`snapshot_metadata_mismatch`, bevor ein Ziel-Snapshot erzeugt wird.

Ungültige Entwürfe dürfen in Datei- und Accountbibliothek gespeichert werden.
Formatwechsel erhalten Mengen und Layout. Listen- und Tischedition zeigen alle
drei ausgeschriebenen Status und Gründe. Manuelles Hinzufügen und Duplizieren
hat keine verborgene Dreiergrenze. Der Tisch bietet bei 1/15 einen Hilfsbefehl zum
Auffüllen bis zur aktuell berechneten Kopienzahl. Unbekannte Agenda-Policies
oder Punktwerte werden ausdrücklich als ungeklärt angezeigt.

Die Startauswahl bewertet Standarddecks und eigene Decks gleich. Ohne Zusatzoption
erscheinen verwendbare Listen für Format, Pool und gegebenenfalls KI.
„Nicht passende Decks anzeigen“ blendet weitere Listen mit Gründen ein;
diese Zeilen bleiben deaktiviert. Eine bereits ausgewählte, inzwischen
unzulässige Liste behält ihren Namen und ihren Ablehnungsgrund. Es gibt keinen
stillen Ersatz durch das erste passende Deck.

Bestätigte Formatzeichen stehen in Optionszeilen und geschlossenem Auswahlfeld.
Gruppen bleiben einklappbar; Strategie und Sprung zum Editor bleiben erreichbar.
In schmalen Deckfeldern werden deren Schaltflächen als benannte Symbole in
derselben Zeile dargestellt. Historische Standardlisten behalten ihre
freigegebenen Mengen. Die Bibliothek enthält 128 Listen, darunter 62 TRQ-Decks.
Ihre Anleitungen binden die Kartenliste; Formateignung wird separat ausgewiesen.

## Lobby, Match und automatische Deckwahl

`rulesFormatId` gehört zu Match-Einstellungen, Lobby, GameState und PlayerView.
Es ist unabhängig von `ApiMatchFormat` (Einzelspiel/Serie), Pool und Trace-Profil.
Der Host legt das Regelformat beim Erstellen verbindlich fest. Die Lobby zeigt
es beiden Spielern an. Für ein anderes Format muss der Host die Lobby abbrechen
und eine neue Partie erstellen. „Bereit“ prüft die gebundenen Decks erneut
gegen das beim Erstellen festgelegte Format.
Speicherung, Wiederaufnahme, Undo und Replay verwenden denselben gebundenen
GameState und StateHash.

`GET /api/matches/:matchId/join-info` liefert nach der bestehenden Join-Freigabe
Pool, Format und Revision aus dem Serverzustand. Der Joiner übernimmt diesen
Kontext unabhängig von eigenen Host-Präferenzen und erneuert ihn vor dem
Beitritt. Veraltete Anfragen werden verworfen. Fehlende Angaben scheitern mit
strukturierter Diagnose. Der tatsächliche Join prüft Freigabe und Regeln erneut.
Account-Präferenzen erhalten auch eine ungültige Auswahl zur Korrektur.

Automatische KI-Richtlinien verwenden im Produkt aktuelle zulässige, KI-spielbare
Standardlisten für Format und Pool. Die feste Auswahl folgt einer stabilen
Reihenfolge mit dem regulären Standarddeck zuerst, sofern es zulässig ist.
Die Zufallsauswahl ist seedgebunden. Ein leeres zulässiges Angebot scheitert
sichtbar. Ausgewählte eigene Decks werden dadurch nicht ersetzt.

## Interne Fixtures und Nachweise

Die älteren Profile aus `deck-format-profiles-0.8.json` und
`deck-format-profiles-1.3.0.json` bleiben explizite interne Fixtures. Ihre
`official_size_range`-Policy mit 40 Karten und einer Agenda-Obergrenze ist keines
der drei klassischen Produktformate. Alte Snapshot- oder Replay-Hashes werden
nicht automatisch umgedeutet oder repariert.

Die Regelmatrix und Snapshotbindung prüfen
`packages/decks/src/classic-formats.test.ts`, Unique und allgemeine Errata die
nativen Tests unter `packages/engine/src/game/checkpoints/`.
`apps/server/src/classic-formats.test.ts` prüft Lobby, Match und automatische
KI-Listen. Native KI-Fälle liegen bei ihren Development-/Hand-Ownern; die
gerenderte DE-/EN-/FR-Chronik unter
`apps/web/app/classic-unique-chronicle.test.ts`.

`DeckValidationResult.issues` bleibt der Präsentationsvertrag aus stabilem Code,
Schweregrad und typisierten Parametern. Der Web-Formatter validiert ihn und
übersetzt nach DE/EN/FR, bei vorhandenem öffentlichen Katalog mit Kartennamen.
Unbekannte Codes, unvollständige Parameter und veraltete Formatberichte scheitern
sichtbar. Rohe technische Diagnosesätze sind kein Übersetzungspfad.

Die Originalsammlung erschließt das
[Quellenrunbook](../../runbooks/netrunner-periodical-sources.md). Sie liegt
Git-ignoriert im primären Checkout, nicht in jedem Worktree.
