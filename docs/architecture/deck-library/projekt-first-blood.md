# Projekt First Blood – Strategische Deckanalyse

Stand 27.12.2026 · Bestandsaufnahme auf `9dc53233f5` · Runner und Korp

## Agenda und langfristiges Ziel

Zu Projektbeginn werteten Deckeditor, Standardanleitungen und KI-Planung
dieselben Karten für unterschiedliche Fragen aus. Bei TRQ 14 erklärte
der Leitfaden den Sieg über Faked Hit, während die Strategieanzeige
„Unbekannt“ meldete. Ob die Runner-KI diesen Plan verfolgen kann,
blieb für Spielende offen.

Langfristig sollen die Benutzeroberfläche und die spielenden KIs auf
eine gemeinsame, erweiterbare Analyse der Deckstrategie zugreifen.
Ob eine KI einen erkannten Siegweg über mehrere Züge vorbereiten, gegen
Störungen absichern und rechtzeitig abschließen kann, prüfen wir getrennt.
**Die Arbeitspakete FB-01 bis FB-06 umfassen Phase 1.** Die beiden
weiteren Phasen beschreiben das Ziel für spätere Aufträge.

### Phase 1 – Transparenz schaffen

First Blood untersucht die bisherigen Auswertungen und ermittelt parallel
für Runner und Korp, wie ein Deck gewinnen kann, welche Karten dazu
beitragen und welche Voraussetzungen fehlen. Für Standarddecks und eigene
Listen gelten dieselben Kriterien. Auch ein schwaches Deck kann eine klare
Strategie haben.

Spielende erhalten eine verständlichere Strategieanzeige und bei belegten
KI-Lücken eine Warnung bei der Deckwahl. Die Warnung sperrt kein Deck.
Runner, Oldboy und Maestro behalten ihre bisherigen Eingaben und
Entscheidungen.

### Phase 2 – Strategische Informationen in der KI nutzen

Für Runner und Korp prüfen wir je Siegweg, wo der heutigen KI Wissen über
die Liste fehlt und wo sie Schwierigkeiten mit der Zugentscheidung oder
der mehrzügigen Planung hat. Wir erproben zunächst, was die bestehende
Planung mit den zusätzlichen Informationen erreicht. Eine Erweiterung der
Planung braucht einen eigenen Auftrag und einen gesonderten Nutzennachweis.
Die Umstellung kann für jede KI unabhängig erfolgen. Vergleiche an gleichen
Spielsituationen müssen zeigen, ob bisherige Fähigkeiten erhalten bleiben.
Die bisherigen Auswertungen bleiben während der Umstellung verfügbar.

### Phase 3 – Strategische Deckanalyse vereinheitlichen

**Die Homogenisierung beginnt erst, wenn alle betroffenen KIs auf die
neuen Informationen umgestellt sind und die Übernahme der bisherigen
Aufgaben nachgewiesen ist.** Eine erfolgreiche Umstellung von Maestro
allein genügt beispielsweise nicht, solange der Runner oder Oldboy noch
auf eine gemeinsam genutzte Auswertung angewiesen ist.

Erst dann führen wir gleichartige Berechnungen zusammen und entfernen
abgelöste Verfahren. So werden strategische Aussagen an einer Stelle
gepflegt. Die jeweilige KI bleibt für die Wahl und Anpassung ihrer Ziele
und für die Bewertung der Aktionen in der laufenden Partie zuständig.

## Deckanalyse und mehrzügige strategische Planung

**Was kann die Liste leisten?** First Blood beschreibt die Voraussetzungen
eines Siegwegs. **Lohnt es sich, ihn jetzt weiterzuverfolgen?** Dafür muss
die KI abschätzen, welche Stellung sie in einem späteren Zug erreichen
kann und wie viel Zeit ihr die Gegenseite dafür lässt.

| Aufgabe | Entscheidung und Grenze |
| --- | --- |
| Deckanalyse | Leitet aus Liste und Kartenregeln mögliche Siegwege, Beiträge, Ersatzmöglichkeiten und Engpässe ab. Die Direktiven für Aufbau, Vorbereitung und Abschluss stehen nebeneinander. Sie beschreiben, unter welchen Bedingungen eine Verwendung hilft. |
| Mehrzügige Planung der KI | Wählt anhand der für die eigene Seite verfügbaren Informationen ein Ziel und ein Zeitfenster. Ermittelt den Restbedarf an Karten, Geld und Aktionen, legt Reserven fest und prüft nach neuen Informationen, Gegnerzug oder Wiederaufnahme, ob sie den Plan fortsetzt, anpasst oder aufgibt. |
| Zugplanung der KI | Vergleicht legale Aktionsfolgen im aktuellen Zug. Bewertet die unmittelbare Wirkung und den Fortschritt zum nächsten Zwischenziel. Ein sicherer Sieg oder eine dringende Abwehr kann Vorrang vor weiterem Aufbau haben. |
| Ausführung durch die Engine | Die KI reicht nur aus `LegalActions` abgeleitete `PlayerActions` ein. Die Engine prüft sie erneut und bestimmt die Wirkung. Die nächste Entscheidung geht vom tatsächlich erreichten Zustand aus. |

Aufbau, Vorbereitung und Abschluss beschreiben Aufgaben während der Partie.
Sie können sich überschneiden. Die Analyse legt keine aktive Spielphase
fest. Eine Direktive kann eine Verwendung zur Prüfung vorschlagen. Sie
erzwingt keine Reihenfolge, sperrt keine Aktion und vergibt keinen Bonus.

### Warum der aktuelle Zug allein zu kurz greifen kann

In den [beiden TRQ-14-Partien](first-blood-phasendirektiven.md) erreichte
der menschliche Runner dasselbe Ziel auf unterschiedlichen Wegen. Mit
Fixer bereitete er sechs eigene Züge lang den Angriff vor. Im siebten Zug
spielte er drei Faked Hits, im achten vier. Mit Neato-chism from Chiba
verteilte er die Treffer auf fünf Züge. Der letzte Zug begann mit leerer Hand.
Die Beispiele zeigen, warum auch ein Zug ohne Punktgewinn Fortschritt
bedeuten kann. Sie belegen weder eine optimale Zugfolge noch KI-Fähigkeiten.

