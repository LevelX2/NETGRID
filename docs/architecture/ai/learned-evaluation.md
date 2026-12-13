# Umsetzungsstrategie für eine lernende Corporation

Stand 13.12.2026 · Planung für lokale Versuche · Noch kein Modell im Spielbetrieb

**Ziel** ist eine Corp, die häufiger das richtige Zeitfenster für eine Agenda
nutzt. Als Erstes prüfen wir, ob der heutige Planer in solchen Situationen
überhaupt mehrere gangbare Wege zur Wahl hat. Erst dann lohnt es sich, deren
Bewertung zu lernen. Die klassische KI bleibt der Vergleichsmaßstab.

**Nur die Corporation lernt.** Wir erheben ausschließlich Beispiele vor
Corp-Entscheidungen. Der klassische Runner bleibt über alle Vergleichsläufe
derselben Serie auf derselben KI-Fassung. Er reagiert frei auf die Corp.
Unterschiedliche Runner-Decks prüfen die Übertragbarkeit. Es gibt keine
vorsorgliche Erfassung von Runner-Merkmalen, Runner-Zielwerten oder
Runner-Plänen. Die regulären Spiel- und Replaynachweise bleiben vollständig.

## Reihenfolge und Entscheidungen

| Schritt | Ergebnis | Wann lohnt sich der nächste Schritt? |
| --- | --- | --- |
| [0. Bestand und Versuchsplan](#0-bestand-und-versuchsplan) | Verwendbare Quellen, feste Vergleichsbedingungen | Der Versuch ist mit heutigen Decks reproduzierbar. |
| [1. Sichere Erfassung](#1-sichere-erfassung) | Geprüfte Merkmale unmittelbar vor der Wahl | Die Erfassung ist vollständig und verändert keine Entscheidung. |
| [2. Pilotserie](#2-pilotserie) | 40 Partien, Kosten und Häufigkeit echter Alternativen | Die Zielfrage tritt oft genug auf und die Daten sind bezahlbar. |
| [3. Stellungsbewertung](#3-stellungsbewertung) | Vergleich einfacher Modelle und eines kleinen Netzes | Wir kennen Prognosequalität und Grenzen bei unbekannten Decks. |
| [4. Vergleich von Zugplänen](#4-vergleich-von-zugplänen) | Kontrollierte Fortsetzungen und Bewertung der Alternativen | Das Modell bevorzugt auf neuen Fällen häufiger den besseren Weg. |
| [5. Beobachtung im Selbstspiel](#5-beobachtung-im-selbstspiel) | Abweichungen, Reichweite und Laufzeit ohne Spieleinfluss | Ein messbarer Vorteil in vollständigen Partien ist plausibel. |
| [6. Spielstärketest](#6-spielstärketest) | Klassische und hybride Corp gegen dieselben Gegner | Der Vorteil ist praktisch relevant, belastbar und technisch sicher. |
| [7. Einsatzentscheidung](#7-einsatzentscheidung) | Empfehlung für Betrieb, weitere Forschung oder Abschluss | Erst danach über eine Übernahme und die nächste Lernaufgabe entscheiden. |

**[Schritt 1](#1-sichere-erfassung) ist abgeschlossen.** Als Nächstes stehen
die ersten acht Partien der [Pilotserie](#2-pilotserie) an. Jede der
acht Paarungen erhält einen eigenen Seed. Die Wiederholung ohne Erfassung
dient dem Abgleich und zählt nicht als zweite Partie. Nach dem Pilot können
die Schritte 3 und 4 unabhängig voneinander weiterlaufen. Für Schritt 5 ist
der Nachweis aus Schritt 4 entscheidend.
Die Zahlen für Stichproben, Aufwand und Erfolgsschwellen sind Vorschläge
für die Versuchsplanung. Sie sind weder Messergebnisse noch allgemeine
NETGRID-Vorgaben. Der erste größere Rechenaufwand wird nach Schritt 2 geplant.

## Ausgangslage

Die lokale [Selbstspiel-Registry](../../runbooks/ai-selfplay-evidence-registry.md)
enthielt am 13.12.2026 **17.355 Einträge mit `games.phase = 'final'`** in 803
Paarungen. Auf 4.970 Corp- und 12.385 Runner-Siege entfallen zusammen
4.791.041 gezählte Entscheidungen. Die zugehörigen Paarungen verweisen
auf 355 verschiedene Quellstände. Bei 49 Spieleinträgen fehlt der Wert
in `pairings.source_commit`. Die Zahlen beschreiben den historischen Bestand über
verschiedene Regeln, Decks und KI-Fassungen. Sie liefern weder eine heutige
Siegquote noch die Zahl unabhängiger Trainingsbeispiele.

Die [Auswertung menschlicher Partien](play-strength-patterns.md) beschreibt,
wie eine KI Vorbereitungen treffen und trotzdem den Zeitpunkt für die
Wertung verpassen kann. Der [Befund SP-968](../../codex/CODEX_STATUS.md)
liefert dafür eine Prüffrage. In einer Serie mit 40 Partien blieb die Corp
19-mal ohne Wertung. Ob fehlende Pläne, eine ungünstige Bewertung, die
Deckpaarung oder ein anderer Grund ausschlaggebend waren, ist offen.

Die [Zugplanung](turn-campaign-planner.md#14-nicht-ziele) enthält bisher
kein lernendes Stellungsmodell. Dieser Plan beschreibt ein Experiment.
[Zuständigkeiten](target-architecture.md), [Controller](controller-contract.md)
und [Planbindung](planning-architecture.md) bleiben maßgeblich.

## 0. Bestand und Versuchsplan

**Aufwand klein, nur lesende Bestandsprüfung.** Ergebnis ist ein lokaler
Versuchsplan mit einer Quellentabelle, einer Deck- und Seedliste und den
folgenden Entscheidungen. Dafür sind weder neue Partien noch Training nötig.

1. **Bestand abgrenzen.** Finale Ergebnisse nach Regelprofil, Quellstand,
   Deckständen, KI-Stufe und Zeitraum zählen. Kontrollläufe, Wiederholungen,
   Abbrüche und Vorher-Nachher-Fassungen kennzeichnen. Gleiche Spielursprünge
   über Deckstände, Seed, Regelstand und vorhandene Herkunftsbelege gruppieren.
   Der Endhash enthält die Match-ID und genügt allein nicht zur Erkennung
   von Wiederholungen.
2. **Belegqualität prüfen.** Für eine vorab festgelegte Stichprobe von
   beispielsweise 30 Spielen aus älteren und jüngeren Serien einzeln prüfen,
   welche Daten tatsächlich vorhanden, lesbar und eindeutig gebunden sind.
   Für jede Zeile die höchste belegte Verwendbarkeit und den fehlenden
   Nachweis nennen. Ungeprüfte Einträge separat zählen.

   | Vorhandener Beleg | Zulässige Verwendung im Versuch |
   | --- | --- |
   | Ergebnis und Deckpaarung | Deckauswahl, Häufigkeiten, historische Vergleichsfragen |
   | Zusätzlich geprüfter Replaynachweis | Reproduzierbarkeit der gespielten Folge |
   | Zusätzlich damals gespeicherte, zulässige Sicht vor der Wahl | Stellung mit Ergebnis, sofern alle benötigten Merkmale und die Regelbindung belegt sind |
   | Zusätzlich gebundene Pläne und damaliger Planungsspeicher | Diagnose der Wahl, nach separater Prüfung Ausgangspunkt für Gegenproben |

   Der [Trace-Vertrag](decision-trace-contract.md#aktivierungsmodell)
   schließt die nachträgliche Rekonstruktion fehlender
   Detailentscheidungen aus. Ein Replay zeigt den gespielten Weg. Es verrät
   weder alle damaligen Überlegungen noch den Ausgang eines anderen Wegs.
   Auch bei null geeigneten historischen Stellungen ist ein frischer Pilot möglich.
3. **Referenz festhalten.** Für die Pilotserie einen aktuellen Commit, ein Format
   samt Regelrevision, beide Seiten auf `hard`, den normalen Planer und
   vollständige, formatlegale Deck-Snapshots festlegen. Vorschlag ist
   Unlimited mit vier unterschiedlichen Corp-Strategien und vier Runner-Strategien.
   Jedem Corp-Deck zwei verschiedene Runner-Decks zuordnen, jedes Runner-Deck zweimal einsetzen.
   Pro Paarung fünf eigene Seeds vorab festlegen. Keine bestehende Testreserve
   oder technische Regression als Trainingsspiel verwenden.
4. **Prüfbestände reservieren.** Weitere Deckfamilien und Seeds für die spätere
   Modellprüfung und eine davon getrennte abschließende Spielserie bestimmen.
   Verwandte Varianten einer Liste derselben Familie zuordnen. Bei unklarer
   Verwandtschaft die Listen gemeinsam behandeln. Auswahl und Ausschlüsse vor
   Kenntnis der Ergebnisse dokumentieren.

**Abnahme.** Die Tabelle unterscheidet gezählte, geprüfte und nutzbare Fälle.
Die acht Paarungen und 40 Seeds sind eindeutig, die übrigen Reserven benannt.
Für jede offene Datenlücke ist geklärt, ob sie nur die historische Verwendung
einschränkt oder die neue Messung verhindert.

### Festlegung vom 13.12.2026

Der lokale Versuchsplan `data/local/learned-evaluation/phase-1-corp-abnahme-20261213/Versuchsplan.md`
im Hauptcheckout führt die 40 Starts und die 160 Reserven. Der Pilot wurde
noch nicht gespielt. Für **beide vollständigen Decklisten** zählen alle
Karten, auch ungezogene Kopien. Zugelassen sind Originalset, Proteus,
Classic, Chrysalid Matrix und Repeat Intrusion Patterns. Die jetzige Auswahl
deckt nur die ersten drei ab. Jede Karte aus Maintenance Window schließt
die gesamte Partie aus. Erst ab einer bewusst als stabil markierten Version
neue Partien damit getrennt erheben. Bei spielwirksamen Korrekturen die
betroffenen Listen und Regelstände vor Wiederverwendung prüfen.

Von 612 historischen Kandidaten erfüllen 360 den Setfilter. Sie enthalten
6.659 Corp-Zeitpunkte und 106 Corp-Siege (29,4 Prozent). Diese Zeitpunkte
gehören zu 360 Partien aus neun Paarungen. Wegen des älteren Regelstands
und fehlender Merkmale eignen sie sich nur für einen getrennten Versuch mit
wenigen Grundwerten. Kein Auffüllen fehlender Gegnerbeobachtungen mit null.
Die aktuelle Vergleichsquote wird im Versuch neu gemessen.

## 1. Sichere Erfassung

**Stand der Umsetzung.** Der lokale Simulator kann die erste Corp-Stellung
je Zug und die Agendawege bei jeder regulären Corp-Wahl getrennt erfassen.
Die Serienprüfung bindet beides an das vorab festgelegte Spiel. Das tatsächliche
Vorkommen konkurrierender Wege ist die offene Frage für die Pilotserie.
Die [KI-Paketregeln](../../../packages/ai/AGENTS.md)
gelten auch für die weitere Arbeit am Simulator.
Server, Webclient, öffentliche Replays und Registry-Schema bleiben unberührt.

### 1a. Ein Beispiel eindeutig definieren

Für die Stellungsbewertung pro Corp-Zug die erste reguläre Entscheidung
in `corp_action.main` vor der Wahl erfassen. Die Corp ist aktiv und am Zug,
es steht keine Choice aus. Corp-Züge ohne solches Fenster zählen.
Für den Planvergleich zusätzlich
jedes echte neue Agenda-Entscheidungsfenster getrennt markieren. Wiederholte
Ausführung desselben gebundenen Plans erzeugt keine neue freie Wahl.

| Getrennt gespeicherter Teil | Inhalt |
| --- | --- |
| Modellmerkmale | Zugnummer, sichtbare Punkte, eigene verfügbare Aktionen, liquide Credits beider Seiten, eigene Handstruktur, sichtbarer Ausbau, bekannte Schutz- und Angriffsmöglichkeiten, zulässige Erinnerungen. Zu jedem Merkmal Quelle, Zeitpunkt, Einheit und Umgang mit unbekannten Werten festhalten. |
| Lokale Zuordnung | Spielursprung, Corp-Zug, Entscheidungsindex, Zustandsversion, Regel-, KI- und Merkmalsversion. Deckfamilien, Seeds und Hashes dienen nur der Trennung und Prüfung. |
| Zielwert | Nach bestätigtem Spielende ein gemeinsamer Wert je Partie. Corp-Sieg ergibt 1, Runner-Sieg 0. Unentschieden, technische Abbrüche, Aktionslimits und ungeklärte Ergebnisse erhalten keinen binären Zielwert. |
| Spätere Planbeispiele | Zum Zeitpunkt der Wahl bekannte Kosten, projizierte Restmittel, Zielbindung, Reichweite der Projektion und offene Risiken je zugelassener Linie. Tatsächliche Folgen separat als Ergebnis erfassen. |

Die Merkmalsfunktion bekommt ausschließlich ausdrücklich zugelassene Werte
aus der damaligen Spielersicht. Fehlt eine Pflichtangabe, scheitert die
Erfassung mit konkreter Diagnose. Fachlich unbekannte Information erhält
einen eigenen Status. Keine Roh-IDs, Decknamen, Seeds, spätere Aufdeckungen,
Partiedauer, gegnerischen Geheimnisse, Debugtexte oder pauschalen
Zustandskopien als Modellmerkmale. Die Sicht der Gegenseite darf auch über
gemeinsame Tabellen und Vorverarbeitung nicht einfließen.

#### Erste Merkmalsfassung

Für den Pilot setzt der lokale Aufrufer von `simulateAiGame` ausschließlich
`corpStudyCapture`. Für eine isolierte Stellungsprobe genügt stattdessen
`corpPositionCapture`. Ohne Aufrufoption bleibt die Erfassung aus. Der
[Beobachter](../../../packages/ai/src/simulation/corp-position-recorder.ts)
prüft die gebundenen Decks vor Spielbeginn und führt pro Partie eine eigene
Stichprobe. Die [Projektion](../../../packages/ai/src/simulation/corp-position-features.ts)
liest nur den bereits geprüften Corp-Input. Die Versionskennung des Pakets
lautet `corp-position-v1`. Für das Modell ist ausschließlich
`positions[].features` vorgesehen.

| Gruppe | Quelle und Maßeinheit |
| --- | --- |
| Grundwerte | Globale Zugnummer ab 0, Corp-Klicks, Punkte und Credits beider Spieler. Der nur für Installation und Rez verfügbare Anteil ist in den Corp-Credits enthalten. |
| Aufbau | Anzahl HQ-Karten, darunter Agenden, ICE und Operationen, Karten in F&E, Außenforts, installierte Agenden, ICE und davon gerezztes ICE. Beim Runner zählen sichtbare Rig-Karten und Icebreaker, Handgröße und Tags. |
| Beobachtungen | Aus der [Corp-Erinnerung](../../../packages/ai/src/belief-state.ts) die Anzahl der für die Corp erkennbaren Runstarts, ausgespielten Runner-Events, Installationen, Druckereignisse und dem Runner bekannten installierten Corp-Karten. Starts und Zugriffe zählen beim Druck einzeln. |
| Einschätzungen | Druck auf HQ, F&E und Außenforts als Werte von 0 bis 1. Der Anteil der Außenfort-Ereignisse an den beobachteten Run- und Zugriffsereignissen bleibt ohne solche Ereignisse `null`. Er ist keine Vorhersage des nächsten Angriffs. |

Der Beobachter prüft die Stichprobe nach dem Replay gegen die angewandten
Aktionen. Bei bestätigter Zuordnung liefert er einmalig den lokalen Datensatz
mit `matchId`, Endhash, Abschlussart, Zahl der beobachteten Corp-Züge ohne
Hauptfenster und dem gemeinsamen Ziel `corpWin`. Aktionsindex und
Zustandsversion verbinden eine Zeile mit der tatsächlich angewandten Aktion.
Die Serienauswertung verknüpft diesen Datensatz über die Match-ID mit
dem vorab geprüften Manifest und der Messfassung. Der Simulator schreibt
keine Trainingsdatei und erweitert weder öffentliche Replays noch Berichte.

### 1b. Messpunkt und Gegenproben

- Im [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts)
  zwischen `assertAiInputIsSideSafe` und `chooseDecisionForSimulation`
  nur die benötigten Stellungsmerkmale erfassen. Die [bestehenden Diagnosezugänge](../../../packages/ai/src/simulation/ai-simulation-config.ts)
  enthalten auch privilegierte Zustände. Für lokale Gegenprüfungen eignen
  sich einzelne Checkpoints und die bestätigte Anwendung einer Aktion.
  Sie dürfen niemals vollständig beim Modell ankommen.
- Die Alternativen entstehen erst innerhalb der Planwahl. Dort die
  [Prüfpunkte aus Schritt 4a](#4a-die-entscheidung-eingrenzen) im selben
  Entscheidungsdurchlauf zählen und mit der tatsächlichen Ausführung
  verbinden. Für die Pilotserie genügen je Gelegenheit die erreichte
  Stufe, der fachliche Ausschlussgrund und die gebundene Wahl. Eine gekürzte
  Liste aus der Diagnose liefert keinen vollständigen Überblick.
- Ergebnisse aus der [Simulationszusammenfassung](../../../packages/ai/src/simulation/ai-simulation-summary.ts)
  nur bei `terminationKind = game_result`, eindeutigem Sieger, fehlerfreiem
  Replay und passendem Endhash zuordnen. Verwaiste, doppelte und widersprüchliche
  Zuordnungen im Prüfbericht ausweisen und den betroffenen Datenlauf sperren.
- In zwei kontrollierten Stellungen unbekannte gegnerische Karten bzw.
  Reihenfolgen variieren und die zulässige Sicht konstant halten. Die
  Merkmale müssen identisch bleiben. Eine sichtbare Änderung an Credits oder
  Punkten muss das erwartete Merkmal ändern. Verbotene Felder gezielt einspeisen
  und ihre Zurückweisung prüfen.
- Dieselben Testpartien mit und ohne Erfassung ausführen. Aktionen, Choices,
  Zufallsprotokoll, Gewinner und Replay abgleichen. StateHashes bei identischer
  Matchbindung vergleichen, sonst jeden Lauf gegen sein eigenes Replay prüfen.

**Abnahme.** Alle Corp-Gegenproben bestehen. Bei jeder Runner-Entscheidung
und in Corp-Reaktionsfenstern bleibt die Stellungsstichprobe leer. Kein Zugriff auf
unzulässige Daten, keine Verhaltensänderung und keine ungeklärte Zuordnung.
Andernfalls zuerst die erzeugende Schicht korrigieren.

### 1c. Agendawege und Zuordnung im Simulator

Der [Beobachter im Planer](../../../packages/ai/src/plans/corp-agenda-probe.ts)
verfolgt ein Vorhaben vom ersten Angebot über die Kostenprüfung bis zur
abschließenden Restzugsuche im selben Entscheidungsdurchlauf. Die
[lokale Erfassung](../../../packages/ai/src/simulation/corp-agenda-recorder.ts)
übernimmt die Wahl erst nach der bestätigten Engine-Aktion. Für
`corp-agenda-v1` zählen die folgenden Stufen aufeinander aufbauend.

| Stufe | Erforderlicher Nachweis |
| --- | --- |
| A | Das Vorhaben benennt Agenda und Fort. Ungebundene Projekte werden separat gezählt. |
| B | Für dasselbe Vorhaben entstehen `pure_rush` und `safe_setup` vor dem Kostenfilter. |
| C | Verschiedene legale erste Schritte mit ausreichenden Mitteln und passender Zuständigkeit für Installation und Schutz. |
| D | Beide Wege sind in der abschließenden Suche auf gleicher Prioritätsstufe ohne bindende Vorentscheidung oder Zufallsauswahl vertreten. Ein dritter Weg kann gewinnen. |
| E | Einer der beiden Wege gewinnt in dieser Konkurrenz. Plan, Kandidat, Schritt und tatsächlich angewandte Aktion stimmen überein. |

E bezeichnet eine Stelle, an der die weichere Bewertung etwas ändern
könnte. Ob eine Änderung besser gespielt hätte, bleibt offen. Der Spielausgang
gehört nur zur gespielten Partie. Die beiden Wege erhalten keine eigenen
Siegziele. Im Test sind die Stufen gezielt herstellbar. Ihre natürliche
Häufigkeit muss der Pilot zeigen.

Je Agenda und Fort zählt pro Fenster die höchste erreichte Stufe.
Eine weitere Gelegenheit erfordert eine Änderung der Stellung, der Kosten
oder der Zulassung oder eine begründete Neuplanung. Fortsetzungen
zählen separat. `byFort` summiert die Gelegenheiten. `byAgenda` zählt
je Partie jede Agenda über alle Forts hinweg einmal bis zu ihrer höchsten
Stufe. Für das Stellungsmodell bleibt es bei der ersten Stellung je Zug,
auch wenn spätere Agendaentscheidungen weitere Beobachtungen liefern.

Die [Serienprüfung](../../../packages/ai/src/simulation/corp-study-series.ts)
bestätigt mit `confirmCorpStudyGame` die vollständige Folge der regulären
Fenster, Zustandsversionen, Aktionsarten, Hashes und das Ergebnis gegen
den Simulatorbericht. `mergeCorpStudySeries` prüft den vorgegebenen Umfang,
eindeutige Zuordnungen, beide Deckhashes, Seeds, Regelstand, Profile und
einheitliche Referenz- und Messfassungen. Der lokale Aufrufer prüft vorab
den Git-Stand und die Prüfsummen. Eine fehlende oder widersprüchliche
Zuordnung sperrt die Auswertung. Der Speicherwert je Partie misst das
unkomprimierte Messpaket als UTF-8-JSON. Die vier Merkmalsgruppen werden
zusätzlich einzeln vermessen. Ihre Größen sind keine weiteren Dateien.

## 2. Pilotserie

**Zweck der 40 Partien ist eine Machbarkeitsmessung.** Zuerst eine Partie
je Paarung ausführen und die acht Ergebnisse vollständig prüfen. Bei
unverändertem Versuch die übrigen 32 ergänzen. Ändert sich die Messung,
betroffene Läufe gesondert halten und auf einheitlichem Stand wiederholen.

1. Partien pro Stunde, Speicher je Partie, Spitzen-RAM und zusätzliche
   Entscheidungszeit durch Erfassung messen. Für die weitere Planung
   `benötigte Partien / gemessene Partien je Stunde` verwenden. Parallelbetrieb
   erst nach Messung hochrechnen.
2. Für jede Paarung reguläre Partien, Corp-Siege, Corp-Beispiele,
   Spiele ohne Corp-Wertung und die Verteilung über frühe und späte
   Züge berichten. Stichproben bis zur echten Engine-Aktion nachverfolgen.
3. **Wo gehen Alternativen verloren?** Je Agenda und Gelegenheit zählen,
   wie oft der Planer Installation und Vorbereitung erkennt, beide mit
   aktuellen Angeboten ausführen könnte, beide nach Pflicht- und Risikoprüfung
   behält und beide tatsächlich gegeneinander bewertet. Nur die letzte Gruppe
   ist für einen Eingriff in die weiche Bewertung interessant.
4. Für zehn unterschiedliche Gelegenheiten, bei weniger für alle, die Ursache
   manuell einordnen. Fehlende Kostenfakten, fehlende Pläne, verlorene
   Unterstützung, eine bindende Pflicht und eine fragliche Abwägung getrennt
   ausweisen. Die [Anleitung zum Score-Audit](../../runbooks/ai-score-plan-audit.md)
   hilft beim Zählen von Agenden und verschiedenen Standorten.

**Entscheidung.** Bei fehlenden ausführbaren Alternativen zuerst den
zuständigen klassischen Plan prüfen. Bei seltenen Vergleichen gezielt weitere
Entwicklungspaarungen auswählen und die Häufigkeit in der unveränderten
Stichprobe separat berichten. Gibt es echte Wahlmöglichkeiten über mehrere
Deckfamilien, mit gemessenen Kosten eine erste Trainingsserie planen.
Liefern beispielsweise vier von 40 Partien je einen brauchbaren
Vergleich, wären für 100 unabhängige Ausgangspartien mit einem solchen
Vergleich grob 1.000 Partien und anschließend 200 Fortsetzungen anzusetzen.
Die kleine Stichprobe erlaubt nur eine erste Kostenschätzung.

## 3. Stellungsbewertung

**Frage.** Wie häufig gewinnt die Corp aus vergleichbaren sichtbaren
Stellungen, wenn beide Seiten mit der erfassten Spielweise fortfahren?
Das Ergebnis ist an Gegner, Deckauswahl und KI-Stand gebunden.

Auf identischen Corp-Beispielen die vier Merkmalsgruppen nacheinander
ergänzen. Je Stufe die Änderung des Prognosefehlers und der Kalibrierung
auf der Validierungsmenge messen. So bleibt der Zusatznutzen von Beobachtung
und Schätzung getrennt prüfbar. Die abschließende Prüfung bleibt reserviert.

1. **Daten schrittweise erweitern.** Zuerst frische Partien verwenden.
   Nach der Pilotserie beispielsweise bei 200, 500 und 1.000 Entwicklungspartien
   prüfen, wie sich der Fehler auf der Validierungsmenge verändert. Historische
   Daten nur als eigenen Vergleich mit und ohne Beimischung untersuchen.
   Anhand des gemessenen Zugewinns über weitere Rechenzeit entscheiden.
2. **Vor dem Training trennen.** Zusammengehörige Partien, alle Corp-Zeitpunkte,
   alle Züge, Wiederholungen und spätere Verzweigungen bleiben in derselben
   Gruppe. Training dient dem Lernen, Validierung der Modellwahl. Zur Prüfung
   separat neue Seeds bekannter Paarungen und vollständig zurückgehaltene
   Deckfamilien verwenden. Vorverarbeitung ausschließlich am Training anpassen.
   Die abschließende Spielserie aus Schritt 6 bleibt unangetastet.
3. **Modelle fair vergleichen.** Alle erhalten dieselben Beispiele. Mit der
   Corp-Siegquote der Trainingspartien als konstanter Prognose beginnen.
   Dann eine logistische
   Regression aus Punkten, Credits und Zugnummer, eine Regression mit allen
   Merkmalen, Gradient Boosting und zuletzt ein kleines neuronales Netz
   vergleichen. Für den ersten Netzversuch genügen als Startkonfiguration
   zwei verdeckte Schichten mit 64 und 32 Einheiten und ein Wahrscheinlichkeitswert.
   Lernparameter und Abbruchzeitpunkt auf der Validierungsmenge wählen.
   Im Training die Beispiele so gewichten, dass jede Partie insgesamt
   dasselbe Gewicht hat. Zufallsstarts und Softwareversionen festhalten.
4. **Pro Partie auswerten.** Quadratische Abweichung zwischen Prognose und
   tatsächlichem Ausgang messen (Brier-Score, kleiner ist besser). Innerhalb
   jeder Partie mitteln und anschließend Partien gleich gewichten. Zusätzlich
   prüfen, wie oft die Corp bei Prognosen um 60 Prozent tatsächlich gewinnt.
   Fehler nach Spielphase und Deckfamilie ausweisen. Besonders die Zeit vor
   einer Agendaentscheidung betrachten, damit leicht vorhersehbare Endspiele
   das Ergebnis nicht verdecken.
5. **Entscheidung vor der unabhängigen Prüfung festhalten.** Einfachstes
   konkurrenzfähiges Modell wählen. Auf zurückgehaltenen Spielen die Differenz
   zum einfachen Vergleichsmodell mit einem 95-Prozent-Intervall aus gemeinsam
   neu gezogenen Spielgruppen berichten. Bei wenigen Familien auch jede
   Familie einzeln zeigen. Bei Überarbeitung einen frischen Prüfsatz verwenden.

**Abnahme.** Eine bessere Prognose gilt nur für die nachweislich geprüften
Gruppen. Bei Gleichstand bleibt das einfachere Modell. Bei einem Vorteil nur
auf vertrauten Decks zuerst auf gelernte Deckidentitäten oder fehlende
Funktionsmerkmale prüfen. Ohne Mehrwert die Stellungsbewertung beenden.
Der direkte Planvergleich kann unabhängig davon sinnvoll sein, sofern
Schritt 2 ausreichend echte Wahlmöglichkeiten belegt.

## 4. Vergleich von Zugplänen

**Frage.** Soll die Corp eine bestimmte Agenda jetzt installieren oder für
dieselbe Agenda zunächst das Fort schützen? Eine einzige Wahrscheinlichkeit
für die aktuelle Stellung ist für beide Wege identisch. Für die Planwahl
brauchen wir zusätzlich Merkmale der jeweiligen Linie und belastbare
Vergleichsergebnisse.

### 4a. Die Entscheidung eingrenzen

Der erste Versuch umfasst nur den Vergleich einer direkten Installation
(`pure_rush`) mit gebundener Schutzvorbereitung (`safe_setup`) für dieselbe
Agenda und dasselbe Fort. Beide müssen unterschiedliche, jetzt ausführbare
erste Schritte haben. Unmittelbare Pflichtentscheidungen, bestehende
Commitments ohne Wechselgrund, feste Prioritätsunterschiede und
Engine-Zufallsauswahlen bleiben außerhalb des Versuchs.

| Prüfpunkt | Fundstelle und Aufgabe |
| --- | --- |
| Agenda und Zeitfenster | [corp.score_agenda](corp-plan-contracts.md#2-corpscore_agenda) besitzt das Wertungsvorhaben. [corp.defend_servers](corp-plan-contracts.md#4-corpdefend_servers) besitzt die Schutzentscheidung. |
| Mögliche Wege | [buildCorpAgendaTurnPlanningSlice](../../../packages/ai/src/corp/score/corp-agenda-turn-planning.ts) liefert Linien, verworfene Wege und Bedingungen für eine Zufallsauswahl. |
| Tatsächliche Konkurrenz | [prepareCorpTurnPlanner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts) mit ausführbaren Planschritten und [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts) verfolgen. Eine lokale Vorzugsvariante allein belegt keine freie Wahl im Gesamtplan. |
| Zulässige Merkmale | Aktuell belegte Kosten, verbleibende Aktionen, finanzierbarer Schutz, HQ-Risiko, verbleibender Wertungsbedarf und jeweilige Informationsgrenze aus der [Risikoprojektion](corp-agenda-risk-projection.md). Zugriffsexposition und Diebstahlwahrscheinlichkeit getrennt halten. |

Die Zählung aus Schritt 2 muss diese Stellen bereits ohne Modelleingriff
unterscheiden. Sind die beiden Wege durchgängig vor dem weichen Vergleich
getrennt, endet dieser Versuch hier. Die Ursache und eine gegebenenfalls
geeignetere Vergleichsfrage dokumentieren. Keine Pflicht lockern, um mehr
Beispiele zu erhalten.

### 4b. Alternative Verläufe erzeugen

1. Zunächst zehn geeignete Entwicklungsstellungen aus verschiedenen Partien
   vollständig prüfen. Von der letzten **vor** der Wahl gebundenen
   Engine- und Planungssituation ausgehen. Portfolio, bisherige Ereignisse,
   Commitments, Regelstand, Zufallszustand, Version und Hash abgleichen.
   Die freie Referenz muss die ursprüngliche Entscheidung reproduzieren.
2. In einem isolierten Versuch je einen zulässigen Weg durch die bestehende
   Planbindung starten. Nur die untersuchte Wahl variieren. Die Engine prüft
   und vollzieht jeden Schritt. Nach der ersten Bindung beide Seiten regulär
   weiterspielen lassen. Neue Information löst die normale Neuplanung aus.
   Der Simulator behält verborgene Karten intern. Beide KIs sehen ausschließlich
   ihre eigene zulässige Sicht. [Exakte Gegenproben](../../runbooks/ai-selfplay-evidence-registry.md#exakte-engine-gegenproben)
   einschließlich atomarer Zufallsauswahlen beachten.
3. Je Zweig Sieg, Wertung oder Verlust der Agenda, Zeit bis zur Wertung,
   zentrale Verluste und Ressourcenverbrauch erfassen. Beispiel für das
   Lernziel aus Corp-Sicht sind +1 bei Sieg nur nach Installation, −1 bei
   Sieg nur nach Schutz und 0 bei gleichem Sieger. Bei 0 gibt es für diese
   Ausgangslage keinen beobachteten Siegvorteil. Ein früherer Score allein
   erzeugt kein positives Sieglabel.
4. Auf viele unabhängige Ausgangspartien erweitern. Dieselbe deterministische
   Fortsetzung mehrmals auszuführen liefert keine neue Erfahrung. Die
   Verteilung günstiger und ungünstiger verdeckter Lagen entsteht über
   unterschiedliche Partien. Eine einzelne Gegenprobe beweist keine
   allgemein bessere Entscheidung.

### 4c. Lernen und prüfen

Ein einfaches Modell schätzt aus den vorab sichtbaren Unterschieden beider
Linien den mittleren Vorteil der Installation. Ein kleines Netz erhält
dieselbe Aufgabe. Die Prognose aus Schritt 3 ist optional als Zusatzmerkmal
prüfbar, wenn sie für das jeweilige Beispiel ohne dessen Spielgruppe trainiert
wurde. Ein nachträglich aufgedeckter Zustand ist als Eingabe ausgeschlossen.

Auf neuen Spielgruppen je Paar den tatsächlich beobachteten Ausgang des
vom Modell bevorzugten Wegs mit dem des klassisch bevorzugten Wegs vergleichen.
Alle Paare einschließlich Gleichständen zählen. Gesondert ausweisen, wie
oft sich die Wahl ändert und wer bei unterschiedlichen Siegern richtig lag.
Fälle mit fehlgeschlagener Fortsetzung sichtbar klären. Der Vergleich prüft
eine einzelne kontrollierte Entscheidung. Seine Ergebnisse bleiben getrennt
von frei gespielten Partien.

**Abnahme.** Nur einen Kandidaten mit nachvollziehbarem Vorteil auf
unabhängigen Paaren weiterverfolgen. Bei zu wenigen unterschiedlichen
Ausgängen die Unsicherheit beziffern und über weitere Gegenproben entscheiden.
Bei Gleichstand mit der bisherigen Wahl bleibt die klassische Bewertung.

## 5. Beobachtung im Selbstspiel

Das eingefrorene Modell bewertet jeden geeigneten Vergleich, während die
klassische KI allein entscheidet. Gleiche Prüfungen wie in Schritt 1 mit
aktivierter Berechnung wiederholen. Modellsignatur, Merkmalsversion,
erwarteten Vorteil und tatsächlich erfolgte Wahl lokal getrennt auswerten.
Keine Veränderung der öffentlichen Ereignisse oder der normalen Diagnostik.

- **Reichweite** als Anteil aller Partien mit mindestens einer abweichenden,
  tatsächlich entscheidbaren Empfehlung angeben. Wenn in 100 Partien nur
  eine solche Stelle vorkommt, kann dieser Eingriff in genau dieser Serie
  höchstens einen zusätzlichen Sieg bewirken.
- **Qualität** an vorab ausgewählten Abweichungen und einer Stichprobe
  übereinstimmender Fälle mit den Gegenproben aus Schritt 4 prüfen.
  Auffällige Unterschiede auf Datenfehler, Prognosefehler und bisherige
  Bewertungsfehler untersuchen. Ergebnisse der frei gespielten Referenz
  niemals einer ungespielten Alternative zurechnen.
- **Kosten** für Merkmalserzeugung und Modellauswertung getrennt messen.
  Median und 95. Perzentil der gesamten Entscheidungszeit, Partien pro
  Stunde und Spitzen-RAM mit der unveränderten Referenz vergleichen.

**Abnahme.** Der Beobachter bleibt nachweislich wirkungslos auf die Partie.
Häufigkeit, erwarteter Gewinn und Rechenkosten rechtfertigen den größeren
Vergleich. Sonst als Analysewerkzeug nutzen oder den Versuch beenden.

## 6. Spielstärketest

### 6a. Begrenzter Eingriff im Simulator

Erst jetzt eine experimentelle Variante im eigenen Worktree erstellen.
Den konkreten Vergleichspunkt aus Schritt 4 anhand eines realen Falls
belegen. Den gelernten Beitrag genau einmal beim zuständigen fachlichen
Vergleich berücksichtigen. Keine Addition bereits angerechneter Fortschritte.
Die [Reihenfolge der Pflichten](turn-campaign-planner.md#31-erst-harte-pflichten-dann-nutzen)
und die bestehende Zuständigkeit für den ausführenden Schritt bleiben erhalten.
Ein pauschaler Bonus im globalen Vergleich könnte wirkungslos sein, wenn
eine frühere Rangstufe die Wahl bereits festlegt.

Modell, Eingabeschema, Skalierung, Wertebereich, Gleichstandsregel und
Laufzeitversion vorab fixieren. Dieselbe Eingabe muss reproduzierbar zur
selben Auswahl führen. Fehlt im aktivierten Versuch ein erforderlicher
Modellbestandteil oder ist das Ergebnis ungültig, bricht der Versuch mit
einer strukturierten Diagnose ab. Die klassische Referenz ist ein eigener
geplanter Lauf. Es gibt keinen stillen Wechsel im Fehlerfall.

**Technische Abnahme.** Neben dem erwünschten Wechsel einen Gegenfall mit
beiden weiterhin legalen Wegen, eine zwingende Pflicht, eine fehlende
Quote und eine veraltete Aktion prüfen. Plan, Step, Route, Supportbindung,
Choice, tatsächliche Kosten und Ergebnis bis zum Engine-Vollzug belegen.
Wiederholbarkeit der KI-Wahl und Replay der ausgeführten Aktionen separat
prüfen. Die [Testmatrix](simulation-test-matrix.md) unterscheidet diese
Nachweise von einer allgemeinen Aussage über Spielstärke.

### 6b. Vollständige freie Partien

| Lauf | Corp | Runner | Zweck |
| --- | --- | --- | --- |
| A | Klassisch | Klassisch | Referenz |
| B | Hybrid | Dieselbe klassische Fassung | Wirkung allein auf Corp-Seite |

1. A und B auf identischen Deckständen, Regeln und Startseeds ohne erzwungene
   Eröffnung spielen. Nur der untersuchte Beitrag darf variieren. Verschiedene
   Runner-Strategien und zurückgehaltene Deckfamilien einschließen.
2. Vor dem Start Mindestnutzen, Laufzeitbudget, Paarungsgewichte und feste
   Spielzahl festschreiben. **Vorschlag** für die Entscheidung sind mindestens
   zwei Prozentpunkte höhere Corp-Siegquote im Mittel der Paarungen,
   eine untere 95-Prozent-Intervallgrenze über null und maximal zehn Prozent
   mehr Entscheidungszeit am 95. Perzentil. Mit einer getrennten Entwicklungsserie
   die Häufigkeit unterschiedlicher Sieger und die nötige Stichprobe für
   diesen Mindestnutzen abschätzen. Reicht das Budget nicht, die verbleibende
   Unsicherheit nennen. Keine nachträgliche Anpassung an die Testresultate.
3. Pro Startbedingung Corp-Sieg in B minus Corp-Sieg in A berechnen. Innerhalb
   der Paarung mitteln, dann Paarungen gleich gewichten. Für das Intervall
   ganze Paarungen und darin zusammengehörige Seedpaare gemeinsam neu ziehen.
   Verbesserung, Verschlechterung und unveränderte Sieger getrennt zählen.
   Alle angesetzten Paare einschließlich technischer Ausfälle bilanzieren.
   Bei ungeklärten Ausfällen keine positive Abnahme.
4. Zusätzlich Ergebnisse je Deckfamilie, Partien ohne Wertung, gestohlene
   Agenden, Spielende und Laufzeit berichten. Rückschritte in einzelnen
   Strategien anhand konkreter Partien untersuchen. Die bestehenden
   [Kennzahlen zur Planverwertung](../../../packages/ai/src/simulation/strategic-plan-conversion-metrics.ts)
   unterstützen die Diagnose. Menschliche Spielstärke lässt sich aus diesem
   Vergleich nicht ableiten.

## 7. Einsatzentscheidung

| Befund | Konsequenz |
| --- | --- |
| Pläne oder notwendige Fakten fehlen | Ursache beim bestehenden Owner beheben und den Pilot erneut prüfen. |
| Gute Prognose, kein Vorteil bei der Wahl | Modell für lokale Analyse behalten, Verhalten unverändert lassen. |
| Ein einfaches Modell erreicht denselben Nutzen | Den leichter prüfbaren Ansatz vorziehen. |
| Vorteil klein, unsicher oder nur bei einzelnen Decks | Reichweite begrenzen und die offene Frage mit neuen Daten prüfen. |
| Robuster Spielstärkegewinn innerhalb des Budgets | Eigenen Übernahmevorschlag mit Modellversion, Betriebsvertrag, Regressionsfällen und Rückkehr zur geprüften klassischen Fassung vorlegen. |

Eine Übernahme in den normalen Spielbetrieb braucht eine eigene Entscheidung.
Dann den [Änderungskompass](change-compass.md), die zuständigen Fachverträge,
Modellbereitstellung und reproduzierbare Versionsbindung aktualisieren.
Kein automatisches Nachtraining im laufenden Spiel. Jede neue Modellversion
durchläuft denselben Vergleich gegen eine festgehaltene Referenz.

Über einen Runner-Versuch entscheiden wir nach der Corp-Auswertung separat.
Datentrennung, Versionierung, Modellvergleich und Simulatorprüfungen lassen
sich wiederverwenden. Merkmale, Planfragen und Wirksamkeitsnachweis müssten
aus Runner-Sicht neu entworfen werden.

## Übergabe und Ablage

- **Beim Start der Pilotserie** die Prüfsummen des lokalen Versuchsplans
  und den festgehaltenen Messstand prüfen. Die Kontrollen aus Schritt 1
  bleiben außerhalb der Pilot- und Prüfbestände.
- **Je Versuch** unter `data/local/` einen eigenen unversionierten Ordner für
  Manifest, Prüfsummen, Datentrennung, Modellspezifikation und Messergebnisse
  vorsehen. Rohdaten, Gewichte und private Nachweise bleiben lokal.
  Paarungsberichte gehören nach `docs/Berichte/`. Für vollständige Serien
  gelten [Registry und Sicherung](../../runbooks/ai-selfplay-evidence-registry.md).
  Trainingszeilen und kontrollierte Zweige zählen nicht als neue Wertungsspiele.
- **Je Abschluss** Fragestellung, geprüfte Fassung, Nenner, Ausfälle, Ergebnis,
  Unsicherheit, Kosten und nächste Entscheidung in einer kurzen Ergebnisnotiz
  zusammenführen. Dauerhafte Erkenntnisse in die zuständige Quelle übernehmen.
- **Prüftiefe** zunächst auf den betroffenen Daten- oder Entscheidungspfad
  begrenzen. Bei Änderungen gemeinsamer Typen und Grenzen Typecheck, Struktur-
  und Paketprüfungen einplanen. Vor einer breiten Übernahme den vollständigen
  KI-Lauf `corepack pnpm test:ai:shards` nach dem lokalen Testvertrag vorsehen.
  Integration nach `main` bleibt ein gesonderter Auftrag.
