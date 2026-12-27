# First Blood · FB-06 · Unabhängige Abnahme

Stand 27.12.2026 · [Projektplan](projekt-first-blood.md) · Erstprüfung `a84b4b5358` · Abnahme `d856a3936e`

**FB-06 ist abgeschlossen.** Nach der Korrektur erfüllen die beiden
neuen freien Entwürfe samt Gegenproben alle 18 Pflichtgruppen.
25 paarweise verglichene Entscheidungen blieben gleich. Damit sind die
Abnahmekriterien für Phase 1 erfüllt. Die Zuverlässigkeit für beliebige
Decks und die mehrzügige Beherrschung ganzer Strategien bleiben offen.

## Unabhängigkeit und Material

Die [Vorgaben aus FB-01](first-blood-fb-01.md#unabhängige-abnahme-in-fb-06)
galten vor der Implementierung. Vor Einsicht in die Eingaben wurden der
integrierte Stand und die vier Prüfsummen festgehalten und bestätigt.
Anschließend wurden beide Listenpaare ohne Solltexte ausgewertet. Für
jede Fassung wurden die Eingabe, das bisherige Profil, die Kartenfakten,
die Analyse, die Bewertungen und die Antworten für Editor und Auswahl
gesichert. Erst nach Kontrolle dieser Ausgaben wurden die beiden
Sollkataloge geöffnet. Beide verweisen auf die richtige Eingabedatei.

Die Dateien liegen lokal im Hauptcheckout unter
`docs/Berichte/Projekt-First-Blood/FB-06/a84b4b5358/`.
`00-pruefstand.json` bis `04-bindungen.json` dokumentieren Reihenfolge
und Bindungen. `05-auswertung.md` enthält die Einzelwertung. Die
Unabhängigkeit betrifft die vorab festgelegten Eingaben und Sollwerte.
Eine weitere Person hat das Ergebnis bisher nicht beurteilt.

## Ergebnisse der ersten Prüfung

Für jede Seite wurden Ziel, Mittel, Engpass und KI-Hinweis jeweils für
Original und Gegenprobe sowie die Wirkung des Tauschs bewertet. Diese
neun Pflichtgruppen je Seite verdichten den [vollständigen Befund](first-blood-fb-03.md).
Eine fehlende Teilbedingung zählt als fehlend, eine widersprüchliche
Begründung als falsch. Zulässige Unsicherheit zu Spielverlauf, Tempo
und Erfolg ersetzt keine Pflichtangabe.

| Weg | Richtig | Fehlend | Falsch begründet | Offen | Gesamt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Runner · Agendapunkte durch F&E-Mehrfachzugriff | 6 | 2 | 1 | 0 | 9 |
| Korp · Agendapunkte durch geschützte Wertungen | 4 | 5 | 0 | 0 | 9 |

**Runner.** Das alte Profil nennt in beiden Fassungen keine Hauptstrategie.
First Blood erkennt den Agendazugriff. Die Detaildaten unterscheiden
den zusätzlichen Zugriff von R&D Interface, zwei weitere durch R&D Mole
und das Ansehen von fünf Karten durch R&D-Protocol Files. Nach dem Tausch
entfallen Mole, Bonus und Preis. Zwei Probleme bleiben.

- [Die Kartenrolle](../../../packages/ai/src/first-blood-runner.ts) führt
  Mole als `trigger`. Die Kartenfakten zeigen eine Aktivierung
  (`activate`) zu Beginn des Zugriffs für vier Credits und den
  Verbrauch der Karte.
- Protocol Files ersetzt den Zugriff. Der Befund erklärt in keiner
  Fassung, dass beim bloßen Ansehen die Zugriffsboni entfallen.
  Der Effekt liegt in `access.runs` vor, die Rolle bleibt offen.

**Korp.** Das alte Profil nennt in beiden Fassungen `corp.remote_scoring`
und `corp.rush_score`. First Blood erkennt sechs Agenden zu je drei
Punkten und den Schutz durch ICE. Der kostenlose Rez durch Priority
Requisition setzt die Wertung voraus. Die [Kartenfakten](../../../packages/ai/src/first-blood-mechanics.ts)
und die [Zuordnung](../../../packages/ai/src/first-blood-corp.ts)
reichen für zwei andere Zusammenhänge nicht aus.

- Bei aktivem Encoder, Inc. erhält Quandary als Code Gate einen
  Rez-Rabatt von einem Credit und eine zusätzliche Run-Ende-Subroutine.
  Die Analyse erklärt weder die Einschränkung auf Code Gates noch den
  Verlust beider Vorteile nach dem Tausch. Data Wall bleibt unberührt.
- Crystal Palace Station Grid verteuert an seinem Fort das Brechen
  jeder Subroutine um einen Credit. Ort, Bezugseinheit und Aktivierung
  fehlen in beiden Fassungen.

**KI-Hinweis.** Mit den vorgegebenen Listen, Revised Constructed,
`originalset_proteus` und sieben Agendapunkten gab es 18 Runner- und
36 Korp-Auswertungen über drei Verfolgungsregeln, drei Stufen und bei der
Korp beide Varianten. Alle Bewertungen blieben ungeprüft. Keine Warnung
erschien. Die Kurzfassungen von Editor und Auswahl stimmten überein.
Diese 54 Auswertungen betreffen vier Listen und sind keine Partien.

## Korrektur und erneute Abnahme

Die [Kartenfakten](../../../packages/ai/src/first-blood-mechanics.ts)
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

Die [aufgedeckten Fälle](../../../packages/ai/src/first-blood-references.test.ts)
sind Regressionstests. Auf beiden alten Listenpaaren stimmen nun auch
die Rollen und Bedingungen. Zwei weitere Tausche prüfen funktionalen
Ersatz. HQ Mole übernimmt die bezahlte Aktivierung von R&D Mole mit
geändertem Zielserver. Endless Corridor ersetzt Quandary als Code Gate.
Die beiden Siegziele bleiben erhalten. Die früheren Gegenproben ohne
Mole bzw. Encoder verlieren dagegen die entsprechenden Vorteile.

Für die neue Prüfung wurden vor dem Patch auf `02c4847efd` Eingaben
und Sollwerte separat festgelegt. Die Auswahl der konkreten Mengen und
ICE aus mehreren zulässigen Varianten erfolgte zufällig. Die Mechaniken
waren bekannt. Erst nach Sicherung der Ist-Befunde wurden die zugehörigen
Soll-Dateien geöffnet. Die Prüfung ist gegenüber der Auswahl nach
Analyseergebnis abgesichert. Sie ist kein externes Gutachten.

| Neue Listen mit Gegenprobe | Richtig | Fehlend | Falsch begründet | Offen | Gesamt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Runner · getrennte HQ- und F&E-Zugriffe | 9 | 0 | 0 | 0 | 9 |
| Korp · geschützte Wertung mit und ohne Code Gate | 9 | 0 | 0 | 0 | 9 |

- **Runner.** HQ Mole kostet vier Credits und die Karte selbst für
  zwei zusätzliche HQ-Zugriffe. Nach dem Tausch der drei HQ Interfaces
  gegen Einkommen entfällt nur der passive HQ-Bonus. Der F&E-Bonus
  bleibt beim normalen Zugriff erhalten. Die fünf angesehenen Karten
  durch Protocol Files zählen weder als Zugriff noch als Ziehen.
- **Korp.** Sechs Priority Requisitions zu je drei Punkten ermöglichen
  den Sieg. Erst die Wertung erlaubt den kostenlosen Rez. Encoder
  vergünstigt Mazer und ergänzt dessen Run-Ende-Subroutine. Rock Is Strong
  erhält keinen der beiden Vorteile. Nach dem Austausch aller fünf Mazer
  ist Encoder weiterhin vorhanden, hat aber kein Ziel mehr. Die 13 ICE
  behalten gedruckte Run-Ende-Subroutinen. Das aktive Grid verteuert an
  seinem Fort weiterhin jede gebrochene Subroutine um einen Credit.
  Teile dieses Schutzpakets kommen auch in TRQ 14 der Korp vor.
- **Hinweise.** Die 18 Runner- und 36 Korp-Auswertungen der neuen Listen
  blieben ohne Warnung und mit ungeprüfter KI-Unterstützung. Die
  Kurzfassungen von Editor und Auswahl stimmen überein. Weder Tempo
  noch Erfolg im Spiel wurden vorausgesetzt.

## Abgleich mit den 139 Anleitungen

`node --import tsx scripts/first-blood-compare-guides.ts` vergleicht
die Wege lesend mit Begriffen in englischer Zusammenfassung, Deckidee
und Endspiel. Der [Vergleich](../../../scripts/first-blood-compare-guides.ts)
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

**Mischdecks.** Alle drei Runner-Listen enthalten einen Zugriffsweg.
Zwei haben zusätzlich runabhängige Publicity, eine hat mit Cascade
einen bedingten Weg über F&E-Erschöpfung. Ein einzelnes Exemplar von
Cascade bei TRQ 16 erklärt den Kandidaten, seine Priorität bleibt offen.
Alle 15 Korp-Listen ermöglichen Wertungen. Sieben führen auch
Tag-Schaden und zehn Zugriffsschaden als Kandidaten, zwei davon beides.
Ein möglicher Schadensbeitrag belegt keine geplante Flatline. So enthält
Dr. Dreffs letzte Visite nur einen Dieter Esslin. Bei TRQ 24 – Minotaur
erklären Trojan Horse und drei Scorched Earth den hohen Rang der
Schadensfolge, während die Anleitung den Wall-Aufbau betont.

**Streitfälle und offener Ausbau.**

- In drei TRQ-16-Korp-Listen fehlt die gezielte Erkennung von
  Schlaghund. City Surveillance und Manhunt können Tags aufbauen.
  Erst ein passender Würfelwurf ermöglicht zehn Fleischschaden.
  Bei Netzpolizei Nachtschicht fehlt die verzögerte Wirkung von
  Net-Psychosis. Dafür wären eigene Bedingungen und Gegenproben nötig.
- Bei 11 der 16 Korp-Treffer ohne erkannten Schadensweg nennt das
  Endspiel dieselbe allgemeine Wahl zwischen Wertung und Flatline.
  ICE-Schaden, ein Effekt nach der Wertung und eine finanzierte
  Operationsfolge sind getrennt zu prüfen. Aus der Formulierung
  allein lässt sich keine fehlende Kombination ableiten.
- TRQ 5 und TRQ 9 des Runners nennen Erschöpfung als Alternative.
  Verzögerung kann der Korp Zeit kosten. Sie liefert hier keinen Beleg
  für erzwungenes Ziehen aus leerer F&E. Bei Breaker Lab & Virus Pressure
  schließt die Anleitung einen eigenen Publicity-Plan ausdrücklich aus.
  Bei The Big Hurt stammt der Treffer zur Wertung vom Kartennamen Score!.
  Die 16 Runner-Treffer ohne ausdrücklichen Agenda-Begriff beschreiben
  unter anderem Angriffe und Zugriffe mit anderen Worten.

## Neutralität und Reichweite der Nachweise

Der [Vorher-Nachher-Test](../../../packages/ai/src/first-blood-assessment.test.ts)
vergleicht alle 139 aktiven Standardlisten und ihre umbenannten Kopien
jeweils mit sich selbst. Bei allen 278 Vergleichen blieben das vollständige
bisherige Profil mit Haupt- und Nebenstrategien, sein Hash, die Taktiken
und gegebenenfalls das Korp-Playbook gleich. Die beiden Fassungen einer
Liste dürfen unterschiedliche redaktionelle Vorgaben haben.

Die [Entscheidungsprüfung](projekt-first-blood.md#nachweis-für-unverändertes-ki-verhalten)
verwendete Fixer und Express Shutdown auf `hard`. Pro Stellung wurden
Deckpaar und Zustand mit demselben Seed neu erzeugt und der Planspeicher
getrennt aufgebaut. Nur im zweiten Durchlauf wurde vorher die Liste
ausgewertet. Vollständige Eingaben, tatsächliche Vorschauabfragen und
Antworten, Entscheidungen einschließlich Plan, Bewertungen, Alternativen
und Auswahl, Worker-Speicher vor und nach jedem Schritt, Ereignisse und
StateHashes waren gleich. Alle 30 Abläufe der 15 Paare ließen sich mit
dem jeweiligen Endhash wiedergeben.

| Steuerung | Starthand und Abwurf | Weitere Entscheidungen je Durchlauf | Summe der Paare |
| --- | ---: | --- | ---: |
| Runner | 2 | Sofortsieg übersehen, Installation und Run jeweils live und nach Wiederaufnahme | 7 |
| OldBoy | 2 | Drei Operationen jeweils live und nach Wiederaufnahme | 8 |
| Maestro | 2 | Dieselben Folgen sowie zwei Vorschaufenster | 10 |

Der [Worker](../../../apps/server/src/ai-decision-worker.ts) übergab
die aktive Planbindung an den Folgeschritt. Geprüft wurden unter anderem
geschützte Wertansprüche beim Runner und die Korp-Finanzierung der
Schadensfolge über fünf Credits. Die Wiederaufnahme stellt wie der
Server das gespeicherte Portfolio ohne alte Zugbindung und
Ausführungsberechtigung wieder her. Sie simuliert den Speicherübergang
ohne Serverneustart. Bei der Schadensfolge erfragte Maestro nur den
Kontext. Zwei gesonderte Aufbaustellungen mit drei bzw. zwei Klicks
lieferten sechs bekannte Startprojektionen und acht Positionsbewertungen
pro Durchlauf. Es wurden keine vollständigen Partien gespielt.

Die Auswahl ruft eine getrennte Web-API auf. Spielstart, Zustand,
Simulation und KI-Eingaben übernehmen keinen Befund. Der
[Versionsvergleich](../../../apps/web/lib/first-blood-build.ts) nimmt
den erzeugten Editor-Katalog aus. Die eigene Faktenbindung prüft ihn
separat. Für Fixer und Express stimmen die bisherigen Bindungsinhalte,
Strategien und Bewertungen nach Abgleich der Revisionen überein.
Die Wiederholung der 30 Entscheidungen und 24 Replays aus FB-04
bestätigte die eng begrenzten Nachweise in `fb04-evidence-v2`.

Im Katalogvergleich mit Listenformat, passendem Kartenpool, sieben
Punkten und offener Verfolgung bleibt für alle 65 Runner-Listen und
je 74 Korp-Listen bei OldBoy und Maestro mindestens ein Schritt pro
Fähigkeit ungeprüft. Das gilt für Aufbau, Übergang, Abschluss und
Planwechsel. Keine ganze Strategie erhält eine Zusage. Express belegt
zwei konkrete Abschlüsse auf `hard`. **Fixer** warnt im geprüften
Unlimited-Kontext auf `normal` und `hard`. Im Katalogformat Revised
Constructed fehlt der passende Nachweis. Die Warnung bleibt dort aus.

## Integrationsprüfung

Auf `main` hatten sich seit der Abnahme unter anderem die Verarbeitung
von Publicity und die Korp-Vorschau geändert. Beim Abgleich mit
`18bf364bb5` lieferten alle 30 Entscheidungen und 24 Replays aus
FB-04 wieder dieselben Ergebnisse. Die 25 Entscheidungspaare auf dem
zusammengeführten Stand blieben mit und ohne Analyse gleich, auch bei
Wiederaufnahme und bei den acht projizierten Maestro-Positionen.
Mit `40c863633e` kam auf `main` die Korrektur der
[Publicity-Prävention](../card-rules/runner-bad-publicity.md) hinzu.
Die Wiederholung derselben Prüfungen bestätigte die Befunde erneut.
Die Fixer-Stellungen ohne Abwehr belegen weiterhin den übersehenen
Sofortsieg. Sie erlauben keine Aussage über die Wahl bei möglicher
Prävention. `fb04-evidence-v4` bindet beide geprüften Softwarestände.
Die lokalen Nachweise liegen unter `docs/Berichte/Projekt-First-Blood/FB-06/`
in `integration-18bf364bb5/` und `integration-40c863633e/`.

## Reproduktion

Die lokalen Dateien liegen in
`docs/Berichte/Projekt-First-Blood/FB-06/zweite-pruefung/`.
`00-vorgabe.json` bis `04-abgleich.json` binden die zweite Prüfung.
`erheben.cjs` und `abgleichen.cjs` verwenden einmalig angelegte
Nachweise. Für eine Wiederholung einen eigenen Ausgabeordner angeben.
`tausch.cjs`, `faehigkeiten.cjs`, `worker.mjs` und `vorschau.mjs`
enthalten die weiteren Prüfungen. Die Skripte wurden aus der Wurzel
des Arbeitszweigs über die Standardeingabe mit `node --import tsx -`
bzw. `node --import tsx --input-type=module -` ausgeführt.
`katalog.json` enthält die Ausgabe des lesenden Anleitungsvergleichs.
Die Detaildaten bleiben lokal.

Bestanden sind 52 gezielte Tests der Analyse und zehn Tests der
Web-Schnittstellen, der KI-Typcheck, `check:ai`,
`check:package-boundaries` und `check:standard-deck-guides`.
Neue Strategiemuster und Eingriffe in die spielende KI bedürfen
eigener Aufträge.
