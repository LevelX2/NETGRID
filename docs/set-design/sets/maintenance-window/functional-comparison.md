# Was leisten die sechs Sets?

Historischer Entwurf. Den heutigen Kartenbestand beschreibt der [Setbrief](brief.md).

Stand 18.12.2026 · [Wartungsfenster mit 166 Karten](cost-curve-draft.md) im Vergleich zum spielbaren Bestand

**Der Entwurf erleichtert den Wiedereinstieg bei leerer Kasse.** Schon heute bieten beide Seiten besonders viele Zieheffekte. Der Engpass ist der Zeitpunkt, zu dem sich diese Karten nutzen lassen. Die Zahl der kostenlosen Operationen und Preps mit Geld oder Kartenzug ohne weitere Vorbereitung steigt bei leerer Kasse von 3 auf 8. Zugleich wächst die Zahl teurer ICE von 3 auf 7. Prüfen würde ich jetzt vor allem die Kombination aus Kartennachschub, Installationsrabatten und Wiederverwendung.

## Grundlage

[CardSpecs](../../../../packages/cards/src/generated/card-spec-import-index.ts) aus dem lokalen Stand 8d2391b031, ohne System- und Testkarten. CM steht für Chrysalid Matrix, RIP für Repeat Intrusion Patterns. MW 154 ist der Bestand, MW 166 ersetzt ihn im Entwurf. Die sechs Bestände enthalten zusammen 964 Karten. Für den Entwurf wurden die 62 Änderungen auf die jeweiligen Karten angewendet und die 12 Neuzugänge einmal ergänzt. Alle übrigen Karten bleiben erhalten.

