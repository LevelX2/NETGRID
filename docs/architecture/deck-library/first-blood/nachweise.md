# First Blood · Nachweise und Grenzen

Diese Referenz ergänzt die [Projektseite](first-blood.md). Die Ergebnisse
gelten für die genannten Vergleichsstände und vorbereiteten Situationen.
Die Entscheidungsvergleiche messen keine Gewinnquoten. Die
[Deckauswahl](deckauswahl.md#was-als-nachweis-zählt) regelt, welcher
Beleg für eine konkrete Aussage über einen Bot ausreicht.

## Wie sich ein Nutzen prüfen lässt

Die beiden unabhängigen Reviews zur Spielqualität und Architektur
(Planfassung 1 bei `5d44a373da`) und die anschließenden Gegenproben
führten zu drei getrennten Fragen. Die Wiederholung der 31 Replay-Prüfungen
auf `78e01b64bb` bestätigte dieselben Fälle.

| Frage | Erforderlicher Nachweis | Zulässiges Urteil |
| --- | --- | --- |
| Stimmt die Information? | Kartenbeleg, Listenbindung, passender Gegenfall und unabhängige eigene Liste. Gleiche inhaltliche Listen ergeben dieselbe Auskunft. | Fachlich bestätigt, falsch oder offen |
| Kann die KI sie nutzen? | Tatsächlicher Zugriff des benannten Plans in passender Situation. Unbekannte oder veraltete Bindungen ergeben keine Zusage. | Verwendet, nur verfügbar, bereits abgedeckt oder nicht erreichbar |
| Was verbessert sie? | Dieselbe konkrete Frage mit und ohne die zusätzliche Auskunft vergleichen. Für eine behauptete Spielverbesserung die freie Wahl bis zur Wirkung nachweisen. | Zusatznutzen belegt, kein Zusatznutzen im geprüften Fall, nachteilig oder offen |

### Vergleich für zusätzliches Deckwissen

Für einen neuen Vergleich Eingaben und Sollwerte vorab getrennt festlegen.
Den Softwarestand und die Prüfsummen vor Einsicht sichern. Die Ist-Ausgaben
vor Öffnung der Sollwerte festhalten. Offen gelegte Fälle sind danach
Regressionen. Für eine neue unabhängige Bestätigung frisches Material nutzen.

Zwei eigene Listen verwenden. Nur A enthält passenden Ersatz außerhalb
der Hand. Sichtbare Lage, Mittel, aktuelle Angebote und Zufallsbedingungen
bis auf die untersuchte Variation konstant halten. Geänderte Karten und
Folgen für Profile, Playbooks und Präferenzen ausweisen. Gleiche eigene
Sicht bei vertauschten gegnerischen Geheimnissen und verdeckten
Stapelreihenfolgen muss zu gleichen Auskünften führen.

Für einen gesondert beauftragten Vergleich in der spielenden KI je Liste
das heutige Verfahren und dasselbe Verfahren mit genau einem zusätzlichen
Merkmal gegenüberstellen. Braucht es einen neuen Leser, zusätzlich den
neuen Weg ohne das Merkmal messen. Das ergibt vier bzw. sechs
Beobachtungen. Zuerst innerhalb jeder Liste, dann zwischen A und B
vergleichen. Planverfahren, Gewichte, Suchbudget, Horizont und Speicher
bleiben gleich. Der abgenommene Sofortsieg gilt in allen Varianten.
Eine Änderung allein durch den neuen Leser gesondert ausweisen.

Bei freier Wahl Eingabe, erste Abweichung, Plan, Schritt, Route,
Ausführung und tatsächliche Wirkung verfolgen. Kontrollierte Folgen
und Wiederholungen getrennt zählen. Verbesserte, unveränderte,
verschlechterte und ungeklärte Entscheidungen mit Bezugsmenge nennen.

Gleichen Seed, vollständige Eingaben, tatsächliche Vorschauaufrufe und
Ergebnisse, Speicher vor und nach jedem Schritt, Ereignisse und StateHash
festhalten. Jeden Verlauf gegen sein eigenes Replay prüfen. Erzwungene
Aktionen zeigen mögliche Wirkungen. Erst die freie Wahl zeigt, ob der Bot
eine Gelegenheit nutzt. Diese Trennung gilt auch nach Wiederaufnahme.

## Deckanalyse und Gegenproben

Die [offenen Referenzfälle](referenzfaelle.md) prüfen 23 Runner- und
16 Korp-Listen. Für die Abnahme von Phase 1 wurden zusätzlich zwei zuvor
zurückgehaltene Listenpaare auf `a84b4b5358` ausgewertet. Je Seite zählen
Ziel, Mittel, Engpass und Bot-Hinweis für beide Listen sowie die Wirkung
des Austauschs. Vor der Korrektur waren beim Runner sechs von neun Gruppen
richtig, zwei unvollständig und eine falsch begründet. Bei der Korp waren
vier richtig und fünf unvollständig.

Die [Kartenfakten](../../../../packages/ai/src/first-blood-mechanics.ts)
in `fb02-facts-v5` erhalten gedruckte ICE-Untertypen und die unterstützten
Modifikatoren mit ihrem Geltungsbereich. `fb03-paths-v6` ordnet ihnen
passende ICE-Typen in der Liste zu. Der Preis und die Subroutinen des
gedruckten ICE bleiben unverändert. Ohne passendes Ziel bleibt der
Modifikator sichtbar und die Verwendung offen. Effekte mit erst im
Spiel gewähltem Untertyp, variabler Wiederholung oder Einschränkungen
auf bestimmte Brecher oder Subroutinen bleiben außerhalb dieser Zuordnung.

Beim Runner bestimmt das Zeitfenster die Verwendungsart des Bonus.
Zusätzlicher Zugriff erfordert einen tatsächlichen Zugriff am passenden
Server. Ein privater Blick anstelle des Zugriffs schließt die Boni für
diesen Run aus. Diese Details gehören zur Analyse. Die öffentliche
Kurzfassung der Standardpläne blieb bei der Neuberechnung gleich.

Für die zweite Prüfung wurden Eingaben und Erwartungen auf `02c4847efd`
vor der Änderung festgelegt. Bei getrennten HQ- und F&E-Zugriffen sowie
geschützter Wertung mit und ohne Code Gate stimmten anschließend je
**neun von neun** Gruppen. Ein anderer Bearbeiter hat diese Auswertung
nicht unabhängig begutachtet.

### Abgleich mit den 139 Anleitungen

`node --import tsx scripts/first-blood-compare-guides.ts` vergleicht
die Wege lesend mit Begriffen in englischer Zusammenfassung, Deckidee
und Endspiel. Der [Vergleich](../../../../scripts/first-blood-compare-guides.ts)
bindet ID und Fassung. Er liefert 51 Prüfhinweise für 49 Listen
(20 Runner, 29 Korp). Davon betreffen 20 einen genannten Weg ohne
entsprechenden Befund, sieben die Einordnung als Nebenweg und 24 ein
führendes Ziel ohne passenden Begriff. Verneinungen, Kartennamen und
allgemeine Ratschläge erzeugen ebenfalls Treffer. Die Zahl ist keine
Fehlerquote.

| Abdeckung | Runner | Korp |
| --- | ---: | ---: |
| Aktive Listen | 65 | 74 |
| Eindeutiges Ziel | 44 | 41 |
| Mehrere Ziele | 3 | 15 |
| Ausschließlich bedingtes Ziel | 18 | 18 |
| Listeneinträge mit offenem Kartenzweck | 614 von 1.215 | 472 von 1.412 |
| Listen mit mindestens einem offenen Zweck | 62 | 69 |

Bei Schlaghund mit bedingtem Würfelwurf sowie bei der verzögerten
Wirkung von Net-Psychosis fehlt eine gezielte Zuordnung. Allgemeiner
Schaden, die Erwähnung einer Alternative in der Anleitung oder der
Kartenname Score! begründen für sich noch keinen Siegweg.

### Neutralität und Versionen

Die [Profilprüfung](../../../../packages/ai/src/first-blood-assessment.test.ts)
verglich für die 139 Listen und ihre umbenannten Kopien jeweils den
Stand vor und nach der Auswertung. In 278 Vergleichen blieben Profil,
Hash, Taktiken und Playbook unverändert. In den getrennten Prüfungen mit
Fixer und Express Shutdown stimmten Eingaben, Plan, Wahl, Speicher,
Vorschau und Wirkung mit und ohne vorherige Analyse überein.
Der [Worker](../../../../apps/server/src/ai-decision-worker.ts) übernahm
die aktive Planbindung für den Folgeschritt. Bei simulierter Wiederaufnahme
blieb das Portfolio ohne frühere Zugbindung und Ausführungsberechtigung
erhalten. Ein echter Serverneustart war nicht Teil dieses Vergleichs.

Die historische Warnung zu Fixer bezieht sich auf die in der
[Zuordnung](deckauswahl.md#wie-die-zuordnung-funktioniert) gebundenen
Softwarestände. Sie lässt sich nicht auf den korrigierten Bot übertragen.
Auch die folgenden positiven Einzelbefunde erlauben keine Zusage für
einen vollständigen Siegweg.

## Publicity im Decklabor

In der [bereinigten Stichprobe](../../../../packages/ai/src/deck-performance-local.ts)
vom 19. bis 26.12.2026 zählte je Spielursprung die Runner-Zeile mit Bots
auf beiden Seiten. Von 17.499 abgeschlossenen Partien stammten 17.415
aus dem Decklabor. Unter den 10.099 Runner-Siegen war kein einziger
über sieben Bad Publicity. Die sechs TRQ-13/14-Listen mit Faked Hit
gewannen 261 von 1.678 Partien, die zwei TRQ-17-Listen mit Poisoned
Water Supply 92 von 463. Der Befund vor der Korrektur begründete die
Untersuchung. Er sagt weder, wie oft ein Sieg möglich war, noch welche
Anteile Deckbau, Gegner oder Bot an der Bilanz hatten.

## Sofortsieg mit Faked Hit

Bei der Diagnose (FB-07, `87ea5676ed`) waren Zähler, Aktion und Wirkung
bekannt. Der Abschlussplan erhielt kein Signal für Bad Publicity und
verlangte beim erneuten Prüfen einen Agendagewinn. Der Wirtschaftsplan
verwarf den Eigenschaden ohne gebundene Finanzierung. Beim Fixer mit
sechs Punkten, fünf Credits und einem Klick bevorzugte der Runner auf
normal und hard mit kurzer und längerer Hand jeweils einen Run auf F&E.
Der kontrolliert gespielte Treffer gewann in allen vier Situationen.

1. Die [Engine](../../../../packages/engine/src/game/view/runner-publicity-closeout.ts)
   liest die aktuelle Runner-Sicht. Sie prüft die Handkarte, das Angebot,
   den öffentlichen Zähler der Korp und die wirkliche Reihenfolge der
   Effekte der Fähigkeit. Der feste Preis muss mit gewöhnlichen Credits
   und vorhandenen Klicks gedeckt sein. Der direkte Punkt muss die
   Publicity-Schwelle erreichen. Der anschließende unverhinderbare
   Hirnschaden ändert den Vorrang dieser Siegbedingung auch bei
   gleichzeitiger Flatline nicht.
2. [Der bestehende Plan](../../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
   erhält dafür den Modus `runner_immediate_bad_publicity` mit P1 und
   `rules_proven`. Der [Kandidatenabgleich](../../../../packages/ai/src/runner/terminal-win/terminal-win-publicity.ts)
   prüft die Bindung an Quelle, Fähigkeit, Kosten, Wirkung, Version und
   Aktion erneut. Nur für diese Aktion entfällt die widersprechende
   [Finanzierungsanforderung](../../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts).
3. Beim ersten Versuch mit Signal lehnte die Restsuche die kurze Hand
   mit `candidate_cost_not_exact` ab. Der allgemeine Schadenspfad hätte
   eine negative Handgröße berechnet. Die
   [Schadensauflösung](../../../../packages/engine/src/game/damage/damage-event-resolution.ts)
   wirft höchstens die übrige Hand ab und beendet die Flatline vor dem
   Eintrag dauerhaften Schadens. Die
   [Projektion des Abschlussschritts](../../../../packages/ai/src/plans/turn-projection.ts)
   verwendet die von der Engine belegten Änderungen an Handgröße und
   Handlimit. Bei einer Handkarte sind das −1 und 0, bei drei Karten
   −3 und −2. Die Suche endet an diesem Schritt.

**Grenze des Nachweises.** Jede unbekannte Installation in einer
Serverwurzel sperrt den Beleg, auch ohne sichtbaren Sysop oder bei null
Korp-Credits. Auch eine bekannte Abwehr mit bezahlbarem Rezzen genügt
als Sperre. Bei offener, gerezzter Abwehr zählen die verfügbaren Credits
und ein gerezzter Sysop. Dadurch bleibt der Modus bewusst enger als die
Menge aller erzwingbaren Siege. Ein rechnerisch negatives Handlimit nach
dem Treffer sperrt die Projektion ebenfalls. So kann bei drei Handkarten
und Handlimit eins ein Sieg unerkannt bleiben. Das ist eine Grenze des
Codes, keine beobachtete Niederlage. Maßgeblich bleiben die
[Regeln zur Prävention](../../card-rules/runner-bad-publicity.md)
und die [Siegprüfung](../../../../packages/engine/src/game/win-conditions.ts).

Die Abnahme von FB-08 verglich `87ea5676ed` mit `57a7639d4b`. Im
zurückgehaltenen Paar R07-U1 spielte der Runner mit einer eigenen Liste,
Faked Hit und Jack ’n’ Joe auf der Hand, einem Klick und sechs Credits.
Nur der öffentliche Zähler wechselte. Bei sechs Punkten wählte er jetzt
den siebten und gewann trotz Flatline. Bei fünf blieb er beim Run auf
F&E. Der kontrollierte Treffer hätte hier durch Flatline verloren.

| Seite und Profil | Fälle | Verbessert | Unverändert | Verschlechtert | Ungeklärt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixer `runner-ai-v0.9-normal` · Grundfälle | 4 | 2 | 2 | 0 | 0 |
| Fixer `runner-ai-v0.9-hard` · Grundfälle | 4 | 2 | 2 | 0 | 0 |
| Fixer normal · Abwehrkontrollen | 5 | 0 | 5 | 0 | 0 |
| Fixer hard · Abwehrkontrollen | 5 | 0 | 5 | 0 | 0 |
| Eigene Liste normal · R07-U1 | 2 | 1 | 1 | 0 | 0 |
| Eigene Liste hard · R07-U1 | 2 | 1 | 1 | 0 | 0 |
| Oldboy `corp-ai-v0.9-hard` · Vapor Ops | 2 | 0 | 2 | 0 | 0 |
| Maestro `corp-maestro-v0.1-hard` · Vapor Ops | 2 | 0 | 2 | 0 | 0 |

Die sechs Verbesserungen sind drei Gewinnstellungen auf jeweils zwei
Stufen. Zwanzig weitere freie Entscheidungen blieben unverändert.
Die vorbereiteten Siege belegen weder Beschaffung noch Finanzierung,
eine Sequenz von Treffern oder die Überwindung möglicher Abwehr.

## Indirekte Suche

Für *TRQ 14 – Fixer* ergibt sich aus der eigenen Liste folgende Auskunft.

| Quelle | Möglicher Beitrag | Grenze |
| --- | --- | --- |
| 9 N.E.T.O. | Für einen Klick die obersten vier Karten ansehen. Events und Ressourcen kosten je einen Credit bei Übernahme. | Vor der Aktivierung ist keine der vier Karten zugesagt. Hardware darf nicht genommen werden. Der Rest wird zurückgemischt. |
| 3 Mantis, Fixer-at-Large | Für drei Credits eine Karte aus dem Stapel auf die Hand suchen. Unter den belegten Zielen sind der Chip, Faked Hit und Loan from Chiba. | Eine ausgespielte Suchkarte holt nur eine Karte. Wer Einkommen holt, kann mit demselben Einsatz weder das Handlimit erhöhen noch einen Treffer holen. |
| 1 Militech MRAM Chip | Die Installation kostet zwei Credits und erhöht das Handlimit um drei. | Die Suchkarten vervielfachen den Chip nicht. Er verhindert keinen Schaden. |

Die [Ableitung](../../../../packages/ai/src/first-blood-hand-limit.ts) verbindet
die beiden Zielmengen der [Direktiven aus FB-03](../../../../packages/ai/src/first-blood-directives.ts)
über genau eine einmalige Suche. Ausgangspunkt ist der direkte
Publicity-Weg mit Hirnschaden und einer passenden Handlimiterhöhung.
Die Suche nennt die belegten Zwecke möglicher Ziele. Ein Kreis zwischen
Auswahl und Suche genügt nicht. Eine leere Auskunft bedeutet nur, dass
diese konkrete Verbindung nicht belegt ist. Andere Siege und andere
Möglichkeiten, eine Karte zu erhalten, bleiben unbewertet.

### Wo der Plan liest

1. Im privaten Versuch wird [prepareRunnerHandLimitStudy](../../../../packages/ai/src/simulation/runner-hand-limit-study.ts)
   aus `@netgrid/ai/simulation` einmal je Partie und Listenbindung mit
   Match-ID, vollständigem eigenen Runner-Snapshot und Spielregeln
   aufgerufen. [Die Snapshotprüfung](../../../../packages/ai/src/first-blood-facts.ts)
   verlangt ein gültiges Deck. Sie verwendet anschließend dieselbe
   Faktenbildung wie die Deckanalyse. Der Versuch hält die Auskunft lokal.
   Bei geänderter Bindung ist eine neue Vorbereitung erforderlich.
2. Je Entscheidung liefert `study.probe()` eine eigene Aufzeichnung.
   Die Option `runnerHandLimitProbe` erreicht über die
   [Planregistrierung](../../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
   nur die Handentwicklung. Die normale KI-Eingabe und der übertragbare
   [Eingabeauftrag](../../../../packages/ai/src/runtime/ai-decision-input-job.ts)
   enthalten weder die Aufzeichnung noch ein zusätzliches Deckprofil.
3. Erst bei [discover im Aufbauplan](../../../../packages/ai/src/runner/hand-development/development-plan-module.ts)
   wird die Auskunft für die gebundene Eingabe gelesen.
   [Die Handentwicklung](../../../../packages/ai/src/runner/hand-development/hand-limit-access.ts)
   verbindet sie mit den angebotenen Aktionen und ihren Ausschlussgründen.
   Die [bestehende Bestandsfunktion](../../../../packages/ai/src/runner/hand-development/stack-supply.ts)
   kennzeichnet mögliche, noch nicht in Hand oder Rig vertretene Karten.
   Das Ergebnis ist keine Zählung aller verbleibenden Exemplare.
4. Eine Aufzeichnung mit leerer Zielmenge belegt einen Zugriff ohne
   passende Verbindung. Eine leere Aufzeichnung bedeutet, dass der
   Aufbauplan in diesem Fenster nicht zum Zug kam. Die Aufzeichnung
   bleibt beim Aufrufer. Sie erzeugt weder einen Planvorschlag noch einen
   Schritt, eine Priorität oder eine Auswahl.

Für `runner-ai-v0.9-hard` mit Unlimited, `originalset_proteus`, sieben
Agendapunkten und `modern_open` wurden acht Listen untersucht (FB-09/10,
Ausgangsstand `6e2f108cbc`). Nur TRQ 14 A5/2 und A5/4 enthielten die
vollständige Verbindung. Der Austausch des Chips oder der Suchkarten
entfernte sie. Ein Wechsel des Kartenorts änderte nur die aktuelle
Verfügbarkeit. Bei 16 freien Entscheidungen las der Plan zwölfmal eine
Verbindung und viermal eine leere Menge. In den 15 kontrolliert geöffneten
Auswahlfenstern lief ausschließlich die allgemeine Auflösung.

Die erste Lücke liegt vor dem Aufdecken. Die [Aktivierung von N.E.T.O.](../../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts)
bleibt ohne gebundene Erwerbsfolge ausgeschlossen. Bei legal spielbarer
Mantis auf der Hand fehlt ein [gebundener Zielplan](../../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts).
Diese Prüfung findet bereits vor dem lesenden Zugriff in `discover` statt.
Ein bloßes Weiterreichen der Auskunft an die spätere Auswahl würde den
ersten Ausschluss nicht beheben.

Ein eigener Runner-Auftrag müsste vor der Zulassung einen konkreten
Bedarf feststellen, die Aktivierung gegen andere Aktionen abwägen und
nach dem Aufdecken mit dem tatsächlichen Angebot neu entscheiden. Der
Nachweis müsste einen freiwillig begonnenen Erwerb und eine begründete
Alternative bis zur Wirkung verfolgen. Diese Entscheidung, die Finanzierung
und eine neue Suchfolge bleiben offen. FB-10 endet an dieser Grenze.

## Tag und Schaden

Auf den [historischen Vergleichsständen](deckauswahl.md#wie-die-zuordnung-funktioniert)
wählten Oldboy 0.9 und Maestro 0.1 auf hard mit Express Shutdown nach
vorgegebenem Diebstahl im letzten Runner-Zug bei fünf Credits und drei
Klicks Trojan Horse, Scorched Earth und Punitive Counterstrike. Sechs
Fleischschaden gegen fünf Handkarten beendeten die Partie. Ohne Diebstahl
fehlte die erste Aktion, mit vier Credits fehlte nach dem Tag das Geld.
Beides lässt offen, ob die Bots bei einer bezahlbaren Alternative freiwillig
verzichten würden. Scorched Earth allein wurde auch bei vier statt drei
Handkarten gewählt und leerte dann nur die Hand.

## Vapor Ops

Im Vergleich mit zwei und drei Klicks hatten Oldboy und Maestro auf hard
sechs Credits und eine aktive Vapor Ops mit zwei Markern. Entwicklung
kostet einen Klick und einen Credit. Auszahlung verbraucht einen Marker
und bringt einen Credit. Transfer kostet einen Klick und verschiebt
beide Marker auf Corporate War. Ausspielen und Aktivierung getrennt
erfassen. Nur wenn Vapor Ops selbst die Transferquelle ist, konkurrieren
Transfer und Auszahlung um denselben Vorrat.

1. Der [Vergleich](../../../../packages/ai/src/plans/corp-strategy-choice.ts)
   schützt hier P3. Die Ausnahmen für zentrale Verteidigung oder eine
   Verlagerung greifen nicht. Der [erste Sperrgrund](../../../../packages/ai/src/plans/corp-strategy-choice.ts)
   ist in beiden Lagen `priority`. Genau eine gebundene Wertungsoption,
   `values: null`. Ziehen und der Basiscredit sind als `follow_up_only`
   zurückgestellt. Die Werte innerhalb der gemeinsamen Zuglinie sind
   keine Bewertungen konkurrierender Nutzungen. Weder `bound_score` noch
   `single_purpose` war der gemeldete Grund.
2. Tatsächlich erfolgte je Entscheidung eine [Kontextabfrage](../../../../packages/ai/src/runtime/maestro-forecast.ts)
   und kein Vorschauzug. Oldboy stellte keine Maestro-Abfrage. Erst
   separat wurde je Anfang eine neue Vorschau befragt. Nach Entwicklung
   der Quelle waren Basiscredit, erneute Entwicklung der Quelle und
   Entwicklung der Agenda als nächste Schritte bekannt. Die
   [Aktivierungsprüfung](../../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
   verlangt positive Aktionskosten und unterstützt hier nur bestimmte
   Einnahmen oder ICE-Verkauf. Die [Auszahlung](../../../../packages/cards/src/specs/originalset-v1/onr_v1_347_vapor-ops.card-spec.ts)
   ist eine bezahlte Fähigkeit (`corp_paid`) für einen Marker. Die Vorschau
   verlangt `corp_main`. Der Transfer verschiebt Marker. Beide scheitern
   schon am [Anfang der Vorschau](../../../../packages/engine/src/game/view/corp-action-risk-projection.ts).

Das betrifft die gesonderte Folgeabfrage. Bereits im Eingang liefert
`corpActionRiskProjectionJson` bei Maestro mit zwei und drei Klicks für
die Auszahlung (`.665`) eine Einzelschrittprojektion mit sieben Credits
und einem Marker. Für den Transfer (`.666`) steht dort
`pending_resolution`. Eine Risikoprojektion allein belegt keinen
Vergleich durch Maestro.

Beide Bots übertrugen die Marker. Schon vor der Auswahl fehlte für die
Auszahlung ein offener Finanzierungsbedarf. Die [Prüfaufträge in Meister](../../ai/projekt-meister.md#prüfaufträge-zu-first-blood)
verlangen zwei bewertete Verwendungen derselben Marker. Ein weiterer
Listenzähler würde diese Grenze nicht beheben.

## Vergleich eigener Listen

Geprüft an `e93ab7ac1394742f8f28ba2e0333cd0d78217177`. Vier neue
eigene Listen mit je 45 Karten wurden serverseitig gebunden. Innerhalb
jedes Paars unterscheiden sie sich um genau eine Karte. Alle verwenden
Unlimited, sieben Agendapunkte und `modern_open`. Die Paare sind neue
Prüffälle außerhalb der Standardlisten und der FB-09-Kopien. Es gab
keinen verblindeten Fremdtest. Nach Offenlegung dienen sie der Regression.

| Paar | Liste A mit Ersatz | Liste B ohne Ersatz | Gemeinsame Ausgangslage |
| --- | --- | --- | --- |
| Runner gegen Express Shutdown · `originalset_proteus` | `870abb6a` · zwei Chips, zehn Loan from Chiba | `4d69df3a` · ein Chip, elf Loan from Chiba | Ein Chip im Heap, N.E.T.O. installiert, vier Mantis in der Liste, Faked Hit auf der Hand, drei Klicks und acht Credits |
| Korp gegen TRQ 14 Fixer · `originalset_classic_proteus` | `c50e39f5` · zwei Vapor Ops, drei Accounts Receivable | `02d0e905` · eine Vapor Ops, vier Accounts Receivable | Eine aktive Vapor Ops mit zwei Markern, Corporate War ohne Marker, leeres HQ, zwei Klicks und sechs Credits |

Die Sicht der handelnden Seite und die aktuellen Angebote einschließlich
der Risikoprojektionen stimmten innerhalb der Paare bis auf den eigenen
Deckhash überein. Die eigene Liste und ihre abgeleiteten Profile dürfen
sich unterscheiden. Die Zufallsbedingungen blieben gleich. Keine Liste
hat eine gebundene Sonderpräferenz.

Die [Bestandsberechnung](../../../../packages/ai/src/runner/hand-development/stack-supply.ts)
erkannte nur in A einen möglichen Ersatzchip. Der Runner begann beide
Male einen Run auf F&E. Bei der Korp blieben das
[Playbook](../../../../packages/ai/src/corp-deck-playbook.ts) und die
Paarung im [Strategiekontext](../../../../packages/ai/src/plans/corp-strategy-context.ts)
bis auf den veränderten Bestand gleich. Die zweite Vapor Ops vermehrt
den aktuellen Vorrat der ersten nicht. Zusätzlich wurden Geld, Klicks
und Schutz einzeln variiert. Diese zwölf Kontextprüfungen enthielten
keine Wahl.

| Profil | Grundfälle A und B | Tatsächliche Folge | Zustandshash A / B |
| --- | --- | --- | --- |
| `runner-ai-v0.9-hard` | 2 | Run auf F&E begonnen, zwei Klicks übrig | `04d7bce3` / `ce2cb486` |
| `corp-ai-v0.9-hard` | 2 | Transfer und gebundene Auswahl, danach 0 / 2 Marker auf Quelle / Agenda | `4cf10fc7` / `a96267cf` |
| `corp-maestro-v0.1-hard` | 2 | Gleiche Wirkung wie Oldboy. Jeweils nur eine Option, `priority`, `values = null` | `4cf10fc7` / `a96267cf` |

Bei beiden Runner-Grundfällen blieb die vollständige Entscheidung mit
eingeschalteter Beobachtung gleich. Damit sind für den Einfluss der
Beobachtung 0 verbessert, 2 unverändert, 0 verschlechtert und 0 ungeklärt.
Die Beobachtung greift nicht in die Bewertung ein. Für den **Spielnutzen
zusätzlichen Wissens** sind alle sechs Grundfälle ungeklärt. Es gab keine
Variante mit geänderter Bewertungslogik. Insbesondere zählt der gewählte
Transfer nicht als Vergleich mit der ebenfalls legalen Auszahlung.

Je Grundfall wurden die verdeckte eigene Stapelreihenfolge und getrennt
davon eine verdeckte gegnerische Handkarte gegen eine andere Karte des
gegnerischen Stapels getauscht. In allen zwölf Kontrollen blieben
KI-Eingaben, Beobachtungen und Entscheidungen identisch. Bei Maestro
stimmten auch die tatsächlich abgerufenen Kontexte und Vergleichsdaten
überein. Die Hashes werden jeweils gegen den eigenen Verlauf geprüft.

Vier weitere Abschlusskontrollen verwendeten nur Faked Hit auf der Hand,
fünf Credits und einen Klick. Auf beiden Listen gewann der Runner bei
sechs Punkten mit dem siebten Punkt. Bei fünf begann er einen Run auf
F&E. Die zehn Runner-Wiederholungen mit Beobachtung ergaben dieselben
Entscheidungen und Wirkungen. Alle **44 Replay-Prüfungen** bestanden.
Sie umfassen 22 Anfangsentscheidungen, zwölf gebundene Korp-Fortsetzungen
und zehn Wiederholungen. Keine der Kontrollen erhöht die Zahl der sechs
Grundfälle. Die Prüfung endet beim Runbeginn bzw. nach der Übertragung.

## Quellen für eine Wiederholung

Die versionierten [Fakten- und Rollenprüfungen](../../../../packages/ai/src/first-blood.test.ts),
[aufgedeckten Fälle](../../../../packages/ai/src/first-blood-references.test.ts)
und [Bewertungsprüfungen](../../../../packages/ai/src/first-blood-assessment.test.ts)
sind die reproduzierbare Grundlage. Für die Anzeige gelten die
[gesonderten Prüfungen](deckauswahl.md#prüfungen). Bei Änderungen die
[Testregeln](../../../runbooks/testing.md) und die aktuelle Bindung prüfen.

Die Originale unter `docs/Berichte/Projekt-First-Blood/` im Hauptcheckout
bleiben lokal. `Phase-2-Review-5d44a373da/` enthält beide Gutachten,
Aufbauten, Seeds und Gegenproben. `FB-06/a84b4b5358/` enthält den
ersten Abgleich. Unter `FB-06/zweite-pruefung/` binden die Dateien
`00-vorgabe.json` bis `04-abgleich.json` die Wiederholung. Für weitere
Messungen eigene Ausgaben verwenden und die ursprünglichen Belege erhalten.