Ein Run kostet die installierten Top Runners’ Conferences. Bei sechs
Exemplaren und zwei noch benötigten Auszahlungen stehen 24 künftige
Credits auf dem Spiel, sofern die Karten sonst im Spiel bleiben. Bei
einem sofortigen Sieg entfällt dieser Verlust. Die Analyse liefert die
Abhängigkeit. Die KI muss einschätzen, wie viele Auszahlungen sie noch
braucht und ob sie sich das Warten leisten kann. Die Chance auf einen
Punkt durch [Back Door to Netwatch](first-blood-phasendirektiven.md#welche-punkte-kann-die-gegenseite-ermöglichen)
bleibt vom passenden Trace der Korp abhängig. Sie senkt den gesicherten
Bedarf an eigenen Treffern erst, wenn der Punkt gutgeschrieben ist.

Für die Korp gilt dieselbe Abwägung. Die Liste kann zeigen, wie ein Tag
einen Folgeangriff ermöglicht. Ob die Korp dafür Credits zurückhält oder
sie jetzt für die Verteidigung ausgibt, hängt vom erwarteten Zeitfenster
und der aktuellen Bedrohung ab. Ein bereits vorhandener Tag kann die
Vorbereitung verkürzen.

Als ersten Ansatz für Phase 2 prüfen wir, ob die KI vom angestrebten
Zustand aus rückwärts den nächsten erreichbaren Zwischenschritt ableiten
und nach jeder relevanten Änderung neu bewerten kann. Das soll auch mit
veränderten Listen funktionieren, ohne für jedes Deck eine Zugfolge
vorzugeben oder alle künftigen Züge vollständig vorauszuberechnen.

## Arbeitsstand

**[FB-01 ist abgeschlossen](first-blood-fb-01.md).** Die Bestandsaufnahme,
beide Planreviews, die Zuordnung aller 24 Ziele und die Referenzfälle
liegen vor. **[FB-02 ist abgeschlossen](#erster-auswertungsschritt).**
Standarddecks und eigene Listen nutzen dieselbe Auswertung der Kartenfakten.
**[FB-03 ist abgeschlossen](first-blood-fb-03.md).** Die Analyse ordnet
Siegwege, Alternativen und Kartenrollen für beide Seiten ein. Die
[phasenabhängigen Kartendirektiven](first-blood-phasendirektiven.md)
erklären ausgewählte Verwendungen. **[FB-04 ist abgeschlossen](first-blood-fb-04.md).**
Der separate Befund zur KI-Unterstützung unterscheidet Fähigkeiten,
konkrete Ausführungen und die Abdeckung eines ganzen Siegwegs.
Ein Release ist nicht festgelegt.

**Ausführliche Deckbeschreibungen bleiben Standarddecks vorbehalten.**
Der Leitfaden zeigt den erkannten Plan. Bei eigenen Decks bleiben die
Profildetails im Editor verfügbar. Für beide Listenarten weist die Deckauswahl
vor dem Einsatz durch eine KI auf belegte Einschränkungen hin. Automatisch verfasste Spielanleitungen
für eigene Decks sind eine mögliche spätere Erweiterung.

**[FB-05 ist abgeschlossen](first-blood-fb-05.md).** Standarddialog,
Deckauswahl und Editor verwenden dieselbe Kurzfassung. Nur die Auswahl
kennt die Spielregeln und die vorgesehene Steuerung für die KI-Hinweise. Die
[Verwendungsart beim Markertransfer](#korrektur-vor-fb-04) ist korrigiert.

**[FB-06 und Phase 1 sind abgeschlossen](first-blood-fb-06.md).**
Die Analyse unterscheidet Aktivierung, regulären Zugriff und dessen
Ersatz. Sie ordnet ICE-Rabatte, zusätzliche Subroutinen und Kosten
pro gebrochener Subroutine den passenden Zielen zu. Die neuen freien
Listen erfüllen mit ihren Gegenproben alle 18 Pflichtgruppen.
278 Profilvergleiche und 25 Entscheidungspaare einschließlich
Wiederaufnahme und Replay zeigen keine Verhaltensänderung.
Der [Abgleich der Anleitungen](first-blood-fb-06.md#abgleich-mit-den-139-anleitungen)
grenzt offene Muster wie Schlaghund ein. Die spielende KI verwendet
weiterhin ihre bisherige Planung. Phase 2 beginnt mit einem eigenen Auftrag.

Der [Runner-Versuch zu Schlechter Publicity](#erster-runner-versuch)
ist die erste Empfehlung für einen eigenen Folgeauftrag. Weder er noch
die [Stellungsbewertung von Meister](../ai/projekt-meister.md#phase-e--lernen)
sind Voraussetzungen für die Abnahme.

Die Reviews zu Spielstärke sowie Architektur und Abschluss liegen mit den
Gegenproben und dem Abgleich mit Claude lokal unter
`docs/Berichte/Meister-und-First-Blood/Strategiereview-a83c3969fd/`
in `A-Spielstaerke.md`, `B-Architektur-und-Abschluss.md`,
`Gegenproben.md`, `Auswertung.md` und `Claude-Abgleich.md`.

## Ausgangslage

### Bestandsaufnahme auf 9dc53233f5

Für alle aktiven Listen im [Katalog](../../../data/decks/standard-deck-catalog-1.0.0.json)
wurden die Profile mit den Eingaben des [Guide-Prüfprogramms](../../../scripts/check-standard-deck-guides.ts)
neu berechnet. Bei allen 139 stimmten Eingabehash, Analysehash sowie Haupt-
und Nebenstrategien mit den [gespeicherten Anleitungen](../../../data/decks/standard-deck-guides-2.0.0.json)
überein. Die Untersuchung umfasst Quellcode, statische Auswertungen und
gezielte Listenvarianten. Sie liefert keine neue Messung von Spielstärke
oder Laufzeit. Die Zahlen beschreiben diesen Stand und sind keine Sollwerte
für künftige Kartenbestände.

| Befund | Runner | Korp |
| --- | ---: | ---: |
| Aktive Listen | 65 | 74 |
| Bestehende Strategieziele | 10 | 14 |
| Weder Haupt- noch Nebenstrategie | 6 | 1 |
| DeckDoctrine V2 · vollständig | 0 | 0 |
| DeckDoctrine V2 · teilweise | 54 | 71 |
| DeckDoctrine V2 · ohne ausreichende Strategieanker | 11 | 3 |

Die Gegenprüfung auf `e3f043fc5a` bestätigte die Profilwerte. Bei 49 von
65 Runner- und 73 von 74 Korp-Listen stehen mehrere Ziele unter
`primaryStrategies`. Dazu gehören Aufbau und Suche. Aus diesen 122 Fällen
lässt sich weder die Zahl der Mischdecks noch der Hauptweg für eine
Warnung ablesen. Auch der erste Rang allein genügt dafür nicht.

**Runner.** Alle sechs Listen ohne Zuordnung sind Faked-Hit-Decks.
Zwölf Listen liefern ein Publicity-Signal. Dennoch führt das
[Runnerprofil](../../../packages/ai/src/runner-strategic-intent.ts)
Schlechte Publicity bei allen 65 unter den verworfenen Zielen. Die dort
erwartete Bewertung für `runner.bad_publicity_pressure` fehlt im heutigen
Zielkatalog. Als primäres Siegziel ergeben sich 54-mal Agendadiebstahl und
elfmal „Unbekannt“. Fünf dieser elf haben durchaus eine Hauptstrategie
für den Rig-Aufbau. Das erklärt den Unterschied zwischen Aufbau und Siegziel.

Beim Fixer-Deck blieb das Siegziel nach dem Austausch von Faked Hit gegen
Kredite bei 12, 7, 6, 1 und 0 Exemplaren jeweils offen. Die Signalzahl folgte
dagegen genau der Kopienzahl. Der [Standarddialog](../../../apps/web/features/decks/StandardDeckGuideDialog.tsx)
liest für `standard_runner_trq14_a5_2` eine leere [Strategieliste](../../../apps/web/features/decks/standard-deck-purpose.ts).
So kann „Unbekannt“ neben einer zutreffenden Beschreibung der Kombination
stehen. Der Beobachtungsstatus des Leitfadens hat eine eigene Bedeutung.

**Korp.** Nur „TRQ 8 – Rent-to-Own – Grundfassung“ blieb ohne Zuordnung.
Die [Kombinationserkennung](../../../packages/ai/src/simulation/corp-deck-combinations.ts)
fand bei 55 von 74 Listen mindestens eine von 13 Arten möglicher Kartenpaare.
Das [Korp-Playbook](../../../packages/ai/src/corp-deck-playbook.ts) erkannte
drei Listen mit finanzierter Wertung und elf mit Markentransfer, darunter
zwei mit beidem. Bei „Panzer Division“ blieb die Finanzierung mit 14, 13
und einer Mietkaufkarte erkannt und entfiel erst bei null. Die Werte für
Wertungsfort und beschleunigte Wertung blieben bei 83 und 74. Die
[Fallstudie](../ai/corp-strategy-analysis.md) zeigt, warum wir die Häufigkeit
eines benötigten Werkzeugs gesondert ausweisen müssen.

**Kopierprobe.** Bei neuer ID, neuem Namen und umgekehrter Kartenreihenfolge
blieben die Strategiewerte und beide Ranglisten aller 139 Decks gleich.
Vier [geprüfte Taktiken](../../../packages/ai/src/deck-tactics.ts) entfielen
bei den Kopien von „Umweg übers Archiv“, „Restwert-Express“, „Noch eine Tür“
und „Zoll oder Zunder“. Bei „Geplanter Verschleiß“ und „Panzer Division“
entfielen zusätzlich hinterlegte Korp-Präferenzen. Diese Bindungen an
geprüfte Fassungen bleiben erhalten. Die Kopie kann dieselbe Kombination
enthalten. Ein Nachweis, der auf einer solchen Präferenz beruht, gilt
jedoch nur für die tatsächlich geprüfte Fassung.

### Was heute verwendet wird und was First Blood übernehmen kann

| Vorhandene Quelle | Heutige Verwendung | Übernahme für First Blood |
| --- | --- | --- |
| [CardSpecs](../../../packages/cards/src/specs) und [Karten-Hints](../ai/strategy-signals-guide.md) | Wirkungen, taktische Signale, Rollen, Risiken und Unterstützung einzelner Strategien | Mechanische Fakten aus den CardSpecs lesen. Hints begründen mögliche Rollen. Den konkreten Zweck aus der Liste ableiten. |
| [Strategieprofil AI006](../../../packages/ai/src/deck-doctrine-strategy.ts) | Bewertet tragende Karten und Unterstützung, dokumentiert Lücken, Sicherheit und Sperrgründe. Nur `productive` erreicht die Ranglisten. Diese wirken auf [Starthand](../../../packages/ai/src/deck-opening-hand.ts), [Abwurf](../../../packages/ai/src/runtime/discard-fit-bonus.ts) und [aktuelle Strategie](../../../packages/ai/src/runtime/strategic-runtime-context.ts). | Kartenbelege und Lücken nutzen. Den Siegweg unabhängig von der Freigabe zur Planwahl bestimmen. |
| [Deckfähigkeiten](../../../packages/ai/src/deck-capabilities.ts) | Verbinden Deckbestand mit sichtbaren Karten, aktuellen Orten und legalen Angeboten. Unterstützen unter anderem Suche, Brecherwahl, Finanzierung und Wertungsplanung. | Nur statische Voraussetzungen übernehmen. Ein Werkzeug im Deck kann auf der Hand fehlen. |
| [Runner-Aufbau](../../../packages/ai/src/runner-deck-engine-doctrine.ts) | Ermittelt Anbieter, Kopien, Alternativen, Verbrauch, Rückholung und kompatible Einnahmen. Die [Rig-Planung](../../../packages/ai/src/runner/rig-coverage/coverage-plan-module.ts) berücksichtigt etwa die einzige passende Brecherdefinition. | Abhängigkeiten, Ersatzmöglichkeiten und den Wert weiterer Kopien je Einsatz untersuchen. |
| [Korp-Ausrichtung](../../../packages/ai/src/corp-strategic-intent.ts) und [Außenforte](../../../packages/ai/src/remote-doctrine-profile.ts) | Wirtschafts- und Bestrafungsprofil beeinflussen die Ausrichtung. Für Außenforte werden Zweck, Schutz und Zeitpunkt abgeleitet. | Ziel, Mittel und Voraussetzung trennen. Ein Tag allein genügt nicht für einen Flatline-Plan. |
| [Korp-Vorbereitung](../../../packages/ai/src/simulation/corp-deck-preparation.ts) und [Maestro-Kontext](../../../packages/ai/src/runtime/maestro-forecast.ts) | Ermitteln mögliche Partner, fehlende und knappe Gruppen, konkurrierende Nutzungen und Alternativen. Maestro erhält diese Fakten für den Planvergleich. | Das Verfahren für beide Seiten nutzen. Ein Paar belegt weder eine finanzierte Folge noch die tatsächliche Wahl durch Maestro. |
| [DeckDoctrine V2](../../../packages/ai/src/deck-doctrine-diagnostic.ts) | Ergänzt das heutige Profil um Kartenrollen, Abdeckung und Warnungen. Der Gesamtstatus dient der Diagnose. Die Korp-Vorbereitung übernimmt auch Rollendaten. | Zuerst prüfen, welche Ableitungen sich unverändert lesen lassen. Der Gesamtstatus eignet sich weder als KI-Warnung noch als unabhängige Strategieerkennung. |
| [Deckbauauswertung](../../../scripts/lib/standard-deck-scoring.ts) und [Editorprofil](../../../apps/web/app/api/decks/strategy-profile/strategy-profile-data.ts) | Die Auswertung kennt Ziehchancen und Kostenbeispiele. Das heutige Editorprofil verlangt eine gültige Liste. | Vorhandene Rechenverfahren nutzen und prüfbare Aussagen zu Entwürfen getrennt ausgeben. |

Der [Verwendungsvertrag](../../../packages/ai/src/deck-doctrine-strategy.ts#L160)
führt die zusammengefassten Runnerprofile für Abdeckung, Wirtschaft, Aufbau,
Druck und Verteidigung sowie die Korp-Profile für ICE, Wertung und Außenforte
als Diagnose. Ähnliche Fakten erreichen die Planung über andere Wege.

### Zuordnung für die spätere Vereinheitlichung

Die [Zuordnung der Berechnungen](first-blood-fb-01.md#wer-die-bisherigen-berechnungen-verwendet)
beschreibt die heutigen Leser, mögliche gemeinsame Anteile und Gegenproben.
Die folgenden Beispiele zeigen die Abgrenzung für beide Seiten.

| Heutige Frage und Leser | Was die gemeinsame Analyse liefern kann | Was eigenständig bleibt und wie wir es prüfen |
| --- | --- | --- |
| Welche Brecher hat der Runner? Die Rig-Planung liest Anbieter und verfügbare Exemplare. | Passende Kartendefinitionen, Mengen und Ersatzmöglichkeiten. | Dieselbe Liste einmal mit dem einzigen Brecher auf der Hand und einmal mit installiertem Brecher prüfen. Die aktuelle Einsatzbereitschaft darf sich unterscheiden. |
| Wie finanziert die Korp ICE? Playbook und Verteidigungsplanung nutzen unterschiedliche Angaben. | Finanzierungswege, benötigte Partner und Zahlungstermine. | Die [Zahlungsprognose](../../../packages/ai/src/corp/defense/central-installment-budget.ts) hängt vom aktuellen Guthaben ab. Bei gleichbleibender Liste das Guthaben am Zahlungstermin ändern. Eine geprüfte Deckpräferenz hat eine eigene Bindung. |

Erst in Phase 3 darf eine Berechnung entfallen. Für jeden Leser muss
die neue Quelle dieselbe fachliche Frage beantworten und die Gegenprobe
bestehen. Das schließt Editor, Anleitungspflege, Simulation und
Wiederaufnahme ein. Die Abnahme einer einzelnen KI genügt dafür nicht.

## Was die Analyse ausgibt

| Bereich | Was der Befund erklärt |
| --- | --- |
| 1. Siegstrategien | Welche Ziele die Liste aus eigener Kraft oder unter Bedingungen erreichen kann. |
| 2. Spielweisen | Welche Wege zum Ziel führen und welche davon zusammenpassen oder konkurrieren. |
| 3. Kartenrollen | Welchen Zweck jede Karte und jede relevante Verwendung in dieser Liste hat. |
| 4. Kombinationen | Welche Wirkungen, Partner, Reihenfolgen und austauschbaren Voraussetzungen zusammengehören. |
| 5. Strategische Bedürfnisse | Welche eigenen oder gegnerischen Zustände dem Plan in welcher Phase helfen. |
| 6. Schwächen und Abhängigkeiten | Wo Reichweite, Finanzierung, Verfügbarkeit, Timing oder konkurrierender Verbrauch den Plan begrenzen. |
| 7. KI-Unterstützung | Welche Teile für die gewählte Variante belegt, ungeprüft oder nachweislich eingeschränkt sind. |

Je Weg drei Fragen getrennt beantworten und die verbleibende Unsicherheit
jeweils begründen.

| Frage | Erforderliche Angaben |
| --- | --- |
| Welche Absicht ist erkennbar? | Tragende Wirkungen, Mengen, Unterstützung und konkurrierende Ziele. Eine fehlende Voraussetzung kann eine erkennbare Absicht vereiteln. |
| Wie weit reicht der Plan? | Ausgangslage, Mindestbedarf, Reihenfolge, Fristen, Verbrauch, fremde Entscheidungen und mögliche Abwehr. Direkte Beiträge, bedingte Fortsetzung und belegten Engpass unterscheiden. Eine Summe allein belegt keine ausführbare Folge. |
| Wie verfügbar sind die Mittel? | Einzelhäufigkeit und bei benötigten Partnern gemeinsame Ziehchance. Deckgröße, Zahl der gezogenen Karten, Suche, Neuziehen und Rückholung als Annahmen angeben. Ohne belastbare Grundlage bleibt die Wahrscheinlichkeit offen. |

Bei „Panzer Division“ müssen unter den ersten fünf von 45 Karten mindestens
ein Colonel Failure und ein Rent-to-Own Contract liegen, damit beide sofort
auf der Hand sind. Bei 14 Exemplaren des ICE und 14, 13, einer oder keiner
Mietkaufkarte beträgt die gemeinsame Chance 72,69 %, 70,31 %, 8,87 %
beziehungsweise 0 % (ohne Zurücklegen, Suche oder Neuziehen). So wird
der Unterschied sichtbar, den das bisherige Merkmal `financed` verdeckt.

[Deckzweck](deck-purpose-method.md), Schwierigkeit, Tempo,
[Format und technische Spielbarkeit](format-validation.md) sowie
[gemessene Deckleistung](deck-performance.md) behalten ihre eigenen Aussagen.
Eine sieglose Partie beweist keine fehlende Strategie. Ein Sieg über einen
anderen Weg bestätigt die untersuchte Kombination ebenfalls nicht.

## Erweiterbarer Strategiekatalog

Der [heutige Zielkatalog](../../../data/ai/strategy-goals-v1.json) umfasst
zehn Runner- und vierzehn Korpziele. Darunter sind Brechersuche, Einkommen
und Kartenziehen. Die [Einordnung](first-blood-fb-01.md#einordnung-der-24-ziele)
ergibt 14 Spielweisen, neun Unterstützungen und ein ausdrückliches Siegziel.
Als Arbeitsgröße erwarten wir eine zweistellige Zahl wiedererkennbarer
Spielweisen über beide Seiten. Die Spielregeln geben deutlich weniger
eigentliche Siegbedingungen vor.

| Ebene | Runner | Korp |
| --- | --- | --- |
| Siegweg | Agendapunkte, Schlechte Publicity, Erschöpfung von F&E | Agendapunkte, Flatline |
| Spielweise | HQ-Druck, F&E-Mehrfachzugriff, Außenforte angreifen, ICE umgehen oder entfernen, direkte Publicity, Connections für Publicity einsetzen | Frühe Wertung, geschütztes Wertungsfort, beschleunigter Ausbau, Markentransfer, Tag and Bag, Zugriffsschaden |
| Unterstützung und Einschränkungen | Suche, Nachziehen, Rückholung, Zusatzaktionen, keine Brecher | Finanzierung, Kartenfluss, ICE-Kosten, Tag-Quellen, Rückholung |

Die Beispiele sind Kandidaten. Jeder Eintrag erhält eine stabile Kennung,
Seite, Zielbezug, tragende Wirkungen, alternative Voraussetzungen, Grenzen,
Erklärung und mindestens einen unterscheidenden Gegenfall. Mehrere
Spielweisen dürfen dasselbe Ziel bedienen. Neue Karten mit bekannten
Wirkungen müssen ohne neuen Eintrag erkennbar sein. Bei geänderten Kriterien
die Analyserevision erhöhen und die betroffenen Zuordnungen vergleichen.

## Gemeinsame Analyse für jede Liste

1. **Liste binden.** Seite, Identität, Karten und Mengen, Pool, Format samt
   Revision und geltendes Punkteziel erfassen. Gleiche Einträge zusammenführen
   und stabil ordnen. Inhalt, Regel- und Kartenstand sowie Analyserevision
   bestimmen die Gültigkeit. Ein Wechsel der KI-Variante ändert nur die
   Aussage zur Unterstützung. Für identische Listen müssen die fachlichen
   Ergebnisse auch bei neuer ID, anderem Namen oder anderer Reihenfolge
   gleich sein.
2. **Wirkungen erfassen.** Vorhandene [Kartensignale](../ai/strategy-signals-guide.md),
   [Deckbauauswertungen](deckbuilding-knowledge.md) und die aktuellen
   [CardSpecs](../../../packages/cards/src/specs) verwenden. Für jede Wirkung
   Quelle, Empfänger, Menge, Auslöser, Kosten, Wiederholbarkeit und Verbrauch
   festhalten. Ein Tag ist beispielsweise Voraussetzung für bestimmte
   Schadenskarten. Er verursacht für sich genommen keinen Schaden.
3. **Vom Ziel zu den Voraussetzungen gehen.** Je Siegweg beschreiben, welche
   Wirkungen den Abschluss ermöglichen und welche weiteren Karten oder
   gegnerischen Handlungen sie benötigen. Austauschbare Quellen zusammenfassen.
   Dieselbe verbrauchte Karte oder denselben Credit nur einmal einplanen.
   Bei Rückholung, Zufall und gegnerischen Entscheidungen garantierte und
   bedingte Beiträge getrennt ausweisen. Unbekannte Werte bleiben offen.
4. **Wege einordnen.** Direkte Beiträge, passende Unterstützung, Häufigkeit,
   Engpässe und konkurrierende Verwendungen gemeinsam betrachten. Eine
   dominante Linie, eine zusätzliche Gelegenheit und zwei gleichwertige
   Wege unterscheiden. Bei fehlender Trennschärfe beide Kandidaten nennen.
   Die Sicherheit der Zuordnung und die Vollständigkeit getrennt angeben.
   Kriterien vor der Gegenprüfung festlegen und mit Grenzfällen begründen.
5. **Erst danach vergleichen.** Bei Standarddecks können Redaktion und
   Deckbau neben dem Leitfaden den beabsichtigten Siegweg, die Kombination
   und die Rollen der Schlüsselkarten strukturiert hinterlegen. Diese
   Angaben sind an die geprüfte Fassung gebunden. Ein Widerspruch zur
   Analyse kommt mit Belegen in die Prüfliste. Die Erkennung selbst erhält
   weder Leitfaden noch Listen-ID als Lösung. Geänderte Kopien verlieren
   die Bindung an die Anleitung und behalten die Analyse ihrer tatsächlichen
   Karten.

**Beispiel für begrenzte Reichweite.** Sechs Faked Hit können bei
einmaligem Einsatz höchstens sechs Punkte liefern. Kann ein Effekt ein gespieltes
Exemplar zurückholen, ist ein siebter Einsatz unter Bedingungen möglich.
Die Analyse nennt dafür Quelle, zulässiges Ziel und Zusatzkosten. Bei
ungeklärter Wiederverwendung bleibt die Obergrenze offen. Vergleichbar
zählt bei der Korp ein zurückholbarer Schadenseffekt nur dann erneut, wenn
auch Auslöser, Zeitpunkt und Zahlung für die Wiederholung möglich sind.

**Beispiel für fehlende Brecher.** Zuerst nach Umgehung, ICE-Abbau und
Zugriffen ohne Brechen suchen. Einen Plan ohne Runs nur aus positiven
Belegen für einen anderen Abschluss ableiten. Fehlt beides, lautet der
Befund „Kein verlässlicher Zugang erkennbar“. Auch ein ungeschützter
Server bleibt ein mögliches Ziel.

## Welche Aufgabe hat die Karte in diesem Deck?

Die CardSpec beschreibt die Wirkung. Karten-Hints schlagen mögliche
Verwendungen vor. First Blood prüft für jede Verwendung, welchen Bedarf
der konkrete Plan hat und welche anderen Karten ihn decken. So lassen sich
auch Beiträge erklären, die kein festes Kartenpaar bilden.

- **Je Karte, Verwendung und Siegweg** festhalten, ob sie den Abschluss
  trägt, vorbereitet, absichert, ersetzt oder gefährdet. Ausspielen,
  Installieren, Aktivieren, Zurückhalten und Verbrauch getrennt begründen,
  soweit relevant. Mehrere Rollen und „Zweck offen“ sind zulässig.
- **Den gewünschten Zustand benennen.** Was soll sich bei der eigenen
  oder der gegnerischen Seite verändern, wann und wofür? Welche Menge
  reicht aus? Wo fehlen belastbare Grenzen? Zwischen Aufbau, Vorbereitung
  eines Zeitfensters und Abschluss unterscheiden.
- **Den Nutzen weiterer Exemplare erklären.** Weitere Kopien können
  die Verfügbarkeit erhöhen, zusätzliche Einsätze ermöglichen oder nach
  dem Aufbau entbehrlich werden. Nötige Partner, Ersatzkarten, Kosten,
  Risiken und konkurrierende Verwendungen mit Kartenbelegen ausweisen.
  Erreichbarkeit und Wahrscheinlichkeit getrennt beurteilen.

### Beispiel Runner · TRQ 14 – Fixer

| Karte | Aufgabe im Plan | Grenze oder Zielkonflikt |
| --- | --- | --- |
| 12 × Faked Hit | Von null auf sieben Punkte Schlechte Publicity kommen. Sieben Einsätze kosten allein 35 Credits. | Je zwei nicht verhinderbare Hirnschaden. Erst der siebte gutgeschriebene Punkt gewinnt auch bei gleichzeitiger Flatline. |
| 9 × N.E.T.O. | Mit einer Aktion mehrere passende Karten auf die Hand bringen. | Jede genommene Karte kostet einen Credit. Der Chip ist kein zulässiges Ziel. Die maximale Handgröße steigt dadurch nicht. |
| 3 × Mantis, Fixer-at-Large und 1 × Militech MRAM Chip | Die Suche kann den einzigen Chip erreichen. Er erhöht die maximale Handgröße um drei. | Ist der Chip bereits verfügbar, kann die Suche einen fehlenden Treffer oder Geld beschaffen. Der Chip verhindert keinen Schaden. |
| 9 × Preying Mantis | Eine installierte Mantis kann eine zusätzliche Aktion liefern. In einer Liste mit Poisoned Water Supply kann sie danach als Connection verbraucht werden. | Bei Fortsetzung bleibt der nicht verhinderbare Hirnschaden am Zugende fällig. Dieselbe Installation kann nur einmal geopfert werden. |
| 11 × Loan from Chiba | Bei Installation zwölf Credits für den Aufbau und die Treffer gewinnen. | Laufender Verlust und Zahlungspflicht von zehn Credits je Exemplar beim Verlassen des Spiels. Zahlungsunfähigkeit führt zur Niederlage. |

Der Chip verschiebt die Frist. Ohne weitere Modifikatoren sinkt das
Handlimit mit Chip nach vier überlebten Treffern auf null und nach fünf
auf −2. Ohne Chip ist es schon nach drei Treffern negativ. Bei der
[Abwurfprüfung](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts)
führt ein negatives Limit selbst mit voller Hand zur Niederlage. N.E.T.O.
kann vorher Karten nachliefern. Zufälliger Schaden kann den nächsten
Treffer kosten.

**Offene Regelfrage zur Gutschrift.** Die [Siegprüfung](../../../packages/engine/src/game/win-conditions.ts)
gibt sieben gutgeschriebenen Punkten Vorrang. Auf `e3f043fc5a` kann schon
ein mögliches Rezzen von Department of Plausible Deniability die
[Gutschrift aufschieben](../../../packages/engine/src/mechanics/runner-bad-publicity.ts#L99).
Bei sechs Punkten, nur Faked Hit auf der Hand und verdeckter Abteilung
ohne Sysop gewinnt der Runner gegen null Korp-Credits. Bei einem Credit
endet das Spiel durch Flatline, bevor die [Antwortwahl](../../../packages/engine/src/game/choices/runner-bad-publicity-prevention.ts#L53)
zustande kommt. Ob diese Reihenfolge trotz unmöglicher Prävention gewollt
ist, muss getrennt geklärt werden. Bis dahin den beobachteten Ablauf als
offene Regelfrage führen. Er begründet weder eine verbindliche Regelvorgabe
noch einen KI-Fehler. Bei gleicher Runnersicht und gleichem Guthaben darf
der Austausch einer unbekannten verdeckten Karte die Einschätzung des
Runners nicht verändern.

### Beispiel Korp · Welche Lage soll entstehen?

Bei „Express Shutdown“ setzt Trojan Horse einen Agendadiebstahl im
letzten Runner-Zug voraus. Ein bereits vorhandener Tag erlaubt Scorched
Earth und Punitive Counterstrike auch ohne diesen Diebstahl. Nach einem
fehlenden Auslöser bleiben andere Wege wie Zugriffsschaden prüfbar.
„Classic Tag ’n’ Bag“ nutzt unter anderem Urban Renewal und Punitive
Counterstrike. Für die Erkennung zählt die Verwertung eines Tags auch
ohne Scorched Earth.

Für eine beschleunigte Wertung braucht die Korp genügend Mittel für den
Ausbau innerhalb eines kurzen Zeitfensters. Im geschützten Wertungsfort
kann dieselbe Einnahmequelle vorrangig das Aktivieren von ICE finanzieren.
Einen Marker auf Vapor Ops kann sie auszahlen oder übertragen. Beide
Verwendungen konkurrieren um denselben Marker.

Wiederkehrende Zusammenhänge lassen sich als versionierte Muster mit
Wirkungen, Bedingungen, Alternativen und Gegenfällen von Hand pflegen.
Ein redaktioneller Hinweis auf eine Kombination liefert dafür einen
Prüffall. Er erteilt weder einen Spielbefehl noch eine Zusage zur KI.

## Wann wird gerechnet?

First Blood erhält eine eigene, lesende Auswertung. Der heutige
[KI-Eingabepfad](../../../packages/ai/src/runtime/ai-decision-input.ts),
die [Ableitung aus der Liste](../../../packages/ai/src/deck-doctrine-runtime-context.ts)
und der [Cache für Entscheidungen](../../../packages/ai/src/decision-derived-cache.ts)
bleiben unverändert.

| Zeitpunkt | Geplante Berechnung und Wiederverwendung |
| --- | --- |
| Standarddeck bei der Katalogpflege | Den strategischen Befund für jede Fassung vorab erzeugen und mitliefern. Vor Anzeige die Bindung an die Eingaben prüfen. |
| Eigene Liste, Import oder geänderte Kopie | Beim ersten Bedarf im Editor oder bei der KI-Auswahl berechnen. Bei gleichem Inhalt wiederverwenden. Eine Umbenennung allein erfordert keine neue Strategieanalyse. |
| Auswahl von Deck und KI | Den Befund mit den Nachweisen für die ausgewählte Seite, Steuerung und tatsächlich wirksame Taktik oder Präferenz abgleichen. Beim Wechsel die Aussage zur Unterstützung aktualisieren. |
| Während der Partie und bei Wiederaufnahme | Keine neue First-Blood-Berechnung für Spielentscheidungen. Die bestehende KI bewertet die aktuelle Lage weiter wie bisher. |

Drei Bindungen getrennt prüfen.

| Ergebnis | Maßgebliche Eingaben |
| --- | --- |
| Strategischer Befund | Normierte Liste inklusive Seite und Identität, Regel- und Kartenstand, Pool, Format, Punkteziel sowie Revisionen von Hints, Strategiekatalog und Analyse. Fehlt im Editor etwa die Regel für Verfolgungsgleichstände, bleibt die betroffene Aussage bedingt. |
| KI-Unterstützung | Weg, Fähigkeit, wirksames Profil samt Variante und Stufe, Software- und Belegfassung, konkrete Voraussetzungen und gültige Taktiken oder Präferenzen. Ein geändertes Verfolgungsprofil erfordert eine neue Prüfung der betroffenen Belege. |
| Anzeige | Aktueller sichtbarer Entwurf oder ausdrücklich gewählter, autorisierter Deckplatz. Redaktionelle Angaben nur für die geprüfte Standardfassung. Eine umbenannte Kopie kann den strategischen Befund übernehmen, ohne die Anleitung oder eine geprüfte KI-Präferenz zu erben. |

Bei ungültigen oder veralteten Eingaben die betroffene Aussage ausblenden
und im zulässigen Kontext den Grund nennen. Der bestehende Spielstart
bleibt davon unabhängig.

Vorberechnung und frische Berechnung müssen fachlich übereinstimmen.
Für unveränderte Listen, Mengenänderungen und Variantenwechsel die Zahl
der tatsächlichen Berechnungen prüfen. Die statische Analyse benötigt
weder eine laufende Partie noch eine eigene dauerhafte Datenbank.

### Erster Auswertungsschritt

Der eigene Einstieg [`@netgrid/ai/first-blood`](../../../packages/ai/src/first-blood.ts)
liest eine eigene editierbare Liste und den ausdrücklich gewählten
Regelkontext. Die Aufrufer bestimmen Pool und Format unabhängig von der
gespeicherten Vorliebe des Decks. Ein unbekanntes Verfolgungsprofil
bleibt offen. Die gemeinsame Deckprüfung unterscheidet gültige Listen,
unvollständige Entwürfe und nicht auswertbare Eingaben.

Die Kartenrollen und Funktionssignale nutzen dieselben Hint-Felder wie
DeckDoctrine V2. Die alten Ranglisten, Taktiken und Nachweise gelangen
nicht in den Befund. R2-6 trennt unmittelbare Publicity, Preis und
Eigenschaden. R3 hält den Verbrauch von Connections gesondert fest.
K2 trennt Operationen zur Tag-Vergabe, Schaden bei vorhandenem Tag
und Effekte beim Zugriff samt Kosten und ausgeschlossenen Orten.
Die aktuelle Auswahl an Wirkungen ist ein erster Ausschnitt. Ein fehlender
Treffer in diesem Ausschnitt erlaubt keinen Ausschluss eines Siegwegs.

Die [gezielten Vergleiche](../../../packages/ai/src/first-blood.test.ts)
prüfen frische und wiederverwendete Befunde, Kopien, Importe und die
vorhandenen Profile. Nur vertrauenswürdige Vorberechnungen aus dem
Katalog oder der eigenen Sitzung dürfen übergeben werden. Es gibt keinen
globalen Speicher für private Listen. Der bestehende KI-Einstieg nutzt
die neue Auswertung nicht.

#### Katalog und eigene Listen

Der [Kataloglauf](../../../scripts/first-blood-catalog.ts) berechnet für
alle aktiven Standardfassungen die Fakten vor. Beim Abschluss von FB-02
waren es 65 Runner- und 74 Korp-Listen mit 139 verschiedenen Befunden.
Der [Pflegecheck](standard-deck-guide-validation.md#pflege-gate) vergleicht
die ausgelieferten Daten vollständig mit einer frischen Berechnung.
Listen mit gleichem Inhalt und Regelkontext teilen sich einen Eintrag.
Weder Deckname noch ID, Anleitung oder Kontozugehörigkeit sind Teil des Schlüssels.

Für Katalog und Editor gilt [derselbe Kontext](../../../apps/web/app/api/decks/strategy-profile/first-blood-editor.ts).
Der Editor prüft das Listenformat mit sieben Agendapunkten als Vergleichsziel.
Partiepool und Verfolgungsprofil sind dort unbestimmt. Das gespeicherte
Poolkürzel kann historisch sein, etwa bei „Mobile Werkstatt“. Ein ausdrücklich
gewählter Partiepool ist dagegen verbindlich und ändert den Schlüssel.

Beim Öffnen des internen KI-Deckprofils prüft der
[Server](../../../apps/web/app/api/decks/strategy-profile/first-blood-data.ts)
zuerst die aktuelle Eingabe. Er bildet den Schlüssel aus der normierten
Liste und den wirksamen Regeln, Karten- und Hint-Fassungen. Bei einem
Treffer verwendet er den Katalog oder bestätigt den letzten Befund im
[geöffneten Editor](../../../apps/web/features/decks/deck-strategy-profile-request.ts).
Der Browser erhält nur die Zusammenfassung der eigenen Liste und sendet
zur Wiederverwendung nur deren Schlüssel neben dem aktuellen Deck.
Bei einer neuen Liste berechnet der Server die Fakten auf Anfrage.
Der Entwurfsstatus wird auch bei gleichem Schlüssel neu geprüft.
Ungültige Eingaben liefern Fehlergründe ohne alten Befund.

Die [Zugangsprüfungen](../../../apps/web/app/api/decks/strategy-profile/first-blood-data.test.ts)
zählen vollständige Faktenberechnungen je Seite. Sie verwenden die
Standardvorschau, den Kontoclient mit Testantwort, die Gastbibliothek mit
simuliertem Speicher, Export und Import sowie die echte Profilroute.

| Abruf je Seite | Zusätzliche Berechnungen |
| --- | ---: |
| R2 oder K2, auch als umbenannte Kopie aus Konto, Gastbibliothek oder Import | 0 |
| Sechs Faked Hit gegen Karte 320 tauschen oder in K2 ein Exemplar von 518 durch 502 ersetzen | 1 |
| Dieselbe geänderte Liste umbenennen, Einträge aufteilen und im selben Editor wieder aufrufen | 0 |
| Die private Variante ohne vorherigen Editorbefund erneut öffnen | 1 |
| Zur Standardliste zurückkehren | 0 |

Die Antwort des bisherigen Profils bleibt separat und stimmt im Vergleich
mit dem bisherigen Abruf überein. Spielstart, Entscheidungen, Planspeicher
und Wiederaufnahme haben keinen First-Blood-Aufruf. FB-03 wertet die
vorbereiteten Fakten separat aus. Ein ermittelter Kartenwert allein
belegt keine KI-Fähigkeit.

## Erste Siegwege und Gegenproben

### Erste Muster in FB-03

[Die Ableitung](../../../packages/ai/src/first-blood.ts)
mit Revision `fb03-paths-v6` liest die Fakten aus FB-02. Sie ist separat
aufrufbar und bekommt weder Decknamen noch Anleitung oder KI-Profil.
Die [Gegenproben](../../../packages/ai/src/first-blood.test.ts) prüfen
auch umbenannte und importierte Listen. Editor, Deckauswahl und
Standardanleitung verwenden die Kurzfassung. Die spielende KI bleibt getrennt.

| Muster | Aussage am Referenzfall | Grenze |
| --- | --- | --- |
| `runner.direct_publicity` | R2-6 liefert von null aus sechs der sieben nötigen Punkte. R2-7 deckt den Bedarf rechnerisch genau. Sieben Einsätze von Faked Hit kosten 35 Credits. | Jeder Einsatz verursacht zwei Punkte Hirnschaden, die sich nicht verhindern lassen. Der Runner muss bis zur Gutschrift des siebten Punktes überleben. Eine gleichzeitige Flatline hebt diesen Sieg nicht auf. |
| `corp.tag_and_bag` | In K2 setzt Trojan Horse den Diebstahl im letzten Runner-Zug voraus. Chance Observation braucht einen Run-Versuch im letzten Runner-Zug und einen erfolgreichen Trace. Ein vorhandener Tag erlaubt die Verwertung auch ohne diese Vorbereitung. | K2a behält die Schadensoperationen, K2b die Tag-Quellen. In beiden fehlt ein Teil der untersuchten Folge. |
| `corp.access_damage` | TRAP! kann in K2 für vier Credits beim selben Zugriff Schaden und einen Tag liefern. Die Zahlung zählt einmal. Setup! und Fetal AI bleiben in K2a und K2b eigene Schadensquellen. | Zugriffsorte, Aktivierung und Zahlung hängen am jeweiligen Effekt. Ein Schadensbetrag allein belegt keine Flatline. |

Als erste Arbeitshypothese gilt direkte Publicity als möglicher Abschluss,
wenn die einmaligen Beiträge das Ziel erreichen oder höchstens ein Punkt
fehlt. Bei geringerem Vorrat erfasst die Analyse nur den Beitrag.
R2-1 liefert einen Punkt, R2-0 keinen. Diese Einordnung legt weder den
Hauptweg fest noch schließt sie andere Quellen oder Rückholung aus.

Die Verfügbarkeit bezieht sich auf fünf zufällige Karten ohne Zurücklegen,
Suche oder Neuziehen. R2-6 enthält mit 52,87 % Wahrscheinlichkeit mindestens
einen direkten Treffer in dieser Auswahl. K2 enthält mit 21,79 % mindestens
eine der fünf Tag-Operationen und eine der sechs Schadensoperationen.
Zugriffseffekte zählen in dieser Rechnung nicht als gezogene Operationen.
Ob die Voraussetzungen zum Ausspielen eintreten, bleibt offen.

Der [Abgleich aller 139 Standardlisten](first-blood-fb-03.md#katalogvergleich)
trennt die Häufigkeit eines Musters von der Zuordnung des Hauptziels.

**Direktiven je Verwendung.** Die [Auswertung beider Partien](first-blood-phasendirektiven.md)
trennt Aufbau, Vorbereitung und Abschluss. Sie begründet, wann zusätzliche
Handkarten einen Schadenspuffer bilden, warum eine installierte Karte mit
der Aktivierung warten kann und welche Kosten zum Abschluss gehören.
Für die Korp gelten dieselben Phasen und Prioritäten. Eine Direktive
beschreibt einen möglichen Nutzen unter Bedingungen. Die spielende KI
liest sie weiterhin nicht.

**Gegenprobe R8e.** [Neato-chism from Chiba](first-blood-phasendirektiven.md#zweite-partie-mit-neato-chism-from-chiba)
zeigt einen zweiten Abschluss ohne Runs. Die Analyse trennt direkte Punkte
von gegnerabhängigen Trace-Reaktionen. Ein Run kann die künftigen
Zahlungen aller installierten Conferences kosten. Die Szenariorechnung
verwendet die Zahl aktiver Exemplare, das wirksame Handlimit und noch
fehlende Punkte. Sie trennt den allgemeinen Schadenspuffer von der Zahl
gleichartiger Treffer, die auch bei ungünstigstem Kartenverlust für die
Folge reichen. Die Kartenreihenfolge und die gegnerische Liste sind keine
Eingaben der Analyse.

**Weitere Muster.** In K4 richtet sich die Tag-Zahl von
[Manhunt](../../../packages/cards/src/specs/proteus/onr_proteus_050_manhunt.card-spec.ts)
nach der Trace-Differenz. Die Analyse bewahrt diese Abhängigkeit.
Der [Abschluss von FB-03](first-blood-fb-03.md) dokumentiert außerdem
Rückholung, Verbrauch, alternative Zugänge, Erschöpfung, Wertung,
Finanzierung, konkurrierende Ziele und die Grenzen der Zuordnung.

### Festgelegte Referenzfälle

Die [39 offenen Fassungen](first-blood-fb-01.md#offene-referenzfälle)
haben vorab festgelegte Erwartungen. Für die [unabhängige Abnahme](first-blood-fb-01.md#unabhängige-abnahme-in-fb-06)
blieb je Seite ein weiterer Fall mit Gegenprobe bis FB-06 zurückgehalten.

Für jede Liste vor Sichtung der Analyseausgaben das Ziel, die Mittel,
den Engpass und den KI-Hinweis jeweils mit **Pflichtaussage, unzulässiger
Aussage und zulässiger Unsicherheit** festhalten. Dazu gehören die
Regelbedingungen, unverzichtbare Schritte, austauschbare Wege und ein
unterscheidender Gegenfall. Die folgenden Beispiele und alle in den
Reviews genannten Listen sind offene Kontrollen.

| Offener Fall | Muss erkennbar sein | Unzulässige Aussage | Darf offenbleiben |
| --- | --- | --- | --- |
| Fixer mit sechs Faked Hit ohne weitere Quelle oder Rückholung | Die Absicht bleibt erkennbar. Von null reichen die direkten Beiträge allein nicht für sieben. | „Sicherer Abschluss“ oder „kein Publicity-Plan“ allein wegen der Kopienzahl. | Wie oft fremde Beiträge helfen. |
| Express Shutdown mit Trojan Horse | Der Tag aus dieser Quelle hängt vom letzten Runner-Zug ab. Ein vorhandener Tag ist unabhängig davon verwertbar. | Die eigene Quelle liefert jederzeit einen Tag. | Ob der Runner das Zeitfenster eröffnet. |

In FB-02 und FB-03 zunächst für diese beiden Listen den Weg von der
Kartenwirkung bis zur verständlichen Erklärung verfolgen. Ein belegter
Engpass genügt, wenn sich die vollständige Folge nicht ableiten lässt.
Eine Suche nach optimalen Zügen gehört nicht zur Deckanalyse.

### Weitere offene Kontrollen

| Seite und Ziel | Was einen Weg trägt | Unterscheidende Gegenprobe |
| --- | --- | --- |
| Runner · Agendapunkte | Zugänge und Zugriffe über Zentralserver oder Außenforts, Brecher, Umgehung oder Entfernung von ICE | „Virtually Breakerless“ kann über Runs gewinnen. WNS License sperrt den Agendasieg erst im Spiel. Der bloße Listeneintrag genügt dafür nicht. |
| Runner · Schlechte Publicity | Direkte oder bedingte Punkte, etwa durch Faked Hit oder Poisoned Water Supply. Finanzierung, Handkarten, Aktionen und verbrauchte Connections berücksichtigen. | Sechs TRQ-13/14-Listen mit 9 bis 12 Faked Hit von „Hidden Backdoor Sabotage“ mit zwei Kopien unterscheiden. Dort auch Frame-Up und Scaldan einbeziehen. Ein bedingter Publicity-Weg bleibt möglich. Beide TRQ-17-Varianten und „Connection Pressure“ auf Mischformen prüfen. |
| Runner · Korp kann nicht mehr ziehen | Gezielte Erschöpfung von F&E und ein erzwungener Ziehvorgang gemäß Engine | Kartenentfernung durch Cascade und zusätzliche Ziehversuche durch Skivviss unterscheiden. Erst das erforderliche Ziehen aus leerem F&E löst die Niederlage aus. Mehrfachzugriff allein genügt nicht. |
| Korp · Agendapunkte | Finanzierbare Wertung über geschützte Forts oder beschleunigten Ausbau, etwa bei „Panzer Division“ und „Universal Fast Advance“ | Pflichtagenden allein begründen keine bestimmte Spielweise. Bei „Classic Tag ’n’ Bag“ reicht von null eine Wertung von Political Overthrow für ein Testziel von sechs, für sieben braucht es weitere Punkte. Die Publicity-Schwelle bleibt sieben. |
| Korp · Flatline | Zusammenpassende Schadensquellen, Tag-Vergabe und Verwertung oder Zugriffsschaden, etwa bei „Classic Tag ’n’ Bag“ und „Express Shutdown“ | Dieselben Schadenskarten ohne eigene Tag-Quelle dürfen keinen selbstständig vorbereiteten Tag-and-Bag-Plan ergeben. Tag-Quellen ohne Verwertung separat prüfen. |

Die [Prüfung der Spielendgründe](first-blood-fb-01.md#fehlende-siegwege-und-wirkungen)
ordnet unbezahlte Korp-Verpflichtungen und das Verlassen des Spiels durch
gerezztes Nevinyrral als Risiken der Korp und bedingte Gelegenheiten für
den Runner ein. Seltene oder noch unverstandene Wirkungen offen ausweisen.

### Eigene Decks als entscheidende Gegenprobe

R1 und K1 sind frei zusammengestellte Listen. R2k und K2k prüfen
unveränderte Kopien unter neuer ID. Varianten ändern gezielt einzelne
Voraussetzungen. Maßgeblich sind die [gebundenen Listen](first-blood-referenzlisten.json)
und die Erwartungen aus FB-01.

| Änderung | Erwartete Reaktion |
| --- | --- |
| Kreditquelle oder ICE-Schutz durch funktional ähnliche Karte ersetzen | Der Siegweg bleibt erkennbar. Kosten und Bedingungen werden neu erklärt. |
| Faked Hit von zwölf auf sechs Kopien reduzieren, ohne weitere Quelle, Wiederverwendung oder fremde Beiträge | Die Absicht kann klar bleiben. Aus eigener Kraft reichen sechs Einzelpunkte für das Ziel sieben nicht aus. |
| In TRQ 17 „misc.for-sale“ das einzige Faked Hit entfernen oder Connections reduzieren | Sechs Poisoned Water Supply und ein Faked Hit kosten regulär 29 Credits und verbrauchen zwölf installierte Connections. Ohne Faked Hit bleiben im ersten Durchlauf höchstens sechs direkte Punkte. Zufälliges Rückmischen über MIT West Tier gesondert ausweisen. |
| Bei der Korp von 14 auf 13, eine und null passende Mietkaufkarten wechseln | Häufigkeit und Ziehchance folgen der Menge. Bei null entfällt diese Finanzierung. Andere Wege zur Wertung bleiben prüfbar. |
| Den Träger einer Kombination entfernen, gleich viele Hilfskarten behalten | Die alte Kombination verliert ihre Begründung. Reine Unterstützung darf sie nicht erhalten. |
| Eine gültige Liste im Editor verkürzen, eine unbekannte Karte importieren oder das Format wechseln | Alte Ergebnisse sofort ausblenden. Bei bekannten Karten den Entwurfsstand benennen. Bei unprüfbaren Eingaben betroffene Aussagen mit Grund sperren. |

## KI-Unterstützung getrennt prüfen

Schritt, konkrete Folge und gesamter Siegweg erhalten getrennte Aussagen.
Jeweils die zugrunde liegenden Entscheidungen, Alternativen, Wirkung,
Gegenfall und den geprüften Umfang festhalten. Bei der Korp
[Oldboy und Maestro](../ai/controller-contract.md#corporation-ki) getrennt
beurteilen. Ohne gewählte Variante die Unterschiede kenntlich machen.
Belege nur auf Listen mit denselben relevanten Voraussetzungen übertragen.
Widersprüche für dieselbe Situation zuerst klären oder die betroffene
Aussage als ungeprüft kennzeichnen. Sonst die Tabelle von oben nach
unten anwenden. Die erste zutreffende Zeile entscheidet.

| Anzeige | Entscheidung im benannten Umfang |
| --- | --- |
| Nicht unterstützt | Ein unverzichtbarer Schritt fehlt nachweislich und hat keinen Ersatz. Das hat Vorrang vor Erfolgen bei anderen Schritten derselben Folge. Für den gesamten Siegweg müssen alle tragenden Alternativen nachweislich scheitern. |
| Teilweise unterstützt | Mindestens eine vollständige Ausführung ist belegt und bei einer anderen Ausführung besteht eine belegte Einschränkung. Beide benennen. |
| Unterstützt | Für den gesamten benannten Umfang wählt die KI die wesentlichen Schritte bei echten Alternativen selbst, erreicht die beabsichtigte Wirkung und reagiert angemessen auf einen unterscheidenden Gegenfall. |
| Ungeprüft | Die Aussage ist mit den gültigen Belegen nicht entscheidbar. Fehlende, veraltete oder widersprüchliche Nachweise offenlegen. Belegte Teilschritte bleiben sichtbar, etwa „Aufbau belegt, Abschluss ungeprüft“. |

Eine Lücke braucht einen nachweislich fehlenden Entscheidungspfad oder
eine trennscharfe Fehlentscheidung bei echter Wahl. Eine einzelne verpasste
Gelegenheit stützt nur eine situationsgebundene Aussage. Ein fehlendes
legales Angebot, eine begründete Alternative oder eine abgewehrte Wirkung
belegen keine fehlende Planung. Eine erzwungene Aktion prüft die Wirkung.
Für eine Aussage über freiwilligen Verzicht muss die Alternative legal
und bezahlbar bleiben.

Die [technische Spielbarkeit](../../../packages/decks/src/classic-formats.ts#L129)
(`aiPlayable`) prüft die Liste und die Unterstützung der einzelnen Karten.
Sie bleibt von der strategischen Eignung getrennt. Auch `runtimeStatus`,
die V2-Abdeckung, eine leere Rangliste oder eine niedrige Siegquote
reichen allein für keine Einstufung der Spielweise aus.

Der Runner kann bereits unter engen Bedingungen einen
[Schritt für Publicity über Connections](../../../packages/ai/src/runner/hand-development/connection-publicity.ts)
anbieten, etwa wenn HQ und F&E wegen fehlender Brecherabdeckung blockiert
sind und er keinen Tag hat. Daraus folgt keine Aussage über den Aufbau
einer Folge von Faked Hits. Den Nachweis immer auf die konkrete Spielweise
und die tatsächlich geprüften Schritte begrenzen.

### Was die geprüften Entscheidungen belegen

Bei mehrzügigen Siegwegen **Aufbau, Übergang zum Abschluss und Abschluss**
getrennt ausweisen. Ein Treffer aus einer vorbereiteten Stellung lässt
offen, ob die KI diese Stellung selbst herbeiführt. Für den Aufbau muss
der Nachweis freie Entscheidungen über eine Zuggrenze hinweg enthalten.
Ein Gegenfall soll zeigen, ob die KI auf ein entfallenes Zeitfenster oder
dringende Gegenwehr reagiert. Fehlen solche Belege, bleibt die jeweilige
Fähigkeit in FB-04 ungeprüft. Eine nachvollziehbar ausgewiesene Lücke
steht der Abnahme der Deckanalyse in Phase 1 nicht entgegen.

Die Gegenprüfung vom 26.12.2026 auf `e3f043fc5a` umfasste 30 freie
KI-Entscheidungen, sechs manuell gewählte Alternativen und 24 Replays
mit übereinstimmendem StateHash. Die Ausgangslagen waren vorgegeben
(Format Unlimited, Pool `originalset_proteus`, sieben Agendapunkte).
Der lokale Prüfnachweis liegt unter
`docs/Berichte/Projekt-First-Blood/Planreview-1/Pruefnachweis.md`.
Es gab keine vollständigen Partien. Diese Stellungen liefern weder
Siegquoten noch den Nachweis, dass die spätere Analyse neutral bleibt.

| Stellung | Beobachtung | Reichweite des Belegs |
| --- | --- | --- |
| TRQ 14 – Fixer, sechs Punkte Schlechte Publicity, ein Klick, fünf Credits, keine Abwehr, eine oder drei Handkarten | Die Runner-KI 0.9 wählte auf `normal` und `hard` in allen vier Fällen einen Run auf F&E. Faked Hit gewann in allen vier kontrollierten Alternativen, bei einer Handkarte trotz Flatline. | Die KI kann den sofortigen Sieg übersehen. Der Aufbau ab null und der Ausgang des gewählten Runs bleiben offen. Bei fünf Punkten und nur Faked Hit verliert der Runner durch die Flatline beim sechsten Punkt. |
| Express Shutdown, Agendadiebstahl im letzten Runner-Zug vorgegeben, drei Klicks, fünf Credits, kein Tag, fünf ungeschützte Runner-Handkarten | Oldboy 0.9 und Maestro 0.1 wählten auf `hard` jeweils Trojan Horse → Scorched Earth → Punitive Counterstrike. Sechs Fleischschaden führten zur Flatline. | Diese Ausführung ist belegt. Bei sechs ungeschützten Karten bliebe nach demselben Schaden eine leere Hand. Bei vier Credits fehlt nach dem Tag das Geld für Scorched Earth, ohne Diebstahl fehlt das Angebot für Trojan Horse. Der freiwillige Verzicht bei legaler Alternative bleibt ungeprüft. |

### Schlechte Publicity im Decklabor

**Warum dieser Siegweg Vorrang hat.** Die Gegenrechnung zu Claudes
Review umfasst 17.499 abgeschlossene KI-Partien vom 19. bis 26.12.2026,
davon 17.415 aus dem Decklabor. In der [bereinigten Stichprobe](../../../packages/ai/src/deck-performance-local.ts#L164)
zählt je Spielursprung die Runner-Zeile mit KI auf beiden Seiten.
Claudes Auswahl von 17.058 Partien war nicht exakt rekonstruierbar.
Die Abfrage und ihre Grenzen stehen in `Claude-Abgleich.md`.

| Vom Runner verwendete Listen | Runner-Siege | Anteil |
| --- | ---: | ---: |
| Sechs TRQ-13/14-Listen mit 9 bis 12 Faked Hit | 261 von 1.678 | 15,6 % |
| Zwei TRQ-17-Listen mit Poisoned Water Supply | 92 von 463 | 19,9 % |
| Übrige Listen | 9.746 von 15.358 | 63,5 % |

FB-03 ordnet allen acht Listen Schlechte Publicity als Hauptziel zu.
In den sechs Faked-Hit-Listen sind nur vier von 37 Karteneinträgen ohne
Rollenzuordnung. Kein einziger der 10.099 Runner-Siege in der gesamten
Stichprobe endete über [sieben Punkte Schlechte Publicity](../../../packages/engine/src/game/win-conditions.ts#L22).
Auch bei gleicher Korp-Liste, Revision, KI-Konfiguration und gleichen
Spielregeln bleibt ein großer Abstand. In 166 vergleichbaren Gruppen
gewinnen die acht Listen 16,5 % ihrer Partien. Bei gleicher Gewichtung
der Gruppen erreichen die übrigen Listen 61,3 %.

Die Ergebnisse begründen einen Prüfauftrag. Sie lassen offen, wie oft
ein Sieg erreichbar war und welchen Anteil Deckbau, Gegner oder KI daran
haben. Für eine konkrete Warnung zählt die [belegte Entscheidung](#was-die-geprüften-entscheidungen-belegen).
Der verpasste Abschluss beim Fixer belegt weder einen fehlenden Aufbau
bei allen acht Listen noch eine generelle Schwäche jedes Publicity-Decks.
Die beiden TRQ-17-Varianten erlauben eine Gegenprobe mit anderem Aufbau.

### Hinweis vor dem KI-Spiel

Bei einer belegten Lücke in einem Hauptweg die betroffene Folge benennen.
Bei gleichrangigen Wegen die andere Möglichkeit sichtbar lassen. Eine
Nebenstrategie erhält den Hinweis nur in ihren Details. Ein unbekannter
Plan oder fehlende Prüfdaten lösen keine Negativwarnung aus. Ein Hinweis
ändert keine Startregel.

**Beispiel für die Deckwahl bei passender Version und Stufe**

> **Runner-KI · Faked Hit** · Die KI kann einen sofortigen Sieg mit
> Faked Hit übersehen. Der Aufbau über mehrere Züge ist noch ungeprüft.

**Ergänzung im Standarddeck-Dialog**

> **Siegweg** · Sieben Punkte Schlechte Publicity
>
> **Spielweise** · Faked Hit ohne Runs
>
> **Warum?** Zwölf Exemplare helfen, genügend Treffer zu ziehen.
> N.E.T.O. füllt die Hand auf. Der Hirnschaden senkt das Handlimit.
> Sobald der siebte Punkt gutgeschrieben ist, gewinnt der Runner auch
> bei gleichzeitiger Flatline.

Den Hinweis an die sichtbare, autorisierte Auswahl von Teilnehmer,
Spielseite, Deckplatz und KI **vor der Zufallsauflösung** binden.
Die [bestehende Deckwahl](../../../apps/web/features/match-start/resolve-match-deck-pair.ts)
kann für `random_standard` bereits aus dem Seed eine konkrete ID liefern.
Die Auswahl bleibt verdeckt. Für sie weder eine profilspezifische Anfrage
auslösen noch über Text, Symbol oder Status die Strategie verraten.

Die [Prüfungen in FB-05](first-blood-fb-05.md#prüfungen) erfassen
dieselbe Liste bei ausdrücklicher Wahl und bei Zufallswahl sowie getrennte
Deckpaare. Bei Wechsel von Seite, Liste, KI, Stufe oder Steuerung entfernt
die Oberfläche alte Hinweise sofort und verwirft verspätete Antworten.
Für die Korp prüfen synthetische Testdaten die Darstellung einer Schwäche.
Daraus entsteht keine ausgelieferte Warnung.

## Umsetzung und Abnahme

| Paket | Voraussetzung | Ergebnis und Abnahme |
| --- | --- | --- |
| FB-01 · Bestand und Referenzfälle | Katalog, Anleitungen, Profile und CardSpecs | [Abgeschlossen](first-blood-fb-01.md). Alle 24 Ziele, Mehrfachbezüge, fehlenden Wirkungen und Leser eingeordnet. Offene und unabhängige Gegenproben vor FB-02 festgelegt. |
| FB-02 · Gemeinsame Auswertung | FB-01 | [Abgeschlossen](#erster-auswertungsschritt). Kartenfakten und Rollensignale für beide Seiten getrennt von der spielenden KI ausgewertet. Vorberechnung, Gleichheit und Wiederverwendung über Konto, Gastliste und Import geprüft. |
| FB-03 · Strategie und Kartenrollen | FB-02 | [Abgeschlossen](first-blood-fb-03.md). Die ersten sechs Bereiche des Befunds für beide Seiten erklären. Hauptweg, Nebenweg, fehlende Voraussetzungen, Mehrfachrollen, gewünschte Zustände und Zielkonflikte mit Gegenproben abdecken. Austausch, Verbrauch und Rückholung prüfen. |
| FB-04 · KI-Nachweise zuordnen | FB-03 | [Abgeschlossen](first-blood-fb-04.md). Der siebte Bereich ordnet die Unterstützung je Weg, Fähigkeit und KI-Variante zu. Einzelbelege, offene Fragen und fassungsgebundene Präferenzen sind getrennt geprüft. |
| FB-05 · KI-Hinweis und Standardanleitung | FB-03 und FB-04 | [Abgeschlossen](first-blood-fb-05.md). Beide Seiten und Listenarten, verdeckte Zufallswahl, Seiten- und Steuerungswechsel, Stufen und Mischdecks geprüft. Gleiche Siegwege in Standarddialog, Auswahl und Editor. Eigene Decks erhalten keine Anleitung. |
| FB-06 · Unabhängige Abnahme | FB-01 bis FB-05 | [Abgeschlossen](first-blood-fb-06.md). Korrekturen und neue Gegenproben, Vergleich aller 139 Anleitungen und unveränderte Entscheidungen für Runner, OldBoy und Maestro einschließlich Vorschau und Wiederaufnahme geprüft. |

### Korrektur vor FB-04

**Erledigt.** Die [Rollenbildung](../../../packages/ai/src/first-blood-corp.ts)
übernimmt die Verwendungsart aus den Kartenfakten. Der
[Transaktionsfälscher](../../../packages/cards/src/specs/originalset-v1/onr_v1_291_falsified-transactions-expert.card-spec.ts)
wird ausgespielt und nimmt Marker von einer gewählten Karte. Die Fähigkeit
von [Vapor Ops](../../../packages/cards/src/specs/originalset-v1/onr_v1_347_vapor-ops.card-spec.ts)
wird aktiviert und überträgt eigene Marker, die dann für eine Auszahlung
fehlen. Die [Gegenproben](../../../packages/ai/src/first-blood-references.test.ts)
decken zwei Listen allein mit der Operation, acht allein mit Vapor Ops,
drei Mischlisten und alle 13 umbenannten Kopien ab. Ein Beleg für das
Aktivieren kann das Ausspielen nicht bestätigen.

### Was FB-04 bis FB-06 liefern müssen

| Paket | Ergebnis aus den Reviews |
| --- | --- |
| FB-04 | Für jeden Siegweg Aufbau, Übergang zum Abschluss, Abschluss und Ausweichen bei entfallener Voraussetzung getrennt belegen. Für den Aufbau freie Entscheidungen über mindestens eine Zuggrenze verlangen. Ein vorgegebener Endzustand belegt nur die dort geprüfte Fähigkeit. Ohne Beleg bleibt die Teilfrage ungeprüft. |
| FB-05 | Bei Standardlisten und eigenen Listen die Einschränkung an die sichtbare Auswahl, Listenfassung, Analyse- und Belegrevision, Regelsituation, KI-Variante und Stufe binden. Der Editor allein kennt den späteren Spielkontext nicht. Bei fehlender Übereinstimmung keine Warnung übernehmen. Bei verdeckter Zufallswahl keine konkrete Liste abfragen oder verraten. |
| FB-06 | Die vorab festgelegten Aussagen mit je einer zurückgehaltenen Liste und der zugehörigen Gegenprobe pro Seite prüfen. Die [unveränderte KI](#nachweis-für-unverändertes-ki-verhalten) einschließlich Reserven und Wiederaufnahme nachweisen. Falsche Pflichtaussage, unbelegte Warnung, offengelegte Auswahl oder Verhaltensänderung verhindern die Freigabe. |

**Abdeckung und Richtigkeit getrennt ausweisen.** Auf dem Prüfstand
FB-03 hatten 85 der 139 Listen ein eindeutiges Hauptziel, 18 konkurrierende
und 36 nur bedingte Ziele. 27 Korp- und sieben Runner-Listen erhielten
Phasenhinweise. Bei 498 von 1.412 Korp- und 617 von 1.215 Runner-Einträgen
blieb der Zweck offen. Jeder Eintrag zählt je Kartendefinition und Liste
einmal. „Zweck offen“ bleibt eine eigene Aussage. Die Zahlen messen die
Abdeckung. Auch zwei bestandene unabhängige Fälle erlauben noch keine
allgemeine Trefferquote.

**Umfang bis zum Abschluss.** Begründet offene Fähigkeiten dürfen sichtbar
bleiben. Bei einem fortbestehenden Abnahmefehler bleibt die Freigabe
offen. Den Fehler und die betroffene Aussage dokumentieren. Zusätzliche
Strategiemuster und KI-Entwicklung gehören in spätere Aufträge. Review B
veranschlagt für die Korrektur und FB-04 drei bis sechs Personentage,
für FB-05 sechs bis zehn und für FB-06 drei bis sechs. Die Schätzung
setzt verfügbare Belege und Fälle zur Wiederaufnahme voraus.

### Technische Übergabe

- **Analyse.** Bestehende Quellen und reine Ableitungen lesend verwenden.
  Neue Befunde erhalten eine eigene Revision und bleiben außerhalb des
  produktiven KI-Profils. Keine Rückschreibung in Hints, Strategieziele,
  Taktiken, Rangfolgen oder Eingaben für Planung und Bewertung. Einen
  getrennten Einstieg in `@netgrid/ai` prüfen. Da dieses Paket bereits
  `@netgrid/decks` nutzt, würde ein Rückimport der KI einen Zyklus erzeugen.
- **Daten und API.** Den [gemeinsamen Validator](format-validation.md)
  nutzen. Für den Editor die getrennte Ausgabe neben den bisherigen Daten
  von `POST /api/decks/strategy-profile` prüfen. Entwurfsdaten ohne gültige
  Matchliste kennzeichnen. Bestehende Profilhashes und den
  [Validierungsvertrag](standard-deck-guide-validation.md) für Revisionen,
  veraltete Anleitungen und Serverstart erhalten. Keine Neuberechnung
  sämtlicher Profile bei jedem Start.
- **Anzeige.** Die Startwarnung auch ohne aktivierte KI-Detailinformationen
  zugänglich machen. Bei geänderten Mengen, Identität, Format oder Pool nur
  die zum aktuellen Entwurf passende Antwort zeigen. Ohne gewählte Liste
  keine Aussage. In DE, EN und FR auf schmaler und breiter Anzeige prüfen.
  Bei Standarddecks Zweck und redaktionellen Text erhalten. Eigene Decks
  brauchen keine hinterlegte Anleitung.
- **Sichtbarkeit.** Nur die eigene ausgewählte Liste oder freigegebene
  Standarddaten analysieren. Keine gegnerische Liste, private Analyse oder
  neuen Daten in öffentlichen Ereignissen, Logs oder Replays ausgeben.
  Die Anzeige verändert weder Spielstartregeln noch Engine, Zufall oder
  StateHash.

### Nachweis für unverändertes KI-Verhalten

Die Vergleichsbasis ist derselbe Softwarestand mit denselben Eingaben
ohne First-Blood-Auswertung. So bleiben parallele Arbeiten an
[Maestro](../ai/projekt-meister.md) unabhängig prüfbar.

1. An Standardlisten und Kopien jeweils vor und nach der Auswertung
   die bisherigen Profilhashes, Haupt- und Nebenstrategien, Taktiken und
   Korp-Präferenzen vergleichen. Jede Fassung mit sich selbst vergleichen.
2. Für Runner, Oldboy und Maestro dieselbe Stellung einschließlich
   Planspeicher zweimal unabhängig wiederherstellen, einmal ohne und
   einmal nach der Analyse für die Anzeige. Die vollständigen relevanten
   Eingaben einschließlich Sicht, legaler Aktionen, eigener Liste und
   Zufallsbedingungen vergleichen. Bei Maestro ein tatsächlich genutztes
   Vorschaufenster einbeziehen. Starthand, Abwurf,
   [Planwahl](../ai/planning-architecture.md), Aktionsbewertung,
   gewählte Aktion und Folgeauswahl müssen unverändert bleiben. Bei
   reproduzierten Abläufen auch Replay und StateHash vergleichen.
3. Den vom [KI-Worker](../../../apps/server/src/ai-decision-worker.ts#L170)
   fortgeschriebenen Planspeicher einschließlich gebundener Mittel und
   die nächste Entscheidung nach Wiederaufnahme vergleichen. Ein gleicher
   erster Klick bei abweichender Reserve verletzt bereits die Neutralität.
4. Den Datenfluss von der Deckwahl bis zur Entscheidung prüfen. Kein neuer
   Befund darf in Matchzustand, KI-Eingaben, Simulation oder Auswahl gelangen.
   Eine durch First Blood veränderte Entscheidung verhindert die Abnahme,
   auch wenn sie in der Beispielstellung besser erscheint.

### Wie wir den Nutzen prüfen

Der Vergleich zählt pro Seite und Siegweg zutreffende, fehlende, falsche
und offene Aussagen mit Bezugsmenge. Ziel und Begründung getrennt werten.
Eine richtige Zuordnung mit falschem Grund bleibt ein Begründungsfehler.
„Ungeprüft“ erfüllt keine Pflichtaussage. Unsicherheit ist nur dort
zulässig, wo sie vorab vorgesehen war. Ein als sicher ausgegebener
unmöglicher Abschluss und jede unbelegte Warnung verhindern die Abnahme.

Die beiden zurückgehaltenen Fälle blieben bis zur ersten Prüfung in FB-06
unbekannt. Nach einer Korrektur anhand eines aufgedeckten Falls dient
dieser der Regression. Für eine erneute unabhängige Aussage einen
frischen Fall verwenden.

Bei Mischdecks jeden belegten Weg einzeln prüfen. Für den Katalog
automatisch Abweichungen zu den Anleitungen auflisten und gezielt die
Streitfälle prüfen. Die
Anleitungen sind Vergleichsmaterial, keine fehlerfreie Wahrheit.
Für eigene Listen separat ausweisen, ob die Erkennung auf funktionalen
Ersatz stabil und auf entfernte Voraussetzungen empfindlich reagiert.

Für die Umsetzung gelten die [Testregeln](../../runbooks/testing.md).
Gezielt an `deck-doctrine-strategy.test.ts`, `strategy-profile-data.test.ts`,
`deck-strategy-profile-state.test.ts` und den betroffenen Dialogtests
anschließen. Den [Pflegecheck](standard-deck-guide-validation.md#pflege-gate)
bei geänderten Strategiequellen einplanen. Den Katalogvergleich als lesende
Auswertung vorsehen. Neue Partien sind dafür nicht erforderlich.

**Abschlusskriterium.** Für eine zurückgehaltene Liste je Seite lassen
sich Siegweg, benötigte Zustände und Aufgaben der Karten ohne Anleitung
erklären. Änderungen zeigen den richtigen Unterschied oder eine begründete
Unsicherheit. Jede Zusage und jede Warnung ist belegt. Die bisherige KI
entscheidet unverändert. Offene Fälle werden nach fehlender Fähigkeit und
Zahl betroffener Listen zusammengefasst.

**Außerhalb von Phase 1** bleiben das Trainieren oder Erweitern der
spielenden KI, eine eigene Steuerung pro Deck, automatische Deckumbauten,
Spielstärkenoten und neue Messreihen. Die Entscheidung über spätere
Verhaltensänderungen folgt erst aus den Ergebnissen.

### Möglicher Einstieg in Phase 2

Den [unmittelbaren Publicity-Sieg des Runners](#erster-runner-versuch)
zuerst untersuchen. Für die Korp bietet sich ein getrennter Versuch mit
dem Markertransfer an. Die Ergebnisse beider Seiten unabhängig beurteilen.

Ausgangspunkt ist eine konkrete Fehlentscheidung. Zuerst klären, ob der
zuständige Plan eine legale Möglichkeit auslässt, ihre Wirkung falsch
bewertet oder eine Information aus der Liste benötigt. Der übersehene
Sieg mit Faked Hit belegt für sich noch keinen Bedarf an Deckwissen.
Genügen die Fakten der Stellung, ist die Ursache im zuständigen Plan zu
untersuchen.

Für längerfristige Ziele zuerst die vorhandene
[Zug- und Kampagnenplanung](../ai/turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
prüfen. Welche Zwischenziele und Reserven kann sie bereits über einen
Zugwechsel verfolgen? Welche Spielweise deckt der zuständige Plan ab?
Für Bad Publicity verlangt der
[Runner-Planungsvertrag](../ai/runner-plan-contracts.md#L682) vor einer
produktiven Freigabe einen eigenen Vertrag oder einen ausdrücklich
definierten Modus. Eine Direktive aus FB-03 schließt diese Lücke allein
nicht.

Den Nutzen in zwei getrennten Vergleichen ermitteln.

1. **Zusätzliches Deckwissen.** Bei gleicher Planung nur die Information
   aus der eigenen Liste variieren. Festhalten, welche Entscheidung sich
   dadurch verbessert und wo die bisherige Planung bereits ausreicht.
2. **Mehrzügige Planung.** Bleibt ein belegtes Problem beim Aufbau
   bestehen, in einem gesonderten Versuch das Deckwissen konstant halten
   und nur die Planung ändern. Vor der fertigen Kombination beginnen.
   Prüfen, ob die KI bei echter Wahl heute Mittel bindet, sie nach dem
   Gegnerzug und bei Wiederaufnahme sinnvoll einsetzt und im Gegenfall
   wieder freigibt. Fortschritt am verbleibenden Bedarf und an der
   erreichten Wirkung messen. Das Befolgen einer Direktive genügt dafür
   allein nicht.

**Beispiel für den ersten Vergleich mit Maestro**

Zwei Lagen mit gleicher Hand, gleichen Mitteln und denselben legalen
Angeboten wählen. Nur eine der beiden eigenen Listen enthält einen
relevanten Partner oder Ersatz außerhalb der Hand. Zum
Beispiel kann ein Marker auf Vapor Ops je nach späterem Transferziel
unterschiedlich wertvoll sein. Zuerst prüfen, was Maestro bereits erkennt.
Dann jede Lage mit und ohne das fehlende Merkmal aus der serverseitig
gebundenen eigenen Liste vergleichen. Anzeige und Warnstatus bleiben
außerhalb der KI. Im Gegenfall muss die Übertragung oder Auszahlung legal
bleiben, während eine knappe Reserve die Abwägung verändert.

Den ersten abweichenden Plan, die Mittelbindung und die tatsächliche
Wirkung festhalten. Oldboy und Runner dienen bei einem reinen
Maestro-Versuch als unveränderte Kontrollen. Ohne nachgewiesenen
Zusatznutzen bleibt die bisherige Bewertung bestehen.

Die [B2-Partien von Meister](../ai/projekt-meister.md#befund-der-80-starts)
eignen sich nur eingeschränkt für diese Frage. Erst die nachträgliche
Analyse mit FB-03 ergab Phasenhinweise für zwei von acht Korp-Listen
und keine der vier Runner-Listen. Alle fünf Siegerwechsel lagen auf
anderen Listen. Für eine spätere Prüfung die passende Fähigkeit und
einen unterscheidenden Gegenfall gezielt auswählen.

Die Engine liefert weiterhin die legalen Aktionen. Ein belegter Zweck
könnte der Planung helfen, eine Verwendung überhaupt in Betracht zu ziehen.
Welchen Wert sie jetzt hat, entscheidet die KI im Vergleich mit den
Alternativen. Dabei dürfen Karten-Hint und Deckrolle denselben Vorteil
nur einmal einbringen. Eine als nützlich erkannte Karte erhält weder
einen pauschalen Bonus noch den Auftrag, sie immer auszuspielen.

### Erster Runner-Versuch

Den [Publicity-Befund](#schlechte-publicity-im-decklabor)
in drei getrennten Schritten prüfen. Die acht bekannten Listen sind
Entwicklungsfälle. Sie ersetzen keine unabhängige Abnahme.

1. **Sofortigen Sieg wählen.** Die Fixer-Stellungen mit sechs Punkten,
   fünf Credits, einem Klick, einer oder drei Handkarten und ohne Abwehr
   auf beiden geprüften Stufen nachstellen. Erst das legale Angebot, dann
   die freie Wahl und die tatsächliche Gutschrift prüfen. Bei fünf Punkten
   und nur Faked Hit auf der Hand muss die KI die drohende Flatline
   erkennen. Die offene Regelfrage zu [Department of Plausible
   Deniability](#beispiel-runner--trq-14--fixer) separat klären. Identische
   Runner-Sichten dürfen keine verdeckte Abwehr verraten.
2. **Zusatzwissen prüfen.** Für den Aufbau ab null die Planung unverändert lassen
   und nur Wissen über Quellen, Kosten, Partner und Ersatz aus der eigenen
   Liste variieren. Die sechs Faked-Hit-Listen gegen die beiden TRQ-17-Wege
   abgrenzen. Festhalten, welche Reserven und Zwischenziele sich dadurch
   verbessern. Ohne Zusatznutzen bleibt die Anbindung aus.
3. **Planung nur bei verbleibender Lücke erweitern.** Bei gleichem
   Deckwissen die Wahl vor und nach einem Gegnerzug und nach Wiederaufnahme
   vergleichen. Auf verbrauchte Connections, fehlende Finanzierung,
   drohende Flatline und einen besseren alternativen Siegweg reagieren.
   Den tatsächlichen Beitrag zum Siegweg und die rechtzeitige Freigabe
   unnötiger Reserven prüfen. Für den produktiven Einsatz gilt der
   [Runner-Planungsvertrag](../ai/runner-plan-contracts.md#L682).
