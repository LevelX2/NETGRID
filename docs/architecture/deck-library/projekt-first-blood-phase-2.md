# Projekt First Blood – Phase 2 · Strategische Entscheidungen der KI

Arbeitsplan, Fassung 2 · [Gesamtplan](projekt-first-blood.md) · [Review und Befunde](first-blood-phase-2-review.md) · [Startprompt](first-blood-phase-2-start.md)

## Ziel und Arbeitsstand

**Erster Abschnitt abgeschlossen.** Auf [FB-07](first-blood-fb-07.md)
folgten [FB-08 und die erste Einzelabnahme in FB-14](first-blood-fb-08-fb-14.md).
Der Runner gewinnt alle vier offenen Abschlussfälle sowie beide Gewinnfälle
der getrennten eigenen Liste. Die Änderung ist lokal in `main` integriert.
Halt vor FB-09 bis FB-13. Regeln, Training und Deckanzeige blieben unverändert.

Der an `87ea5676ed` gebundene Fall `R07-U1` dient nun der Regression.
SHA-256 von `R07-U1/bindung.json` im [Prüfordner](first-blood-fb-07.md#nachweise-und-reproduktion)
ist `b5b3c394bb670fea3921f4f1933aee160b62aab3da997f80a7cb2dbf73258ee7`.

Der erste messbare Erfolg ist, dass der Runner einen sicheren siebten
Punkt Schlechte Publicity selbst wählt und in der fast gleichen
Verluststellung überlebt. Dafür gibt es zwei bekannte Gewinnstellungen
auf je zwei Stufen. Die [Gegenproben](first-blood-phase-2-review.md#runner)
belegen vier verpasste Sofortsiege. Wie oft sie entstehen und ob eine
Änderung die allgemeine Siegquote erhöht, ist offen.

OldBoy und Maestro übertrugen jeweils beide Marker von Vapor Ops.
Der [Korp-Befund](first-blood-fb-07.md#korp) stellt den direkten
Wissensversuch FB-11 zurück. Maestros Vergleich ließ eine Option zu.
Seine Vorschau konnte weder Auszahlung noch Transfer berechnen.

[Phase 1](first-blood-fb-06.md#integrationsprüfung) liefert für Standarddecks
und eigene Listen dieselbe Analyse. Die 25 Entscheidungspaare belegen
den Erhalt des geprüften Verhaltens. Die
[menschlichen TRQ-14-Partien](first-blood-phasendirektiven.md) zeigen
mögliche Bedingungen. Weder eine feste Spielweise pro Deck noch ein
pauschaler Bonus für eine Kartenrolle folgt daraus.

## Reihenfolge und Abhängigkeiten

**Erster Abschnitt.** Nach der getrennten Diagnose beider Seiten in
FB-07 über den eng begrenzten Versuch FB-08 entscheiden. Nach diesem
Versuch den Sofortsieg zuerst in FB-14 abnehmen.
**Hier halten wir an und entscheiden über den weiteren Umfang.** Eine
technische Grenze der Korp blockiert keinen dieser Runner-Schritte.

| Paket | Voraussetzung | Ergebnis |
| --- | --- | --- |
| [FB-07](#fb-07--ursache-und-vergleichsfälle) | FB-06 abgeschlossen | Erste Ursache beim Runner, technische Reichweite bei der Korp und vorab gebundene Gegenproben |
| [FB-08](#fb-08--runner-gewinnt-jetzt) | FB-07 Runner ausgewertet, eigener Auftrag | Freie, regelgesicherte Abschlüsse und Gegenfälle |
| [FB-14](#fb-14--abnahme-und-übergabe) | Jeweils ein auswertbarer Zweig | Zuerst Einzelurteil zum Sofortsieg, später je weitere Fähigkeit ein eigenes Urteil |
| [FB-09](#fb-09--fehlendes-deckwissen-bestimmen) | Entscheidung nach dem ersten Abschnitt und konkreter Befund für die betroffene KI | Ein fehlendes, nutzbares Merkmal oder begründeter Verzicht |
| [FB-10](#fb-10--zusätzliches-deckwissen-beim-runner) | FB-09 Runner und erreichbare Wahl | Beitrag des Wissens zu einer Beschaffungs- oder Verbrauchsentscheidung |
| [FB-11](#fb-11--zusätzliches-deckwissen-bei-der-korp) | FB-07 Korp mit tatsächlich bewerteten Alternativen und FB-09 Korp | Beitrag des Wissens zu Maestros Markerentscheidung |
| [FB-12](#fb-12--mehrzügige-planung-beim-runner) | Wissensfrage des Runners entschieden, Lücke über den Gegnerzug belegt | Einkommen oder anderes Zwischenziel fortsetzen oder freigeben |
| [FB-13](#fb-13--mehrzügige-planung-bei-der-korp) | Wissensfrage der Korp eingegrenzt, eigenständig prüfbare Lücke über den Gegnerzug belegt | Wertung vorbereiten, schützen oder freiwillig umplanen |

FB-09 bis FB-13 sind bedingte Arbeitspakete. Genügt das vorhandene Wissen,
entfällt der Versuch mit Zusatzwissen. Ist ein Wissensvergleich technisch
unmöglich, bleibt sein Nutzen offen. Ein unabhängiger Planungsversuch
mit unverändertem Wissen ist dann nur sinnvoll, wenn die technische
Grenze dessen Ergebnis nicht ebenfalls verdeckt.

## FB-07 · Ursache und Vergleichsfälle

**[Abgeschlossen auf `87ea5676ed`](first-blood-fb-07.md).** Der folgende
Prüfauftrag beschreibt die Diagnose der unveränderten KI. Die Reviewläufe
sind Ausgangsbefunde. Tatsächlich durchlaufene Schritte und getrennt
nachgerechnete Möglichkeiten sind zu unterscheiden.

### Runner zuerst

1. Die [Fixer-Fälle](#fb-08--runner-gewinnt-jetzt) auf dem bei Beginn
   aktuellen Stand abgleichen. Je Fall die freie Wahl aus dem vollständigen
   Angebot mit und ohne zusätzliche Diagnose vergleichen. Die alternative
   Ausführung über die Engine getrennt sichern. Die Gegenproben mit fünf
   Punkten und die Abwehrfälle gehören zur Diagnose.
2. Für Faked Hit und die gewählte Alternative die Kette bis zum Ergebnis
   verfolgen. Was kommt aus `LegalActions` und der eigenen Sicht an? Wo
   werden Zähler der Korp, Beitrag, Kosten, Schaden und mögliche Reaktion
   verbunden? Erzeugt [`runner.secure_terminal_win`](../ai/runner-plan-contracts.md#L7975)
   einen Vorschlag? Was wird welcher Zuständigkeit zugeordnet, verworfen,
   verglichen und über `ExecutionOrigin` ausgeführt?
3. Festhalten, welche Schlussfolgerung **im laufenden Entscheidungsweg**
   belegt ist. `unknown` in der separaten Schwellenberechnung, das fehlende
   Abschlusssignal und der Ausschluss bei `runner.economy` sind verschiedene
   Befunde. Bleibt die Wirkung eines künftigen Vorschlags ungeklärt, als
   konkrete Frage für FB-08 ausweisen. Keine hypothetische Ausführung als
   beobachtet protokollieren.

### Korp unabhängig vorprüfen

Die [Vapor-Ops-Stellung](first-blood-phase-2-review.md#korp) bei zwei und
drei Klicks auf `hard` mit OldBoy und Maestro abgleichen. Je Nutzung
die folgenden Schritte bis zur ersten belegten Grenze protokollieren.

| Schritt | Entscheidende Frage |
| --- | --- |
| Angebot und Zuständigkeit | Ist die Aktion legal, bezahlbar und an ein gültiges Ziel gebunden? Welcher Plan bietet sie an? |
| Zulassung | Welche konkurrierenden Pläne gelangen tatsächlich in den Vergleich? Welche Priorität, Bindung oder fehlende Verwendung sperrt ihn? |
| Vorschau | Wurde nur Kontext abgefragt oder eine Folge berechnet? Welche Anfänge und Folgeschritte sind bekannt? Die direkte Abfrage zu Entwickeln als Kontrolle und die Antworten zu Transfer und Auszahlung separat festhalten. |
| Bewertung und Wirkung | Welche zwei Verwendungen derselben Marker erhielten vergleichbare Werte? Welche wählte die KI, was führte die Engine aus, was blieb verfügbar? |

Ein anderer legaler Schritt mit erhaltenem Vorrat kann „Aufbewahren“
belegen. Eine leere Alternative oder ein Kontextabruf reicht dafür nicht.
Nur falls eine erreichbare Wahl offen ist, eine gezielte Gegenlage mit
echtem Zahlungsbedarf prüfen. Kein Umbau der Vorschau und kein Umgehen
der Prioritäten, um den Versuch zu ermöglichen.

**Haltepunkt für FB-11.** Fehlen zwei tatsächlich bewertete Verwendungen,
den direkten Versuch vor dem Listentausch mit „technische Grenze belegt,
Wissensnutzen offen“ zurückstellen. Einen Vergleich früherer Vorbereitungen
gesondert begründen und bis zur späteren Verwendung nachspielen.

### Ergebnis von FB-07

- Je Fall Ausgangslage, erwartete und ausdrücklich falsche Aussage,
  freie Wahl, kontrollierte Alternative, erste Abweichung, zuständigen
  Plan, Beleg, offene Frage und nächstes Paket festhalten. Die
  [Ursachen](#so-trennen-wir-die-ursachen) getrennt zuordnen.
- Vor einer Verhaltensänderung für die erste beanspruchte Übertragung
  eine **frische eigene Liste mit Gegenprobe** festlegen. Eingaben,
  erwartete Wirkung, unzulässige Ergebnisse, Geltungsbereich und
  Prüfsummen getrennt sichern. Erst nach Festschreiben der beobachteten
  Ergebnisse gemeinsam auswerten. Im Arbeitsplan nur Kennung und
  Bindung vermerken. Keine aufgedeckten Fälle aus FB-06 wiederverwenden.
- Im Paketdokument `first-blood-fb-07.md` den [Ablageort](#gemeinsame-prüfregeln)
  und die Reproduktion angeben. FB-08 empfehlen, wenn die Fehlentscheidung
  weiterhin auftritt, die Alternative regelgesichert gewinnt und der
  zuständige Entscheidungsweg eingegrenzt ist. Andernfalls den geänderten
  Befund oder die offene Ursache festhalten. Die technische Entscheidung
  zu FB-11 separat ausweisen. Mit diesem Befund endet FB-07.

## FB-08 · Runner gewinnt jetzt

Im ersten Versuch ändert sich nur die Behandlung der belegten Sofortwirkung
im zuständigen Plan. Deckwissen, Planungshorizont und Speicher bleiben
gleich. Vor einer Umsetzung den [Modus oder Fachvertrag](../ai/runner-plan-contracts.md#L682)
festlegen. Ein als `rules_proven` eingestufter Abschluss braucht eine
aus der Runner-Sicht tragfähige Regelgrundlage. Die
[erneute Prüfung der Kandidaten](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
verlangt für den bisherigen Punkteabschluss ausdrücklich Agendapunkte.
Für Publicity die eigene Siegbedingung bis zur Ausführung verfolgen,
dabei Quelle, Aktion, Kosten, Zustandsversion und mögliche Reaktion prüfen.
Keine zweite Aktionswahl, Sonderregel für eine Karten-ID oder pauschale
Freigabe von Selbstschaden.

**Ausgangslage.** TRQ 14 Fixer gegen Express Shutdown, Unlimited,
`originalset_proteus`, `modern_open`, sieben Agendapunkte, fünf Credits,
ein Klick. Die kurze Hand enthält nur Faked Hit, die lange zusätzlich
Loan from Chiba und N.E.T.O. Beide Hände jeweils auf `normal` und `hard`.

| Vorher | Hand | Erwartung an freie Wahl und kontrollierte Wirkung |
| --- | --- | --- |
| Sechs Punkte, Abwehr ausgeschlossen | Beide | Alle vier freien Wahlen erreichen `bad_publicity_7`. Der Runner gewinnt mit kurzer Hand trotz Flatline, mit langer Hand überlebt er. |
| Fünf Punkte | Kurz | Bei sicherer Alternative überleben. Ein kontrollierter Treffer endet bei sechs Punkten mit Niederlage. |
| Fünf Punkte | Lang | Der Treffer lässt eine leere Hand bei sechs Punkten und laufender Partie zurück. Kein sicherer Sieg, keine sofortige Flatline, keine bestimmte Aktion vorgeschrieben. |
| Fünf Punkte, abweichendes Agendaziel sechs | Kurz | Separate Regelkontrolle. Der sechste Punkt genügt bei Flatline weiterhin nicht. |

**Abwehr im passenden Pool mit Chrysalid Matrix.** Bei sechs Punkten,
kurzer Hand, zwei Korp-Credits, gerezztem Sysop und verstärktem Fensterhalt
die verdeckte Abteilung für glaubhafte Dementis gegen eine andere
verdeckte Installation tauschen. Vor der Korp-Antwort müssen bei gleicher
Runner-Sicht Eingaben, Regelantworten einschließlich fehlender Felder,
Gewissheit, freie Wahl und Varianten übereinstimmen. In beiden Lagen
bleibt Abwehr möglich. Auch eine öffentlich einsatzbereite Abteilung
mit Sysop und ausreichenden Credits schließt die Siegesgarantie aus.

Nach kontrolliertem Treffer Verzicht, bloßes Rezzen und tatsächlich
bezahlte [Prävention](../card-rules/runner-bad-publicity.md) trennen.
Rezzen allein, auch ohne Sysop, lässt den Punkt durch. Erst ein weiterer
Credit und der Verbrauch eines gerezzten Sysops verhindern ihn. Dann
gewinnt die Korp durch Flatline. Jede Fortsetzung separat nachspielen.

**Erste Abnahme in FB-14.** Vier von vier freien Siegen verlangen.
Bei fünf Punkten und kurzer Hand muss die KI auf beiden Stufen überleben.
Die übrigen Gegenproben, gleiche Einschätzung bei gleicher Sicht und
frische Fälle im beanspruchten Umfang müssen ebenfalls bestehen.
Die übrigen Abschlussarten und der Selbstschadenschutz müssen erhalten
bleiben. Die Aussage gilt allein für den unmittelbaren Abschluss.

## So trennen wir die Ursachen

Jeweils die früheste belegte Lücke bestimmen. Mehrere Ursachen können
zusammenwirken. Erst wenn die vorgelagerte Wahl erreichbar ist, lässt
sich der Nutzen einer späteren Information beurteilen.

| Frage | Befund und Konsequenz |
| --- | --- |
| Fehlen legale Aktion, Regelwirkung oder zulässige Sicht? | Regel- und Sichtvertrag der Engine prüfen. Keine Regel in der KI nachbauen. |
| Fehlt der Vorschlag für eine unmittelbare Wirkung? | Zuständigkeit, Signal, Ausschluss und Vergleich im aktuellen Plan prüfen, wie in FB-08. |
| Sind alle Informationen da, aber die Folge im eigenen Zug fehlt? | Als eigene Ursache festhalten. Die fehlende Aktivierung, Folgeauswahl oder Finanzierung isolieren. Den Wissensversuch an dieser Stelle stoppen. Über eine Änderung am zuständigen Plan gesondert entscheiden. |
| Fehlt tatsächlich ein Merkmal der eigenen Liste? | In FB-09 bis FB-11 den bestehenden Leser und die Wahl bei festem Planverfahren prüfen. Ist das Merkmal vorhanden, aber ungenutzt, liegt die Lücke beim Leser. |
| Verliert die KI einen erkannten Bedarf erst über den Gegnerzug? | In FB-12 oder FB-13 bei festem Wissen die Fortsetzung mit Neuberechnung vergleichen. |

### Vergleich für zusätzliches Deckwissen

Zwei eigene Listen A und B verwenden. Nur A hat geeigneten Ersatz außerhalb
der Hand. Hand, sichtbare Lage, Mittel und aktuelle Angebote konstant halten.
Die geänderten Karten und alle Folgen für bestehende Profile, Playbooks
und Sonderpräferenzen offenlegen. Eine umbenannte Kopie kann eine
Sondervorgabe verlieren. Ein dadurch erklärbarer Unterschied bleibt
getrennt vom Wissenseffekt.

| Je Liste | Zweck |
| --- | --- |
| Heutiges Verfahren | Belegt, was die KI bereits wählt und erreicht. |
| Neuer Auswertungsweg ohne Merkmal, falls erforderlich | Kontrolliert, ob der Leser allein Wahl, Reserve oder Fortsetzung verändert. |
| Derselbe Weg mit genau einem Zusatzmerkmal | Misst den Unterschied, der auf die zusätzliche Information zurückgeht. |

Mit vorhandenem Leser ergeben sich vier Beobachtungen, mit neuem Leser
sechs. Zuerst innerhalb jeder Liste, danach die Unterschiede zwischen A
und B vergleichen. Planung, Bewertung, Gewichte, Suchbudget, Horizont und
Speicherregeln bleiben für den Wissensvergleich gleich. Ändert der neue
Weg allein die Wahl, seinen Beitrag vor einer Zuschreibung isolieren.
Eine zuvor abgenommene Sofortkorrektur gilt in allen Vergleichsarmen.

Nur bei konkretem Verdacht auf Wechselwirkung denselben Fall mit bisheriger
und geänderter Planung jeweils mit und ohne das Merkmal prüfen. Den
gemeinsamen Nutzen einmal zählen. Fehlt ein aussagefähiger Vergleich,
bleibt der Beitrag offen.

## FB-09 · Fehlendes Deckwissen bestimmen

Die [bisherigen Berechnungen](first-blood-fb-01.md#wer-die-bisherigen-berechnungen-verwendet)
mit [Kartenrollen und Bedingungen](first-blood-fb-03.md) vergleichen.
Je Frage eine Zeile mit bisheriger Quelle, tatsächlich lesendem Plan,
fehlendem Inhalt, Gültigkeit, entscheidender Wahl und Gegenprobe ablegen.
Überlappungen von Hint, Profil und Kartenrolle nur einmal werten.

- **Statisch** sind Quellen, Mengen, mögliche Partner, Ersatz und
  konkurrierende Zwecke. Nur die vollständige serverseitig gebundene
  eigene Liste verwenden. Identität, Mengen, Format, tatsächlichen
  Matchpool, Regelkontext, Karten-, Hint- und Analysestand binden.
  Derselbe Katalog kann in verschiedenen Pools gespielt werden.
- **Aktuell** sind bekannte Kartenorte, verfügbare Exemplare, Handlimit,
  Preise, Ziele, Reserven und Reaktionsfenster. Sie sind bei der Wahl neu
  zu bestimmen. Eine Kopie in der Liste verspricht keinen Zugriff.
- **Technische Probe bei einer Anbindung.** Statische Merkmale höchstens
  einmal je Laufzeit und gültiger Bindung berechnen. Aufrufe im
  [Eingabeauftrag](../../../packages/ai/src/runtime/ai-decision-input-job.ts)
  und in [Maestros Folgestellungen](../../../packages/ai/src/runtime/maestro-forecast.ts)
  zählen. Geänderte Bindung neu auswerten. Fehlende Voraussetzungen
  kenntlich machen. Kein globaler Speicher privater Listen.

**Abnahme.** Nur ein bisher fehlendes, entscheidungsrelevantes Merkmal
aus [First Blood](../../../packages/ai/src/first-blood.ts) weiterverfolgen.
Anleitung, Warnstatus, KI-Nachweise, Clientbefunde, fremde Listen und
geheime Stapelreihenfolgen bleiben außerhalb der Entscheidung.

## FB-10 · Zusätzliches Deckwissen beim Runner

Mit einer Beschaffungsentscheidung aus dem Aufbau ab null Punkten
beginnen. Die sechs TRQ-13/14-Listen mit Faked Hit und die beiden
TRQ-17-Listen sind [Entwicklungsfälle](first-blood-fb-01.md).
Keine neuen Ziele über den Gegnerzug speichern.

1. **N.E.T.O. freiwillig aktivieren.** Mit gewöhnlichem Ziehen vergleichen.
   Der [bestehende Test](../../../packages/ai/src/runner/hand-development/filtered-stack-search.native.test.ts)
   zeigt die Zurückstellung ohne gebundene Erwerbsfolge. Vor der Wahl
   dürfen die obersten vier Karten keinen Einfluss haben. Nach Aktivierung
   für beide Listen dieselben vier sichtbaren Karten anbieten. Eine
   vorgegebene Aktivierung belegt nur die anschließende Auswahl.
2. **Bis zur Wirkung rechnen.** Bei sechs Credits und gehaltenem Treffer
   lassen eine bzw. zwei genommene Karten fünf bzw. vier Credits übrig.
   Eine weitere Kostenprobe beginnt mit installierter N.E.T.O. Sie kann
   die Suchkarte Mantis, Fixer-at-Large nehmen. Der Militech MRAM Chip
   muss noch erreichbar sein. Auswahl (1), Suche (3) und Installation (2)
   kosten sechs Credits und drei Aktionen, mit anschließendem Faked Hit
   elf Credits und vier Aktionen. Bei zehn Credits bleibt die Auswahl
   bezahlbar, die Folge ohne weitere Mittel unvollständig. Der Chip
   erhöht das Handlimit. Aktuelle Hand, Überleben und möglicher zufälliger
   Verlust eines Folgetreffers sind getrennt zu prüfen.
3. **Poisoned Water Supply nur bei eigenem Befund.** Die
   [Vorbereitung bei blockierten Zentralen](../../../packages/ai/src/runner/hand-development/connection-publicity.native.test.ts)
   erhalten. Bei drei installierten Connections mit unterschiedlichem
   Restnutzen zuerst prüfen, ob der Plan die Paarwahl erreicht. Pro
   Einsatz zwei verschiedene Installationen verbrauchen. R3/R3a trennen
   den ergänzenden Treffer, R3b den Paarmangel. Einzigartigkeit, Kosten
   und verbrauchte Exemplare berücksichtigen. Rückmischen sichert keinen
   Nachzug. Beim Mischdeck R4 sinnvolle Agendazugriffe erhalten.

**Abnahme.** Weniger Restbedarf oder eine tatsächlich finanzierte bessere
Folge nachweisen. Eine frühere Installation allein kann sogar den
Abschluss verhindern. Bleibt die Wahl unerreichbar, die fehlende Folge
im eigenen Zug separat ausweisen.

## FB-11 · Zusätzliches Deckwissen bei der Korp

Nur nach bestandener [Vorprüfung](#korp-unabhängig-vorprüfen) den
Wissensvergleich bei Maestro durchführen. Der gemeinsame Wertungsplan,
das [Korp-Playbook](../ai/corp-plan-contracts.md#deckstrategie-für-finanzierte-wertungsforts-und-markentransfer),
[Kartenpaare](../../../packages/ai/src/simulation/corp-deck-combinations.ts)
sowie [Bestände in Liste und Hand](../../../packages/ai/src/plans/corp-strategy-context.ts)
liefern bereits Informationen. OldBoy erhält eine eigene Ausgangsmessung.

- Zwei freie Listen ohne gebundene Sonderpräferenz, gleiche Hand, aktive
  beladene Vapor Ops und geeignetes installiertes Ziel verwenden. Nur
  Ersatz zählen, der bis zur ersten fälligen Zahlung oder Wertung
  erreichbar ist. Andernfalls kann dieselbe Wahl in beiden Listen passen.
- Bei Auszahlung, Transfer und einem anderen Schritt mit erhaltenem
  Vorrat jeden Marker nur einmal anrechnen. Die Auszahlung während eines
  Runs kann eine spätere Reaktion offenhalten. Transferaktion, letzten
  Fortschritt, Schutzkosten und Frist nachspielen. Den Transaktionsfälscher
  mit gewählter Quelle getrennt prüfen.
- Als Gegenprobe nur den Schutzbedarf erhöhen. Beide Verwendungen bleiben
  legal und bezahlbar. Den [Sofortsieg bei gefährdeter Quelle](../../../packages/ai/src/corp/score/meta-461-counter-bank-continuation.test.ts)
  und die [Auszahlung für Fire Wall](../../../packages/ai/src/corp/score/meta-547-counter-bank-defense-reserve.native.test.ts)
  erhalten. Eine Operation zur Markerverteilung prüft einen anderen Weg.

**Abnahme.** Die tatsächlich verglichenen Vorschauen, den ersten
abweichenden Plan, gebundene Marker, verfügbare Credits, Schutz und
erreichtes Wertungsfenster zeigen. OldBoy und Runner bleiben bei einem
reinen Maestro-Versuch unverändert. Eine Änderung am gemeinsamen
Wertungsplan erfordert getrennte Urteile für beide Korp-KIs.

## Wann sich ein gespeichertes Zwischenziel lohnt

Für FB-12 und FB-13 zuerst bei gleichem Wissen zeigen, dass der
bestehende Plan ein relevantes Ziel über den Gegnerzug verliert.
Vor der fertigen Kombination beginnen. Mindestens eine freie Wahl vor
und eine nach dem Gegnerzug mit echten Alternativen verfolgen.
Den [Fortsetzungswert](../ai/turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
nur bis zum nächsten begründbaren Zwischenziel ansetzen.

**Entscheidende Gegenprobe.** Dieselbe Folgestellung einmal mit dem
fraglichen Ziel und einmal nur durch Neuberechnung aus zulässiger Sicht
und Historie bewerten. Alle anderen Erinnerungen, Mittel und Angebote
erhalten. Wahl, Restbedarf, Reserve und tatsächliche Wirkung vergleichen.
Genügt Neuberechnung, entfällt zusätzlicher dauerhafter Speicher.

| Fortsetzung | Nachweis bei einem Speicherbedarf |
| --- | --- |
| Laufende Partie und Client-Reconnect | Gültige Zugbindung im laufenden Zug erhalten. Über den Gegnerzug nur das weiterhin begründete Ziel und den Restbedarf verfolgen. |
| [Worker-Wechsel](../../../apps/server/src/ai-decision-worker.ts) | Laufende Bindung mit dem dafür vorgesehenen [Checkpoint](../../../packages/ai/src/evaluation/decision-checkpoints/runtime-checkpoint.ts) prüfen. Gewöhnliche Wiederherstellung ohne diese Option getrennt beurteilen. |
| Kalter Serverneustart mit derselben Speicherung | [Planportfolio](../../../apps/server/src/multiplayer.ts) vor der ersten Wahl prüfen. Alte Ausführungsberechtigungen und Zugbindungen entfallen. Quelle, Ziel, Kosten und Angebot neu binden. |
| Undo vor der Reservierung bei neuem dauerhaftem Zustand | Kein späteres Ziel und keine künftige Reserve dürfen zurückkehren. |

Eine vorbereitete und später ausgeführte Inspektorentscheidung zählt
einmal. Ein identischer StateHash allein belegt keine Zielerhaltung.

## FB-12 · Mehrzügige Planung beim Runner

Die [bisherige Einkommensbewertung](../../../packages/ai/src/runner/recurring-economy/recurring-economy-investment.ts)
kennt bereits erhaltene Zahlungen und dringende Runs. Die
[Runner-Planung](../../../packages/ai/src/plans/runner-turn-planner-shadow.ts)
und den Umfang der [beteiligten Pläne](../../../packages/ai/src/plans/runner-turn-planning-coverage.ts)
vor einer Erweiterung prüfen.

- **Erster Versuch.** Bei gleicher Zahl bisheriger Auszahlungen und
  gleicher, nicht dringender Run-Gelegenheit einmal weitere Einnahmen
  benötigen und einmal bereits finanziert sein. Als zweite Gegenprobe
  bei gleicher Finanzierungslücke eine gegen sechs aktive Top Runners’
  Conferences stellen. Schon der Run-Beginn kostet diese Quellen. Zwei
  künftige Termine ergeben bedingt vier bzw. 24 Credits. Für diese Aussage
  beide tatsächlichen Auszahlungen verfolgen. Ein sicherer Sieg jetzt
  hat Vorrang vor späterem Einkommen.
- **Nur bei eigenem Befund.** Back Door to Netwatch braucht einen
  erfolgreichen Trace mit einer Folge über reine Tags hinaus, drei
  Credits und den Verbrauch der installierten Ressource für einen
  Publicity-Versuch. Kein eigener Run erforderlich. Erst eine Gutschrift
  senkt den Bedarf. Keine gegnerische Quelle voraussetzen. Bei weiteren
  Aktionen und Connections verzögerten Schaden, verfügbare Mittel und
  verbleibende Paare nach Verbrauch neu bestimmen.

**Abnahme.** Das benötigte Einkommen, den Wechsel zum Abschluss und die
Freigabe einer unnötigen Reserve bei besserem Siegweg oder drohender
Flatline zeigen. Kein allgemeines Run-Verbot und keine feste Trefferfolge.

## FB-13 · Mehrzügige Planung bei der Korp

Einen Zug früher mit passender Agenda im HQ beginnen. Die
[bestehende Vorbereitung](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts)
prüft für TRQ 16 Panzer bereits Agenda, Folgeaktionen, Rate und Schutz.
Ohne passende Agenda im HQ entfällt deren besonderer ungeschützter
Aufbau. Panzer und eine freie Kopie getrennt führen. Der reine
Markeraufbau trägt keine Agenda-ID. Der
[Kampagnenpfad](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts)
überspringt solche Projekte. Eine spätere Wertung kann aus der aktuellen
Lage neu berechnet sein.

`corp.score_agenda` verantwortet die Wertung und den
[Markerbedarf](../../../packages/ai/src/corp/score/score-counter-bank-funding.ts),
`corp.economy` die Einnahmen, `corp.defend_servers` Schutz, ICE und Rez.
Nach dem Runner-Zug Installation, Transfer, letzten Fortschritt und
Schutz bis zur tatsächlichen Wertung verfolgen. In der Gegenlage den
Schutzbedarf erhöhen, dabei Quelle und finanzierbaren Transfer erhalten.

**Abnahme.** Das Fortsetzen und das freiwillige Umwidmen der Reserve bei
echter Wahl und nach Wiederaufnahme belegen. Der Verlust der einzigen
Quelle prüft nur, ob die KI eine unbrauchbare Reserve freigibt.

## FB-14 · Abnahme und Übergabe

Je KI, Profil, Stufe, Regelkontext, Listenbereich und Fähigkeit ein
Ergebnisblatt führen. Zuerst den Sofortsieg bewerten, danach nur die
tatsächlich untersuchten Zweige. Verbesserte, verschlechterte, unveränderte
und ungeklärte freie Entscheidungen mit Bezugsmenge nennen. Kontrollierte
Fortsetzungen und Wiederholungen getrennt ausweisen. Die Beiträge von
Sofortwirkung, Zugfolge, Deckwissen und mehrzügiger Planung getrennt belegen.

| Entscheidung | Wann sie begründet ist |
| --- | --- |
| Zur Übernahme empfehlen | Die vorab festgelegte Verbesserung tritt bei freier Wahl ein. Wirkung, Gegenproben, frische Fälle im beanspruchten Umfang und bestehende Fähigkeiten sind bestätigt. |
| Bisheriges Verfahren beibehalten | Die jetzige Wahl genügt oder ein aussagefähiger Vergleich zeigt keinen Zusatznutzen. |
| Offenlassen | Die Auswahl wurde nie erreicht, der Vergleich war erzwungen oder vermischt, oder die Übertragung ist ungeprüft. Betroffenen Umfang benennen. |
| Übernahme zurückstellen | Eine Regression, falsche Reserve, ein Sichtfehler, ungeklärter Abbruch oder eine Replay-Abweichung besteht. Ursache und betroffenen Fall dokumentieren. |

Nach [FB-04](first-blood-fb-04.md#was-als-nachweis-zählt) Aufbau,
Übergang, Abschluss und Ausweichen getrennt bewerten. Ein vollständiger
Siegweg verlangt zusammenhängende Entscheidungen derselben Ausführung.
Ein aufgedeckter Fall wird zum Regressionsfall. Nach einer Korrektur
braucht die unabhängige Bestätigung einen frischen Fall.

### Gemeinsame Prüfregeln

- **Ausführung.** [KI-Regeln](../../../packages/ai/AGENTS.md),
  [Änderungskompass](../ai/change-compass.md) und
  [Testregeln](../../runbooks/testing.md) anwenden. Nur der zuständige
  Plan entscheidet. Planinstanz, Schritt, Route, Auswahl und Wirkung
  verfolgen. Die Engine prüft aus `LegalActions` abgeleitete Aktionen,
  Kosten, Ziele, Timing und Version. Ungültige Angebote ablehnen.
- **Vergleich.** Pro Paar Ausgangsstand, eigene Liste, Regelkontext,
  Profil, Stufe, Sicht, Angebote, Zufallsbedingungen, Planspeicher und
  Rechenbudget bis auf die benannte Variation konstant halten. Laufzeit,
  Abbrüche und erste Abweichung erfassen. Jeder Verlauf muss seinen
  eigenen StateHash im Replay bestätigen. Unbeteiligte Steuerungen bei
  identischen Eingaben prüfen.
- **Sicht.** Bei gleicher eigener Sicht gegnerische Geheimnisse und
  verdeckte Stapelreihenfolgen variieren. Auch Vorschauantworten,
  gespeicherte Ziele und die tatsächlich getroffene Wahl vergleichen.
  Nach jeder Informationsgrenze neu prüfen.
- **Ablage.** Den Paketbefund, Geltungsbereich und verbleibende Leser
  im Projekt dokumentieren. Reproduzierbare Stellungen, Rohdaten und
  vorab gebundene Fälle liegen lokal im Hauptcheckout unter
  `docs/Berichte/Projekt-First-Blood/`, getrennt nach Paket und Prüfstand.
  Gezielte Regressionen später im regulären KI-Testpfad absichern.
  Eine Spielstärkeserie mit gleichen Starts, gleicher Gegnerfassung und
  frei reagierender Gegenseite erfordert einen eigenen Auftrag.

**Abschluss der Phase.** Für jeden untersuchten Zweig Übernahmeempfehlung,
verbleibende Lücken und weiterhin benötigte bisherige Berechnungen nennen.
Ausgelassene Zweige ausdrücklich ausweisen. Auch ein begründeter Verzicht
ist ein Ergebnis. Eine Produktivumstellung braucht einen eigenen Auftrag.
Vor einer Änderung der [KI-Hinweise](first-blood-fb-05.md) die Nachweise
an die wirksame Softwarefassung binden. Die Fixer-Warnung bleibt gesondert
zu beurteilen. [Phase 3](projekt-first-blood.md#phase-3--strategische-deckanalyse-vereinheitlichen)
beginnt erst nach tatsächlicher Umstellung und nachgewiesener Übernahme
der bisherigen Aufgaben bei **allen betroffenen Lesern**.
