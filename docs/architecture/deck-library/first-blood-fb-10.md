# First Blood · FB-10 · Indirekte Suche für das Handlimit

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

27.12.2026 · [Auftrag](projekt-first-blood-phase-2.md#fb-10--zusätzliches-deckwissen-beim-runner) · [Bedarf aus FB-09](first-blood-fb-09.md#kleinster-beitrag-für-fb-10) · [Aufbauplan](../ai/runner-plan-contracts.md#5-runnerdevelop_board_and_hand)

**FB-10 endet mit der Übergabe an die Runner-Planung.** Der Aufbauplan
liest im gezielten Versuch, über welche Suchkarte er das Handlimit
mittelbar erhöhen könnte. Er ordnet die Auskunft aktuellen Angeboten und
bekannten Kartenorten zu. Im geprüften Fall fehlt ihm weiterhin eine
Folge, die er freiwillig beginnen kann. Der normale Spielbetrieb erhält
keine zusätzliche Bewertung. Ob die Information das Spiel verbessert,
ist offen.

## Eine Suche mit mehreren möglichen Aufgaben

Für *TRQ 14 – Fixer* ergibt sich aus der eigenen Liste folgende Auskunft.

| Quelle | Möglicher Beitrag | Grenze |
| --- | --- | --- |
| 9 N.E.T.O. | Für einen Klick die obersten vier Karten ansehen. Events und Ressourcen kosten je einen Credit bei Übernahme. | Vor der Aktivierung ist keine der vier Karten zugesagt. Hardware darf nicht genommen werden. Der Rest wird zurückgemischt. |
| 3 Mantis, Fixer-at-Large | Für drei Credits eine Karte aus dem Stapel auf die Hand suchen. Unter den belegten Zielen sind der Chip, Faked Hit und Loan from Chiba. | Eine ausgespielte Suchkarte holt nur eine Karte. Wer Einkommen holt, kann mit demselben Einsatz weder das Handlimit erhöhen noch einen Treffer holen. |
| 1 Militech MRAM Chip | Die Installation kostet zwei Credits und erhöht das Handlimit um drei. | Die Suchkarten vervielfachen den Chip nicht. Er verhindert keinen Schaden. |

Die [Ableitung](../../../packages/ai/src/first-blood-hand-limit.ts) verbindet
die beiden Zielmengen der [Direktiven aus FB-03](../../../packages/ai/src/first-blood-directives.ts#L111)
über genau eine einmalige Suche. Ausgangspunkt ist der direkte
Publicity-Weg mit Hirnschaden und einer passenden Handlimiterhöhung.
Die Suche nennt die belegten Zwecke möglicher Ziele. Ein Kreis zwischen
Auswahl und Suche genügt nicht. Eine leere Auskunft bedeutet nur, dass
diese konkrete Verbindung nicht belegt ist. Andere Siege und andere
Möglichkeiten, eine Karte zu erhalten, bleiben unbewertet.

## Wo der Plan liest

1. Im privaten Versuch wird [prepareRunnerHandLimitStudy](../../../packages/ai/src/simulation/runner-hand-limit-study.ts)
   aus `@netgrid/ai/simulation` einmal je Partie und Listenbindung mit
   Match-ID, vollständigem eigenen Runner-Snapshot und Spielregeln
   aufgerufen. [Die Snapshotprüfung](../../../packages/ai/src/first-blood-facts.ts#L209)
   verlangt ein gültiges Deck. Sie verwendet anschließend dieselbe
   Faktenbildung wie die Deckanalyse. Der Versuch hält die Auskunft lokal.
   Bei geänderter Bindung ist eine neue Vorbereitung erforderlich.
2. Je Entscheidung liefert `study.probe()` eine eigene Aufzeichnung.
   Die Option `runnerHandLimitProbe` erreicht über die
   [Planregistrierung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts#L199)
   nur die Handentwicklung. Die normale KI-Eingabe und der übertragbare
   [Eingabeauftrag](../../../packages/ai/src/runtime/ai-decision-input-job.ts)
   enthalten weder die Aufzeichnung noch ein zusätzliches Deckprofil.
3. Erst bei [discover im Aufbauplan](../../../packages/ai/src/runner/hand-development/development-plan-module.ts#L21)
   wird die Auskunft für die gebundene Eingabe gelesen.
   [Die Handentwicklung](../../../packages/ai/src/runner/hand-development/hand-limit-access.ts)
   verbindet sie mit den angebotenen Aktionen und ihren Ausschlussgründen.
   Die [bestehende Bestandsfunktion](../../../packages/ai/src/runner/hand-development/stack-supply.ts#L9)
   kennzeichnet mögliche, noch nicht in Hand oder Rig vertretene Karten.
   Das Ergebnis ist keine Zählung aller verbleibenden Exemplare.
4. Eine Aufzeichnung mit leerer Zielmenge belegt einen Zugriff ohne
   passende Verbindung. Eine leere Aufzeichnung bedeutet, dass der
   Aufbauplan in diesem Fenster nicht zum Zug kam. Die Aufzeichnung
   bleibt beim Aufrufer. Sie erzeugt weder einen Planvorschlag noch einen
   Schritt, eine Priorität oder eine Auswahl.

## Gegenproben und Messung

Grundlage sind die [gebundenen Runner-Fälle aus FB-09](first-blood-fb-09.md#vergleichsgrundlage).
Stand vor der Änderung `6e2f108cbc`, Profil `runner-ai-v0.9-hard`,
`unlimited`, `originalset_proteus`, sieben Punkte und `modern_open`.

| Prüfung | Beobachtung |
| --- | --- |
| Acht Standardlisten | Die vollständige Verbindung findet sich bei TRQ 14 A5/2 und A5/4 mit drei bzw. sieben Mantis, Fixer-at-Large. Beide TRQ-13-Listen, TRQ 14 A5/1 und A5/3 und beide TRQ-17-Listen liefern keine solche Verbindung. Die Strategie mit Poisoned Water Supply war kein Untersuchungsgegenstand. |
| Eigene Kopie und zwei getrennte Ersetzungen | Die umbenannte Kopie mit umgekehrter Kartenreihenfolge ergibt dieselbe Auskunft. Werden der Chip oder alle drei Suchkarten jeweils durch Loan from Chiba ersetzt, liest der Aufbauplan eine leere Menge. |
| Gleiche Liste, anderer Ort | Bei möglichem Chip im Stapel bleibt die Suche denkbar. Auf der Hand, im Rig und im Heap ist derselbe Chip kein mögliches Stapelziel mehr. Der statische Befund bleibt gleich. |
| Verdeckte Änderungen | Eine andere Stapelreihenfolge mit dem Chip statt Mantis unter den ersten vier Karten sowie ein Tausch zwischen gegnerischem HQ und F&E ergeben vor Aktivierung jeweils dieselbe Beobachtung und Entscheidung. |
| Ungültige Bindung | Fremde Partie, falsche Seite, andere Liste, geänderte Mengen, abweichendes Punkteziel und falscher Deckhash führen zu einem ausdrücklichen Fehler. |

Vier Vorbereitungen und vier Ableitungen genügten für 31 Eingabeaufträge.
Bei 16 freien Entscheidungen las der Aufbauplan die Auskunft zwölfmal
mit und viermal ohne passende Verbindung. In den 15 kontrolliert
geöffneten Auswahlfenstern lief die allgemeine Auflösung über
`rules.window_resolution`. Hier gab es keinen Zugriff des Aufbauplans.
Die 15 Öffnungen und 15 Auflösungen stimmten im Replay jeweils mit dem
Zustandshash überein.

Die Entscheidungen mit und ohne Aufzeichnung stimmten in allen 31 Fällen
vollständig überein. 30 Fälle entsprachen den gespeicherten Entscheidungen
aus FB-09. Die zusätzliche Gegenprobe tauschte verdeckte Korp-Karten und
stimmte mit dem ursprünglichen Ausgangsfall überein. Die Fälle sind
einzelne Stellungen mit jeweils neuem KI-Speicher. Sie belegen weder
vollständige Partien noch einen Spielstärkegewinn.

Die [Pakettests](../../../packages/ai/src/runner/hand-development/hand-limit-access.native.test.ts)
prüfen Listen, Bindung und den Zugriff des Plans. Der lokale Vergleich
mit den Vorher-Daten liegt im Hauptcheckout unter
`docs/Berichte/Projekt-First-Blood/FB-10/6e2f108cbc/`.

## Übergabe an die Runner-Planung

Die erste Lücke liegt vor dem Aufdecken. Die [Aktivierung von N.E.T.O.](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L987)
bleibt ohne gebundene Erwerbsfolge ausgeschlossen. Bei legal spielbarer
Mantis auf der Hand fehlt ein [gebundener Zielplan](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L1050).
Diese Prüfung findet bereits vor dem lesenden Zugriff in `discover` statt.
Ein bloßes Weiterreichen der Auskunft an die spätere Auswahl würde den
ersten Ausschluss nicht beheben.

Ein eigener Runner-Auftrag müsste vor der Zulassung einen konkreten
Bedarf feststellen, die Aktivierung gegen andere Aktionen abwägen und
nach dem Aufdecken mit dem tatsächlichen Angebot neu entscheiden. Der
Nachweis müsste einen freiwillig begonnenen Erwerb und eine begründete
Alternative bis zur Wirkung verfolgen. Diese Entscheidung, die Finanzierung
und eine neue Suchfolge bleiben offen. FB-10 endet an dieser Grenze.
