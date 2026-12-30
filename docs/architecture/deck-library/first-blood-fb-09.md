# First Blood · FB-09 · Welches Deckwissen fehlt den Plänen?

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

27.12.2026 · [Auftrag in Fassung 3](projekt-first-blood-phase-2.md#fb-09--fehlendes-deckwissen-bestimmen) · [Bisherige Leser](first-blood/referenzfaelle.md#wer-die-bisherigen-berechnungen-verwendet) · [Meister](../ai/projekt-meister.md#zusammenarbeit-mit-first-blood)

**Ergebnis.** Beim Runner lohnt sich eine eng begrenzte Auskunft für
`runner.develop_board_and_hand`. N.E.T.O. kann eine Suchkarte anbieten,
die wiederum den einzigen Chip erreichen kann. Die KI kennt beide
Suchquellen, aber diese Verbindung und die konkurrierenden Ziele eines
Einsatzes fehlen ihm. Ob er einen Erwerb plant, bleibt eine eigene Frage.

Bei der Korp sind Partner, Stückzahlen, andere Formen der Beschleunigung
und der gemeinsame Ursprung der Marker belegt. Für Vapor Ops ergibt sich
kein Auftrag für eine zusätzliche Listenberechnung in FB-11. Der nächste
offene Punkt liegt bei der [Zulassung und Vorschau in Meister](../ai/projekt-meister.md#vapor-ops-als-referenzfall-für-die-vorschau).
Die Wirkung zusätzlichen Wissens auf freie Entscheidungen bleibt auf
beiden Seiten offen. FB-09 ändert kein Spielverhalten.

## Vergleichsgrundlage

Stand `8df7ca0434e9d5d5bfa1fb8e96aeb9776d634103`. Alle Listen wurden mit
45 Karten serverseitig gebunden. Es gelten `unlimited`, sieben Punkte,
`modern_open`, `rules-baseline-mvp-0.94`, `card-snapshot-0.8`,
`fb02-facts-v5` und `fb03-paths-v6`. Die Kürzel gelten für jede Zeile
des Ergebnisblatts. Die Hashwerte identifizieren die Snapshots im
Versuch. Die inhaltliche Bindung von First Blood wird separat geprüft.

| Seite und Profil | Standardliste und Matchpool | Eigene Listen mit neuer ID und neuem Namen |
| --- | --- | --- |
| R · Runner `runner-ai-v0.9-hard` | TRQ 14 Fixer 1.0.0, `2431ad29`, gegen Express Shutdown 1.0.0, `originalset_proteus` | Kopie `7fd2b2e9`. Ausgehend von der Kopie entweder den einzigen Chip ersetzen (`fbfc7b79`) oder alle drei Mantis, Fixer-at-Large (`004fb5ec`). Jeweils gleich viele Loan from Chiba hinzufügen. |
| O · Oldboy `corp-ai-v0.9-hard` und M · Maestro `corp-maestro-v0.1-hard` | Universal Fast Advance 1.1.0, `c11a37a2`, gegen TRQ 14 Fixer 1.0.0, `originalset_classic_proteus` | Kopie `4493effb`. Jeweils separat eine Vapor Ops ersetzen (`8e4726b9`), beide (`1e1f4506`) oder alle drei Chicago Branch (`16acb51a`). Ersatz jeweils eins zu eins durch Accounts Receivable. |

**Kopierprobe.** Je Seite stimmen First-Blood-Bindung, Fakten und Wege
vollständig überein. In den gemeinsamen Stellungen stimmen auch die
Deckfähigkeiten und die strategische Absicht überein. Im Strategieprofil
wechselt nur die Deck-ID. Keine der beiden Standardlisten hat eine
[gebundene Taktik](../../../packages/ai/src/deck-tactics.ts#L54).
Universal Fast Advance verwendet das [automatische Playbook](../../../packages/ai/src/corp-deck-playbook.ts#L216).
Die komplette automatische Korp-Vorbereitung stimmt mit der Kopie überein,
`reviewed` ist jeweils leer. Hier entfällt also keine Sonderpräferenz.
Diese Aussage gilt nur für die gewählten Listen.

**Reichweite.** Jede Ersetzung verändert die Bindung und den Vorrat an
Einkommenskarten. Die Hauptstrategien bleiben bei R leer (aktive Absicht
`runner.neutral`), bei O und M bleiben Fast Advance, Remote Scoring und
Rush Score erhalten. Die Gegenproben prüfen einzelne Beziehungen und
ihre Leser. Aus Unterschieden zwischen den Listen lässt sich kein
Gewinn an Spielstärke ableiten. Die [KI-Eingabe](../../../packages/ai/src/runtime/ai-decision-input.ts#L291)
führt eigene Liste, Profil, Fähigkeiten und Absicht. Für die beobachteten
Entscheidungen wurde keine Auswertung von `deriveFirstBloodPaths` aufgerufen.

## Runner

Drei Klicks, neun Credits, ein Faked Hit auf der Hand, N.E.T.O. installiert,
null schlechte Publicity. Die bekannten Kartenorte wurden jeweils einzeln
verändert. Für die Suchprobe kam Mantis, Fixer-at-Large auf die Hand.
Für die knappe Auswahl blieb ein Credit. *Preying Mantis* (383) ist eine
andere Karte als die hier untersuchte Suchkarte (311).

| Frage | Zuständige Quelle und heutige Berechnung | Tatsächlicher Leser und vorgesehene Verwendung | Gegenprobe, Ergebnis und Zuständigkeit |
| --- | --- | --- | --- |
| R1 · Kann N.E.T.O. den Chip mittelbar erreichen? | [FB-03, Suchziele](../../../packages/ai/src/first-blood-directives.ts#L124) liefert zwei direkte Beziehungen. Unter den Zielen von 381 ist 311, unter denen von 311 ist 345. Die Auswahl von 381 erlaubt Events und Ressourcen. | Die [Runner-Ausrichtung](../../../packages/ai/src/runner-deck-engine-doctrine.ts#L352) erfasst neun dauerhafte und drei einmalige Suchquellen. Beide haben hier keinen zugeordneten Bedarf. Die [Deckfähigkeiten](../../../packages/ai/src/deck-capabilities.ts#L843) melden Mantis für Programm- und Brechersuche. Der [Aufbauplan](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L987) ist der **vorgeschlagene** Leser der Verbindung zum Handlimit. | Ohne Chip fehlt das zweite Ziel, ohne Mantis das Zwischenglied. In keinem Fall darf 381 selbst Hardware nehmen. FB-10 kann die beiden belegten Beziehungen für diesen Bedarf verbinden. |
| R2 · Welche Aufgabe verbraucht eine Suche? | [Suchwirkung](../../../packages/ai/src/first-blood-support.ts#L92) und [Ziele von FB-03](../../../packages/ai/src/first-blood-directives.ts#L274) ergeben für Mantis unter anderem Chip, Einkommen und Faked Hit. Die Ausrichtung kennt bereits `one_shot`. | Die [Prüfung der Suchaktion](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L1050) findet hier weder Aufbau- noch Deckungs- oder Kampagnenplan mit gebundenem Ziel. Die [allgemeine Auswahl](../../../packages/ai/src/runtime/search-choice-option.ts#L188) bewertet nach Öffnung die sichtbaren Optionen einzeln. | Trotz legaler Suchaktion auf der Hand fehlt ein Zielplan. Ohne Chip bleiben andere Ziele. Ein Einsatz erlaubt genau eine Wahl. FB-10 kann die Alternativen an **derselben** Suchquelle ausweisen. Der Aufbauplan entscheidet über den Einsatz. |
| R3 · Kann noch ein Chip im Stapel sein? | [Bestandsberechnung](../../../packages/ai/src/runner/hand-development/stack-supply.ts#L9) zieht bekannte Exemplare außerhalb des Stapels ab und lässt bereits in Hand oder Rig vertretene Definitionen weg. | [Strategische Suchziele](../../../packages/ai/src/runner/hand-development/strategic-program-search-targets.ts#L32) verwenden diese Funktion für passende Suchen. In den untersuchten Entscheidungen wurde sie nicht aufgerufen. | Separater Aufruf mit derselben KI-Eingabe liefert 345 nur bei möglichem Restbestand. Hand, Rig und Heap entfernen 345 aus diesem Ergebnis. Im Rig wirkt der Chip bereits, im Heap steht er der Stapelsuche nicht zur Verfügung. Bestehende Funktion erhalten. Der Runner prüft den Ort und den Bedarf. |
| R4 · Erreicht das Wissen die Wahl? | Das aktuelle Angebot stammt aus den LegalActions und der sichtbaren Auswahl der Engine. | [Zulassung](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L987) vor Aktivierung und [Suchauflösung](../../../packages/ai/src/runtime/selected-choices-for-decision.ts#L2974) nach Aufdeckung sind getrennte Leser. | Vorab fehlt die Erwerbsfolge, danach fehlt ein bevorzugtes Ziel. Die Erlaubnis zur Aktion, das benötigte Ziel, Finanzierung und Auswahl liegen beim Runner. Keine weitere Deckberechnung. |

### Was tatsächlich gewählt wurde

- Die Aktivierung war legal. Der Aufbauplan beanspruchte sie in keiner
  der 15 Ausgangsstellungen. Die Diagnose lautete
  `runner_filtered_stack_search_has_no_bound_acquisition_route`.
  Mit Mantis auf der Hand wechselte deren Status von `in_deck` auf
  `in_hand` und `legalNow` auf wahr. Die [zweite Diagnose](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L1506)
  lautete `runner_one_shot_search_has_no_bound_target_plan`.
- Bei verdeckt geänderter Stapelreihenfolge blieben vor der Aktivierung
  die vollständige KI-Eingabe und Entscheidung gleich. In der Gegenprobe
  lag unter den ersten vier Karten der Chip anstelle der Suchkarte.
  Nach kontrollierter Aktivierung zeigte ihn die Engine als nicht wählbar an.
- Die kontrolliert geöffneten Fenster liefen ohne vorherige Planbindung
  über `rules.window_resolution`. Die [spezielle Inspektion](../../../packages/ai/src/runner/hand-development/stack-inspection.ts#L22)
  erfasst weder N.E.T.O. mit Zurückmischen noch Mantis mit `any_card`.
  Nach der Prüfung auf [Planbindung](../../../packages/ai/src/runner/hand-development/development-choice-bindings.ts#L1095)
  ordnete `rankSearchChoiceOptions` die Angebote. Mit neun Credits
  nahm der Runner alle vier zulässigen Karten. Bei einem Credit gewann
  Loan from Chiba mit 270 vor Preying Mantis mit 180, Mantis mit −56 und
  Faked Hit mit −630. Standard, Kopie und Liste ohne Chip ergaben hier
  dieselben vier Werte.
- Nach kontrolliertem Ausspielen von Mantis nahm der Runner Loan from
  Chiba (205) vor dem verfügbaren Chip (176). Ohne Chip in der Liste
  oder mit dem Chip im Heap entfiel diese Option. Aus der Wahl folgt
  keine Aussage darüber, welche Karte in einer freiwillig geplanten
  Folge besser gewesen wäre.

### Kleinster Beitrag für FB-10

Für den Bedarf „Handlimit erhöhen“ aus den vorhandenen Zielen von FB-03
genau einen möglichen Zwischenschritt ableiten. Die Auskunft nennt die
Auswahlquelle, die einmalige Suche, deren alternative Ziele und die
Bedingungen. N.E.T.O. betrachtet vier unbekannte Karten und kostet einen
Klick sowie einen Credit je genommener Karte. Mantis kostet drei Credits
und sucht eine Karte. Der Chip kostet zwei Credits zur Installation,
erhöht das Handlimit um drei und verhindert keinen Schaden.

Die Verbindung entfällt, wenn eines ihrer Glieder fehlt. Eine zusätzliche
Kopie von Loan ersetzt den Chip nicht. Auch drei Suchkarten ergeben
keine drei Chips. Als Erstes am Eingang von
`runner.develop_board_and_hand` prüfen, ob der Plan die Auskunft für
einen konkreten Bedarf lesen kann. Der Plan muss vor dem Aufdecken mit
einer Möglichkeit und danach mit dem tatsächlichen Angebot arbeiten.
Ob und wie er eine Erwerbsfolge zulässt, bleibt offen. Kein zweiter
Planer und kein zusätzlicher Bonus für das bereits bekannte Suchsignal.

## Korp

Zwei Klicks, sechs Credits, Corporate War ohne Marker im zweiten Außenfort.
Im Ausgangsfall liegt eine aktive Vapor Ops mit zwei Markern im ersten
Außenfort. Das HQ ist leer. Bei unveränderter Liste wanderte entweder die
zweite Kopie von F&E ins HQ oder der Vorrat der ersten wurde auf null
gesetzt. In der Liste ohne Vapor Ops entfiel auch die installierte Quelle.
Dieser Fall prüft die fehlende Rolle. Er ist kein Wahlvergleich bei
gleicher Stellung.

| Frage | Zuständige Quelle und heutige Berechnung | Tatsächlicher Leser und vorgesehene Verwendung | Gegenprobe, Ergebnis und Zuständigkeit |
| --- | --- | --- | --- |
| O/M1 · Welche Partner und Ersatzquellen enthält die Liste? | [Kombinationen](../../../packages/ai/src/simulation/corp-deck-combinations.ts#L33) verbinden 559 mit fünf verschiedenen Agendakarten. Für Corporate War sind zwei Quellen und drei Partner verzeichnet. Chicago Branch, Management Shake-Up und Systematic Layoffs legen Marker, statt vorhandene zu übertragen. | M erhält die Paare über den [Strategiekontext](../../../packages/ai/src/plans/corp-strategy-context.ts#L65). [Fähigkeitsprüfung](../../../packages/ai/src/plans/corp-ability-evidence.ts#L99) könnte bei zugelassenen Alternativen konkrete Partner prüfen. Im Referenzfall wurde sie nicht aufgerufen. O verwendet hier das Playbook aus O/M2. | Eine oder null Vapor Ops ergeben eine oder null Transferquellen. Ohne Chicago Branch entfällt deren Platzierung, beide Transferquellen bleiben. Keine andere Karte der Liste ersetzt genau die Transferfunktion. Vorhandene Paare erhalten. Ein tatsächlicher Vergleich der Ersatzwege bleibt offen. |
| O/M2 · Sieht der Wertungsplan eine Bank für kurze Agenden? | [Playbook](../../../packages/ai/src/corp-deck-playbook.ts#L214) verknüpft Fast Advance, acht kurze Agenden und die Zahl der Transferquellen. | O und M prüfen [gemischten Transfer](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts#L405) über `banking` und lesen bei leerem HQ die [Anforderungen der Agenden](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts#L793). | Bei zwei und einer Quelle ist `banking` aktiv, bei null inaktiv. Fast Advance bleibt erhalten. Der Schalter unterscheidet vorhandene von fehlenden Quellen. Er gewichtet keine Reservekopie. Bestehenden Leser erhalten. |
| O/M3 · Ist ein Ersatz greifbar? | [Deckvorbereitung](../../../packages/ai/src/simulation/corp-deck-preparation.ts#L124) liefert Gruppen, knappe und gemeinsam genutzte Quellen. [Handbestand](../../../packages/ai/src/plans/corp-strategy-context.ts#L45) ergänzt die sichtbare Hand. | M ruft [Kontext und Handbestand](../../../packages/ai/src/runtime/maestro-forecast.ts#L49) ab. O ruft diesen Kontext hier nicht ab. Der mögliche [Bewertungsleser](../../../packages/ai/src/plans/corp-strategy-evaluation.ts#L14) prüft fehlende Gruppen und Handdeckung. | Für M wechselt die Gruppe `bank` von 2/0 auf 2/1 (Liste/HQ). Die aktive Quelle bleibt bei zwei Markern. `inDeck` umfasst die gesamte Liste. Zugriff, Installationszeit und Kosten bis zur Frist gehören zur Korp-Planung. |
| O/M4 · Können dieselben Marker zweimal eingeplant werden? | [FB-03](../../../packages/ai/src/first-blood-corp.ts#L180) ordnet Transfer und Auszahlung derselben Quelle zu. `sharedTools` verbindet Wertung und Finanzierung über 559. Die tatsächliche Menge liefert die Engine je Instanz. | O und M rufen die [Wertungsplanung](../../../packages/ai/src/plans/tactical-plan-corp-score-conversion.ts#L1272) mit Reservierung nach Quelle auf. Der [Konflikthinweis](../../../packages/ai/src/plans/corp-ability-evidence.ts#L245) für eine Auszahlung würde erst im [Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts#L531) entstehen. | Bei zwei Markern sind beide Aktionen derselben Instanz legal, bei null entfielen beide. Der Listenbefund bleibt gleich. Der [Schutz der Reserve bei der Finanzierung](../../../packages/ai/src/corp/score/score-counter-bank-funding.ts#L8) wurde im Ausgangsfall nicht aufgerufen. Die Alternativen zu vergleichen bleibt bei Meister. |

**Gemeinsamer Vorrat.** Eine Auszahlung verbraucht einen Marker dieser
Vapor Ops und bringt einen Credit. Von zwei Markern bliebe danach einer
für den Transfer. Die Kopie im HQ kann keinen dieser Marker ersetzen.
Das folgt aus den gebundenen Kartenwirkungen. Die Auszahlung wurde in
FB-09 nicht ausgeführt.

**Grenze des Nachweises.** Im Ausgangsfall wählten O und M den Transfer.
M erhielt die Partnerliste, aber nur eine Option mit `block = priority`
und `values = null`. Die Auszahlung gelangte nicht in diesen Vergleich.
Es gibt keinen Beleg dafür, dass M die Kopienzahlen gegeneinander abwog
oder den [Wert des Markerverbrauchs](../../../packages/ai/src/plans/corp-strategy-evaluation.ts#L324)
berechnete. O hat hier keinen entsprechenden Maestro-Vergleich.
Die [getrennte Prüfung der Vorschau aus FB-07](first-blood-fb-07.md#korp)
bleibt maßgeblich. Eine erneute Berechnung der Listenmerkmale würde
diese Grenze nicht beseitigen. Für diesen Fall kann FB-14 den vorhandenen
Listenbefund übernehmen. Der Nutzen für die Wahl bleibt bis zu zwei
tatsächlich bewerteten Verwendungen offen.

## Nachweis und Grenzen

Die lokale Ablage unter `docs/Berichte/Projekt-First-Blood/FB-09/8df7ca0434/`
im Hauptcheckout enthält `probe.mjs`, `check.mjs`, beide Messungen,
die Anleitung zur Wiederholung, die geprüften Beobachtungspunkte und `verified.json` mit SHA-256-Werten.
Die Prüffälle verwenden die Engine mit aufgebauten Stellungen und je
Entscheidung zurückgesetztem KI-Speicher. Seeds sind `fb-planreview-1`
und `fb-phase2-transfertest`. Es sind keine vollständigen Partien.

- 30 Runner-Entscheidungen, sieben für Oldboy und sieben für Maestro.
  Im unveränderten Lauf und im Lauf mit Aufzeichnung waren Eingaben,
  Zustands-Hashes, Entscheidungen und die Ergebnisse der aufgelösten
  Suchfenster identisch. Keine Zeitüberschreitung und kein Fallback.
- 15 kontrollierte Öffnungen und 15 anschließende Auflösungen stimmten
  im Engine-Replay jeweils mit dem Zustandshash überein. Die freie
  Ausgangswahl wurde separat erhoben. Die Korp-Aktionen wurden hier nur
  ausgewählt. Die Ausführung dokumentiert FB-07.
- Ein beobachteter Funktionsaufruf belegt den erreichten Pfad. Ob ein
  einzelner Wert die Entscheidung verändert, erfordert den
  [gesonderten Vergleich](projekt-first-blood-phase-2.md#vergleich-für-zusätzliches-deckwissen).
  Die Ergebnisse gelten für die genannten Profile, Listen und Fenster.
