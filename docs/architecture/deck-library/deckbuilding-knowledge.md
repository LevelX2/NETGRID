# Deckbau-Wissensbasis (Original Netrunner / NETGRID)

Recherche am 23.12.2026 auf Basis `d825dbc6e1e888e3162a9d901cc6430244a5fb78`.
Einstieg: [Quellenrunbook](../../runbooks/netrunner-periodical-sources.md),
[CardSpec-Quellenverzeichnis](../card-rules/card-authoring-sources.json),
[TRQ-Verzeichnis](https://www.arasaka.de/content/articles/trq/trq.html).
Historische Quellen sind Erfahrungswissen oder Regelquellen ihrer Zeit,
nicht automatisch der aktuelle Spielvertrag. Keine Android:Netrunner-
Identitäten, Influence, Fraktionen, Mulligan-Regeln oder Deckvorgaben übernehmen.
Allgemeine Wahrscheinlichkeitsrechnung ist systemunabhängig.

## Quellengebundene Erkenntnisse

| ID und Aussage                                                                                   | Quelle/Fundstelle, Belegart und Geltung                                                                                                                                                                                                                    | Anwendung Korp / Runner; Grenze und spätere Prüfung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K01 Siegbedingungen und Startbudget bestimmen das Ziel und seinen Zeithorizont.                  | [Originalregeln](https://arasaka.de/content/introduction/playingrules/playingrules.html), Abschnitte Objective, Getting Started, Start of Game, ICE/Icebreakers. Spielregel der Originalfassung; NETGRID führt aktuelle Regeln.                            | Korp wertet Agenden oder erzielt Flatline; Runner stiehlt oder gewinnt durch Corp-Deckout. Ausgangshand fünf, fünf Bits, Runner vier MU. Breaker benötigen passende Sorte/Stärke und konkrete Credits je Routine. Ein verlorener Zugriff oder eine Blockade ist nicht allein ein Siegbeweis. Aktuelle Sondergewinnbedingungen (z. B. Bad Publicity) aus NETGRID-Regeln prüfen.                                                                                                                                                                                                                                                                                                                |
| K02 Änderungen des Formats verändern den Möglichkeitsraum, nicht bloß die Deckbezeichnung.       | [Aktuelle Formatregeln](format-validation.md), [klassische Profile](../../../packages/decks/src/classic-formats.ts), [Validator](../../../packages/decks/src/index.ts). Aktueller ausführbarer Regelvertrag. Originalregeln und TRQ-Quellen dort gebunden. | Unlimited: keine allgemeine Kopienzahl; Revised Constructed: ebenfalls keine allgemeine Obergrenze, aber insbesondere Tycho Extension 432/Enterprise Shields 144 verboten, Scaldan/Viral Pipeline mit zusätzlichem Unique. 1/15: je kanonischer Regelkarte maximal floor(N/15), andere Einschränkungen nicht still übertragen. Je Format mindestens 45 Karten; Korp mindestens 2×ceil(N/5) Agendapunkte ohne zusätzliche Obergrenze. Runner keine Agenda-Mindestmenge. Gedrucktes Unique ist installierte, nicht Deckkopien-Grenze. 45/46 Karten können Corp-Mindestpunkte ändern; 59/60 Karten ändern 1/15-Kopiengrenze. Aktive Pool- und Kartenstatus separat; immer gemeinsamer Validator. |
| K03 Agendadichte und Wertungstempo sind ein Tradeoff.                                            | [TRQ10, ASD/Corp War](https://arasaka.de/content/articles/trq/trq10/article3.html), nach Einleitung, zwei Listen und Schluss. Historischer Erfahrungsbericht.                                                                                              | Korp: 8/45 Agenda gegenüber 18/45 in Golden Loop, weniger Kartenexposition, dafür früher ASD seltener; Systematic Layoffs ist ein Backup, Corporate War benötigt die konkrete Finanzierungsgrenze. Runner: Fast Advance mit frühem Druck, HQ-/R&D-Multiaccess oder ICE-Zerstörung testen. Nicht pauschal 18 % als Ziel; Deckgröße, Punkte pro Agenda und freie Run-Zugriffe bestimmen die Exposition. Die historischen Partien belegen keine aktuelle Winrate.                                                                                                                                                                                                                                |
| K04 Aufbauzeit ist ein gleichwertiger Engpass neben Credits.                                     | [TRQ11, Big Dig](https://arasaka.de/content/articles/trq/trq11/article3.html), Einleitung, Listen und Gegenstrategien. Historischer Erfahrungsbericht.                                                                                                     | Runner benötigt zusammen Breaker, Mehrfachzugriff und Geld; viel TRC-Einkommen geht bei frühem Run verloren, Setup kann zu spät kommen. Korp kann eine vorbereitende No-Run-Strategie erkennen und mit raschem Scoring Druck machen; City Surveillance kann den Draw-Plan belasten. Deckout über Mercenary Subcontract ist ein alternativer Abschluss, kein Garant. Prüfe Züge bis zu vollständiger Vorbereitung, verbleibende Zugzeit und Finanzierung statt nur Breakeranzahl.                                                                                                                                                                                                              |
| K05 Billiges Brechen ist nicht automatisch billiges Durchkommen.                                 | [TRQ7, Bozomatic](https://www.arasaka.de/content/articles/trq/trq07/article5.html), Einleitung/Clown-Setup, Dennis Duncans historische Liste und Hinweise. Historisches Erfahrungswissen, konkrete historische Turnierleistung.                            | Runner: kostenlose Subroutinen können wegen Stärkeanpassung und notwendigem Rig teuer werden; mehrere Clowns, MU, effiziente Installation und Such-/Drawroute betrachten. Korp: früher Druck vor Setup, Fort-/Steuerkosten und tatsächliche erreichbare Stärke als Gegenfall. Historischer Wettbewerbserfolg ist nicht aktuelle Konkurrenzfähigkeit. Schutz/Timing gegen moderne CardSpecs neu prüfen.                                                                                                                                                                                                                                                                                        |
| K06 Redundanz hat unterschiedliche Kosten, insbesondere bei gegenseitigem Ausschluss und Unique. | [TRQ16, A Beginner's Guide to Deck Hardware](https://arasaka.de/content/articles/trq/trq16/article5.html), Einleitung/General Purpose/Heavyweight. Historische Erfahrungsbewertung, aktuelle Deck-Hardware-Regel via CardSpec bestätigen.                  | Runner: ein installiertes Deck kann ein anderes verdrängen; mehrere Kopien erhöhen Startchance, erzeugen möglicherweise verbrauchte Züge/Slots. MU-Bonus und Installationskosten zusammen betrachten. Korp: wiederholt ziehbare Region/Upgrade-Kopien können durch Fort-/Unique-Bindungen um dieselbe Rolle konkurrieren, aber andere Forts oder Wiederinstallation können sie nützlich machen. Ein nominaler Rollenbeitrag ist kein gleichzeitiger Wirkungsnachweis.                                                                                                                                                                                                                         |
| K07 Aufgeschobene Zahlung ist nicht kostenloser Schutz.                                          | [TRQ8, Rent-to-Own Deck](https://arasaka.de/content/articles/trq/trq08/article5.html), erste Absätze sowie Abschluss. Historische Strategie/Erfahrungswissen, CardSpecs führen aktuelle Term-Counter-Regel.                                                | Korp: Gratis-Rez bindet/verschiebt Zahlungen, beeinflusst weitere ICE-Installationen und Agenda-Finanzierung; offenbart vorhersehbare Verteidigung. Runner: Zentral-Multiaccess oder No-Run kann die teure Remote-Investition umgehen. Teste zwei Szenarien: mit/ohne finanzierbare Setup-/Folgekosten und schneller Gegner.                                                                                                                                                                                                                                                                                                                                                                  |
| K08 Formatdiskussion darf nicht als heutiges Recht gelesen werden.                               | [Neal, Greyhound Limitation Derby](https://www.arasaka.de/content/articles/neal/nealslastwords/DeckLimits.htm), Beispielsdeck und Reformvorschläge. Zeitgenössischer Standpunkt; keine Autoritätsregel.                                                    | Korp: eine sehr schnelle Spezialroute kann gegen bestimmte Decks dominieren und doch gegen Gegenkarte verlieren. Runner: Schutz gegen das beobachtete Feld, nicht jedes hypothetische Bedrohungsszenario. Vorgeschlagene Mengenlimits sind nicht die heutige NETGRID-Policy (K02).                                                                                                                                                                                                                                                                                                                                                                                                            |
| K09 Ziehvarianz beeinflussen, nicht mit starren ICE-Zahlen verwechseln.                          | [Neal, Mulligan Stew](https://www.arasaka.de/content/articles/neal/nealslastwords/MulliganStew.htm), Absätze über schlechte Ziehungen und Deckzusammenstellung. Historisches Erfahrungswissen.                                                             | Korp: ICE-Anteil an tatsächlicher Preisstufe und Stop-Funktion messen; Runner: Such-/Draw-Karten und austauschbare relevante Werkzeuge prüfen. Historische ICE-Richtwerte sind keine universellen Grenzwerte. Gegenprobe: gleicher Anteil, aber ausschließlich sehr teuer bzw. unbrauchbar für geplante Route.                                                                                                                                                                                                                                                                                                                                                                                |
| K10 Exakte Handwahrscheinlichkeit, nicht Einsatzchance.                                          | Mathematische Herleitung (Hypergeometrie, unten), Spielregel: Ziehen ohne Zurücklegen.                                                                                                                                                                     | Korp: Chance mindestens ein tatsächlich früh bezahlbares Stop-ICE; Runner: Chance auf erste/zweite Prometheus-Kopie. Suche, Kosten, MU, gegnerische Interaktion und Turnfolge fehlen im Modell. Diese Größen getrennt, nie aufaddieren oder als Siegquote ausgeben.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| K11 Messwerte gelten für beobachtete Listen/Steuerung.                                           | [Deckleistung](deck-performance.md), Abschnitte bisherige Vergleiche, DOT-004, Referenzfeld. Vergleichspartien-gestützter Befund mit Grenzen.                                                                                                              | Korp: schlechtester Spielfluss gegen denselben speziellen Gegner zeigt Matchup-Effekt. Runner: Umweg übers Archiv 1.2.0 von 7 auf 2 Spiele ohne Start bei 47 vergleichbaren Paaren, doch Buildänderung isoliert keine Deckverbesserung. Getrennt nach Mensch/KI, Gegneranteil, Build, N, Replayvalidität und Messfassung dokumentieren. Private lokale Rohberichte hier nicht verfügbar.                                                                                                                                                                                                                                                                                                      |
| K12 Geeignete Rollenanteile folgen Zweck, nicht Universalnote.                                   | Synthese K03–K11: offene Hypothese/Arbeitsrichtwert, kein allgemeiner Grenzwert.                                                                                                                                                                           | Turnier: auf mehrere gegnerische Pläne und konsistenten Abschluss prüfen; Allround: unabhängige Alternativen, typische Öffnungen; Einsteiger: wenige, günstige Sequenzabhängigkeiten; Fun: realisierbare Interaktionsgelegenheiten; Experimental: Kernstücke und bewusst kontrollierte Gegenroute; Kartentest: genügend Aussichten auf relevante Karte/Fähigkeit, nicht automatisch viele generische Stärkeslots. Beide Seiten: seltene Karten zunächst auf Zweck/Gelegenheit, nicht auf Häufigkeit optimieren.                                                                                                                                                                               |

## Mathematischer Nachweis und Finanzierung

Für N Karten, K Trefferkopien, n zufällig gezogene Karten ohne Zurücklegen gilt

```
P(X >= r) = 1 - sum[j=0..r-1] C(K,j)*C(N-K,n-j)/C(N,n)
```

Doppelt zugeordnete Rollen zählen je Rolle; für ein gemeinsames Ziel muss die
Vereinigung physischer Karten, nicht Summe der Rollen, gezählt werden.
Wahrscheinlichkeit für mindestens einen aus jeder disjunkten Teilmenge
erfordert die gemeinsame Verteilung; Produkt individueller Wahrscheinlichkeiten
ist nicht zulässig. Explizit angeben, welche Karte zu welchem Treffer zählt.

| Kopien / 45 | ab 1 aus 5 | ab 2 aus 5 | ab 1 aus 10 | ab 2 aus 10 |
| ----------- | ---------: | ---------: | ----------: | ----------: |
| 3           |   30,374 % |    2,889 % |    53,876 % |    11,945 % |
| 4           |   38,662 % |    5,507 % |    64,858 % |    20,930 % |
| 5           |   46,143 % |    8,742 % |    73,429 % |    30,573 % |

Prometheus: vierte Kopie nach zehn Karten +10,982 Prozentpunkte auf mindestens
einen Treffer und +8,985 auf mindestens zwei; fünfte +8,571 bzw. +9,643.
Das ist rechnerische Verfügbarkeit. Bei 1/15 sind vier/fünf Kopien in 45 gar
nicht zulässig. Deckbauentscheidungen brauchen gemeinsam verfügbare MU,
Guthaben für Installationen/Run und konkrete Gelegenheit zum Karteneinsatz.
Suche ist eine zusätzliche Aktion bzw. hat einen konkreten Preis/Target,
kein gratis Ersatz einer unbekannten Handkarte. Ohne belastbare Simulation
keine kombinierte Einsatzquote behaupten.

## Konflikte, Quellenlücken und Pflege

- Alte Printings/Artikel können sich wegen Errata vom CardSpec unterscheiden.
  Quellenkonflikt explizit dokumentieren, aktuellen Regelfall/Format/Version
  prüfen und nur diesen berechnen. TRQ Webtext ist historische Sekundärquelle
  inklusive einzelner Ersthand-Turnierberichte, keine isolierte aktuelle
  Erfolgsstatistik; private PDF-Scans standen nicht zur Verfügung.
- Vage historische Ratschläge, z. B. ICE-Anzahl oder pauschale Stärkeangaben,
  sind Hypothesen; fehlende Kosten oder Timing nicht mit Null auffüllen.
- Das Referenzfeld kann sich durch neue Decks, Gegner und Builds verändern.
  Technische Fehler, fehlende Gelegenheit, KI-Abweichung oder echte Schwäche
  auseinanderhalten: native LegalActions und Replay bei vorhandenen
  Stellungen untersuchen. Nicht im Rahmen dieses Auftrags erneut spielen.
- Neue Erkenntnis ergänzen als ID, Datum, Link/Fundstelle, genaue Version,
  Belegart, Geltungsbereich, dokumentierte Ausnahme, Gegenprobe/Auflösung.
  Bei widersprüchlichem Befund alte Aussage nicht still löschen: Geltung
  enger fassen oder als widerlegt markieren; sachliche Änderungen in Git.
- Der allgemeine Ansatz Kartenverteilung, Ziehchance und Finanzierung ist
  auf Kartenspiele übertragbar; keine mechanische Android-Regel verwendet.

## Historische Belege und Grenzen der Kostenmodelle

Eine Strategie, deren Kostenmodell oder Kartenkombination ungewöhnlich ist,
ist noch kein Experiment. Nur eine konkrete offene Frage mit kontrolliertem
Vergleich, messbarem Ergebnis und vorher benannter Widerlegung kann
Experimentalzweck begründen; nachträgliche Vorschläge bleiben Vorschläge.
Spezialisierte Gegenkonzepte ohne Versuchsziel bleiben ihrem belegten Zweck
zugeordnet oder offen. Ein belegter historischer Turniereinsatz (TagMe/Rush
Hour, Post-Classic Rio/Siren, Erwin Wagners HQ Attack /
Bit Denial, Boostergang Connections; lokale Codex-Gegenprüfung TRQ 15/18/19/21)
bedeutet weder eine belegte heutige Winrate noch die gleiche Absicht einer
veränderten Liste. Mark 2 (TRQ 19 S. 3) hat plausible Turnierabsicht, aber
Grogan ersetzte vor den UK Championships 3 Loan from Chiba durch Score!;
die gedruckte NETGRID-Liste behält 3 Loans und 12 Score! und erhält deshalb
keinen exakten historischen Erfolgsbeleg. Das Original nennt Neal als
Speed-Corp-Benchmark (Zug 8), nicht als belegten Turniereinsatz oder
ursprüngliche Autorabsicht. Golden Loop – Tag ’n’ Bag und Stealthy Mystery Box zeigen
historische Freizeitmotive (lokale Gegenprüfung TRQ 22 S. 3, 25 S. 2).

Kartenmechanisch: selfRezAdditionalCosts schließt Glacier ohne verfügbaren
Agendapunkt aus dem direkten frühen Stoppangebot aus; die Fundchance der
Restgruppe ist keine Stoppwahrscheinlichkeit. Das unique.onlyInFormats
des CardSpecs führt die gleichzeitige Nutzung, nicht die Legalität der
Deckliste. icebreakerCreditSourceRestriction führt die erlaubte Zahlung:
gleiche Anzahl falscher Credits ist keine finanzierbare Nutzung. Die
Kostenillustration bleibt an vereinfachte Stärke 3, zwei Subroutinen und
verfügbare zulässige Quellen gebunden. Mechanische Belegart: laufender
CardSpec, keine empirische Spielmessung.
