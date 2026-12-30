# Umsetzungsstrategie für eine lernende Corporation

Stand 19.12.2026 · Fortwahl-Pilot abgeschlossen · Kein Modell im regulären Spiel

## Einstieg für die Fortsetzung

Die aktuelle Projektplanung steht in [Meister](projekt-meister.md#phase-e--lernen).
Diese Seite dokumentiert die Lernversuche. Die [Versuchsgrundlagen](corp-learning-plan.md)
und die [Architekturprüfung](corp-linear-evaluation.md) beziehen sich
auf die jeweils genannten früheren Spielstände.

Der [Fortwahl-Pilot DOT-001](https://github.com/LevelX2/NETGRID/blob/29455f3f2675ffaa8a44415cfbc9204a7c5a26a8/docs/runbooks/corp-g2-fortwahl-results.md)
lieferte bei 75 von 80 neuen Starts mindestens einen gültigen Vergleich.
In sieben Fällen wechselte der Sieger. Die Mindestzahl von acht für
das Haupttraining wurde verfehlt. Bei vier der sieben hätte der lineare
G2-Zusatz am untersuchten Entscheidungspunkt wegen einer unvollständigen
weiteren Option ausgesetzt. Die reguläre Corp und der Runner haben sich
seit der Versuchsbasis `3c8970b2f5` weiterentwickelt.

Die [unabhängige Prüfung V2](../../runbooks/corp-paired-evaluation-v2-results.md)
aus [PR #33](https://github.com/LevelX2/NETGRID/pull/33) ist abgeschlossen.
Auf 39 gemeinsamen Starts gewann die deterministische Versuchsreferenz
12 Partien, mit linearem Zusatz 14 und mit neuronalem Zusatz 10.
Die reguläre Corp bleibt aktiv. Ob das lineare Modell auf weiteren
Deckfamilien hilft, ist offen.

Der [frühere G2-Zwischenstand](../../runbooks/corp-g2-entscheidung.md)
mit 13 abgeschlossenen Starts gehört zur getrennten ICE-Serie. Für die
Versuchsbindung und Aufbewahrung gelten das
[G2-Runbook](../../runbooks/corp-g2-learning.md) und die
[öffentliche Sicherung der Trainingsdaten](../../runbooks/corp-g2-dot-sicherung.md).
Dot sichert spätestens alle fünf abgeschlossenen Starts im selben Draft-PR.
Die unabhängigen Teststellungen bleiben getrennt und privat.

## Ziel und Aufgabenverteilung

**Ziel** ist eine Corp, die die eigenen Werkzeuge kennt und ihre knappen
Mittel passend zum beobachteten Gegner einsetzt. Vor der Partie soll die
klassische KI mögliche Spielweisen aus dem eigenen Deck ableiten.
Ein freier Vergleich prüft die deterministische Bewertung
konkurrierender Vorhaben. An derselben Stelle messen wir den
Zusatznutzen einer gelernten oder kombinierten Bewertung. Die klassische
Planung führt die Entscheidung aus. Die [Analyse der heutigen
Corp-KI](corp-strategy-analysis.md) trennt vorhandene Fähigkeiten und
vorgeschlagene Erweiterungen.

**Nur die Corporation lernt.** Wir erheben ausschließlich Beispiele vor
Corp-Entscheidungen. Der klassische Runner bleibt über alle Vergleichsläufe
derselben Serie auf derselben KI-Fassung. Er reagiert frei auf die Corp.
Unterschiedliche Runner-Decks prüfen die Übertragbarkeit. Es gibt keine
vorsorgliche Erfassung von Runner-Merkmalen, Runner-Zielwerten oder
Runner-Plänen. Die regulären Spiel- und Replaynachweise bleiben vollständig.

**Entscheidungsebene.** Die automatische Deckanalyse liefert auch für
eigene Listen Hinweise aus Kartenrollen, Fähigkeiten und Kombinationen.
Planmodule stellen ausführbare Wege bereit. Die Metaebene vergleicht
etwa die Finanzierung einer Wertung mit dem Schutz der Zentrale und
dem Aufbau einer Reserve. Sie berücksichtigt Folgekosten, beobachtete
Runner-Mittel und bestehende Bindungen. Das gewählte Modul führt den
gebundenen Weg aus. Die [gemeinsame Planwahl](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
bleibt der Ort für den Vergleich. Die [gepaarte Studie](#gepaarte-strategiewahl)
prüft dort den zusätzlichen Nutzen der Modelle.

## Fünf große Entwicklungsschritte

[Gemeinsame Planwahl](#ergebnis-des-ersten-großen-schritts),
[deterministische Bewertung](#ergebnis-des-zweiten-großen-schritts),
[Trainingsbeispiele](#ergebnis-des-dritten-großen-schritts) und der
[erste Modellvergleich](#ergebnis-des-vierten-großen-schritts)
sind abgeschlossen. Der [Folgeversuch auf neuen Deckfamilien](#aufgabenwahl-auf-neuen-deckfamilien)
trennt die Aufgabe von ihrer Ausführung. Die [Schutzwahl in der
Eröffnung](#schutzwahl-in-der-eröffnung) ist vor der Bindung am selben
ICE erprobt. Der [Vergleich vollständiger Eröffnungszüge](#vollständige-eröffnungszüge)
berücksichtigt die Folgekosten und prüft den zusätzlichen Nutzen der
automatischen Deckanalyse. Der [Schutzbedarf im Runner-Zug](#schutzbedarf-im-runner-zug)
ergänzt diesen Vergleich um das gemeinsame Verteidigungsbudget gegen
erreichbare Angriffe. Die [Aufgabenwahl im laufenden Spiel](#aufgabenwahl-im-laufenden-spiel)
prüft erstmals die wiederholte Modellentscheidung zwischen Verteidigung,
Wertung und Wirtschaft über ganze Partien. Die bisherigen
Phasennummern dienen als Verweise auf Versuchsaufbau und Befunde.
Die Detailuntersuchung 2f ist damit abgeschlossen. Ihre Gegenfälle
prüfen die neue Architektur. Sie bilden keine eigene Warteschlange.

| Schritt | Ergebnis und Versuch | Bisherige Grundlagen |
| --- | --- | --- |
| 1. Gemeinsame Planwahl | Alle zehn Corp-Module am selben Entscheidungspunkt abbilden. Deckvorbereitung, Beobachtungen, Kosten und konkurrierende Ziele vor der Bindung zusammenführen. An 40 Starts messen und den Vollzug geänderter Prioritäten prüfen. | 2b bis 2f |
| 2. Deterministische Strategie | Die zulässigen Angebote im bestehenden Planer gemeinsam bewerten. Eigene Siegwege, Gefahren, Finanzierung, Entwicklung, entgangene Alternativen und Planbindung berücksichtigen. Auf neuen Starts vollständig gegen die reguläre Corp spielen. | 2g und 6b |
| 3. Trainingsbeispiele | Alternative Prioritäten aus derselben freien Planung spielen. Mit einigen hundert Entwicklungsstarts beginnen, nach tatsächlicher Häufigkeit unterschiedlicher Ausgänge erweitern. Spielursprünge und Deckfamilien trennen. | 3 und 4b |
| 4. Lernende Bewertung | Lineares Modell, kleines Netz und Kombination mit der Regel an denselben Angeboten vergleichen. Auf unbekannten Gruppen prüfen und zunächst im Selbstspiel mitlaufen lassen. | 4c und 5 |
| 5. Spielstärke und Einsatz | Reguläre, neue deterministische, neuronale und kombinierte Corp auf identischen Starts gegen denselben Runner vergleichen. Gewinn, Rückschritte, Zeit und Betrieb bewerten. | 6 und 7 |

Schritt 3 benötigt eine verlässliche klassische Referenz und hinreichend
viele echte Wahlmöglichkeiten. Ein Sieg der neuen deterministischen
Regel über die reguläre KI ist dafür keine Voraussetzung. Die stärkere
geprüfte klassische Fassung bleibt Vergleichsmaßstab. Eine optionale
Stellungsbewertung darf die Prüfung der Planwahl ergänzen. Die
Zentralen- und Wertungsfrage aus 4a ist ein Spezialfall. Die weiteren
Planpaare folgen denselben Regeln für Ausführbarkeit, Zielwerte und
Trennung. Die Betriebsentscheidung bleibt ausdrücklich getrennt.

### Versuchsplan für die gemeinsame Planwahl

Messung über die 40 festgelegten Pilotstarts im stabilen Kartenpool.
Keine Verwendung der 160 reservierten Prüfstarts. Der unveränderte
klassische Runner bleibt Gegner. Der Beobachter soll alle Befehle und
Zwischenhashes der bisherigen 40 regulären Läufe reproduzieren. Mit
abweichenden Entscheidungen wird kein Referenzwert
überschrieben.

Vor der Bindung je Hauptfenster getrennt erfassen, welche der zehn Module
Vorhaben anmelden, welche fachlich geprüften Einstiege der Zugplaner
erhält und welche eigenständigen Verwendungen derselben Priorität er
tatsächlich austauschen kann. Ziele, Mittel, Unterstützer, im Zug
projizierte Folge, Reserven und Grenzen der Prognose unterscheiden. Einen
anderen Ausführungsweg desselben Zwecks im selben Vorhaben nicht als neue
strategische Wahl zählen. Gemeinsame erste Aktion mit anderer Bindung
getrennt ausweisen. Abschlüsse, festgelegte Ausführungen, priorisierte
Pflichten, laufende Zusagen und Engine-Auswahlen schützen.

Vergleichen mit den früheren 60 gleichrangigen Geld-Einbau-Fenstern aus
23 Partien. Den Anteil neuer Fälle nach Angebot, tatsächlich
unterschiedlicher Aktion und Spielursprung berichten. Zusätzlich prüfen,
was nach den bisherigen Vorauswahlen fehlt. Eine angebotene Alternative
ist kein Beleg für ihre Überlegenheit.

Für kontrollierte Eingriffe vor der Sichtung der Ergebnisse je
unterschiedlicher Kombination von Hauptaufgaben den ersten freien Fall
mit abweichender Aktion in aufsteigender Start- und Aktionsreihenfolge
verwenden. Mit einem isolierten Prüfwert die andere Richtung binden. Bis
zum Vollzug und über die nächste Planprüfung hinaus verfolgen.
Entscheidungspräfix, nachgewiesenen Plan, Aktion, Replay, Verpflichtungen
und Fehler prüfen. Für übereinstimmende Aktionen die tatsächliche
Planidentität prüfen. Diese Läufe gehören zur technischen Abnahme. Die
umfassende Bewertungsregel und der Spielstärkenachweis folgen
separat.

### Ergebnis des ersten großen Schritts

Die [gemeinsame Planwahl](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
ist im privaten Simulator auf `6aec280e9` umgesetzt und geprüft.
Die zehn Module sind erfasst. Fünf Aufgaben traten tatsächlich in einer
freien Wahl auf. Das sind Wertung, Wertungsfort, Verteidigung, Wirtschaft
und Handmanagement. Seltene Aufgaben benötigen passende Stellungen,
bevor sich ihre Reichweite oder Stärke beurteilen lässt.

| Beobachtung im stabilen Pilotbestand | Fenster | Partien |
| --- | ---: | ---: |
| Frühere freie Wahl zwischen Geld und Einbau, vollständig enthalten | 60 | 23 |
| Alle freien Vergleiche mit der gemeinsamen Schnittstelle | 245 | 37 |
| Davon mit unterschiedlicher erster Aktion | 204 | 37 |
| Davon mit demselben ersten Befehl für alle Alternativen | 41 | 13 |
| Mehrere verschiedene Hauptaufgaben | 101 | 26 |
| Mindestens drei Angebote | 45 | 22 |
| Einstieg außerhalb der bisherigen Endauswahl | 33 | 21 |
| Zusätzliche Fälle gegenüber Geld und Einbau | 185 | 32 |
| Zusätzliche Fälle mit anderer erster Aktion | 144 | 32 |

Von 2.991 Corp-Hauptfenstern waren 720 Zugabschlüsse, 658 vorrangige
Entscheidungen, 489 laufende Bindungen und zwei Engine-Auswahlen.
Von den übrigen 1.122 Planentscheidungen boten 245 eine freie Wahl
zwischen insgesamt 570 Angeboten. Die Tabellenzeilen überschneiden sich.
Die Zahl der Fenster misst die Reichweite der Schnittstelle. Für die
Aufnahme als Trainingspaar gelten zusätzlich die Kriterien aus
[4a](#4a-die-entscheidung-eingrenzen).

Alle 40 Partien endeten regulär. Die 10.763 Befehle und Zwischenhashes,
Zufallsziehungen und Planauflösungen stimmen mit der früheren Referenz
überein. Bei sieben Starts enthalten die privaten Ereignisse für insgesamt
acht Sandstorm-Aktionen zusätzlich `executionParameters.variableRezValue`.
Die zusätzliche Kontrolle ohne Beobachter auf demselben Stand lieferte
auch dafür identische Ereignisprotokolle.

**Zwölf technische Gegenproben.** Neunmal änderte sich der erste Befehl.
Dreimal wechselten bei gleichem Befehl Hauptvorhaben und ausführender
Plan. In Start 2 bei Aktion 152 ging derselbe Geldklick so vom
HQ-Schutz an den allgemeinen Geldaufbau. In Start 1 bei Aktion 19
wurde ein zuvor aus der Endauswahl entfernter Einstieg ausgeführt.
Alle zwölf erreichten den gewählten Einstieg und eine weitere reguläre
Planentscheidung mit gültigem Replay. Für diese kurzen Fortsetzungen
wurde keine Siegquote berechnet.

### Auftrag für den zweiten großen Schritt

1. **Ein gemeinsamer deterministischer Bewerter.** Die Alternativen
   in `corp-strategy-options-v2` aus Sicht der verfügbaren Siegwege
   und des beobachteten Runner-Drucks beurteilen. Fristen, wirksamen
   Schutz nach Rez, Restbedarf, Reserve, erreichbaren Fortschritt
   und verdrängte Verwendung desselben Mittels berücksichtigen.
   Für jeden Wechsel den ausschlaggebenden Unterschied nachweisen.
2. **Grenzen der Wahl prüfen.** Von 877 regulären Planentscheidungen
   ohne freie Alternative enthielten 427 einen Einstieg anderer
   Priorität. An diesen Fällen begründete Fachvorgaben von lokalen
   Vorlieben trennen. Die Regel darf feste Pflichten und die Grenzen
   zwischen P4, P5 und P6 nicht durch bloße Zahlenwerte umgehen.
   Bei Bedarf die Einstufung am verantwortlichen Modul korrigieren.
3. **Vollständig spielen.** Die Regel an Entwicklungsfällen entwerfen,
   dann unverändert in allen freien Fenstern neuer Partien anwenden.
   Gegen die reguläre Corp auf denselben Starts nach
   [2g](#2g-klassischer-vergleich) vergleichen. Neben Siegen und
   Laufzeit auch umgesetzte Aufträge, Wechsel, Abbrüche und verpasste
   Wertungen berichten. Die 160 reservierten Prüfstarts bleiben frei.
   Die stärkere klassische Fassung dient als Referenz für Schritt 3.

**Grenzen der Planwahl.** Die 427 früheren Ausschlüsse mit
unterschiedlichen Prioritäten sind nach dem tatsächlich gewählten
Auftrag und allen niedrigeren Einstiegen aufgeschlüsselt. In 290
Fenstern lagen P4 und P6 vor, in 79 P5 und P6, in 56 alle drei und
zweimal nur P4 und P5. In 75 Fällen hätten sämtliche niedriger
eingestuften Einstiege denselben ersten Befehl ausgeführt.

- Von 425 Fenstern mit P6 enthielten 211 auf dieser Stufe nur die
  Verwertung übriger Kapazität, 163 nur Liquiditätsaufbau. In den
  anderen 51 gab es unter anderem zusätzliche Verteidigung oder
  Fortbau. P6 allein belegt keine fehlende strategische Alternative.
- In allen 58 Vergleichen P4 gegen P5 war ein anderer Befehl vorhanden.
  Zwölfmal ging es um die Wertung und achtmal um ihre Finanzierung.
  In 36 Fällen hatte unmittelbarer Ertrag Vorrang, zweimal die Vorbereitung
  einer Geldoperation. Die zwei letzteren schließen mit einem Credit die
  Finanzierungslücke. In Start 13 bei Index 148 stand Handmanagement,
  in Start 23 bei Index 32 Verteidigung dagegen.
- Der Vorrang der Geldoperation stammt aus dem
  [Wirtschaftsmodul](../../../packages/ai/src/corp/economy/economy-plan-module.ts).
  Das ist eine strategische Vorentscheidung. Der Vorteil gegenüber der
  konkurrierenden Nutzung ist damit offen. Ein Dringlichkeitsfehler
  der [Verteidigung](../../../packages/ai/src/plans/corp-defense-funding-contract.ts)
  folgt aus dem bloßen Vorhandensein eines P5-Angebots nicht. Der
  Vergleich behält diese Einstufungen bei. Eine Änderung dort würde
  gleichzeitig die Auswahlmenge verändern und braucht eine eigene
  Gegenprobe an der Quelle.

### Ergebnis des zweiten großen Schritts

Die [deterministische Bewertung](corp-plan-decisions.md#deterministische-bewertung-im-simulator)
ist in der gemeinsamen Planwahl auf `742beacb9` umgesetzt. Die
[Versuchsbedingungen](#2g-klassischer-vergleich) waren vor dem Lauf
festgelegt. Die reguläre Corp bleibt die Referenz für Trainingspaare.
Die neue Regel bleibt zum Vergleich im Simulator. Der Spielbetrieb
verwendet unverändert die bisherige Planung.

| 40 gepaarte Starts, 80 freie Partien | Bisherige Corp | Neue Bewertung |
| --- | ---: | ---: |
| Siege | 14 (35 %) | 11 (27,5 %) |
| Ohne Wertung | 14 | 14 |
| Gewertete / gestohlene Agenden | 62 / 108 | 57 / 113 |
| Hauptfenster / freie Vergleiche | 3.288 / 269 | 3.402 / 264 |
| Freie Wahl einer Wertungsaufgabe | 78 | 93 |
| Freie Wahl von Wirtschaft / Verteidigung | 73 / 48 | 44 / 58 |
| Hauptentscheidung bis Vollzug, 95. Perzentil | 268,1 ms | 294,3 ms |

**Entscheidung.** Elfmal gewinnen beide Corp-Varianten und 26-mal
beide Runner. Drei Siege gehen verloren, keiner kommt hinzu. Das ergibt
−7,5 Prozentpunkte mit einem 95-Prozent-Intervall von −20 bis 0.
Der exakte zweiseitige Vorzeichentest ergibt p = 0,25. Ohne einen
einzigen positiven Wechsel kann auch das erneute Ziehen aus diesem
Bestand keinen positiven Unterschied erzeugen. Drei Wechsel reichen
nicht aus, um die generelle Unterlegenheit der Regel zu behaupten.
Das Zeitbudget ist mit +9,76 % knapp eingehalten. Die Bewertungsfunktion
allein braucht am 95. Perzentil 0,89 ms. Die Gesamtzeiten enthalten
Engine, Erfassung und parallele lokale Last.

**Wirkung.** In 36 Starts gelangt die neue Regel zur freien Wahl. Sie
ändert 69 Aufträge in 28 Partien, darunter 46 Wechsel der Hauptaufgabe.
26 beginnen mit demselben Befehl, darunter 19 Umwidmungen eines Ertrags
zur Wertungsfinanzierung. In 24 Partien ändert sich tatsächlich der
Befehlsverlauf. Der Deckbeitrag unterscheidet Angebote in 86 Fenstern
und fällt bei 31 Wechseln verschieden aus. Der Abschlag für eine
verdrängte knappe Frist greift in keinem dieser freien Vergleiche.
Für ihn liegt nur die gezielte Testgegenprobe vor.

Alle 80 Partien enden regulär. Die 24.476 Befehle wurden zusätzlich
mitsamt Zufallsauswahlen, LegalActions und Zwischenhashes nachgespielt.
Alle ersten Abweichungen liegen an einer freien Wahl mit identischen
Angeboten. Vorher stimmen Befehle, Planauflösungen und Zwischenhashes
überein. Jede gewählte Bindung führt zur vorgesehenen legalen Aktion.
Bei 55 Änderungen folgt eine vorgesehene Informationsgrenze. Viermal
ist im nächsten Zustand der Einstieg, der Weg oder der geplante
Folgeschritt nicht mehr verfügbar. Die normale Neuplanung greift.
Keine Variante lässt eine unmittelbar legale Wertung aus.

**Rückschritte.** Die Ergebnisse stehen jeweils in der Reihenfolge
Corp und Runner, zuerst die bisherige Corp, dann die Variante A.
Die drei freien Verläufe isolieren keine Einzelursache.

- **P04, C4 gegen R4, 8∶4 auf 6∶8.** Vier Credits statt Einbau beim
  letzten Klick. Beide werten im zweiten eigenen Zug. A verliert
  später durch zwei Diebstähle im selben Zug.
- **P13, C1 gegen R3, 7∶5 auf 5∶8.** Drei Umbindungen ohne anderen
  Befehl. Bei Index 259 gibt der Bonus für einen weiteren Einbau
  den Ausschlag für HQ. Genau diese Fortsetzung scheitert an der
  nächsten Prüfung. Später erreichen beide wieder 23 Credits.
  A rezzt ICE für 16. R kann im nächsten Zug eine Operation für
  zwölf spielen und werten. Bei A stiehlt der Runner dieselbe Agenda.
- **P26, C2 gegen R2, 8∶3 auf 2∶9.** Nach einer Umbindung bei gleichem
  Befehl zieht A bei Index 119 zuerst für den Schutz. R rezzt die
  Wirtschaftskarte sofort und kann sie zweimal nutzen. Der Zug endet
  mit 14 statt zwölf Credits. Weitere Agendaentscheidungen weichen ab.

Der lokale Bericht unter
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Strategievergleich.html`
enthält alle Paarungen, beide Deckseiten, Verlauf, Abbrüche und
Wertbeiträge je Wechsel. Er liegt im nicht versionierten Berichtsordner
des Hauptcheckouts. Die Nachweise zu den Paarungen 1256 bis 1263
liegen dort unter
`data/local/learned-evaluation/corp-strategiebewertung-20261215/`.

## Bisherige Phasen und Prüfkriterien

| Schritt | Ergebnis | Wann lohnt sich der nächste Schritt? |
| --- | --- | --- |
| [0. Bestand und Versuchsplan](#0-bestand-und-versuchsplan) | Verwendbare Quellen, feste Vergleichsbedingungen | Der Versuch ist mit heutigen Decks reproduzierbar. |
| [1. Sichere Erfassung](#1-sichere-erfassung) | Geprüfte Merkmale unmittelbar vor der Wahl | Die Erfassung ist vollständig und verändert keine Entscheidung. |
| [2. Pilotserie](#2-pilotserie) | Deckvorbereitung, strategische Wahlfenster und Kosten an 40 Starts | Wir kennen die erste beeinflussbare Abwägung und ihre Reichweite. |
| [2d. Gemeinsame Schnittstelle](#2d-gemeinsame-schnittstelle) | Planangebote, gemeinsame Bewertung und verbindliche Ausführung | Für zwei wählbare Verwendungen sind Alternativen, Kombinationen und Auftrag bis zum Vollzug belegt. |
| [2e. Deterministische Bewertung](#2e-deterministische-bewertung) | Erklärbare Gewichtung im bestehenden Planer | Nur freie Prioritäten ändern sich, die Ausführung ist nachgewiesen. |
| [2f. Gezielte Verbesserung](#2f-gezielte-verbesserung) | Kontrollierte Fortsetzungen und freie Entwicklungspartien | Die beobachteten Grenzen gehen in die gemeinsame Planwahl ein. |
| [2g. Klassischer Vergleich](#2g-klassischer-vergleich) | Freie Partien gegen die bisherige Corp als Vergleichswert | Die beste geprüfte klassische Fassung steht fest. |
| [3. Trainingsdaten](#3-trainingsdaten) | Vollständige Paare aus derselben Ausgangslage | Aussagekräftige Zielwerte und getrennte Spielgruppen liegen vor. |
| [4. Vergleich strategischer Prioritäten](#4-vergleich-strategischer-prioritäten) | Gleiche Lage, zwei zulässige Ressourcenbindungen | Das Modell bevorzugt auf neuen Fällen häufiger die bessere Richtung. |
| [5. Beobachtung im Selbstspiel](#5-beobachtung-im-selbstspiel) | Abweichungen, Reichweite und Laufzeit ohne Spieleinfluss | Ein messbarer Vorteil in vollständigen Partien ist plausibel. |
| [6. Spielstärketest](#6-spielstärketest) | Deterministische, neuronale und kombinierte Bewertung gegen dieselben Gegner | Der Vorteil ist praktisch relevant, belastbar und technisch sicher. |
| [7. Einsatzentscheidung](#7-einsatzentscheidung) | Empfehlung für Betrieb, weitere Forschung oder Abschluss | Erst danach über eine Übernahme und die nächste Lernaufgabe entscheiden. |

**Bisheriger Befund.** Die Erfassung aus Phase 1 und der technische Pilot mit acht
Partien sind abgeschlossen. [Schritt 2b](#2b-strategische-entscheidung-analysieren)
liefert die Bestandsaufnahme. In [2c](#2c-deckvorbereitung-und-neue-messung)
verbindet der Simulator die Deckvorbereitung mit der tatsächlich gewählten
Absicht, dem beobachteten Runner und dem ausgeführten Plan. Die ersten
[Ausschlüsse bei der Zuteilung](corp-strategy-analysis.md#wo-alternativen-bei-der-zuteilung-entfallen)
sind belegt. Die 40 Pilotstarts sind vollständig ausgewertet.
Der erste Vertrag für 2d.1 ist im Simulator erprobt. Die
[Untersuchung aller zehn Corp-Module](corp-plan-decisions.md) aus 2d.2
ist abgeschlossen. 2d.3 ist für die vier Kernmodule abgeschlossen.
Der Simulator unterscheidet die beiden möglichen Wertungsorte und
weist die Gründe für die 126 zuvor ungeklärten Einträge aus. In 2d.4
sind zwei Wertungsorte und die [Kombination von Schutz und
Wertung](corp-strategy-analysis.md#schutz-und-wertungszeitpunkt) untersucht.
Die [Auswertung der Geldaktionen](corp-strategy-analysis.md#ein-geldklick-mit-mehreren-zwecken)
trennt den gewählten Zweck von der späteren Ausgabe. Bei der
[Imperialen Garde](corp-strategy-analysis.md#imperiale-garde-vor-hq-oder-fe)
erklärt die Klickgrenze den Wechsel vom Geldbedarf für HQ zum Einbau
vor F&E. Die [Gegenprobe zur Planbindung](corp-strategy-analysis.md#planbindung-und-letzter-sicherer-klick)
ist abgeschlossen. Der erste produktive Schritt in 2d.5 schützt den
[letzten Abwehrklick](corp-strategy-analysis.md#fristprüfung-im-zugplaner).
Jetzt vergleicht der Zugplaner auch die von der Verteidigung angebotenen
[Einbauten vor HQ und F&E](corp-strategy-analysis.md#hq-und-fe-in-der-gemeinsamen-zugplanung).
Die [Finanzierungsaufträge](corp-strategy-analysis.md#geld-für-die-zweite-zentrale-oder-die-wertung)
trennen Wertung, Zentralenschutz und eigenen Geldaufbau.
Der Zugplaner vergleicht auch die Restkosten mehrerer Wertungsorte.
Die [Wiederholung von 1–8](corp-strategy-analysis.md#erneute-prüfung-der-acht-starts)
ergibt eine Stellung mit zwei technischen Paaren und keine frei
beeinflussbare Zuteilung. In 2e durfte die deterministische Regel erstmals
[in einer konstruierten Stellung die Reihenfolge ändern](corp-strategy-analysis.md#reihenfolge-bei-zwei-fälligen-aufträgen).
Beide Schutzaufträge blieben finanzierbar. Der reguläre Spielbetrieb
verwendet weiterhin die bisherige Planwahl. Im nächsten Versuch entstanden
[echte Wahlmöglichkeiten zwischen Finanzierung und Einbau](corp-strategy-analysis.md#finanzierung-oder-einbau)
in fünf der ersten acht Partien. Im vollständigen Pilot gab es in
23 von 40 Partien eine freie Wahl zwischen Geld und Einbau. Für die
[gezielte Untersuchung in 2f](#2f-gezielte-verbesserung) wurden zehn
Entwicklungsfälle und acht neue Partien ausgewertet. Zweimal ändert
sich der erste Klick, ohne die Wertung zu beschleunigen. In den neuen
Partien bleibt die erste freie Wahl unverändert. Die anschließende
Prüfung der Planbindung verändert in einem bekannten Fall den zweiten
Klick. Die Wertung verzögert sich. In 96 neuen Eröffnungen ergibt
sich kein weiterer Wechsel des zweiten Klicks. Die Verteilung einer einzigen ICE-Kopie
auf Zentrale und Wertungsfort blieb in allen 40 Partien unfrei.
Die 160 reservierten Starts bleiben unbenutzt.

Geplante Stichprobengrößen und Erfolgsschwellen sind Vorschläge für diesen
Versuch. Gemessene Werte sind dem jeweiligen Quellstand zugeordnet.
Den Aufwand für Gegenproben und freie Vergleiche nach der Reichweitenmessung
in 2d schätzen.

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
Wertung verpassen kann. Zwei Beobachtungen aus der Registry liefern
Prüffragen für die Auswertung.

- **SP-968.** In Paarung 1009 mit den [Playtestdecks](../card-rules/maintenance-window-pilot-contract.md#standarddecks-und-frühere-playtestdecks)
  „Mobile Werkstatt“ und „Geplanter Verschleiß“ in Version 0.2.0 blieb
  die Corp in 19 von 40 Partien ohne Wertung. Der Runner stahl später
  zehn Agenden, die die KI für die Wertungsplanung zugelassen hatte.
  Das gilt für diese Listen und die damalige KI-Fassung. Ob Pläne fehlten,
  die KI Alternativen ungünstig bewertete oder die Paarung ausschlaggebend
  war, bleibt offen.
- **Express Shutdown.** Bei den Paarungen 387, 395 und 396 ist zu prüfen,
  ob die Corp geschützt werten konnte, ob sie bei sichtbarer
  HQ-Umleitung die Archive ausreichend schützte und ob der Runner sich
  rechtzeitig vorbereitete. Eine mögliche verdeckte Abwehr gegen Tags
  allein erklärt den Ausgang nicht.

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

Der ursprüngliche lokale Versuchsplan `data/local/learned-evaluation/phase-1-corp-abnahme-20261213/Versuchsplan.md`
im Hauptcheckout führt die 40 Starts und die 160 Reserven. Der aktuelle Stand steht in
[Schritt 2](#2-pilotserie). Für **beide vollständigen Decklisten** zählen alle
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
Die Serienprüfung bindet beides an das vorab festgelegte Spiel. Die statische
Vorbereitung aus Schritt 2c gibt es einzeln und zusammen mit der
[strategischen Beobachtung](corp-strategy-analysis.md#absicht-und-plan-im-simulator).
Die Prüfung einer ganzen Serie mit dem erweiterten Paket steht noch aus.
Die [KI-Paketregeln](../../../packages/ai/AGENTS.md)
gelten auch für die weitere Arbeit am Simulator.
Server, Webclient, öffentliche Replays und Registry-Schema bleiben unberührt.

### 1a. Ein Beispiel eindeutig definieren

Für die Stellungsbewertung pro Corp-Zug die erste reguläre Entscheidung
in `corp_action.main` vor der Wahl erfassen. Die Corp ist aktiv und am Zug,
es steht keine Choice aus. Corp-Züge ohne solches Fenster zählen.
Für die Diagnose der Agendawege zusätzlich jedes neue Entscheidungsfenster
für eine Agenda getrennt markieren. Wiederholte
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

Für den technischen Pilot setzt der lokale Aufrufer von `simulateAiGame` ausschließlich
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

Der Beobachter prüft die Stichprobe nach der Simulation gegen die angewandten
Aktionen. Bei bestätigter Zuordnung liefert er einmalig den lokalen Datensatz
mit `matchId`, Endhash, Abschlussart, Zahl der beobachteten Corp-Züge ohne
Hauptfenster und dem gemeinsamen Ziel `corpWin`. Aktionsindex und
Zustandsversion verbinden eine Zeile mit der tatsächlich angewandten Aktion.
Die Serienauswertung verknüpft diesen Datensatz über die Match-ID mit
dem vorab geprüften Manifest und der Messfassung. Der Simulator schreibt
keine Trainingsdatei und erweitert weder öffentliche Replays noch Berichte.

### 1b. Messpunkt und Gegenproben

- Im [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts)
  nach dem Aufbau der KI-Eingabe und vor `chooseDecisionForSimulation`
  nur die benötigten Stellungsmerkmale erfassen. Die [bestehenden Diagnosezugänge](../../../packages/ai/src/simulation/ai-simulation-config.ts)
  enthalten auch privilegierte Zustände. Für lokale Gegenprüfungen eignen
  sich einzelne Checkpoints und die bestätigte Anwendung einer Aktion.
  Sie dürfen niemals vollständig beim Modell ankommen.
- Die Alternativen entstehen erst innerhalb der Planwahl. Dort die
  [Prüfpunkte aus Schritt 1c](#1c-agendawege-und-zuordnung-im-simulator) im selben
  Entscheidungsdurchlauf zählen und mit der tatsächlichen Ausführung
  verbinden. Für die Pilotserie genügen je Gelegenheit die erreichte
  Stufe, der fachliche Ausschlussgrund und die gebundene Wahl. Eine gekürzte
  Liste aus der Diagnose liefert keinen vollständigen Überblick.
- Ergebnisse aus der [Simulationszusammenfassung](../../../packages/ai/src/simulation/ai-simulation-summary.ts)
  nur bei `terminationKind = game_result`, eindeutigem Sieger und passendem
  Endhash zuordnen. Für Trainingspartien gilt die [Replaystichprobe](simulation-test-matrix.md#automatische-replayprüfung).
  Ein fehlgeschlagenes Replay sperrt die Zuordnung. Verwaiste, doppelte und widersprüchliche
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
Siegziele. Im Test sind die Stufen gezielt herstellbar. Die gemessene
Häufigkeit steht in [Schritt 2a](#2a-ergebnis-des-technischen-pilots).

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

**Die 40 Startbedingungen dienen der Machbarkeit.** Sie liefern noch keine
Schätzung der Spielstärke eines Modells. Die ersten acht bisherigen
Messungen und die neue Fragestellung haben getrennte Nachweise.

### 2a. Ergebnis des technischen Pilots

Am 13.12.2026 endeten je acht Mess- und Kontrollläufe regulär. Die acht
Partien zählen einmal. Die Corp gewann drei davon. Es gab 119 erste
Stellungen und 474 reguläre Corp-Fenster. Von 400 Installationsvorhaben
waren in 258 Fällen über 128 Fenster die konkrete Agenda und ICE am selben
Ziel jeweils legal. Innerhalb dieser 258 Fälle entstand 19-mal nur die
direkte Linie, 29-mal nur die vorbereitende und 210-mal keine der beiden.
**Kein einziges Vorhaben erreichte Stufe B** und damit auch keines E.
In sieben von 41 Agenda-Ziel-Kombinationen traten beide Wege zu
unterschiedlichen Zeitpunkten auf. Legalität, Zeitpunkt, Finanzierung und
gebundener Schutz sind getrennte Fragen.

Der Runner erzielte 29 Punkte über F&E, elf über HQ und neun über Außenforts.
Die 40 von 49 Punkten über Zentralen motivieren eine Prüffrage. Sie belegen
keine vermeidbare Fehlentscheidung. Die bisherigen Agendawege bleiben als
Diagnose für die Umsetzung einer Strategie erhalten. Ihr gemeinsames
Auftreten in der letzten Suche ist keine Voraussetzung für die neue Messung.

### 2b. Strategische Entscheidung analysieren

Die [Analyse der Corp-KI](corp-strategy-analysis.md) zeigt den Weg vom
eigenen Deck über die bewerteten Strategien bis zum ausführenden Plan.
Auf allen 474 gespeicherten Vorzuständen ermittelte der geprüfte heutige
Code mindestens zwei produktive strategische Kandidaten. Das tatsächliche
Halten oder Wechseln der Absicht und die Verwendung knapper Mittel müssen
künftig direkt im Durchlauf beobachtet werden. Die frühere Aufzeichnung
liefert dafür keine vollständige Planhistorie.

**Erste Frage.** Wenn ein ICE, ein Klick oder freie Credits knapp sind,
soll die Corp zuerst HQ oder F&E sichern oder ein finanzierbares Wertungsfort
voranbringen? Die bedrohte Zentrale muss konkret bestimmbar sein. Aufbau
der Wirtschaft und Nachziehen mit ihrem jeweiligen Zweck erfassen.
Eigenständige Vergleiche dieser Prioritäten sowie ein Wechsel des
langfristigen Siegwegs sind spätere, getrennt zu prüfende Fragen.

### 2c. Deckvorbereitung und neue Messung

1. **Vor der Starthand umgesetzt.** Die [automatische Vorbereitung](corp-strategy-analysis.md#automatische-vorbereitung-im-simulator)
   ermittelt für eigene und mitgelieferte Decks die belegten Werkzeuge,
   Stückzahlen, Partner, Lücken und Überschneidungen. Kostengrößen und
   Anlässe zur erneuten Prüfung sind je Verwendung beschrieben.
   `prepareCorpDeck` prüft eine Liste ohne Partie. `corpDeckPreparationCapture`
   erfasst das Ergebnis im Simulator ohne Einfluss auf Entscheidungen.
   Die bisherigen Stellungspakete und Agendawege behalten ihre Schemata.
2. **Absicht und Plan im Simulator verbunden.** `corpStrategyCapture`
   erfasst die Rangfolge vor der Bindung, die aktive Linie mit Halte- oder
   Wechselgrund, die Mittel in der Hand und den aus Corp-Sicht erkennbaren
   Druck. Die erste Planung ohne erkennbare Bindung oder Vorrang je Zug
   dient als Prüfpunkt. Eine Änderung der Lage, eine ausdrückliche
   Neubewertung und ein Wechsel werden getrennt erfasst. Reaktionen
   liefern keine zusätzlichen Lernbeispiele.
3. **Erste Ausschlüsse erfasst.** `corp-strategy-v2` verfolgt die
   Bewertung einzelner ICE-Wege, die Auswahl eines Schutzauftrags,
   die Finanzierung und die daraus entstandenen Pläne. Folgebindungen
   sind verknüpft, soweit der Planer sie belegt. Die Prüfung vor der
   Verteidigungsentscheidung und die weiteren Pilotaufgaben gehen in
   [2d](#2d-gemeinsame-schnittstelle) über.
   Für zwei getrennte ICE müssen auch beide Einbauten und Reserven
   rechtzeitig finanzierbar sein. Bei gleichem Geldeinstieg muss der
   Folgeauftrag unterscheidbar bleiben. Die Abdeckung bei neuen Informationen,
   Abbruch und erfüllten Vorhaben mit konstruierten Fällen abnehmen.
   Aktuelle Tragfähigkeit, unbekannte Werte und verbleibende Alternativen
   müssen getrennt belegbar sein. Diagnose und spätere Folgen bleiben
   außerhalb der Vorabmerkmale.
4. **Tatsächliche Reichweite** anhand der [Kriterien aus 4a](#4a-die-entscheidung-eingrenzen)
   messen. Je Deck und Paarung Fenster, unterschiedliche Partien, gebundene
   Fälle, fehlende Mittel, fehlende Pläne, Pflichten und offene Alternativen
   ausweisen. Zehn Fälle aus verschiedenen Partien prüfen, bei weniger alle.
   Auch Fälle mit nur einem verbleibenden Weg untersuchen.
5. **Technische Abnahme vor dem Weiterlauf.** Die Gegenproben aus Schritt 1
   auf neue Merkmale, Deckbindung, Speicher und Zeitpunkte erweitern.
   Referenz, Messcode, Kartenstand, neue Kennung und Manifest einfrieren.
   Starts 1–8 mit neuer Messung und passender Kontrolle erneut erfassen.
   Erst nach erfolgreichem Abgleich über 9–40 entscheiden. Der lokale
   [Planstand](#übergabe-und-ablage) regelt Zählung und Stopps.
   Keine Mischung mit der bisherigen Messfassung. Bei einer produktiven
   Änderung eine eigene Referenz und getrennte Serie vorsehen.
6. **Aufwand schätzen.** Laufzeit des Deckaufbaus, Entscheidungszeit
   (Median und 95. Perzentil), Partien je Stunde, Spitzen-RAM und Bytes
   getrennt für Deck, Fenster, Partien und private Nachweise ermitteln.
   Für weitere Gegenproben die Zahl verschiedener Partien mit geeigneter
   Wahl durch die Zahl geprüfter Partien teilen. Bei vier von 40 wären
   für 100 solche Ausgangspartien grob 1.000 Partien und mindestens
   200 Fortsetzungen anzusetzen. Das ist ein Rechenbeispiel.

**Entscheidung.** Fehlen Werkzeuge im Profil oder Ansprüche vor der
Zuteilung, zuerst die jeweilige Erkennung korrigieren und neu prüfen.
Sind plausible Wechsel ausschließlich wegen ausbleibender Neubewertung
blockiert, den Auslöser anhand gebundener Fälle prüfen. Sind Alternativen
zu selten, eine gesonderte Erkundung planen und die ursprüngliche
Häufigkeit berichten. Erst bei ausreichender Reichweite über verschiedene
Deckfamilien Gegenproben für Schritt 4 budgetieren.

### 2d. Gemeinsame Schnittstelle

Die vorhandene [Zugplanung](turn-campaign-planner.md#22-planungs-heads-vor-der-executor-auswahl)
vergleicht Beiträge der Fachmodule. Wir erweitern diese Abwägung an
der Stelle, an der die konkurrierenden Verwendungen noch zugänglich sind.
Jede strategische Wahl hat genau eine zuständige Stelle. Die Fachmodule
ermitteln Kosten, Wirkung, Fristen und ausführbare Varianten. Die
gemeinsame Planung bewertet die Folgen für alle beteiligten Vorhaben.
Eine spätere lokale Wahl darf den erteilten Auftrag nur innerhalb
ausdrücklich offener Spielräume konkretisieren.

#### 2d.1. Gemeinsames Bewertungsformat

**Erster Umfang.** Die gleiche ICE-Kopie kann entweder eine gefährdete
Zentrale (Z) oder ein konkretes Wertungsprojekt (W) schützen. Geld, auch
zweckgebundene Credits, Installationsklicks und nötige Reserven gehören
zur Beurteilung. Die [Beobachtung vor der Auswahl](../../../packages/ai/src/corp/defense/corp-allocation-offers.ts)
liest die geprüften Einzelwege in `corp.defend_servers` vor dem ersten
regulären Schutzauftrag. Für passende Kopien prüft sie dort HQ und F&E
mit der bestehenden Verteidigungsbewertung. Die spätere Planauswahl
beeinflusst diese Aufnahme nicht. Nur die private Messung führt die
Zusatzprüfung aus. Der Recorder hält sie getrennt von der späteren
Zentralenprüfung und von der Zugrestsuche fest.

Die [Zuordnung im Simulator](../../../packages/ai/src/simulation/corp-allocation-requests.ts)
verbindet je Z/W-Paar den Zeitpunkt, dieselbe physische Karte, beide
legalen Aktionen, das Projekt und dessen Bedarf. Diese privaten Schlüssel
bleiben außerhalb der [Bewertung](../../../packages/ai/src/plans/corp-allocation-evaluation.ts).
`corp-allocation-v2` enthält nur die vorab bekannte Lage, die eigene
strategische Linie, Werkzeuge aus Liste und Hand sowie beide Verwendungen
mit Aufwand, Wirkung und Frist der konkreten Agendainstallation.
Die Antwort besteht aus zwei endlichen, innerhalb des Paars
vergleichbaren Werten. Höher bedeutet bevorzugt, Gleichstand bleibt
offen. Weder der Bewertende noch die Beobachtung erteilen eine Aktion.
Es gibt keinen Ersatzwert für unklare Projektionen. Ein unbekannter
Restaufwand bleibt ausdrücklich unbekannt.

**Erste Gegenprobe.** Die vier technischen Startfolgen aus 2c auf
`b020b0f00` wurden mit der neuen Erfassung wiederholt. Alle 480 Aktionen
einschließlich der Zustandsnachweise und alle vier Endhashes stimmen
überein. Bei 149 Corp-Hauptfenstern gab es ein Fenster mit einem
einzeln finanzierten Schutzschritt für W und kein frühes Z/W-Paar.
Drei Folgen endeten an der technischen Grenze von 126 Aktionen.
In den [konstruierten Varianten](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
mit offenem HQ oder offener F&E wurde jeweils ein Paar sichtbar, bevor
die höhere Priorität der Zentrale entschied. Bei sieben Credits und
offenem HQ blieben zwei Agenden für dieselbe ICE-Kopie unterscheidbar.
Diese Varianten zählen weder als freie Entscheidungen noch als Partien.

#### 2d.2. Entscheidungen der Planmodule

Die [Bestandsaufnahme](corp-plan-decisions.md) erfasst vier Kernmodule,
fünf taktische Module und den Zugabschluss. Die größten frühen
Einschränkungen für die Pilotfrage liegen in der Auswahl des Wertungsorts,
des Schutzprojekts und der Verteidigungsgruppe. Ein Geldklick kann in
der Suche mehreren Zielen dienen. Die Ausführung einer bereits gebundenen
Bestrafungsfolge sowie der Zugabschluss benötigen keine erneute
Zielauswahl. Vorhandene Bindungen und P0–P3 bleiben im Versuch geschützt.

#### 2d.3. Strategisch unterschiedliche Angebote

Zuerst Wertung, Wertungsfort, Verteidigung und Finanzierung gemeinsam
betrachten. Pro Alternative Ziel, nächsten erreichbaren Meilenstein,
Frist, benötigte Mittel samt Zeitpunkt, Restreserve, Risiko, offene
Annahmen, konkurrierende Verwendung und Ausführungszuständigkeit erfassen.
Den konkreten ersten Schritt intern belegen. Eine benötigte Unterstützung
bleibt an ihren Auftrag gebunden. Vor und nach einer Vorauswahl festhalten,
welche Variante warum entfällt. Alle nicht gegenseitig unterlegenen
Varianten mit unterschiedlichen Folgen erhalten. Keine pauschale Grenze
von einem Vorschlag pro Modul. Die [Regeln zur Dominanz](turn-campaign-planner.md#28-dominanz)
gelten auch für gleich aussehende erste Aktionen.

**Umgesetzter Umfang.** Der [Vertrag für Planangebote](../../../packages/ai/src/simulation/corp-plan-offer-contract.ts)
und die [Zusammenführung im Simulator](../../../packages/ai/src/simulation/corp-plan-offers.ts)
liefern in `corp-strategy-v8` pro beobachtetem Planungsfenster
`corp-plan-offers-v2`. Der Beobachter steuert keine Aktionen.
Die Module melden ihre Alternativen zu unterschiedlichen Zeitpunkten.
Die Erfassung unterscheidet frühe Vorschläge, später ergänzte Aufträge,
lokale Vorauswahl und tatsächlich ausgeführte Schritte.

| Modul | Welche Alternativen bleiben erkennbar? | Was wird geprüft? |
| --- | --- | --- |
| [Wertung](../../../packages/ai/src/simulation/corp-score-offers.ts) | Agenda, Ort und erster Schritt vor dem Abgleich, einschließlich zusätzlicher Umwandlungswege | Punkte, Fristdruck, Schutz, Mittel bis zur Wertung, freie Ausführung oder offener Bedarf |
| [Wertungsfort](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts) | Vorhandene und neue Orte, Bindung und konkurrierende Nutzungen je Wertungsprojekt | Platz, Schutzreife, Zugriff, Rezlücke und möglicher Auftrag. Das Fort selbst installiert kein ICE. |
| [Verteidigung](../../../packages/ai/src/simulation/corp-defense-offers.ts) | Eigene Prüfung von HQ und F&E, Schutzwege je Projekt und weitere ausgegebene Verteidigungsaufträge | Identische ICE-Kopie, Einbau, Rez, Zugangswahrscheinlichkeit, verbleibende Mittel und Grund für die erste Begrenzung |
| [Wirtschaft](../../../packages/ai/src/plans/corp-offer-facts.ts) | Finanzierung je Elternauftrag und Bedarf, Reserve, Anlagen und eigene Liquidität | Empfänger, Zielbetrag, Lücke, belegter Ertrag, Zweckbindung und Verbleib der Route |

Der [Messvertrag und seine Grenzen](corp-strategy-analysis.md#gemeinsame-planangebote)
trennen die Angebotsmerkmale von internen Zuordnungen und der späteren
Auswahl. Eine mögliche Konkurrenz um Geld, Platz oder eine Karte bleibt
eine Prüfaufgabe. Auch ein belegter erster Schritt garantiert keinen
erreichbaren Abschluss.

**Deckstrategie vor dem Spiel.** Die automatische Analyse der eigenen
Liste bleibt für jedes Deck die Grundlage. Geprüfte Hinweise aus einer
externen Deckanalyse können im Versuch eine vorhandene Möglichkeit und
einen Anlass zur erneuten Prüfung hervorheben. Die gemeinsame Planung
soll diesen Hinweis später mit den sichtbaren Signalen des Runners
abgleichen. Vor jeder Wirkung auf die Bewertung dieselben Stellungen mit
und ohne Hinweis vergleichen, einschließlich Gegenfällen mit geänderter
Liste oder abweichendem Druck des Runners.

**Technische Gegenprobe.** Alle 480 Aktionen der vier Startfolgen aus
2c und die vier Endhashes blieben gleich. In 55 der 149 Planungsfenster
gehörte dieselbe erste Aktion zu verschiedenen Elterninstanzen oder
zugleich zu einer eigenen Verwendung. In C1 an Index 65 diente ein
Geldklick der Wertung im bestehenden Fort, dem HQ-Schutz oder der
eigenen Liquidität. Im konstruierten Fall C2/39 mit sieben Credits
waren zwei Wertungsprojekte mit derselben ICE-Kopie finanzierbar.
Die Verteidigung beendete die normale Auswahl nach dem ersten Auftrag.
Beide Projekte bleiben samt Grund für die Begrenzung nachvollziehbar.

**Zwei gleichzeitig nutzbare Forts.** Im [Engine-Test](../../../packages/ai/src/simulation/corp-two-scoring-sites.native.test.ts)
wurde das aktive Stadtnetz Washington, D.C. zwischen zwei geschützten
Forts getauscht. Beide legalen Wege derselben Agenda wurden bis zur
Wertung ausgeführt. Die Summe zählt ab der Installation. Bei einer
Fortsetzung im Folgezug passte der Runner und die Corp zog ihre
Pflichtkarte. Die Ergebnisse setzen diesen Verlauf voraus.

| Agenda | Mit Stadtnetz | Ohne Stadtnetz | Entscheidung |
| --- | --- | --- | --- |
| Personalabbau | 3 Klicks, 2 Credits, sofort | 4 Klicks, 3 Credits, nächster Zug | Die P3-Pflicht zur sofortigen Wertung schließt den längeren Weg aus. |
| Netwatch-Einsatzzentrale | 5 Klicks, 4 Credits, nächster Zug | 6 Klicks, 5 Credits, nächster Zug | Beide P4-Wege erreichen die Suche. Die KI wählt in beiden Anordnungen `r1`. |

Eine frühere Wertung in `r2` hält die Ortsbindung des Fortmoduls auf
`r2`. Ohne diese Erinnerung erhält `r1` den Platz nach Serverreihenfolge.
In beiden Fällen kann der Planer die neue Agenda im anderen Fort
installieren. Die [Auswertung der beiden Entscheidungen](corp-strategy-analysis.md#vergleich-zweier-wertungsforts)
trennt die passive Platzwahl von der konkreten Wertung.

**Ausschlüsse geklärt.** Bei erneuter Prüfung aller 1.180 Einträge
blieben die 480 Aktionen und vier Endhashes gleich. Die 126 zuvor
offenen Einträge verteilen sich auf 67 wartende Vorhaben, fünf lokal
verdrängte Varianten und 54 ICE-Wege ohne belastbaren Nachweis.
Die [Aufschlüsselung](corp-strategy-analysis.md#gründe-der-ausschlüsse)
erklärt die Entscheidungen im beobachteten Bestand. Die fehlenden
Schutznachweise bleiben offen für die fachliche Modellierung. Aus diesen
Fällen lässt sich keine Präferenz für ein Training ableiten.

#### 2d.4. Einzelwege und Kombinationen

**Erster Vergleich.** Die [Folgen für zwei Wertungsorte](corp-strategy-analysis.md#folgekosten-bis-zur-wertung)
zeigen bei sieben Credits vor der Runner-Reaktion denselben Verbrauch.
Mit Stadtnetz bleibt nach einer ungestörten Wertung ein zusätzlicher
Klick und ein Credit. Nach einem Verlust von vier Credits reicht dieser
Klick für die Finanzierung. Ohne Stadtnetz wertet die KI in der
Gegenprobe erst nach einem weiteren Runner-Zug. Die P3-Kontrolle für
Personalabbau bleibt erhalten.

Mit vier Credits fiel die direkte Installation im günstigeren Fort
in 2d.4 vor der Zugrestsuche aus. Die Wertung reservierte fünf Credits.
Der Abgleich mit dem ortsbezogenen Nachweis in 2d.5 behebt diese
Vorauswahl für belegte gewöhnliche Entwicklungskosten.

In den 149 unveränderten technischen Fenstern gab es vier mit zwei
legalen bestehenden Wertungsorten für dieselbe Agenda (C1/65,
C4/93–95). In keinem übernahm die Suche beide Entwicklungsprognosen.
Die kontrollierten Verzweigungen belegen den Unterschied in den
Folgen. Seine Häufigkeit bei freier Wahl bleibt offen.

**Schutz und Wertung.** Bei sechs Credits und drei Klicks kann die Corp
zwei Entwicklungen bezahlen, sofort werten und den Datenwall vor F&E
rezzen. Ohne passenden Eisbrecher reicht das. Mit Grubb und einem Credit
ist der Zugriff möglich. Der Feuerwall stoppt diesen Run, bindet aber fünf
Credits. Für beides zusammen fehlt ein Credit. Mit sieben frei verfügbaren
Credits entfallen Aufschub und Zielkonflikt. Der [Vergleich der
Fortsetzungen](corp-strategy-analysis.md#schutz-und-wertungszeitpunkt)
zeigt auch, wann die Agenda im wartenden Fort verloren geht.

Der Planer schützt die sofortige Wertung schon beim ersten Schritt
über P3. Das bleibt verbindlich. Die 21 Kombinationen an sechs der
149 technischen Fenster lieferten ebenfalls keinen freien Vergleich
mit nachgewiesener zusätzlicher Schutzwirkung und Rezreserve.
Die kontrollierten Folgen sind keine Trainingspräferenzen.

**Wirtschaft.** Von 53 einfachen Geldklicks dienten elf der Wertung,
21 der Verteidigung und elf dem sichtbaren Liquiditätsbedarf. Neunmal
nutzte die Corp Restklicks, einmal bereitete sie eine Operation vor.
In C1/65 gewinnt die Wertung mit P4 gegen zwei P6-Angebote. Alle drei
erreichen die Suche. Beim folgenden Rez ist das Wertungsziel nicht mehr
aktiv. In C1/78 gewinnt die Verteidigung bei gleichem Rang gegen den
allgemeinen Geldaufbau. Schon beim nächsten Klick wechselt der Zweck.
Für die spätere Bewertung die [Fortsetzungen](corp-strategy-analysis.md#ein-geldklick-mit-mehreren-zwecken)
vergleichen. Die identische Anfangsaktion liefert kein eigenständiges
Lernsignal für die bessere Strategie.

**Ziel und Finanzierung.** In C1/53 bindet der Geldbedarf für HQ nur
einen Wirtschaftsschritt. In C1/54 darf die Verteidigung die Imperiale
Garde vor F&E installieren. Dort droht ein Mehrfachzugriff. Am Zugende
fehlen sieben Credits, beim späteren Run noch einer. Verzichtet die Corp vor
und während des Runs auf r2 auf den Rez der Datenmaurer, kann sie die
Garde beim F&E-Run bezahlen. Sie verhindert zwei Zugriffe und verbraucht
ihr gesamtes Guthaben. Den [Vergleich](corp-strategy-analysis.md#imperiale-garde-vor-hq-oder-fe)
als Beispiel für konkurrierende Ausgaben verwenden. Ein freier Handplatz,
ein möglicher Aufschub des Angriffs und finanzierter Schutz sind
verschiedene Ergebnisse.

**Planbindung.** In C2/3–5 brauchen beide Reihenfolgen drei Klicks.
Beide finanzieren den Schutz vor F&E und HQ. Eine erneute Wahl bei
unveränderter Lage bringt hier keinen Vorteil. Bei offenem F&E und
möglichem Spielverlust entscheidet im Belastungstest der letzte
verfügbare Klick. Zwei Klicks reichen für Geld und Installation, einer
nur für die sofortige Installation. Auch dann muss der Rez bezahlbar
sein. Ein vorhandener wirksamer Schutz kann die Pflicht bereits erfüllen.

Die vier Kernmodule sollen die fachlich verschiedenen Wege mit
Kosten und belegter Wirkung vor ihrer lokalen Auswahl anbieten.
Die gemeinsame Zugplanung prüft zuerst die Pflichten und kombiniert die
verbleibenden Wege. Nur freie Alternativen gehen in die deterministische
Bewertung und später gegebenenfalls an das Modell. Die Ausführung bleibt
beim Fachmodul. Das erste Z/W-Wertepaar ordnet noch keine beliebige
Menge von Plänen. Weitere Prüfungen zu Ziehen, Bluff, Viren und
Bestrafung bleiben eigene Aufgaben.

#### 2d.5. Auftrag und Ausführung

**Erster Schritt umgesetzt.** Eine unmittelbar wirksame P2-Abwehr
liefert der Zugplanung Ziel und Kosten einschließlich Rez und Reserven.
Vor der Bestätigung einer weniger dringenden Bindung prüft die
Zugplanung die Frist für genau die gewählte Installation. Die
[Vergleichsverläufe](corp-strategy-analysis.md#fristprüfung-im-zugplaner)
decken Zeitreserve, wirksamen Bestandsschutz, den letzten Klick und
fehlendes Geld ab. Das ist eine deterministische Pflichtprüfung.
Die Bewertung freier Alternativen bleibt unverändert.

**Zielwahl umgesetzt.** In C2/3 vergleicht die gemeinsame Zugplanung
vier Einbauten mit ihren jeweiligen Folgekosten. Die Verteidigung
liefert die zulässigen Kopien, die Wirkung und ihre bisherige Präferenz.
Die Suche reserviert den Rez und wählt unter den zugelassenen Folgen.
Mit nur einem Klick ist der erste Ort in der Gegenprobe entscheidend.
Mit drei Klicks gelingen beide Einbauten und die Finanzierung.

**Finanzierungsaufträge umgesetzt.** Die gemeinsame Zugplanung vergleicht
die zugelassenen [Geldzwecke](corp-strategy-analysis.md#geld-für-die-zweite-zentrale-oder-die-wertung)
mit Ziel, sicherem Nettoertrag und Restbedarf. In C2 wechselt die
Operation nach dem ersten Einbau von eigenem Einkommen zu konkreter
Verteidigung. Wenn beide Rez bereits bezahlt werden können und der
Einbau sonst ausfiele, verdrängt dieser eine allgemeine Geldaktion.
Die Wertungsfinanzierung endet bei ihrer aktuellen Schwelle. Allgemeine
Liquidität erteilt keinen Auftrag zum Einbau. Für die Imperiale Garde
ist die Wahl eines anderen Forts nach dem Geldklick eine Neuplanung.

**Wertungsorte umgesetzt.** Das Fortmodul meldet bestehende Plätze vor
der Festlegung seines Ausbauorts. Bei der Netwatch-Einsatzzentrale
braucht die Corp im Fort mit Stadtnetz vier Entwicklungen und behält
bei ungestörter Wertung einen Klick. Der direkte Einbau gelingt bereits
bei vier Credits. Bei gleichen aktuellen Kosten und gleicher Bewertung
entscheidet der geringere Restaufwand in der [gemeinsamen Suche](turn-campaign-planner.md#22-planungs-heads-vor-der-executor-auswahl).
Die P3-Sofortwertung bleibt geschützt. Der Einbau eines stärkeren ICE mit
späterer Wertung ist eine gesonderte Folge mit eigener Frist.

Über bestehende Planinstanz, Bedarf, Meilenstein und Bindung das Ziel,
die zugesagte Wirkung, den zulässigen Aufwand, geschützte Reserven,
Frist, festgelegte Schritte und verbleibende Freiheit dokumentieren.
Der Planer wählt die Kombination einmal. Das Fachmodul bindet die Route
und prüft sie vor der Ausführung erneut. Eine festgelegte Aktion,
Quelle oder Zielbindung bleibt exakt. Verändert eine Variante die
Zusage, braucht es eine begründete Neuplanung. Keine stillschweigende
Umwidmung und kein zweiter Bewertungsbonus für dieselbe Präferenz.

#### 2d.6. Auftragstreue und Neuplanung

Pro Fall Angebote, Suchergebnis, bestehende Verpflichtung, gewählten
Auftrag und tatsächlich ausgeführte Folge verknüpfen. Getrennt prüfen,
ob ein gleichwertiger lokaler Schritt erlaubt war, eine bestehende
Bindung rechtmäßig fortgesetzt wurde oder neue Informationen einen
Wechsel erforderten. Gegenfall mit weiterhin legalem, teurerem ICE
und dadurch verletzter Wertungsreserve einbeziehen. Die gemeinsame
Schnittstelle zunächst ohne Eingriff beobachten. Erst 2e erprobt eine
veränderte Gewichtung.

**Gegenprobe und Messung.** Der [Engine-Test](../../../packages/ai/src/simulation/corp-defense-score-costs.native.test.ts)
prüft den weiterhin legalen Feuerwall. Bei sechs Credits und zwei
Entwicklungen fehlt ein Credit für den Rez. Bei sieben gelingen Wertung
und Schutz. Eine ausdrücklich festgelegte Aktion erlaubt auch
dann keinen Austausch. Der Simulator verknüpft Auftrag, tatsächliche
Ausführung, Ende der Bindung und Beobachtung bis zum nächsten eigenen
Zug. Ein unbekannter Folgeaufwand bleibt offen.

**Übernahme in die gemeinsame Planung.** Auf `0261c7b27` entscheidet
[planCorpProtection](../../../packages/ai/src/plans/corp-protection-allocation.ts)
vor der Bindung des Verteidigungsplans. Die ausführbaren Zentralenwege,
der Schutzauftrag und die Reichweite der aktuellen und nächsten
Entwicklungsklicks stehen am Vergleich bereit. Akute Gefahr,
ungedeckter Rez oder ein zu spätes Wertungsfenster schließen die
Eröffnungsausnahme aus. Enger Gleichstand bei vorgeschriebenem Zufall
bleibt Sache der Engine.

Bei Neuplanung kann der [Vergleich gleichrangiger P4-Aufträge](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
eine reale Finanzierungslücke vor der bloßen Vorbereitung eines anderen
Wertungsorts schließen oder verringern. Die vier Geldklicks bleiben
erhalten. Auswahl und Ausführung stimmen nun bereits beim Elternprojekt
überein. Das frühere Beibehalten eines fremden Helfers entfällt.
Der [Abgleich samt Gegenproben](corp-strategy-analysis.md#erneute-prüfung-der-acht-starts)
verfolgt beide Entscheidungen bis zur tatsächlichen Folge.

**Abnahme der ersten acht Starts.** Die technische Wiederholung mit
und ohne Erfassung prüft 1.659 Aktionen, 891 Zufallsziehungen und
474 Corp-Hauptfenster. Alle stimmen auch mit dem bisherigen Messstand
`d6ca84a5d` überein. Die bisherigen acht Paarungen zählen jeweils
einmal. Die sechs gezielten Abzweigungen liefern keine neuen
unabhängigen Trainingspartien.

### 2e. Deterministische Bewertung

**Stand der Erprobung.** Die gewöhnliche Reihenfolge der
Planung für P4 gegenüber P5/P6 ist als
[`ordinaryProtectionReference`](../../../packages/ai/src/plans/corp-allocation-evaluation.ts)
ausgedrückt. Sie bevorzugt die Wertung. Sonderfälle der Eröffnung und
Pflichten liegen außerhalb dieses Vergleichs. Der private Simulator
prüft zusätzlich eine [erklärbare Versuchsregel](../../../packages/ai/src/simulation/corp-allocation-shadow.ts)
mit demselben Eingang `corp-allocation-v2`. Die sechs Beiträge sind
erwarteter Punkteverlust an der Zentrale, Finanzierbarkeit und Nähe der
Wertung, Anteil eigener Agenden in HQ an der Liste, bisheriger Druck
des Runners, Einbauzeit und fehlende Entwicklungsklicks sowie der
aufgegebene Schutz am anderen Ort. Die Skala ist eine Arbeitshypothese.
Gleichstand bleibt sichtbar. Fehlen die Wertungskosten, bleibt die
Empfehlung offen.

**Zeit bis zur Wertung.** Die [Prognose der Engine](../../../packages/ai/src/actions/corp-agenda-install-score-horizon.ts)
gilt für genau eine Agenda, ihren Installationsort und den aktuellen
Zustand. `corp-allocation-shadow-v2` zieht nach dem ICE die Kosten der
Agenda ab. Der größere Betrag aus vorgeschriebener Reserve und belegten
Restkosten muss gedeckt sein. Die Rechnung berücksichtigt die heute
möglichen Entwicklungen und die im nächsten eigenen Zug garantiert
verfügbaren Klicks. Eine Wertung heute erhält zwei Punkte, im Folgezug
einen. Bei Fristüberschreitung oder fehlender Deckung entfällt dieser
Beitrag. Zusätzlich zur Einbauzeit werden nur die Klicks abgezogen,
die bis zum Ende des nächsten eigenen Zugs fehlen. Bei unbekannter
Prognose bleibt die Empfehlung offen.

Für Superserum aus Start 8 steigt der Wert von −1,89 auf −0,89.
Nur der Zeitbeitrag ändert sich. Der Schutz des Wertungsforts liegt damit
vor F&E (−1,54) und HQ (−1,67). Die finanzierte Eröffnung hat Vorrang.
Die tatsächliche Entscheidung bleibt gleich.

**Kontrollierte Planwahl.** Im privaten Simulator kann `corpOrderTrial`
mit `corpStrategyCapture` für genau einen vorab gewählten Aktionsindex
die Referenz (`reference`) oder die Fristregel (`deadline`) verwenden.
Der [gemeinsame Vergleich](../../../packages/ai/src/plans/corp-protection-order.ts)
prüft zwei gleichrangige P3-Aufträge und zwei unabhängig einsetzbare
ICE-Kopien. Nur bei gemeinsamer Deckung und strikter Präferenz für die
Zentrale erhält die Verteidigung dort den ersten Schritt. Ab dem nächsten
Klick gelten alle regulären Prüfungen. Die [Gegenprobe](corp-strategy-analysis.md#reihenfolge-bei-zwei-fälligen-aufträgen)
belegt den geänderten ersten Plan und die Ausführung beider Aufträge.
Die Reihenfolge verändert in diesem Beispiel weder Wertung noch Zugriffe.
Da beide Wege rechtzeitig möglich sind, zählt diese technische Prüfung
nicht als Konkurrenz um eine knappe Ressource nach [4a](#4a-die-entscheidung-eingrenzen).
Die Gegenprobe endet nach dem nächsten eigenen Zug. Eine Bewertung
der Spielstärke erfordert eigene vollständige Partien.

**Grenze der ursprünglichen Messfrage.** Für eine freie Wahl nach [4a](#4a-die-entscheidung-eingrenzen)
müssen beide Zwecke gleichrangig wählbar sein. Der
[Beobachter](../../../packages/ai/src/corp/defense/corp-allocation-offers.ts)
verlangt eine gefährdete Zentrale. Der [Prioritätsvertrag](../../../packages/ai/src/plans/corp-defense-funding-contract.ts)
stuft einen direkten ICE-Einbau bei konkretem oder akutem Druck als
P3 oder dringender ein. Damit erreicht dieser Fall die gewöhnliche
P4-Abwägung nicht. Eine größere Serie desselben Vergleichs löst
das Problem nicht. Die zusätzliche Messfrage setzt deshalb bei einer
anderen freien Wahl an.

**Folgeversuch auf `f15039238`.** Der [Vergleich von Finanzierung
und Einbau](corp-strategy-analysis.md#finanzierung-oder-einbau) ist
eine eigene Fragestellung. Die 15 gleichrangigen Fenster stammen aus fünf
Partien. Am ersten geeigneten Index je Partie unterscheiden sich die
beiden Wege dreimal vor der ersten Runner-Antwort. Die bisherige Frage
Z gegen W aus [4a](#4a-die-entscheidung-eingrenzen) bleibt gesondert.

Im privaten Simulator bindet `corpProjectTrial` ein Hauptfenster über
Aktionsindex, Entscheidungskennung und Zustandsversion. Er verlangt
`corpStrategyCapture` und schließt den Versuch zur ICE-Reihenfolge aus.
Der [Planvergleich](../../../packages/ai/src/plans/corp-project-comparison.ts)
verlangt zwei Linien derselben Priorität P4 oder P6. Sie müssen dieselben
Pflichten erfüllen und dürfen keine verletzen. Geschützte Fortsetzungen,
bereits festgelegte Schritte und Zufallsauswahlen scheiden aus. `reference` behält die Ausgangsentscheidung.
`finance` und `install` prüfen jeweils den vorliegenden Weg des genannten
Zwecks. `budget` wählt anhand der vorab festgelegten Bewertung. Die
[Erfassung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
prüft die Ausführung gegen Plan, Schritt, Bedarf und Aktion.

`corp-project-budget-v1` erhält Kosten, Zeitfenster, aktuelles Guthaben,
Zweck und garantierten Nettozufluss. Die zwei Werte sind null oder eins.
Ein Agendaeinbau hat Vorrang, wenn der Geldklick die letzte rechnerische
Chance zur Wertung bis zum Ende des nächsten eigenen Zugs kostet.
Ein reiner Restklick tritt zurück. Bei allgemeiner Liquidität dient der
heutige Ertrag pro Klick als Vergleichsgröße für die Entfernung vom
Ziel. Daraus entsteht keine Zusage künftiger Einnahmen. Bei sonstigem
gesicherten Zufluss bevorzugt die Regel Geld. Gleichstand belässt die
Referenz. Fehlende Pflichtdaten brechen den Versuch ab.

**Prüfung von Schutz und Zeitdruck.** Im Modus `risk` ergänzt der
[Planer](../../../packages/ai/src/plans/corp-project-comparison.ts)
bei direktem Agendaeinbau die Budgetdaten um
[`corp-agenda-risk-v1`](../../../packages/ai/src/plans/corp-project-risk.ts).
Er erhält den finanzierten Schutz nach dem Einbau, den vom Modul gemeldeten
Fristdruck, die Zahl weiterer Agenden und die bedingte Punktexposition in
HQ vor und nach Entnahme dieser Karte. Das Bewertungsmodul sieht weder
Spielkennungen noch verborgene Karten des Runners oder spätere Ereignisse.

Nur für das rechnerisch letzte erreichbare Zeitfenster ändert sich die
Auswertung. Bei bekanntem Schutz und bestätigtem Zeitdruck hat der
Einbau Vorrang. Ein offenes Fort bei weiterhin gefährdeter Agenda in HQ
und fehlendem Zeitdruck spricht für den Zufluss. In den übrigen Fällen
dieses Zeitfensters bleibt die bisherige Planreihenfolge bestehen. Eine
fehlende Schutzprognose ist unbekannt. Eine fremde oder veraltete
Bindung sperrt den Versuch. Höhere Pflichten bleiben außerhalb des
Vergleichs. Die [geschützte Gegenprobe](corp-strategy-analysis.md#schutz-und-zeitdruck-beim-agendaeinbau)
zeigt, wie die reguläre Priorität bereits eine dringende Wertung sichert.

**Messverfahren für 1–40.** Vor dem neunten Start wurden Regel,
Zählung und Abbruchkriterien festgeschrieben. Die beiden gleichrangigen
Zwecke Geld und Einbau bilden eine eigene Frage. Je Partie zählt der
erste ausführbare Vergleich mit belegten Erstkosten. Der Gegenweg wählt
einmal den anderen Zweck, anschließend reagieren beide Seiten frei.
Zuerst die Lage vor der ersten Antwort, dann die weitere Aktionsfolge
und das Ergebnis prüfen. Spätere Zeitpunkte derselben Partie, technische
Kontrollen und konstruierte Gegenproben erhöhen die Zahl unabhängiger
Ausgangspartien nicht. Die 160 reservierten Starts bleiben gesperrt.

Für die fünf Ausgangspartien mit einem Vergleich in 1–8 wurden alte
und neue Regel an allen 15 Zeitpunkten bis zum Ende gespielt. Nur bei
Superserum in 4/5 unterscheiden sich beide Regeln. Die neue Regel weicht
an drei der fünf ersten Zeitpunkte von der regulären KI ab. Davon ändern
zwei die Lage vor der Antwort und einer den Punktestand. Alle fünf Sieger
bleiben gleich. An den zehn weiteren Zeitpunkten verändert die neue
Regel nur in 5/286 die Wahl.

**Pilot auf `07a27feb7`.** Alle 40 festgelegten Starts und die
40 Kontrollen ohne Erfassung endeten regulär. Die 10.763 Aktionen,
ihre Zwischenzustände und 5.825 Zufallsziehungen stimmen überein.
Die reguläre Corporation gewann 13 Partien. Eine davon endete durch
Flatline bei 0 zu 3 Punkten. Die 732 ersten Stellungen eines eigenen
Zugs stammen weiterhin aus nur 40 unabhängigen Ursprüngen. Für die
2.991 Corp-Hauptfenster ergab die gemeinsame Suche folgende Aufteilung.

| Vergleich | Fenster |
| --- | ---: |
| Gleicher Rang für Geld und Einbau | 60 |
| Gleicher Rang für Entwicklung und Einbau | 10 |
| Gleicher Rang für Entwicklung und Geld | 7 |
| Alle drei Zwecke gleichrangig | 1 |
| Vorrang einer Pflicht | 376 |
| Bestehende Bindung | 74 |
| Zufallsentscheidung | 2 |
| Rangunterschied oder Ausscheiden in der Suche | 161 |
| Mehrere Arten nur vor der Suche | 1.316 |
| Höchstens eine Art in beiden Stufen | 984 |

Die 60 Geld-Einbau-Fenster liegen in 56 Zügen aus 23 Partien. Für die
ersten acht Starts wurden auch spätere Gelegenheiten geprüft. In 9–40
wurde pro geeigneter Partie nur der erste Vergleich bis zum Ende
verfolgt. Die bisherige Budgetregel wurde dort auf dieselben Eingaben
angewandt und einem der beiden tatsächlich gespielten Wege zugeordnet.
Die [Beispiele](corp-strategy-analysis.md#schutz-und-zeitdruck-beim-agendaeinbau)
zeigen sowohl Zielwechsel bei gleichem Guthaben als auch bloße
Umordnungen.

Für die ursprüngliche Frage Z gegen W gab es 28 technische Paare
in 13 Fenstern aus sechs Partien. Höhere Priorität sperrte 15,
die finanzierte Eröffnung sieben und die Zentralenvorauswahl fünf.
Einmal fehlte der ausführbare Weg. In **keiner** der 40 Partien
ließ sich dieselbe ICE-Kopie frei auf die beiden Zwecke verteilen.
Keine dieser Beobachtungen als gelernte Z/W-Präferenz verwenden.

**Entscheidung für 2f.** Aus den 23 ersten Vergleichen änderte der
erzwungene Gegenweg zwölfmal die Lage vor der ersten Antwort, viermal
die erste Runner-Aktion, fünfmal den Endstand und einmal den Sieger.
Die zwölf veränderten Lagen verteilen sich auf vier Corp-Deckfamilien.
Drei davon stammen aus den bekannten acht Starts, neun aus den neuen
32. Die Mindestzahl von zehn ist für Entwicklungsfälle insgesamt
erreicht. Die neuen Starts allein erreichen sie noch nicht.

| Je erster Vergleich | Starts 1–8 | Starts 9–40 | Gesamt |
| --- | ---: | ---: | ---: |
| Geld und Einbau frei wählbar | 5 | 18 | 23 |
| Andere Lage beim Gegenweg | 3 | 9 | 12 |
| Neue Regel ändert die reguläre Wahl | 3 | 8 | 11 |
| Neue Regel ändert die Lage vor der Antwort | 2 | 3 | 5 |
| Neue Regel ändert den Endstand | 1 | 1 | 2 |
| Neue Regel ändert den Sieger | 0 | 0 | 0 |
| Alte und neue Regel unterscheiden sich | 1 | 0 | 1 |
| Vergleich mit direktem Agendaeinbau | 1 | 1 | 2 |

Die engere Frage nach dem Wert der Schutzprognose bleibt offen. In
9–40 kam nur eine direkte Agenda als erster Vergleich vor. Der einzige
Siegerwechsel in 36/62 trat beim erzwungenen Gegenweg auf. Beide
Regeln folgten dort der regulären Wahl. Bei den zwei veränderten
Endständen durch die neue Regel verschlechterte sich der Abstand für
die Corp jeweils um zwei Punkte. 5/70 endete 8 zu 5 statt 8 zu 3,
39/288 endete 2 zu 8 statt 4 zu 8. Das spricht dafür, den Wert des
Geldklicks gezielt zu prüfen. Die Pilotserie belegt keine Steigerung
der Spielstärke.

Die 40 Messungen umfassen 8.354.753 Byte komprimierte private Nachweise
und 3.656.541 Byte Studienbelege. Der Median der gemessenen Hauptaktion
einschließlich Engine und Diagnose betrug 103 ms mit und 107 ms ohne
Erfassung. Das jeweilige 95. Perzentil lag bei 321 und 323,3 ms. Die
parallelen Läufe erlauben keine isolierte Messung des Mehraufwands.
Bei dieser Verteilung lieferten 40 Starts zwölf geeignete Gegenfälle.
Für ein solches Beispiel fielen im Mittel 3,6 Minuten summierter
Messzeit an, zuzüglich Kontrolle und alternativer Verläufe.

**Auswahl für 2f.** Die ersten zehn verschiedenen Spielursprünge
mit veränderter Lage vor der ersten Antwort sind 1/51, 4/5, 5/70,
9/137, 10/155, 14/143, 18/3, 23/107, 24/3 und 25/3. Acht betreffen
Verteidigung, zwei den direkten Agendaeinbau. Die getrennten Kontrollen
und das Ergebnis stehen in [2f](#2f-gezielte-verbesserung).

**Vor einem Eingriff.** Jede Größe nur einmal berücksichtigen. Wenn
Informationen fehlen, die Projektion am Ursprung ergänzen und für alle
Varianten gemeinsam versionieren. Bei einer freien Wahl eine neue
Präferenz ausschließlich im zuständigen Planer anwenden und
mit Anlass, Ziel und Ende an die bestehende Absicht binden. Bei Erfüllung,
Verlust der Tragfähigkeit, relevanter neuer Information, höherer Pflicht
oder spätestens am Ende des nächsten eigenen Zugs neu prüfen. Kein
zweiter Entscheider für ICE, Einkommen, Rez oder Choices. Die Nachweise
aus [6a](#6a-begrenzter-eingriff-im-simulator) gelten auch hier.

### 2f. Gezielte Verbesserung

An Entwicklungsstellungen nach [4b](#4b-alternative-verläufe-erzeugen)
die freie Wahl reproduzieren und beide Prioritäten prüfen. Entgangene
Wertungen, Zugriffe, blockierte Folgeschritte und Wechsel untersuchen.
Gewichte nur an Entwicklungsgruppen ändern. Nach jeder zusammengehörigen
Änderung freie Selbstspiele ergänzen, Rückschritte untersuchen und die
Kandidatenfassung samt Gleichstandsregel einfrieren.

**Erste Versuchsregel auf `24b999a46`.** Der Simulator prüft über
`corpProjectTrial` im Modus `progress` einen freien Vergleich vor
der Bindung. Die übrigen Modi und die reguläre KI bleiben erhalten.
Die Gegenüberstellung verwendet das bisherige Budget, bei direktem
Agendaeinbau die Risikoprognose und zusätzlich
`corp-project-progress-v1`. Ein Gleichstand lässt die bestehende
Reihenfolge unverändert.

- Nur der sichere Nettoertrag der ersten Aktion zählt. Ein allgemeines
  Liquiditätsziel gibt keine Zusatzstimme. Bei gebundenem Geld muss
  dieser Schritt die Schwelle erstmals erreichen und mindestens ein
  Klick übrig bleiben. Eine andere Wertung am selben Fort ist ein
  anderer Auftrag. Der Sprung über die Schwelle ist noch kein Beweis,
  dass die ganze Folge ausführbar ist.
- Bei direkter Agenda gehen die bekannte letzte Gelegenheit und das
  Zugriffsrisiko vor. Bei fehlender Prognose bleibt die Referenz.
  Bei vorgeschaltetem Schutz müssen Auftrag, Bedarf, Aktion, ICE,
  Fort und Agenda zusammenpassen. Nur ein belegter finanzierter Stopp
  mit erhaltener Reserve kann den Vorzug aus der Frist erhalten.
  Nach Abzug von ICE, gebundenen Klicks und Agenda muss die nötige
  Entwicklung noch möglich sein und durch den Geldklick verloren gehen.
- Ohne eine solche Frist behalten unmittelbarer Ertrag und bloße
  Restkapazität ihre bisherige Bewertung. Ein gleichrangiges
  Entwicklungsangebot sperrt den Zweiervergleich. Bereits gebundene
  Schritte und höhere Pflichten bleiben geschützt.

**Ergebnis der zehn Entwicklungsfälle.** Die Regel hält achtmal die
reguläre Wahl, einschließlich beider direkten Agendaeinbauten.
In 24/3 und 25/3 wählt sie das ICE zuerst. Zwei theoretisch nutzbare
Gelegenheiten ergeben **keine einzige frühere Wertung**. In 24/3
verdrängt der höhere Schutzbedarf von HQ den Agendaeinbau. In 25/3
setzt sich eine gleichrangige Geldoperation durch. Der Runner stiehlt
die vorgesehene Agenda und eine weitere aus HQ. Das Endergebnis allein
würde den Rückschritt verdecken. Die beiden Kontrollfälle 39/288
und 36/62 bleiben bei der Referenz. Die [Analyse der Folgekosten und
Planbindung](corp-strategy-analysis.md#was-ein-weiterer-geldklick-tatsächlich-ermöglicht)
trennt die tatsächlichen Schritte von den angebotenen Folgen.

**Acht neue Entwicklungspartien.** Die erste Runde der acht Deckpaare
erhielt neue Starts außerhalb der 40 bisherigen und 160 reservierten
Starts. Beide Seiten spielten Hard in Unlimited bis sieben Punkte.
Alle acht Spiele endeten regulär. Die unabhängigen Kontrollen ohne
Erfassung lieferten dieselben Befehle, Zustandsfolgen, Ereignisse und
Zufallsprotokolle. Vier Siege je Seite sind eine Beschreibung dieser
Auswahl. Die 193 vom Studienwerkzeug markierten Stellungen sind kein
freigegebener Trainingsbestand.

Von 756 Hauptfenstern enthalten zwölf einen freien Vergleich. Sie
verteilen sich auf drei Partien. Wie festgelegt wird nur die erste
Gelegenheit je Partie in beiden Richtungen ausgespielt. Alle drei
betreffen *Data Masons* in einem neuen Fort. Damit ist der Einbau
von Verteidigungsunterstützung erfasst. Direkte Agendaeinbauten fehlen.
Die Regel hält dreimal die reguläre Wahl. Die vollständigen Verläufe
sind in allen drei Fällen mit der Referenz identisch. Nur die erzwungene
Gegenwahl ergibt andere Verläufe.

| Neuer Start / Index | Einbau zuerst | Geld zuerst | Verdrängter Schritt |
| --- | ---: | ---: | --- |
| 1/158 | 2 zu 8 | 8 zu 5 | Nachziehen und anschließender Abwurf entfallen. |
| 2/19 | 8 zu 3 | 8 zu 3 | Nur Umordnung. Ab 22 stimmen die Aktionskennungen überein. |
| 5/441 | 7 zu 5 | 1 zu 8 | HQ und Archiv werden bei 443 nicht in F&E gemischt. Fünf neue Karten bleiben aus. |

Alle Punktstände nennen die Corp zuerst. In den beiden Fällen mit
Siegerwechsel gelangen die angebotenen Karten auch nach Geld zuerst
ins Spiel. Die Niederlage und der Sieg sind jeweils mit einem anderen
Kartenverlauf verbunden. Der Geldbetrag allein erklärt sie nicht.
Vier spätere Fenster mit Agendaschutz liegen bei 2/398, 5/457, 5/458
und 5/604. Sie gehören zu zwei der drei Spielursprünge und wurden
nicht nachträglich als weitere unabhängige Fälle ausgewählt.

Der lokale Bericht unter
`docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Fortschritt.html`
führt die Gegenwege und ihre Kosten. Die Messdaten liegen unter
`data/local/learned-evaluation/phase-2f-corp-fortschritt-20261214/`
im Hauptcheckout. Für die acht regulären Ursprünge entfallen 2.055.031
Byte auf komprimierte Spielnachweise und 895.338 Byte auf Studienbelege.
Varianten und Kontrollen zählen getrennt.

#### Zweite Untersuchung in 2f

Der Vergleich auf `77cb1787c` verbindet die erste Schutzentscheidung
mit der unmittelbar folgenden freien Wahl. Das Ziel ist eng begrenzt.
Eine zusätzliche Einnahme soll keine bereits finanzierte Wertung
verzögern, wenn der nötige Klick gerade noch verfügbar ist. Der
[Nachweis zum Folgeklick](corp-strategy-analysis.md#folgeklick-nach-dem-aufbau-eines-geschützten-forts)
führt Auslöser, Abbruch, Aktionsvergleich und die vollständigen Folgen.

| Fall | Erste Entscheidung und Folgewahl | Ergebnis |
| --- | --- | --- |
| 18/3 | Mit drei Entwicklungen bleibt Zeit für Geld. | Kein Eingriff beim zweiten Klick, 2 zu 9. |
| 24/3 | Das ICE kommt zuerst. Bei 4 ist der Schutz von HQ dringender. | Die Folgeprüfung lässt die Priorität bestehen, 7 zu 0. |
| 25/3 | Nach dem ICE folgen der Einbau und die erste Entwicklung der vorgesehenen Agenda. | Der erste Run scheitert, der zweite gelingt. Die nächste Wertung kommt einen eigenen Zug später, 3 zu 8. |
| 5/604 aus der ersten 2f-Runde | Die drei Geldklicks ermöglichen zusammen mit einer späteren Operation den rechtzeitigen Einbau. | Der erzwungene zusätzliche Schutzeinbau verzögert die nächste Wertung um sechs eigene Züge. Beide Wege enden 7 zu 5. |

Die erste und die zweite Vergleichsregel wurden jeweils aus der
ursprünglichen Stellung bis zum freien Ende gespielt. Der zusätzliche
Einbau in 5/604 war eine getrennte Gegenprobe. Die Auswertung der
15 bereits gespielten Paare unterscheidet elf Fälle mit verdrängten
Aktionen, zwei mit anderen Zielen und zwei mit einer Umordnung.
Diese Zahlen bezeichnen Veränderungen innerhalb eines Zugs.

**Reichweite.** In 32 neuen Eröffnungen der Deckpaare C4/R4 und
C2/R2 gab es zwei freie Vergleiche bei Aktion 3. Ein gesondert
festgelegter Block mit weiteren 64 Eröffnungen lieferte fünf.
In sechs der sieben Fälle musste die Corp erst im nächsten Zug
dreimal entwickeln. Nur in Start 77 lag die Frist schon im ersten
Zug. Der Schutzeinbau änderte dort die erste Aktion. Die P3-Pflicht
für HQ verhinderte zu Recht eine Änderung am zweiten Klick.

Der Zusatzblock wurde nach der Korrektur der Prüfung auf `93f131a1a`
mit denselben vorab gebundenen Startwerten vollständig durchgeführt.
Es gab keine neue Eröffnung mit geänderter Folgewahl und damit keinen
ausgewählten neuen Vollverlauf. Die 96 kurzen Prüfungen sind keine
vollständigen Partien. Die neun vollständigen Versuchsverläufe und
ihre Replays beziehen sich auf die vier vorhandenen Ursprünge.
Die 160 reservierten Prüfstarts bleiben unbenutzt.

#### Dritte Untersuchung in 2f

Auf `ee481da55` prüft der Simulator im Modus `horizon` vor dem
ersten Eingriff und erneut vor dem Agendaeinbau, wie lange der
belegte Schutz reichen kann. Zusätzlich vergleicht er das aktuelle
Finanzierungsziel mit der Zeit für Einbau und Entwicklung.
Die [Analyse von Folgeangriff und Finanzierung](corp-strategy-analysis.md#folgeangriff-und-finanzierungsfrist)
führt die Gegenproben und die Grenzen der Rechnung.

- In 25/3 verhindert die offene Möglichkeit eines zweiten Runs den
  Vorzug für den Schutzeinbau. Bei künstlich verringerter Kapazität
  auf einen Grundklick bleiben Einbau, Übergabe und erste Entwicklung
  erhalten. Zwölf getrennte Stellungen nach dem ersten Run prüfen den
  später sichtbar gewordenen Weg gegen die Engine.
- In 5/604 reicht das sichtbare Einkommen für eine Teilzahlung. Bei
  drei Geldklicks fehlen für den nächsten Einbau mit einer Entwicklung
  noch fünf Credits, bei zwei noch sechs. Die später gezogene Operation
  darf bei 604 in keiner Rechnung als Einnahme stehen. Für einen
  Kartentausch ist auch die bisherige Agenda neu zu identifizieren.
- Alle vier vollständigen Wiederholungen mit `horizon` entsprechen
  der regulären Corp bis zum letzten Zustand. Gegenüber `sequence`
  ändert sich der Verlauf in 24/3 und 25/3. In 18/3 und 5/604
  bleibt er gleich. Die 1.362 Aktionen sind Wiederholungen bekannter
  Starts. Kontrollierte Varianten sind keine weiteren Partien.

**Abschluss der Einzeluntersuchungen.** Der Versuch erkennt einen Grund,
eine frühere Empfehlung zurückzunehmen. Eine bessere Wahl gegenüber
der regulären Corp ist damit noch nicht belegt. Die bisherige Corp
bleibt Referenz. Die 160 reservierten Prüfstarts bleiben unangetastet.

Die folgenden Fälle dienen als Gegenproben für Schritt 2 der neuen
Reihenfolge. Sie erfordern keine eigenen Vorphasen.

1. Bei zwei Grundklicks den bloßen zweiten Versuch vom Angriff mit
   veränderter Ausrüstung trennen. Prüfen, ob ein belegter Stopp mit
   unverändertem Rig auch nach Verbrauch von Schutzmitteln noch hält.
   Ungeklärte Änderungen bleiben offen.
2. Für gleichrangige Angebote desselben Wertungsziels Fälle suchen,
   in denen die letzte rechtzeitige Teilzahlung erreicht wird. Geld,
   Einbau und Kartentausch mit erneut ermittelten Angeboten bis zur
   Wertung oder zum Abbruch verfolgen. Bei anderer Agenda oder anderem
   Fort die alte Bindung auflösen.
3. Die Unterschiede zur regulären Wahl an weiteren freien
   Entwicklungsstarts prüfen. Vor 2g die Regel und die Kriterien
   für den unabhängigen Vergleich festlegen. Das Training bleibt offen.

Versuchsplan, Eingabebindungen, Replays und Auswertung stehen lokal in
`data/local/learned-evaluation/phase-2f-corp-reaktion-20261214/`.
Der Bericht liegt in
`docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Folgeangriff.html`.

### 2g. Klassischer Vergleich

Die unveränderte Corp und die neue deterministische Variante gegen
denselben klassischen Runner nach [6b](#6b-vollständige-freie-partien)
testen. Nur die Bewertungsregel variiert. Einen eigenen, zuvor unbenutzten
Prüfbestand für 2g festlegen. Die Reserven für spätere Modelltests bleiben
unangetastet. Ohne belastbaren Vorteil bleibt die bisherige Corp Referenz.
Den Nutzen eines späteren Modells stets gegen die stärkste geprüfte
klassische Fassung mit derselben Deckvorbereitung messen.

Der Vergleich vom 15.12.2026 bindet `742beacb9`, Regelversion,
Skript, Plan, Deckstände und 40 frische Starts vor dem ersten Lauf.
Je fünf Seeds für C1–R1, C2–R2, C3–R3, C4–R4 und die neu kombinierten
C1–R3, C2–R4, C3–R1 und C4–R2. Pro Start je eine freie Partie mit
Beobachter und mit aktiver Regel, Reihenfolge jeweils zwanzigmal
in jeder Richtung. Gleicher Hard-Runner, Unlimited bis sieben Punkte.
Beide Seiten beginnen mit identischen Deckständen und Zufallszuständen.
Die 40 neuen Prüfpaare bleiben vom Training ausgeschlossen.

Die Auswertung gewichtet die acht Paarungen gleich. Das 95-Prozent-Intervall
zieht 20.000-mal acht ganze Paarungen mit Zurücklegen und darin je
fünf zusammengehörige Starts. Ein exakter zweiseitiger Vorzeichentest
ergänzt die Auswertung der geänderten Sieger. Die Mindestanforderungen
sind zwei Prozentpunkte Vorsprung, eine positive untere Intervallgrenze,
höchstens zehn Prozent zusätzlicher Zeitaufwand am 95. Perzentil und
vollständige technische Nachweise. Für kleine Unterschiede reicht die
Spielzahl nicht. Die Paarungen teilen sich Decks. Das Intervall
beschreibt die Unsicherheit innerhalb dieser begrenzten Auswahl.

## 3. Trainingsdaten

Die 200 Entwicklungspartien vom 15.12.2026 bilden die erste Serie für
die [Bewertung strategischer Prioritäten](#4-vergleich-strategischer-prioritäten).
Die reguläre Corp gewinnt 70 davon (35 %). In 171 Partien gibt es
insgesamt 1.250 freie Planentscheidungen. Die übrigen 29 bieten keine.
In 19 weiteren Partien ist die Konkurrenz um ein knappes Mittel nicht
hinreichend belegt. Es bleiben 152 Ursprünge für eine Gegenprobe.

Die Auswahl ergibt 87 Klickkonflikte. Davon betreffen 81 den letzten
Klick. Sechsmal konkurriert ein Vorhaben für zwei Klicks mit einem
für einen Klick. 57 Vergleiche betreffen die Verwendung derselben
Handkarte, davon 42 HQ gegen F&E. Bei acht Geldaktionen ändert sich
zunächst nur der gebundene Anspruch. In keinem gezogenen Paar sind
allein die sofortigen Creditkosten das ausschlaggebende Kriterium.

### Ergebnis des dritten großen Schritts

Aus 152 Gegenproben entstehen **144 Lernpaare** mit 142 verschiedenen
Eingaben. In den acht Geldfällen bleiben sämtliche Befehle und Endzustände
identisch. Sie erhalten keinen Zielwert. Bei 47 verwendeten Entscheidungen
gab es mehr als zwei Angebote. 88 weitere Angebote bleiben unbewertet.

| Art der Entscheidung | Paare | Nur bisherige Wahl gewinnt | Nur Gegenangebot gewinnt | Gleicher Sieger |
| --- | ---: | ---: | ---: | ---: |
| Verschiedene strategische Aufgaben | 48 | 4 | 4 | 40 |
| Varianten derselben Aufgabe | 96 | 6 | 8 | 82 |
| Gesamt | 144 | 10 | 12 | 122 |

Bei 44 Paaren gewinnt die Corp auf beiden Wegen, bei 78 jeweils der
Runner. Der Export enthält wegen der vorab bestimmten Reihenfolge
13 positive, neun negative und 122 neutrale Zielwerte. Die 56 Siege
mit der gezogenen Alternative gegenüber 54 mit der regulären Wahl
beschreiben diese Auswahl. Sie messen keine neue KI.

**Reichweite der Metaentscheidung.** 560 der 1.250 freien Fenster bieten
verschiedene Aufgaben. Nach Prüfung des Ressourcenkonflikts und Ziehung
je eines direkten Gegenangebots pro geeignetem Fenster betreffen noch
103 Fenster in 73 Partien unterschiedliche Aufgaben. Die Ziehung eines
Fensters pro Partie führt zu den 48 Paaren in der ersten Zeile.
Sämtliche acht Siegerwechsel darin betreffen die Wirtschaft, je zwei
im Vergleich mit Wertungsfort und Verteidigung, vier mit Wertung.
Sie verteilen sich auf nur drei Paarungen. Die Kombination aus
Zentralenverteidigung und Wertung oder Ausbau im Außenfort fehlt
bereits vor der Stichprobe in allen 1.250 freien Vergleichen.
Die 57 Zielkonflikte um eine Handkarte betreffen 54 Upgrades und
drei Assets. Keiner liefert einen Beleg für die Verteilung von ICE.

**Beispiel G128.** C3 (Panzer Division) verliert alle 50 freien Partien.
Von 195 gestohlenen Agenden stammen 122 aus F&E und 64 aus HQ. Unter
39 Gegenproben gewinnt die Corp einmal. Beim Stand von 2∶6 schützt
Stadtnetz Rio de Janeiro nach drei Diebstählen aus F&E diese Zentrale
statt HQ. Die gewürfelte Eins beendet den folgenden Angriff auf F&E.
Die Partie endet 8∶6 gegenüber 2∶8 im ursprünglichen Verlauf.
Eine pauschale Regel zum Einbau lässt sich daraus nicht ableiten.

**Prüfung.** 200 Ausgangspartien, 152 Gegenproben und zehn
Kontrollwiederholungen endeten regulär. Die Engine hat alle 105.283
Befehle mit 57 atomaren Zufallsauswahlen erneut ausgeführt und die
angebotenen Einstiege an 2.643 freien Fenstern bestätigt. Die
Kontrollen reproduzieren die Referenz exakt. Alle Eingaben enthalten
die automatische Deckvorbereitung, 181 von 1.250 zusätzlich geprüfte
Hinweise. Externe Hypothesen kommen in dieser Serie nicht vor.
Keine identische Eingabe liegt in derselben Aufteilung sowohl im
Training als auch in der Validierung.

**Entscheidung für Schritt 4.** Die Daten reichen für einen technischen
Lernversuch. Für einen belastbaren Modellvergleich ist die Abdeckung
zu gering. Elf der 22 Siegerwechsel stammen allein aus C2–R2, drei
der acht Validierungsgruppen haben keinen. Je Aufteilung bleiben im
Training nur sieben bis 21 Paare mit unterschiedlichem Sieger.
Vor dem Vergleich nach [4c](#4c-lernen-und-prüfen) prüfen, wann der
Planer konkurrierende Aufgaben überhaupt gemeinsam anbietet. Bei
neuen Entwicklungsstarts unterschiedliche Aufgaben bevorzugt ziehen,
die Auswahl und Gewichte vorab festlegen und die erste Serie getrennt
ausweisen. Keine weiteren Zweige nach gesehenen Ergebnissen auswählen.
Die Modell- und Spielstärkeprüfung bleibt reserviert.

Privater Bestand im Hauptcheckout unter
`data/local/learned-evaluation/corp-trainingspaare-20261215/`.
`Corporation-Lernpaare.zip` enthält den Modellbestand (35,8 KiB).
Die komprimierten Spielnachweise beanspruchen getrennt davon rund 418 MiB. Der Bericht
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Trainingspaare.html`
führt alle 200 Ursprünge, die Paarungen 1266 bis 1273 und die Zuordnung
zu den Trainingszeilen.

### Versuchsplan und Datenvertrag

Die Serie vom 15.12.2026 bindet `f904e9ae6`, den stabilen Kartenpool,
beide Decklisten, Regelstand, Auswahlskript und alle 200 Starts vor dem
ersten Spiel. Je 25 neue Seeds für C1–R1, C2–R2, C3–R3, C4–R4, C1–R2,
C2–R3, C3–R4 und C4–R1. Hard gegen Hard, Unlimited bis sieben Punkte.
Die reguläre Corp trifft jede Ausgangsentscheidung. Der Beobachter gibt
bei jedem freien Vergleich dieselben Werte für alle Angebote zurück.
Die 40 Pilotstarts, die 40 Prüfstarts aus 2g und die 160 reservierten
Starts bleiben ausgeschlossen. Kein Deck enthält Maintenance Window.

Je Ausgangspartie höchstens ein Paar bilden. Für jedes freie Fenster
alle Angebote und den Eingang des Bewerters vor der Bindung sichern.
Die Regeln aus [4a](#4a-die-entscheidung-eingrenzen) bei der Auswahl beachten.

1. Ein für beide Richtungen legaler Einstieg muss die Wahl offenlassen.
   Gegen die reguläre Verwendung kommt bevorzugt ein anderer erster
   Befehl infrage. Ausreichende Belege für Konkurrenz sind dieselbe
   Handkarte an verschiedenen Zielen, zusammen zu hohe Klickkosten
   oder zusammen zu hohe sofortige Creditkosten ohne Finanzierungsaktion.
   Bloße Reichweiten der Pläne belegen keine Knappheit.
2. Ohne solchen direkten Konflikt darf dieselbe Geldaktion mit einem
   anderen gebundenen Anspruch geprüft werden. Der Finanzbedarf muss
   die verfügbare Reserve übersteigen. Erst wenn ein begünstigter Plan
   spätestens bis Ende des nächsten eigenen Zugs nachweislich anders
   handelt, entsteht ein Beispiel. Identische Befehlsfolgen bleiben
   Kontrollen ohne Zielwert.
3. Innerhalb der vorrangigen Gruppe entscheiden getrennte Hashes aus
   Startseed und Index über Fenster und Gegenangebot. Ein weiterer Hash
   bestimmt die Reihenfolge im Zielpaar. Resultate gehen in keine dieser
   Entscheidungen ein. Ein unbrauchbarer Zweig wird nicht nachbesetzt.
4. Bei den ersten zehn geeigneten Ursprüngen die Referenz zusätzlich
   ohne Bewerter reproduzieren und alle 30 Partien mit der Engine
   nachspielen. Dann die übrigen Gegenproben nach [4b](#4b-alternative-verläufe-erzeugen)
   ausspielen. Genau einmal das Gegenangebot im gemeinsamen Planer
   priorisieren. Die gebundene Ausführung und beide freien Fortsetzungen
   anhand der privaten Spielnachweise prüfen.

**Export.** `node scripts/export-corp-strategy-training.mjs <Studienordner> verify-ten`
prüft die ersten zehn Vergleiche. Mit `export` werden alle Ursprünge
gegen die gebundene Serie, die Eingaben, die Planquittungen, die
Zufallsauswahlen und die Replaynachweise geprüft. Die Auswahl wird
nachgerechnet. Ein erneuter Export vergleicht vorhandene Dateien
bytegenau. Der Test läuft mit `node --test scripts/corp-strategy-training.test.mjs`.

- `inputs.jsonl` enthält pro Beispiel den vollständigen Eingang
  `corp-strategy-options-v2` vor der Entscheidung. Die Eingabe umfasst
  auch die eigene Deckvorbereitung und bisherige erlaubte Beobachtungen
  des Runners. `forecast.values.terminal_outcome` ist die Prognose
  eines Planmoduls für Fallen oder Bestrafung. Der tatsächliche Ausgang
  steht ausschließlich auf der Nachweisseite und im abgeleiteten Zielwert.
- Die entsprechende Zeile in `targets.jsonl` nennt die beiden nullbasierten
  Angebotsindizes, die Differenz der Corp-Siege in dieser Reihenfolge und
  Gewicht eins. Gleicher Sieger ergibt null. Weitere Angebote erhalten
  keine Zielwerte. Die Modellfunktion soll jedes Angebot mit denselben
  Parametern bewerten. Der Listenplatz ist kein Merkmal.
- `folds.json` teilt die Beispiele achtmal nach beiden Deckfamilien.
  Je eine Paarung validiert. Die beiden anderen Paarungen mit einer
  gemeinsamen Familie bleiben draußen. Die übrigen fünf dienen dem
  Training einschließlich aller Anpassungen an der Merkmalsdarstellung.
  Jeder Ursprung validiert genau einmal. Diese Aufteilungen ersetzen
  keine unabhängige Abschlussprüfung.
- `observations.jsonl` bewahrt alle freien Vergleiche der Ausgangspartien
  ohne Zielwerte. `mapping.jsonl`, `audit.jsonl`, `summary.json` und die
  privaten Replays dienen nur dem Nachweis. Das lokale Trainingspaket
  enthält die ersten drei Dateien, Lesehinweise und Prüfsummen.

### 3a. Optionale Stellungsbewertung

**Frage.** Wie häufig gewinnt die Corp aus vergleichbaren sichtbaren
Stellungen, wenn beide Seiten mit der erfassten Spielweise fortfahren?
Das Ergebnis ist an Gegner, Deckauswahl und KI-Stand gebunden.

Auf identischen ersten Corp-Stellungen je Zug Grundwerte und Aufbau
mit und ohne automatische Deckbausteine vergleichen. Unabhängig davon
zuerst Runner-Beobachtungen und dann daraus abgeleitete Einschätzungen
zuschalten. Den Zusatznutzen geprüfter Präferenzen gesondert untersuchen.
Reine Listenkennungen, Herkunftsmerkmale und die anstehende Entscheidung
aus dem Modell heraushalten. Je Variante Fehler und Kalibrierung auf der
Validierungsmenge messen, auch für unbekannte Deckfamilien. Die abschließende
Prüfung bleibt reserviert.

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
   Fehler nach Spielphase und Deckfamilie ausweisen. Die Zeit vor einer strategischen Abwägung gesondert untersuchen,
   damit leicht vorhersehbare Endspiele das Ergebnis nicht verdecken.
5. **Entscheidung vor der unabhängigen Prüfung festhalten.** Einfachstes
   konkurrenzfähiges Modell wählen. Auf zurückgehaltenen Spielen die Differenz
   zum einfachen Vergleichsmodell mit einem 95-Prozent-Intervall aus gemeinsam
   neu gezogenen Spielgruppen berichten. Bei wenigen Familien auch jede
   Familie einzeln zeigen. Bei Überarbeitung einen frischen Prüfsatz verwenden.

**Abnahme.** Eine bessere Prognose gilt nur für die nachweislich geprüften
Gruppen. Bei Gleichstand bleibt das einfachere Modell. Bei einem Vorteil nur
auf vertrauten Decks zuerst auf gelernte Deckidentitäten oder fehlende
Funktionsmerkmale prüfen. Ohne Mehrwert die Stellungsbewertung beenden.
Der Vergleich der Prioritäten bleibt unabhängig davon sinnvoll, sofern
Schritt 2 ausreichend echte Wahlmöglichkeiten belegt.

## 4. Vergleich strategischer Prioritäten

Welches verfügbare Vorhaben verbessert die Siegchance der Corp in dieser
Lage? Die Auswahl kann mehr als zwei Angebote umfassen. Für die
Gegenprobe werden zwei davon verglichen. Zentrale schützen (Z) und
Wertungsfort ausbauen (W) bleiben ein gesondert berichteter Spezialfall.

### 4a. Die Entscheidung eingrenzen

Eine Gelegenheit beginnt vor der ersten sachlichen Bindung und endet mit
Erfüllung, Wegfall oder neuer entscheidungsrelevanter Information. Für den
ersten Versuch reicht der Horizont bis zum Ende des nächsten eigenen Zugs.
Die Priorität gilt nur, solange ihre Voraussetzungen bestehen. Eine erneute
Ausführung oder unveränderte Rechnung liefert kein neues Beispiel.

| Stufe dieser Messung | Nachweis in derselben Lage |
| --- | --- |
| Bedarf | Mindestens zwei konkrete Verwendungen liegen vor. Bei Z und W sind die bedrohte Zentrale und das Wertungsvorhaben bestimmt. |
| Konkurrenz | Beide beanspruchen mindestens ein gemeinsames knappes Mittel. Es reicht nicht für beide Verwendungen rechtzeitig. |
| Ausführbarkeit | Für jede Richtung liegt ein vom zuständigen Modul bestätigter Einstieg mit legalem Schritt, Ziel, aktueller Kostenprüfung, Reserven und erreichbarem Zwischenziel vor. Fehlende Pflichtdaten sperren die Zuordnung. |
| Freie Wahl | Keine harte Pflicht, Bindung, feste Priorität oder vorgeschriebene Zufallsauswahl entscheidet bereits. Eine Änderung der Priorität kann Ressourcenbindung oder Planfolge tatsächlich ändern. |
| Nachvollzug | Gewählte Priorität, Plan, Unterstützung, Aktion und Ende sind verknüpft. Verdrängung durch ein drittes Vorhaben separat ausweisen. |

Ein gemeinsamer erster Schritt wie Geldbeschaffung ist zulässig, wenn
anschließend bereits verschiedene Ansprüche gebunden sind. Zwei Namen
für dieselbe Verwendung zählen einmal. Bleibt die Zuordnung ungeklärt,
kein Lernpaar bilden. Die Reichweite des Planers umfasst auch freie
Entscheidungen über Reihenfolge und Vorbereitung. Welche davon für eine
konkrete Lernfrage taugen, wird getrennt nach den obigen Kriterien geprüft.

### 4b. Alternative Verläufe erzeugen

1. Zunächst zehn geeignete Entwicklungsstellungen aus verschiedenen Partien
   vollständig prüfen. Von der letzten **vor** der Wahl gebundenen
   Engine- und Planungssituation ausgehen. Portfolio, bisherige Ereignisse,
   Commitments, Regelstand, Zufallszustand, Version und Hash abgleichen.
   Die freie Referenz muss die ursprüngliche Entscheidung reproduzieren.
2. Im Simulator die Referenz und je eine vorab ausgewählte Alternative
   über denselben Planer binden. Für mehr als zwei Angebote die Auswahl
   der Paare und ihre Gewichte vorab festlegen. Nur die eine Entscheidung
   variieren. Keine Aktionsfolge, keine
   Wunschkarte und keinen Sieg erzwingen. Sobald die Voraussetzung entfällt,
   eine höhere Pflicht eingreift oder der Horizont endet, die Bindung beenden.
   Beide Seiten spielen frei bis zum Ergebnis. Die Engine prüft jeden Schritt.
   Verdeckte Karten bleiben intern. Beide KIs sehen nur ihre zulässige Sicht.
   [Exakte Gegenproben](../../runbooks/ai-selfplay-evidence-registry.md#exakte-engine-gegenproben)
   einschließlich atomarer Zufallsauswahlen beachten.
3. Je Zweig Sieg, Wertung, Zeit bis zur Wertung, Verluste über Zentralen,
   Ressourcenbindung, Wechsel und Abbruchgrund messen. Der Zielwert ist
   Corp-Sieg mit dem ersten abzüglich Corp-Sieg mit dem zweiten Angebot.
   +1 bedeutet Sieg nur im ersten Zweig, −1 nur im zweiten und 0 gleicher
   Sieger. Unbespielte Angebote erhalten keine Zielwerte. Frühere Wertung oder weniger
   verlorene Punkte sind ergänzende Befunde. Unvollständige Paare erhalten
   keinen Zielwert.
4. Auf viele unabhängige Ausgangspartien erweitern. Dieselbe deterministische
   Fortsetzung mehrmals auszuführen liefert keine neue Erfahrung. Die
   Verteilung günstiger und ungünstiger verdeckter Lagen entsteht über
   unterschiedliche Partien. Eine einzelne Gegenprobe beweist keine
   allgemein bessere Entscheidung.

### 4c. Lernen und prüfen

Die feste Regel aus 2g, ein lineares Modell, ein kleines Netz und eine
Kombination aus Regel und Netz über dieselbe Schnittstelle vergleichen.
Eine Kombination benötigt auf Entwicklungsdaten abgestimmte Skalen und
ein vorab fixiertes Mischgewicht. Jede Variante liefert genau einen
endlichen Wert pro Angebot. Dieselbe Funktion bewertet alle Angebote
mit der gemeinsamen Lage und den jeweiligen Vorabmerkmalen. Die Differenz
zweier Werte soll den mittleren Vorteil zwischen den Vorhaben schätzen. Der erwartete Unterschied ist eine
Empfehlung zur Ressourcenverwendung. Die Prognose aus Schritt 3 ist optional
als Zusatzmerkmal prüfbar, wenn sie für das jeweilige Beispiel ohne dessen
Spielgruppe trainiert wurde. Keine Nachahmung der bisherigen Wahl, keine
späteren Informationen als Eingabe. Deckfamilien, Varianten, Spielursprung
und Zweige wie in Schritt 3 zusammenhalten und Partien gleich gewichten.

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

### Versuch mit eingefrorenen Modellen

Der Versuch vom 15.12.2026 auf `d74b29739` nutzt die 144 Paare aus
Schritt 3 als einzigen Trainingsbestand. Acht getrennte Durchläufe
schließen jeweils beide Deckfamilien der zu prüfenden Paarung aus.
Damit bleiben je Modell 78 bis 102 Trainingspaare, darunter sieben
bis 21 mit unterschiedlichen Siegern. Das sind kleine Stichproben
für ein Netz mit 496 Parametern. Die interne Validierung umfasst jedes
alte Paar einmal. Für die neue Serie werden exakt dieselben eingefrorenen
Modelle verwendet. Die 80 neuen Ursprünge bleiben vollständig außerhalb
der Anpassung. Die Nutzer des Spiels erhalten keine neue KI-Einstellung.

**Versuchsplan.** Pro Entwicklungspaarung zehn neue freie Starts unter
denselben Bedingungen wie in Schritt 3. Die spätere Prüfreserve bleibt
unberührt. Keine Erweiterung des Kartenpools. Die
[Auswahl](../../../scripts/lib/corp-strategy-pairs.mjs) `role-first-v1`
prüft Knappheit wie in Schritt 3 und verlangt unterschiedliche erste
Befehle. Bei der Ziehung des Gegenangebots und des Fensters haben
verschiedene strategische Aufgaben Vorrang. Vergleiche innerhalb einer
Aufgabe bleiben eine getrennte zweite Gruppe. Die Reihenfolge im Paar
ist unabhängig vom Ausgang, alle vollständigen Paare haben Gewicht eins.
Je Ursprung höchstens ein Eingriff, danach freie Fortsetzung. Die ersten
zehn geeigneten Ursprünge mit zusätzlichen neutralen Wiederholungen
prüfen, die übrigen Gegenproben erst danach ausspielen.

**Bewertung.** Der [Bewerter](../../../scripts/lib/corp-strategy-model.mjs)
verarbeitet nur den eingefrorenen Eingang `corp-strategy-options-v2`.
Pro Angebot 60 Merkmale unter anderem für Aufgabe, Ziel, Klicks,
Creditreserve, Wertungsmöglichkeit, Schutz, vorher beobachteten Druck,
Deckwerkzeuge und Absicht. Gemeinsame Lagemerkmale heben sich beim linearen
Vergleich auf, sofern sie nicht mit Angebotsmerkmalen verknüpft sind.
Die festen Wechselwirkungen berücksichtigen zum Beispiel den Druck
an der vorgesehenen Zentrale und eine Finanzierungslücke bei einer
Wirtschaftsaktion. Das Netz kann weitere Zusammenhänge lernen.

- Eine gemeinsame lineare Funktion und ein Netz mit acht tanh-Einheiten
  und linearem Ausgang lernen die Differenz der Corp-Siege. Die Funktion
  eines Angebots kennt weder dessen Rang noch die Wahl der Referenz.
- Minimiert wird der halbe mittlere quadratische Fehler der Differenzen
  mit L2-Regularisierung (0,045). 300 Schritte über alle Trainingspaare,
  Schrittweite 0,04 und feste Initialisierung ohne Spielzufall.
- Die feste Regel aus 2g wird mit einem positiven Faktor auf die
  quadratische mittlere Größe der Netzdifferenzen des Teiltrainings
  skaliert. Das erhält ihre Reihenfolge. Die Kombination ist der
  Mittelwert aus skalierter Regel und Netz. Die Werte sind keine
  kalibrierten Gewinnwahrscheinlichkeiten.
- Der [Vergleich](../../../scripts/corp-strategy-learning.mjs) zählt nur
  die zwei tatsächlich gespielten Angebote. Gleichstand belässt die
  Referenz. Auch Paare mit gleichem Sieger zählen im Nenner. Für
  Gewinne und Verluste gegenüber der Referenz wird ein exakter
  zweiseitiger Vorzeichentest berichtet. Er berücksichtigt weder
  mehrfache Modellvergleiche noch mögliche Abhängigkeiten über dieselben
  Decks. Ergebnisse des paarweisen Versuchs sind keine freien Siegquoten.

### Wo die Alternativen entfallen

Die [Auswertung der Angebote](../../../scripts/lib/corp-strategy-inspection.mjs)
erfasst die 5.800 Corp-Hauptfenster der 80 neuen Ausgangspartien.
415 Fenster erreichen die freie Bewertung, 176 davon mit mehreren
strategischen Aufgaben. 1.375 sind durch Vorrang, 875 durch fortgesetzte
Pläne und 1.388 durch Zugabschluss gebunden. Bei 1.747 bleibt nur eine
Verwendung übrig. Diese Zählung misst Fenster. Mehrere können dieselbe
Gelegenheit beschreiben.

1. In 1.950 Fenstern sind mindestens ein legaler ICE-Einbau an einer
   Zentrale und ein Wertungsprojekt vorhanden. Das belegt allein keine
   strategische Wahl. In 319 dieser Fenster liegt eine zentrale
   Installationsprojektion vor. In 229 gelangt eine solche Installation
   als Verteidigungsangebot in die Suche.
2. [Zentralenwahl und Schutzvergleich](../../../packages/ai/src/plans/corp-protection-allocation.ts)
   entscheiden bereits innerhalb des
   [Verteidigungsmoduls](../../../packages/ai/src/corp/defense/defense-plan-module.ts).
   Von 226 internen Schutzvergleichen betreffen zehn dasselbe ICE für
   eine Zentrale und für ein Wertungsvorhaben.
   Neunmal erfüllen beide Projektionen ihr Ziel inklusive Finanzierung und
   Reserven. Siebenmal zieht der interne Vergleich den Zentralenschutz
   vor, dreimal den finanzierten Eröffnungsweg zur Wertung. Nie erreichen
   beide konkreten Installationen zusammen die Suche.
3. Der breitere Vergleich ermittelt unabhängig davon 72 Fenster, in denen
   ein zentraler ICE-Einstieg und ein Einstieg in Wertung oder Fortaufbau
   gleichzeitig in der Suche vorliegen. 66 sperrt die Prioritätsklasse,
   vier eine Bindung, einmal verbleibt nur eine Verwendung. Im einzigen
   freien Fenster scheidet der zentrale Plan wegen anderer Priorität aus.
   Der [gemeinsame Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts)
   lässt nur die gleiche Klasse P4 bis P6 und gleiche Pflichten zu.
   Keines der 415 freien Fenster enthält beide gesuchten Aufgaben.

**Verpasste Frist.** G045, G057 und G063 bieten am Index 3 die Wahl
zwischen Geld und der Installation von Datenwall für eine Wertung.
Beide Aktionen kosten je einen von drei Klicks. Die geplante Folge
benötigt aber Schutz, Agendaeinbau und eine Entwicklung noch in diesem
Zug. Mit drei weiteren Entwicklungen im nächsten Zug wären vier
Entwicklungen möglich. Nach der Geldaktion fehlen dafür ein Klick
und damit eine Entwicklung. Bei G045 steigt das Guthaben von fünf auf
acht Credits. Danach geht der Datenwall an HQ. Die Wahl ist real, fällt
aber durch das Kriterium der sofortigen Knappheit. Diese drei Stellen
wurden nicht verzweigt. Keiner Empfehlung ist ein Ausgang zuzurechnen.

### Ergebnis des vierten großen Schritts

Aus 80 neuen Ausgangspartien mit der regulären Corp (24 Siege) entstehen
61 vollständige Paare. Auf denselben Referenzverläufen hätte die bisherige
Ziehung 15 Vergleiche verschiedener Aufgaben geliefert. Die neue Regel
behält alle 15 und gewinnt zehn hinzu. 36 Paare betreffen verschiedene
Varianten derselben Aufgabe, 19 Partien liefern kein Paar. In der alten
Serie lag das Verhältnis bei 48 Vergleichen verschiedener Aufgaben aus
200 Starts. Die beiden Serien werden getrennt ausgewertet.

| Wahl im gespielten Paar | Verschiedene Aufgaben (25) | Gleiche Aufgabe (36) | Zusammen (61) | Zusätzliche / verlorene Siege bei Aufgabenwahl |
| --- | ---: | ---: | ---: | ---: |
| Bisherige Corp | 10 | 9 | 19 | – |
| Feste Regel 2g | 10 | 8 | 18 | 0 / 0 |
| Linear | 13 | 6 | 19 | 3 / 0 |
| Kleines Netz | 12 | 6 | 18 | 2 / 0 |
| Regel und Netz | 11 | 6 | 17 | 1 / 0 |

**Aufgabenwahl.** Sechs der 25 Paare haben unterschiedliche Sieger.
Das lineare Modell entscheidet achtmal anders und dreht drei Partien
(G033, G052 und G062, exakter Vorzeichentest p = 0,25). Das Netz
entscheidet fünfmal anders und gewinnt zwei der drei hinzu (p = 0,50).
Die Kombination ändert vier Entscheidungen mit einem zusätzlichen Sieg.
Sämtliche Zugewinne entstehen gegen R2 (Bit-Denial Lock). Der mittlere
quadratische Fehler des linearen Modells beträgt 0,229, der einer
konstanten Prognose von null 0,240. Beim Netz beträgt er 0,242 und bei
der Kombination 0,256. In der internen Prüfung der ersten Serie lag
das Netz bei 28 gegenüber 26 bisherigen Siegen in 48 solchen Paaren,
das lineare Modell bei 25. Die Rangfolge ist instabil.

**Varianten derselben Aufgabe.** Alle drei lernenden Verfahren ändern
31 der 36 Entscheidungen. Die drei Paare mit unterschiedlichem Sieger
gehen dabei jeweils verloren. G002 und G013 betreffen die Platzierung
vor HQ oder F&E. Bei G028 verdrängt die Finanzierung die Entwicklung.
Gerade diese drei Fälle nehmen dem linearen Modell seinen Vorsprung
über alle 61 Paare. Eine andere Empfehlung ohne gespielten Gegenzweig
wird grundsätzlich nicht als Erfolg oder Misserfolg gewertet.

**Beobachtung.** Acht Wiederholungen mit allen vier Bewertungen über den
[Simulator](../../../scripts/observe-corp-strategy.mjs) reproduzieren
die 2.029 Befehle, Planentscheidungen und Zwischenhashes der Referenz.
In den 32 freien Fenstern hätten Regel, lineares Modell, Netz und
Kombination acht, 19, 14 und 13 Mal anders gewählt. Alle Empfehlungen
stimmen mit der Offline-Auswertung überein. Die gemeinsame Berechnung
dauerte bei paralleler Last im Median 0,55 ms und am 95. Perzentil
2,72 ms. Ein vollständiger Laufzeitvergleich steht aus. Die Engine
bestätigte zusätzlich alle 43.259 Befehle der 80 Ausgangspartien, 61
Gegenproben und zehn Kontrollwiederholungen.

**Einsatzentscheidung.** Keine Variante hat einen belastbaren Vorteil.
Die reguläre Corp bleibt aktiv. Für den nächsten Versuch ausschließlich
die Wahl zwischen unterschiedlichen Aufgaben untersuchen. Für jede
Aufgabe die ausführbare Variante nach der bisherigen Planung festlegen.
Den linearen Vergleich und das Netz auf frischen Starts verschiedener
Runner-Familien wiederholen. Vorab die Knappheitsprüfung um den Verlust
einer konkret belegten Frist erweitern. Dafür müssen die rechtzeitige
Wertungsfolge und die Folgen eines vorgezogenen Schritts aus dem Plan
belegbar sein. G045, G057 und G063 sind technische Gegenfälle. Ihre
nachträgliche Auswahl darf den Prüfbestand nicht verändern.
Zentralen- und Wertungsangebote zuerst im zuständigen Schutzvergleich
gemeinsam sichtbar machen. P1 bis P3 und Verpflichtungen bleiben
geschützt. Erst nach unabhängiger Bestätigung zum freien
Spielstärkevergleich übergehen.

**Reproduktion.** Die Studienordner im Hauptcheckout liegen unter
`data/local/learned-evaluation/`. `<alt>` bezeichnet den vollständigen
Pfad zu `corp-trainingspaare-20261215`, `<neu>` den zu
`corp-lernvergleich-20261215`. Beide benötigen die gebundenen
Originalnachweise. Die folgenden Aufrufe prüfen bestehende Ausgaben
auf identischen Inhalt.

```text
node --test scripts/corp-strategy-training.test.mjs
node scripts/export-corp-strategy-training.mjs <neu> verify-ten
node scripts/export-corp-strategy-training.mjs <neu> export
node --import tsx scripts/corp-strategy-learning.mjs <alt> <neu> train
node --import tsx scripts/corp-strategy-learning.mjs <alt> <neu> compare
```

Der lokale Bericht
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Modellvergleich.html`
führt alle 80 Ursprünge und die Paarungen 1274 bis 1281.
`Corporation-Modellvergleich.zip` im neuen Studienordner enthält Gewichte,
getrennte Eingaben, Zielwerte, Gruppenindizes, Lesehinweise und Prüfsummen.
Die privaten Replays bleiben außerhalb des Pakets.

## Aufgabenwahl auf neuen Deckfamilien

**Ergebnis vom 15.12.2026.** Die bisherige Corporation bleibt aktiv.
Das lineare Modell holt auf 31 Prüfentscheidungen einen zusätzlichen
Sieg gegen eine der beiden Runner-Familien. Beim Netz und der Mischung
heben sich Verbesserungen und Verschlechterungen auf. Die Zahl der
aussagekräftigen Partien bleibt klein. Kein Kandidat erfüllt die vorab
festgelegten Bedingungen für den freien Spielstärkevergleich.

**Was der Versuch ändert.** Im Simulator liefert der Zugplaner je
strategischer Aufgabe eine ausführbare Linie. Die bisherige Linie hat
innerhalb ihrer Aufgabe Vorrang. Die Bewertung kann die Aufgabe wechseln.
Karte, Ziel und Ausführung bleiben bei den Planmodulen. So blieben 3.936
weitere Ausführungen derselben Aufgabe beim Planer. Gleicher Vorrang,
gleiche Verpflichtungen und die übrigen Grenzen stehen im
[Vertrag zur Aufgabenwahl](corp-plan-contracts.md#aufgabenwahl-der-corporation).

Die Fristprüfung berechnet nach Installation und Rezzen des ICE den
Spielraum für Agenda, Fortschritt und Reserven bis einschließlich des
nächsten Corp-Zugs. Nur ein bezahlbarer Weg mit belegtem Stopp des
ersten Zugriffs und ausreichenden Klicks zählt. Verbraucht ein anderer
Schritt mehr als diesen Spielraum, erfasst die Regel einmalig zwölf
Punkte Verlust. Ein weiterer Run bleibt möglich. Die Modelle erhalten
zwei zusätzliche Merkmale für eine ausgeschöpfte Frist und ihre
Verdrängung. G045, G057 und G063 aus der Vorstudie dienten allein der
technischen Prüfung.

**Versuchsplan und Nachweis.** 320 neue Seeds mit den eingefrorenen
Pilotdecks ohne Maintenance Window. Unlimited, sieben Punkte, Hard gegen
Hard. Acht Entwicklungspaarungen C1 bis C4 gegen R1 bis R4 zu je 30
Starts. Danach alle vier Kombinationen V1 und V2 gegen W1 und W2 zu je
20 Starts. Keine der vier Prüffamilien war im Training. Die abschließenden
Familien F und G bleiben reserviert.

| Bestand | Reguläre Starts | Corp-Siege | Freie Aufgabenwahl | Paare | Gleicher Sieger | Nur bisherige Wahl gewinnt | Nur Alternative gewinnt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Entwicklung | 240 | 89 | 730 | 101 | 86 | 8 | 7 |
| Prüfung | 80 | 62 | 465 | 31 | 25 | 4 | 2 |

Je Partie höchstens eine geänderte Wahl, dann freies Weiterspielen.
Belegte Fristverluste haben bei der Stichprobe Vorrang. Danach folgen
Konflikte um Installation, letzten Klick oder Budget. Die übrige Auswahl
und die Anordnung der beiden Aufgaben hängen nur vom Seed und den schon
vorliegenden Angeboten ab. Gleiche Sieger liefern den Zielwert null mit
vollem Gewicht. Die zehn neutralen Wiederholungen und 132 Gegenverläufe
sind keine weiteren unabhängigen Starts. Für alle 138.355 Befehle
wurden Wiederholung, Zustandsverlauf, Ereignisse und Zufall geprüft.

Beide Modelle wurden auf den 101 Aufgabenpaaren neu trainiert.
62 Merkmale pro Aufgabe, Skalierung allein im Training, feste
Initialisierung, 300 Durchgänge, Lernrate 0,04 und L2-Gewicht 0,045.
Das Netz hat acht tanh-Einheiten. Die Mischung gewichtet Regel und
Netz gleich. Gewichte und Verfahren standen vor dem ersten Prüfstart
fest, sämtliche Prognosen vor den alternativen Prüfverläufen.

| Bewertung im gespielten Prüfpaar | Wechsel | Corp-Siege aus 31 | Hinzugewonnen | Verloren | Siege gegen W1 / W2 | Mittlerer quadratischer Fehler |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bisherige Wahl | 0 | 26 | 0 | 0 | 15 / 11 | 0,1935 bei Prognose null |
| Regel | 13 | 24 | 0 | 2 | 14 / 10 | 0,1941 |
| Linear | 12 | 27 | 1 | 0 | 16 / 11 | 0,1821 |
| Netz | 22 | 26 | 2 | 2 | 15 / 11 | 0,1918 |
| Mischung | 21 | 26 | 2 | 2 | 15 / 11 | 0,1927 |

Die Zeilen werten dieselben zwei ausgespielten Verläufe pro Paar aus.
Die Werte messen eine einzelne Änderung und erlauben keine Aussage
über einen Modellbetrieb während ganzer Partien. Erforderlich waren
ein positiver Saldo gegen beide Runner-Familien und ein zweiseitiger
exakter Vorzeichentest mit p ≤ 0,0125 für vier Vergleiche. Für das
lineare Modell liegt p bei 1. In G320 blieb die bisherige Corp bei der
Wirtschaft und wertete später in Zug 64. Nach dem Wechsel zum Schutz
für ein neues Wertungsfort gelang keine weitere Wertung. Bei den vier
anderen Fristfällen der Prüfung blieb der Sieger gleich.

**Wo der Schutzvergleich endet.** Von 878 internen Vergleichen hatten
510 zwei verschiedene ausführbare Anfangsbefehle, davon 235 mit
regulärem Vorrang P4 gegen P5 oder P6. In 38 Situationen gab es
Projektionen desselben ICE für zwei Ziele, davon 36 beidseitig finanziert.
37 Situationen enthielten tatsächlich beide Einbauangebote. In allen
37 stand Wertung mit P4 gegen Zentralenschutz mit P3. In 24 Fällen
griff die bestehende Ausnahme für die finanzierte Eröffnung zugunsten
der Wertung, in 13 der Vorrang der Zentrale. In keinem Fall gelangten beide
Einbauten gemeinsam in die Zugplanung. Auch über alle ICE hinweg gab
es keine freie Wahl zwischen Zentrale und Wertungsfort. Die 101
Trainingspaare lehren diese spezielle Entscheidung daher nicht.

**Getrennte technische Gegenprobe nach dem Modellvergleich.** Auf
`000a04d61` erlaubt der Simulator vor der Verteidigungsbindung eine
isolierte Wahl bei regulärem Vorrang. In G134 waren die ersten 13
Befehle identisch. Bei Aktionsindex 13 zog die Referenz eine Karte für
die Wertung. Im anderen Verlauf installierte die Verteidigung das
Upgrade Red Herrings in HQ. Beide Verläufe endeten mit einem Sieg des
Runners nach 133 beziehungsweise 137 Befehlen. Beide Replays stimmten,
die Referenz erreichte den gespeicherten Endzustand. Die Probe belegt
das Umschalten zwischen den Aufgaben. Sie ist kein weiteres Lernpaar
und prüft keine Platzierung desselben ICE.

**Nächster Versuch.** Die 37 P3-Fälle fachlich prüfen. Welche konkrete
Gefahr begründet jeweils den Vorrang der Zentrale und wann deckt die
finanzierte Eröffnung diese Gefahr mit ab? Den Vorrang nur bei einem
belegten Fehler an der Quelle ändern. Parallel bei regulärem Vorrang
gezielt konkurrierende Schutzaufgaben vor der Bindung prüfen. Nur
bestätigte verschiedene Plananfänge mit unverändertem Vorlauf als
Paar zählen. Geschützte Ziele getrennt ausweisen. Danach neue, unabhängige Starts für die
aussagekräftigen Konflikte ziehen und vor der Auswertung versiegeln.
Ein pauschaler Vorrang für die knappste Frist ist bisher unbegründet.

**Technische Abgrenzung.** Der Trainingsstand `823a9a31f` bewertet
Gratis-Rez nur anhand der tatsächlich angebotenen Zielserver.
Die Wiederholung aller 240 Starts bestätigte 67.371 Referenzbefehle.
Im Prüfstand `2a82412ee` sind der verdeckte F&E-Schnitt einschließlich
Zugriffsumleitung und die Rückkehr von Datacomb ins HQ korrigiert.
Die Engine beendet bei diesem Zonenwechsel den fortlaufenden
Installationsstatus. Alle 80 Prüfpartien wurden auf diesem Stand neu
gespielt. Abgebrochene und frühere Vorläufe sind ausgeschlossen.
Der Runner erhält kein Lernmodell.

**Reproduktion.** `<studie>` ist der absolute Pfad zu
`data/local/learned-evaluation/corp-aufgabenwahl-20261215-b` im
Hauptcheckout. Die Prüfung verwendet ausschließlich die gebundenen
Partien unter `pruefung/`. Die Aufrufe prüfen bestehende Ausgaben
auf identischen Inhalt.

```text
node --test scripts/corp-strategy-training.test.mjs
node scripts/export-corp-strategy-training.mjs <studie> verify-ten
node scripts/export-corp-strategy-training.mjs <studie> export
node --import tsx scripts/corp-task-study.mjs <studie> train
node --import tsx scripts/corp-task-study.mjs <studie> predict
node scripts/export-corp-strategy-training.mjs <studie> export-validation
node --import tsx scripts/corp-task-study.mjs <studie> compare
```

Der lokale Bericht
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Aufgabenwahl.html`
dokumentiert die Paarungen 1294 bis 1305. Im Studienordner enthält
`Aufgabenwahl-Corporation.zip` den Plan, die getrennten Datensätze,
Modelle, Prognosen, Auswertung und Prüfsummen. Die vollständigen privaten
Replays bleiben außerhalb des Lernpakets.

## Schutzwahl in der Eröffnung

**Welche Priorität schützt was?** Die 37 Einbauten aus der Vorstudie
wurden am jeweiligen Entscheidungsfenster erneut geprüft. Alle 37
Zentralen hatten einen positiven erwarteten Agendapunktverlust, aber
keinen akuten oder terminalen Druck, keinen Mehrfachzugriff und keinen
jüngsten Zugriff auf diesem Ziel. Die Priorität P3 entstand bei diesen
Einbauten schon durch die Einstufung `material`. Sie beschreibt die
Dringlichkeit der Zentrale. Sie beweist für sich allein keine alternativlose
Verwendung dieser ICE-Kopie. Der Schutz des Wertungsforts deckt die
Zentrale nicht mit ab. Dafür ist gegebenenfalls ein zweiter Einbau nötig.

| Fälle | Befund im ursprünglichen Verlauf | Ergebnis der Gegenprobe |
| ---: | --- | --- |
| 11 | Finanzierte Eröffnung, ICE tatsächlich am Wertungsfort installiert | Wechsel derselben Kopie zur Zentrale bestätigt |
| 9 | Verteidigung bevorzugt das Fort, Zugplanung beginnt mit Wirtschaft | Wechsel zur Zentrale ausführbar, kein gespieltes Paar aus zwei Einbauten |
| 4 | Bisherige Zugbindung während der Schutzwahl noch aktiv | Keine Bewertung. Erst später wurden drei Routen und ein Phaseneintritt verworfen |
| 5 | Außerhalb der Eröffnung | Vorhandener Vorrang bleibt erhalten |
| 5 | Klicks für Agenda oder Fortschritt reichen nicht bis zum Fristende | Kein rechtzeitiger Gegenplan |
| 2 | Eröffnung ohne belegte Wertungsfrist | Keine Freigabe auf Verdacht |
| 1 | Gebundene Fortsetzung | Ausführung bleibt gebunden |

Damit kamen 20 von 37 Situationen bis zum geänderten Einbau. Keine der
37 lieferte einen Trainingswert. Die [gemeinsame Schutzwahl](corp-plan-contracts.md#dasselbe-ice-in-der-finanzierten-eröffnung)
öffnet gezielt die bereits vorhandene Ausnahme für die finanzierte
Eröffnung. Die höheren Prioritäten bleiben im übrigen Zugplaner
geschützt. Die Auswahl erfolgt vor der Bindung der Verteidigung. Es
entstehen keine zwei konkurrierenden Instanzen für dasselbe ICE.

**Gezielte Serie vom 15.12.2026.** Auf `f80f40875` endete die Sichtung
neuer Seeds nach vier Befehlen. In sechs vorab bestimmten Paarungen
kamen in Reihenfolge höchstens sechs bestätigte Eröffnungen unter den
ersten 250 Seeds zum Zug. Von 779 Anfängen schieden 704 ohne passende
Eröffnung und 40 wegen eines anderen ausgeführten Plans aus. Die
Paarung C2/R3 ergab fünf Treffer. Es gab keinen nachträglichen Ersatz.
Das ist eine gezielte Auswahl und keine Schätzung für beliebige Partien.

Auf `36555b3b9` wurden alle 35 Starts jeweils zweimal bis zum regulären
Ende gespielt. In beiden Verläufen waren die ersten drei Befehle,
der Zustand, die Corp-Sicht und die verfügbaren Aktionen identisch.
Beim vierten Befehl installierte die Verteidigung dieselbe ICE-Kopie
einmal vor dem neuen Wertungsfort, einmal vor der ausgewählten
Zentrale. Danach reagierten beide Seiten frei. 30 Vergleiche betrafen
HQ und fünf F&E. Es galten die Pilotdecks ohne Maintenance Window,
Unlimited bis sieben Punkte und beidseitig Hard.

**Lernversuch.** Das kleine Teilproblem verwendet ein lineares Modell
mit L2-Gewicht eins und 200 Durchgängen. Es lernt die Differenz der
Corp-Siege zwischen Zentrale und Wertungsfort. Gleicher Sieger ergibt
null mit vollem Gewicht. Eingaben sind der erwartete Agendaverlust,
das Zentralenziel, Klick- und Kreditspielraum sowie die Zahl eigener
ICE-, Agenda- und Wirtschaftswerkzeuge auf der Hand. Skalierung und
Gewichte stammen aus 23 Paaren mit C2 und C4 gegen R1 bis R4.
Die 12 Prüfpaare verwenden V1 gegen W1 und W2. Die Deckfamilien
waren aus der Diagnose bekannt und blieben bei der Anpassung
ausgeschlossen. Die abschließenden Familien F und G bleiben reserviert.
Modell und sämtliche Prognosen wurden vor den vollständigen Prüfspielen
festgeschrieben. Gleichstand erhält das Wertungsfort.

| Bestand | Paare | Corp-Siege Fort zuerst | Corp-Siege Zentrale zuerst | Nur Fort gewinnt | Nur Zentrale gewinnt | Gleicher Sieger |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Entwicklung | 23 | 10 | 9 | 6 | 5 | 12 |
| Prüfung | 12 | 8 | 9 | 1 | 2 | 9 |
| Zusammen | 35 | 18 | 18 | 7 | 7 | 21 |

**Ergebnis der zurückgehaltenen Paarungen.** Die feste experimentelle
Regel blieb in allen zwölf Fällen beim Wertungsfort. Das Modell
wechselte sechsmal. Bei W1 gewann es durch den Wechsel G025 hinzu
und blieb in G026 beim unterlegenen Aufbau. Bei W2 kostete der Wechsel
G035 den Sieg. Gegen W1 ergeben sich drei statt zwei Siege, gegen W2
fünf statt sechs. Acht Siege insgesamt wie bei der Referenz, exakter
zweiseitiger Vorzeichentest p = 1. Keine Aktivierung. Diese Stichprobe
beantwortet weder die allgemeine Spielstärkefrage noch die Frage nach
dem Nutzen eines neuronalen Netzes.

**Was der erste Schritt auslöst.** Die Folgeaktionen wurden nach der
Wahl gesondert aus den bestätigten Installationsereignissen ausgewertet.
Sie bilden keine Eingabemerkmale. Ein Einbau ist kein Beleg für eine
spätere Aktivierung.

| Folge | Wertungsfort zuerst | Zentrale zuerst |
| --- | ---: | ---: |
| Im ersten Zug ICE vor Fort und betrachteter Zentrale | 30 | 3 |
| Im ersten Zug ICE vor der jeweils anderen Zentrale | 8 | 31 |
| Vorgesehene Agenda im ersten Zug installiert | 18 | 3 |
| Diese Agenda bis Ende des zweiten Corp-Zugs gewertet | 11 | 4 |
| Erster Runner-Zug mit Diebstahl an der betrachteten Zentrale | 5 | 5 |

Fort und Zentrale zusammen entstanden in der Entwicklung 20 gegenüber
einmal, in der Prüfung zehn gegenüber zweimal. In der Regel entscheidet
die erste Platzierung hier mit darüber, welches Ziel den nächsten Klick
bekommt. Die bessere frühe Wertung für das Fort führte insgesamt zu
keinem Siegvorteil. Der Anteil geänderter Sieger ist in der gezielten
Auswahl hoch. Wegen der unterschiedlichen Auswahl lässt er sich nicht
auf beliebige Corp-Entscheidungen übertragen.

Der [Folgeversuch](#vollständige-eröffnungszüge) vergleicht beide
Zugfolgen an diesem Punkt. Die vier beim ersten Vergleich noch
aktiven Bindungen bleiben bis zur regulären Freigabe durch die
Zugplanung geschützt.

**Nachweis.** Der unabhängige Engine-Lauf bestätigt alle 17.600 Befehle
einschließlich der Zwischenzustände, Ereignisse und Zufallsfolgen. Die
Registry führt die Paarungen 1306 bis 1311 mit 35 Ursprüngen. Der
lokale Bericht liegt unter
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Schutzwahl.html`.
`<studie>` bezeichnet den vollständigen Pfad zum lokalen Verzeichnis
`data/local/learned-evaluation/corp-schutzwahl-20261215` im Hauptcheckout.
`Corporation-Schutzwahl.zip` enthält getrennte Eingaben, Zielwerte,
Gruppen, Modell, Prognosen und Prüfsummen. Für die vollständige
Reproduktion werden die lokalen Replays und Pilotdecks benötigt.

```text
node --test scripts/corp-opening-study.test.mjs scripts/corp-strategy-training.test.mjs
node --import tsx scripts/corp-opening-study.mjs <studie> train
node --import tsx scripts/corp-opening-study.mjs <studie> compare
```

## Vollständige Eröffnungszüge

Der Vergleich setzt an der [finanzierten Eröffnung](corp-plan-contracts.md#vollständiger-eröffnungszug-im-simulator)
an. Die bisherige [Zugrestsuche](turn-campaign-planner.md) kann bereits
Folgen vergleichen, zum Beispiel die Belegung verschiedener Wertungsforts
und die Finanzierung von Zentralen. Sie erhält aber nur noch angebotene
Alternativen. In den 35 Paaren der Schutzwahl hatte die ausgewählte
Prognose nach dem ersten ICE beim Fort immer zwei offene Klicks. Beim
Zentraleneinbau waren es 32-mal zwei und dreimal einer. Das erklärt die
Grenze der damaligen Messung. Die tatsächliche Ausführung enthielt oft
eine zweite Verteidigung und erst danach eine Agenda.

### Versuch und Auswahl

Für jede erste Platzierung durchlaufen die bestehenden Planmodule den
gesamten ersten Zug in einer eigenen Simulation. Die Metaebene erhält
beide Profile vor der ersten echten Entscheidung. Sie vergleicht somit
auch zwischen Folgen wie Fort, HQ, Agenda und HQ, F&E, Agenda. Erst die
erste Aufgabe wird gebunden. Die Ausführung muss die Projektion mit
aktuellen legalen Aktionen und neu bestätigtem Plan bis zum Zugende
reproduzieren. Die Profilbildung endet vor neuem Wissen, insbesondere
einem Nachzug. Spätere Aktionen und der Ausgang stehen nur im Nachweis.

Die sechs bisherigen Paarungen verwenden 1.552 neue Seeds. Höchstens 450
Anfänge je Paarung, davon die ersten 18 bestätigten Alternativen und in
derselben Reihenfolge bis zu acht vollständige Paare. Kein Austausch
aufgrund eines Ergebnisses. Von 94 Kandidaten gelangten 91 in die
Prüfung der Zugfolgen. Bei einer Paarung war die Obergrenze bereits
erreicht. Ausgeschieden sind 16 Nachzüge, 14 Einbauten außerhalb des
belegten Umfangs, sieben verpasste Wertungsfristen, sieben Operationen,
sieben Zufallsauswahlen und sechs unvollständige oder ungeeignete
Rez-Preise. Damit bleiben 19 Trainings- und 15 Prüfpaare. Für alle
gelten Unlimited, sieben Punkte, Hard gegen Hard und die festen
Pilotdecks ohne Maintenance Window. Die abschließende Reserve bleibt frei.

Bei Trainingsstart 2 führt der Fortplan zu drei ICE mit sieben Credits
Rez-Bedarf bei fünf in der Kasse. Nach dem Zentralenplan und einem
Geldklick bleiben von sechs Credits nach vollem Rez noch drei übrig.
Trainingsstart 10 hat in beiden Varianten fünf Credits, einen Credit
Rez-Bedarf und eine Agenda mit drei ausstehenden Fortschritten.
Nur der Fortplan hat ein ICE vor der Agenda. Die Reserve ist eine
Belastungsrechnung für den Fall, dass alle ICE benötigt werden.

### Welche Rolle das eigene Deck spielt

`prepareCorpDeck` erstellt aus dem eigenen Snapshot auch für ein
selbst erstelltes Deck ein Werkzeug- und Strategieprofil. Das
[Zugfolgenmodell](../../../scripts/lib/corp-turn-model.mjs) erhält weder
Deckname noch Deckhash, Kartenkennungen, Gegnerliste oder Seed.
Hash und Snapshot ordnen die Partie der richtigen Versuchsfassung zu.
Eine geänderte Liste wird neu analysiert. Bei geänderten Kartenwerten
müssen die betroffenen Angebote und Folgepreise neu belegt werden.

| Modell | Merkmale |
| --- | --- |
| Erster Einbau | Sieben Merkmale für Zugriff, Zentrale, Klick- und Geldspielraum sowie die Anzahlen von ICE, Agenden und Geldquellen in HQ |
| Zugfolge | Zusätzlich neun Differenzen zwischen den beiden Zügen für installierten Schutz, Kasse, Rez-Bedarf, ausgelegte Agenda, Schutz dieser Agenda, finanzierbare Punkte und Fehlbetrag |
| Zugfolge mit Deckstrategie | Zusätzlich drei Differenzen für finanzierbare Zentralen mit ICE, geschützte finanzierbare Agenda und Zurückhalten der geplanten Agenda für schnelle Wertung |

Der Zusatzvergleich wurde nach Beginn der Entwicklungspartien und vor
dem Training und allen Prüfpartien separat in `Deckstrategie.md`
festgelegt. Die Eignung für `corp.ice_tax_glacier`,
`corp.remote_scoring` und `corp.fast_advance` zählt nur bei produktiver
Unterstützung. Die aktive Richtung verdoppelt das jeweilige Gewicht.
Bei schneller Wertung geht auch der Anteil kurzer Agenden ein. Das sind
Hypothesen über die Passung eines Zuges, keine Zusage, dass eine
Kombination ausführbar ist. Keine Kennung wird als Modellwert trainiert.

Für die drei linearen Modelle gelten dasselbe Paarziel, dieselbe
L2-Regularisierung und dieselbe Standardisierung ausschließlich auf den
19 Trainingsbeispielen. Bei vier gewann nur die Zentrale, bei drei nur
das Fort, bei zwölf blieb der Sieger gleich. Der übrige Spielverlauf
ist frei. Nur der positive prognostizierte Vorteil wechselt zur Zentrale.
Zusätzlich vergleichen wir beide festen Platzierungen und die Regeln
für ersten Einbau und ganzen Zug. Die Zugregel gewichtet beide
Zentralen, eine rechtzeitig finanzierte Agenda hinter ICE und den
verfügbaren Betrag nach den Reserven. Gleichstand belässt den Fortplan.

### Prüfung auf neuen Decks

Ivory Bastion und Universal Fast Advance liefern die Trainingsbeispiele.
Dr. Dreffs letzte Visite und die beiden Runner-Decks W1 und W2 fehlen im
Training. Die automatische Analyse ordnet Ivory Bastion und das Prüfdeck
der ICE-Verteidigung zu. Sie unterscheiden sich unter anderem beim Anteil
kurzer Agenden. Die Prognosen für das Prüfdeck sind vor Beginn der
vollständigen Prüfpartien festgeschrieben. Jedes Ergebnis stammt aus dem
tatsächlich gespielten Arm desselben Paars. Die Routen des Modells mit
Deckstrategie sind zusätzlich mit der KI bis zum Zugende durchgespielt
und über alle sieben Zustands-Hashes mit dem entsprechenden Arm verglichen.

| Verfahren | Corp-Siege aus 15 | W1 aus 8 | W2 aus 7 | Wechsel gegenüber Fort | Zusätzliche Siege / Niederlagen |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bisheriges Fort zuerst | 8 | 4 | 4 | 0 | 0 / 0 |
| Zentrale zuerst | 9 | 4 | 5 | 15 | 3 / 2 |
| Regel für den ersten Einbau | 8 | 4 | 4 | 0 | 0 / 0 |
| Modell für den ersten Einbau | 8 | 4 | 4 | 7 | 1 / 1 |
| Regel für den ganzen Zug | 9 | 4 | 5 | 11 | 3 / 2 |
| Modell für den ganzen Zug | 9 | 5 | 4 | 8 | 2 / 1 |
| Zugmodell mit Deckstrategie | 9 | 5 | 4 | 10 | 2 / 1 |

Das Deckprofil änderte gegenüber dem Zugmodell die Wahl in den
Prüffällen 24 und 30 zur Zentrale. Die Corp gewann dort jeweils auf
beiden Wegen. Eine nachträgliche Rechenprobe verändert bei gleichen
Folgen und unverändertem Modell nur die aktive Richtung von
ICE-Verteidigung zu geschützter Wertung. Genau dort kippt die Wahl
zum Fort. Die Vorteile liegen mit Beträgen unter 0,02 nahe null. Die
Rechenprobe liefert keine weiteren Trainingswerte.

**Entscheidung.** Die Metaebene kann komplette belegte Züge und den
eigenen Deckplan gemeinsam berücksichtigen. Mit zwei Trainingsdecks,
einem Prüfdeck und nur fünf geänderten Siegern im Prüfbestand ist
kein Vorteil gegenüber der einfachen Zentralenwahl nachgewiesen.
Die bisherige Corp bleibt aktiv. Für eine belastbare Aussage zur
Übertragbarkeit brauchen wir mehr verschiedene eigene Decks je
Spielweise, darunter freie Zusammenstellungen, und vollständig
zurückgehaltene Deckfamilien.

**Anlass für den Schutzvergleich.** Von 15 Prüfstarts
führten vier Fortlinien und zwei Zentralenlinien zu einer ausgelegten
Agenda. Bei fünf Credits Kasse und zehn bis 19 Credits vollem
Rez-Bedarf erreichte keine der sechs die Frist unter dieser Bedingung.
Im ersten Runner-Zug wurden für das ICE aber nur null bis zwei Credits
bezahlt. Die vier Agenden hinter ICE wurden im nächsten Corp-Zug
gewertet. Die beiden offen ausgelegten Agenden wurden im ersten
Runner-Zug gestohlen. In Fall 34 gewann trotzdem nur die
Zentralenlinie. Deshalb trennt der folgende Versuch die volle
Reserve vom Bedarf gegen die aus Corp-Sicht erreichbaren Angriffe.
Die später beobachteten Rez-Entscheidungen dienen nur zur Kontrolle.

### Nachweise und Reproduktion

Die Engine bestätigte 17.739 Befehle in 68 regulär beendeten Partien
einschließlich Zwischenzuständen, Ereignissen und Zufall. Die
Paarungen 1312 bis 1317 zählen pro Start eine Partie und bewahren die
zweite als Gegenprobe. Der Simulationsstand ist `d7b24d9f5`.
Eine unabhängige Gegenprobe auf `main` nach der Änderung der temporären
ICE-Begegnung in `95c9b0546` bestätigte die vier betroffenen
Verläufe 22R, 27A, 32R und 32A bei gleicher Eröffnungswahl. Alle
1.301 Zustands-Hashes und die Sieger blieben gleich. Diese Wiederholungen
zählen nicht als zusätzliche Lernbeispiele.

Der lokale Bericht liegt unter
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Zugfolgen.html`.
`<studie>` ist der vollständige Pfad zu
`data/local/learned-evaluation/corp-zugfolgen-20261215` im Hauptcheckout.
`Corporation-Zugfolgen.zip` trennt Eingaben, Deckprofile, Zielwerte und
Prüfgruppen. `Rez-Vergleich.json` und `Strategiewechsel.json` sind
nachträgliche Diagnosen. Für die Wiederholung sind auch die lokalen
Partien, Engine-Nachweise, Pilotdecks und Modellentscheidungen nötig.

```text
node --test scripts/corp-opening-study.test.mjs scripts/corp-strategy-training.test.mjs
node --import tsx scripts/corp-opening-study.mjs <studie> train --turns
node --import tsx scripts/corp-opening-study.mjs <studie> compare --turns
```

Der erste Aufruf der Trainingsfunktion friert die Modell- und
Prognoseprüfsummen vor den Prüfspielen ein. Am vorhandenen Bestand
verlangt er identische Daten. Der Vergleich prüft zusätzlich
`Modellwahl.json` aus dem lokalen Lauf von `modellwahl.cjs` gegen die
ersten sieben Zustände der gewählten Partie.

## Schutzbedarf im Runner-Zug

### Fragestellung und Verfahren

Welche ICE muss die Corporation sich gemeinsam leisten können, damit
der Runner mit seinen erkennbaren Mitteln möglichst wenige Punkte
erreicht? Wie verändert sich die Antwort, wenn die Corp Geld für
die Wertung zurücklegt? Der [Vertrag für den Simulator](corp-plan-contracts.md#gemeinsamer-schutzbedarf-im-simulator)
nutzt den vorhandenen Angriffsausblick für beide vollständigen
Eröffnungszüge. Die Sicht endet vor der ersten echten Runner-Aktion.
Öffentlich bekannte Programme, Klicks, finanzierbare Vorbereitung,
Run-Guthaben und mögliche wiederholte Zugriffe zählen. Die gegnerische
Hand, die Deckliste des Runners, spätere Zahlungen und der Spielausgang
bleiben aus der Prognose heraus. Ein rechnerisch möglicher Zugriff auf
sieben Punkte ist eine Obergrenze. Er sagt nichts darüber aus, ob der
Runner diese Punkte voraussichtlich findet.

Die deterministische Regel verrechnet bedingte Punktexposition,
möglichen Spielverlust und bis zu drei freie Credits. Sie vergleicht
den Vorrang der Verteidigung mit einer finanzierten Wertung, sofern
der Runner das Agendafort nach der Rechnung nicht erreicht und die
Klicks reichen. Bei gleichem Wert hat das Fort Vorrang.
Das [lineare Modell](../../../scripts/lib/corp-defense-model.mjs)
lernt auf denselben Aufgaben die Differenz Zentrale minus Fort.
Es kombiniert die sieben Merkmale des ersten Einbaus mit 16
Unterschieden der Zugfolgen. Dazu gehören die verfügbare Kasse, die
gemeinsame Reserve, die verbleibende Gefahr und die Wechselwirkung mit
den automatisch ermittelten Deckstärken für ICE, Fort und schnelle
Wertung. Das Deckprofil beschreibt Werkzeuge. Kennungen, Namen und
Hashes fehlen in den Lernmerkmalen. Dieselbe Aufbereitung
funktioniert für eigene Decks. Die neuen Versuche verwenden Katalogdecks.

### Durchführung und Gegenproben

- Unter 2.230 neuen Anfängen aus zwölf Paarungen höchstens 300 je
  Paarung sichten. Von bis zu 16 geeigneten Anfangsangeboten je
  Paarung die ersten fünf mit vollständig prüfbaren Zugfolgen verwenden.
  Beide Wege benötigen dieselbe ICE-Kopie und dieselbe Ausgangsstellung.
  Auf beiden Seiten spielen die regulären schweren Controller im
  Unlimited-Format bis sieben Punkte. Maintenance Window und der
  reservierte Abschlusstest bleiben außen vor.
- 109 Vorschauen lieferten 47 vollständige Paare. Die Ausschlüsse
  betreffen Nachzug (24), Installationspreis (16), Zufall (10),
  Operation (7), Rez-Preis (4) und Frist (1). Salazar Toll Road
  lieferte in 300 Anfängen kein geeignetes Paar. Die 27
  Trainingsstarts verteilen sich vor technischen Ausschlüssen auf
  sieben Corp-Decks. Vier weitere Corp-Decks liefern je fünf Prüfstarts.
  Ebenso getrennt sind vier Trainings- und zwei Prüfdecks des Runners.
- In Paarung 1323 gegen Ice Destruction Runner fehlte der Runner-KI
  in der ICE-Begegnung ein ausführbarer Plan. Start 20 auf dem
  Fortweg nach 194 Befehlen und Start 22 auf dem Zentralenweg nach
  270 Befehlen sind reproduzierbar abgebrochen. Die Diagnose
  `missing_plan_module_coverage` und der bestätigte Replay-Stand
  sind mit dem Manifest gebunden. Beide Paare bleiben ohne Zielwert
  und ohne Ersatz. Der Runner ist während der Serie unverändert.
- 25 Trainingspaare aus sieben Corp-Decks statt zuvor 19 aus zwei.
  Fünf Siege nur mit Fort, einer nur mit Zentrale, 19 gleiche Sieger.
  Alle Modelle wurden auf denselben 25 Beispielen neu angepasst,
  einschließlich der Skalierung und mit L2-Gewicht eins. Modell,
  Ausschlüsse und sämtliche Prognosen wurden vor den 40 Prüfpartien
  festgeschrieben. Alle 20 gewählten Eröffnungen stimmen im Simulator
  mit den ersten sieben Zuständen der entsprechenden Partie überein.

### Ergebnis der getrennten Prüfung

| Auswahl der ersten Aufgabe | Zentrale gewählt | Corp-Siege aus 20 |
| --- | ---: | ---: |
| Immer Wertungsfort | 0 | 17 |
| Immer Zentrale | 20 | 16 |
| Regel für den ersten Einbau | 0 | 17 |
| Modell für den ersten Einbau | 1 | 18 |
| Zugregel mit voller Reserve | 13 | 15 |
| Zugmodell mit voller Reserve | 3 | 17 |
| Zugmodell mit Deckstrategie und voller Reserve | 8 | 17 |
| Zugregel mit Schutzbedarf | 14 | 15 |
| Zugmodell mit Deckstrategie und Schutzbedarf | 8 | 17 |

Mit dem neuen Modell gewannen Dr. Dreffs letzte Visite drei, Neon
Escrow vier und Original Speed v1.0 sowie TRQ 10 – ASD / Corp War
je fünf ihrer fünf Prüfstarts. Der Austausch der Bedarfsrechnung im
Deckmodell ändert in den Starts 31, 32, 39 und 40 die Aufgabe. Alle
vier haben auf beiden Wegen denselben Sieger. Nur drei Prüfstarts
unterscheiden sich überhaupt beim Sieger.

- **28.** Bei der Zentralenwahl durchbricht der erst im Runner-Zug
  installierte Krash die Data Wall vor HQ. Bei Fortwahl stoppt dort
  Data Wall 2.0 denselben Angriff. Vorher ist der Breaker der Corp
  unbekannt. Die Null beim erkennbaren Zugriff garantiert keinen Schutz.
- **36.** Data Wall 2.0 und Quandary tauschen die Orte. In beiden
  Varianten bezahlt die Corp zwei Credits am Fort, verzichtet auf den
  Rez vor HQ, verliert dort eine Agenda und wertet die eigene für
  drei Credits. Nur die Zentralenwahl gewinnt am Ende. Dieser einzelne
  Fall erklärt den Vorsprung des einfachen Modells. Die beiden
  Schutzprofile sind gleich.
- **42.** Bei fünf Credits und sechs Credits voller Reserve bleiben
  nach zwei Credits für Schutz drei für die Wertung. Die Fortwahl
  schützt die Agenda, die Zentralenwahl lässt sie offen. Sie wird
  dort gestohlen. Die deterministische Regel zieht die geringere
  theoretische Obergrenze des Punktverlusts vor. Das Modell wählt
  das Fort.

### Kosten und Wertungsfrist

| Betrachtung | Züge | Alle ICE | Gemeinsamer Bedarf | Rez bezahlt | Mittlere absolute Abweichung voll / Bedarf |
| --- | ---: | ---: | ---: | ---: | ---: |
| Eröffnung im Training | 50 | 342 | 129 | 93 | 4,98 / 0,88 |
| Eröffnung in der Prüfung | 40 | 176 | 106 | 83 | 2,33 / 0,68 |
| Spätere Züge mit inaktivem ICE | 309 | 1.853 | 469 | 239 | 5,22 / 1,00 |
| Davon mit sichtbarem Icebreaker | 213 | 1.058 | 298 | 146 | 4,28 / 1,04 |

Die Geldbeträge sind Credits. Die Summe bei Vorrang der Verteidigung
misst eine gemeinsam finanzierbare Reserve. Die nächste tatsächliche
Zahlung hängt vom Angriff und der Reaktion der Corp ab. In drei der
90 ersten Runner-Züge zahlte sie mehr als die neue Reserve.
Eine höhere Übereinstimmung belegt keine optimale Wahl.

In 42 Verläufen lag die geplante Agenda am Zugende aus. 30-mal
reichte die geschützte Finanzierung rechnerisch, 29-mal wertete die
Corp im nächsten Zug. Neun dieser Fenster aus acht Starts wären unter
voller Reserve entfallen, darunter drei Verläufe der Prüfung. Alle
neun führten zur rechtzeitigen Wertung. In neun Eröffnungsverläufen
sank die Corp-Kasse auch außerhalb des Rez. In Start 11 verschob ein
Gebot von drei Credits für Fetch 4.0.1 die Wertung um einen Zug.

Beim ersten Einbau hat der Runner immer fünf Credits, vier Klicks und
kein sichtbares Programm. Daher zusätzlich bis zu zwölf spätere
Zugenden je Verlauf nach der Partie aus der jeweiligen Corp-Sicht
untersucht. Von 929 Beobachtungen waren 368 auswertbar, 309 mit
mindestens einem inaktiven ICE. 313 hatten keine bekannte Agenda in
HQ oder Fort, 146 keine vollständige Projektion auf den Runner-Zug,
56 überschritten den Umfang, 29 hatten keinen passenden Rez-Preis und
17 keine vollständige Schutzbewertung. Diese abhängigen Beobachtungen
dienen nur zur Kontrolle. Die native Gegenprobe mit demselben ICE
und einem sichtbaren Breaker belegt zusätzlich, dass der Runner
vor dem Run auch mit leerer Kasse Credits verdienen kann.

**Entscheidung.** Die reguläre Corp bleibt aktiv. Das neue Budget
erkennt mehr bezahlbare Wertungen. Die Prüfung belegt keinen
Spielstärkegewinn. Der anschließende Vergleich im laufenden Spiel
trennt Gebote und andere Abflüsse vom Rez. Die Planlücke der
Runner-Begegnung aus Paarung 1323 bleibt offen. Diese konkrete
Paarung wird in der folgenden Serie ausgespart.

### Nachweise und Reproduktion

Der Spielstand `b0458705a` liegt den 90 gewerteten Partien zugrunde.
Die unabhängige Engine-Wiederholung bestätigte 21.033 Befehle mit
Legalität, Zuständen, Ereignisprotokoll und Zufallsziehungen.
Paarungen 1318 bis 1328 bewahren pro Ursprung die Fortpartie und
die zugehörige Zentralengegenprobe. Lokaler Bericht unter
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Schutzbedarf.html`.
Im Ordner `data/local/learned-evaluation/corp-schutzbedarf-20261215`
enthält `Corporation-Schutzbedarf.zip` die getrennten Eingaben,
Ziele, Profile, die Zuordnung einschließlich Ausschlüssen, das Modell,
die Prognosen und Prüfsummen. Die vollständigen privaten Nachweise
bleiben im Studienordner.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-schutzbedarf-20261215'
node --import tsx scripts/corp-opening-study.mjs $studie train --defense
node --import tsx scripts/corp-opening-study.mjs $studie compare --defense
```

Der erste Aufruf bindet das Modell vor Vorliegen der Prüfpartien.
Bei einer vorhandenen Festlegung müssen die Inhalte übereinstimmen.
Der zweite Aufruf verlangt auch die tatsächliche Modellwahl und die
unabhängigen Engine-Nachweise. Die zusätzliche Diagnose im Recorder
meldet bei einem Fehllauf nur die Art und Position des Fehlers sowie
den Replay-Status. Der Lauf bleibt gesperrt.

## Aufgabenwahl im laufenden Spiel

### Bisherige Grenze und Versuchsaufbau

Im früheren Aufgabenversuch gab es im untersuchten Hauptbestand nach
der Eröffnung 422 freie Zweiervergleiche Wirtschaft gegen Wertung
und 285 Verteidigung gegen Wirtschaft. Kein Vergleich enthielt
gleichzeitig Verteidigung und Wertung. Der [neue Versuch](corp-plan-contracts.md#freie-aufgaben-im-laufenden-spiel)
öffnet im Simulator die Konkurrenz innerhalb P4 bis P6 bei identischen
Verpflichtungen. Nur ausführbare Aufgaben aus der bestehenden
Zugplanung mit anderen ersten Befehlen dürfen die bisherige Wahl
ablösen. Sind nur zwei verfügbar, bleibt es ein Zweiervergleich.
P1 bis P3, geschützte Wertungen und laufende Bindungen bleiben zu.

In einer nativen Gegenprobe für Rent to Own War Engine bieten sich
nach dem ersten Runner-Zug beim zweiten Klick drei Wege an. Die
Verteidigung will nach Material ziehen, die Wirtschaft einen Credit
nehmen und das Wertungsmodul eine Agenda installieren. Jede der
drei Wahlen führt über den dazugehörigen Plan zu einem anderen
Befehl. Die neutrale Bewertung erhält die ursprüngliche Folge. Der
nächste Klick auf dem Referenzweg hat wieder zwei Angebote mit
auswertbarem Ausblick auf den Runner-Zug.

Die Engine liefert den Ausblick über zwei verschiedene Verträge
für den Einbau einer Agenda und für andere aktuelle Aktionen. Bei
offenen Folgeklicks wird die bereits belegte Zugplanung genutzt.
Die gesonderte Schutzrechnung greift erst bei einer belegten letzten
Aktion und bekannter Agenda. Sie erfasst die gemeinsame Reserve
für erkennbare Zugriffe. Ein fehlender Ausblick bleibt ausdrücklich
unbekannt. Auch das tatsächliche Gebot der Corp im nächsten Run
steht vorab nicht fest.

**Korrektur am Gegnerbild.** In einer Kontrollpartie war vor
Aktion 40 ein Programm mit dem Untertyp `icebreaker` öffentlich
sichtbar. Die bisherige Schätzung zählte nur Fracter, Decoder und
Killer. Das [Gegnermodell](../../../packages/ai/src/belief-state.ts)
zählt jetzt bekannte Programme mit dem allgemeinen oder einem
spezifischen Untertyp genau einmal. Das korrigiert auch den daraus
abgeleiteten Druck auf Außenforts. Beide technischen Vorläufe mit
unvollständiger Projektion beziehungsweise Zählung blieben ohne
Lernwerte. Alle Seeds wurden für die endgültige Serie neu gestartet.

### Training und durchgehende Prüfung

- 96 neue Entwicklungsstarts mit acht Corp-Decks gegen vier Runner-Decks.
  Ein neutraler Durchlauf pro Start. Bei freier Konkurrenz eine einzige
  andere Aufgabe ab derselben Stellung spielen. Danach planen beide
  Seiten wieder frei. Vorrang bei der Stichprobe haben drei verfügbare
  Aufgaben, der direkte Konflikt Wertung gegen Verteidigung, sichtbare
  Icebreaker und der letzte Klick. Gleichstände entscheidet die vorab
  festgelegte Reihenfolge aus Seed, Stelle und Alternative.
- Das [lineare Modell](../../../scripts/lib/corp-midgame-model.mjs)
  bewertet jedes Angebot mit derselben Funktion. Es lernt die
  Differenz der Corp-Siege aus den Unterschieden der Merkmale. Die
  symmetrische Darstellung erhält jeden Spielursprung mit gleichem
  Gewicht. Sie verdoppelt die Zahl der Beobachtungen nicht. Die
  Skalierung erfolgt allein im Training, das L2-Gewicht beträgt eins.
  Der Modellwert ist keine Gewinnwahrscheinlichkeit.
- Erfasst werden verfügbare Mittel, Klicks, geschützte Beträge,
  Wertungsfortschritt, zugesichertes Einkommen, die Eignung des
  eigenen Decks, vorhandenes Material, die aktive Strategie sowie
  sichtbare Programme, Mittel und Angriffsdruck des Runners. Bei
  belegtem Ausblick kommen erreichbare Punkte, Spielgefahr, Reserve
  und Zugriff auf das Fort hinzu. Kennungen, Rangfolge und spätere
  Ereignisse gehören nicht zu den Merkmalen.
- 40 weitere Starts mit vier getrennten Corp- und zwei getrennten
  Runner-Decks. Auf jedem Start spielen die neutrale Referenz und das
  vorher festgelegte Modell bis zum Ende. Das Modell entscheidet bei
  jeder zugelassenen Konkurrenz erneut. Der erste Wechsel muss bis
  unmittelbar vor der Aktion dieselben Befehle und dieselbe
  Entscheidungssituation haben. Jede spätere Modellwahl wird an den
  tatsächlich erreichten Angeboten nachgerechnet. Bleibt die Auswahl
  unverändert, muss der gesamte Verlauf übereinstimmen. Auch solche Starts zählen.
- Unlimited bis sieben Punkte, Hard gegen Hard. Keine Karten aus
  Maintenance Window. Unveränderte Runner-Strategie. Die bekannte
  Problemkombination aus Paarung 1323 ist ausgespart. Die für den
  abschließenden Test reservierten Deckfamilien bleiben unangetastet.

### Was die 88 Trainingspaare zeigen

Die 96 Referenzpartien liefern 669 freie Entscheidungen. Davon betreffen
430 Wirtschaft und Wertung, 193 Verteidigung und Wirtschaft, zwölf nur
Verteidigung und Wertung. An 34 Stellen stehen alle drei Aufgaben zur
Wahl. 458 Stellen haben mindestens einen sichtbaren Icebreaker, 114
mindestens einen vollständig belegten Ausblick. Acht Starts liefern
keine Konkurrenz. Auf 13 der 88 übrigen Starts wird ein Paar aus drei
Angeboten gespielt. Der dritte Weg erhält keinen Zielwert.

| Aufgaben der gespielten Wege | Paare | Nur bisherige Wahl gewinnt | Nur Alternative gewinnt | Gleicher Sieger |
| --- | ---: | ---: | ---: | ---: |
| Wertung und Wirtschaft | 50 | 3 | 3 | 44 |
| Verteidigung und Wirtschaft | 20 | 2 | 0 | 18 |
| Verteidigung und Wertung | 18 | 5 | 1 | 12 |
| Gesamt | 88 | 10 | 4 | 74 |

Der Sieger allein unterscheidet nur 14 Wegpaare. Eine zusätzliche
Auswertung zählt die gewerteten und gestohlenen Agenden ab der
Abzweigung bis zum Ende des nächsten Corp-Zugs oder bis zum früheren
Spielende. Diese beiden Anzahlen unterscheiden sich bei 16 der 74 Paare
mit gleichem Sieger und bei vier der 14 mit anderem Sieger. In Start 5
der Paarung 1335 wertet die Corp dieselbe Agenda nach sofortigem Einbau
im dritten eigenen Zug, nach dem Ziehen für die Verteidigung erst im
fünften. Sie gewinnt beide Spiele mit 7 zu 4 beziehungsweise 7 zu 1.
Die spätere Wertung allein lässt also noch keinen Schluss auf die
Qualität des Plans zu. Die Zwischenstände dienen hier nur der Diagnose.

### Kartenwissen und Zusatzversuch

Die [KI-Hinweise](../../../packages/ai/src/ai-hints.ts) fließen bereits
in die automatische Deckanalyse, die verfügbaren Werkzeuge und die
Angebote der Planmodule ein. Alle 130 verschiedenen Corp-Karten der
zwölf Decks mit zusammen 578 Exemplaren haben geprüfte Einträge. 119
haben Funktionshinweise, 110 Planrollen und 51 Strategieanker. Diese
Mengen überlappen sich. Die Engine liefert die legalen Aktionen und
deren Kosten. Ein ICE mit der Funktion Run-Ende garantiert noch keinen
Stopp gegen die sichtbaren Programme des Runners.

Der vor der Prüfung geplante [Zusatzversuch](../../../scripts/lib/corp-midgame-hints.mjs)
ergänzt die 25 Merkmale um zwei Anteile pro Aufgabe aus der eigenen
Deckliste. Pro Funktion zählt jedes Exemplar genau einmal, auch wenn
mehrere Hinweise passen.

| Aufgabe | Merkmale |
| --- | --- |
| Verteidigung | ICE mit Run-Ende, ICE mit Zusatzkosten für den Runner |
| Wertung | Beschleunigung der Wertung, Planrolle für sofortige oder nächste Wertung |
| Wirtschaft | kurzfristiger Creditgewinn, installierte Einkommensquellen |

Beide Modelle lernen aus denselben 88 Paaren. Die Zusatzvariante wurde
vor ihren eigenen Spielen festgeschrieben. Sie misst den Mehrwert der
sechs Deckanteile gegenüber dem bestehenden Kartenwissen. Sie isoliert
weder einzelne Schlüsselwörter noch die Wirkung konkreter Karten auf
der Hand. Bei den vier Prüfdecks ist beispielsweise der Anteil für
Zusatzkosten nach den beiden ausgewählten Funktionshinweisen durchweg
null. Aus diesem Versuch lässt sich ihr Nutzen für solche ICE kaum
abschätzen.

### Von der Kartenfähigkeit zur Deckstrategie

Die Wirksamkeit einer Kartenrolle ist an drei Stellen getrennt zu
prüfen. Zuerst wird die Fähigkeit der Karte mit ihren Voraussetzungen,
Kosten und möglichen Zielen den [wirksamen KI-Hinweisen](../../../packages/ai/src/catalog-ai-hint-authority.ts)
gegenübergestellt. Dann ist nachzuvollziehen, wie die
[Deckanalyse](../../../packages/ai/src/deck-doctrine-strategy.ts)
und das [Inventar](../../../packages/ai/src/simulation/corp-deck-tools.ts)
daraus eine Strategie und passende Werkzeuge ableiten. Schließlich muss
am konkreten Planangebot sichtbar sein, ob das Werkzeug jetzt verfügbar
und bezahlbar ist und welche andere Verwendung dafür entfällt.

Die folgenden Stichproben aus den zwölf Decks beziehen sich auf den
damaligen Zusatzversuch vor der Revision des Deckprofils.

- **Overtime Incentives** gewährt zwei Aktionen. Die Planrolle
  `corp_action_burst`, die Zuordnung `extra_action_burst` zur schnellen
  Wertung und das Werkzeug `extraActions` sind vorhanden. Der zusätzliche
  Deckanteil für schnelle Wertung fragt nur das Funktionssignal
  `score.fast_advance_support` ab und erfasst diese Hilfe nicht.
- **Vapor Ops** bietet Geld gegen einen Fortschrittsmarker oder
  die Übertragung von Markern auf eine andere Karte. Die Hinweise
  nennen beide Funktionen. Das Inventar erkennt `counterIncome` und
  `transfer`. Der Deckanteil kann beide Möglichkeiten beschreiben,
  der Plan muss jeden ausgegebenen Marker von der übertragbaren Menge
  abziehen.
- **BBS Whispering Campaign** hat einen endlichen Vorrat, dessen
  Entnahme Aktionen kostet. Der Bezug zur installierten Wirtschaft
  ist vorhanden. Der Anteil solcher Karten am Deck sagt weder die
  verbleibende Auszahlung noch die dafür nötigen Klicks voraus.

#### Revision der Corp-Kartenrollen und der Deckanalyse

Der Abgleich mit den strukturierten Kartenfähigkeiten erfasst alle 349
Corp-Karten der stabilen Sets. 187 gehören zum Originalset, 77 zu Proteus,
27 zu Classic, 10 zu Chrysalid Matrix und 48 zu Repeat Intrusion Patterns.
Maintenance Window und Testkarten bleiben außerhalb der Auswertung.
Im Vergleich zu `fdf15cb03b` ändern sich 242 Hinweise. 173 Karten
erhalten geänderte Rollen, 129 geänderte Funktionssignale. Beide Gruppen
überschneiden sich. Vorher hatten 78 Karten eine leere Rollenliste und 21
Agenden keine Agenda-Rolle. Jetzt trägt jede Karte ihren tatsächlichen
Typ. Tycho Extension hat als einzige Karte kein eigenes Funktionssignal.
Ihre Wertung ist über die Agenda- und Punkterolle belegt.

Das [Deckprofil und das Inventar](corp-plan-contracts.md) unterscheiden
mit Revision 4 unter anderem Nettoaktionen und Erstattungen, Einnahmen
und eigenes Guthaben sowie Voraussetzungen für Agendarabatte. Die
Kombination aus Quelle und Ziel zählt. Research Bunker kann eine
Research-Agenda im selben Fort unterstützen. Synthetic Intelligence
behält trotzdem die Installationsfrist. Eine zweite Gegenprobe im
Checkpoint 978d enthält Artificial Security Directors, aber keine
Black-Ops-Agenda. Dort trägt die Ermäßigung keine schnelle Wertung.

Bei identischen Listen der 64 stabilen Corp-Standarddecks ändern sich
59 Teilprofile und bei 55 Decks die Strategiewerte. 19 Decks erhalten
eine andere Auswahl an Hauptstrategien, drei weitere eine andere
Reihenfolge. 63 Decks erhalten mindestens eine Hauptstrategie.
Bei „TRQ 23 – Golden Loop – Corporate Negotiating Center“ passen die
Untertypen der drei Agenden wechselseitig zu ihren Ermäßigungen. In acht
Decks rückt die gestaffelte ICE-Verteidigung auf den ersten Rang. Im
Spielvergleich ist zu prüfen, ob diese Decks günstige Wertungsfenster
verpassen. Rent-to-Own in der Grundfassung bleibt wegen
`low_rez_economy` ohne Hauptstrategie. Aufgeschobene Rez-Kosten ersetzen
kein Einkommen. Die Auswertung pro Karte und Deck liegt lokal unter
`docs/Berichte/2026-12-15_NETGRID-KI-Kartenrollen-Corporation.html`.

Der Vergleich misst die Deckanalyse. Die folgenden Partieergebnisse
gehören zur früheren Auswertung. Für eine Aussage über Spielstärke den
neuen Stand auf identischen Starts gegen den bisherigen spielen und
getrennt ausweisen, welche Planangebote sich ändern. Die nächste
Trainingsserie ermittelt die Merkmale aus dem neuen Stand. Eine
Gegenprobe muss bei gleicher Liste das verfügbare Werkzeug, die fehlende
Voraussetzung und konkurrierende Verwendungen trennen. Die bisherige
Serie und ihre trainierten Modelle behalten ihre ursprüngliche Bindung.

### Ergebnisse auf vier getrennten Corp-Decks

| Corp-Deck | Bisherige Wahl | Grundmodell | Mit zusätzlichen Kartenrollen |
| --- | ---: | ---: | ---: |
| Dr. Dreffs letzte Visite | 7 | 7 | 5 |
| Neon Escrow | 7 | 7 | 7 |
| Original Speed v1.0 | 1 | 2 | 2 |
| TRQ 10 – ASD / Corp War – Yves Savonet | 9 | 9 | 9 |
| **Siege aus 40 Starts** | **24** | **25** | **23** |

Jede Zeile umfasst zehn Starts. Das Grundmodell wechselt in 26 von
40 Partien mindestens einmal die Aufgabe. Es gewinnt neu in den Starts
93 und 95 und verliert dafür Start 57. Bei 37 Starts bleibt der Sieger
gleich. Die drei unterschiedlichen Sieger reichen für eine Aussage
über einen allgemeinen Spielstärkegewinn nicht aus.

Die Referenz trifft 339 freie Entscheidungen, das Grundmodell auf
seinem eigenen Weg 389. Von dessen 135 Abweichungen gegenüber der
bisherigen Wahl an derselben Stelle führen 108 zur Wirtschaft, 16 zur
Wertung und elf zur Verteidigung. In 106 Fällen nimmt die Corp für
die Wirtschaft einen Credit. Bei 104 davon wäre die bereits gedeckte
Creditreserve auch mit der vom Planer vorgeschlagenen Folge gewahrt
geblieben. 23 dieser Geldaktionen verdrängen eine Weiterentwicklung.
Die Rechnung berücksichtigt die dokumentierten Reserven der Strategie
und des Angebots. Späterer Geldbedarf kann darüber hinausgehen.

**Start 57.** Im siebten und achten eigenen Zug nimmt die Corp sechs
Credits, obwohl sie die Agenda hätte weiterentwickeln können. Vor dem
ersten der sechs Klicks hat sie elf Credits. Die angebotene Folge
kostet drei und lässt acht übrig. Fünf sind reserviert. Die Referenz
gewinnt 7 zu 0. Das Grundmodell verliert 0 zu 9. Die Partie enthält
19 abweichende Entscheidungen. Der Einfluss einer einzelnen davon
ist damit offen.

**Kartenrollen.** Das zweite Modell entscheidet in 30 der 389
nachgerechneten Stellungen des Grundmodells anders. 18-mal bevorzugt
es dort die Wertung gegenüber der Wirtschaft. Beim tatsächlichen
Spielen trennen sich die Wege in 16 der 40 Starts. Zwei Siege gehen
verloren, keiner kommt hinzu. Beide Verluste betreffen dasselbe Deck.
In Start 81 hat die Corp im fünften eigenen Zug neun Credits und zwei
Klicks. Zur Wahl stehen eine Installation für die Verteidigung, die
Weiterentwicklung einer Agenda und eine Wirtschaftsoperation.
Das Grundmodell entwickelt weiter und gewinnt 7 zu 2. Das Modell mit
Kartenrollen wählt die Operation und verliert 5 zu 9.

Auf seinen eigenen Wegen erreicht das Zusatzmodell 516 freie Stellen.
Es nimmt 205-mal statt des bisherigen Plans einen Credit für die
Wirtschaft, davon 195-mal bei gedeckter Reserve. 124-mal verdrängt
es dabei eine Weiterentwicklung. Davon entfallen 108 allein auf die
Starts 81, 93 und 117 mit Dr. Dreffs letzte Visite. Deshalb sind
einzelne Klicks auf einem abweichenden Spielweg keine unabhängigen
Beobachtungen über den Nutzen der Kartenhinweise.

**Folgekosten.** Bei 62 Entscheidungen des Grundmodells mit belegtem
Ausblick für die gewählte Aktion und anschließendem Runner-Zug
stehen 110 Credits Schutzreserve 54 beobachteten Credits für ICE-Rez
gegenüber. Über sämtliche Runner-Züge der 40 Prüfpartien sind es 496
Credits für ICE-Rez, keine beobachteten Abflüsse durch Gebote und
19 weitere Credits. Die Messung erfasst sinkende Kassenstände je
Befehl. Die Reserve deckt mögliche Angriffe ab, die der Runner nicht
alle spielen muss.

**Entscheidung und nächster Versuch.** Der reguläre Betrieb behält
den bisherigen Planer. Die Korrektur der sichtbaren Icebreaker gilt
für das gemeinsame Gegnerbild. Die Modelle bleiben auf den Simulator
beschränkt. Als Nächstes sollen die Kartenfunktionen für die konkret
verfügbaren Werkzeuge ausgewertet werden. Welche Aktion finanziert der
nächste Credit, welchen Zugriff verhindert dieses ICE gegen das sichtbare
Rig und wie verändert sich die früheste Wertung durch den Aufschub?
Gepaarte Fortsetzungen sollen neben dem Sieger auch die tatsächliche
Frist, den Schutz und verlorene Wertungsgelegenheiten erfassen. Eine
neue Prüfung muss wieder ganze Partien auf getrennten Starts spielen.
Die Häufung von Geldaktionen trotz gedeckter Reserve ist dabei eine
eigene Prüfgröße.

### Nachweise und Reproduktion

Die unabhängige Engine-Wiederholung bestätigte am Stand `d45e5d9b1`
76.560 Befehle in 304 regulär beendeten Verläufen aus 136 Starts.
184 Verläufe gehören zum Training, 120 zur Prüfung. Es gab in der
endgültigen Serie keine technischen Ausschlüsse.
Paarungen 1331 bis 1342 sind unter `corp-spielverlauf-20261215`
registriert. Der lokale Bericht
`docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Spielverlauf.html`
zeigt auch die zwölf Paarungen und die einzelnen Starts. Im Ordner
`data/local/learned-evaluation/corp-spielverlauf-20261215-c` liegen
`Corporation-Spielverlauf.zip` mit getrennten Eingaben, Zielen, Gruppen,
beiden Modellen, Auswertungen und Prüfsummen sowie die vollständigen
privaten Nachweise. Die beiden älteren Versuchsordner ohne Suffix und
mit Suffix `-b` gehören nicht zum Datensatz.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-spielverlauf-20261215-c'
node scripts/corp-midgame-study.mjs $studie train
node scripts/corp-midgame-study.mjs $studie compare
```

Der [Studienlauf](../../../scripts/corp-midgame-study.mjs) prüft
vorhandene Dateien auf Übereinstimmung. Die erste Festlegung setzt
einen Stand ohne Prüfspiele voraus. Der Vergleich verlangt die
Wiederholungen der Engine und prüft die tatsächliche Wahl einschließlich
Plan und erstem Befehl für jeden freien Vergleich. Der lokale Zusatzlauf
verwendet `rollen.cjs prepare` für die Deckanteile und `rollen.cjs train`
für das zweite Modell. Nach den Spielen mit `hinweise.cjs` folgen die
unabhängige Wiederholung mit `rollenengine.cjs`, `rollen.cjs compare` und
der Stellungsvergleich mit `vergleich-stellungen.mjs`. Diese Hilfen sind
an den Simulationsstand und die ursprünglichen Dateien gebunden. Ihre
Ausgaben werden einmalig im jeweiligen Studienverzeichnis erzeugt.

## Kartenfähigkeiten in der laufenden Aufgabenwahl

**Entscheidung vom 16. Dezember 2026.** Der reguläre Zugplaner bleibt
aktiv. Die [Aufgabenwahl mit Kartenfähigkeiten](corp-plan-contracts.md#kartenfähigkeiten-in-der-aufgabenwahl)
bleibt ein Versuch im Simulator. Auf denselben 40 Prüfstarts gewinnt die
bisherige Corp 32 Partien. Mit den zusätzlichen Merkmalen verbessert sich
das lineare Modell gegenüber dem gleich trainierten Grundmodell von 22
auf 25 Siege. Bei vier Paarungen reicht das für eine allgemeine Aussage
über die Spielstärke nicht aus.

### Was im Spiel ausgewertet wird

Der Abgleich der fünf stabilen Sets umfasst 349 Corp-Karten. Nur Tycho
Extension ohne Zusatzfähigkeit hat kein besonderes Funktionssignal.
Sechs weitere Signale beschreiben sieben Agenden. Beispielsweise verliert
Corporate Retreat ihre wiederholbare Auszahlung nach Installation oder
Rezzen. Priority Requisition braucht ungerezztes ICE, Ice Transmutation
hingegen gerezztes. Beide Fälle brauchen unterschiedliche Vorbereitungen.
Die zwölf Corp-Listen dieses Versuchs decken fünf der sieben Karten ab.
Encryption Breakthrough und Ice Transmutation fehlen.

Die automatische Analyse verbindet Quelle, Partner und Stückzahlen auch
für selbst erstellte Decks. Sie erkennt 231 mögliche Verbindungen in elf
von zwölf Listen, über elf von zwölf unterstützten Arten. Die Angabe
zählt gerichtete Beziehungen je Deck und Art. Derselbe Partner kann zu
mehreren Quellen passen. Ob eine Kombination vorliegt und welche Kosten
noch zu zahlen sind, entscheidet sich erst im aktuellen Angebot.

Von 876 freien Aufgabenvergleichen auf den bisherigen Spielwegen zeigen
32 mindestens eine vorbereitete Kombination. Keine sofort gebundene
Kombination und keine kuratierte Transferpräferenz erreicht dort die
Auswahl. Die Spezialpräferenz für Panzer Division ist durch gezielte
Prüfungen belegt. Ihre Spielstärke bleibt offen. Eine Folgeaktion innerhalb
eines gebundenen Plans zählt hier nicht als neue freie Strategiewahl.

**Syds ICE-Pfandhaus.** In den zwölf Referenzpartien war die Installation
von Syd Meyer Superstores in 89 Corp-Zügen legal. In neun Partien gab es
insgesamt 32 Züge mit legaler Installation und freier Aufgabenwahl im
selben Fenster. Kein Angebot enthielt diese Installation. Die einzige
Installation erfolgte außerhalb der freien Auswahl. In den folgenden
Hauptaktionsfenstern stand keine Verkaufsaktion bereit. Die bestehende
Verteidigungsprüfung für den Verkauf eines gerezzten ICE behält ihre
Aufgabe. Aus einer möglichen späteren Verwertung folgen keine verfügbaren
Credits im aktuellen Zug.

**Welches Modul filtert Syd?** Im [Wirtschaftsmodul](../../../packages/ai/src/corp/economy/economy-signals.ts)
wird die Vorbereitung einer laufenden Einnahmequelle geprüft.
Syd trägt `find_economy` und `economy.own_rezzed_ice_liquidation`.
Sie bietet weder eine gewöhnliche Einnahmekampagne noch eine Auszahlung
ohne zusätzlichen Materialverbrauch. Auch die spezielle
[Installationskalkulation](../../../packages/engine/src/game/view/visible-root-rez-preparation-quote.ts)
für normale Einkommenskarten erfasst diesen Verkauf nicht. Das bloße
Ergänzen der Rolle `remote_asset_economy` liefert deshalb weder
eine passende Rechnung noch eine passende Aktionsfolge.
Die [Finanzierung](../../../packages/ai/src/corp/economy/economy-routes.ts)
prüft den eigentlichen Verkauf erst bei einer ausführbaren Aktion
für einen konkreten übergeordneten Bedarf.

Die 32 Züge enthalten 42 freie Entscheidungen und 89 legale
Installationsvarianten über alle Quellen und Ziele. In 38 Entscheidungen
gibt es bereits ein anderes Wirtschaftsangebot. In 39 ist ICE gerezzt,
in 26 gibt es ein gerezztes ICE an einem Fort mit mindestens einer
weiteren ICE-Schicht. 16-mal liegt zugleich mit gerezztem ICE auch
Reclamation Project in HQ. Diese Zahlen überschneiden sich. Eine zweite
Schicht garantiert keinen ausreichenden Restschutz.

Für 65 Varianten, darunter alle 51 Installationen an einem neuen Fort, ist
weder eine offene Wirtschaftslinie noch ein anderer passender Plan
zuständig. Der [Entscheidungsnachweis](../../../packages/ai/src/plans/corp-action-disposition-contributors.ts)
ordnet sie der Handverwaltung mit
`corp_card_action_has_no_exact_parent_need` zu. Bei 24 weiteren
Varianten schützt die [Handverwaltung](../../../packages/ai/src/corp/hand-management/hand-overflow.ts)
ein reserviertes Wertungsfort. Das ist keine pauschale Ablehnung der
Karte durch den Wertungsplan. Die einzige tatsächlich ausgeführte
Installation in Start 20 löst einen Überhang in HQ.

Eine zweite, davon getrennte Verengung betrifft die
[Aufgabenwahl](../../../packages/ai/src/plans/corp-strategy-choice.ts).
Sie lässt im laufenden Spiel nur die erste geeignete Linie je Aufgabe
durch. In 292 von 876 freien Referenzentscheidungen entfallen dadurch
435 weitere Anfänge mit `same_task`. Die Zahl umfasst auch ähnliche
Linien. Sie ist keine Schätzung der entgangenen Siege. Die Filterung
erfolgt vor dem Vergleich der Kartenfähigkeiten.

**Ziel für den nächsten Versuch.** Das Fachmodul soll belegte, strategisch
unterschiedliche Anfänge pro Aufgabe liefern. Eine sofortige Auszahlung,
ein verlässlicher späterer Ertrag und eine Verwertung unter Verlust eines
Schutzes unterscheiden sich bei Zeit, Kosten, Voraussetzungen und Folgen.
Die Metaebene soll sie anhand derselben Ausgangslage mit Verteidigung
und Wertung vergleichen. Bleiben Ziel, Folgekosten und Wirkung gleich,
kann das Fachmodul gleichwertige Ausführungen zusammenfassen. Regelprüfung,
nachgewiesene Verpflichtungen und Ausführung der gewählten Bindung bleiben
erhalten. Bei Syd muss der Vergleich neue Forts und reservierte Wertungsforts
auseinanderhalten. Ein ICE-Verkauf erfordert die [Restschutzprüfung](../../../packages/ai/src/corp/defense/corp-ice-liquidation.ts).
Ein nur möglicher Verkauf darf die aktuelle Finanzierung nicht decken.
Die lokale Diagnose führen `Syd-Planwege.json`, `Syd-Werkzeuge.json`
und `Angebotsfilter.json`. Die Verteilung je Partie steht im lokalen
Ergänzungsbericht `docs/Berichte/2026-12-16_NETGRID-Syd-Planangebote.md`.

### Training und Gegenproben

Alle neuen Spiele verwenden Unlimited, sieben Agendapunkte und die
schwere reguläre KI beider Seiten. Maintenance Window ist ausgeschlossen.
Das Training umfasst acht Corp- und vier Runner-Listen. In der Prüfung
spielen vier andere Corp- gegen zwei andere Runner-Listen. Die Gruppen
enthalten 108 bzw. 57 verschiedene Corp-Karten, davon 38 in beiden.
Die Prüfung misst den Transfer auf neue Listen und Starts.

Vor dem Training wurden die 40 früheren Referenzpartien aus `d45e5d9b1`
mit dem integrierten Stand `5418cc1f53` wiederholt. Beide Fassungen
gewinnen dieselben 24 Partien. 37 Endzustände sind identisch. Bei den
anderen drei beginnt die Abweichung mit einer Auswahl der Corp.
Weitere integrierte Änderungen verhindern eine eindeutige Zuordnung
zur vorherigen Rollenrevision. Diese Wiederholungen bleiben separat.

Von 96 neuen Entwicklungsstarts endeten 95 Referenzpartien regulär.
Start 127 brach bei Vortex in Version 365 ab. Der Runner hatte die
legalen Aktionen `pump_breaker` und `continue_run`. Seine Planmodule
meldeten `missing_plan_module_coverage` bei `run.encounter_ice`.
Der Abbruch ist reproduziert und ohne Ersatz, Gewinner oder Trainingswert
ausgeschlossen. Weitere 18 Starts hatten keinen geeigneten Vergleich.

Die 77 Trainingspaare vergleichen jeweils eine abweichende Entscheidung
aus derselben Stellung mit dem bisherigen Weg. Beide Seiten spielen
danach frei weiter. 39 Paare unterscheiden sich in den Fähigkeitsmerkmalen.
Die Gegenwahl bringt sechs Siege hinzu und verliert vier, 67 Sieger bleiben
gleich. Bei den 39 Kontrasten sind es jeweils drei gewonnene und verlorene
Partien. Die spiegelbildliche Kodierung der Angebote belässt es bei
77 unabhängigen Ursprüngen. Beide linearen Modelle wurden vor dem ersten
Prüfstart mit gleicher Regularisierung auf denselben Paaren festgelegt.

| Corp-Deck, je zehn Starts | Bisher | Regel ohne Zusatz | Regel mit Zusatz | Modell 25 | Modell 45 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dr. Dreffs letzte Visite | 9 | 9 | 9 | 5 | 4 |
| Neon Escrow | 9 | 9 | 9 | 6 | 7 |
| Original Speed v1.0 | 4 | 4 | 4 | 2 | 5 |
| TRQ 10 – ASD / Corp War – Yves Savonet | 10 | 9 | 9 | 9 | 9 |
| **Corp-Siege** | **32** | **31** | **31** | **22** | **25** |

Die deterministische Bewertung wählt in 28 Starts einen anderen Verlauf
als der bisherige Planer. Ein Sieg kommt hinzu, zwei gehen verloren.
Bei 39 von 365 freien Entscheidungen verändert der Fähigkeitsbeitrag
mindestens einen Wert. Nur zweimal ändert er die Wahl gegenüber derselben
Regel ohne diesen Beitrag. In Start 21 verdrängt eine Data Wall die erst
später zahlende BBS Whispering Campaign. In Start 33 erhält Shock.r
durch das folgende ICE den Vorzug vor der Auszahlung. Die Corp gewinnt
beide Starts mit beiden Varianten. In Start 33 stiehlt der Runner nach der
Installation eine Agenda. Das Vorhandensein einer Kombination belegt
keine ausreichende Verteidigung.

Das Modell mit 45 Merkmalen verändert gegenüber der bisherigen Wahl
37 Verläufe, gewinnt drei Partien hinzu und verliert zehn. Gegenüber dem
Modell mit 25 Merkmalen trennen sich die Wege in 20 Starts. Fünf Siege
kommen hinzu, zwei gehen verloren. Die Differenz von 7,5 Prozentpunkten
hat ein exploratives 95-%-Intervall von −10 bis +27,5 Prozentpunkten
aus 10.000 gepaarten Ziehungen von Paarungen und darin von Starts.
Identische Wege sind über alle Entscheidungen geprüft und nur einmal
als gespielte Partie gezählt. Bei abweichender Wahl wurde die jeweilige
Gegenpartie vom Beginn an gespielt.

### Wo der nächste Versuch ansetzen soll

In 34 Prüfstarts wechselt das erweiterte Modell trotz gedeckter Reserve
mindestens einmal von der vorgeschlagenen Aktion auf einen Geldklick.
Insgesamt passiert das 756-mal in 1.090 freien Vergleichen, beim
Grundmodell 791-mal in 1.102. Lange Wege enthalten viele Wiederholungen.
Diese Zahlen sind keine unabhängigen Beispiele. Die bisherige Corp
wertet 129 Agenden und verliert 62 an den Runner. Mit dem erweiterten
Modell sind es 110 Wertungen und 82 Diebstähle.

Die nächste Gegenprobe soll den Nutzen des zusätzlichen Credits an die
konkrete Folgeaktion, ihre Kosten und die früheste erreichbare Wertung
binden. Für seltene Kombinationen soll zunächst gemessen werden, wo eine
legale Vorbereitung vor der Angebotsauswahl verschwindet. Ein geeigneter
erster Fall ist die Installation von Syd. Für die spätere Verwendung des
ICE sind der Restschutz und die Kosten einer Wiederbeschaffung nötig.
Die Ausführung und rechtliche Prüfung bleiben bei Planmodulen und Engine.

### Daten und Reproduktion

Der Versuchsstand `781fb7a181` umfasst 172 reguläre Trainingsverläufe
und 142 reguläre Prüfverläufe. Die unabhängige Engine-Wiederholung
bestätigte 85.366 Befehle in 314 Verläufen. Beim zusätzlichen Rechenlauf
von Start 107 des Grundmodells verhinderte der Schreibschutz ein
Überschreiben. Der geprüfte Verlauf mit 615 Befehlen zählt genau einmal.

Für Archive enthält `root` die abgelegten Karten. Installierte Karten am
Archiv stehen in `archivesInstalledRoot`. Die erste Diagnose von Syd
zählte abgelegte Karten als installiert. Maßgeblich ist
`Pfandhaus-Angebote.json`. Die Korrektur der Partnerprüfung wurde über
alle 6.426 ausgewerteten Angebote des Versuchs nachgerechnet. Kein
Fähigkeitsmerkmal änderte sich. Ein gezielter Test prüft den Fall einer
abgelegten statt einer installierten Agenda.

Die Paarungen 1345 bis 1356 gehören zu `corp-faehigkeiten-20261216`.
Der lokale Bericht liegt unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Kartenfaehigkeiten.html`.
Im Ordner `data/local/learned-evaluation/corp-faehigkeiten-20261216`
enthält `Corporation-Kartenfaehigkeiten-mit-Planwegen.zip` beide Modellstände,
getrennte Eingaben, Gruppen und Ziele, den festgelegten Versuchsplan,
Auswertungen und Prüfsummen. Vollständige Spielzustände bleiben lokal.

Am gebundenen Stand und mit den vollständigen lokalen Nachweisen prüft
der [Studienlauf](../../../scripts/corp-midgame-study.mjs) die primäre
Festlegung und das Modell. Die lokalen Vergleiche prüfen darüber hinaus
beide Gegenproben einschließlich der ersten abweichenden Entscheidungen.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-faehigkeiten-20261216'
node scripts/corp-midgame-study.mjs $studie train
node scripts/corp-midgame-study.mjs $studie compare
node --import tsx "$studie/regelvergleich.cjs"
node --import tsx "$studie/grundvergleich.cjs"
```

## Mehrere Wege je Aufgabe

Der [Planvertrag](corp-plan-contracts.md#mehrere-wege-zum-selben-ziel)
erweitert den bestehenden strategischen Vergleich im Simulator. Die
[Modulübersicht](corp-plan-decisions.md) trennt Zuständigkeit für den
Schritt und strategisches Ziel. Das Programm der normalen Partie bleibt
beim bisherigen Zugplaner. Die folgende Serie prüft die größere Auswahl
und zwei Bewerter im gemeinsamen Angebotsraum.

### Wo Syd wieder zur Wahl steht

Auf den zwölf bisherigen Starts von Syds ICE-Pfandhaus stimmen bei
neutraler Wahl alle 3.124 Zustandsübergänge und Endstände mit der
Referenz überein. In 26 der 42 damals freien Entscheidungen, verteilt
auf 19 der 32 Züge, liegt die Installation nun zur Wahl vor. Das sind
genau die 26 Fälle mit gerezztem ICE und einer weiteren Schicht am
selben Fort. In den übrigen 16 fehlt diese Voraussetzung. Mit den
zusätzlich möglichen Vergleichen sind es insgesamt 93 Entscheidungen
in 49 Zügen aus acht der zwölf Partien. Diese Kontrollwiederholungen
zählen weder als neue Trainingsbeispiele noch als Siege.

### Entwicklung mit neuen Starts

Die acht Entwicklungspaarungen und vier Prüfpaarungen der vorherigen
Serie bleiben erhalten. Alle Seeds sind neu. Die Corp- und Runner-Decks
der Prüfung sind jeweils von der Entwicklung getrennt. Es gelten
Unlimited, sieben Agendapunkte und die schwere KI beider Seiten.
Maintenance Window ist ausgeschlossen. Die automatische Deckanalyse
findet 237 Verbindungen, davon sechs für den bedingten Verkauf von ICE.

In den 95 regulären Referenzpartien gab es 1.198 freie Entscheidungen
mit 3.158 Angeboten. In 658 standen mehrere Wege für dieselbe Aufgabe
zur Wahl. In 267 war das der einzige Anlass für einen Vergleich.
Bei fünf Starts gab es keine geeignete Entscheidung. Ein weiterer
Start (104) brach nach 282 unabhängig nachgespielten Aktionen ab. Bei
einer temporären Begegnung mit ICE aus HQ über Dr. Dreff meldete die
Engine korrekt ein bekanntes, ungerezztes ICE. Der Eingabeleser für
`runnerTrashPreventionQuote` verlangte dort ein gerezztes ICE.
Es gab weder Ersatzstart noch Trainingsziel für diese Partie.

Die Gegenpartie ändert einen einzigen freien Befehl und spielt danach
mit der bisherigen Planung weiter. Vorrang haben Vergleiche mit der
ICE-Verwertung und dann Alternativen derselben Aufgabe. Die
90 Paare enthalten 49 Vergleiche innerhalb der Wirtschaft, 17 innerhalb
der Handverwaltung, 16 innerhalb der Wertung, drei innerhalb der
Verteidigung und einen innerhalb der Bestrafungsplanung. Nur vier
vergleichen unterschiedliche Aufgaben. Alle 13 Siegerwechsel liegen
innerhalb derselben Aufgabe. Die alternative Wahl gewinnt achtmal
zusätzlich und kostet fünf bisherige Siege. 77 Sieger bleiben gleich.
42 Paare unterscheiden sich in den Kartenmerkmalen. In 14 ist eine
Kombination vorbereitet oder wirksam.

**Wie weit die Kombination reicht.** In zehn der elf vollständigen
Referenzpartien des Pfandhauses gibt es zusammen 91 Entscheidungen mit
einer Vorbereitung. Die gezielte Gegenwahl installiert achtmal und
rezzt zweimal. Nach der Installation übernimmt wieder die bisherige
Planung. Nur in den beiden Fällen mit gezieltem Rezzen bot die Engine
anschließend einen Verkauf an. Die 152 legalen Verkaufsziele stammen
aus 35 wiederkehrenden Fenstern dieser beiden Partien. Neun hätten die
letzte Schicht entfernt. Bei 143 konnte die Verteidigung den Restschutz
nicht bestätigen. Bei 99 davon lag danach noch ungerezztes ICE am Fort,
bei 118 ICE mit zusätzlicher Mechanik. Die Gruppen überlappen sich.
In acht Fällen betraf die Einschränkung ausschließlich das zu entfernende
ICE. Ein Verkauf fand nie statt. Der einzige zusätzliche Sieg nach einer
Installation kann daher nicht dem Verkaufserlös zugeschrieben werden.

### Getrennte Prüfung

Das symmetrische lineare Modell lernt aus den Differenzen von 65
Merkmalen mit L2-Gewicht eins. 42 Merkmale unterscheiden sich in
mindestens einem Trainingspaar. Nur bei 29 kommen zugleich Unterschiede
und ein Wechsel des Siegers vor. Elf Paare haben identische Vektoren
und jeweils denselben Sieger. In den 91 gespeicherten
Entwicklungsentscheidungen mit einer Verkaufsvorbereitung würde die
feste Bewertung 34-mal und das Modell 84-mal die Vorbereitung wählen.
Das ist eine Nachrechnung auf Trainingsstellungen. Die Prüfdecks
enthalten die Kombination nicht.

Die Auswertung vergleicht je Start die bisherige Wahl R, die feste
Bewertung D und das vor dem ersten Prüfstart festgelegte Modell M.
D und M entscheiden nach der Eröffnung bei jeder freien Wahl. Von
40 Starts liegen 39 vollständige Dreiervergleiche vor. Im Modellverlauf
von Start 33 brach die Runner-Planung nach 153 Befehlen während einer
eingeschränkten Installationsfolge ab (`missing_plan_module_coverage`).
Die Wiederholung bestätigt den Abbruch. R und D gewinnen diesen Start.

| Corp-Deck | Gemeinsame Starts | Siege R | Siege D | Siege M |
| --- | ---: | ---: | ---: | ---: |
| Dr. Dreffs letzte Visite | 9 | 9 | 8 | 3 |
| Neon Escrow | 10 | 9 | 8 | 5 |
| Original Speed v1.0 | 10 | 1 | 5 | 4 |
| TRQ 10 – ASD / Corp War – Yves Savonet | 10 | 8 | 10 | 10 |
| Gesamt | 39 | 27 | 31 | 22 |

D gewinnt sechs Partien hinzu und verliert zwei bisherige Siege.
Über alle 40 vollständigen Vergleiche D gegen R steht es 32 zu 28.
M gewinnt fünf hinzu und verliert zehn bisherige Siege. Auf den
39 gemeinsamen Starts ergibt sich für D gegenüber R ein Abstand von
+10,3 Prozentpunkten mit explorativem 95-%-Intervall von −12,8 bis
+35,0. Für M sind es −12,8 mit Intervall von −56,4 bis +27,5.
Die Intervalle beruhen auf 10.000 gepaarten Ziehungen von Paarungen
und darin von Starts. Die vier Paarungen haben bei dieser Schätzung
gleiches Gewicht. Der Punktschätzer oben zählt die einzelnen Starts.
Mit nur vier Paarungen und einem technischen Ausfall ist die
Übertragbarkeit unsicher.

D ändert 203 von 681 freien Entscheidungen. 52 Wechsel in 22 Partien
bleiben beim selben Ziel. M ändert 1.370 von 1.528 Entscheidungen,
davon 395 innerhalb des Ziels. Geänderte Verläufe erzeugen unterschiedlich
viele Folgeentscheidungen. Die Häufigkeiten liefern keine isolierte
Schätzung der Spielstärke einzelner Alternativen.

| Auf den 39 gemeinsamen Starts | R | D | M |
| --- | ---: | ---: | ---: |
| Wertungen | 119 | 125 | 94 |
| Diebstähle des Runners | 77 | 67 | 93 |
| Einfache Geldklicks in freien Fenstern | 31 | 112 | 1.182 |
| Wechsel zum Geldklick trotz gedeckter Reserve | 0 | 9 | 1.087 |

Die vier zunächst aufgeschobenen Wertungsaktionen in D lagen in
gebundenen Fenstern der Starts 10, 46 und 119. Alle betroffenen
Agenden wurden noch im selben Zug gewertet. In M verdrängt der
Geldklick trotz gedeckter Reserve 52-mal eine Entwicklung. Die Serie
belegt keine einzelne Ursache für die verlorenen Partien.

### Entscheidung und nächste Gegenprobe

Kein Wechsel im normalen Spiel. D ist der aussichtsreichere Kandidat
für eine unabhängige Bestätigung. Der Vorsprung konzentriert sich
auf zwei Paarungen, die Untergrenze ist negativ. Der Vergleich variiert
die Bewertung im erweiterten Angebot. Er isoliert nicht den Anteil
der zusätzlichen Optionen am Ergebnis.

Der nächste Trainingsversuch sollte Vergleiche verschiedener Aufgaben
und Vergleiche innerhalb einer Aufgabe getrennt einplanen. Den Wert
eines weiteren Credits an der dadurch erreichbaren Handlung, ihrer
Frist und der entgangenen Alternative messen. Für die Kombination mit
Syd zuerst den Fortzustand nach der Entfernung durch die Engine
projizieren und die Restverteidigung daran prüfen. Anschließend die
Folge von der Installation bis zur Verkaufsentscheidung durchgehend
testen. Unbekannter Schutz bleibt ein Ausschlussgrund für einen Verkauf.

### Nachweise

Die Paarungen 1357 bis 1368 gehören zu `corp-planangebote-20261216`
auf `8cfb03d409`. Für 304 reguläre Verläufe bestätigte die unabhängige
Engine-Wiederholung 82.219 Befehle. Die beiden abgebrochenen Verläufe
sind getrennt dokumentiert. Der lokale Bericht liegt unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Planangebote.html`.
Die lokalen Nachweise und `Corporation-Planangebote.zip` liegen im
unten genannten Studienordner. Die Prüfungen benötigen den gebundenen
Quellstand und die dort erhaltenen Verläufe.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-planangebote-20261216'
node scripts/corp-midgame-study.mjs $studie train
node scripts/corp-midgame-study.mjs $studie compare
node --import tsx "$studie/regelvergleich.cjs"
node --import tsx "$studie/modellpruefung.cjs"
```

## Fortwahl und Finanzierung im Spiel

### Stand und Versuchsplan

Der [Vertrag für ICE und Standort](corp-plan-contracts.md#auswahl-von-ice-und-wertungsfort)
öffnet im Simulator weitere Ausführungen für Verteidigung, Wertungsschutz
und freie Wertungsforts. Er behält Deckanalyse, sichtbare Runner-Lage,
bereits gebundene Pläne und die Engine als Regelautorität bei. Die
[Finanzierungsprüfung](corp-plan-contracts.md#nutzen-eines-geldschritts)
und die [Verkaufsprojektion](corp-plan-contracts.md#bedingter-ice-verkauf)
trennen sofortige Einnahme, künftige Verwendung und Kosten des Aufbaus.
Die neue Engine-Projektion verbessert auch die Grundlage der bisherigen
Restschutzprüfung. Die zusätzlichen Wahlmöglichkeiten und beide neuen
Bewerter laufen ausschließlich im Experiment.

Die Untersuchung `corp-folgeplaene-20261216` verwendet dieselben zwölf
Paarungen wie die vorherige Serie, mit neuen Seeds. Je zwölf Starts auf
acht Entwicklungsdecks der Corp. Die Prüfung umfasst vier andere
Corp-Decks mit je zehn Starts und getrennten Runner-Decks. Unlimited bis
sieben Agendapunkte, beide Seiten auf schwer, stabile Sets ohne
Maintenance Window. Die Runner-KI blieb unverändert. R übernimmt die
bisherige Entscheidung auf dem gemeinsamen Stand. D und M wählen mit
festen Regeln beziehungsweise einem trainierten linearen Paarmodell
in allen freien Fenstern nach der Eröffnung. Ein neutraler Bewerter
behält bei Gleichstand die bisherige Wahl. Der Vergleich isoliert die
Auswahl im erweiterten Angebot. Er misst keinen isolierten Effekt der
gemeinsamen Engine-Änderung.

### 88 Trainingspaare aus 96 Starts

Für A wechselt die bevorzugte Art der Gegenprobe pro Deck und Runde.
Die [Stichprobe](../../../scripts/corp-midgame-study.mjs) priorisiert
bei ungerader Summe aus Runde ab eins und Paarungsindex ab null
unterschiedliche Aufgaben, sonst Varianten derselben Aufgabe. Ohne
geeigneten Vergleich der bevorzugten Gruppe kommt die andere zum Zug.
Identische Merkmalsvektoren sind ausgeschlossen. Innerhalb der Gruppe
haben unter anderem die ICE-Verwertung, andere Standorte und weitere
Verteidigungswege Vorrang. Die Auswahl kennt den Ausgang nicht.

A weicht einmal ab und spielt danach mit der bisherigen Auswahl weiter.
Vor der Gegenwahl stimmen Befehle, Zustände, sichtbare Angebote und
Bindungen überein. Acht Starts hatten kein freies Fenster. Bei den
verbleibenden 88 Starts erreichten 82 die bevorzugte Vergleichsgruppe.
Anders als beim letzten Versuch mit vier aufgabenübergreifenden Paaren
sind jetzt beide Gruppen annähernd gleich groß.

| Vergleich | Paare | Nur A gewinnt | Nur R gewinnt | Gleicher Sieger |
| --- | ---: | ---: | ---: | ---: |
| Verschiedene Aufgaben | 46 | 3 | 3 | 40 |
| Gleiche Aufgabe | 42 | 2 | 2 | 38 |

Das [Modell](../../../scripts/lib/corp-ability-model.mjs) mit dem Schema
`corp-strategy-portfolio-v2` verwendet 80 Merkmale, symmetrische
Differenzen und L2-Gewicht eins. Eingaben, Gruppen und Ziele bleiben
getrennt. Die Prüfstarts begannen nach Festlegung des Modells. Die
Zahl unabhängiger Beispiele steigt durch Spiegeln eines Vergleichs
nicht. Nur zehnmal änderte sich der Sieger. 57 Merkmale unterscheiden
sich in mindestens einem Paar, 37 in mindestens einem Paar mit
Siegerwechsel. In keinem Paar unterscheiden sich die Merkmale für eine
rechtzeitig erreichte Finanzierungsschwelle oder einen geschützten
Verkaufsweg. Die ausgewogenere Aufgabenverteilung allein reicht nicht.

### Fortwahl und Verkauf

Die Referenz hat über alle 136 Starts 1.948 freie Entscheidungen.
In 518 davon erreichten 1.201 zusätzliche Verteidigungswege die
Metaebene. Darin enthalten sind 1.021 Angebote für einen anderen
Standort in 454 Entscheidungen. Die [einzelnen Gegenwahlen](corp-plan-decisions.md#ice-und-standort-vor-der-bindung-vergleichen)
und die laufenden Bewerter beantworten unterschiedliche Fragen.

Bei Syds ICE-Pfandhaus gab es 53 Angebote im Entwicklungsteil von R.
In 22 ließ sich die Folge im aktuellen Zug nicht vollständig ausführen.
Bei 26 reichte der Restschutz nicht aus, bei einem blieb er ungeklärt,
bei vier gab es mindestens einen geschützten Verkaufsweg. Eine zusätzliche
Prüfung hat auf Kopien der Stellung alle 97 projizierten Verkaufswege
mit mindestens einer verbleibenden Schicht tatsächlich ausgeführt.
Credits, Klicks, verbleibende ICE und wirksame Eigenschaften stimmten
in allen Fällen überein. Acht Wege erhielten ausreichenden Schutz,
87 verfehlten ihn und zwei blieben in der Schutzbewertung offen.
Diese Testzweige zählen nicht als Partien.

Beispiel G092R, Befehlsindex 188. Vier mögliche Verkäufe führen von
sieben auf elf Credits und von drei auf einen Klick. Nur bei einem der vier Verkäufe
bleibt das betroffene Fort ausreichend geschützt. Dabei wird eine
Schicht vor F&E verkauft. Für keinen der vier geschützten Angebotsfälle der
Serie lag zugleich ein erreichbarer, ausgewiesener Finanzierungsauftrag
vor. Die sieben von A erzwungenen Installationen führten zu keinem
Verkauf. Eine Nachrechnung auf den 53 Referenzstellungen ergab keine
Vorbereitung durch D und 21 durch M. Das sind bekannte Entwicklungsdaten.
Die getrennten Prüfdecks enthalten diese Kombination nicht.

### 40 vollständige Prüfstarts

| Corp-Deck | R | D | M |
| --- | ---: | ---: | ---: |
| Dr. Dreffs letzte Visite | 7 | 3 | 5 |
| Neon Escrow | 8 | 7 | 3 |
| Original Speed v1.0 | 7 | 7 | 5 |
| TRQ 10 – ASD / Corp War – Yves Savonet | 9 | 9 | 10 |
| Siege der Corporation | 31 | 26 | 23 |

D gewann zwei zusätzliche Partien und verlor sieben bisher gewonnene.
Der Abstand beträgt −12,5 Prozentpunkte. Das explorative 95-%-Intervall
aus 10.000 Ziehungen von Paarungen und darin von Starts reicht von
−35 bis +5 Prozentpunkten. M gewann drei zusätzliche Partien und verlor
elf. Der Abstand beträgt −20 Prozentpunkte mit einem Intervall von
−47,5 bis +5. Die vier Paarungen erlauben keine allgemeine Rangfolge
für beliebige Decks. Beide Verfahren verfehlen die Umstellungskriterien.

D änderte 280 von 815 freien Entscheidungen, M 501 von 812. D wählte
67 zusätzliche Verteidigungswege einschließlich 61 anderer Standorte,
M 80 einschließlich 67 anderer Standorte. Die Verläufe sind nach dem
ersten Wechsel verschieden. Weitere Änderungen derselben Partie sind
keine unabhängigen Versuche.

| Beobachtung im eigenen Verlauf | R | D | M |
| --- | ---: | ---: | ---: |
| Einfache Geldklicks in freien Entscheidungen | 148 | 144 | 291 |
| Wechsel zum Geldklick trotz gedeckter Reserve | 0 | 10 | 214 |
| Rechtzeitig erreichbare Schwelle gewählt / angeboten | 6 / 7 | 4 / 6 | 0 / 22 |
| Gewertete Agenden | 121 | 117 | 108 |
| Gestohlene Agenden | 78 | 77 | 91 |

Die Reserve gilt hier als gedeckt, wenn sie aktuell erfüllt ist und
auch nach der bisherigen Linie voraussichtlich erfüllt bleibt. Die
Nachrechnung ohne den zusätzlichen Fähigkeitsbeitrag änderte in elf
von 815 Entscheidungen die Wahl von D. Sie ersetzt keine eigene Partie.

### Entscheidung und nächster Versuch

Die bisherige Corp-Wahl bleibt aktiv. Das Modell bevorzugt zu häufig
einfaches Einkommen. Auch der deterministische Bewerter erzielt auf
diesen Prüfdecks insgesamt weniger Siege. Die
eigenständige Wirkung einzelner Wechsel ist daraus nicht ableitbar.

Der nächste Versuch sollte dem Finanzierungsauftrag eine konkrete
Folgeaktion zuordnen, die vor dem Geldschritt noch zu teuer ist. In keinem
der Verläufe wurde der unmittelbar folgende, erst durch die Einnahme
bezahlbare Aktionsschritt nachgewiesen. Die heutige Suche sieht vor
allem Schritte, die schon jetzt legal sind. Die Engine muss die
Folgeaktion im projizierten Zustand bestätigen. Erst nach realem
Geldeingang darf die aktuelle LegalAction ausgeführt werden. Für
das Training gezielt Schwellen knapp unter und über dem Bedarf,
knappe Klickfristen sowie geschützte und ungeschützte Verkaufswege
paaren. Zum Vergleich die bisherige Wahl beibehalten, solange kein
messbarer, auf unabhängigen Decks bestätigter Vorteil vorliegt.

### Reproduktion

Paarungen 1369 bis 1380, Quellstand `bc9427dfeb`. Alle 304 vollständigen
Verläufe mit 79.949 Befehlen bestanden die unabhängige Engine-Wiederholung.
Keine technischen Ausschlüsse. Der Bericht liegt lokal unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Folgeplaene.html`.
Das Archiv `Corporation-Folgeplaene.zip` bündelt Versuchsplan, Eingaben,
Ziele, Modell, Auswertung und Prüfsummen. Die vollständigen Verläufe
liegen separat im selben Ordner. Prüfung am gebundenen Quellstand mit
den erhaltenen lokalen Daten.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-folgeplaene-20261216'
node scripts/corp-midgame-study.mjs $studie train
node scripts/corp-midgame-study.mjs $studie compare
node --import tsx "$studie/regelvergleich.cjs"
node --import tsx "$studie/modellpruefung.cjs"
node --import tsx "$studie/kontrollverkauf.cjs"
```

## Stellungswert und begrenzte Zugvorschau

**Entscheidung vom 16.12.2026.** Die bisherige Auswahl bleibt im
normalen Spiel aktiv. Der [Stellungsvergleich](corp-plan-contracts.md#stellungsvergleich-nach-dem-ersten-schritt)
erweitert die Vorschau deutlich. Weder das neue deterministische
Verfahren noch das mit den neuen Merkmalen trainierte Modell erreicht
den vorab geforderten Spielstärkegewinn.

### Von der Geldaktion zur legalen Folge

Die Planmodule liefern die Einstiege. Die Engine ermittelt die
ausführbaren Fortsetzungen nach jeder projizierten Aktion neu. Die
[Bewertungsregel](corp-plan-decisions.md#stellung-nach-einer-folge-bewerten)
vergleicht die Differenz zwischen Ausgangslage und erreichter Stellung.
Der Planer bindet nur die erste Aktion. Bereits gebundene Wertungen,
Pflichten und geschützte Aufträge bleiben außerhalb dieses Vergleichs.

Ein Regressionstest mit Syds ICE-Pfandhaus beginnt am betrachteten
Entscheidungspunkt mit vier Credits. Der Geldklick bringt den fünften
Credit. Danach ist die Operation für fünf Credits legal und die Corp
hat nach der Auflösung neun Credits und einen verbleibenden Klick.
Das Beispiel belegt die Berechnung. Es verpflichtet die KI nicht zur
Operation, wenn ein anderer Weg eine günstigere Stellung verspricht.

Die 135 vollständigen Referenzpartien liefern 2.064 freie Vergleiche
mit 6.231 Angeboten und 18.575 geprüften Schritten. Die zusätzliche
Suche prüft im Mittel neun Schritte pro Vergleich und erreicht bei
227 Vergleichen die Grenze von 24 mit noch offenen Zweigen.

| Befund in denselben Referenzstellungen | Anzahl |
| --- | ---: |
| Alle bisherigen Vorschläge enden nach einer Aktion | 1.339 |
| Davon mit neu belegter Folge | 863 |
| Kein mehrschrittiger Weg in der neuen Vorschau | 477 |
| Vergleiche mit mindestens einem messbaren Runner-Fenster nach einer Aktion | 1.815 |
| Vollständig vergleichbare Zugenden für alle Einstiege | 926 |
| Angebote mit zuvor unbezahlbarer Folgeaktion | 30 |
| Davon mit Finanzierung im bevorzugten Weg | 14 |

Die Vorschauen enthalten 1.403 Wege mit einer, 1.847 mit zwei,
2.086 mit drei und elf mit vier Aktionen. Für 884 Angebote gibt es
keine projizierte Folgeposition. 588 enden an einer Informationsgrenze,
296 an einer hier nicht unterstützten Aktionsart. Auch ein vollständig
ausgegebener Klickvorrat kann eine offene Abwurfentscheidung hinterlassen.
Ein unbekanntes Risiko darf keinen Vorteil gegenüber einem gemessenen
Angriffsfenster bringen. Die Messung beider Suchen erfolgt auf denselben
Einstiegen. Wege der älteren Suche können außerhalb der engeren
Engine-Vorschau liegen.

Bei 19 Angeboten öffnet sich eine Operation, bei elf eine Entwicklung
einer Agenda. Die bisherige KI wählt 16 der 30 Einstiege. Zehnmal folgt
tatsächlich eine passende Zahlung im erwarteten Ablauf. Das erkennt
man an Aktionsart und Restmitteln. Gleiche Kosten verschiedener Karten
oder Ziele sind damit nicht unterscheidbar.

### Entwicklung und getrennte Prüfung

Die Serie verwendet die zwölf Paarungen des vorigen Versuchs mit
neuen Seeds. Acht Entwicklungspaarungen liefern je zwölf Starts, vier
weitere Paarungen mit getrennten Corp- und Runner-Decks je zehn.
Gespielt wurde Unlimited bis sieben Punkte, beidseitig schwer,
ausschließlich mit stabilen Sets. Die Runner-Logik blieb unverändert.

Die Referenz R hält an ihrer bisherigen Wahl fest. A ändert genau
einen freien ersten Befehl und spielt danach wieder regulär.
Vorrang für Vergleiche innerhalb einer Aufgabe und zwischen Aufgaben
wechselt je Runde und Paarung. Innerhalb der Gruppe bevorzugt die
Stichprobe neu bezahlbare Aktionen und längere Wege. Die Eingaben
enthalten weder die spätere Wahl noch den Ausgang der Partie.

- Sechs Entwicklungsstarts bieten keinen geeigneten Vergleich.
  Start 68 bricht nach 363 unabhängig bestätigten Befehlen ab.
  Bei einer temporären Begegnung meldet die Engine dem Runner das
  aktive, bekannte, ungerezzte ICE mit gebundener Projektion. Der
  Leser für `runnerTrashPreventionQuote` verlangt ein gerezztes ICE.
  Der Start erhält keinen Ersatz, Sieger oder Trainingswert.
- 89 vollständige Paare umfassen 46 Vergleiche innerhalb einer Aufgabe
  und 43 zwischen Aufgaben. Neun enthalten ein Angebot mit neu
  finanzierter Folge. Drei Gegenwahlen gewinnen zusätzlich, acht
  verlieren einen bisherigen Sieg und 78 behalten denselben Sieger.
- Das symmetrische lineare Paarmodell M verwendet 100 Merkmale, davon
  20 neue zur Zugfolge, Finanzierbarkeit, zeitlichen Reichweite und
  Runner-Gefahr. 69 Merkmale unterscheiden mindestens ein Paar, 47
  mindestens eines mit Siegerwechsel. Alle 89 Paare unterscheiden
  sich im Merkmalsvektor. Modell und Datenaufteilung wurden vor dem
  ersten Prüfstart festgelegt. Die elf Siegerwechsel erlauben keine
  belastbare Abstimmung vieler einzelner Gewichte.

In den 40 Prüfstarts wählen D und M fortlaufend an jeder freien Stelle.
D vergleicht nur vollständige, gemeinsam bewertbare Zugenden. Bei
unvollständiger Evidenz gibt D allen Angeboten denselben Wert.
Für M sind die Tiefe und der Wissensstand eigene Eingaben. Seine
Bewertung ist auch bei unvollständigen Wegen aktiv.

| Corp-Deck | Starts | Siege R | Siege D | Siege M |
| --- | ---: | ---: | ---: | ---: |
| Dr. Dreffs letzte Visite | 10 | 9 | 9 | 7 |
| Neon Escrow | 10 | 9 | 7 | 7 |
| Original Speed v1.0 | 10 | 3 | 4 | 3 |
| TRQ 10 – ASD / Corp War – Yves Savonet | 10 | 10 | 9 | 10 |
| Gesamt | 40 | 31 | 29 | 27 |

D gewinnt zwei zuvor verlorene Spiele und verliert vier bisherige
Siege. Die Differenz beträgt −5 Prozentpunkte mit einem 95-%-Intervall
von −22,5 bis +10. M gewinnt kein Spiel zusätzlich und verliert vier
Siege. Der Unterschied beträgt −10 Prozentpunkte mit einem Intervall
von −25 bis 0. Die 10.000 gepaarten Ziehungen betreffen zuerst
Paarungen, dann Starts innerhalb der Paarung. Vier Prüfpaarungen
reichen nur für eine grobe Einschätzung der Übertragbarkeit.

### Entscheidung und tatsächliche Ausführung

D erreicht 717 freie Vergleiche mit 376 vollständig vergleichbaren
Zugenden. Von 136 anderen Anfangsbefehlen ändern 108 die Aufgabe.
55-mal wechselt die Wahl von Wertung zu Wirtschaft. M ändert 650 von
937 freien Anfangsbefehlen, darunter 445 Aufgabenwechsel.

Bei D liefern 83 geänderte Einstiege eine mehrschrittige Vorschau.
54-mal passt der nächste reale Schritt und 50-mal die gesamte Folge.
Bei M stimmen 147 von 391 mehrschrittigen Vorschauen nach einem
geänderten Einstieg vollständig überein. Verglichen werden unmittelbar
aufeinanderfolgende Aktionsarten, Restklicks und Guthaben im selben
Zug. Eine abweichende Folge kann sich durch neue Informationen,
eine notwendige Reaktion oder eine neue Priorisierung erklären.
Diese Messung trennt die Gründe noch nicht.

- In Prüfstart 36 bewertet D zwei Installationen. Nach der ersten
  Installation nimmt die Corp einen Credit.
- In Prüfstart 34 geht D vom Aufbau des Wertungsforts auf drei
  Geldklicks über und führt alle drei aus. Beide Starts gehen
  gegenüber der bisherigen Wahl verloren. Der erste Unterschied
  allein erklärt den Siegerwechsel nicht.

Bei festgehaltenen Wegen auf allen 2.064 freien Referenzstellungen
würde D 309-mal einen anderen Einstieg wählen. Lässt man jeweils
einen Beitrag weg, ändert die Finanzierung 165 Entscheidungen,
das Zugriffsrisiko 49, die Kartenfähigkeiten 31, die Zeit bis zur
Wertung 25 und die Deckgewichtung 14. Die Zählungen überschneiden
sich. Diese Gegenrechnung misst den Einfluss auf die Auswahl.
Sie misst keinen isolierten Spielstärkegewinn.

**Auftrag für den [Folgeversuch](#planbindung-und-creditbedarf-im-laufenden-spiel).** Der gewählte Einstieg soll einen prüfbaren
Folgeauftrag mit Ziel, Kosten, Mindestreserve und Abbruchgrund
mitgeben. Beim nächsten echten Klick vergleicht die Metaebene die
weiterhin legale Fortsetzung mit den neuen Angeboten. Sie muss
kenntlich machen, welche zusätzliche Aktion durch einen Geldklick
erreichbar wird. Zuerst gezielt die Wechsel von Wertung zu Wirtschaft,
gleich teure Ziele und die Fälle mit abweichender Folge untersuchen.
Ein eigener Vergleich mit gleicher Suchbreite trennt die Wirkung der
Planbindung von einer Änderung der Bewertungsgewichte.

### Nachweise zum Stellungsvergleich

Paarungen 1381 bis 1392 auf `19e065be8d`. 304 vollständige Verläufe
mit 75.192 Befehlen bestanden die unabhängige Engine-Wiederholung.
Der Verlauf bis zum Abbruch von Start 68 zählt separat. Im ersten Anlauf
auf `9018473448` war eine vorberechnete Risikoprojektion zum Abwarten
vorausgesetzt. Die Engine berechnet das Zugende jetzt direkt. Der
gesamte Versuch wurde mit denselben Seeds neu gestartet. Ausschließlich
der neue Lauf ging in die Auswertung ein.

Der lokale Bericht liegt unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Stellungswert.html`.
Das Archiv `Corporation-Stellungswert.zip` bündelt Versuchsplan,
Modell, getrennte Eingaben und Ziele, Prüfskripte, Ergebnis und
Prüfsummen. Die vollständigen Partien liegen separat im selben Ordner.
Zur Reproduktion am gebundenen Quellstand mit den lokalen Daten dienen
folgende Aufrufe.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-stellungswert-20261216-b'
node scripts/corp-midgame-study.mjs $studie train
node scripts/corp-midgame-study.mjs $studie compare
node --import tsx "$studie/regelvergleich.cjs"
node --import tsx "$studie/modellpruefung.cjs"
node --import tsx "$studie/wirkung.cjs"
python -B -X utf8 "$studie/folgen.py"
python -B -X utf8 "$studie/daten.py"
python -B -X utf8 "$studie/archiv.py"
```

## Planbindung und Creditbedarf im laufenden Spiel

Im [Stellungsvergleich](#stellungswert-und-begrenzte-zugvorschau)
war der erste Befehl überprüfbar, seine Fortsetzung blieb eine
Vorhersage. Jetzt hält die Metaebene nach der bestätigten Ausführung
einen [Folgeauftrag](corp-plan-contracts.md#folgeauftrag-nach-der-tatsächlichen-wahl)
fest. Im nächsten echten Fenster prüft sie den Auftrag gegen die neue
Stellung und die Angebote der Planmodule. Eine frei verfügbare
Geldaktion kann dazu erneut zur Wahl stehen. Prioritäten und
geschützte Wertungen bleiben erhalten. Bei einer besseren Alternative
mit mehr als drei Punkten Vorsprung wird neu gewählt. Diese Grenze
entspricht einem freien Klick im Bewertungsverfahren und ist eine
Versuchseinstellung.

Die unabhängige [Gegenprobe für Credits](corp-plan-decisions.md#gegenprobe-für-den-nutzen-eines-geldschritts)
prüft die erste Zahlung, für die das Guthaben ohne den ersten
Nettozufluss nicht gereicht hätte. Weitere Einnahmen zählen mit.
Die Bewertung schützt weiterhin konkrete Reserven und berücksichtigt
die gemeinsame Rez-Rechnung. Ohne Auftrag zählt frei verfügbares Geld
bis zwei Credits mit je einem Punkt. Ein darüber hinausgehender
Überschuss erhöht den Stellungswert nicht.

### Vergleich mit gleicher Suchbreite

Am 16.12.2026 liefen acht bekannte Paarungen mit je fünf neuen Seeds
und fünf Varianten pro Start. Die beiden schweren KIs spielten frei
im Format Unlimited bis sieben Punkte. Runner, Decklisten aus stabilen
Sets und Startbedingungen waren innerhalb eines Vergleichs identisch.
Jede Variante hatte dieselbe Suchgrenze von 24 geprüften Schritten pro
Fenster und vier Aktionen pro Weg. Es gab kein neues Modelltraining.

| Auswahl der Corp | Siege aus 40 | Vollständige Folgeaufträge | Passende Folgeschritte |
| --- | ---: | ---: | ---: |
| R · Reguläre Auswahl | 18 | – | – |
| D · Stellungswert, Folge nur beobachten | 22 | 85 / 226 | 144 / 276 |
| B · Stellungswert mit Bindung | 22 | 92 / 182 | 174 / 255 |
| P · Neuer Creditbedarf, Folge nur beobachten | 23 | 72 / 210 | 125 / 254 |
| C · Neuer Creditbedarf mit Bindung | 22 | 85 / 171 | 160 / 237 |

Ein Auftrag zählt als vollständig, wenn alle Schritte bis zum
bewerteten Zugende übereinstimmen. Daneben zählt die erste Tabelle
jeden tatsächlich geprüften Folgeschritt einzeln. Eine
Abweichung kann eine neue Planung auslösen. Daher unterscheiden sich
die Nenner. Die Schritte derselben Partie sind voneinander abhängig.

| Vergleich | Hinzugewonnene Siege | Abgegebene Siege | Differenz in Prozentpunkten | 95-%-Intervall |
| --- | ---: | ---: | ---: | ---: |
| D gegen R | 6 | 2 | +10 | −10 bis +30 |
| B gegen D | 1 | 1 | 0 | −10 bis +10 |
| C gegen P | 0 | 1 | −2,5 | −10 bis 0 |
| P gegen D | 3 | 2 | +2,5 | −12,5 bis +17,5 |
| C gegen B | 2 | 2 | 0 | −12,5 bis +12,5 |
| C gegen R | 6 | 2 | +10 | −7,5 bis +27,5 |

10.000 gepaarte Ziehungen von Paarungen und darin von Starts liefern
eine grobe Unsicherheitsschätzung. Alle Intervalle enthalten null.
Vier Siege Vorsprung von C gegenüber R lassen sich schon mit D erreichen.
Keine neue Variante erreicht das vorab festgelegte Ziel eines positiven
unteren Intervallendes bei mindestens zwei Prozentpunkten Gewinn.
Syds ICE-Pfandhaus verlor gegen R&D Interface Dig in jeder Variante
alle fünf Partien. Aus einer einzigen Paarung lässt sich die Stärke
dieses Decks gegen andere Gegner nicht ableiten.

### Welche Entscheidung sich tatsächlich änderte

- **Planbindung.** Bei B gegenüber D trennten sich die Befehlsfolgen
  auf zwölf Starts. Am ersten Unterschied hatten beide Wege jedes Mal
  denselben Wert. Fünfmal wurde ein laufender Geldauftrag neu geöffnet.
  Insgesamt veränderte B die frische Wahl 23-mal, davon 22-mal bei
  Gleichstand. Die höhere Ausführungsquote von 37,6 auf 50,5 Prozent
  ging mit einem hinzugewonnenen und einem abgegebenen Sieg einher.
- **Gleiches Ziel, anderes ICE.** Auf Start 33 beginnen D und P in
  Zug 2 mit Endloser Korridor vor HQ. B und C wählen wie geplant
  Fels ist stark. Für den nächsten Klick wäre Endloser Korridor vor
  HQ für einen Credit weiterhin möglich. Der Planer bietet diese
  Installation nicht mehr an. Die Corp nimmt einen Credit. B und P
  gewinnen, D und C verlieren. Die erste Abweichung allein erklärt den
  Sieger nicht.
- **Creditbedarf.** Bei acht der elf ersten Unterschiede zwischen P
  und D installiert P eine Karte anstelle eines Geldklicks. Auf Start
  26 legt P die Scheinoperationen ins neue Fort und gewinnt 7 zu 0.
  D verliert 6 zu 7. Auf Start 23 spielt P dieselbe Karte ins bestehende
  Fort und verliert 4 zu 8. D gewinnt 8 zu 5. Der Wechsel von Wertung
  zu Wirtschaft gegenüber der regulären Wahl in der jeweils erreichten
  Stellung trat bei D 33-mal, bei P 28-mal und bei C 34-mal auf.
- **Zahlungsbonus.** In P und C war nur auf den Starts 11 und 38
  ein Geldschritt für eine nachfolgende Zahlung nachweislich nötig. Beide
  Male folgte auf den fünften Credit tatsächlich Forderungseinzug für
  fünf Credits. Danach blieben neun Credits. Auf Start 11 fehlte ein
  vergleichbares Zugende, die reguläre Wahl blieb bestehen. Auf Start
  38 hätte der gewählte Einstieg auch ohne die drei Zusatzpunkte
  mit acht zu einem Punkt vorn gelegen. Diese Gegenrechnung prüft
  die vorgelegten Wege. Sie wiederholt keine Suche mit anderen Gewichten.

### Konsequenz für die Planmodule

In C fehlte 30-mal eine weiterhin legale Installation aus der geplanten
Folge. In 17 Fällen hatte der Planer die Auswahl auf einen Zweck
beschränkt. In 13 offenen Vergleichen kam achtmal eine andere Karte
zur Installation infrage und fünfmal überhaupt keine Installation.
Die fehlenden Schritte stammten aus Wirtschaftsaufträgen (11),
Wertungsforts (9), Wertungen (8), Verteidigung (1) und Handplanung (1).
Für B fehlten 34, für D und P jeweils 33 Installationen.

Die [Gegenprobe](#folgeangebote-und-gleiche-stellungswerte) trennt
fehlende Vorschläge von späteren Ausschlüssen, prüft die Folgen auf
neuen Starts und untersucht die Niederlagen von Syds ICE-Pfandhaus.

### Nachweise zur Planbindung

Paarungen 1393 bis 1400 auf `52da61e7c6`. Die Engine bestätigte alle
200 Verläufe mit 48.466 Befehlen und Zustandsprüfung nach jeder Aktion.
Keine Partie wurde ersetzt oder ausgeschlossen. Vor der ersten
Abweichung mussten Befehle, Zustandsverlauf und Entscheidungssicht
übereinstimmen. Bei C gegenüber R änderte sich in 26 Starts die
Befehlsfolge und in 22 die Endstellung. Die Auswertung trennt beides.
Die nachträgliche Prüfung erwartet einen Eintrag zur Geldverwendung
erst ab einem projizierten Schritt. Beide Präzisierungen betreffen
ausschließlich die Auswertung.

Der lokale Bericht unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Planbindung.html`
enthält alle 40 Starts. Das Archiv `Corporation-Planbindung.zip`
enthält Versuchsplan, Deckstände, Auswertungen, Prüfskripte und
Prüfsummen. Die vollständigen Partien liegen separat im Studienordner.
Die folgenden Aufrufe prüfen die gespeicherten Daten im
Wurzelverzeichnis des Worktrees am gebundenen Quellstand.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-planbindung-20261216'
node --import tsx "$studie/pruefen-v2.cjs"
python -B -X utf8 "$studie/daten.py"
python -B -X utf8 "$studie/befunde.py"
python -B -X utf8 "$studie/bericht.py"
python -B -X utf8 "$studie/archiv.py"
```

## Folgeangebote und gleiche Stellungswerte

### Was die 30 fehlenden Installationen erklärt

Wir haben die betroffenen Entscheidungen der Variante C aus 18 Partien
wiederholt. Bis zum Prüfpunkt galten dieselben Befehle, Zustände, Karten,
KI-Erinnerungen und Folgeaufträge. Die alte Logik reproduzierte alle
30 Lücken. Nur am letzten Schritt wurde die erneute Prüfung mit
[Angeboten der zuständigen Module](corp-plan-contracts.md#angeforderte-installation-erneut-prüfen)
und [Vergleich gleicher Werte](corp-plan-decisions.md#gleiche-stellungswerte-im-versuch)
eingesetzt. Die Engine bestätigte die neuen Einzelentscheidungen.

| Fälle | Befund | Auswirkung |
| ---: | --- | --- |
| 13 | Unmittelbar nach einer Fortgründung stand in der Vorschau noch einmal ICE vor `new_remote`. | Dieser zweite Auftrag hätte ein anderes Fort eröffnet. Die neue Vorschau vermeidet ihn. |
| 8 | Für den Schutz der Agenda fehlten zweimal zwei Credits, einmal zehn und einmal einer. Vier weitere Installationen fielen auf den letzten Klick. | Der Wertungsplan vertagte die Installation. |
| 3 | BBS-Flüsterkampagne erreichte im geprüften Zeitraum nur Kostendeckung. | Kein neuer Wirtschaftsauftrag. |
| 3 | Der Handüberschuss entfiel, der Schutzbedarf betraf ein anderes Fort oder die ICE-Schicht verbrauchte das Wertungsbudget. | Je ein begründeter Ausschluss. |
| 2 | Kristallwall und Endloser Korridor vor HQ waren als weitere Schicht finanzierbar. | Der Verteidigungsplan stellte die konkrete Installation erneut zur Wahl. |
| 1 | Eine andere Agenda hatte dieselben strategischen Merkmale wie Stärkung der Belegschaft im gewählten Fort. | Beide Bindungen blieben im Vergleich erhalten. |

Alle drei wieder vorgelegten Angebote wurden ausgeführt. Die letzte
Agenda hatte ein Wirtschaftsauftrag vorbereitet. Der frühere Verlust
des Angebots entstand erst beim Zusammenfassen der Vergleichsdaten.
Eine pauschale Lockerung der Wertungsregeln wäre deshalb wirkungslos.

### Freie Partien und feste Vergleichsgröße

Am 16.12.2026 erhielten die acht bisherigen Paarungen je acht neue
Starts. Zwei weitere Paarungen mit Syds ICE-Pfandhaus erhielten ebenfalls
je acht Starts. Pro Start spielten drei Varianten frei, jeweils mit
denselben Decks aus stabilen Sets und identischen Seeds. Beide Seiten
spielten auf schwer im Format Unlimited bis sieben Punkte. Der Runner
und die Grenzen von vier Schritten pro Weg und 24 berechneten Schritten
pro Entscheidung blieben gleich. C ist die bisherige experimentelle
Kombination aus Stellung, Planbindung und Creditbedarf. F ergänzt die
Folgeangebote. T ergänzt gegenüber F den Vergleich gleicher Werte.

Der vorab festgelegte Hauptvergleich umfasst die 64 Starts der acht
bekannten Paarungen. Die zwei zusätzlichen Gegner von Syd zählen nur
für ergänzende Vergleiche.

| Variante | Siege von 64 | Siege von 80 | Vollständige Folgen¹ | Ausgeführte Installationen² | Fehlende Installationen² |
| --- | ---: | ---: | ---: | ---: | ---: |
| C | 44 | 44 | 205 von 389 | 40 von 134 | 47 von 134 |
| F | 42 | 42 | 215 von 386 | 46 von 127 | 32 von 127 |
| T | 42 | 42 | 213 von 386 | 46 von 127 | 32 von 127 |

¹ Pläne mit mindestens einem anschließend geprüften Schritt in den 80
Partien je Variante. ² Alle als Folgeschritt geprüften Installationen.
Die erreichten Stellungen unterscheiden sich zwischen Varianten.

T verliert im Hauptvergleich gegenüber C zwei Siege und gewinnt
keinen hinzu. Der Unterschied beträgt −3,1 Prozentpunkte. Das
95-%-Intervall aus 10.000 gepaarten Ziehungen über Paarungen und
anschließend Starts reicht von −9,4 bis 0,0 Prozentpunkten. Die
Vorgabe von mindestens zwei Prozentpunkten Gewinn bei positiver
Untergrenze wird verfehlt. Über alle 80 Starts ändert T gegenüber C
zehn Befehlsfolgen und sieben Endzustände. Die reguläre Corp bleibt
aktiv. Diese Serie liefert keinen Vergleich mit der regulären Corp.

- Auf Start 23 bringt F die Zwickmühle als zweite Schicht vor HQ in
  die Wahl. Die Vorschau endet für beide Reihenfolgen mit 13 Credits
  und demselben Schutz. Der gebundene Einbau gewinnt den Gleichstand.
  C nimmt tatsächlich zweimal Geld und erreicht 15 Credits. C gewinnt
  9 zu 4, F und T verlieren 3 zu 9.
- Auf Start 65 entfällt die doppelte Fortgründung. Der neue Folgeauftrag
  bindet einen Geldklick. Das Rez der BBS-Flüsterkampagne und der
  Geldklick erhalten jeweils −3 Punkte. Die Vorschau sieht beide Wege
  bei zwölf Credits. C nutzt nach dem Rez die Kartenfähigkeit und hat
  dreizehn Credits. C gewinnt 8 zu 6, F und T verlieren 3 zu 9.
- Der Vergleich bei Gleichstand ändert gegenüber F genau eine Partie.
  Auf Start 59 löst T bei neun zu neun Bewertungspunkten den Geldauftrag
  und installiert Datenfort-Rückgewinnung. Die Wertung gelingt einen
  Corp-Zug früher. T verliert 6 zu 8, F verliert 4 zu 8.

Die 32 fehlenden Installationen in T lassen sich einzeln begründen.
Zwölfmal entfiel der Handüberschuss, neunmal fehlte die Finanzierung
des Schutzes und dreimal war der letzte Klick erreicht. Drei weitere
Angebote betrafen ein schon gebundenes Wertungsfort. Vier weitere
Ausschlüsse betreffen eine Kampagne ohne Nettoertrag, einen fehlenden
Schutzbedarf am Ziel, die bereits verbrauchte Investition in ein
Außenfort und den Vorrang eines laufenden Wertungsprojekts. Im letzten
Fall auf Start 69 verlangt der Verteidigungsplan für genau diese
Installation erst Geld. Oberst Fehlschlag wird bei Aktion 100 vor HQ
installiert.

Davon getrennt fehlen in jeder Variante vier andere Schritte. Auf den
Starts 29 und 75 verlangt die sichere Verwahrung einer Agenda zuerst
die vollständige Finanzierung. Auf den Starts 69 und 79 fehlt bei
Notverschaltung der übergeordnete Bedarf. Die nachgelagerte Prüfung
gleicht für die beiden Operationen alle 54 beziehungsweise drei
legalen Varianten gegen denselben Ausschlussgrund ab.

### Diagnose für Syds ICE-Pfandhaus

In den fünf früheren Niederlagen kamen acht gestohlene Agenden aus
F&E, sieben aus HQ und fünf aus dem Archiv. Viermal wurde zuerst eine
Agenda aus F&E gestohlen. Einmal lief der Runner dafür mit „Privater
LDL-Zugang“ über HQ. Auf Start 36 stoppte Rätsel den ersten Archiv-Run,
wurde am Zugende getrasht und trotz legaler Ersatzoption im nächsten
Zug nicht ersetzt. Auf den übrigen vier Starts gab es vor dem ersten
Verlust freie Wahlen mit legalem ICE für das tatsächlich angegriffene
Ziel. Keine bot diesen Ausbau an. Die Auswahl des späteren Ziels ist
eine rückblickende Diagnose.

Auf allen 24 neuen Starts gegen drei Gegner verliert Syds
ICE-Pfandhaus in allen Varianten. T verliert 22 Partien über Punkte
und zwei durch leeres Deck. 74 der 94 gestohlenen Agenden stammen aus
den Zentralen, davon 42 aus HQ, 24 aus F&E und acht aus dem Archiv.
Elfmal fällt der erste Verlust bereits im ersten Runner-Zug. In sieben
Partien war in einem freien Fenster zuvor ein legaler ICE-Ausbau vor
dem tatsächlich angegriffenen Ziel möglich. Nur einmal erhielt die
Metaebene dabei ein entsprechendes Angebot. Ein regelkonformer Ausbau
hätte den Zugriff nicht zwingend verhindert.

Die Kette für Syd-Meyer-Megamärkte hat zwei getrennte Engpässe.

1. **Vor dem Rez.** In T hätte die Corp Syd in 144 freien Fenstern
   installieren können. 124-mal kam die Installation zur Wahl und
   fünfmal führte die Corp sie direkt aus. Das kostenlose
   Rez wird in 13 von 17 freien Fenstern angeboten und nie direkt
   gewählt. Nach jedem dieser 13 Angebote haben wir ab dem gespeicherten
   Zustand das Rez und anschließend jedes legale Verkaufsziel einzeln
   mit der Engine geprüft. Es gab 55 Zielmöglichkeiten über diese
   Fenster, davon 33 vor F&E und 22 vor HQ. Jeder Verkauf kostet einen
   Klick und das gerezzte ICE und bringt vier Credits. Die
   [Zugvorschau](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
   bildet keine der aktivierten Verkaufsaktionen ab.
2. **Nach dem Rez.** Auf Start 59 installiert und rezzt die
   Datenfort-Rückgewinnung Syd über ihren Effekt. Dies ist die sechste
   Installation und das einzige tatsächliche Rez in T. In neun freien
   Fenstern lässt die Engine insgesamt 49 Verkaufsvarianten zu.
   Kein Angebot erreicht die Metaebene. Die Wirtschaft verlangt
   einen offenen Geldbedarf oder einen konkreten Plan. In keiner
   Variante findet ein Verkauf statt. Für den Nachweis zählen
   Zustandswechsel in der Wurzel eines Forts. Aufgedeckte Karten
   im Archiv belegen kein Rez.

**Auftrag für den Folgeversuch.** Zuerst eine sichtbare und von der Engine
bestätigte Folge aus Rez und aktivierter Fähigkeit für Auszahlungen
und ICE-Verkäufe bewerten. Der Vergleich muss auch den Weg ohne
Verkauf, den verbleibenden Schutz des Zielservers und die tatsächlich
finanzierte Alternative umfassen. Den Verkaufsbedarf bei vorhandenen
Zielen vom bloßen Besitz der Karte trennen. Getrennt untersuchen,
ob die Eröffnung für HQ und F&E gegen den beobachteten Gegner die
richtigen Schutzangebote liefert. Die Fälle 23, 59, 65 und 69 dienen
als Gegenproben. Vor einer Umstellung sind neue freie Starts nötig.

### Nachweis und Wiederholung

Paarungen 1401 bis 1410 auf `eea59c1f2f`. Alle 240 Partien endeten
regulär. Die Engine bestätigte 60.185 Befehle mit Zustandsprüfung nach
jeder Aktion. Keine Partie wurde ersetzt. Die Auswertung prüft
Ausgangslage, Aktionsbindung, aktuelle Kosten und Bewertungswerte
sowie die gemeinsame Sicht vor der ersten Abweichung. Sie zählt
abweichende Befehle und Endzustände getrennt. Es gab kein Training.

Den lokalen Bericht führt
`docs/Berichte/2026-12-16_NETGRID-Corporation-Folgeangebote.html`.
Das Studienverzeichnis enthält die vollständigen Partien und
`Corporation-Folgeangebote.zip` mit Festlegung, Deckständen,
Prüfskripten, Befunden und Prüfsummen. Die alten Prüfstellungen
benötigen zusätzlich die gespeicherte Studie zur Planbindung im
Nachbarverzeichnis. Im Worktree auf dem gebundenen Stand prüfen
folgende Aufrufe die Ergebnisse erneut.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-folgeangebote-20261216'
node --import tsx "$studie/vergleich.cjs" alt
node --import tsx "$studie/vergleich.cjs" neu
node --import tsx "$studie/engine.cjs" trial 0 1
node --import tsx "$studie/statistik.cjs" trial
node --import tsx "$studie/weitere-v2.cjs"
node --import tsx "$studie/syd.cjs"
node --import tsx "$studie/verkauf.cjs"
node --import tsx "$studie/zustaende.cjs"
node --import tsx "$studie/pruefen.cjs"
python -B -X utf8 "$studie/daten.py"
python -B -X utf8 "$studie/befunde.py"
python -B -X utf8 "$studie/bericht.py"
python -B -X utf8 "$studie/archiv.py"
```

## Aktivierte Kartenfolgen und früher Zentralschutz

### Versuchsplan

Auf Stand `8d1f94ddb8` teilen sich 80 neue Starts je drei freie
Partien. Vor dem ersten Start lagen die drei Varianten, die Paarungen,
die Trennung der Gruppen und die Erfolgskriterien fest. Alle verwenden
dieselbe Engine und denselben frei reagierenden Runner. Auch die
Ausgangsdecks und Zufallsseeds stimmen je Start überein. Beide Seiten
spielen auf schwer, Unlimited bis sieben Punkte. Die tatsächlichen
Listen verwenden Originalset, Proteus und Classic. Maintenance Window
bleibt ausgeschlossen.

| Variante | Freigabe ausschließlich im Simulator |
| --- | --- |
| C | Bisheriger Vergleich mit Bindung, Creditbedarf, Folgeangeboten und Gleichstandsprüfung |
| F | C und [aktivierte Einnahmen](corp-plan-contracts.md#aktivierte-einnahmen-im-zugvergleich) samt Folgekosten |
| T | F und [früher Schutz von HQ und F&E](corp-plan-decisions.md#wert-einer-auszahlung-und-zusätzlicher-zentralschutz) |

Die acht Paarungen der Hauptgruppe erhalten je acht Starts. Zwei
weitere Paarungen mit Syds ICE-Pfandhaus dienen als gezielte Kontrolle.
Der Hauptvergleich T gegen C verlangt mindestens zwei Prozentpunkte
mehr Corp-Siege und eine positive Untergrenze des gepaarten
95-Prozent-Intervalls. Für die Schätzung werden 10.000-mal erst
Paarungen, dann Starts innerhalb der Paarungen mit Zurücklegen gezogen.
Die Varianten desselben Starts bleiben zusammen. Die wenigen
Siegerwechsel erlauben keine allgemeine Aussage über die Spielstärke
gegen unbekannte Decks oder Menschen.

### Ergebnis der freien Serie

| Vergleich | Corp-Siege | Neu gewonnen | Neu verloren | Andere Befehlsfolge |
| --- | --- | --- | --- | --- |
| T gegen C, 64 Hauptstarts | 36 zu 37 | 1 | 2 | 15 |
| F gegen C, 64 Hauptstarts | 36 zu 37 | 1 | 2 | 14 |
| T gegen F, 64 Hauptstarts | 36 zu 36 | 0 | 0 | 1 |
| T gegen C, alle 80 Starts | 36 zu 37 | 1 | 2 | 18 |

Das sind in der Hauptgruppe 56,25 gegenüber 57,81 Prozent.
Die Differenz von −1,56 Prozentpunkten hat ein geschätztes Intervall
von −10,9 bis +6,2 Prozentpunkten. Die Schwelle für eine Empfehlung
ist verfehlt. C ist die vorherige **Versuchsvariante**. Ein Vergleich
mit der regulären KI wäre ein eigener Versuch.

In T führen 1.393 freie Vergleiche zu 771 vollständig bewertbaren
Entscheidungen. In 69 Vergleichen fehlt mindestens ein Zugende
wegen des Suchbudgets. Weitere Grenzen entstehen unter anderem durch
unbekannte Kartenzüge. T berechnet 241 Auszahlungsschritte und einen
ICE-Verkauf. Die Planung prüft 27 angeforderte Aktivierungen erneut.
25 werden mit der erwarteten Bilanz ausgeführt. Tatsächlich steigt
die Zahl der im selben Zug installierten, gerezzten und anschließend
genutzten Einnahmekarten von sieben in C auf 14 in T. Hier zählen
auch Aktionen außerhalb freier Wahlfenster.

Alle drei wechselnden Ergebnisse beginnen mit einer anderen Entscheidung
zur BBS-Flüsterkampagne. Über den späteren Sieger entscheiden
auch die folgenden Aktionen beider Seiten.

- **Start 15** mit „Dr. Dreffs letzte Visite“. Die Corp erreicht durch
  zwei Entnahmen 25 statt 23 Credits. C gewinnt 7 zu 6, F und T verlieren
  bei 3 zu 6 durch leeres Deck.
- **Start 35** mit demselben Deck. Bei sechs Runner-Punkten bewertet
  die Corp Installation, Rez und zwei Entnahmen höher als ein neues
  Außenfort mit ICE. Alle bewerteten Zugenden erlauben weiterhin den
  Zugriff auf F&E. C gewinnt 7 zu 6, F und T verlieren 0 zu 8.
- **Start 76** mit Neon Escrow. Die frühere Aktivierung erhöht den
  Endbestand von zwölf auf 13 Credits. Aus 5 zu 7 wird 8 zu 3.

Mit der zusätzlichen Verteidigungsprüfung steigen die frühen
freien Vergleiche mit einem ICE-Angebot vor HQ von sechs auf 16
und vor F&E von zwei auf 26. Die tatsächlichen frühen Installationen
ändern sich von 71 auf 72 vor HQ und bleiben bei 88 vor F&E.
In jeweils 30 von 80 Partien stiehlt der Runner in den ersten drei
Runner-Zügen mindestens eine Agenda aus HQ oder F&E. Nur drei
Partien unterscheiden sich zwischen F und T. Keine wechselt den Sieger.
Auf Start 22 bevorzugt die neue Rechnung bei Aktion 16 den Geldklick
um drei Punkte. Die bestehende Bindung führt dennoch das zweite
ICE vor HQ aus. Die Toleranz des Folgeauftrags bleibt damit selbst
bei gleichbleibendem Schutz entscheidend.

### Vier frühere Stellungen als Gegenproben

- **23** Auf den ersten Schutz von HQ folgt in T ein Geldklick. Das
  zweite ICE hätte die gemessene Zugriffsgefahr nicht gesenkt. Am Ende
  des Zuges bleiben 15 statt 13 Credits. C verliert 3 zu 9, T gewinnt
  9 zu 4.
- **59** Die Wertung und der Effekt der Datenfort-Rückgewinnung
  bleiben erhalten. Beide Varianten verlieren 6 zu 8.
- **65** Aus der identischen alten Stellung bei Aktion 180 macht erst
  der aktivierte Einzug der BBS-Flüsterkampagne den Unterschied von
  13 zu zwölf Credits sichtbar. Der Wert steigt gegenüber dem Geldklick
  um einen Punkt. Dies allein hebt einen bestehenden Auftrag innerhalb
  der Toleranz von drei Punkten nicht auf. Die frei wiederholte Partie
  ändert sich schon bei Aktion 96. Eine gebundene Installation schiebt
  die tatsächliche Entnahme bis Aktion 98 auf. Beide Varianten verlieren.
- **69** Die Corp nimmt bei Aktion 99 erneut einen Credit.
  Die Corp installiert Oberst Fehlschlag bei Aktion 100 vor HQ.
  Das Ergebnis bleibt 2 zu 8.

Die neue Engine-Vorschau bindet in den 13 früheren Rez-Stellungen
alle 55 Verkaufsziele an das konkrete ICE. Die unmittelbar
vorangehenden Zustands-Hashes stimmen dort mit der Vorserie überein.
Für andere Zwischenstände der drei früheren Partien gibt es nach
Engine-Änderungen 62 Hashabweichungen. Der gesonderte Abgleich der
gespeicherten Befehle mit der aktuellen Engine bestätigt Ereignisse
ohne Hashfeld, Credits, Klicks und Zufallsziehungen. Diese historischen
Kontrollen gehören nicht zu den 240 neuen Partien.

### Verkauf und Erhalt des ICE

Bei fünf Credits, zwei gerezzten ICE, jeweils gesichertem Restschutz
und Syd auf der Hand unterscheiden sich die Wege abhängig vom Bedarf.
Bei sieben Credits genügen nach der Installation zwei Geldklicks.
Bei neun kann der Weg über Installation, Rez, Verkauf und einen
Geldklick zehn Credits erreichen. Drei Geldklicks bringen acht und
erhalten beide ICE. Beide Zugenden erzielen neun Stellungspunkte.
Ab zehn Credits verlangt die Wirtschaft mehr als der Verkauf
unmittelbar deckt. Die nachgeschaltete Einnahme zählt beim Zulassen
des Verkaufs noch nicht. Diese konstruierte Gegenprobe trennt die
Kostenrechnung von der Häufigkeit eines Verkaufs im freien Spiel.

Mit Syd verlieren alle Varianten alle 24 Starts. T bietet die
Installation in 155 von 191 freien Fenstern mit legaler Installation
an. Es gibt elf direkte Installationen sowie eine per Effekt.
98 von 99 möglichen Rez-Fenstern enthalten das Angebot. In der
separaten Gegenprobe nach dem Rez bildet die Vorschau alle 372
legalen Verkaufsziele über diese Fenster ab. Tatsächlich kommt es
zu einem Rez über einen Effekt und keinem Verkauf. In dem einen
freien Fenster mit realer Verkaufsmöglichkeit fehlt für alle sechs
Ziele ein offener Auftrag.

Von 264 Angeboten zur Verkaufsvorbereitung haben 37 einen bestätigten
Restschutz. Nur bei einem davon deckt der Verkauf einen offenen Bedarf.
Auf Start 79 fehlt bei Aktion 137 ein Credit für Forderungseinzug.
Die Suche prüft auch den Verkauf. Der Verteidigungsweg lässt sich
nicht vollständig bewerten. Die Metaebene enthält sich wegen der offenen
Informationsgrenze. Die Corp kommt mit einem gewöhnlichen Geldklick
von vier auf fünf Credits, spielt die Operation und beendet den Zug mit
zehn Credits. Die beiden betrachteten ICE bleiben erhalten. Dieser Fall liefert keinen
Grund, der Kombination einen pauschalen Bonus zu geben.

### Nachprüfung und Konsequenzen

Der Stand `f8cefa47c7` korrigiert die Behandlung der Reserve,
überspringt den zusätzlichen Rez-Zweig einer nicht finanzierenden
Verkaufsvorbereitung und prüft nach der Vorbereitung eine unmittelbar
folgende Auszahlung derselben Karte früher im bestehenden Suchbudget.
In der alten Stellung 65 erreicht die korrigierte Fassung schon bei
Aktion 178 alle fünf Zugenden. Die Kampagne mit zwei Auszahlungen
bekommt −8 Punkte, die übrigen Wege jeweils −4. Bei Aktion 180
bleibt der Vorteil von 13 gegenüber zwölf Credits sichtbar.
Auf dem neuen Start 35 bleiben nach neun Credits für ICE nur vier
für eine Reserve von fünf. Der bisher fälschlich vergebene
Überschusspunkt entfällt. Der Wert sinkt von −135 auf −136.
Die beiden anderen Wege haben weiterhin −150 und −145 Punkte.

Für die Nachprüfung wurden sämtliche 66 Partien mit einer berechneten
Auszahlung oder einem Installationsangebot für eine betroffene Kampagne
erneut frei gespielt. Dabei wurden 19.914 Befehle auf denselben Starts
geprüft. In 16 Partien änderte sich die Befehlsfolge.
Kein Sieger änderte sich. Diese ausgesuchten Kontrollen bilden keine
zusätzliche unabhängige Stichprobe. Die unveränderte Primärserie
bleibt für die Entscheidung maßgeblich.

In der Hauptserie werden 428 der 596 von T nachgeprüften Folgeschritte
mit passendem Befehl und Restbudget ausgeführt. Bei 55 fehlt das
vorgesehene Angebot, darunter 51 Installationen und vier Entwicklungen.
18 der 51 scheitern an der Finanzierung des Schutzes einer Agenda.
Die Nachprüfung auf Start 44 zeigt, wie das den Vergleich verzerrt.
Bei Aktion 250 bekommt die Installation von Syd den Wert einer Folge
mit anschließender Agendainstallation und Entwicklung. Bei Aktion 251
verweigert das Wertungsmodul die Installation wegen der Schutzkosten.
Der nächste Versuch sollte diese konkrete Prüfung für das Zielfort
bereits vor der Bewertung der Folge ausführen.

Im Vordergrund steht die Wahl zwischen einem konkret
geschützten Wertungsfenster, einer bezahlbaren Abwehr des
entscheidenden Zugriffs und einer tatsächlich dafür notwendigen
Einnahme maßgeblich. Als Gegenprobe zuerst die drei Siegerwechsel
und den gebundenen Schutz auf Start 22 prüfen. Festhalten, welche
Angebote bei einem Punkt vor dem Runner-Sieg überhaupt den Zugriff
senken, ob die Corp vor dem Ende ihres Decks noch werten kann und
welche Folge nach dem Geldschritt wirklich erreicht wird.
Für ein Training bleiben freie, vollständig messbare Alternativen
und vom Versuch getrennte Prüfstarts nötig. Die Serie hat keine
neuen Gewichte erzeugt.

### Lokaler Nachweis

Die Paarungen 1411 bis 1420 belegen 80 gemeinsame Starts mit 240
regulär abgeschlossenen Partien und 59.837 erneut ausgeführten
Befehlen. Keine Partie wurde ersetzt. Die erneute Ausführung mit der
Engine bestätigt Zustands-Hashes nach jeder Aktion, Ereignisprotokoll
und Zufallsziehungen. Die Auswertung prüft zusätzlich die Planbindung,
die Bewertungswerte und die identische Sicht vor der ersten Abweichung. Pro Start zählt die Registry eine Partie mit zwei
Vergleichsläufen. Die zusätzlichen Nachprüfungen stehen separat im
Bericht. Die reguläre KI und die Karten blieben unverändert.

Der lokale Bericht liegt unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Kartenfolgen.html`.
Das Studienverzeichnis
`data/local/learned-evaluation/corp-kartenfolgen-20261216/`
enthält die vollständigen Partien und `Corporation-Kartenfolgen.zip`.
Die ZIP-Datei enthält die Deckstände, den Versuchsplan, die Skripte,
Prüfbelege und Summen. Die komprimierten Einzelverläufe bleiben separat.
Die alten Kontrollstellungen benötigen das Nachbarverzeichnis
`corp-folgeangebote-20261216`.

Auf dem Stand `8d1f94ddb8` mit installierten Worktree-Abhängigkeiten
prüfen folgende Befehle die eingefrorene Serie.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-kartenfolgen-20261216'
node --import tsx "$studie/engine.cjs" trial 0 1
node --import tsx "$studie/pruefen.cjs"
node --import tsx "$studie/statistik.cjs" trial
node --import tsx "$studie/syd.cjs" new
node --import tsx "$studie/verkauf.cjs"
node --import tsx "$studie/zustaende.cjs"
python -B -X utf8 "$studie/daten.py"
python -B -X utf8 "$studie/folgeschritte.py"
```

Auf `f8cefa47c7` gelten für die Kontrollrechnung zusätzlich
`node --import tsx "$studie/bestaetigen.cjs"` und
`python -B -X utf8 "$studie/kontrollrechnung.py"`. Die gespeicherten
Belege bleiben jeweils an den untersuchten Commit gebunden.

## Planbarkeit und verbleibende Wertungszüge

Der Versuch auf `859db8f402` vergleicht die bisherige experimentelle
Corp mit zwei Erweiterungen. Die reguläre KI bleibt unverändert.
Der [Planvertrag](corp-plan-contracts.md#folgeangebote-vor-der-wahl-prüfen)
beschreibt die Vorprüfung, die [Bewertung](corp-plan-decisions.md#restzeit-punktestand-und-unmittelbare-gefahr)
die Kosten einer Gefährdung und den verbleibenden Wertungshorizont.

### Dieselbe Stellung vor und nach einem Geldschritt

Die historische Nachprüfung beginnt beim tatsächlich gespielten
Einstieg. Sie spielt die Befehle mit der Engine bis zur alten Stellung
erneut und bindet den vorhergesagten nächsten Befehl anhand der
nativen Vorschau. Die isolierte Rekonstruktion hat kein fortgeschriebenes
Planportfolio der alten Partie.

- Von 55 früher fehlenden Angeboten scheitern 50 bereits an der
  aktuellen Prüfung der Planmodule. Darunter sind alle 18 ursprünglichen
  Fälle mit zu teurem Agendaschutz und alle sieben zurückgestellten
  Installationen auf dem letzten Klick.
- Bei vier weiteren Folgen weicht die Agenda vom protokollierten
  Auftrag ab. Zu den drei Finanzierungen auf den Starts 54, 57 und 66
  kommt der Schutz auf Start 6. Die neue Suche prüft die Identität des
  Empfängers anhand des Wertungsprojekts. Im erneuten Spiel auf Start
  66 bleibt der Einstieg bei Aktion 81 erhalten. Jetzt folgt die zum
  Auftrag passende Installation. Erst bei 83 ändern sich die Befehle.
- Auf Start 32 lässt die zusätzliche Fortprüfung ein früher
  verworfenes ICE zu. Eine positive Prüfung des Planmoduls ist keine
  Garantie für ein späteres Angebot. Weitere Prioritäten und die
  tatsächlich gebildeten Planbindungen bleiben wirksam.

Die Gegenproben mit vollständiger Partie sind vom neuen Vergleich
getrennt. In der alten Stellung 44 bei Aktion 250 bekommt Syd wegen
der nicht finanzierbaren Folge nur noch −384 Punkte. Die Corp wählt
den Geldklick mit −373. Am nächsten Schritt greift ein Vorrang. Die
Partie endet weiterhin 0 zu 8. Auf Start 22 ist der Geldklick bei
Aktion 16 um drei Punkte besser. Innerhalb der bisherigen Toleranz
bleibt das zweite ICE vor HQ gebunden.

Bei den drei früheren Siegerwechseln bleibt der Sieger der korrigierten
Vergleichsfassung jeweils erhalten. Auf Start 15 wählt die Corp bei
Aktion 209 eine Installation für die Wertung. Bei noch 23 Karten in
F&E besteht zu diesem Zeitpunkt keine unmittelbare Ziehfrist. Die
Corp verliert diesmal 0 zu 9 durch Punkte. Auf Start 35 erlauben
alle drei gemessenen Zugenden bei Aktion 72 und sechs Runner-Punkten
einen potenziell entscheidenden Zugriff. Ein höherer Abschlag für
diese Gefahr ändert die Reihenfolge nicht. Auf Start 76 bleibt der
gesamte Verlauf bis zum Sieg mit 8 zu 3 identisch.

### Training und Prüfung auf unbekannten Decks

Die vorige Serie liefert 98 verschiedene Befehlsverläufe aus 80
Starts. Doppelte Verläufe desselben Starts zählen einmal. Von 1.788
freien Vergleichen besitzen 980 vollständig messbare Zugenden. Bei
603 Vergleichen aus 74 Starts stimmen auch sämtliche Schritte der
gewählten Folge mit den ausgeführten Befehlen und Restbudgets überein.
Das Netz lernt für diese Zugenden den späteren Sieg der Corp. Die
übrigen Optionen erhalten kein Ergebnis. Mehrere Beispiele einer
Partie und unterschiedliche Verläufe desselben Starts sind voneinander
abhängig. Das Trainingsgewicht des Netzes summiert sich je Start auf
denselben Wert.

Die 20 Eingaben beschreiben unter anderem Punkte, F&E, Geld, sichtbare
Breaker, Zugriffsgefahr, den bisherigen Angriffsschwerpunkt und vier
automatisch erkannte Deckstrategien. Die Deckkennung dient ausschließlich
der Gruppierung. Das Modell hat sechs verdeckte Einheiten mit
Tanh-Aktivierung und einen logistischen Ausgang. Es wird in 240
Durchgängen mit fester Initialisierung und L2-Regularisierung trainiert.

In jedem der acht Prüfläufe bleibt ein vollständiges Corp-Deck außen
vor. Der mittlere quadratische Fehler der Siegprognose, zunächst je
Start und dann über alle Starts gemittelt, beträgt 0,323 für die
Grundquote des Trainingsbestands, 0,246 für die vorhandene lineare
Regression und 0,284 für das Netz. Kleinere Werte sind besser.
Die lineare Referenz gewichtet bei der Anpassung jedes Beispiel
gleich. Die Prüfung aller drei Verfahren gewichtet die Starts gleich.
Die Stichprobe reicht bisher nicht für einen Vorteil des Netzes.
Das Ergebnis einer gespielten Folge beantwortet zudem nicht, ob eine
verworfene Alternative in derselben Stellung besser gewesen wäre.

### Freie Partien auf neuen Starts

Nach der Deckprüfung wurde das Netz mit allen 603 Beispielen
trainiert und vor dem ersten neuen Start eingefroren. Die zehn
Paarungen 1421 bis 1430 mit acht Corp-Decks und jeweils zwei neuen
Seeds verwenden Originalset, Proteus und Classic. Drei Paarungen
betreffen Syds ICE-Pfandhaus. Die neuen Starts sind unabhängig vom
Training gezogen, die Deckpaarungen sind bereits bekannt. Für jeden
Start haben C, F und T denselben Ausgangszustand und denselben frei
spielenden Runner auf Schwierigkeit „Schwer“.

| Variante | Siege | Freie Vergleiche | Messbare Zugenden | Folge ausgeführt | Angebot fehlt |
| --- | ---: | ---: | ---: | ---: | ---: |
| C · bisheriger Versuch mit korrigierten Einnahmen und frühem Schutz | 10 | 351 | 200 | 111 von 154 | 8 |
| F · zusätzlich Planprüfung und Wertungsfrist | 11 | 345 | 196 | 113 von 151 | 1 |
| T · zusätzlich Netz | 11 | 345 | 196 | 113 von 151 | 1 |

Bei den Installationen und Entwicklungen sinkt die Zahl fehlender
Angebote von sieben bei 54 Schritten auf null bei 48. Von diesen
Schritten werden 28 beziehungsweise 30 wie geplant ausgeführt.
Nach einer Geldaktion fehlt das direkte Folgeangebot sechsmal in C
und einmal in F. Beide Varianten führen je 35 dieser Folgeschritte
wie vorgesehen aus. Die Verbesserung der Angebotslage überträgt
sich also nur zum Teil auf tatsächlich ausgeführte Folgen.

Zwischen C und F ändern sich fünf Befehlsverläufe. Einmal wechselt
der Sieger, mit Syds ICE-Pfandhaus gegen R&D Interface Dig auf
Start 4. Bei Aktion 286 würde der Geldklick die vier Credits für
eine Agenda in Fort 4 bereitstellen. Die frühere Prognose rechnet den
Fortschritt einer anderen Agenda in Fort 3 an. F erkennt den
Zielwechsel und installiert die Agenda in Fort 3 sofort. Der zweite
Klick entwickelt die Agenda. Alle angebotenen Zugenden erlauben
einen potenziell siegbringenden Zugriff. Der Runner stiehlt diese
Agenda später tatsächlich. Nach weiteren Entscheidungen beider
Seiten gewinnt die Corp 8 zu 6, in C verliert sie 6 zu 8.
Der Siegerwechsel lässt sich nicht der ersten Entscheidung allein
zuschreiben.

Bei sechs Runner-Punkten gibt es in F 15 messbare Vergleiche.
In keinem bietet eine Alternative Sicherheit vor einem entscheidenden
Zugriff, während eine andere ihn erlaubt. Über alle Punktestände
besteht diese Wahl dreimal und F vermeidet die Gefahr jedes Mal.
Auch C erkennt alle vier solchen Gelegenheiten auf seinen Verläufen.
Zwei messbare Vergleiche in F bieten die Wahl eines geschützten
Schlussfensters und in beiden wählt F diesen Weg. Keiner der
messbaren Vergleiche fällt in die letzten beiden Karten von F&E.
Die Wirkung der knappen Ziehfrist ist in dieser Serie offen.

### Wirkung der beiden Bewertungen

In sechs der 196 messbaren Vergleiche von F unterscheidet der neue
Beitrag für Restzeit und unmittelbare Gefahr die Optionen. Sein
nachträgliches Herausrechnen aus den feststehenden Zugenden ändert
keine erste Wahl. Diese Rechnung erfasst nicht, ob die Suche für
denselben Einstieg schon zuvor eine andere Folge bevorzugt hat.
Ein eigener Wirkungstest müsste dafür auch die Suche ohne den
zusätzlichen Beitrag wiederholen.

Das Netz ändert in 24 Vergleichen Zahlenwerte. Der größte tatsächlich
vergebene Abschlag beträgt vier Punkte. Kein Vorschlag vor der
Planbindung ändert sich, alle 20 Verläufe von T stimmen mit F überein.
Bei 130 vollständig ausgeführten Folgen aus 19 neuen Starts beträgt
der mittlere quadratische Fehler 0,256 für die Grundquote, 0,206 für
die lineare Schätzung und 0,226 für das Netz. Die wiederholten Folgen
in T liefern keine zusätzlichen unabhängigen Beispiele. Das Netz
bleibt ein Versuch. Es gibt keinen Beleg dafür, dass es die Wahl
zwischen zwei konkreten Plänen verbessert.

### Gemeinsames Baubudget und konkrete Operationsziele

Die Versuchsserie bleibt auf dem vorab festgelegten Stand. Die
Korrektur auf `6382c74066` prüft die beiden verbliebenen Arten
von Abweichungen separat.

Auf Start 32 der Vorserie teilen sich mehrere mögliche Bauorte
dasselbe Kontingent für den Hintergrundausbau. Die Vorschau
übernimmt das verbleibende Budget vom Fortmodul und führt es je
Weg fort. Bei Aktion 96 fällt die zweite Installation weg. Nach dem
ersten ICE folgt der Geldklick. Die Corp verliert weiterhin 5 zu 7.

Im neuen Start 9 wurde nach dem Geldklick bei Aktion 192 der
Fortschritt einer Operation mit einer anderen Zielvariante
eingerechnet. Bei gleichem Preis und gleicher Quelle muss nun
die konkrete Variante zum aktuellen Angebot des zuständigen Moduls
gehören. Die Corp installiert stattdessen in Fort 3. Am nächsten
Klick unterbricht das Ziehen den vorgeschlagenen Weg. Die Partie
endet 4 zu 8. Ein zulässiger Folgeauftrag kann auch nach der
Korrektur neu bewertet werden.

In den vier separat wiederholten Partien fehlt kein angeforderter
Folgeschritt mehr im Angebot. In den neuen Starts 4 und 5 bleibt
die gesamte Befehlsfolge von F einschließlich aller Zustands-Hashes
gleich. Keiner der vier Sieger wechselt. Diese gezielten Nachläufe
sind keine weiteren unabhängigen Prüfstarts. Für die korrigierte
Fassung liegt keine neue vollständige Vergleichsserie vor.

### Entscheidung und lokaler Nachweis

Die Planprüfung verbessert die Verfügbarkeit des erwarteten Angebots
und rechtfertigt weitere Vergleiche. Eine Steigerung der Spielstärke
ist bei einem einzigen Siegerwechsel offen. Die drei Paarungen mit
Syd enthalten die einzige zusätzliche gewonnene Partie. Der Stand
der regulären Corp bleibt unverändert.

Der [anschließende Vergleich](#gepaarte-strategiewahl) sollte für dieselbe vollständige Stellung
mindestens zwei zulässige Wege ab dem ersten abweichenden Schritt
durchspielen. Besonders geeignet sind die Wahl zwischen Wertung
und Absicherung bei sechs Runner-Punkten und die letzte bezahlbare
Wertung vor dem Pflichtziehen. Fehlt ein wirksamer Schutzweg, ist
zuerst zu klären, ob ihn die Engine überhaupt zulässt, ob Defense ihn
anbietet und ob er das gemeinsame Rez-Budget einhält. Das Ziel für
die nächste Modellprüfung ist die Ergebnisdifferenz zweier Wege.
Die lineare Schätzung bleibt die Vergleichsgröße. Neue Prüfstarts
müssen von diesen Entwicklungsfällen getrennt bleiben.

Der Bericht liegt lokal unter
`docs/Berichte/2026-12-16_NETGRID-Corporation-Planpruefung.html`.
Die Registry führt 20 Referenzpartien mit je zwei Vergleichsläufen.
Die Engine bestätigte alle 13.721 Befehle mit Zustands-Hashes,
Ereignisprotokoll und Zufallsziehungen. Vor dem ersten unterschiedlichen
Befehl stimmen die Eingaben überein. Kein Start wurde ersetzt.
Die Archivdatei `Corporation-Planpruefung.zip` im Studienverzeichnis
enthält den Bericht, Skripte und Prüfbelege. Vollständige Spielverläufe
liegen dort separat. Für Trainingsmaterial und Gegenproben werden
zusätzlich die Vorserie `corp-kartenfolgen-20261216` und für die
Deckvorbereitung `corp-stellungswert-20261216-b` benötigt.

Die folgende Prüfung nutzt auf `859db8f402` die gespeicherten
Nachweise, einschließlich der eingefrorenen Modellgewichte.

```powershell
$studie = 'C:/Projekte/NETGRID/data/local/learned-evaluation/corp-planpruefung-20261216'
python -B -X utf8 "$studie/beispiele.py"
node --import tsx "$studie/training.cjs"
node --import tsx "$studie/historie-final.cjs"
node --import tsx "$studie/engine.cjs" trial 0 1
node --import tsx "$studie/pruefen.cjs"
node --import tsx "$studie/modell.cjs"
node --import tsx "$studie/blindtest.cjs"
python -B -X utf8 "$studie/daten.py"
```

Die separate Nachprüfung verwendet auf `6382c74066`
`node --import tsx "$studie/nachlauf.cjs" 32 9 5 4` und
`node --import tsx "$studie/fortbudget.cjs"`.

## Gepaarte Strategiewahl

In der [Vorstudie](#planbarkeit-und-verbleibende-wertungszüge) veränderte
das Netz in 24 Vergleichen Zahlenwerte und keinen ausgeführten Befehl.
Für die Folgestudie wurde deshalb der Unterschied zweier ausgespielter
Wege zum Lernziel. Im Training weicht die zweite Partie an genau einer
freien Entscheidung gezielt ab. Der Runner kann danach frei reagieren.
Von 200 Starts ergaben 172 ein gültiges Paar. 149 behielten den Sieger,
sechs kippten zugunsten und 17 zulasten der Corp. Die 23 Wechsel messen
die Wirkung der ausgewählten Alternativen vor dem Modelltraining.

Im unabhängigen Vergleich wirkten die eingefrorenen Modelle wiederholt
auf freie Entscheidungen mit vollständig bewerteten Zugenden. Beide
ergänzten denselben deterministischen Planvergleich um höchstens zwölf
Bewertungspunkte je Angebot. Die Referenz war diese experimentelle
Konfiguration. Ein eigener Vergleich mit der regulären KI steht vor
einer Einsatzentscheidung noch aus.

Die [Ergebnisse](../../runbooks/corp-paired-evaluation-v2-results.md)
weisen 23 Partien mit abweichendem Befehl für das lineare Modell und
19 für das Netz aus. Bei beiden zusätzlichen linearen Siegen war die
erste Abweichung ein Credit anstelle einer Installation. Die späteren
Entscheidungen waren frei. Daraus folgt kein allgemeiner Creditbonus.
Die zwei verlorenen neuronalen Partien begannen ihre Abweichung mit
einer anderen Installation. Für die nächste Studie haben breitere
Deckabdeckung und mehr aussagekräftige Wahlstellen Vorrang vor einem
größeren Netz. Die [Einsatzentscheidung](#7-einsatzentscheidung)
bleibt separat.

## 5. Beobachtung im Selbstspiel

Das eingefrorene Modell bewertet jede neue freie Abwägung aus 4a, während die
klassische KI allein entscheidet. Gleiche Prüfungen wie in Schritt 1 mit
aktivierter Berechnung wiederholen. Modellsignatur, Merkmalsversion,
erwarteten Vorteil und tatsächlich erfolgte Wahl lokal getrennt auswerten.
Halten der Absicht, vorübergehende Umpriorisierung und echten Strategiewechsel
getrennt ausweisen. Keine Veränderung der öffentlichen Ereignisse oder der
normalen Diagnostik.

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

Im Simulator ein vorab festgelegtes freies Fenster auswählen. Die
Empfehlung darf dort genau einmal das Vorhaben ändern. Den Wechselgrund und die erneute Prüfung festhalten.
Kein zweiter Bonus bei der Aktionsbewertung und kein erzwungener Wechsel
des langfristigen Siegwegs. Die Auswahl zwischen Geldbeschaffung,
Nachziehen, Schutz und Wertung gehört in den gemeinsamen Vergleich.
Die konkrete Ausführung und die Auflösung gebundener Auswahlen bleiben
bei ihren zuständigen Modulen.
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

Die folgende Tabelle und der Zwei-Prozentpunkte-Vorschlag beschreiben
den früheren Versuchsplan. Für G2 gelten die [Zuordnung von A, B und C
und die aktuellen Grenzen](corp-learning-plan.md#5-spielstärke-unabhängig-prüfen).

| Lauf | Corp | Runner | Zweck |
| --- | --- | --- | --- |
| R | Reguläre Corp auf dem festgehaltenen Ausgangsstand | Klassisch | Ausgangswert und Rückschrittsprüfung |
| A | Neue deterministische Corp mit gleicher Deckvorbereitung | Klassisch | Vergleich A gegen R |
| B | Neuronale Bewertung | Dieselbe klassische Fassung | Vergleich gegen die in 2g bestimmte stärkste klassische Fassung |
| C | Kombinierte Bewertung | Dieselbe klassische Fassung | Zusatznutzen gegenüber A und B |

Wenn die Deckvorbereitung bereits das Verhalten verändert hat, ihren
eigenen Effekt zuvor getrennt gegen die ursprüngliche klassische Fassung
messen. So bleibt der Zusatznutzen des Modells zuordenbar.

1. Alle vorab bestimmten Varianten auf identischen Deckständen, Regeln und Startseeds ohne erzwungene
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
3. Vorab Hauptvergleich und Umgang mit mehreren Vergleichen festlegen.
   Pro Startbedingung die Differenz der Corp-Siege berechnen. Innerhalb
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
| Deckbausteine oder Auslöser fehlen | Die automatische Ableitung oder Neubewertung getrennt testen und ihre Wirkung ohne Modell messen. |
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

Der [Einstieg](#einstieg-für-die-fortsetzung) ordnet die Lernversuche ein.
Die lokale Kurzfassung des damaligen Stands liegt im Hauptcheckout
unter `data/local/learned-evaluation/Stand.md`. Die
[Reproduktion](../../runbooks/corp-paired-training.md#reproduktion)
benennt die gebundenen Quellstände und die Trennung von V1 und V2.

- **Gemeinsame Planwahl, Schritt 1** im Hauptcheckout unter
  `data/local/learned-evaluation/corp-metaebene-20261214/Stand.md`
  und `docs/Berichte/2026-12-15_NETGRID-Lernende-Corporation-Metaebene.html`.
  Der Bericht trennt die 40 Pilotstarts von zusätzlichen Kontrollen
  und kurzen Gegenproben.

- **Planbindung und verdrängte Aktionen in 2f** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2f-corp-folge-20261214/Stand.md`
  mit `Versuchsplan.md`, `Zusatz.md`, `historie.json`, `auswertung.json`,
  `auswahl.json`, `auswahl-b.json` und dem lokalen Bericht
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Planbindung.html`.
- **Geldklick und Folgekosten in 2f** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2f-corp-fortschritt-20261214/Stand.md`
  mit `Versuchsplan.md`, `abnahme/manifest.json`, `vergleich.json`,
  `prueflauf.json`, `reichweite.json`, `auswertung.json` und dem lokalen Bericht
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Fortschritt.html`.
- **Schutz und Zeitdruck in 2e** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2e-corp-risiko-20261214/Stand.md`
  mit `Versuchsplan.md`, `abnahme/manifest.json`, `ergebnis-40.json`,
  `entwicklung-2f.json` und dem lokalen Bericht
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Risiko.html`.
- **Finanzierung oder Einbau in 2e** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2e-corp-vorhaben-20261214/Stand.md`
  mit `Versuchsplan.md`, `agenda-fenster.json`, `ergebnis.json` und dem lokalen Bericht
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Vorhaben.html`.
- **Zeit und Reihenfolge in 2e** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2e-corp-reihenfolge-20261214/Stand.md`
  mit `Versuchsplan.md`, `paar.json`, `ergebnis.json` und dem lokalen Bericht
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Reihenfolge.html`.
- **Planwahl und Gegenproben** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2d7-corp-planwahl-20261214/Stand.md`
  und `Versuchsplan.md` daneben. Der lokale Bericht liegt unter
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Planwahl.html`.
- **Erste Abnahme ab 2d.6** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2d6-corp-pilot-20261214/Stand.md`
  und `Versuchsplan.md` daneben. Das Unterverzeichnis `abnahme/` bindet
  die serielle Wiederholungsprüfung an Manifest, Aufrufer und Prüfsummen.
  Der lokale Bericht liegt unter
  `docs/Berichte/2026-12-14_NETGRID-Lernende-Corporation-Phase-2d6.html`.
- **Grundplan ab Phase 2d.2** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2d2-corp-planmodule-20261213/Versuchsplan.md`.
  Er ersetzt die Fortsetzung ab Start 9 in der alten Messfassung.
  Die früheren Pläne und die Auswertung unter
  `data/local/learned-evaluation/phase-2-corp-runde-1-20261213/`
  bleiben unverändert als Nachweis.
- **Technische Gegenproben aus 2c** stehen im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2c-corp-deckvorbereitung-20261213/Stand.md`
  sowie unter `data/local/learned-evaluation/phase-2c-corp-absicht-20261213/Stand.md`
  und `data/local/learned-evaluation/phase-2c-corp-ressourcen-20261213/Stand.md`.
- **Gegenprobe aus 2d.1** unter
  `data/local/learned-evaluation/phase-2d-corp-bewertung-20261213/Stand.md`.
  Die Modulzählung aus 2d.2 liegt beim neuen Plan unter `Stand.md`,
  `module.cjs`, `module.json` und `details.json`.
- **Gegenprobe aus 2d.3** im Hauptcheckout unter
  `data/local/learned-evaluation/phase-2d3-corp-angebote-20261213/Stand.md`
  mit `pruefung.cjs` und `messung.json`. Der Abschluss steht unter
  `data/local/learned-evaluation/phase-2d3-corp-abschluss-20261213/Stand.md`
  mit dem Einzelabgleich in `ausgang.json` und `abschluss.json`.
- **Erste Gegenprobe aus 2d.4** unter
  `data/local/learned-evaluation/phase-2d4-corp-wertungsforts-20261213/Stand.md`
  mit zwölf kontrollierten Verläufen in `messung.json` und der
  Wiederholung der technischen Starts in `referenz.json`.
- **Schutz und Wertungszeitpunkt in 2d.4** unter
  `data/local/learned-evaluation/phase-2d4-corp-schutz-wertung-20261213/Stand.md`
  mit den kontrollierten Zweigen in `messung.json`, den Reaktionen
  in `reaktion.json` und `frei-runner.json` sowie der unveränderten
  technischen Referenz in `referenz.json`.
- **Geldaktionen in 2d.4** unter
  `data/local/learned-evaluation/phase-2d4-corp-geldaktion-20261213/Stand.md`
  mit den Aufträgen und Anschlussaktionen in `referenz.json` sowie zwölf
  kontrollierten Verläufen in `vergleich.json`.
- **Imperiale Garde in 2d.4** unter
  `data/local/learned-evaluation/phase-2d4-corp-imperiale-garde-20261213/Stand.md`
  mit den Klick- und Preiskontrollen in `probe.json` und dem späteren
  F&E-Run samt Gegenproben in `kontrolle.json`.
- **Planbindung in 2d.4** unter
  `data/local/learned-evaluation/phase-2d4-corp-planbindung-20261213/Stand.md`
  mit dem Vergleich der 29 technischen Verläufe in `befund.json` und
  der Wiederholungsprüfung in `vergleich.json`.
- **Erste produktive Fristprüfung in 2d.5** unter
  `data/local/learned-evaluation/phase-2d5-corp-planbindung-20261213/Stand.md`
  mit den 29 Vergleichsverläufen und den vier technischen Referenzläufen.
- **Gemeinsame Zielwahl in 2d.5** unter
  `data/local/learned-evaluation/phase-2d5-corp-zentralen-20261213/Stand.md`
  mit 19 kontrollierten Verläufen, den vier technischen Starts und
  der Wiederholung der Bindungsprüfung.
- **Finanzierung in 2d.5** unter
  `data/local/learned-evaluation/phase-2d5-corp-finanzierung-20261214/Stand.md`
  mit vier technischen Starts und 16 Zeit- und Budgetvarianten pro Fassung.
- **Vor dem Neustart** die Prüfsummen des lokalen Versuchsplans
  und den festgehaltenen Messstand prüfen. Die Kontrollen aus Schritt 1
  bleiben außerhalb der Pilot- und Prüfbestände.
- **Je Versuch** unter `data/local/` einen eigenen unversionierten Ordner für
  Manifest, Prüfsummen, Datentrennung, Modellspezifikation und Messergebnisse
  vorsehen. Für G2 gelten der separate Arbeitsordner und die gezielte
  [Freigabe synthetischer Trainingsdaten](../../runbooks/corp-g2-dot-sicherung.md).
  Übrige Rohdaten und private Nachweise bleiben außerhalb von Git.
  Für den gepaarten Versuch sind die [eingefrorenen Modellparameter](../../runbooks/corp-paired-training-models.json)
  zusammen mit Manifest und aggregierten Ergebnissen versioniert.
  Andere Gewichte bleiben standardmäßig lokal.
  Paarungsberichte gehören nach `docs/Berichte/`. Für vollständige Serien
  gelten [Registry und Sicherung](../../runbooks/ai-selfplay-evidence-registry.md).
  Trainingszeilen und kontrollierte Zweige zählen nicht als neue Wertungsspiele.
- **Je Abschluss** Fragestellung, geprüfte Fassung, Nenner, Ausfälle, Ergebnis,
  Unsicherheit, Kosten und nächste Entscheidung in einer kurzen Ergebnisnotiz
  zusammenführen. Dauerhafte Erkenntnisse in die zuständige Quelle übernehmen.
- **Prüftiefe** zunächst auf den betroffenen Daten- oder Entscheidungspfad
  begrenzen. Bei Änderungen gemeinsamer Typen und Grenzen Typecheck, Struktur-
  und betroffene Paketprüfungen einplanen. Lokale KI-Gesamtläufe gemäß den
  [Testregeln](../../runbooks/testing.md#prüftiefe-wählen) nur auf
  ausdrücklichen Nutzerauftrag starten.
  Integration nach `main` bleibt ein gesonderter Auftrag.