Die Tabellen zählen verschiedene Karten, keine Deckkopien. Die Funktionen sind eine redaktionelle Zuordnung anhand von Regeltext und Mechanik. Eine Karte kann in mehreren Zeilen stehen, je Zeile nur einmal. Die Prozentwerte beziehen sich auf alle Karten der jeweiligen Seite einschließlich Agenden. Bei den Kostenanteilen im Entwurf ist der Nenner dagegen auf feste Kosten begrenzt. Die Zahlen messen das Angebot, weder Stärke noch Häufigkeit im Spiel. Die [Zuordnung nach Kartenkennung](#zuordnung-nach-kartenkennung) steht am Ende.

## Spielraum bei 0 Credits

| Funktion | Original | Proteus | Classic | CM | RIP | MW 154 | MW 166 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Karten mit festen Kosten von 0 | 117 | 48 | 13 | 17 | 39 | 16 | 39 |
| Davon Geld oder Kartenzug | 25 | 14 | 3 | 3 | 14 | 10 | 21 |
| Davon Operationen und Preps | 11 | 5 | 3 | 2 | 6 | 8 | 13 |
| Kostenlose Operationen insgesamt | 11 | 2 | 2 | 3 | 5 | 5 | 9 |
| Kostenlose Preps insgesamt | 22 | 9 | 2 | 4 | 12 | 8 | 12 |

Die engere Gegenprobe für Wartungsfenster setzt 0 Credits, eine freie Aktion und genügend Karten im Ziehstapel voraus. Es gibt keine vorbereiteten eigenen Karten, kein gefordertes Verhalten des Gegners, keinen erfolgreichen Run, keinen Selbstschaden und kein zusätzliches Opfer. Ein Zieh- oder Geldeffekt muss in dieser Lage sofort möglich sein. Ein nachgelagertes Zurücklegen einer gezogenen Karte ist zulässig.

| Seite | Schon heute | Zusätzlich im Entwurf |
| --- | --- | --- |
| Korp | Die Zentrale springt ein | Wir brauchen Verstärkung, Einmal durchwischen, Sicherheit zahlt sich aus, Einsatzprotokoll |
| Runner | Nur eine Kleinigkeit, Das lag hier noch | Unter der Ladentheke |

**Korp 1 → 5, Runner 2 → 3.** Die Nullerquote liegt bei der Korp bei 25,4 % und beim Runner bei 25,3 %. Fünf der 13 kostenlosen Operationen und Preps mit Geld oder Kartenzug benötigen einen erfolgreichen Run (MW-R24, MW-R74), ungerezztes ICE und Geld (MW-R36), Schaden (MW-R50) oder Hardware zum Trashen (MW-R61). Die übrigen acht der 21 sind installierbare Karten. Belegschaftskasse und Briefkasten Null können etwa in der nächsten Aktion helfen.

Die Karte „Altes Serverrack“ (MW-C16, bisher „Reservestation“) lässt sich auch bei leerer Kasse rezzen. Ihre 3 Credits stehen ab dem Rez ausschließlich für ICE-Rezkosten zur Verfügung. Damit kann die Korp bereits installiertes ICE an jedem Fort finanzieren. Das Guthaben zählt nur zur ICE-Finanzierung und erhöht die Zahl der acht sofortigen Geld- oder Zieheffekte nicht.

## Kartentypen und Werkzeuge

| Funktion | Original | Proteus | Classic | CM | RIP | MW 154 | MW 166 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pro Seite | 187 | 77 | 27 | 37 | 77 | 77 | 83 |
| Agenden | 33 | 10 | 4 | 3 | 11 | 12 | 12 |
| ICE | 60 | 35 | 11 | 12 | 33 | 22 | 26 |
| Datenknoten | 41 | 11 | 4 | 11 | 13 | 17 | 19 |
| Upgrades | 26 | 13 | 5 | 4 | 8 | 12 | 12 |
| Operationen | 27 | 8 | 3 | 7 | 12 | 14 | 14 |
| Programme | 75 | 23 | 7 | 11 | 17 | 22 | 25 |
| Hardware | 29 | 6 | 5 | 6 | 10 | 16 | 18 |
| Ressourcen | 40 | 21 | 5 | 12 | 31 | 18 | 19 |
| Preps | 43 | 27 | 10 | 8 | 19 | 21 | 21 |

| Funktion | Original | Proteus | Classic | CM | RIP | MW 154 | MW 166 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mauern | 11 | 10 | 1 | 3 | 6 | 7 | 8 |
| Code-Tore | 12 | 7 | 5 | 3 | 10 | 8 | 9 |
| Wächter | 37 | 18 | 5 | 5 | 17 | 7 | 9 |
| ICE ab 6 | 25 | 14 | 3 | 4 | 10 | 3 | 7 |
| ICE mit Schaden | 17 | 9 | 3 | 1 | 11 | 1 | 4 |
| ICE mit Programmtrash | 8 | 3 | 2 | 0 | 3 | 3 | 5 |
| Hinterhalte | 11 | 7 | 2 | 5 | 6 | 2 | 4 |
| ICE-Brecher | 31 | 11 | 5 | 7 | 8 | 12 | 13 |
| ICE-Brecher ab 6 | 8 | 7 | 0 | 3 | 0 | 2 | 4 |
| Runner-Viren | 11 | 8 | 0 | 1 | 1 | 1 | 2 |

Hier zählen die gedruckten Subtypen und die ausdrücklich beschriebenen Rollen der neuen Karten. Hekate in CM wechselt die Klasse. Temporäre oder zusätzliche Klassen während des Spiels erhöhen die Zeilen nicht. Die 26 ICE im Entwurf verteilen sich fast gleichmäßig. Alle vier neuen ICE kosten mindestens 7. Die Zahl der ICE unter 6 bleibt bei 19.

## Funktionen der Korp

| Funktion | Original | Proteus | Classic | CM | RIP | MW 154 | MW 166 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Geldzufluss | 31 · 16,6 % | 12 · 15,6 % | 0 · 0,0 % | 3 · 8,1 % | 5 · 6,5 % | 19 · 24,7 % | 19 · 22,9 % |
| Eigene Karten ziehen | 8 · 4,3 % | 1 · 1,3 % | 3 · 11,1 % | 0 · 0,0 % | 6 · 7,8 % | 13 · 16,9 % | 10 · 12,0 % |
| F&E durchsuchen | 0 · 0,0 % | 0 · 0,0 % | 0 · 0,0 % | 1 · 2,7 % | 0 · 0,0 % | 1 · 1,3 % | 1 · 1,2 % |
| ICE-Rez finanzieren | 7 · 3,7 % | 3 · 3,9 % | 4 · 14,8 % | 0 · 0,0 % | 4 · 5,2 % | 6 · 7,8 % | 7 · 8,4 % |
| Entwicklung beschleunigen | 11 · 5,9 % | 4 · 5,2 % | 0 · 0,0 % | 2 · 5,4 % | 1 · 1,3 % | 3 · 3,9 % | 3 · 3,6 % |
| Tags vergeben | 17 · 9,1 % | 6 · 7,8 % | 1 · 3,7 % | 1 · 2,7 % | 1 · 1,3 % | 4 · 5,2 % | 6 · 7,2 % |
| Schaden verursachen | 31 · 16,6 % | 13 · 16,9 % | 4 · 14,8 % | 3 · 8,1 % | 15 · 19,5 % | 4 · 5,2 % | 8 · 9,6 % |
| Programme trashen | 10 · 5,3 % | 3 · 3,9 % | 3 · 11,1 % | 0 · 0,0 % | 6 · 7,8 % | 3 · 3,9 % | 5 · 6,0 % |
| Hardware trashen | 4 · 2,1 % | 0 · 0,0 % | 1 · 3,7 % | 0 · 0,0 % | 1 · 1,3 % | 1 · 1,3 % | 2 · 2,4 % |
| Virusmarker verhindern oder entfernen | 1 · 0,5 % | 0 · 0,0 % | 1 · 3,7 % | 1 · 2,7 % | 2 · 2,6 % | 1 · 1,3 % | 1 · 1,2 % |

Geldzufluss umfasst auch bedingte Auszahlungen, Einnahmen von Karten und Rückvergütungen. Reine Umschichtung, vorübergehende Kredite, Rabatte und zweckgebundene Guthaben zählen nicht als Einkommen. Kartenzug umfasst auch bedingtes Ziehen, Handtausch und Ziehen mit anschließendem Abwerfen. Eine Auswahl unter den obersten Karten allein ist weder Ziehen noch eine Suche im ganzen Stapel. Grundaktionen aus zusätzlichen Aktionen bleiben außen vor.

Die Rezzeile zählt ausdrückliche Vergünstigung, kostenlosen Rez oder dafür vorgesehenes Guthaben. Entwicklung umfasst zusätzliche oder versetzte Entwicklungsmarker und gesenkte Anforderungen. Schaden zählt unmittelbare und verzögerte Quellen einschließlich Fallen, aber keine reinen Verstärker. Tags und Trash zählen auch als bedingte Folgen. Bloße Auswertung vorhandener Tags, Rücknahme auf die Hand und regelbedingte Grundaktionen zählen nicht.

MW-C30 bleibt eine Graue Operation für 2 Credits. Sie trifft gezielt offene Kontakte und Cyberpunks oder erlaubt der Korp Einblick in die Runnerhand. Beide Funktionen liegen außerhalb der obigen Zählkategorien. Die [Subtypprüfung](subtype-review.md) weist nach Aufnahme von „Ein paar gute Kunden“ sieben Kontakte unter 19 Ressourcen in Wartungsfenster aus. Über alle sechs Sets mit dem Entwurf ergeben sich 41 Kontakte oder Cyberpunks ohne den Subtyp Hidden.

## Funktionen des Runners

| Funktion | Original | Proteus | Classic | CM | RIP | MW 154 | MW 166 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Geldzufluss | 20 · 10,7 % | 12 · 15,6 % | 7 · 25,9 % | 8 · 21,6 % | 15 · 19,5 % | 14 · 18,2 % | 17 · 20,5 % |
| Eigene Karten ziehen | 6 · 3,2 % | 2 · 2,6 % | 2 · 7,4 % | 1 · 2,7 % | 3 · 3,9 % | 14 · 18,2 % | 10 · 12,0 % |
| Stack durchsuchen | 5 · 2,7 % | 2 · 2,6 % | 1 · 3,7 % | 2 · 5,4 % | 3 · 3,9 % | 3 · 3,9 % | 3 · 3,6 % |
| Installation finanzieren | 4 · 2,1 % | 2 · 2,6 % | 0 · 0,0 % | 3 · 8,1 % | 5 · 6,5 % | 6 · 7,8 % | 8 · 9,6 % |
| Zusätzliche Zugriffe | 4 · 2,1 % | 6 · 7,8 % | 1 · 3,7 % | 0 · 0,0 % | 2 · 2,6 % | 5 · 6,5 % | 5 · 6,0 % |
| Tags vermeiden oder entfernen | 7 · 3,7 % | 1 · 1,3 % | 2 · 7,4 % | 1 · 2,7 % | 1 · 1,3 % | 4 · 5,2 % | 4 · 4,8 % |
| Schaden verhindern | 15 · 8,0 % | 6 · 7,8 % | 1 · 3,7 % | 4 · 10,8 % | 2 · 2,6 % | 2 · 2,6 % | 4 · 4,8 % |
| Programmtrash verhindern | 2 · 1,1 % | 0 · 0,0 % | 0 · 0,0 % | 1 · 2,7 % | 1 · 1,3 % | 1 · 1,3 % | 2 · 2,4 % |

Installationshilfen umfassen Preisnachlass, kostenlose Installation und dafür gebundene Credits. Eine gesparte Aktion allein zählt nicht. Zusätzliche Zugriffe erhöhen die Zahl geöffneter Karten, reine Information und Ersatz eines Zugriffs bleiben außen vor. Tagschutz zählt ausdrückliches Vermeiden oder Entfernen, ohne Linkbonus und ohne bloße Finanzierung. Schadensschutz schließt zeitweilige Verhinderung ein. Programmschutz verhindert ausdrücklich den Trash. Elster fängt ein verlorenes Programm auf und ermöglicht spätere Neuinstallation.

## Was die Sets unterscheidet

- **Originalset.** 37 von 60 ICE sind Wächter. Die Korp verbindet 17 Tagquellen mit 31 Schadensquellen. Die Runnerseite bietet 15 Karten zur Schadensverhinderung. Der große Pool enthält also auch viele Antworten.
- **Proteus.** 35 ICE bei 77 Korp-Karten, davon 14 ab 6 Credits. Die Runner haben acht Viren und sechs Karten für zusätzliche Zugriffe, aber nur sechs Hardwarekarten. Die Korp baut hohe Hürden auf, der Runner wird für wiederholtes Eindringen belohnt.
- **Classic.** Die Korp bietet vier Möglichkeiten, Rezkosten zu senken, aber keinen eigenen Geldzufluss nach der verwendeten Definition. Geschützte Reserven lagert eigenes Geld ein. Das kleine Set eignet sich eher als Ergänzung denn als Maßstab für eine vollständige Wirtschaft.
- **Chrysalid Matrix.** Fünf Hinterhalte unter 37 Korp-Karten, kaum direkter Schaden und sieben Brecher unter elf Programmen. Die Korp hat keinen direkten Zieheffekt. Wartung am kritischen Pfad sucht gezielt in F&E und verlangt erhebliche Zusatzkosten.
- **Repeat Intrusion Patterns.** 31 Ressourcen und nur 17 Programme beim Runner. Die Korp verteilt Schaden über elf ICE und bedroht Programme mit sechs Karten. Auf Runnerseite stehen dem zwei direkte Schadensschutzkarten gegenüber. Marker und alternative Antworten sind gesondert zu bewerten.
- **Wartungsfenster.** Im Entwurf ziehen 20 von 166 Karten eigene Karten, gegenüber 27 von 154 im spielbaren Bestand. Der Anteil sinkt von 17,5 % auf 12,0 %. Aktentresor bleibt wegen des HQ-Austauschs erfasst, obwohl seine wiederholbare Ziehaktion entfällt. Mehrere Effekte filtern die Hand oder setzen eine Spielsituation voraus. Sie erzeugen nicht alle einen Kartenvorteil.

## Wie stark prägt Wartungsfenster den eigenen Pool?

Gezählt werden ausdrückliche Bezüge im Regeltext, einschließlich Gegenmaßnahmen und Boni. Der Vorschlag zählt nach seiner Wirkung, ohne Beispiele aus den Entwurfsnotizen. Mehrere Bezüge pro Karte sind möglich.

| Mechanik | MW 154 | MW 166 | Zusätzliche Karten mit Bezug |
| --- | --- | --- | --- |
| Überlastung oder Wartung | 33 | 35 | Wir brauchen Verstärkung, Die zweite Wirbelsäule |
| Verschleiß oder Reparatur | 11 | 19 | Nemesis-Abwehrzentrale, Einsatzprotokoll, In einem Aufwasch, Kalibrierstation, Jormungand, Tribunal, Wir bauen das Netz neu, Prometheus |
| Ersatzteile | 9 | 10 | Elster |
| Mindestens eine dieser Familien | 50 (32,5 %) | 60 (36,1 %) | 10 zusätzliche Titel mit Bezug |

„Wo ist die Lieferung?“ (MW-R74) bringt bei jedem erfolgreichen Run durch diese Prep 2 Credits, auch nach einer Umleitung. Wer ein offenes Ersatzteil der Korp oder des Runners [verwertet](brief.md#ersatzteile-verwerten-im-entwurf), erhält 1 weiteren Credit. Die bisherige Blockade entfällt. Die Servicebucht kann ihr Teil vor dem Runerfolg noch einbauen.

Lazarus IX schützt weiterhin Programme und Hardware. Seine drei Notstrommarker zählen zu keiner der drei Mechanikfamilien. Der Wechselschacht behält den Installationsrabatt und gibt keinen zusätzlichen Programmspeicher.

Der größte Zuwachs entfällt auf Verschleiß. Jormungand und Tribunal nutzen sich selbst ab, Prometheus schwächt fremdes ICE. Drei zusätzliche Korp-Karten entfernen Marker. In einem Aufwasch gehört schon zur Wartungsfamilie und zählt im Gesamtwert nur einmal. Entscheidend für die Balance ist die Häufigkeit. Prometheus kann mehrere ICE pro Run treffen, während die Kalibrierstation pro Zug höchstens einen Marker entfernt. Die Karten unter Schrottfresser haben im Entwurf keinen Ersatzteilstatus und zählen daher nicht mit.

## Folgen der Vereinfachungen

Die zwölf Vereinfachungen lassen die Spiel-, Installations- und Rezkosten sowie die acht sofortigen Auswege bei leerer Kasse unverändert. Die Umwandlung von MW-C36 in einen Datenknoten kostet die Korp eine kostenlose Operation. Die acht sofortigen Auswege bleiben erhalten, da die alte Operation einen Runversuch und gegnerisches Guthaben voraussetzte. MW-R36 setzt ein ungerezztes ICE und mindestens 2 Credits der Korp voraus. MW-C57 bekommt seinen Bonus auch durch selbst erzeugten Verschleiß. MW-R77 wird zum Einmalwerkzeug und kann nach einer Wartung ohne Run auch ein schwer zu überwindendes ICE treffen. Bei mehreren Exemplaren kann dieselbe Wartung mehrere Selbsttrash-Effekte auslösen.

Du warst nie hier (MW-R22) entfernt nach dem Erhalt genau 1 Tag. Die Karte bleibt in der gemeinsamen Kategorie für Vermeidung und Entfernung. Bereits durch den Erhalt ausgelöste Folgen bleiben bestehen.

Die zweite Wirbelsäule spart bei Zugbeginn eine Installationsaktion. Wer sie unmittelbar danach überlastet, erhält zusätzlich eine frei verwendbare Aktion. Die Installation bleibt kostenpflichtig und zählt daher nicht als Installationsrabatt. Eine reguläre Wartung kostet 1 Aktion und 2 Credits. Die Prep Nur eine Kleinigkeit kostet selbst eine Aktion, stellt die Hardware aber ohne weitere Kosten wieder her und gibt 1 Credit und 1 Karte.

Atlas (MW-C39) kann sich bei Runbeginn auch ohne weiteres ICE überlasten. So kann etwa die Servicebucht später im Run ein ICE am selben Fort installieren, das sofort +3 Stärke erhält.

Kern & Söhne (MW-C50) finanziert mit seinem Guthaben nur die Grundaktion Entwickeln. Die Überlastung setzt vor der ersten Aktion an und kann nur eine bereits zu Zugbeginn installierte Karte beschleunigen. Die Zahl der Entwicklungsbeschleuniger bleibt gleich.

Nur eine Kleinigkeit (MW-R48) gibt immer 1 Credit und 1 Karte. Die kostenlose Wiederherstellung spart bei einer überlasteten Karte die Wartungsaktion und deren Creditkosten. Die Prep zählt weiterhin als eine Geld- und Ziehquelle, auch bei leerer Kasse.

Spindel S-2 (MW-R62) erhält für jede Hardwareinstallation, die sie im Spiel erlebt, weitere +2 Stärke bis Zugende. Gerade bei aktionslosen Hardwareinstallationen prüfen, wie viele Code-Tore der Bonus in mehreren Runs verbilligt.

Frisch zusammengesteckt (MW-R70) verbindet Installation und Run für zwei aufeinanderfolgende Aktionen. Die Karte zählt weiterhin zu den fünf Quellen zusätzlicher Zugriffe. Der Bonus folgt einer Umleitung, soweit das erreichte Fort zusätzliche Zugriffe erlaubt. Die Prep gewährt keinen Installationsrabatt.

MW-C45 muss bereits zu Beginn des Runnerzugs aktiv sein. MW-R47 kann erst ab ihrer Installation einen Runbeginn erfassen. Dreibrücken belohnt die drei Zentralforts und finanziert Folgeangriffe sofort. Diese Änderungen der Spielstärke sind noch nicht erprobt.

## Konsequenzen für die nächste Designrunde

1. **Die ersten Aktionen des Runners prüfen.** Bei 0 Credits erhält die Korp vier zusätzliche sofortige Auswege, der Runner einen. Vergleiche Hände mit einer und mit zwei freien Aktionen. Bei einer zweiten Aktion werden Belegschaftskasse und Briefkasten Null interessant. Beobachte, wie oft eine reine Geldaktion nötig bleibt, bevor weitere Nuller hinzukommen.
2. **Große Investitionen gegen Rabatte prüfen.** Der Bestand hat zwei Brecher ab 6, der Entwurf vier. Probelauf aus Proteus und Vorabzugang aus dem Originalset können Prometheus zeitweise kostenlos installieren. Auch ein einzelner Run kann Verschleiß hinterlassen. Vergleiche diesen Weg mit dem regulären Kauf und mit Spezialbrechern.
3. **Programmverlust und Wiederverwertung gemeinsam betrachten.** Die Korp steigt von drei auf fünf Karten gegen Programme, der Runner von einer auf zwei zur Verhinderung. Elster eröffnet zusätzlich wiederholte Selbsttrash-Nutzung. Prüfe Blindstecker und Bruchlinie mit und ohne Elster, besonders den Aktionsaufwand für jede weitere Begegnung.
4. **Schaden gezielt beobachten.** Vier von 26 ICE verursachen Schaden. Stichprobe und Revisor ergänzen Glühdraht und Tribunal. Sicherheitszone bedroht den Runner zusätzlich beim Trashen. Vesper H-4 und Koffer für alle Fälle ergänzen Notfallwagen und Splitterfänger. Beide neuen Schutzfähigkeiten kosten die Hardware selbst. Kartenzug hilft nach überlebtem Schaden, schützt aber nicht vor einem tödlichen Treffer.
5. **Geisterstadt und Virusabwehr klären.** Der Entwurf legt die Marker auf das Runnerprogramm. Einmal durchwischen (MW-C32) nennt nur die Korp, ein eigenes ICE oder ein eigenes Fort. Diese Karte kann den Vorrat nach dem Entwurfstext nicht entfernen. Die [allgemeine Virusentfernung](../../../../packages/engine/src/game/turn/turn-basic-execution.ts) erfasst reguläre Virusmarker auf allen Karten und damit auch den Vorrat auf dem Programm, wenn die Ausarbeitung wie vorgesehen diesen Markertyp verwendet. Prüfen, ob diese Antwort und die Verteidigung des Archivs genügen.
6. **Mehrere Nemesis-Abwehrzentralen prüfen.** Eine Zentrale kann dem Runner vor dem Aufspüren durch eine zweite 2 Credits entziehen. Prüfe auch das Zusammenspiel mit Bitte ausweisen (MW-C54). Dort entscheidet der Runner, bei Nemesis wählt die Korp und schwächt dafür eigenes ICE.

## Zuordnung nach Kartenkennung

Die Listen nennen die Sammlernummern aus dem jeweiligen Set. Die letzte Zeile jeder Liste enthält ausschließlich die Differenz. E1 bis E12 bezeichnen die zwölf Vorschläge in Dokumentreihenfolge und sind keine produktiven Kartenkennungen.

E1 Jormungand · E2 Tribunal · E3 Möbius · E4 Schrottfresser · E5 Wir bauen das Netz neu · E6 Restpostenbörse · E7 Prometheus · E8 Geisterstadt · E9 Elster · E10 Lazarus IX · E11 Die zweite Wirbelsäule · E12 Dreibrücken

### Geldzufluss (Korp)

- Originalset · 193, 194, 195, 196, 198, 200, 203, 206, 209, 210, 211, 219, 281, 288, 290, 293, 295, 303, 308, 309, 311, 314, 318, 326, 328, 329, 337, 343, 344, 347, 371
- Proteus · P002, P008, P014, P016, P019, P032, P037, P038, P042, P045, P047, P076
- Classic · —
- Chrysalid Matrix · CM-C016, CM-C022, CM-C023
- Repeat Intrusion Patterns · RIP-C051, RIP-C055, RIP-C058, RIP-C062, RIP-C068
- Wartungsfenster · MW-C02, MW-C17, MW-C18, MW-C26, MW-C28, MW-C33, MW-C34, MW-C36, MW-C45, MW-C55, MW-C56, MW-C57, MW-C60, MW-C61, MW-C64, MW-C67, MW-C68, MW-C70, MW-C74
- Entwurf gegenüber MW 154 · +E6 Restpostenbörse, −MW-C36 Danke für Ihren Besuch

### Eigene Karten ziehen (Korp)

- Originalset · 188, 199, 282, 288, 295, 321, 322, 336
- Proteus · P067
- Classic · C003, C017, C025
- Chrysalid Matrix · —
- Repeat Intrusion Patterns · RIP-C008, RIP-C053, RIP-C054, RIP-C064, RIP-C066, RIP-C067
- Wartungsfenster · MW-C05, MW-C19, MW-C27, MW-C31, MW-C32, MW-C37, MW-C38, MW-C46, MW-C52, MW-C60, MW-C70, MW-C73, MW-C75
- Entwurf gegenüber MW 154 · +E6 Restpostenbörse, −MW-C37 In einem Aufwasch, −MW-C60 Stichprobe, −MW-C70 Mika Noll, Pfändungsdienst (bisher Wareneingang), −MW-C73 Revisor

### F&E durchsuchen (Korp)

- Originalset · —
- Proteus · —
- Classic · —
- Chrysalid Matrix · CM-C002
- Repeat Intrusion Patterns · —
- Wartungsfenster · MW-C63
- Entwurf gegenüber MW 154 · unverändert

### ICE-Rez finanzieren (Korp)

- Originalset · 212, 216, 317, 320, 341, 360, 363
- Proteus · P049, P051, P059
- Classic · C005, C006, C008, C012
- Chrysalid Matrix · —
- Repeat Intrusion Patterns · RIP-C009, RIP-C011, RIP-C012, RIP-C073
- Wartungsfenster · MW-C01, MW-C16, MW-C18, MW-C24, MW-C25, MW-C72
- Entwurf gegenüber MW 154 · +E5 Wir bauen das Netz neu

### Entwicklung beschleunigen (Korp)

- Originalset · 189, 201, 202, 291, 292, 300, 304, 305, 312, 347, 374
- Proteus · P062, P065, P072, P077
- Classic · —
- Chrysalid Matrix · CM-C018, CM-C030
- Repeat Intrusion Patterns · RIP-C074
- Wartungsfenster · MW-C49, MW-C50, MW-C51
- Entwurf gegenüber MW 154 · unverändert

### Tags vergeben (Korp)

- Originalset · 207, 213, 236, 243, 249, 251, 260, 283, 284, 287, 293, 306, 310, 313, 333, 345, 372
- Proteus · P005, P026, P048, P050, P052, P053
- Classic · C021
- Chrysalid Matrix · CM-C007
- Repeat Intrusion Patterns · RIP-C015
- Wartungsfenster · MW-C11, MW-C54, MW-C57, MW-C58
- Entwurf gegenüber MW 154 · +MW-C19 Aktentresor, +MW-C36 Nemesis-Abwehrzentrale

### Schaden verursachen (Korp)

- Originalset · 208, 217, 224, 227, 228, 229, 231, 234, 242, 248, 253, 254, 255, 257, 258, 262, 269, 278, 280, 301, 302, 307, 327, 339, 340, 342, 345, 346, 348, 356, 357
- Proteus · P003, P004, P011, P012, P014, P019, P020, P021, P027, P030, P033, P054, P075
- Classic · C005, C006, C007, C022
- Chrysalid Matrix · CM-C004, CM-C005, CM-C028
- Repeat Intrusion Patterns · RIP-C005, RIP-C013, RIP-C014, RIP-C019, RIP-C020, RIP-C021, RIP-C024, RIP-C026, RIP-C027, RIP-C030, RIP-C039, RIP-C041, RIP-C045, RIP-C050, RIP-C063
- Wartungsfenster · MW-C52, MW-C53, MW-C56, MW-C59
- Entwurf gegenüber MW 154 · +MW-C22 Sicherheitszone, +MW-C60 Stichprobe, +MW-C73 Revisor, +E2 Tribunal

### Programme trashen (Korp)

- Originalset · 223, 233, 235, 246, 250, 267, 273, 276, 323, 349
- Proteus · P015, P029, P045
- Classic · C008, C012, C023
- Chrysalid Matrix · —
- Repeat Intrusion Patterns · RIP-C013, RIP-C039, RIP-C043, RIP-C061, RIP-C065, RIP-C071
- Wartungsfenster · MW-C08, MW-C15, MW-C35
- Entwurf gegenüber MW 154 · +E2 Tribunal, +E4 Schrottfresser

### Hardware trashen (Korp)

- Originalset · 228, 248, 299, 315
- Proteus · —
- Classic · C023
- Chrysalid Matrix · —
- Repeat Intrusion Patterns · RIP-C045
- Wartungsfenster · MW-C67
- Entwurf gegenüber MW 154 · +E2 Tribunal

### Virusmarker verhindern oder entfernen (Korp)

- Originalset · 319
- Proteus · —
- Classic · C002
- Chrysalid Matrix · CM-C031
- Repeat Intrusion Patterns · RIP-C057, RIP-C072
- Wartungsfenster · MW-C32
- Entwurf gegenüber MW 154 · unverändert

### Geldzufluss (Runner)

- Originalset · 009, 045, 078, 084, 097, 100, 103, 104, 108, 154, 159, 162, 163, 166, 168, 174, 178, 179, 180, 184
- Proteus · P103, P107, P114, P118, P120, P124, P130, P133, P143, P148, P150, P152
- Classic · C035, C036, C037, C041, C042, C044, C045
- Chrysalid Matrix · CM-R018, CM-R019, CM-R021, CM-R024, CM-R026, CM-R027, CM-R030, CM-R032
- Repeat Intrusion Patterns · RIP-R005, RIP-R007, RIP-R017, RIP-R021, RIP-R025, RIP-R026, RIP-R031, RIP-R034, RIP-R043, RIP-R045, RIP-R046, RIP-R049, RIP-R066, RIP-R067, RIP-R069
- Wartungsfenster · MW-R17, MW-R21, MW-R24, MW-R25, MW-R36, MW-R47, MW-R48, MW-R50, MW-R54, MW-R60, MW-R61, MW-R69, MW-R72, MW-R74
- Entwurf gegenüber MW 154 · +MW-R26 Unter der Ladentheke, +MW-R38 Die Wände haben Ohren, +E12 Dreibrücken

### Eigene Karten ziehen (Runner)

- Originalset · 079, 095, 101, 130, 157, 179
- Proteus · P103, P124
- Classic · C040, C042
- Chrysalid Matrix · CM-R028
- Repeat Intrusion Patterns · RIP-R038, RIP-R053, RIP-R073
- Wartungsfenster · MW-R18, MW-R22, MW-R26, MW-R34, MW-R37, MW-R45, MW-R48, MW-R49, MW-R52, MW-R56, MW-R61, MW-R63, MW-R64, MW-R72
- Entwurf gegenüber MW 154 · −MW-R22 Du warst nie hier, −MW-R37 Wieder am Netz, −MW-R45 Koffer für alle Fälle, −MW-R63 Reißleine (bisher Nicht meine Adresse)

### Stack durchsuchen (Runner)

- Originalset · 059, 099, 110, 114, 177
- Proteus · P126, P128
- Classic · C034
- Chrysalid Matrix · CM-R031, CM-R036
- Repeat Intrusion Patterns · RIP-R036, RIP-R070, RIP-R071
- Wartungsfenster · MW-R09, MW-R73, MW-R76
- Entwurf gegenüber MW 154 · unverändert

### Installation finanzieren (Runner)

- Originalset · 043, 075, 110, 176
- Proteus · P110, P126
- Classic · —
- Chrysalid Matrix · CM-R014, CM-R031, CM-R036
- Repeat Intrusion Patterns · RIP-R024, RIP-R035, RIP-R037, RIP-R055, RIP-R057
- Wartungsfenster · MW-R10, MW-R19, MW-R59, MW-R69, MW-R71, MW-R76
- Entwurf gegenüber MW 154 · +MW-R15 Wechselschacht, +E9 Elster

### Zusätzliche Zugriffe (Runner)

- Originalset · 081, 085, 129, 139
- Proteus · P090, P098, P101, P122, P142, P147
- Classic · C039
- Chrysalid Matrix · —
- Repeat Intrusion Patterns · RIP-R027, RIP-R028
- Wartungsfenster · MW-R28, MW-R35, MW-R39, MW-R51, MW-R70
- Entwurf gegenüber MW 154 · unverändert

### Tags vermeiden oder entfernen (Runner)

- Originalset · 102, 116, 135, 158, 161, 167, 170
- Proteus · P140
- Classic · C040, C051
- Chrysalid Matrix · CM-R017
- Repeat Intrusion Patterns · RIP-R053
- Wartungsfenster · MW-R22, MW-R27, MW-R56, MW-R63
- Entwurf gegenüber MW 154 · unverändert

### Schaden verhindern (Runner)

- Originalset · 023, 028, 061, 078, 121, 125, 127, 128, 130, 132, 140, 143, 160, 167, 185
- Proteus · P086, P096, P112, P127, P132, P135
- Classic · C047
- Chrysalid Matrix · CM-R010, CM-R012, CM-R017, CM-R025
- Repeat Intrusion Patterns · RIP-R062, RIP-R072
- Wartungsfenster · MW-R13, MW-R53
- Entwurf gegenüber MW 154 · +MW-R14 Vesper H-4, +MW-R45 Koffer für alle Fälle

### Programmtrash verhindern (Runner)

MW-R42 bleibt eine Schutzkarte. Im Entwurf schützt der Leibwächter während eines eigenen Runs auch sich selbst und kann Programmverluste durch andere Ursachen als ICE verhindern. Die Zahl der Schutzkarten steigt allein durch Lazarus IX.

- Originalset · 038, 186
- Proteus · —
- Classic · —
- Chrysalid Matrix · CM-R010
- Repeat Intrusion Patterns · RIP-R005
- Wartungsfenster · MW-R42
- Entwurf gegenüber MW 154 · +E10 Lazarus IX
