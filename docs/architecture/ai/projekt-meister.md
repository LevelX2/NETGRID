# Projekt Meister – Oldboy Bot und Maestro Bot

**Maestro soll besser entscheiden, wofür die Corporation ihre knappen
Klicks und Credits einsetzt.** Was kann sie noch rechtzeitig werten,
welchen Verlust muss sie verhindern und welcher andere Siegweg bleibt offen?

## Arbeitsstand

„Meister 2“ setzt dieses Projekt mit Schwerpunkt Maestro fort. Die
[Engine-Optimierung Meister Proper](../engine/optimierungsplan.md) ist ein
eigenes Vorhaben.

**Bezugsstand `ca71b663db` vom 29.12.2026.** Nach der Prüfung der zehn gemeinsamen
Corp-Planmodule wurden die Arbeiten bis S und T in `main` übernommen. **Oldboy Bot bleibt Standard.** Maestro Bot H
ist als Variante wählbar. Die früheren Vergleichsserien belegen keinen
allgemeinen Spielstärkevorteil der inzwischen geänderten Bots.

[Ergebnisse](#was-bisher-erreicht-wurde) ·
[Fortsetzung mit Maestro](#fortsetzung-mit-maestro) ·
[Offene Entscheidungen](#offene-entscheidungen-und-prüfkriterien) ·
[Unterlagen und Nachweise](#unterlagen-und-nachweise)

## Ziel und Grenzen

| Zuständigkeit | Was für Meister gilt |
| --- | --- |
| Engine | Liefert legale Aktionen, Preise und Regeln. Sie prüft jede eingereichte Aktion erneut. Für die Wahl zählt die damals zulässige Sicht der Corp. Die vollständige Partie steht nur der nachträglichen privaten Analyse zur Verfügung. |
| Gemeinsame Planung | Die Planmodule ermitteln ausführbare Wege, Orte, Kosten, Fristen und Risiken. Der Zugplaner wahrt Pflichten, laufende Vorhaben und gebundene Mittel. Sachfehler an der Quelle beheben und mit beiden Bots prüfen. |
| Oldboy Bot | Seine [Vorauswahl](corp-plan-decisions.md) dient als Vergleich. Korrigierte gemeinsame Fakten und Angebote können seine Züge ändern. Seine eigenen Regeln für Vorrang und Auswahl bleiben erhalten. |
| Maestro Bot H | [Vergleicht zusätzlich die Folgen freier Angebote](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten). Das beste bewertete Zugende vertritt den jeweiligen ersten Schritt. Auch bei gleichem Anfang können Ziel, Empfänger und benötigtes Geld verschieden sein. |

Beide Bots arbeiten regelbasiert. „KI“ bleibt im Projekt neuronalen Netzen
vorbehalten. Die [Variantenwahl](controller-contract.md#corporation-ki)
und die [Einstellungen von H](../../../packages/ai/src/runtime/maestro.ts)
bestimmen, was im Spiel aktiv ist. Die Paketbuchstaben A bis T bezeichnen
Arbeitsschritte. Sie sind keine wählbaren Bot-Versionen.

### Wie weit die Planung reicht

Die [Deckstrategie](../../../packages/ai/src/strategic-intent-state.ts)
gibt die Richtung vor. Einzelne [Kampagnen](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
überdauern den Runner-Zug. Im Restzug prüft H pro Vergleich bis zu 24
Projektionen mit höchstens vier Schritten je Weg. Für installierte Agenden
schätzt die [Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
auch Termine in den nächsten beiden eigenen Zügen. Ob der Runner den
erwarteten Weg nimmt und ob die Corp den vorgesehenen Schutz bezahlt,
bleibt bis zum tatsächlichen Spiel offen.

## Was bisher erreicht wurde

In [80 Geldentscheidungen aus 24 früheren Partien](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
erreichte beim ersten Klick jeweils nur ein Angebot den strategischen
Vergleich. In acht später untersuchten Entwicklungsstarts (`f7e29fad28`)
war bei 171 Entscheidungen ein Agendaeinbau legal. In 155 davon schieden
alle Einbauten vor der Strategiewahl aus. Darunter waren berechtigte
Ausschlüsse. Der [Entscheidungsbericht](corp-decision-diagnostics.md#mehrere-partien-auswerten)
trennt Angebot, ersten Ausschluss, Vorschau, Wahl und Vollzug.

### Modulprüfung und Reviewauftrag

Die [Modulprüfung](../../runbooks/corp-plan-module-review.md) führte zu Korrekturen und
gemeinsamen Berechnungen für HQ-Schutz und Finanzierung. Eine gemeinsame
Auskunft braucht dieselbe Sicht, Frist und Kostenbasis. Die Abwägung
bleibt beim zuständigen Plan.

### Befund der 80 Starts

In B2 gewann die Corp auf 79 vollständigen Paaren 22-mal mit Oldboy und
21-mal mit H. Fünfmal wechselte der Sieger. Start 63 entfiel für beide
Bots, weil Oldboy die Grenze von 600 Befehlen erreichte.

### B2.1 nach der Modulprüfung

[80 neue Entwicklungsstarts](../../../scripts/meister-b21/README.md)
deckten 32 Paarungen mit fester Runner-Fassung ab. Nach Korrekturen an
der Vorschau und der Zielzuordnung wurden zwei Starts nachgeholt.

| Messung | Paare | Corp-Siege Oldboy / H | Gleiche Befehlsfolgen |
| --- | ---: | ---: | ---: |
| B2.1 auf `68e9fc74c6e` | 78 | 21 / 24 | 48 |
| 029 und 053 auf `a5c17788789` | 2 | 1 / 0 | 0 |
| Separater Einbauversuch auf `01abd578b55` | 32 weitere | 9 / 8 | 22 |

B2.1 ergab zusammen 22 zu 24 Siege mit sechs Siegerwechseln. Seit B2
änderten sich Starts und Spielcode beider Seiten. Die zusätzliche
Versuchsregel zum Einbauzeitpunkt änderte gegenüber H keinen Befehl und
blieb aus. Alle 96 Replays dieser Serie stimmten. Die Finanzierungsänderung
folgte erst danach.

### Finanzierung nach der Korrektur

Seit `c3da276756d` berücksichtigt der [Schutzvergleich](corp-plan-contracts.md#schutzreserve-bei-einem-planwechsel)
bezahlte Subroutinen, günstigere wirksame Abwehr und tatsächlich freie
Geldklicks. 051/308 bezeichnet Start 051, Befehlsindex 308.

| Stellung | Wahl beider Bots an der ursprünglichen Stelle | Warum |
| --- | --- | --- |
| 051/308 | Grundgeld, danach 14 Credits | Der andere Einbau hätte nur elf für den HQ-Schutz zu 13 Credits gelassen. |
| 072/185 | Elena Laskova entsorgen, sechs Credits behalten | Riddler genügt mit zwei Credits zur Aktivierung und zwei für die Subroutine. |
| 013/99 | Priority Requisition entwickeln | Eine aktive Crystal Wall reicht bereits aus. |

Sechs Einzelentscheidungen und sechs frei gespielte Partien bestätigten
ihr Replay. Kein Sieger wechselte. Nur 051 erreichte die Prüfstelle mit
identischer Vorgeschichte. Bei 072 und 013 wichen die freien Partien früher ab.

### Was die Gegenproben zeigen

#### Ortsprobe 3/138

Mit derselben *Wall of Ice* vor dem bestehenden Fort verlor H 6 zu 7,
vor einem neuen Fort 3 zu 8. Die untersuchte Kopie blieb beide Male
inaktiv. Eine zweite stoppte im Gegenlauf einen Run.

#### Finanzierung und Planwechsel in 3/213

Im Gegenlauf führte der Weg über ICE zur Wertung von *Corporate War* mit
elf Credits. Die Corp verlor ihr gesamtes Guthaben. Bei sofortigem Einbau
der Agenda blieben nach der Wertung 24 Credits und ein Klick, mit Grundgeld
zuerst 25 Credits und kein Klick. Ein Aufschub bei 3/228 verlor sofort
die Partie.

Die Nachrechnung auf `d3b53cd945` trennte die Ansprüche zweier Agenden.
Direkteinbau und Grundgeld erreichten denselben Höchstwert. Nur der
Direkteinbau hielt die Auszahlung in beiden geprüften Fortsetzungen offen.
Daraus folgt eine Prüffrage für die heutigen Vergleiche. Wie oft nutzt die
Corp das finanzierte Ziel tatsächlich, und wann lohnt sich eine Umwidmung?

## Fortsetzung mit Maestro

### Was die Neubewertung geändert hat

In zehn der 32 weiteren Paare unterschieden sich die Befehle. Beim ersten
Unterschied nahm H achtmal Grundgeld, Oldboy einmal. Die Gegenproben auf
`833e43510d` sprechen gegen eine pauschale Abwertung des Geldklicks.

| Gegenprobe | Tatsächlich beobachtete Folge |
| --- | --- |
| Fenster 15/159 und 15/160 | H nahm zweimal Geld und verlor 0 zu 9. Wurde nur bei 159 oder nur bei 160 die Entwicklung vorgegeben, wertete H *Data Fort Remapping* im Folgezug und gewann 7 zu 5. Beide Eingriffe haben denselben Ursprung. |
| Fenster 25/79 | Bei derselben Wahl zwischen Entwicklung und Geld verloren beide Bots 2 zu 7. |
| B2.1 004/22 | Im Gegenlauf gewann die Corp nach dem Geldklick durch Flatline. Sie lehnte zwei bezahlbare Aktivierungen ab. Das Geld bezahlte nach einem Diebstahl die Operationen. Die Schutzannahme der Vorschau erklärte den Sieg nicht. |
| B2.1 045/39 | Geld gewann 8 zu 0, sofortiger Einbau verlor 4 zu 10. Beide Wege werteten später dieselbe andere Agenda. |

Für jede Wahl sind Vorhersage, tatsächlicher Einsatz der veranschlagten
Mittel und Ergebnis getrennt zu prüfen.

### Änderungen in der gemeinsamen Planung und in Maestro

Die Übernahmen `1fbed6f033` und `f45db2cca7` umfassen die Folgearbeiten
bis S und T (`8e513008a0`). Die wichtigsten Änderungen sind hier nach
Spielentscheidung zusammengefasst.

- **Geld und Kampagnen.** Die Bots können einen freien Geldklick bei
  einer konkreten Anlagemöglichkeit neu bewerten. Der Plan unterscheidet
  sofort nutzbare Mittel, [bedingtes Einkommen](corp-plan-contracts.md#aufbaupfad-für-bedingtes-zugbeginn-einkommen)
  und die spätere Aktivierung.
- **Agenda oder Fort.** H kann [frühe Wertungsforts](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks),
  weitere Standorte und Einbauten nach freier Einnahme prüfen. Der
  Folgeeinbau muss am entstandenen Fort mit dem richtigen ICE und den
  dann verfügbaren Mitteln ausführbar sein.
- **Mehrere Wertungsziele.** H vergleicht unter den geltenden Bedingungen
  [Einbauten am letzten Klick](corp-plan-contracts.md#einbau-am-letzten-klick)
  und die [Entwicklung zweier installierter Agenden](corp-plan-contracts.md#entwicklung-zweier-installierter-agenden).
  Fristen und Fortschritt gehören zur jeweiligen Agenda. Gemeinsame
  Kosten zählen einmal. Sich ausschließende Wertungen werden getrennt bewertet.

Die [gezielten Spielfälle](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
prüfen konkrete Entscheidungen. Die offenen Fragen betreffen vor allem
Übertragbarkeit und Spielstärke.

## Offene Entscheidungen und Prüfkriterien

**Für die Übergabe an Meister 2** die Befunde zu A bis T mit ihren
tatsächlichen Prüfständen abgleichen. Bereits gelöste Fälle mit dem
Nachweis abschließen. Für die übrigen Fälle die erste abweichende Wahl,
den Gegenfall und die nächste Entscheidung festhalten.

1. **Stimmt die Vorschau mit der Ausführung überein?** Am selben Ursprung
   nur die fragliche Wahl ändern und danach beide Seiten frei spielen
   lassen. Wurden die veranschlagten Credits tatsächlich benötigt? Blieb
   die Wertung erreichbar? Bei früherer Abweichung die historische
   Einzelentscheidung und den neuen Gesamtverlauf getrennt ausweisen.
2. **Reicht die heutige Planung über den Runner-Zug?** An einem konkreten
   Vorhaben Fortsetzung, Wechsel und Aufgabe bei neuer Gefahr vergleichen.
   Dasselbe Ziel nach Neuberechnung aus zulässiger Sicht und Historie
   prüfen. Zusätzlichen Speicher nur bei verlorenem Ziel,
   tiefere Suche nur bei einer belegten Grenze der Vorschau erwägen.
3. **Spielt Maestro besser?** Bei wiederholbaren Änderungen der Wahl das
   bisherige und das geänderte H sowie Oldboy auf frischen Starts gegen
   denselben Runner vergleichen. Die gemeinsamen Module konstant halten.
   Mindestgewinn, Umfang, Deckfamilien, Suchbudget und zulässige Mehrzeit
   vorab festlegen. Bekannte Fälle bleiben Entwicklungsmaterial.

Eine Etappe kann auch mit dem begründeten Verwerfen einer Variante enden.
Im unabhängigen Review die stärkste Gegenerklärung prüfen. Zusätzliche
Siege und Niederlagen, Rückschritte je Familie, Laufzeit einschließlich p95,
Abbrüche, Replay und StateHash getrennt ausweisen. Ein einzelner
Siegerwechsel genügt nicht. Bei *Remote Lab Deflection* und
*Hidden Node Control* (je 0 von 10 für beide Bots in B2.1) bleiben
Deckpassung und gemeinsame Aufbaufehler mögliche Erklärungen.

## Zusammenarbeit mit First Blood

[First Blood](../deck-library/projekt-first-blood-phase-2.md#zuständigkeit-für-die-mehrzügige-planung)
beschreibt die eigene Liste, Siegwege, Partner, Ersatz und Engpässe.
Die Bots verantworten aktuelle Verfügbarkeit, Fristen, Finanzierung und
Wahl. Das frühere FB-13 gehört zur Corp-Planung und zu Meister, FB-12
zur Runner-Planung.

### Vapor Ops als Referenzfall für die Vorschau

Bei der [Prüfung des Deckwissens](../deck-library/first-blood-fb-14-deckwissen.md)
übertrugen beide Bots Marker auf *Corporate War*. H sah nur eine Option
ohne Bewertung (`priority`). Die Vorschau konnte Entwickeln berechnen,
für Auszahlung und Übertragung meldete sie `outside_forecast`.
Der [Aufbau des Vorrats](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts)
bindet Quelle, Fort und Zielmenge. Die [Wertungskampagne](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts)
verlangt eine konkrete Agenda. Ob der Zweck beim Übergang verloren geht,
ist am aktuellen Stand zu prüfen.

### Prüfaufträge zu First Blood

- Herkunft und Nutzer jeder Berechnung nennen. Listenvorrat, rechtzeitige
  Verfügbarkeit und Kosten trennen. Gleiche Wirkung nur einmal anrechnen.
- Bei zwei und drei Klicks Legalität, Zulassung, Vorschau, Vergleich und
  Vollzug je Markernutzung verfolgen. Erst bei zwei bewerteten Nutzungen
  desselben Vorrats lässt sich die Wirkung zusätzlichen Deckwissens messen.
- Ziel und Reserve über den Runner-Zug verfolgen. Die Wirkung auf Prognose
  und tatsächliche Wahl getrennt auf unbekannten Deckfamilien prüfen.

## Alternativen und spätere Arbeiten

- Der frühe Agendaeinbau im Versuch D1a brachte zwei weitere bewertete
  Angebote ohne geänderte Wahl. Der Geldversuch C3 brachte einen
  zusätzlichen Sieg und eine zusätzliche Niederlage. Das sind Befunde der damaligen
  Versuchsstände.
- [Enemy](projekt-enemy.md) könnte aus beobachteten Handlungen und
  ausgelassenen Gelegenheiten gegnerische Absichten abschätzen.
  Die Planung der eigenen Ziele ist davon unabhängig. Verdecktes
  Gegnerwissen bleibt ausgeschlossen.
- Verfahren für Ziele, Finanzierungsprüfung und Gegenproben sind auf den
  Runner übertragbar. Seine Prioritäten und Merkmale brauchen eine eigene
  Bewertung aus Runner-Sicht.

### Phase E · Lernen

Bei der Stellungsprognose (`644be6a61c`, 200 Starts) schnitt auf fremden
Deckfamilien das einfache Modell aus Punkten, Credits und Zugnummer am
besten ab. Früh trennte es die späteren Sieger schlecht. Der getestete
ICE-Anteil brachte keinen belastbaren Zusatznutzen. Für künftige
Vergleiche Varianten einer Partie zusammenhalten, Deckfamilien beider
Seiten trennen und die Schlussgruppe erst nach der Modellwahl auswerten.

Der Versuch mit freien Gegenwegen lieferte zehn gültige Paare aus vier
Ursprüngen. Das Beibehalten der Vorauswahl brachte je einen zusätzlichen
Sieg und eine Niederlage. Das genügt für eine Trainingsentscheidung noch nicht. Eine
[Lernstudie](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen)
braucht vergleichbare Handlungen mit belastbaren Folgewirkungen.
Ein neuronales Netz käme bei wiederkehrenden Fehlern einer linearen
Bewertung derselben Angebote infrage.

## Unterlagen und Nachweise

Die Projektplanung wird hier fortgeschrieben. Die Ergebnisse der Untersuchungen
zu Agendaangeboten, Geldzügen, Gegenwegen, Einbauzeitpunkt und
Stellungsprognose sind eingearbeitet. Die fünf alten Versuchsseiten
brauchen nach dem Abgleich mit Meister 2 keine eigene Fortschreibung.

| Unterlage | Zweck und Aufbewahrung |
| --- | --- |
| [Modulprüfung](../../runbooks/corp-plan-module-review.md) | Wiederverwendbare Prüffragen, Zuständigkeiten und Gegenfälle aller zehn Module. Bei Änderungen der Modulgrenzen anpassen. |
| [Corp-Planvertrag](corp-plan-contracts.md), [Zugplanung](turn-campaign-planner.md) und [Diagnose](corp-decision-diagnostics.md) | Maßgebliche Regeln für Angebot, Bindung, Neuplanung und Entscheidungsbericht. |
| [Strategiefälle](corp-strategy-analysis.md) und [lineare Bewertung](corp-linear-evaluation.md) | Die Planverträge und die Diagnose verwenden die Vergleichsfälle, Ausschlussregeln und Formeln. |
| [Lernverfahren](corp-learning-plan.md) und [Modellversuche](learned-evaluation.md) | Messkriterien und Referenzversuche für die G2- und Trainingsanleitungen. |
| [B2.1](../../../scripts/meister-b21/README.md) und [C3](../../../scripts/meister-c3/README.md) | Aufruf und Datenbindung der jeweiligen Werkzeuge. Zusammen mit den Werkzeugen prüfen, sobald die Versuche entfallen. |

**Private Vergleichsdaten** im Hauptcheckout unter `docs/Berichte/Projekt-Meister/`
dienen der Nachprüfung. Nach Abschluss der jeweiligen Gegenprobe den
Bedarf gemäß [Aufbewahrungsregeln](../../decisions/documentation-retention.md#berichte)
neu bewerten. Serienberichte und zentrale Evidence-Registry gesondert schützen.

- `B2.1-68e9fc74c6e/Nachweise.zip` mit `Nachweise.sha256` sichert die
  ursprünglichen Berichtspfade, Paarungen und Entscheidungen einschließlich
  der Fenster-Serie. `Historisch-Planwechsel.json` enthält die getrennte
  Nachrechnung zu 3/213.
- `Finanzierung-02da4c9b933/Nachpruefung.md` ordnet die sechs Einzelwahlen
  und sechs freien Partien den Abnahmedateien zu. Zur Wiederholung die
  Eingaben unter dem dort angegebenen relativen B2.1-Pfad bereitstellen.
- `Gegenwege/` enthält die Ausgangswahl und die kontrollierten Verläufe
  für 3/138 und 3/213. Die Werkzeuge `site.mts` und `war.mts` unter
  `scripts/meister-gegenwege/` gehören zum Stand `d3b53cd945` im Zweig
  `codex/meister-c3-prognose`. Sie sind im Hauptzweig nicht enthalten.
- `Konzeptreview-833e43510d1/Gegenproben.md` und `Einzelproben.json`
  unterscheiden die Eingriffe in 15 und 004. Für die erneute Prüfung
  die gebundenen Daten verwenden. Ältere Worktree-Links bezeichnen den
  damaligen Messort.
