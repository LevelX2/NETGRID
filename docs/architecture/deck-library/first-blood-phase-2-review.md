# First Blood · Entscheidungen aus dem Review zu Phase 2

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

[Arbeitsplan](projekt-first-blood-phase-2.md) · [Startauftrag für FB-07](first-blood-phase-2-start.md)

Die folgenden Entscheidungen betreffen den [abgeschlossenen ersten Abschnitt](first-blood-fb-08-fb-14.md).
Für die weitere Aufgabenteilung gilt [Fassung 3](projekt-first-blood-phase-2.md#reihenfolge-und-abhängigkeiten).

**Entscheidung für den ersten Abschnitt.** Beim Runner untersuchen wir
einen verpassten, sofort erreichbaren Sieg. Bei der Korp klären wir getrennt,
ob Maestro die fraglichen Alternativen vergleichen kann. Nach FB-07 und
einem gesondert beauftragten Versuch in FB-08 werten wir den Abschluss
in FB-14 aus. Erst danach entscheiden wir über weitere Untersuchungen.

## Worauf sich der Beschluss stützt

Die Gutachten A (Spielqualität und Versuch) und B (Architektur und Abschluss)
prüften die Planfassung 1 bei `5d44a373da` statisch. Die ergänzenden
Gegenproben verwendeten die echte Entscheidungsfunktion des Servers und
gezielt hergestellte, geprüfte Engine-Stellungen. Die Wiederholung auf
`78e01b64bb` nach der Chronik-Integration ergab dieselben Ausgaben.
Sie zählt als Bestätigung derselben Fälle.

| Gegenproben je Durchlauf | Replay-Prüfungen | Was damit belegt ist |
| --- | ---: | --- |
| Fixer, zwei Punktestände, zwei Hände, zwei Stufen | 16 | Je eine freie Wahl und ein kontrolliert gespielter Treffer |
| Agendaziel sechs | 1 | Eine erzwungene Regelkontrolle |
| Verdeckte Abwehr | 6 | Zwei freie Entscheidungen und vier kontrollierte Fortsetzungen |
| Vapor Ops, zwei Klickstände und zwei Korp-KIs | 8 | Jede Wahl mit und ohne zusätzliche Aufzeichnung |
| **Summe** | **31** | Jeder Verlauf erreichte im eigenen Replay denselben StateHash. |

Es gab keine vollständige Partie, keinen Nachweis des selbstständigen
Aufbaus, keinen Worker-Wechsel, keinen Serverneustart und keine unabhängige
Abnahme mit zurückgehaltenen Listen. Verschiedene verdeckte Ausgangslagen
dürfen unterschiedliche Hashes haben. Die Skripte prüfen zum Teil gezielt
das alte Fehlverhalten. Nach einer Korrektur müssen die fachlichen
Erwartungen aus dem Arbeitsplan gelten.

Die Originale liegen lokal im **Hauptcheckout** unter
`docs/Berichte/Projekt-First-Blood/Phase-2-Review-5d44a373da/`.
`Auswertung.md` enthält die Zusammenführung, `A-Spielstaerke.md` und
`B-Architektur-und-Abschluss.md` die Gutachten. `Gegenproben.md` enthält
beide Skripte, Seeds, Aufbau und Ausgaben. Die lokalen Berichte bleiben
außerhalb von Git. Die folgenden Befunde und die Prüffälle im Plan sind
auch in einem frischen Checkout verfügbar.

## Runner

TRQ 14 Fixer gegen Express Shutdown, Unlimited, `originalset_proteus`,
`modern_open`, sieben Agendapunkte. Bei sechs Punkten Schlechter Publicity,
fünf Credits und einem Klick war Faked Hit verfügbar. Die Hand enthielt
nur diese Karte oder zusätzlich Loan from Chiba und N.E.T.O. Auf `normal`
und `hard` begann der Runner stets einen Run auf F&E. Die Alternative
gewann viermal, zweimal trotz Flatline. Über den Ausgang der begonnenen
Runs ist nichts bekannt.

| Beobachtung | Schluss für die Diagnose |
| --- | --- |
| Die Aktions-IDs stimmten überein. Der offene Zähler an der Korp-Identität war sichtbar. Der separat berechnete Kandidat kannte den Beitrag von einem Punkt. | Die Information ist in Teilen vorhanden. Überprüfen, welche Teile den zuständigen Plan tatsächlich erreichen. Das Guthaben für den nächsten Run ist ein anderer Wert. |
| In der gefilterten Aktion fehlte `badPublicityAdded`. Das [Schwellenmodell](../../../packages/ai/src/actions/random-bad-publicity-model.ts) ergab `unknown`. Die separat nachgerechneten [Signale](../../../packages/ai/src/runner/terminal-win/terminal-win-signals.ts) waren leer. Die [vier Abschlussbedingungen](../../../packages/ai/src/runner/terminal-win/terminal-win-types.ts) enthalten keinen Publicity-Sieg. | Es fehlt ein passender Gewinnvorschlag. Die Nachrechnung belegt keine ursächliche Verwendung des Schwellenfelds im laufenden Plan. Eine bloße Ergänzung des Felds wäre unbegründet. |
| In der freien Entscheidung ordnete [`runner.economy`](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts) die Karte als `explicitly_nonproductive` ein. Grund war `runner_self_damage_economy_requires_bound_parent_funding`. Gewählt wurde `plan_first.runner.pressure_central`. | Die Einstufung betrifft zunächst den Wirtschaftsweg. Ob sie auch einen gültigen Abschluss verdrängen würde, muss der Vergleich im zuständigen Plan zeigen. Den Schutz vor ungebundenem Selbstschaden erhalten. |
| Die [Risikobegründung](../../../packages/cards/src/specs/proteus/onr_proteus_108_faked-hit.card-spec.ts) verlangt fälschlich das Überleben. Der [Compiler](../../../packages/ai/src/hint-compiler/risk.ts) liest für dieses Merkmal die Risikokennung. Die [Siegprüfung](../../../packages/engine/src/game/win-conditions.ts) gibt sieben Punkten Vorrang. | Der Text verdient eine getrennte Korrektur mit Prüfung der [Analysebindung](../../../packages/ai/src/first-blood-facts.ts). Sein Einfluss auf die Wahl ist unbelegt. In FB-07 bleiben Karten und Hints unverändert. |

**Zusätzlicher Abgleich mit dem Code.** Der
[Abschlussplan](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
prüft die angebotene Aktion beim Aufbau seiner Kandidaten erneut. Nach
den drei Sonderfällen verlangt er ausdrücklich einen unmittelbaren
Agendapunkt. Ein neuer Signaltyp allein käme dort nicht durch. Zudem
prüft der Zweig für ungebundenen Selbstschaden die Finanzierungsbindung,
ohne dort die bereits ermittelten Abschlussaktionen auszunehmen.
Darum müssen Vorschlag, Zuständigkeit und Ausführung gemeinsam geprüft
werden. Ob die Einstufung allein einen gültigen Plan verhindert, ist offen.

Die verdeckten Testkarten wurden für die [Regelprobe](../card-rules/runner-bad-publicity.md)
eingesetzt. Die Gleichheit der Eingaben bei sechs Punkten ist belegt.
Beide Male fehlte der Abschlussvorschlag. Ob ein künftiger Vorschlag die
Abwehr korrekt als möglich einstuft, bleibt zu prüfen. Ein von der Korp
bezahlter Schutz nach Frame-Up belegt keine freie Runner-Wahl bei Faked Hit.

## Korp

Universal Fast Advance gegen Fixer, Unlimited, `originalset_classic_proteus`,
leeres HQ, sechs Credits, gerezzte Vapor Ops mit zwei Markern, installierte
Corporate War ohne Marker, zwei oder drei Klicks. OldBoy und Maestro auf
`hard` wählten in beiden Lagen über `corp.score_agenda` den Transfer.
Geprüft wurde die Auslösung. Eine vollständige Wertung oder spätere
Schutzzahlung wurde in diesen Fällen nicht verfolgt.

1. **Zulassung.** Die Engine bot Entwickeln, Auszahlung und Transfer an.
   Maestros [Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   meldete `priority`, eine Option, keine Werte. Eine Kontextabfrage,
   kein Vorschauzug. Für die Auszahlung fehlte ein offener Bedarf oder
   gebundener Plan. `bound_score` und `single_purpose` sind weitere
   mögliche Sperren. In den beiden Messungen lautete der Grund `priority`.
2. **Reichweite.** In separaten direkten Abfragen war Entwickeln bekannt.
   Sowohl Auszahlung als auch Transfer ergaben `outside_forecast`.
   [Vapor Ops](../../../packages/cards/src/specs/originalset-v1/onr_v1_347_vapor-ops.card-spec.ts)
   zahlt gegen einen Marker ohne Klick aus und kann mit einer Aktion
   Marker verschieben. Die [Vorschau](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
   unterstützt diese Aktivierungen nicht. Die
   [Auskunft zur Markerquelle](../../../packages/engine/src/game/view/visible-corp-counter-bank-preparation-quote.ts)
   kann beide Nutzungen dem gemeinsamen Wertungsplan beschreiben.

Damit kann die Korp den Transfer ausführen, obwohl Maestro keine beiden
Verwendungen gegeneinander bewertet hat. Eine Änderung der Priorität
würde die fehlende Berechenbarkeit nicht beheben. Die Vorprüfung darf
mit einer lokalisierten technischen Grenze enden. Eine frühere Wahl
zwischen Vorbereitungen, ein Versuch im gemeinsamen Wertungsplan oder
eine Erweiterung der Vorschau wären jeweils eigene Fragestellungen.

## Welche Empfehlungen wir eingrenzen

| Vorschlag | Entscheidung und Begründung |
| --- | --- |
| Verbesserung beim Runner sei bereits nachgewiesen | Belegt ist die verpasste Gelegenheit. Eine geänderte KI muss die Wahl erst selbst treffen. Die [historischen acht Listen](first-blood/nachweise.md#publicity-im-decklabor) gewannen 353 von 2.141 Partien, keine über Publicity. Die Zahl der Chancen fehlt. |
| Zusätzliche Ursache im eigenen Zug berücksichtigen | Übernommen. Eine legale Suche kann mangels Erwerbsfolge zurückgestellt werden. Das erhält ein eigenes Diagnoseergebnis und einen Haltepunkt. Für ein weiteres Entwicklungspaket fehlt bisher der Befund. |
| Mehr Deckwissen und dauerhafte Ziele testen | Bedingt übernommen. Erst die bisherige Nutzung bis zur Wahl verfolgen. Bei neuen Lesern ihre Wirkung ohne Zusatzmerkmal isolieren. Bei neuen Zielen mit einer Neuberechnung derselben Lage vergleichen. |
| Wechselwirkung zwischen Planung und Wissen prüfen | Nur bei begründetem Verdacht denselben Fall mit beiden Planungen und jeweils beiden Wissensständen prüfen. Sonst genügt der kleinere, gezielte Vergleich. |
| Umfang und Aufwand festlegen | Die Schätzung von B für den ersten Runner-Abschnitt liegt bei rund **4–8 Personentagen**. Sie umfasst 1–2 für FB-07 Runner, 2–5 für FB-08 und ½–1 für FB-14. Die reine Vorbereitung und Auswertung aus A überschneidet sich damit. Die Korp-Vorprüfung (B grob 1–2 weitere Personentage), Vorschauausbau, dauerhafter Speicher, Spielstärkeserie und Produktivumstellung sind ausgenommen. Keine Terminzusage. |

Die Aussage zur Spielstärke bleibt offen. Soweit vorhandene Verläufe es
zulassen, kann man für die Priorisierung je Partie getrennt zählen, ob
sechs Punkte, eine bezahlbare Schlussaktion und ein aus damaliger Sicht
sicherer Sieg vorlagen. Nicht rekonstruierbare Fälle getrennt ausweisen.
Diese Zählung ist keine Voraussetzung für FB-07.

**Reichweite für die Anzeige.** Die [Prüfung beim Webstart](../../../apps/web/lib/first-blood-build.ts)
bindet den Hinweis an die Spielsoftware von `40c863633e`. Beim erneuten
Reviewlauf auf `78e01b64bb` hatten sich unter anderem Engine-Dateien
geändert. Nach [FB-05](first-blood/deckauswahl.md) bleibt bei dieser Abweichung
der KI-Hinweis aus. Die erfolgreiche Wiederholung der Gegenproben
aktualisiert diese Bindung nicht. Eine Änderung der Anzeige gehört
außerhalb des ersten Versuchs gesondert geprüft.
