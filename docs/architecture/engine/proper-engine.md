# Proper Engine · Regelengine prüfen und verbessern

Diese Seite ist das führende Dokument für Proper Engine. Ziel ist eine
Regelengine, die zulässige Aktionen zuverlässig ausführt, gemeinsame
Mechaniken für weitere Karten nutzbar macht und wiederholte Arbeit dort
vermeidet, wo ein messbarer Vorteil entsteht.

## Gesamtbilanz nach U62

**01.01.2027 · lokaler Stand `0d1c4fca06`.** Die Erstprüfung und die
Folgearbeiten bis P35 und U62 sind lokal abgenommen. Alle 36 ursprünglichen
HIGH-Befunde sind behoben. Auf `main` sind jetzt auch die
[Planung nach Edgerunner Temps und die Wartungsvorschau](#lokale-abnahme-von-u61-und-u62)
korrigiert. Der einzige offene Auftrag für Proper Engine in der
[Dot-Liste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
ist [U63](#verbleibende-optimierungspotenziale) zur KI-Struktur.

### Was ist geprüft?

RGE-01 bis RGE-22 erfassten den damaligen Bestand genau einmal.
[RGE-23](#auswertung-rge-23) führte die Befunde zusammen. P01 bis P35
vertieften ausgewählte Abläufe. U01 bis U62 umfassen Korrekturen,
Vereinheitlichungen und begründete Entscheidungen wie bei
[U44](#gemeinsame-lokale-abnahme-von-u44-und-u45), das bestehende Verhalten
beizubehalten. Die folgende Zählung umfasst nur das Engine-Paket.
Änderungen an KI und Webclient stehen bei den einzelnen Abnahmen.

| Engine-Bestand | Ausgang `cc7ddd1179` | Nach U54 | Unverändert | Geändert | Neu | Nach U62 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Produktive TypeScript-Dateien | 980 | 1.012 | 708 | 272 | 37 | 1.017 |
| Testdateien | 593 | 640 | 480 | 113 | 53 | 646 |
| Testhilfen und Testdaten in TypeScript | 60 | 89 | 47 | 13 | 35 | 95 |
| Sonstige Dateien und Konfiguration | 4 | 4 | 3 | 1 | 0 | 4 |
| **Gesamt** | **1.637** | **1.745** | **1.238** | **399** | **125** | **1.762** |

Unverändert, geändert und neu beziehen sich auf den Ausgangsstand.
Verglichen wurden Pfade und Git-Objekte aus `git ls-tree -r` für
`packages/engine/src` und `packages/engine/vitest.config.ts`. Kein
Ausgangspfad entfiel. Die 524 geänderten oder neuen Dateien enthalten
auch geprüfte Korrekturen. Die Erstprüfung belegt keine erneute
Vollprüfung aller 1.762 heutigen Dateien oder aller Kartenkombinationen.

Seit U54 (`97fcfb8f83`) änderten sich 34 Dateien und 17 kamen hinzu.
Von diesen 51 Pfaden sind 32 produktiv. Nach der jeweils letzten Änderung
entfallen 30 Pfade auf Proper Engine und 21 auf andere Vorhaben. Von
diesen 21 sind 15 produktiv. Sie bilden den nächsten abgegrenzten
[Prüfumfang](#verbleibende-optimierungspotenziale).

### Welche Verbesserungen sind belegt?

**Regelkorrektheit.** Die 36 ursprünglichen HIGH-Befunde sind korrigiert.
Hinzu kamen drei bestätigte Fehler aus P17 und P19 sowie aus
[P28](#lokale-abnahme-von-p28) zunächst drei Fehler und nach den
[Fachentscheidungen](#fachentscheidungen-zu-p28) vier weitere Korrekturen.
Besonders wichtig bleiben die Grenzen zwischen Angebot, Zahlung und
Fortsetzung. Bei Valu-Pak war das Replay trotz falschem Klickverbrauch
reproduzierbar. Deshalb bei der Abnahme auch die erlaubten Alternativen,
abgewiesene Aktionen, Restmengen und sichtbaren Folgen prüfen. Bei Viacox
gehören die berechtigte Einsicht nach Wiederverbindung und die verdeckte
öffentliche Wiedergabe zur selben Gegenprobe.

**Gemeinsame Mechaniken.** [Gebundene Aktionen](#gebundene-aktionen) teilen
die Abrechnung. Berechtigung und Kosten richten sich nach dem jeweiligen
Installationsprofil. Die [elf Auswahlpfade](#auswahlfunktionen) lesen
Optionskennungen gemeinsam. Zielregeln und Fortsetzungen bleiben beim
Aufrufer. Bei [Edgerunner](#p2-aufträge-u51-bis-u54) nutzt das bezahlte
Zwischenfenster den vorhandenen Aufbau der Runner-Fähigkeiten und spart
reguläre Hauptaktionen sowie eine zweite Filterung. Für weitere Karten
zuerst den gemeinsamen Regelschritt bestimmen. Nur Werte parametrisieren,
deren Bedeutung in allen Aufrufern gleich ist.

| Gleich aufgebaute Produktionsfunktionen | P05 lokal `e8a61d18ee` | U39 `2f4c072f6e` | Nach U54 | Nach U62 |
| --- | ---: | ---: | ---: | ---: |
| Benannte Funktionen mit Körper | 5.072 | 5.069 | 5.100 | 5.119 |
| Textgleiche Gruppen / Funktionen | 15 / 34 | 6 / 16 | 3 / 6 | 3 / 6 |
| Einheitlich formatierte Gruppen / Funktionen | 26 / 68 | 11 / 33 | 4 / 8 | 4 / 8 |

Erneute Zählung nach [P05](#p05-und-die-umsetzungen-u21-bis-u25) mit
TypeScript 6.0.3, ab 120 Zeichen in mindestens zwei Dateien. Die
formatierte Zählung schließt die textgleichen Treffer ein. Von 26 Gruppen
sind 22 zusammengeführt. 15 entfielen mit U21 bis U25, drei mit U41
und vier mit U46 und U47. Die vier verbliebenen Paare bleiben getrennt.

- `hostedProgramStrengthModifier` bindet in Regelausführung und Sicht
  unterschiedliche Vergleiche der Untertypen.
- `hasHostingCycle` schützt eine Zustandsänderung und dient unabhängig
  davon der Diagnose.
- `isBreachEntryHidden` und `searchStackToGripTargets` gehören zu
  getrennten Aufrufern für Zugriff und Suche. Bei einer Änderung Sicht,
  Beginn und Fortsetzung gemeinsam prüfen.

**Erweiterte Suche.** Die P05-Reihe zählt benannte Funktionsdeklarationen.
Eine getrennte Auswertung der Pfeilfunktionen, Funktionsausdrücke und
Methoden findet nach U54 und U62 jeweils **12 Gruppen mit 39 Vorkommen**.
Dafür wurden die Funktionskörper mit dem TypeScript-Drucker ohne Kommentare
formatiert und dieselben Grenzen für Länge und Dateizahl angewandt.
Ein Treffer kann nur einen kleinen Teil zweier verschiedener Regeln
betreffen. Anders formulierte, fachlich gleiche Abläufe bleiben unerkannt.

**Testaufbau.** Die getrennte P12-Zählung mit vereinheitlichten Leerzeichen
ergibt unter 1.401 benannten Funktionen in 741 Test- und Hilfsdateien
39 Gruppen mit 94 Funktionen. Nach U54 waren es 40 mit 96, auf
`42e8619f39` noch 47 mit 115. [U56](#gemeinsame-funktionen-aus-u55-und-u56)
bündelt den Proteus-Aufbau. Vor weiteren Zusammenführungen die benutzten
Decks, Zonen und lokalen Hilfsfunktionen vergleichen.

**Wiederholte Arbeit.** Die Zähler beziehen sich jeweils auf denselben
Prüffall vor und nach der Änderung.

| Ablauf | Gemessene Arbeit | Vorher | Nachher |
| --- | --- | ---: | ---: |
| [O6](#o6-doppelte-abfragen-in-der-korp-vorschau) | Angebotsabrufe für 173 projizierte Auswahlen | 346 | 173 |
| [U29](#lokale-abnahme-von-u29-bis-u32) | Hardwaresuchen für 27 Kostenberechnungen | 54 | 27 |
| [U42](#gemeinsame-lokale-abnahme-von-u41-und-u42) | Geprüfte Registry-Einträge je passendem Abruf | 971 | 2 |
| [U43](#lokale-abnahme-von-u43) | Geprüfte Einträge für drei öffentliche Zähler in beiden Sichten | 5.826 | 18 |
| [U45](#gemeinsame-lokale-abnahme-von-u44-und-u45) | Jeweils Projektionen und Bereinigungen in sechs Aktionen | 21 | 7 |

Bei O6 sank der Median der beiden gemessenen Vorschauarten mit gemeinsamem
Rahmen um 7 bis 15 bzw. 17 bis 22 Prozent. Für ganze Partien gibt es
keinen entsprechenden Geschwindigkeitsnachweis. Wiederverwendung endet
an der jeweiligen Gültigkeitsgrenze. `applyAction` prüft die Aktion im
aktuellen Zustand erneut.

### Verbleibende Optimierungspotenziale

**P2 · [RGE-U63](https://chatgpt.com/space/page_78dfa05658048191a06993e894a3676a)
ist bei Dot aktiv.** Die [Maestro-Prognose](../../../packages/ai/src/runtime/maestro-forecast.ts)
ruft die [Prüfung](../../../packages/ai/src/runtime/maestro-review.ts)
auf. Diese importiert den Typ `ForecastQuote` aus der Prognose zurück.
Der Zyklus liegt im KI-Paket. Den gemeinsamen Typ unabhängig definieren
und die Zuordnung zur aktuellen Zugfolge erhalten. Zur Abnahme müssen
`node scripts/check-ai-source-structure.mjs`, Erreichbarkeit, Paketgrenzen
und die betroffenen Prognose- und Risikofälle bestehen.

**Empfohlene P3-Prüfungen in dieser Reihenfolge.** Noch nicht beauftragt.

1. **Änderungen außerhalb von Proper Engine gegenprüfen.** Die 15
   produktiven Pfade betreffen Rücknahmen auf die Runner-Hand und aus
   den Archiven ins HQ (7 + 4, `a7c60574f9` und `9f3026f0db`), Spielende
   durch Karteneffekte (3, `7db139ee65`) und bedingte Brecherstärke
   (1, `ce7c126c83`). Die sechs zugehörigen Test- und Hilfsdateien
   einbeziehen. Vorrang haben verdeckte Informationen in beiden Sichten
   und im öffentlichen Replay, der tatsächliche Grund des Spielendes
   sowie übereinstimmende Stärke in Angebot und Ausführung.
2. **Kartendefinition je Option nur einmal lesen.** In
   [Hand und Archiven](../../../packages/engine/src/game/hidden-zone/corp-hand-archive.ts),
   [F&E beim Ziehen](../../../packages/engine/src/game/hidden-zone/corp-rd-reorder-draw.ts)
   und [F&E nach einem Run](../../../packages/engine/src/game/run/successful-run-rd-reorder.ts)
   lesen Titel und Definitions-ID dieselbe Karte zweimal. Eine gemeinsame
   Funktion aus Zustand und Instanz-ID könnte bei *n* Optionen die
   Aufrufe von `definitionFor` dort von `2 × n` auf `n` senken. Mit leeren
   Listen und mehreren Kopien Kennungen, Reihenfolge, Metadaten,
   öffentliches Label `Karte` und Replay vergleichen. Kein Cache über
   Aktionen hinweg. Der Zeitgewinn ist offen.
3. **Optionsaufbau und Aktionsbindung vereinheitlichen.** Zehn Stellen
   in [Anordnung](../../../packages/engine/src/game/hidden-zone/arrange-choice-handlers.ts)
   und [weiteren verdeckten Auswahlen](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts)
   erzeugen dieselbe Option mit `card_`-Präfix. Die drei Stellen mit
   öffentlichem Kartentitel separat prüfen. Bei sechs Aufrufen von
   `grantSourceBoundActions` in vier Adaptern nur die Bindung von Seite,
   Instanz, Definition und Menge bündeln. Timing, Bezahlung und Verfall
   bleiben beim jeweiligen Aufrufer. Beide Vorschläge unabhängig prüfen.
4. **Wartungsvorschau messen.** Die [Rabattvorschau](../../../packages/engine/src/game/view/maintenance-discount-preparation.ts)
   ermittelt für jede Zahlungsvariante erneut die Reparaturen im selben
   Vergleichszustand. Pro Rekursionsstufe einmal ermitteln und je Quelle
   die günstigste Variante mit unveränderter Reihenfolge bei Gleichstand
   prüfen. Aufrufzahlen und Laufzeit bei mehreren Zielen und Zahlungen
   vergleichen. Nach jedem Übergang neu berechnen. Unterbrechungen und
   Grenzen von drei Reparaturen und 64 Varianten aus U62 erhalten.

**Struktur bei fachlichen Änderungen verbessern.** 114 produktive Dateien
umfassen mehr als 500 Zeilen, 429 benannte Funktionen mindestens 100.
Die größten Ansatzpunkte sind die Bindung der Auswahlfunktionen in
`createPendingChoiceRuntimeHosts` (2.192 Zeilen), der öffentliche
Ereigniskontext in `applyPublicCardAbilityContext` (1.752) und die
Runner-Angebote in `buildRunnerMainActions` (1.434). Einzelne Aufgaben
wie Zielermittlung oder Kostenberechnung trennen, sobald sie unabhängig
prüfbar sind. Die Länge allein begründet keinen Umbau.

**Zurückgestellt.** P32
senkte im Versuch zehn Berechtigungsabfragen auf eine.
[P34 und P35](#gemeinsame-auswertung-von-p34-und-p35) senkten gemeinsam
303 Lesezugriffe auf 112 im großen Stack und 294 auf 108 im großen Heap.
Ein stabiler Zeitgewinn für vollständige Entscheidungen bzw. Auflösungen
blieb aus. Erst bei einem entsprechenden Laufzeitprofil erneut prüfen.

### Nachweise der jüngsten Abnahmen

Die fünf Aufträge nach U54 sind am 01.01.2027 lokal abgenommen. Die 54
Anlagen stimmen in Bytezahl und SHA-256. Dot prüfte `97fcfb8f83`.
Die lokalen Nachprüfungen berücksichtigen die späteren Änderungen bis
`7c5ccd5a6b`.

#### Dot-Aufträge nach U56

Alle neun Aufträge sind am 01.01.2027 lokal abgenommen.
Die [ersten vier Korrekturen](#lokale-abnahme-von-u57-bis-u60) und die
anschließenden [Umsetzungen U61 und U62](#lokale-abnahme-von-u61-und-u62)
decken die bestätigten Fehler dieser Serie ab.

| Auftrag | Priorität | Erwartetes Ergebnis |
| --- | --- | --- |
| [RGE-U57](https://chatgpt.com/space/page_9ef91f56f9e08191959e1fc191ca7ef7) | P2 | Neue letzte ICE-Passage nach Jenny Jett von der früheren Rez-Ablehnung trennen. |
| [RGE-U58](https://chatgpt.com/space/page_d983a493f3f08191bd931bd619583833) | P2 | Pflichtabgang von Private Kelp Tank vor der nächsten optionalen Wartungswahl ausführen. |
| [RGE-U59](https://chatgpt.com/space/page_00a8ae58077881919df726a7b84d6dcc) | P2 | Tatsächliche Quellzone der Graumarktreserve in allen Angeboten abbilden. |
| [RGE-U60](https://chatgpt.com/space/page_315dfa4ef9408191a3a7f8feb32aef86) | P2 | Geforderte und bezahlte Agendapunkte in Auswahl und Chronik in DE, EN und FR anzeigen. |
| [RGE-P33](https://chatgpt.com/space/page_0c20aa3c8ae48191816ffe1a6278858f) | P2 | Planungsabbruch der Korp nach Edgerunner auf reguläre Erreichbarkeit und Deckkontext prüfen. |
| [RGE-P34](https://chatgpt.com/space/page_725620b0f500819185c06b13ff6076bc) | P3 | Wiederholte Ermittlung der vollständigen Zielliste bei einer temporären Installation messen. |
| [RGE-P35](https://chatgpt.com/space/page_987f3405a29481918fc7049f4fa4ae90) | P3 | Erneuten Definitionszugriff je Kandidat bei unveränderter Zahl der Zielsuchen messen. |
| [RGE-U61](https://chatgpt.com/space/page_9cc9c4bf6a688191b216e25bbc16c2e4) | P2 | Verzicht auf verbleibende Edgerunner-Installationen in der Korp-Planung bewerten. |
| [RGE-U62](https://chatgpt.com/space/page_a8e1d708c7b881918b6b229da26b7653) | P2 | Vorschau für mehrere Reparaturen bei offener Wartungsfortsetzung korrigieren. |

Die gemeinsame [GitHub-Basis d9511ef18b](https://github.com/LevelX2/NETGRID/commit/d9511ef18b0a470a63407ce8cf802f344edb0d5b) enthält die geprüften
Ausgangspfade. Die lokale Abnahme berücksichtigt die neuere Korp-Planung
und die Reihenfolge der Wartungsreaktionen aus U58.

#### Lokale Abnahme von U57 bis U60

Die [Rückgabe P31](https://chatgpt.com/space/page_5aa2d8dcc8908191ac31f6c252d1c18e)
hatte vier Fehler belegt. Zur Abnahme stimmten alle 30 Anlagen der vier
Umsetzungen nach Länge und SHA-256 sowie die vier Zielbäume auf der
Auftragsbasis. Alle 28 betroffenen Pfade ließen sich auf `d32a0e07a0`
übernehmen. Die Webtests von U59 und U60 verwenden lokal denselben
[Arasaka-Aufbau](../../../packages/engine/src/test-fixtures/arasaka-reserve-origin.ts).

1. **U57 · Pavit Bharat nach Jenny Jett** (`7fdfafc02c`).
   Nach einer abgelehnten Rez-Gelegenheit kann Jenny Jett neues innerstes
   ICE installieren. Erst die [tatsächliche Passage](../../../packages/engine/src/game/run/ice-passage-history.ts)
   erneuert die [Rez- und Passfenster](../../../packages/engine/src/game/run/run-window-pass-key.ts)
   für dieses Fort. Die Korp erhält erneut genau eine Gelegenheit, Pavit
   für zwei Credits zu rezzen. Ein bloßer Tausch und eine vorübergehende
   Begegnung genügen nicht. Andere Fenster behalten ihre Markierungen.
2. **U58 · Private Kelp Tank** (`e21207bc53`).
   Die [Wartungsfortsetzung](../../../packages/engine/src/game/turn/normal-maintenance-followup.ts)
   wartet, bis Pflichtabgänge und laufende Reaktionen erledigt sind.
   Der Tank geht mit dem auslösenden Ereignis ab, auch wenn die nächste
   Wahl abgelehnt wird. Geprüft wurden eine und zwei Quellen, alle
   Kombinationen aus Annahme und Ablehnung sowie der Hardwareabgang
   mit und ohne Verhinderung durch Umbrella Policy.
3. **U59 · Arasaka Portable Prototype** (`ac71f207e4`).
   Der [gemeinsame Angebotsaufbau](../../../packages/engine/src/game/turn/runner-install-context-actions.ts)
   erhält die Quellzone vom Installationsweg. Graumarkt bindet
   `special.set_aside`, Hand und Sev binden `runner.grip` bzw.
   `runner.heap`. Die Reserve kostet neun Credits und einen Agendapunkt
   ohne Klick. Die Vergleichswege kosten elf Credits, einen Punkt und
   einen Klick. Ohne Agendapunkt fehlt das Angebot.
4. **U60 · Kostenanzeige** (`fb64d40f81`).
   Die [Auswahl](../../../apps/web/app/action-board/costs.ts) liest
   `installAgendaPointCost`, die [Chronik](../../../apps/web/features/chronicle/model/credit-payment.ts)
   die tatsächliche Zahlung `agendaPointCostPaid`. Verkauf und
   punktfreie Installationen zeigen keinen zusätzlichen Preis.

Auf dem Ausgangsstand schlugen drei Engine- und sechs Webproben wie
erwartet fehl. Nach der Zusammenführung bestanden 62 ausgewählte
Engine- und 40 Webtests. Die Prüfungen umfassen native Aktionen, Replay
und Zustandshash sowie gerenderte Komponenten für beide Seiten in DE,
EN und FR. Bei Pavit bleibt die einzelne ICE-Rez-Ablehnung im Chronikpanel
ausgeblendet. Öffentliches Ereignis und Formatierung wurden getrennt
geprüft. Keine Live-Verbindung und kein Browserlauf.

Importzyklen, Choice-Zugriffe, Paketgrenzen und Sprachabgleich waren
unauffällig. Die gezielte Typprüfung der 17 Engine-Dateien bestand.
Der Web-Vergleich mit den Next-Typdeklarationen ergab auf beiden Ständen
dieselben zwölf TS2345-Diagnosen in sechs unveränderten Dateien. Dort
werden allgemeine Zeichenketten an Funktionen für `de`, `en` oder `fr`
übergeben.

#### Lokale Abnahme von U61 und U62

**U61 · Korp-KI nach Edgerunner Temps** (`3e900ccb4e`). Nach erstem
Einbau, Rez und beiden Pässen blieb der Verzicht auf die übrigen
Installationen als `card_ability.trigger` ohne zuständigen Plan.
Die vorbereitete Stellung aus P33 erreichte elf von zwölf klassifizierten
Angeboten, die reguläre Stellung neun von zehn. Beide scheiterten mit
`missing_plan_module_coverage`. Jetzt ordnet die
[KI](../ai/planning-architecture.md#17-endturn-vertrag) den Verzicht der
aktuell gebundenen Folge zu. Beim Passen im Zwischenfenster bleiben alle
Restaktionen erhalten.

- Im regulären Fall `p33-fixture-0` (Version 8, `fnv1a:7ec6fb20`)
  wählt die KI eine zweite Installation. Die Klicks sinken von vier auf
  drei. Eine gebundene Aktion verbleibt. Nach dem neuen Prioritätsfenster
  entscheidet sie mit den aktuellen Angeboten weiter.
- Bei TRQ 18 gegen Bit-Denial Lock (`p33-catalog-5`, Version 7) fand der
  Scheduler ursprünglich keinen Plan. Hier lehnen die Fachpläne alle acht
  Installationen ausdrücklich ab. Die KI gibt beide gebundenen Klicks auf
  und plant mit zwei regulären Klicks weiter. Auch dieser Fall ist gelöst.
- Die [Gegenproben](../../../packages/ai/src/simulation/edgerunner-install-sequence.native.test.ts)
  prüfen Quellenwechsel, veraltete Angebote, Sichtgrenzen und
  Replay. Die Umwandlung aller drei Aktionen in eine Virusbereinigung
  wurde mit vorbereiteten Virusmarkern geprüft.

**U62 · Wartungsvorschau** (`763a3fce0c`). Bei zwei überlasteten Zielen
und Karte 715 konnte die Vorschau bereits während der Angebotsermittlung
mit `normal_maintenance_followup_already_pending` abbrechen.
Finanzierung und Rabatt nutzen nun eine
[gemeinsame Vorschau der Reparaturfolge](../../../packages/engine/src/game/view/maintenance-repair-prefix.ts).
Sie wendet den nativen Übergang auf die Vorschau an. Schließt die Engine
eine Folge ohne gültiges Verschleißziel automatisch ab, kann die nächste
Reparatur geprüft werden. Eine echte Reaktion, Verhinderung oder
Bonusrun-Entscheidung unterbricht die Vorschau. Die aktuelle Aktion
bleibt ausführbar. Nach der Entscheidung wird erneut geprüft.

Die [Regression](../../../packages/engine/src/game/view/maintenance-funding-preparation.native.test.ts)
erreicht die zwei überlasteten Kopien von Mailbox Zero auch ab regulärem
Start mit Testdeck und Seed `u62-regular-14`. Weitere Fälle prüfen
gemeinsame Finanzierung, Klickgrenzen, ausstehende Entscheidungen und
die Obergrenzen von drei Reparaturen und 64 besuchten Varianten.
U58 und U62 teilen den [Wartungsaufbau](../../../packages/engine/src/test-fixtures/maintenance-departure-order.ts).
Die Verhinderung beim Hardwareabgang wurde mit einem und zwei Zielen
gegen die Abgangsreihenfolge aus U58 geprüft.

**Prüfstand.** Beide gelieferten Zielbäume stimmen auf `d9511ef18b`.
Auf `7fd558d889` scheiterten zuerst alle sechs neuen KI-Fälle und elf
von 14 Wartungsfällen. Nach den Korrekturen bestanden 49 Tests zu U61
sowie 33 Engine- und acht KI-Tests zur Wartung. Die Typprüfung für
16 geänderte Dateien, Engine-Struktur, Paketgrenzen, Choice-Zugriffe,
KI-Erreichbarkeit, Karten-ID-Prüfung und Hint-Verträge bestanden.
Die KI-Strukturprüfung meldet auf Ausgangsstand und Ergebnis denselben
Typimportzyklus zwischen `runtime/maestro-forecast.ts` und
`runtime/maestro-review.ts`. Die beiden Dateien blieben unverändert.

Bei der Übernahme nach `main` in `0d1c4fca06` traf U61 auf weitere
Änderungen in `corp-turn-planner-shadow.ts`. Die 49 betroffenen Tests
bestanden auch zusammen. Die KI-Strukturprüfung meldete erneut den
Typimportzyklus aus [U63](#verbleibende-optimierungspotenziale).

#### P32 · Messung und Ausgangsfall für P33

[P32](https://chatgpt.com/space/page_0d482960c1008191b8b53f387da8ef2c) belegt im großen bezahlten Runner-Fenster zehn
Aufrufe von `restrictedInstallWindowGrant` gegenüber einem beim
Versuch mit weitergegebener Berechtigung. Der lokale Vergleich der
17 Stellungen bestätigte die Aufrufzahlen, Angebote, Sichten,
Aktionsfolgen und Replay-Ergebnisse. Auch verschiedene Zustände gleicher
Version und die Ablehnung der veralteten Aktion bestanden. Die Messänderung
blieb auf den Testprozess beschränkt.

Die 21 Zeitreihen von Dot ergeben bei vollständigen Runner-Entscheidungen
mit kurzer Chronik 9,75 gegenüber 9,60 ms und mit langer Chronik 9,22
gegenüber 9,25 ms im Median. Beide Korp-Vergleiche wurden langsamer.
Auch die vier Speichervergleiche zeigen keinen stabilen Vorteil.
**Bestehende Berechnung beibehalten.** Lokal wurden die Mediane aus
den Rohdaten nachgerechnet und die Abläufe geprüft.

Bei 16 Entscheidungen gelangen beide Varianten. In `small-closed`
diente ein legaler Kontrollzug dem Engine-Vergleich. Vor dem Schließen
des Fensters gelingen die KI-Entscheidungen. Den anschließenden Abbruch
behebt [U61](#lokale-abnahme-von-u61-und-u62).

#### P30 · Geänderte Pfade und weitere Messkandidaten

[P30](https://chatgpt.com/space/page_d312fa3863d8819199cb0a1fda1526c5) bestätigt die 63 seit der
[P29-Basis](#lokale-abnahme-von-p29) geänderten oder neuen Produktionspfade
unter den 102 heutigen Änderungen (weitere 30 Tests und neun Hilfen).
38 entfallen auf U46 bis U54. Für die übrigen 25 stimmen Pfade und
Git-Objekte mit den fünf angegebenen Änderungsständen überein. Dot
prüfte 45 Fälle. Lokal bestanden vier Zusatzproben zu Wiederaufnahme
aus Stack und Heap, letzter Creditentnahme und wiederholter Auszahlung
vor der Wertung. Nach den neueren Änderungen an `build-event.ts` und
`play-card-execution.ts` bestanden elf betroffene Installationsfälle.
Die Wiederaufnahme aus serialisiertem Zustand deckt keinen echten
Netzwerkabbruch ab. Kein weiterer Produktfehler im geprüften Umfang.

#### Gemeinsame Auswertung von P34 und P35

**Stand 01.01.2027.** P34 und P35 sind lokal abgenommen. Für die
Messungen liefen beide Varianten nur im Testprozess. Die Zielsuche
und die Definitionsabfragen bleiben unverändert.

**P34 · Zielsuche.** Bei frischer Wahl prüfen
[Herkunft und Installationsabsicht](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts)
im selben Aufruf dieselbe geordnete Zielliste. Eine Weitergabe an die
zweite Prüfung spart genau eine Suche. Für die gesamte Aktion sinkt die
Zahl der Suchen von drei auf zwei, beim Öffnen einer Speicherwahl von
vier auf drei. Bei Wiederaufnahme bleiben es drei. Prüfung der Version,
erneute Bindung und Ablehnung unzulässiger Ziele bleiben erforderlich.

**P35 · Definition pro Programm.** Die
[Zielsuche](../../../packages/engine/src/game/hidden-zone/temporary-program-install-targets.ts)
liest jede besuchte Karte. Nur bei Programmen liest die
[Zulassung](../../../packages/engine/src/game/install/hidden-zone-program-admission.ts)
dieselbe Definition erneut. Lokal stimmten Zustand, Zone, Instanz und
Definitionsobjekt in den geprüften Aufrufen überein. Die großen Fälle
enthielten jeweils sechs unterschiedliche Programmdefinitionen.
Die lokale Variante reichte die aufgelöste Definition schreibgeschützt
an die gemeinsame Zulassung weiter. Zone, Ziele, Kosten und Speicher
blieben dort verankert. [Wirksame Definitionen](../../../packages/engine/src/game/state/card-server-lookup.ts)
hängen auch vom Spielformat ab. Aus der beobachteten Gleichheit folgt
keine allgemeine Garantie für Objektidentität.

**Überschneidung.** Gezählt sind die beiden genannten Leser bei
vollständigem `applyAction` einer frischen Wahl. Andere Zugriffe, etwa
für bereits installierte Programme, bleiben außerhalb dieser Rechnung.

| Fall | Karten je Suche | Programme je Suche | Lesezugriffe bisher | Nur P34 | Nur P35 | Beide |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stack klein | 3 | 2 | 15 | 10 | 9 | 6 |
| Stack groß | 56 | 45 | 303 | 202 | 168 | 112 |
| Heap klein | 4 | 3 | 21 | 14 | 12 | 8 |
| Heap groß | 54 | 44 | 294 | 196 | 162 | 108 |

Im großen Stack entfallen durch P34 bereits 45 der 135 zweiten Zugriffe.
P35 spart dann zusätzlich 90. Im großen Heap bleiben 88 von 132 übrig.
Die Werte ergeben sich aus den gemessenen Suchläufen und den besuchten
Karten und Programmen je Lauf.

**Nachweise.** Die 13 Anlagen von Dot zu P34 stimmen nach Bytezahl und
SHA-256. Die lokalen Vergleiche beider Einzelvarianten und der Kombination nutzen Dots Stellungen für 26 Fälle
(zehn erfolgreiche Abläufe und 16 Ablehnungen) und vier Eröffnungen.
Angebote, Zahlungen, Ergebnisse, Sichten, Ereignisse und Zufallsprotokoll
stimmten überein, erfolgreiche Abläufe auch im Replay. Abgedeckt sind
Speicherwahl, Fortsetzung aus dem gespeicherten Zustand, falsche Quelle,
gesperrtes Ziel und veraltete Bindungen. Eine leere Auswahl ist bei der
Pflichtwahl unzulässig.

**P35 bei Dot.** Für alle 22 Anlagen stimmen Bytezahl und SHA-256.
Beim lokalen Wiederholen des Strukturvergleichs stimmten die Kennzahlen
und verfügbaren Zustandshashes aller 35 Datensätze mit Dot überein.
In 84 Suchläufen ergaben 1.098 zweite Programmabfragen dieselben
Definitionswerte. Bei acht davon unterschieden sich die Objektreferenzen.
Im Format `revised_constructed` ergänzt der Leser bei Scaldan und Viral
Pipeline den wirksamen Untertyp `unique` durch Kopieren. Im Vergleich
sanken die Kopien je geprüftem Zugangsweg von acht auf vier. Im Format
`unlimited` blieben es null. Eine ungültige Definition löste weiterhin
denselben Fehler aus.

**Laufzeit.** Mediane in Millisekunden pro vollständiger Auflösung.
Die Varianten sind jeweils mit dem Ausgangswert derselben Reihe zu
vergleichen. Dot und lokale Messung liefen auf verschiedenen Rechnern.

| Variante | Fall | Erste Reihe | Umgekehrte Reihenfolge |
| --- | --- | ---: | ---: |
| P34 bei Dot | Stack groß | 1,106 → 1,048 | 0,928 → 0,927 |
| P34 bei Dot | Heap groß | 0,849 → 0,866 | 0,958 → 0,917 |
| P35 lokal | Stack groß | 1,280 → 1,235 | 1,745 → 1,714 |
| P35 lokal | Heap groß | 1,033 → 1,043 | 1,165 → 1,052 |
| P35 bei Dot | Stack groß | 1,114 → 1,141 | 1,194 → 1,061 |
| P35 bei Dot | Heap groß | 0,942 → 0,881 | 1,051 → 0,996 |

Für P34 und P35 stimmten jeweils 1.440 nachgerechnete Statistikwerte
aus drei Reihen einschließlich separater Speicherbereinigung. Bei P35
stimmten auch die Hashwerte aller 420 Messblöcke mit insgesamt 5.040
Auflösungen. Lokal liefen unter Node 24.22.3 je Variante und Fall drei
Aufwärmrunden und sieben Messrunden zu zwölf Auflösungen in wechselnder
Reihenfolge. Die mittleren 50 Prozent der lokalen Laufzeiten überlappen
sich in allen großen Vergleichspaaren. Beim Heap wechselt lokal die
Richtung. Die lokale CPU-Zeit ist zu grob aufgelöst.

**Entscheidung.** Beide bisherigen Abläufe beibehalten. Dot misst
beim großen Heap für P35 in allen drei Reihen einen Zeitgewinn.
Für Stack, Speicherfortsetzungen und lokale Gegenproben fehlt ein
durchgängiger Nutzen, der eine zusätzliche Schnittstelle rechtfertigt.
Erneut messen, wenn Laufzeitprofile große Heap-Suchen als wesentlichen
Aufwand ausweisen. Keine Wiederverwendung über eine unterbrochene
Wahl, Zahlung oder Änderung der Quelle hinweg.

#### Gemeinsame Funktionen aus U55 und U56

- [U55](https://chatgpt.com/space/page_786ef8dba28481919f1fd78fabe11614) bündelt in `5b00d0f7cb` drei öffentliche
  Trace-Abfragen im [gemeinsamen Sichtfilter](../../../packages/engine/src/game/view/visible-trace-auto-success-source.ts).
  Die eigene Reaktion bleibt getrennt. 42 Tests bestanden, darunter
  verdeckte Zwillinge und Quellenwechsel. Die 29 gelieferten Vergleiche
  sind vor und nach der Änderung identisch.
- [U56](https://chatgpt.com/space/page_de06a154435c8191a47bdcac09adfd76) reicht in `e190d47ed8` die Menge gezogener
  Instanzen von Strategic Planning Group schreibgeschützt weiter.
  13 Fälle prüfen unter anderem ungültige Bindungen und das Spielende
  bei leerem F&E. In `7f99cca4b6` nutzen zwei Proteus-Suiten einen
  [gemeinsamen Spielaufbau](../../../packages/engine/src/test-fixtures/proteus-prepared-main-state.ts).
  37 Fälle bestanden. `addRunnerProgram` bleibt getrennt, weil die
  lokalen Helfer einmal Hand und Heap, einmal das Rig bereinigen.

Die drei unabhängigen Git-Zielbäume und alle neun Ergebnisdateien stimmen.
Die gezielte Typprüfung dieser Dateien samt Importen, Engine-Struktur
ohne relative Importzyklen, Choice-Zugriffe und Paketgrenzen bestanden.

## Auftrag und Stand

Die dateiweise Erstprüfung ist abgeschlossen. Die Engine bleibt die
einzige Regelautorität. Für jeden Pfad zählen Angebot und erneute Prüfung,
Kosten, Ziele, Timing, Unterbrechungen, Zustandsänderung, Sicht beider
Seiten, öffentliche Folgen und deterministisches Replay. Gleiche
Regelschritte sollen dieselbe Funktion verwenden. Verschiedene
Kartenregeln bleiben unterscheidbar. Die [aktuellen Architekturverträge](README.md)
führen die technischen Einzelheiten.

Fehler mit hoher Auswirkung haben Vorrang. Unabhängig von der Schwere
eines Fehlers gehören auch kürzere Abläufe, weniger wiederholte Arbeit,
klar getrennte Hilfsfunktionen und einheitliche Regelentscheidungen zum
Projekt. Der [Optimierungsplan](#optimierungsplan-über-paketgrenzen-hinweg)
führt dafür eigene Gegenproben. Auch eine fehlerfreie Mechanik kommt für
eine Vereinfachung infrage.

**Frühere Abnahmen bis RGE-23.** [RGE-U01](https://chatgpt.com/space/page_d2debf3f78148191a20d76ecb617e92e), der [Pilot RGE-U02](#pilot-rge-u02)
und die 29 bestätigten HIGH-Gruppen bis einschließlich RGE-13 sind auf
lokalem `main` enthalten. Auf den Pilot und die fünf [Korrekturen aus RGE-13](#auswertung-rge-13)
in `189b505a2c` folgten RGE-U03, U04 und U06 in `e8c1746aaa`.
RGE-U05, U07 und U08 wurden mit `4386aaf856` integriert. Die vier
[HIGH-Gruppen aus RGE-14](#auswertung-rge-14) sind mit `d2ef581854`
auf lokalem `main` integriert. Die [HIGH-Gruppe aus RGE-15](#auswertung-rge-15)
ist mit `eeeca861e7` integriert. Die [beiden HIGH-Gruppen aus RGE-16](#auswertung-rge-16)
sind mit `6f65f6102b` integriert. Die [Vorschauen aus RGE-17](#auswertung-rge-17)
sind mit `47f00288af` integriert. Die [Kartenliste](#karten-und-funktionen-aus-rge-u02)
ordnet die vier eingesparten Kopien ihren Aufrufern zu.
Die [lokale Auswertung der P3-Serie](#auswertung-rge-23) umfasst alle
**1.637 ursprünglichen Pfade**. Die 36 bestätigten HIGH-Gruppen sind
behoben. Die Einzelabnahmen im Space und der [Abgleich späterer Änderungen](#abdeckung-und-änderungen-seit-der-beauftragung)
bleiben vom historischen Prüfumfang getrennt.

- [RGE-01](https://chatgpt.com/space/page_4614352b73c08191acb5fb6269c6b395)
  ist als Analyse abgenommen. Der lokale Abgleich der sieben Etappen mit dem
  Git-Bestand auf `cc7ddd1179` ergibt 100 eindeutige Einträge für 100
  zugewiesene Pfade. Für die letzten 46 stimmen auch die einzeln angegebenen
  Git-Objektkennungen.
- RGE-02 bis RGE-10 sind abgenommen und [gemeinsam ausgewertet](#auswertung-rge-02-bis-rge-10).
- [RGE-11](https://chatgpt.com/space/page_897c5f7a90f88191b85440dff60a193f)
  ist als Analyse abgenommen. Alle 58 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Die statische Prüfung der verdeckten Zonen und
  Zieheffekte ergab keine neuen HIGH- oder MEDIUM-Befunde.
- [RGE-12](https://chatgpt.com/space/page_044eff20dd608191b04443ce29cadb65)
  ist als Analyse abgenommen. Die 97 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Alle drei HIGH-Befunde ließen sich
  [lokal nachstellen und beheben](#auswertung-rge-12).
- [RGE-13](https://chatgpt.com/space/page_311bd8f6199881918e5781bb02e9760c)
  ist als Analyse abgenommen. Alle 88 Pfade und Git-Objektkennungen stimmen mit der
  Ausgangsversion überein. Die [fünf HIGH-Gruppen](#auswertung-rge-13)
  sind integriert. Die Vorschau aus RGE-U03 ist ebenfalls integriert.
- [RGE-14](https://chatgpt.com/space/page_d9091331ea9c8191b230b447263445b4)
  ist als Analyse abgenommen. Alle 63 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Alle vier HIGH-Gruppen sind lokal bestätigt.
- [RGE-15](https://chatgpt.com/space/page_60be5a4afbd881919ed18adc03767a3b)
  ist als Analyse abgenommen. Alle 68 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Dot meldete eine HIGH-Gruppe und kein MEDIUM.
- [RGE-16](https://chatgpt.com/space/page_0909730e95348191b57a62eb8ac7f8f9)
  ist als Analyse abgenommen. Alle 55 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Dot meldete zwei HIGH-Gruppen und kein MEDIUM.
- [RGE-17](https://chatgpt.com/space/page_1fe7b482b7d48191ba75e0981673f888)
  ist als Analyse abgenommen. Alle 70 Pfade und Git-Objektkennungen stimmen mit
  `cc7ddd1179` überein. Dot meldete eine bedingte MEDIUM-Gruppe
  mit zwei Stellen und kein HIGH.
- [RGE-18](https://chatgpt.com/space/page_72818661fdfc8191aadcaf64eb63cb32)
  ist abgenommen und [lokal ausgewertet](#auswertung-rge-18). Alle 89 Pfade
  sind zugeordnet. Der [Optimierungsplan für Runner-Vorschauen](#optimierungsplan-für-runner-vorschauen)
  enthält zwei Vorschläge für gemeinsame Funktionen und eine Messaufgabe.
  Die Auswertung ist mit `04eae79b26` auf lokalem `main` integriert.
- [RGE-19](https://chatgpt.com/space/page_dd226e4d9f6c81918cbb9722b7b39a8e)
  ist abgenommen und [lokal ausgewertet](#auswertung-rge-19). Der
  [Optimierungsplan für die Laufzeit](#optimierungsplan-für-die-laufzeit)
  priorisiert die doppelte Kartenabfrage, die Brecherstärke und die
  wiederholte Suche nach Virusregeln. Die Auswertung ist mit `9185750bc1`
  auf lokalem `main` integriert.
- [RGE-20](https://chatgpt.com/space/page_096b4f3b1df88191b281d3a275e5aecd)
  ist abgenommen und [lokal ausgewertet](#auswertung-rge-20). Der
  [Optimierungsplan für Testhilfen](#optimierungsplan-für-testhilfen)
  enthält drei Gruppen für gemeinsame Funktionen und eine wiederholte Suche.
  Die Auswertung ist mit `162fe16f5d` auf lokalem `main` integriert.
- [RGE-21](https://chatgpt.com/space/page_96f3823d917081918643742d383014b0),
  [RGE-22](https://chatgpt.com/space/page_6745b8f4d2388191b20a92ee0538c48e)
  und [RGE-23](https://chatgpt.com/space/page_d50ee2d5a9188191a214b6bb874e7bdc)
  schließen die statische Prüfung ab. [Kartenübergreifende Regressionen](#auswertung-rge-21),
  [RIP](#auswertung-rge-22) und [Gesamtabgleich](#auswertung-rge-23)
  ergaben keinen weiteren bestätigten HIGH- oder MEDIUM-Befund.
  Die Auswertung ist mit `d3c797d7d5` auf lokalem `main` integriert.
- [RGE-U09 bis U11](#p2-aufträge-aus-rge-18-und-rge-20) und die Swiss-Bank-Korrektur
  sind mit `1106eef80f` in lokalem `main` integriert.
  [RGE-U12 bis U14](#p2-aufträge-aus-rge-21-und-rge-23) sind mit `d40e929d79` integriert.
  [U15 und U16](#weitere-gemeinsame-testhilfen) für Broker und den
  Korp-Testaufbau sind mit `c33b1e991f` in lokalem `main` integriert.
- [O6](#o6-doppelte-abfragen-in-der-korp-vorschau) ist mit `a9a1d97f23`
  in lokalem `main` integriert. Die [vier weiteren Doppelabfragen](#weitere-doppelabfragen-in-vorschauen)
  sind mit [U17 und U18](#weitere-doppelabfragen-in-vorschauen) umgesetzt
  und mit `2d432f69e9` auf lokalem `main` integriert.
- [P01 bis P04](#weitere-prüfaufträge-für-dot) sind geprüft. Die Korrektur
  der Agenda-Einnahmen ist mit `4529db89a2` in lokalem `main` integriert.
  [U19](#lokale-abnahme-der-ziehzahlung) ist mit `ea4a29bd4a` auf lokalem
  `main` integriert. [U20](#lokale-abnahme-der-selbstschadensvorschau)
  ist mit `e8a61d18ee` auf lokalem `main` integriert.
- Die [P05-Dokumentation](#p05-und-die-umsetzungen-u21-bis-u25) ist mit
  `4fa8f317fc` auf lokalem `main`. [U21 und U22](#lokale-abnahme-von-u21-und-u22)
  sind mit `fd8e6b7395` auf lokalem `main`. [U23](#lokale-abnahme-von-u23)
  ist mit `ecc6771a26` auf lokalem `main`. [U24 und U25](#gemeinsame-abnahme-von-u24-und-u25)
  sind zusammen mit [U26 bis U28](#lokale-abnahme-von-u26-bis-u28)
  mit `4352d1cfbd` auf lokalem `main` integriert. Damit sind alle 15
  bestätigten P05-Gruppen umgesetzt.
- Die [Auswertung von P11, P12 und P14](#lokale-auswertung-von-p11-p12-und-p14)
  führte zu [vier P2-Aufträgen](#p2-aufträge-aus-p11-und-p12) für Dot.
  [U29 bis U32](#lokale-abnahme-von-u29-bis-u32) sind mit `4a698ba1b0`
  lokal integriert. P11, P12 und P14 einschließlich der [13 Folgeanalysen](#lokale-auswertung-von-p14-a-bis-p14-m)
  sind abgenommen. [U33 bis U35](#p2-aufträge-aus-den-p14-folgeprüfungen)
  sind mit `d88f803193` auf lokalem `main` integriert. Sie vereinfachen Rez-Varianten,
  Agendazahlungen und die Zielprüfung dreier Suchaktionen. Die [sieben P3-Aufträge P15 bis P21](#p3-gegenproben-aus-p14)
  ergänzen die offenen fachlichen Nachweise. [P15](#lokale-abnahme-von-p15) und
  [P16 bis P20](#lokale-abnahme-von-p16-bis-p20) sind abgenommen.
  Mit der [Abnahme von P21](#lokale-abnahme-von-p21) sind alle sieben
  P3-Analysen abgeschlossen. Die [drei P2-Korrekturen U36 bis U38](#lokale-abnahme-von-u36-bis-u38)
  sind mit `4aa65e7030` lokal integriert. Sie betreffen Dr. Dreff mit Vortex,
  Walking Wall mit Smarteye und Total Genetic Retrofit.
  [U39](#u39-importzyklus-im-zugriffsmodul) ist mit `2f4c072f6e` auf lokalem
  `main` integriert. Die [25 älteren Rückgaben](#lokale-abnahme-der-25-älteren-rückgaben)
  sind abgenommen. [U40](#lokale-abnahme-von-u40) ist mit `3547de92d2` auf
  lokalem `main` integriert. [P22 bis P24](#lokale-abnahme-von-p22-bis-p24)
  sowie [P25](#lokale-abnahme-von-p25) sind abgenommen. [U41 und U42](#gemeinsame-lokale-abnahme-von-u41-und-u42)
  sind mit `8554266795` auf lokalem `main`. [U43](#lokale-abnahme-von-u43)
  und [U45](#gemeinsame-lokale-abnahme-von-u44-und-u45) sind mit
  `2635f638ee` auf lokalem `main`. Bei U44 bleibt der Rahmen für mehrfach
  verwendete Ergebnisse erhalten. [P26](#lokale-abnahme-von-p26)
  und [P27](#lokale-abnahme-von-p27) sind als Analysen abgenommen.
  [P28](#lokale-abnahme-von-p28) und [P29](#lokale-abnahme-von-p29)
  sind mit `bb5cb44061` auf lokalem `main`. [U46](#lokale-abnahme-von-u46)
  ist mit `0c0f9ea837` auf lokalem `main`. [U47](#lokale-abnahme-von-u47)
  ist mit `474f761b72` auf lokalem `main`. [U48 bis U50](#gemeinsame-lokale-abnahme-von-u48-bis-u50)
  sind mit `325d8a99e7` ebenfalls lokal integriert. Die P28-Entscheidungen
  und vier Folgeaufträge sind mit `77510a938b` auf lokalem `main`.
  [U51 und U52](#p2-aufträge-u51-bis-u54) sind mit `8825aa4d00` lokal integriert.
  U53 ist mit `b2cdd9329a` auf lokalem `main`. U54 und die korrigierte
  Credit-Prüfung sind mit `97fcfb8f83` auf lokalem `main`.
- Die [Auftragsliste und Arbeitsseiten im Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
  dienen der Übergabe, Fortsetzung und lokalen Abnahme. P3 umfasst
  Analyse und Vorschläge. Eine Umsetzung erfordert einen eigenen Auftrag.
  Priorität und Abnahme bleiben getrennt.

## Optimierungsplan über Paketgrenzen hinweg

### Abnahmen nach U39

**Zwischenstand nach U54.** Der Optimierungsplan ist mit `51fa0304f2` auf
lokalem `main` integriert. U01 bis U54 sind abgenommen. Die 36 ursprünglichen
HIGH-Befunde und die drei später bestätigten Fehler aus P17 und P19 sind
korrigiert. Die [neun Folgeaufträge](#dot-aufträge-nach-u39) wurden als
fünf P2- und vier P3-Aufträge eingereiht und sind abgenommen.
Die drei zuerst bestätigten Fehler aus P28 sind auf lokalem `main`
behoben. Die fünf [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) ergeben
vier weitere Korrekturen. Die [P2-Aufträge U51 bis U54](#p2-aufträge-u51-bis-u54)
sind einschließlich der KI-Nacharbeit zu Edgerunner abgenommen.
Für Zugplan und Handreserve ist kein Fehler nachgewiesen.
Den aktuellen Bearbeitungsstand
führen die [Auftragsliste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
und die verlinkten Arbeitsseiten.

#### Lokale Abnahme der 25 älteren Rückgaben

**RGE-01 bis RGE-20.** Alle 20 statischen Analysen sind für ihren jeweiligen
Prüfumfang abgenommen. Die 1.356 Pfade sind disjunkt. 1.302 explizite
Objektkennungen stimmen mit `cc7ddd1179` überein. Für die ersten 54 Pfade
aus RGE-01 sind die Dateinamen im Ausgangsinventar eindeutig und den
Fundstellen zugeordnet. Zusammen mit den bereits abgenommenen RGE-21
und RGE-22 ergeben sich die 1.637 Pfade des [Gesamtabgleichs](#auswertung-rge-23).

Auf dem Engine-Stand `2f4c072f6e` waren 315 der 1.356 Originaldateien
verändert. Seit der P14-Fassung haben sich 62 dieser 1.356 Pfade geändert.
Die Einzelabnahmen beziehen sich auf die historische Fassung. Die
nachfolgenden Änderungen werden über die zugehörigen Korrektur- und
Prüfaufträge bewertet. Die Zuordnung der 90 Änderungen seit P14 folgt unten.

**P06, P08, P09, P10 und P13.** Bei den fünf [Prüfberichten](#auswertung-von-p06-bis-p10-und-p13)
stimmen Größe und SHA-256 aller 31 Anhänge. Die fünf Quellenlisten enthalten
92, 26, 26, 47 und 23 Pfade, jeweils gegen `42e8619f39` geprüft. Die
Abnahme gilt für die nachgewiesenen Aussagen. Alle sechs P09-Messreihen
stimmen mit den Ergebnisprüfsummen und den neu berechneten Medianen
überein. Die neun P10-Endhashes sind im Protokoll bestätigt.

| Bericht | Abgenommene Aussage und weitere Bearbeitung |
| --- | --- |
| P06 | Acht Familien nutzen gemeinsame Funktionen, zwei weitere sind durch U27 und U28 behandelt. [P27](#lokale-abnahme-von-p27) bestätigt getrennte Ziehfolgen und eine bereits gemeinsame Suche. |
| P08 | Bei null Zählern bleibt es bei 971 betrachteten Einträgen, bei positivem Bestand sinkt die Zahl im Vergleich von 1.942 auf 971. U27 belegt die Umsetzung. Für Rig und Forts ist keine weitere doppelte Ausführung belegt. P24 misst andere Aufrufe. |
| P09 | Die längere Zahlung war im begrenzten Versuch 11,7 Prozent langsamer. [P25](#lokale-abnahme-von-p25) bestätigt diese Verlangsamung für die vollständige gebundene Finanzierung nach Meister Etappe 3 nicht. |
| P10 | Die geprüften Preise stimmen überein. P22 ergänzt private Antworten, Zahlungsunterbrechung, veraltete Aktionen und die Klickbelege aus RGE-04. |
| P13 | 19 Kennungen stehen für 18 Ursachen. [P28](#lokale-abnahme-von-p28) ordnet die sieben Hinweise ein. Die fünf [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) sind dokumentiert. Die Wartungsfrage zur Aktionsverteilung bleibt an die nächste Erweiterung gebunden. |

**Ergänzende lokale Gegenproben.** 32 ausgewählte Fälle in sechs Dateien
bestanden. Sie betreffen AI Board Member, Viacox, den Verfall von
Zusatzaktionen, die Reihenfolge der Hauptaktionen beider Seiten, die
Weiterleitung durch die Aktionsschnittstellen, Chiba-Zahlung und die
wirksamen ICE-Untertypen bei Arasaka. Der [Viacox-Test](../../../packages/engine/src/index-tests/proteus/action-economy-debt-suite.test.ts)
für die unspielbare Karte bei Wurf 6 belegt den Schutz der öffentlichen
Ereignisse. Die [gesonderte Einsicht der Korp](../../source/Netrunner%20Errata%201.70.md#L1573-L1578)
ist seit [U50](#gemeinsame-lokale-abnahme-von-u48-bis-u50) ebenfalls belegt.

#### Abdeckung und Wiederverwendung

**Prüfumfang auf `2f4c072f6e`.** Das Git-Inventar unter `packages/engine/src` einschließlich
der separat gezählten Paketdatei `vitest.config.ts` umfasst 1.716 Pfade.
Von den 1.637 ursprünglichen Pfaden sind 1.281 unverändert und 356
geändert. 79 kamen hinzu. Bezogen auf [P14](#lokale-auswertung-von-p14-a-bis-p14-m)
auf `4352d1cfbd` sind 71 Dateien geändert und 19 neu. Von diesen 90 waren
39 bereits in der P14-Liste. Für die übrigen 51 gab es dort keinen
Änderungseintrag. Alle 90 aktuellen Git-Objekte
stimmen mit dem jeweils letzten zugeordneten Änderungscommit überein.
64 stammen aus den abgenommenen Arbeiten U29 bis U39.
[P29](#lokale-abnahme-von-p29) bestätigt die übrigen 26 und trennt
spätere Änderungen vom damaligen Prüfstand.

**Gemeinsame Funktionen.** Erneute Zählung nach [P05](#p05-und-die-umsetzungen-u21-bis-u25)
mit TypeScript 6.0.3 in 1.000 produktiven Dateien und 5.069 benannten
Funktionsdeklarationen. Ab 120 Zeichen in mindestens zwei Dateien bleiben
sechs textgleiche Gruppen mit 16 Funktionen, nach einheitlicher Formatierung
elf Gruppen mit 33 Funktionen. Die erste Menge ist in der zweiten enthalten.
U41 bündelt drei der sieben Gruppen mit ursprünglich 25 Funktionen.
[P26](#lokale-abnahme-von-p26) bestätigt für die übrigen vier Gruppen mit
zehn Funktionen jeweils einen gemeinsamen Teil.
Vier weitere Gruppen mit acht Funktionen bleiben wegen Sichtrechten,
abweichender Untertypprüfung, unabhängiger Diagnose oder getrennter
Suchabläufe separat. Bei den Testhilfen bleiben nach dem Leerraumvergleich
40 Gruppen mit 96 Körpern. Erst bei gleichem Prüfzweck zusammenlegen.

#### Dot-Aufträge nach U39

Alle neun Aufträge wurden am 31.12.2026 in dieser Reihenfolge freigegeben.
Der [U40-Patch](#lokale-abnahme-von-u40) ist lokal abgenommen.
Von den acht Analyseaufträgen sind [P22 bis P24](#lokale-abnahme-von-p22-bis-p24),
[P25](#lokale-abnahme-von-p25), [P26](#lokale-abnahme-von-p26),
[P27](#lokale-abnahme-von-p27), [P28](#lokale-abnahme-von-p28)
und [P29](#lokale-abnahme-von-p29) abgenommen. Die Tabelle beschreibt den ursprünglichen Prüfumfang.
Die [GitHub-Basis](https://github.com/LevelX2/NETGRID/commit/b7bebc6e68082953932f1c79787b03825dfdde26)
unterscheidet sich bei der Engine ausschließlich durch die sechs lokalen
Dateiänderungen aus U39 vom Prüfstand `2f4c072f6e`. Alle 26 Pfade von P29
sind in beiden Fassungen identisch.

| Reihenfolge | Auftrag und Umfang | Entscheidender Nachweis |
| --- | --- | --- |
| P2 · [U40](https://chatgpt.com/space/page_7326a2cc86e08191bcb64a946d891037) | **Cascade beim Korp-Zugstart.** Die [lokale Abnahme](#lokale-abnahme-von-u40) bestätigt den Wechsel zum bestehenden Index. | Pro Aufruf entfallen 212 Eintragsprüfungen. Die Eindeutigkeitsprüfung bleibt erhalten. |
| P2 · [P22](https://chatgpt.com/space/page_486df70c71e881918acd34227758abd7) | **Unterbrochene Zahlungen und private Trace-Antworten** aus P10. P15 und P16 anrechnen. | Angebot, Ablehnung einer veralteten Aktion, beide Sichten, tatsächliche Kosten und Replay vergleichen. Den öffentlichen Klickbeleg bei Chiba und Cascade aus P13 separat verfolgen. |
| P2 · [P23](https://chatgpt.com/space/page_d1efaa126818819186622000e9db1b28) | **Gedruckte Kartendaten und Instanzen** aus P05 G13, G15 und G19. 15 Funktionen in drei Gruppen. | Gültige und fehlende Instanzen, fehlende Definition, formatabhängige Einzigartigkeit, Ereignissicht und Importdiagnose vergleichen. Nur gleichwertige Leser empfehlen. |
| P2 · [P24](https://chatgpt.com/space/page_cd2c3753a3fc8191a512ef2540dd5918) | **Virenregeln je Zugriff und Spielersicht.** Registry-Durchläufe bei [Crumble und Garbage In](../../../packages/engine/src/game/access/access-actions.ts), [öffentlichen Zählertexten](../../../packages/engine/src/game/view/card-view.ts) und [Gremlins](../../../packages/engine/src/ability-engine/effective-values.ts) zählen. | Nullbestand, mehrere Marker, Schwellen und Purge vergleichen. Statische Regelzuordnung von aktuellem Bestand trennen. Nutzen über die ganze Abfrage messen. |
| P2 · [P25](https://chatgpt.com/space/page_95adf3b954a8819188d1f4b6734928d0) | **Kosten einer vollständigen Entscheidung** aus P09 am [KI-Einstieg](../../../packages/ai/src/runtime/ai-decision-input.ts) und im [Entscheidungsrahmen](../../../packages/engine/src/game/engine-fact-frame.ts). | Lange Zahlung und Begegnung getrennt messen. Kopien, Vergleiche, Historie, Zeit und Speicher ausweisen. Gleiche Version bei verschiedenen verdeckten Karten und parallelen Varianten prüfen. Keine globale Wiederverwendung. |
| P3 · [P26](https://chatgpt.com/space/page_ec26e4bcd4d081919ed55bf137df5b9d) | **Weitere gemeinsame Funktionen** aus P05. G12 und G16 für Identitätswerte und wirksame Untertypen, G22 und G24 für Vorschauvergleich und optionale Aktionsdaten in getrennten Etappen. | Auswahl der Quelle, Empfängerrechte, Reihenfolge, leere Werte und fehlende Aktion bewahren. Pro Gruppe Zusammenführung oder begründete Trennung. |
| P3 · [P27](https://chatgpt.com/space/page_d4478fb352ac8191b16491e9e9f4d077) | **Kartenfamilien aus P06.** Strategic Planning Group und Crash Everett sowie Mantis, Word on the Street und Spare Parts getrennt prüfen. | Nur die Bindung an tatsächlich gezogene oder gewählte Karten vergleichen. Pflichtfolge, Zielzone, private Auswahl, Abbruch und Rückgabe separat belegen. U35 und P21 anrechnen. |
| P3 · [P28](https://chatgpt.com/space/page_3b2ba6362e588191b65bbc78971bc33d) | **Restbefunde aus P13.** Nachweise für sieben damals ungeprüfte Hinweise und fünf Regelfragen aktualisieren. Zuerst Viacox bei unspielbarer Karte, Fortwiederverwendung, Wertung nach Fortsetzung und Run-Endpflichten bei Niederlage. | Je Kennung Fundstelle, spätere Gegenprobe, aktuell erreichbarer Spielablauf und offene Regelauslegung unterscheiden. Kein Codewechsel aufgrund künstlich veränderter Zustände. |
| P3 · [P29](https://chatgpt.com/space/page_9ae99504b800819196c4eaf1cbcee3e8) | **Änderungen seit P14.** Zuerst die 26 Pfade außerhalb von U29 bis U39 gegen die Nachweise der zuständigen Projekte prüfen. Nur die verbleibenden Lücken nach Fachbereich bündeln. | Pro Pfad den aktuellen Stand, vorhandene Abnahme und fehlende Aussage zu Regel, Sicht, Wiederaufnahme oder Replay nachweisen. Spätere Änderungen gesondert erfassen. |

Für die lokale Abnahme bleiben der aktuelle Worktree, die unveränderten
Strukturprüfungen und direkt betroffene Gegenproben maßgeblich. Eine
gezählte Suche oder gleiche Funktionskörper belegen für sich noch keinen
Zeitgewinn.

#### Lokale Abnahme von U40

Am 31.12.2026 auf `97b9b2ab5c` mit U39 und der aktuellen Chronik geprüft
und im Worktree als `b777bfef29` festgehalten. Beide Anhänge stimmen in
Größe und SHA-256. Der Patch über zwei Dateien ergibt auf `b7bebc6e68`
den von Dot angegebenen Git-Baum `9f92cec3bb`.

Beim [Korp-Zugstart](../../../packages/engine/src/game/engine-runtime-internal/turn-corp-start-runtime-resolvers.ts)
prüft `uniqueVirusCounterOwnerDefinitionId` weiterhin, ob es genau eine
passende Quelle gibt. Für die ermittelte ID liest die Engine die Regel
über [cardImplementationForDefinitionId](../../../packages/engine/src/card-implementations/registry.ts).
Der aktuelle Zählerstand und die Reihenfolge der Effekte bleiben beim
Aufrufer. Die lokale Zählung ergab pro Cascade-Aufruf jeweils 971
Eintragsprüfungen für die Eindeutigkeit. Die anschließende Suche über
212 Einträge entfällt. Ein Indexzugriff liefert dasselbe Objekt. Diese
Zahlen gelten für den geprüften Kartenbestand. Die Dauer des gesamten
Zugstarts wurde nicht gemessen.

Sechs gezielte Tests bestanden vor und nach der Änderung und erneut
ohne Messcode. Der [Vergleich mit Skivviss](../../../packages/engine/src/index-tests/originalset/per-card-followups.test.ts)
verwendet sieben vorbereitete Zähler- und Stapelstände. Cascade legt
zuerst die tatsächlich verfügbaren obersten F&E-Karten offen ins Archiv.
Skivviss erhöht den anschließenden Pflichtzug aus dem Restbestand.
Die drei Aktionen der Korp bleiben erhalten. Alle sieben Endhashes
stimmten mit Dots Bericht überein. Alle 14 vollständigen Spielersichten
stimmten im lokalen Vorher-Nachher-Vergleich überein. Replay und
Zufallszähler blieben stabil. Die unveränderten Strukturprüfungen
ergaben null relative Importzyklen und 276 Auswahlarten. Die gezielte
Typprüfung beider geänderten Dateien und ihrer Abhängigkeiten bestand.

#### Lokale Abnahme von P22 bis P24

Am 31.12.2026 bestanden auf `3547de92d2` alle 31 gezielten Prüfungen.
Die 26 Anlagen der drei Rückgaben stimmen mit den ausgewiesenen
SHA-256-Werten überein, ebenso die beiden eingebetteten Hilfsskripte
von P23. Die Git-Objekte der drei Inventare passen zur Analysebasis
`b7bebc6e68`. Die Gegenproben liefen im Arbeitsspeicher auf dem neueren
Stand mit U39, U40 und der aktuellen Chronik. Für die Webprüfung wurden
die lokalen Pakete direkt aufgelöst.

**P22 · Zahlung und Chronik.** Acht Prüfungen ergaben dieselben neun
Endhashes wie Dot. In allen drei Trace-Profilen bleibt die Antwort mit
Back Door to Netwatch bis zur Nutzung privat. Veraltete Angebote scheitern
vor der Angebotssuche. Die frische Fortsetzung prüft die Berechtigung einmal.
Bei Cascade bleiben beim Öffnen und bei der Finanzierung mit Chiba Bank Account
vier Klicks. Erst die Installation kostet vier Credits und einen Klick.
Direkte Zahlung, erforderliche und freiwillige Finanzierung enden jeweils
mit drei Klicks. Das Fenster bietet keinen Abbruch an.

Alle 60 Vergleiche der Zahlungsstufen in DE, EN und FR aus beiden Sichten
in beiden Detailgraden stimmen überein. Das serverseitig gerenderte
[Chronikpanel](../../../apps/web/features/chronicle/ChroniclePanel.tsx)
zeigt auch im Replay genau eine Aktionsmarke beim Abschluss.
RGE-04 S1-A ist für diesen Ablauf geklärt. Browserdarstellung und Undo
waren außerhalb der Prüfung. Kein weiterer Patch.

**P23 · Zwei gemeinsame Leser.** 18 Prüfungen mit temporären Exporten
der echten Funktionen in zehn Modulen bestätigten alle 18 Ergebniszeilen.
Sieben Leser greifen direkt auf den Instanzbestand zu. Acht lesen daraus
die gedruckte Definition. Fünf Module nutzen beides. Damit können
13 Funktionskörper entfallen. Der [strengere Leser](../../../packages/engine/src/game/state/card-server-lookup.ts)
verwirft auch geerbte Einträge. Das ist am künstlichen Grenzfall sichtbar.
Die aufgelöste Definition ergänzt bei Scaldan und Viral Pipeline im Format
`revised_constructed` den Untertyp `unique`. Beide Unterschiede bleiben
erhalten. Die Wertung benötigt weiterhin nur `cardInstances`.

**P24 · Statische Virusregeln.** Fünf Prüfungen mit 16 Zugriffslagen,
acht Budgetfällen, sechs gezielten Änderungen an Regelmetadaten und
Purge bestätigten alle 209 Messzeilen ohne Zeitangaben. Der Versuch
ersetzt die vollständige Registry bei den betroffenen Suchen durch eine
statische Vorauswahl. Er liest den Zählerbestand bei jedem Aufruf neu.

| Vorgang im Versuch | Geprüfte Einträge bisher | Mit Vorauswahl |
| --- | ---: | ---: |
| Zugriff, Angebot oder Budget je passendem Aufruf | 971 | 2 |
| Ausführung mit erneuter Prüfung | 1.942 | 4 |
| Drei öffentliche Zähler in beiden Sichten | 5.826 | 18 |
| Handlimit in beiden Sichten | 1.942 | 2 |

Nach Purge entfallen die Abfragen der Zählertexte in beiden Varianten.
Lokal sank der Median aus sechs Serien zu je 20 Angeboten von 0,513
auf 0,262 ms. Beide Varianten liefen mit einem Proxy. Bei der gesamten
Ausführung zeigten Dots und die lokale Messung unterschiedliche Tendenzen.
Der Zeitgewinn im Produktivbetrieb bleibt offen.

**P2-Umsetzungen bei Dot.** Am 31.12.2026 in dieser Reihenfolge auf
[GitHub-Stand f3b1b87369](https://github.com/LevelX2/NETGRID/commit/f3b1b8736905477a9048d08d86b5f4c1113a4c52)
mit U39 freigegeben. Die Engine unterscheidet sich vom lokalen Prüfstand
nur in den zwei U40-Dateien. [U41 und U42](#gemeinsame-lokale-abnahme-von-u41-und-u42)
und [U43](#lokale-abnahme-von-u43) sind auf lokalem `main`.

| Auftrag | Umfang und Prüfziel |
| --- | --- |
| [U41](https://chatgpt.com/space/page_77933eab2280819194c4a389a58b4d97) | G15 sowie G13 und G19 zusammenführen. Importreihenfolge, Diagnosezeitpunkt, Damage-Export, Sichtgrenzen und gedruckte Werte bewahren. |
| [U42](https://chatgpt.com/space/page_7432a7fd37b08191804c5db8a5e40a38) | Crumble und Garbage In beim Zugriff und beim Root-Budget vorauswählen. Auch die äußere Vorschau und den Folgezugriff nach dem Upgrade bis zur einmaligen Abbuchung am Runende prüfen. |
| [U43](https://chatgpt.com/space/page_80319451c5cc8191ac6db3e010450b2f) | Regelquellen für öffentliche Zählertexte und Gremlins-Handlimit vorauswählen. Beide vollständigen Sichten, verdeckte Vergleichsstellungen, fehlerhafte Metadaten und Purge prüfen. |

#### Gemeinsame lokale Abnahme von U41 und U42

Beide Patches sind am 31.12.2026 auf `c9240e722f` im Worktree als
`ca8f7e70f7` abgenommen. Die 21 verlinkten Anlagen stimmen in Größe
und SHA-256. Die Zielbäume auf `f3b1b87369` sind für U41 `90298bf74b`
und für U42 `6ddc34b6a3`. Die Patches betreffen getrennte Dateien.
Nach dem Abgleich aller 17 Git-Objekte wurden nur die drei neuen
Testabschnitte von U42 formatiert. Ihr übersetzter Code blieb gleich.

**U41 · Gemeinsame Kartenleser.** In zehn Modulen ersetzen zwei Funktionen
15 lokale Implementierungen aus G15, G13 und G19.
[mustInstanceFromRecord](../../../packages/engine/src/game/state/card-instance-reader.ts) liest die Instanz direkt aus dem übergebenen Bestand.
Der bisherige Export für Schaden verweist auf dieselbe Funktion.
[Die gedruckte Definition](../../../packages/engine/src/game/state/printed-card-definition.ts)
benötigt nur diesen Bestand und die Instanz-ID. Fehlt die Instanz,
scheitert die Abfrage vor der Suche im Katalog. Die Prüfung auf eigene
Objekteigenschaften und die Auflösung formatabhängiger Untertypen
bleiben beim [strengeren Leser](../../../packages/engine/src/game/state/card-server-lookup.ts).
Die Aufrufer bestimmen weiterhin Sichtrechte, Preise und Wertung.

30 lokale Prüfungen einschließlich fünf neuer [Lesertests](../../../packages/engine/src/game/state/printed-card-definition.test.ts)
und einer temporären Pflichtzugprobe bestanden. Für 203 native Übergänge
stimmten vor und nach beiden Patches die Häufigkeiten aller protokollierten
Ergebnisse mit Dots beiden Messreihen für U41 überein. Verglichen wurden
die Angebote und Sichten beider Seiten, Auswahl, Ereignisse,
Zufallsverlauf und Zustandswerte. Alle Replays erreichten den Endhash.

**U42 · Virusregeln beim Zugriff.** Die [Zugriffsaktionen](../../../packages/engine/src/game/access/access-actions.ts)
wählen beim Laden aus 971 Registry-Einträgen die beiden passenden
Regeln aus. Fort, Zone, Verbote, Eindeutigkeit, Schwelle und aktueller
Zählerbestand werden bei Bedarf geprüft. Fehlerhafte Regelangaben
werden erst beim betroffenen Zugriff gemeldet. Die Ausführung prüft
weiterhin zweimal und betrachtet dabei vier statt 1.942 Einträge.

13 gezielte Tests und eine zusätzliche Messprobe bestanden. In 64
Messphasen mit 76 Suchen sank die Zahl betrachteter Einträge von
73.796 auf 152 zuzüglich des einmaligen Aufbaus. Alle 16 Zugriffslagen
und die äußere [Back-Exit-Vorschau](../../../tests/maintenance-window/back-exit/engine.test.ts)
stimmten mit beiden Messreihen überein. Die äußere Vorschau selbst
führte in der geprüften Lage keine solche Suche aus. Die [Quellentests](../../../packages/engine/src/game/access/access-trash-counter-sources.test.ts)
belegen die Zählererzeugung durch erfolgreiche Runs und die getrennte
Abrechnung. Garbage In verbraucht auch bei Nutzung für Upgrade und
Stapel zusammen einmal zwei Zähler am Runende. Crumble verbraucht keine.
Dots Zeitspannen für den vollständigen Zugriff und die Ausführung
überlappen. Ein allgemeiner Zeitgewinn bleibt offen.

Die gezielte strikte Typprüfung der 17 Dateien samt Importen bestand.
Die unveränderten Strukturprüfungen ergaben bei 1.081 produktiven
Dateien null relative Importzyklen und 276 Auswahlarten.

#### Lokale Abnahme von U43

Am 31.12.2026 auf `8554266795` mit U41 und U42 geprüft, Commit
`d0a2a286a2`. Acht Anlagen, 19 Git-Objekte und der Zielbaum `5af90a4e9c`
auf Dots Basis stimmen. Der gemeinsame Instanzleser aus U41 bleibt erhalten.

Beim Laden wählen [Kartensicht](../../../packages/engine/src/game/view/card-view.ts)
und [Handlimit](../../../packages/engine/src/ability-engine/effective-values.ts)
je einmal aus 971 Einträgen die passenden Regeln aus. Zählerstand,
Sichtbarkeit und Wirkung werden weiter für die aktuelle Stellung ausgewertet.
Bei drei Markern in beiden Sichten sinkt die Zahl geprüfter Einträge für
die Texte von 5.826 auf 18 und für das Handlimit von 1.942 auf zwei.
Nach Purge entfallen die Textsuchen und das reguläre Handlimit gilt.

Alle 58 Messzeilen je Stand stimmen mit Dots Rückgabe überein. Beide
Spielersichten, verdeckte Vergleichsfälle, Diagnosen, Zustand, Zufall und
Replay blieben gleich. Acht gezielte Tests, die Messprobe und die strikte
Typprüfung der fünf Dateien mit Importen bestanden. Die Strukturprüfung
ergab null relative Importzyklen und 276 Auswahlarten. Dots Median für
zehn Sichtpaare sank bei drei Markern von 22,61 auf 21,82 ms und stieg
nach Purge von 3,96 auf 4,55 ms. Die Messbereiche überlappen jeweils.

#### Lokale Abnahme von P25

Am 31.12.2026 auf `9d69985f32` mit Meister Etappe 3 geprüft.
Alle 14 Anlagen stimmen mit den ausgewiesenen Prüfsummen überein.
Die 40 Git-Objekte passen zur Analysebasis `b7bebc6e68`. Seitdem
änderten sich unter diesen Pfaden der Korp-Planvertrag, die
Planlaufzeit und der Zustandshash. Die lokale Wiederholung mit
temporären Vitest-Proben bestätigte in allen 13 Vergleichspaaren
die Strukturzähler und die vollständigen Entscheidungsergebnisse.
Dazu gehören seitengerechte Eingaben, Angebote, Auswahl, Kosten,
Ereignisse, beide Zufallsjournale und Replay. Bei gleicher Version
blieben verdeckte Karten, geänderte Finanzierung und die getrennten
Folgen von Verstärken und Brechen korrekt voneinander isoliert.

**Entscheidungsrahmen.** Verglichen wurden dieselben vorbereiteten
Stellungen ohne Wiederverwendung und mit dem bestehenden
[Rahmen](../../../packages/engine/src/game/engine-fact-frame.ts).
Die Zeit reicht vom Aufbau der KI-Eingabe bis zur nativen Ausführung.
Lokale Mediane in Millisekunden aus sechs wechselnd angeordneten
Paaren je Stellung nach Aufwärmung, insgesamt 48 Paare.

| Stellung | Kurze Historie ohne / mit Rahmen | Lange Historie ohne / mit Rahmen |
| --- | ---: | ---: |
| Korp-Hauptphase | 242,72 / 149,77 | 210,18 / 148,16 |
| Runner-Hauptphase | 20,20 / 23,01 | 17,34 / 20,42 |
| ICE-Begegnung | 18,07 / 18,48 | 21,74 / 20,42 |
| Gebundene Finanzierung | 14,02 / 14,10 | 17,81 / 16,63 |

In der Korp-Hauptphase bleiben Rahmen und abgetrennte Historie erhalten.
Bei 69 Treffern sanken die Faktenberechnungen von 146 auf 64 und die
Aufrufe von `structuredClone` von 2.558 auf 1.159. Ein wiederverwendetes
Ergebnis spart auch nachgelagerte Abfragen. Aus Dots Rohdaten wurden
60 Zeitpaare und 144 Speicherpaare einschließlich Iris und Kontrollläufen
nachgerechnet. Die unmittelbare Heap-Zunahme der Korp lag bei kontrollierter
Speicherbereinigung im Median mit Rahmen bei rund 17 bis 18 MiB gegenüber
43 MiB ohne Rahmen. Die Messung erfasst keine Speicherspitzen.

**Zahlungsgrenze.** Die ursprüngliche Iris-Stellung hat keinen vorher
gebundenen KI-Plan. Alle drei reinen Engine-Vergleiche einschließlich
Replay bestanden lokal. Für die vollständige Entscheidung eröffnete
eine kontrollierte vorherige KI-Suche mit Temple Microcode Outlet das
Zahlungsfenster. Die KI setzte die Suche für einen Credit und einen Klick
fort. Chiba Bank Account stand als Alternative zur Wahl. Dots Probe
wechselte nach Aufbau der Eingabe von `hard` auf `normal`. Zwei lokale
Gegenproben mit durchgehend normalem Profil bestätigten Auswahl und
Endhashes. Die 11,7 Prozent aus P09 lassen sich auf diese vollständige
Zahlungsentscheidung nicht übertragen.

**Ausgangspunkt für U44 und U45.** In elf Runner-Vergleichen brachten
drei Berechnungen keinen Treffer. Hinzu kamen ein Snapshot, drei
Vergleiche und zwei Kopien. Ohne Rahmen war der Eingabeaufbau in 32 von
36 Paaren schneller. Beim getrennten Versuch mit expliziter Chronik
blieben 18 Eingaben und zehn vollständige Entscheidungen gleich.

#### Gemeinsame lokale Abnahme von U44 und U45

Beide Aufträge beruhen auf [b75dc91a8c](https://github.com/LevelX2/NETGRID/commit/b75dc91a8c7d66e1121774ac782132d47a998e2e).
Lokal am 31.12.2026 mit U43 auf `d0a2a286a2` geprüft. Die vier bzw.
acht Anhänge und je 24 Git-Objekte stimmen. Die beiden Optimierungen
betreffen unterschiedliche Lebensdauern. Regelfakten werden innerhalb
einer Eingabe geteilt, öffentliche Ereignisse über die Folgeentscheidungen
derselben Spielerseite im selben Simulationslauf.

**[U44](https://chatgpt.com/space/page_34b25a0dfd5c81918df066c5767040b7) · Rahmen beibehalten.**
Im einfachen Runner-Fall erzeugen zwei Abfragen beim
[Eingabeaufbau](../../../packages/ai/src/runtime/ai-decision-input.ts)
zwei Ergebnisse. Die dritte Abfrage der vollständigen Entscheidung
gehört zur erneuten Prüfung durch `applyAction`. In derselben Hauptphase
ohne Run, Trace oder offene Auswahl nutzt jedoch eine installierte
Agenda bereits ein Ergebnis mehrfach. Ohne eigenen Rahmen steigen die
Berechnungen für Agenda und Run-Maut jeweils von zwei auf drei, für die
Reserveauswahl von vier auf fünf. Eine Vorauswahl nach Timing oder
Auswahlstatus reicht daher nicht aus. Keine zweite Liste von Kartenregeln
in der KI einführen. Dot maß ohne Rahmen in 29 von 36 Paaren kürzere
Eingabezeiten, bei der gesamten Entscheidung nur in 20 Paaren.

Fünf lokale Proben bestätigten alle 33 gelieferten Messzeilen mit
20 vollständigen Entscheidungen einschließlich Zufallsjournalen und
Replay. Ein zusätzlicher Vergleich bestätigte den Treffer im äußeren
Rahmen bei ausgelassenem inneren Rahmen. Der künstliche Maut-Einstieg
ohne vorangegangenen KI-Plan belegt nur den Eingabeaufbau. Die Fortsetzung
scheitert reproduzierbar mit `window_origin_missing`. Zwei getrennte
[reguläre Maut-Fälle](../../../packages/ai/src/runtime/successful-run-tag-planning.native.test.ts)
mit vorheriger KI-Planung bestanden bis zum Replay.

**[U45](https://chatgpt.com/space/page_f59274ea36bc8191b414cadd51bb335f) · Chronik je Simulationslauf.**
Der [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts)
übergibt in `44dcc7f816` die [bestehende Chronik](../../../packages/ai/src/input-dto/chronicle.ts)
an den Eingabeaufbau. Der Zielbaum `2da8bdfe99` auf Dots Basis und alle
drei Dateiinhalte stimmen. Die Änderung bleibt lokal im Simulator.

Alle 46 Zeilen je Stand stimmen mit Dots Messdaten überein. Im echten
Sechs-Aktionen-Lauf sinken Projektionen und Bereinigungen jeweils von
21 auf sieben. Eingaben, Angebote, Pläne, Ausführung, Kosten, Ereignisse,
beide Zufallsjournale und Replay sind gleich. Die 45 kontrollierten
Vergleiche enthalten zehn vollständige Entscheidungen. Bei einem neuen
Ereignis genügt eine Projektion statt 3, 13, 27 oder 85. Wiederholungen
brauchen keine. Der Wechsel zwischen Verstärken und Brechen bei gleicher
Version erfordert alle 85. Die vollständige Historie bleibt erhalten,
der getrennte Ausschnitt enthält bei 79, 80 und 81 Ereignissen jeweils
79, 80 und 80 Einträge.

Beide Messproben je Stand und beide dauerhaften Tests bestanden.
Der [Simulationstest](../../../packages/ai/src/simulation/ai-game-simulator-chronicle.test.ts)
prüft auch Abbruch und getrennte Läufe mit gleicher Match-ID. Der
[Chroniktest](../../../packages/ai/src/deck-strategy-snapshot-validation.test.ts)
prüft beide Seiten, Rücksprung, Freigabe und Manipulationsversuche.
Die in der Cloud abgebrochene strikte Typprüfung der drei Dateien mit
Importen bestand lokal. In Dots 54 Zeitpaaren und 36 Speicherpaaren
stimmen die Ergebnisprüfsummen je Fall überein. Im langen Runner-Folgefall
band die aktive Chronik rund 57 KiB zusätzlich, nach Freigabe waren die
Werte ähnlich. Ein Zeitvorteil für ganze Entscheidungen ist nicht belegt.

#### Lokale Abnahme von P26

Am 31.12.2026 auf `2635f638ee` geprüft. Die fünf Anlagen, der Baum
`c20e4c477e` und alle zehn Git-Objekte passen zu Dots Basis `b7bebc6e68`.
Inzwischen änderten sich vier Dateien. Alle zehn Funktionskörper und die
Zahl ihrer direkten Aufrufe stimmen weiterhin. Die 21 künstlichen
Vergleichsfälle ergaben exakt Dots Ergebnisse. 13 gezielte Tests und
sechs lokale Zusatzprüfungen bestanden. Die Analyse bestätigt vier
gemeinsame Aufgaben. Die Umsetzung ist bei Dot beauftragt.

**Identitätswerte und Untertypen**

- **G12.** `identityModifierAmount` kann die vorgelagerte Kartendefinition
  entgegennehmen und nach Seite, Art und Dauer filtern. Nur passende
  ganzzahlige Beträge addieren. Der [Spielaufbau](../../../packages/engine/src/game/create-game.ts)
  liest gedruckte Werte, die [Laufzeit](../../../packages/engine/src/game/engine-runtime-internal/state-runtime-resolvers.ts)
  die formatabhängige Definition. Startcredits weiter einzeln buchen und
  je Modifikator belegen. Beide geladenen Identitäten haben keine
  Modifikatoren. Der Zusatztest mit künstlichen Einträgen bestätigte
  zwei getrennte Belege, das Speicherlimit und die Fehlergrenzen für
  negative Startcredits und ein negatives Speicherlimit.
- **G16.** Die [Regelausführung](../../../packages/engine/src/game/engine-runtime-internal/lookup-runtime-services.ts)
  und die [Kartensicht](../../../packages/engine/src/game/view/card-view.ts)
  können `effectiveSubtypesForCard` mit expliziter Definition teilen.
  Die Sichtprüfung bleibt vor der Projektion. Ein aktives kopiertes
  Profil behält Reihenfolge und Mehrfacheinträge. Sonst die wirksamen
  Untertypen normalisieren, deduplizieren und sortieren. Bei expliziter
  Definition ohne Instanz können beide lokalen Leser gedruckte Untertypen
  projizieren. Der [dritte Leser](../../../packages/engine/src/ability-engine/card-implementation-modifiers.ts)
  verlangt hier eine Instanz. Ihn und den exakten Vergleich G17 getrennt
  lassen. Variable ICE und House of Mirrors sind gezielt geprüft.

**Vorschauvergleich und optionale Aktionsdaten**

- **G22.** Nur den Vergleich der neu ermittelten mit der vorgelegten
  Vorschau teilen. Neben [Trace](../../../packages/engine/src/game/randomized-trace-bid-selection.ts)
  und [Zugplan](../../../packages/engine/src/game/randomized-turn-plan-selection.ts)
  eignet sich laut lokaler Zusatzprüfung auch die [ICE-Installation](../../../packages/engine/src/game/randomized-ice-install-selection.ts).
  Die drei `canonicalValue`-Funktionen ergaben für zwölf Werte identische
  Ergebnisse. Die ICE-Ausführung akzeptierte umgeordnete Objektschlüssel
  und wies vertauschte Aktionen vor dem Zufallszug ab. Neubindung,
  Kandidatenreihenfolge, Zufallsdomänen und StateHash unverändert lassen.
- **G24.** Vier `legalActionPayload` mit 29 Aufrufen in den Begegnungsmodulen
  können einen Helfer nutzen. Bei fehlender Aktion geschieht nichts.
  Sonst ein neues flaches Objekt bilden und vorhandene Felder gezielt
  überschreiben, auch mit `false`, `0` oder leerem Text. Die
  [öffentliche Ergänzung aus U25](../../../packages/engine/src/game/events/public-primitive-payload-patch.ts)
  verlangt eine Aktion und lehnt verschachtelte Werte vor dem Schreiben
  ab. Die Modulproben erfassen einzelne Zweige, darunter Deflector,
  Vacuum Link, Tutor, Viral-15 und beide Ergebnisse des Schadenswurfs.

**P2-Umsetzung bei Dot.** Beide Aufträge wurden am 31.12.2026
in dieser Reihenfolge auf [bfe66a968d](https://github.com/LevelX2/NETGRID/commit/bfe66a968d13963049fa71fd8e52d97e237ef3bb)
eingereiht. Der lokale Integrationsstand `73ed5b26ee` ergänzt nur die
P26-Dokumentation.

- [U46](https://chatgpt.com/space/page_f5514c6305e88191af05223b4fdde705) bündelt G22
  einschließlich der ICE-Installation und G24. Neubindung und öffentliche
  Quittungen bleiben getrennt.
- [U47](https://chatgpt.com/space/page_6befa83c40d08191957c2033ab7715f6) bündelt G12
  und G16. Definitionsquelle und Sichtrechte bleiben beim Aufrufer.
  Beide Teile sind [lokal abgenommen](#lokale-abnahme-von-u47).

An jedem geänderten Ablauf Angebote, Ausführung, Ereignisse und
gegebenenfalls Zufall und Replay vergleichen. Ziel ist weniger doppelte
Regellogik. Eine Laufzeitersparnis wurde nicht gemessen.

#### Lokale Abnahme von U46

**Mit Testkorrekturen (`5e1fdc3171`) auf lokalem `main` integriert.** Alle sieben
Anlagen, die beiden Teildiffs und alle 13 Zielobjekte stimmen mit der
Lieferung überein. Auf der Basis `bfe66a968d` ergibt sich der Zielbaum
`711cfce3d2`. Die neun Produktdateien blieben bei der Abnahme unverändert.
Fünf Funktionskopien und netto 38 Zeilen Produktcode entfallen.

- **G22.** [Der gemeinsame Vergleich](../../../packages/engine/src/game/randomized-selection-preview-equality.ts)
  ignoriert die Reihenfolge der Objektschlüssel. Die Reihenfolge von
  Kandidaten und anderen Arrays bleibt bindend. Trace, SecretGuess,
  Zugplanung und ICE-Installation prüfen das Angebot vor der Ziehung
  erneut. Bei allen vier Wahlen stimmten Zustand, Kosten, Quittung,
  Ereignisse und Replay-Hash mit `bb5cb44061` überein. Veraltete oder
  veränderte Angebote ließen beide Zufallsjournale unverändert.
- **G24.** [Die gemeinsame Ergänzung](../../../packages/engine/src/game/run/encounter-legal-action-payload.ts)
  lässt eine fehlende Aktion aus. Sonst entsteht eine neue flache Kopie,
  auch bei leerer Ergänzung. Neue Felder überschreiben alte einschließlich
  `false`, `0` und Leertext. Die Argumente aller 29 Aufrufe in vier
  Modulen sind identisch geblieben. Die öffentliche Prüfung aus U25
  bleibt separat.

**Nachweis.** 30 gezielte Tests bestanden. Bei Tutor, Viral-15, Deflector,
Vacuum Link und Spot Check stimmten in zwölf Abläufen die Ereignisse,
Zufallsjournale und alle 38 Replay-Schritte samt beiden Spielersichten
überein. Die offene Schadensprobe ist geklärt. Der
[Spot-Check-Test](../../../tests/maintenance-window/spot-check/engine.test.ts)
liest den Wurf aus `resolvedEffects`. Alle sechs Werte führen zum
erwarteten Gewinn von zwei Credits oder zu zwei Netzwerkschaden und
anschließend zum Run-Ende.

Die strikte lokale Prüfung fand zwei unvollständige Testaktionen
(`TS2352`). Die Tests verwenden nun vollständig typisierte Aktionen und
[eine gemeinsame Testhilfe](../../../packages/engine/src/test-fixtures/reorder-object-keys.test-support.ts)
für die Schlüsselreihenfolge. Alle 20 Fälle der vier geänderten
Testdateien bestanden erneut. Die 14 geänderten Dateien und ihre Importe
sind ohne Typdiagnose. Die Strukturprüfung meldet 1.083 Produktdateien
und keine Importzyklen.

#### Lokale Abnahme von U47

**Mit `474f761b72` auf lokalem `main`.** Der Code liegt in `ff3a25888c`. Die sieben Anlagen, die
Teildiffs und alle acht Zielobjekte stimmen mit der Lieferung überein.
Auf `bfe66a968d` ergibt sich der Zielbaum `f47cfee31a`. Beim lokalen
Einbau entfallen zusätzlich zwei reine Weiterleitungen. Der Spielaufbau
und die Kartenansicht rufen die gemeinsamen Funktionen direkt auf.
Beide Laufzeitschnittstellen bleiben erhalten.

- **G12.** [Die gemeinsame Summe](../../../packages/engine/src/game/state/identity-modifier-amount.ts)
  prüft Beträge erst nach der Auswahl nach Seite, Art und Dauer.
  Für das Speicherlimit gilt die gedruckte Identität, für den Basislink
  die formatabhängige Definition. Der Spielaufbau bucht Startcredits
  weiterhin einzeln und belegt jede Buchung mit ihrer `modifierId`.
  Der reguläre Spielaufbau und der Trace mit Access through Alpha
  stimmen mit der Basis überein. Künstliche Identitätsmodifikatoren
  decken getrennte Startbuchungen, negative Werte, Bruchteile,
  Speicherunterlauf und die Linkreduktion ab.
- **G16.** [Die gemeinsame Projektion](../../../packages/engine/src/game/state/effective-card-subtypes.ts)
  gibt ein aktives kopiertes ICE-Profil als eigenständige Liste in
  Originalreihenfolge einschließlich Mehrfacheinträgen zurück. Andernfalls
  werden die wirksamen Untertypen normalisiert, dedupliziert und sortiert.
  Die Kartenansicht entscheidet vorab über die Sichtbarkeit. Der dritte
  Leser mit seiner strengeren Instanzprüfung und G17 bleiben getrennt.

**Nachweis gegen `0c0f9ea837`.** Fünf Datensätze zu Identitäten und
13 zu Untertypen stimmten überein. 15 Trace-Schritte und 40 Schritte
mit variablen oder kopierten ICE ergaben dieselben Angebote und Sichten
beider Seiten, Ereignisse, Zufallsjournale und Replay-Hashes. Geprüft
wurden auch ausgeführte Breaks und verdeckte Zwillinge bei House of
Mirrors. 18 gezielte Tests bestanden. Ohne Messzusätze bestanden die
acht Identitätsfälle erneut sowie ein weiterer Basislink-Test.
Die strikte Typprüfung der acht Dateien und ihrer Importe blieb ohne
Diagnose. Die Strukturprüfung meldete 1.086 Produktdateien und keine
Importzyklen. Die Prüfung der Choice-Zugriffe bestand für 276 Arten.

#### Lokale Abnahme von P27

Am 31.12.2026 auf `73ed5b26ee` geprüft. Die vier Anhänge stimmen in Größe
und SHA-256. Alle 28 verzeichneten Git-Objekte passen zur Basis
`b7bebc6e68` und zum lokalen Stand. 27 gezielte Bestandstests und Dots
zwei temporäre Crash-Proben bestanden lokal. Die Proben starten in
kontrollierten Stellungen und führen die angebotenen Aktionen über die
Engine bis zum Replay aus.

**A1 · Ziehersatz.** Beide Karten ziehen bei einem positiven Ziehvorgang
eine zusätzliche Karte und binden die Pflichtwahl an wirklich gezogene
Instanzen. Der Abschluss bleibt getrennt.

- [Strategic Planning Group](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts)
  legt die Karten beiseite. Die Korp legt eine verdeckt unter F&E und
  nimmt den Rest ins HQ. Scheitert der zusätzliche Zug an leerem F&E,
  endet das Spiel ohne offene Transaktion.
- [Crash Everett](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts)
  bietet nur gezogene Karten an, die nach Steuern und Reaktionen noch
  auf der Hand sind. Der Runner legt eine verdeckt oben auf den Stack
  oder wirft sie offen auf den Heap. Bei einer einzigen Restkarte
  bestanden beide Möglichkeiten ohne Handzuwachs oder Spielende.
  Jack ’n’ Joe ergab vier gezogene Karten und acht Optionen. Eine ältere
  Handkarte wurde abgewiesen. Nach Rücklage blieben drei neue Karten.

**Lokale Zusatzprobe.** Bei Strategic Planning Group scheiterten die
Wahl einer älteren HQ-Karte und ein zweiter Abschluss ohne Zustandsänderung.
Das gültige Ergebnis entsprach dem Replay (`fnv1a:c59da4bc`). Eine
temporäre Zählung beim Auflösen der Wahl bestätigte zwei `Set`-Aufbauten
aus derselben Liste von zwei Instanzen. `resolveStrategicPlanningGroupDrawChoice`
gibt seit [U56](#gemeinsame-funktionen-aus-u55-und-u56) die Menge an
`completeStrategicPlanningGroupDraw` weiter. Eindeutigkeit, Ablageort
und Fehlerreihenfolge bleiben erhalten. Für die
beiden kurzen Zugehörigkeitsprüfungen allein lohnt sich derzeit kein
gemeinsamer Helfer über beide Karten hinweg.

**A2 · Private Suche.** Die drei Karten nutzen bereits dieselbe
[Zielprüfung](../../../packages/engine/src/game/hidden-zone/search-choice-resolvers.ts)
und [Übernahme auf die Hand](../../../packages/engine/src/game/hidden-zone/search-choice-move-intents.ts).
Die Auswahl wird am aktuellen Stack geprüft. Die Optimierung aus U35
und die Nachweise aus P21 bleiben gültig.

| Karte | Auswahl und Sicht | Folge |
| --- | --- | --- |
| Mantis, Fixer-at-Large | Eine Pflichtwahl, bei leerem Stack kein Angebot. Öffentlich bleibt nur die Zahl der Karten. | Mischen. |
| Word on the Street (RIP-R036) | Null bis drei Cyberpunk-Ressourcen, auch verschiedene Kopien desselben Titels. Nur entnommene Karten aufdecken. | Auch ohne Treffer oder bei Verzicht mischen. Die gleichnamige Korp-Karte CM-C013 ist eine andere Regel. |
| Spare Parts Catalogue | Null bis zwei Hardwarekarten mit verschiedenen Titeln. Ausgewählte Karten aufdecken. | Mischen, dann optional genau eine gefundene Instanz zu normalen Kosten ohne weitere Aktion [installieren](../../../packages/engine/src/game/install/runner-draw-install-state.ts). |

Die sieben Suchfälle bestätigen auch die Bindung nach einer
Unterstützungszahlung. Eine andere gleichnamige Handkarte und eine
veraltete Auswahl wurden abgewiesen. Kein weiterer gemeinsamer Suchablauf
erforderlich.

#### Lokale Abnahme von P28

Am 31.12.2026 auf `9e0b318667` geprüft. Sieben Anlagen, 56 Git-Objekte
auf `b7bebc6e68` und die zwölf offenen Kennungen aus dem P13-Verzeichnis
stimmen. Seitdem änderten sich unter diesen Pfaden die Projektseite,
der Korp-Zugbeginn und der Zustandshash. Die drei fehlgeschlagenen
Gegenproben sind reproduzierbar. 30 verschiedene Bestandsfälle und die
Journalprobe bestanden. Die drei Fehler wurden mit vorbereiteten
Stellungen und echten Engine-Abläufen nachgewiesen und mit
[U48 bis U50](#gemeinsame-lokale-abnahme-von-u48-bis-u50) korrigiert.

- RGE-01 S7-C. Bei zwei durch Scalper geschützten ICE brach
  `chooseAiAction` mit `runner_fort_ice_trash_replacement_quote_invalid`
  ab, obwohl die Engine korrekt null zulässige Ziele meldete.
- RGE-06 S2-A. Beim erneuten Anlegen von `r1` erbte das neue Fort
  jeweils zwei Pox- und Fait-Accompli-Zähler. Der alte Fehler war im
  Replay mit `fnv1a:6fa7b1e4` reproduzierbar.
- RGE-01 S2-C. Der Korp fehlte bei Viacox die Offenlegung der
  unbezahlbaren Karte. Die öffentliche Tischsicht blieb korrekt verdeckt.

**Weitere Einordnungen der sieben Hinweise**

- RGE-01 S1-B und RGE-06 S1-A sind durch die Bindung der Zusatzaktionen
  an Quelle, Profil, Seite, Menge und Zahlungszweck im geprüften Umfang
  behoben. RGE-02 S1-B ist am untersuchten regulären Serverausgang widerlegt.
- RGE-12 S4B-A betrifft die [mechanische Historie](../../../packages/engine/src/mechanics/recent-corp-agenda-score.ts).
  Nach zwei Insider-Trading-Auszahlungen bei vier Wertungspunkten bleibt
  das dritte Angebot gesperrt, auch bei nur einem angezeigten Ereignis.
  Entfernt man künstlich die Auszahlungen aus dem Journal, erscheint es
  bei gleichem StateHash erneut. Ohne Wertungsereignisse entfällt der
  Anspruch. Auf den gekürzten Kopien wurde keine Aktion ausgeführt.
  Bei Wiederaufnahme den nötigen Verlauf wiederherstellen. Kein Fehler
  im regulären Replay oder Undo nachgewiesen.

#### Fachentscheidungen zu P28

**Stand 31.12.2026 auf `325d8a99e7`.** Maßgeblich sind die aktuellen
[CardSpecs](../../source/README.md), das [Phasenmodell](../../source/NETGRID_MVP_0.1_Konsolidiertes_Konzept_geprueft.md#L626-L634)
und die [aktive Regelversion](../../../packages/shared/src/baselines.ts#L14)
[26.03](../../source/Null_Signal_Games_NETGRID_Comprehensive_Rules_v26.03.pdf).
Die historischen Errata ergänzen Kartendetails. Allgemeine Timingregeln
aus unterschiedlichen Editionen dürfen sich nicht vermischen.

**1 · RGE-01 S1-C · Edgerunner.** Die drei
[aufeinanderfolgenden Aktionen](../../../packages/cards/src/specs/originalset-v1/onr_v1_289_edgerunner-inc-temps.card-spec.ts)
beschränken die nächste Aktion auf eine Installation. Nach deren vollständigem
Abschluss gilt das normale Fenster nach 5.6.2 und 9.2.7. Die aktive Korp hat
zuerst Priorität. Beide Seiten dürfen ihre jeweils zulässigen Fähigkeiten
ohne Aktionskosten nutzen. Die Korp darf Assets und Upgrades rezzen und
wertungsreife Agenden werten. Kosten, Verbote und zusätzliche Zeitbedingungen
gelten weiter. Kein freier ICE-Rez, keine andere Klickaktion und kein
Eingriff in eine laufende Wahl. Die Restmenge bleibt dabei erhalten.
Nur alle drei ungenutzten Aktionen tragen die [Virusbereinigung](../../source/Netrunner%20Errata%201.70.md#L737-L740).
Die historische [Runner-Priorität](../../source/Netrunner%20Errata%201.70.md#L159-L169)
weicht für das gemeinsame Fenster von 9.2.7a ab.

**Mit U54 korrigiert.** Nach der Installation von 116 über 501 fehlte
der Rez bei zwei übrigen Installationen (Seed `p28-edgerunner`, Replay
vor der Korrektur `fnv1a:a3b12250`). Die [Einzelabfrage und die vollständige
Aktionsliste](../../../packages/engine/src/game/turn/corp-main-actions.ts)
geben den Rez jetzt im selben Fenster frei. Eine offene Auswahl hat Vorrang.
Die [Fensterregel](../../../packages/engine/src/mechanics/restricted-install-paid-window.ts)
bindet die Priorität an die laufende Installationsfolge.

**2 · RGE-01 S3-A · AI Board Member.** Jede fällige
[Kopie](../../../packages/cards/src/specs/proteus/onr_proteus_001_ai-board-member.card-spec.ts)
am Zugbeginn einzeln würfeln und unmittelbar annehmen oder ablehnen.
Alle Angebote vor der Pflichtziehung abschließen (5.6.1d–e, 9.2.8).
Erst im Aktionsfenster lässt sich die angenommene Zusatzaktion einsetzen.
Die [historische Einordnung der Pflichtziehung](../../source/Netrunner%20Errata%201.70.md#L271-L277)
als gleichzeitiger Zugbeginn-Effekt würde eine andere Reihenfolge erlauben.
Auch dann wäre das Aufteilen eines einzelnen Effekts unzulässig.

**Mit U53 korrigiert.** Vor der ersten Antwort konnte die Korp bereits
eine sechste Karte ins HQ ziehen. Während eines offenen Angebots liefern
die [legalen Aktionen](../../../packages/engine/src/game/legal-actions.ts)
jetzt nur Annahme und Verzicht für genau diese Kopie. Auch die automatische
Pflichtziehung wartet. Der [Zugbeginn](turn-runtime-architecture.md#fortsetzung-nach-einem-zugbeginn-angebot)
endet bei vollständig entfallener Ziehung mit der letzten Antwort.

**3 · RGE-05 S1-A · Zugplan.** Der [Controller-Vertrag](../ai/controller-contract.md#gewichtete-zugplanauswahl)
und die [Engine](../../../packages/engine/src/game/randomized-turn-plan-selection.ts)
bestätigen die gewichteten Alternativen und die aktuelle Ausführbarkeit
ihrer ersten Aktion ohne offene Ziele oder Wahl. Aktionskennung,
gebundene Variante, Seite, Match, Version und Zeitpunkt gelten weiterhin.
Vor der Ziehung alle Kandidaten erneut prüfen, bei Ausführung Kosten und
Ziel gemäß aktueller LegalAction validieren. Die Vorschau reserviert
weder Credits noch spätere Schritte. Ändert sich eine bewertungsrelevante
Zahlung, Zielbindung oder Finanzierungsquelle, muss die KI die betroffene
Linie vor Wiederverwendung neu bewerten. Gleiche Inhalte in einer Kopie
bleiben gleichwertig. Kein zusätzlicher Vergleich ganzer Zustände.
Die [fünf Auswahltests](../../../packages/engine/src/game/randomized-turn-plan-selection.test.ts)
belegen Ablehnung und Replay. Keine Fehlentscheidung nachgewiesen.

**4 · RGE-08 S2C-A · Handreserve.** Die [Ziehvorschau](../../../packages/engine/src/ability-engine/runner-draw-projection.ts)
garantiert den unmittelbaren Nettozuwachs aus dem Ziehen nach Pflichtablage.
Bei zwei gezogenen Karten und einer Pflichtablage wächst die Hand dadurch
um eine Karte. Wurde dafür ein Ereignis aus der Hand gespielt, ist die
Gesamtänderung null. Sichtbare Ziehkosten richten sich nach dem Bruttowert.
Für eine [Finanzierung vor dem Run](../../../packages/ai/src/runtime/runner-exact-funding-routes.ts)
zählt der sichere Mindestbestand bis zum Verbrauch. Eine unabhängige
offene Reaktion beendet die sichere Vorausschau, sobald sie diesen Bestand
verringern kann. Dann die Fortsetzung nur bedingt planen und nach Auflösung
[neu bewerten](../../../packages/ai/src/runtime/runner-reserve-hand-preparation.ts).
Keine verdeckten Informationen vorwegnehmen. Die neun gezielten Fälle zu
Handbestand, Ersatz, Stapelende und Ziehkosten bestanden. Kein belegter
Fehlzug durch eine unabhängige Reaktion. Diese Kombination bleibt ein
gezielter Testfall für die nächste Änderung an der Reserveberechnung.

**5a · RGE-09 S4A-A · Erzwungener Verlust.** Nach 1.10.3–4 trifft
[Priority Wreck](../../../packages/cards/src/specs/originalset-v1/onr_v1_105_priority-wreck.card-spec.ts)
nur den Pool. Gehostete Credits bleiben unberührt.
[Executive Boot Camp](../../../packages/cards/src/specs/proteus/onr_proteus_058_executive-boot-camp.card-spec.ts)
erhöht den Pool selbst. Die Quellen geben keine Reihenfolge innerhalb
dieses Guthabens vor. **NETGRID-Auslegung für die Korrektur** ist, zuerst
freies Guthaben und dann den im Pool enthaltenen Run-Anteil zu verlieren.
Das bewahrt die Wirkung kleiner Verluste und verhindert, dass ein Verlust
wie eine freiwillige Zahlung den Rückgabebetrag senkt, obwohl noch genug
freies Guthaben vorhanden war. Bei einer echten Zahlung bleibt die
[bestehende Reihenfolge](ability-contract-structure.md) erhalten.
Den Run-Rest bereits [beim Verlust](../../../packages/engine/src/ability-engine/credit-loss.ts)
um den über das freie Guthaben hinausgehenden Anteil mindern. Ein späterer
Gewinn füllt ihn nicht auf. Bei [Runende](../../../packages/engine/src/game/run/run-end-cleanup.ts)
nur diesen Rest zurückgeben und ausweisen.

**Ausgangsbefund vor U51.** `runAccess("p28-boot-wreck")`, Runner acht Credits,
Korp drei, 317 im Grip, 116 aktiv in `r1`, 491 inaktiv vor HQ. Auf HQ
laufen, bei Annäherung 116 nutzen, ICE nicht rezzen, Run fortsetzen und
in den übrigen Fenstern passen. Alle fünf Wege über je sieben Ereignisse
bestehen Zustandsprüfung und Replay. Der öffentliche Beleg weist auch
bei weniger als zwei verbleibenden Credits die volle Rückgabe aus.

| Runner zahlt | Korp verliert | Rückgabe vor U51 | Rückgabe mit U51 | Korp danach | Replay vor U51 |
| ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 1 | 2 | 2 | 2 | `fnv1a:6a608972` |
| 3 | 3 | 2 | 2 | 0 | `fnv1a:079a54c2` |
| 4 | 4 | 2 | 1 | 0 | `fnv1a:0d6c884b` |
| 5 | 5 | 2 | 0 | 0 | `fnv1a:bc2e3f00` |
| 6 | 5 | 2 | 0 | 0 | `fnv1a:001557b1` |

**5b · RGE-15 · Spielende.** Nach 1.7.1 und 1.7.2b beendet Flatline
die Partie sofort. Vorher abgewickelte Zahlungen bleiben bestehen.
Auch eine schon vorgemerkte, aber noch nicht ausgeführte Folge einer
anderen Quelle entfällt. Nach dem Sieg nur noch den Endzustand sichern,
keine weitere Abbuchung, kein Schaden, keine Auswahl. Das Verwerfen
eines Runs bei vorzeitigem Spielende startet keine Abrechnung.

**Ausgangsbefund vor U52.** Die [Schleife](../../../packages/engine/src/game/run/run-end-credit-repayment.ts)
stoppt nur weiteren Schaden. Zwei Gegenproben mit der
[Auto-Inject-Stellung](../../../tests/cards/celeritine-auto-inject/fixture.ts),
zwei installierten Kopien, null Startcredits und leerem Grip beim Schaden
bestätigen weitere Abbuchungen. Beim Archives-Run mit Booster sind seine
sechs Credits vor dem tödlichen Treffer bezahlt. Danach bucht die Engine
noch zweimal drei ab (Replay `fnv1a:057999b3`). Beim zweiten normalen
Archives-Run tötet die erste Kopie nach ihrer Zahlung. Die zweite bucht
noch drei ab (Replay `fnv1a:24c33436`). In dieser Auflösungsreihenfolge
müssen sechs bzw. drei Credits übrig bleiben. Beide Endzustände sind
reproduzierbar, ohne weitere legale Aktionen. Der Fehler betrifft den
Endstand und den Beleg, der Gewinner stimmt.

#### P2-Aufträge U51 bis U54

Die vier P2-Aufträge vom 31.12.2026 beziehen sich auf den
[GitHub-Stand `ea08b3ab21`](https://github.com/LevelX2/NETGRID/commit/ea08b3ab219f82905b674a5185eaf600dd0f6f07)
und die Gegenproben auf `325d8a99e7`. Stand am 01.01.2027

| Auftrag | Ergebnis und offene Prüfung |
| --- | --- |
| [U51 · Credit-Verlust](https://chatgpt.com/space/page_95d7ec576440819190a9f86b5b063051) | Auf lokalem `main` über `56796f0c47`. Alle fünf Belege aus 5a und die Nullzahlung stimmen. |
| [U52 · Spielende](https://chatgpt.com/space/page_5029d5a2e0c88191ab8489269ffd1b96) | Auf lokalem `main` über `d731c80e00`. Nach Flatline bleiben in den beiden Fällen aus 5b sechs bzw. drei Credits. |
| [U53 · AI Board Member](https://chatgpt.com/space/page_0af3061fa8f881918989db98513d95d9) | Auf lokalem `main` über `d567c78797`. Die Korp entscheidet über beide Kopien vor der Pflichtziehung. Automatik und KI verwenden die aktuellen Angebote. |
| [U54 · Edgerunner](https://chatgpt.com/space/page_822d7b5459c4819180616ef24c92111f) | Lokal abgenommen in `4b1bdcfe48`. Die fünf ursprünglichen KI-Fälle bestehen auf dem gemeinsamen Stand. |

**U54 · Abnahme auf `b2cdd9329a`.** Die 24 Pfade des Teilpatches und die
zehn Pfade der KI-Nacharbeit ergeben denselben Zielbaum `2edd67fca2` wie
der Gesamtpatch. Der neuere Import in `apply-action.ts` und die
U53-Reihenfolge in `legal-actions.ts` bleiben erhalten. Auf dem Teilstand
scheiterten lokal alle fünf Originalproben mit `missing_plan_module_coverage`.
Mit der KI-Anbindung bestehen sie für beide Seiten. Nur ein erzwungener
Pass läuft über die Regelauflösung. Bei Alternativen gilt der
[Planvertrag](../ai/planning-architecture.md#17-endturn-vertrag).

Die Engine spart im Fenster die Berechnung regulärer Hauptaktionen und
die zweite Filterung der Angebote. Runner-Fähigkeiten nutzen denselben
Aufbau wie im regulären Zug. Die KI prüft die Ablehnungen anhand der
aktuellen Angebote und nutzt den vorhandenen Cache. Lokal bestanden 131 gezielte
Tests, davon 37 Engine-Fälle einschließlich U53, 92 KI-Fälle und zwei
Chronikfälle. Die fünf Originalproben sind separat gezählt.
Die Prüfung umfasst Priorität, Kosten, Wertung mit Folgeauswahl, Restmenge,
verdeckte F&E-Karten, beide Spielersichten, Chronik in DE, EN und FR sowie
Replay und StateHash. Gezielte Typ- und Strukturprüfungen, KI-Verträge,
Paketgrenzen und Sprachkataloge bestanden.

**U53 · Lokale Abnahme auf `8825aa4d00`.** Alle drei Anlagen, acht Pfade
und der Zielbaum `5429bd371b` stimmen mit Dots Manifest überein. Vor dem
Fix gelang die verfrühte Ziehung im nativen Test. Danach bestanden 28
Engine-, drei KI- und ein Chronikfall in DE, EN und FR aus beiden Sichten.
Geprüft sind alle vier Antwortfolgen, getrennte Bindungen, ungültige und
veraltete Antworten, Wiederaufnahme nach Tag-Vermeidung, Ziehersatz,
leeres F&E, Zufallsjournal und Replay. Bei vertauschten verdeckten F&E-Karten
bleiben beide Sichten und Aktionsangebote vor der Ziehung gleich.

Annahme und Verzicht teilen sich lokal die Fortsetzung im Korp-Zugbeginn.
Beide Antworten schließen auch eine übersprungene Ziehung korrekt ab.
Die KI-Tests verwenden das Deck der Engine-Teststellung und den korrigierten
Zeitpunkt. Die KI-Strategie bleibt unverändert. Gezielte Typprüfungen,
Engine-Struktur, ChoiceSource und Paketgrenzen bestanden.

**Gemeinsame Abnahme von U51 und U52.** Alle sechs Anlagen und beide
Zielbäume geprüft. Auf `77510a938b` scheiterten vor der Korrektur sechs
von zehn neuen Engine-Fällen zu U51, alle acht zu U52 und alle sieben
neuen Chronikfälle. Mit beiden Änderungen bestanden 74 gezielte Engine-
und 19 Chronikfälle einschließlich beider Spielersichten in DE, EN und FR.

- **U51.** Der [Verlust](../../../packages/engine/src/ability-engine/credit-loss.ts)
  mindert den Run-Anteil erst nach Verbrauch des freien Guthabens. Spätere
  Gewinne erhöhen die Rückgabe nicht. Freiwillige Rez-Zahlungen, gehostete
  Credits und Erstattung des tatsächlichen Verlusts wurden getrennt geprüft.
  Die Runner-Sicht bleibt bei zwei unterschiedlichen verdeckten HQ-Karten
  gleich. Die Chronik ergänzt die bestehende Liste um Beträge und Quelle.
- **U52.** Die [Abrechnung](../../../packages/engine/src/game/run/run-end-credit-repayment.ts)
  belegt noch die Zahlung, die zum tödlichen Treffer führte. Spätere
  Verpflichtungen entfallen. Bei vorherigem Spielende startet sie gar nicht.
  Auch der vorgemerkte Gewinn für Tokyo-Chiba entfällt. Der Korp behält fünf
  Credits. Endstände, Belege, fehlende Folgeangebote und Replays stimmen.

Die gezielten Typprüfungen einschließlich der Web-Sprachdeklarationen,
Paketgrenzen, Engine-Struktur, ChoiceSource und i18n bestanden.
**Credit-Prüfung.** Auf `b2cdd9329a` meldete die
[Prüfung](../../../scripts/check-engine-credit-gain-boundary.mjs) fälschlich
die Testvorbereitung in `test-fixtures/cumulative-tag-avoidance-fixture.ts`.
Seit `c8bcfb5afb` überspringt sie beim Durchlaufen des Quellbaums genau
Verzeichnisse namens `test-fixtures` auf jeder Ebene. Das Gate besteht.
Drei absichtlich unzulässige Buchungen im isolierten Gegenversuch wurden
erkannt, auch unter `test-fixtures-more`.

Für Zugplan und Handreserve genügen die bestehenden Verträge mit den
oben beschriebenen Prüfgrenzen.

#### Gemeinsame lokale Abnahme von U48 bis U50

Am 31.12.2026 alle 15 Anlagen samt Prüfsummen und Zielbäumen gegen
[Dots Ausgangsstand](https://github.com/LevelX2/NETGRID/commit/9e0b3186676c319054655e8b63f7120321504d63)
geprüft. Auf `474f761b72` scheiterten zunächst vier, vier und sechs
Gegenproben. Nach der Umsetzung bestanden **54 gezielte Fälle**.
Die strikte Typprüfung der betroffenen Dateien und die Prüfungen für
KI-Struktur, Engine-Struktur, Choices und Übersetzungen bestanden.

**[U48](https://chatgpt.com/space/page_09881817d7488191b125ad6ab5a7de8d) · Demolition Run · `ac44093968` · 16 Fälle.**
Die [KI](../../../packages/ai/src/run-target/payoffs.ts) bewertet die
[zulässigen Abrissziele](../../../packages/engine/src/game/turn/runner-fort-ice-trash-quote.ts)
der Engine. Ihre Anzahl darf zwischen null und der Zahl sichtbarer
gerezzter ICE liegen. Mit Scalper Mattison bleibt die Aktionswahl
möglich und der Abrissertrag bei null. Ohne Schutz verschwinden beide
ICE. Beide Runs erzeugen drei Tags. Eine Teilmenge rechtfertigt keinen
Vorteil für einen vollständig freien Weg. Nur tatsächlich anfallende
ICE-Kosten fließen ein. Zwölf Demolition-Run- und vier Remote-Detonator-
Fälle decken auch die Bindung an Quelle und Version ab.

**[U49](https://chatgpt.com/space/page_ea1398b0635c8191b75baf6cc8e7da54) · Fortkollaps · `7f91178632` · neun Fälle.**
[Beim tatsächlichen Kollaps](../../../packages/engine/src/game/state/zone-mutation.ts)
verfallen die fortgebundenen Zähler von
[Pox](../../source/Netrunner%20Errata%201.70.md#L2207-L2213),
[Fait Accompli](../../source/Netrunner%20Errata%201.70.md#L1865-L1871)
und Spy gemeinsam. Die Bereinigung lässt durch Run, Zielbindung oder
Austausch erhaltene Forts sowie zentrale Forts und Virusvorräte unberührt.
Die [Partie mit Seed `v1919-fait-remote-counter`](../../../packages/engine/src/index-tests/mechanics/agenda-global-random.test.ts)
belegt über 13 Schritte die Wiederverwendung von `r1`. Agenda 588 hat
wieder Schwierigkeit drei statt vier. Zusätzliche ICE-Kosten entfallen.

**[U50](https://chatgpt.com/space/page_d2737bd853448191b31912f749450884) · Bargain with Viacox · `1029eb4a85` · 29 Fälle.**
Bei Wurf sechs sehen beide Spielseiten die gewählte Karte gemäß
[Errata](../../source/Netrunner%20Errata%201.70.md#L1569-L1578).
Die Engine bindet die Definition bei der Effektnummerierung an das
Ereignis. Die konkrete Karteninstanz bleibt privat. Bei Seed
`pro017-viacox-6-1` bleibt die unbezahlbare Hardware 356 nach einem
verbrauchten Klick in der Hand. Eine nachfolgende verdeckte Installation
bleibt verdeckt. Gleichnamige Kopien werden getrennt geprüft.

Die gelieferte Wiederverbindungsprobe nutzte das vollständige Journal.
Die [zusätzliche Serverprobe](../../../apps/server/src/viacox-reveal.test.ts)
zeigte, dass der reguläre SQLite-Verbindungsaufbau ohne dieses Journal
beiden Seiten die Offenlegung entzog. Der [SQLite-Adapter](../../../apps/server/src/storage-sqlite.ts)
liest für betroffene Ereignisse im Fenster der letzten 80 Einträge nur
die privaten Belege beider Seiten per Primärschlüssel in derselben
Lesetransaktion. Revision und Ereignisbindung müssen stimmen.

19 Engine-, sieben Server- und drei Chronikfälle in DE, EN und FR
bestanden. Für beide Seiten stimmten Live-Chronik und `reconnectMatch`
überein. Teilnehmer-Replays enthalten die Auswahl. Öffentliche Ansichten
und Downloads enthalten weder den Beleg noch die physische Kartenkennung.
Der öffentliche Export verweigert die lokale Analyseperspektive.
Siehe [Sichtrechte](hidden-information-architecture.md) und
[Persistenz](../maintenance/action-persistence-contract.md).

#### Lokale Abnahme von P29

Am 31.12.2026 auf `9e0b318667` geprüft. Die sechs Anlagen enthalten
unter anderem die [26 Einzelbewertungen](https://chatgpt.com/space/page_9ae99504b800819196c4eaf1cbcee3e8)
mit Nachweisen und Grenzen. Für alle 26 vorgegebenen Pfade stimmen die
letzten Änderungscommits und Git-Objekte der Auftragsbasis. Zwölf stehen
schon im ursprünglichen P14-Verzeichnis mit 325 Pfaden. Fünf davon hatten
sich bis zum lokalen P14-Stand `4352d1cfbd` geändert.

Gegenüber diesem Stand änderten sich auf `b7bebc6e68` 84 Engine-Pfade,
auf `2f4c072f6e` einschließlich U39 insgesamt 90. Auf `9e0b318667`
sind es 114 (86 geändert, 28 neu). P29 betrifft die vereinbarten 26.
Davon sind 18 unverändert. Sechs änderten sich mit [Scope-Exposure](../localization/chronik-rework/Messung.md)
in `e027159e50`, der Ereignisaufbau mit U41 in `ca8f7e70f7` und die
[Korp-Risikoprojektion](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
mit Meister in `dc5882c21e`.

**Alle 65 ausgewählten Tests bestanden auf dem aktuellen Stand.**

- **Aufdeckung und Fortwahl, neun Pfade.** Die tatsächliche Reihenfolge
  der gewählten Ziele, Sichtrechte, leere Auswahl, Quellenbindung,
  Wiederaufnahme und Replay sind in den 51 gemeinsamen Fällen zu
  Aufdeckung und Mystery Box enthalten.
- **Stack und Installation, 15 Pfade.** Geprüft sind die öffentliche
  Vorlage, verdeckte Restkarten, Bestätigung, Installation oder
  Leerfall, Schutz vor Trash, Speicherwahl und einmalige Abrechnung.
  Eine zusätzliche lokale Probe über [nummerierte Angebote](../../../packages/engine/src/game/apply-action.ts)
  bestätigt die Korp-Prüfung und die Installation durch den Runner.
  Je vier beschädigte Bindungen und die erneute Verwendung alter Angebote
  wurden abgelehnt. Beide gültigen Übergänge stimmen bei öffentlichem
  Ergebnis, Zufall und Zustandshash mit dem direkten Weg überein.
  Replay `fnv1a:0aa337e2`. Nur [Mystery Box](../../../packages/cards/src/specs/originalset-v1/onr_v1_043_mystery-box.card-spec.ts)
  nutzt das Profil im aktuellen Bestand und aktiviert es während eines
  Runs. Die Weiterleitung beim Ausspielen ist nur statisch belegt.
- **Run und Korp, zwei Pfade.** Elf weitere Engine-Fälle betreffen
  Mystery Box, Rez-Fenster, Smarteye und Risikoprojektion. Die drei
  [Meister-Vergleiche](../../../packages/ai/src/simulation/meister-mixed-hq.native.test.ts)
  bestanden mit 90 Sekunden Testgrenze. Nach tatsächlichem Klickgewinn
  bleibt die kostenlose Wertung nach dem fünften Schritt an ihre Variante
  gebunden. Der Plan setzt weder unbekannte Nachzüge noch ungesicherten
  Schutz voraus.

P29 ergibt keinen zusätzlichen Korrekturauftrag. Die Abnahme gilt für
die aufgeführten Pfade und Fälle. Die bestehenden Nachweise zur
Darstellung bleiben separat.

### Was die Dot-Aufträge abdecken

Der Abgleich im Space bestätigt alle 22 Verweise in RGE-23 und die
Zuordnung aller 1.637 ursprünglichen Pfade. Jeder Fachauftrag verlangt
je Pfad den Aufrufer, einen Gegenfall und ein Ergebnis. Alle fragen nach
Typgrenzen, Abhängigkeiten, doppelter Logik,
Wartbarkeit, Laufzeit, Speicher und Testlücken. Für Karten verlangen sie
eine zweite Anwendung oder einen zulässigen Parameter und einen Fall, der
abweicht. Zusätzlich prüfen sie Spielbarkeit, Sichtschutz, Fehlerausgaben,
Zufall, Wiedereinstieg und Replay. Die Prüfungen erfolgen anhand
des Quelltexts. Bei konkreten Fragen sind gezielte Einzeltests möglich.
Eine Laufzeitmessung gehört nicht automatisch zu jeder Rückgabe.

| Projektziel | Schwerpunkt der Aufträge | Was über die Einzelprüfung hinaus zu klären ist |
| --- | --- | --- |
| Abläufe vereinfachen | RGE-01/02, 08 und 10–16 verfolgen Kosten, Auswahl, Unterbrechung und Rückkehr. | Welche Schritte teilen mehrere Einstiege? Wo muss eine abweichende Reihenfolge bleiben? |
| Doppelte Ausführung vermeiden | [RGE-05](https://chatgpt.com/space/page_a4e98c0a8830819191bc3525c6f670c7) untersucht Kopien und wiederholte Abfragen. [RGE-17](https://chatgpt.com/space/page_1fe7b482b7d48191ba75e0981673f888) und [RGE-18](https://chatgpt.com/space/page_72818661fdfc8191aadcaf64eb63cb32) vergleichen Vorschauen mit der nächsten echten Aktion. | Aufrufe je Entscheidung zählen. Notwendige Neuprüfung nach einer Änderung von erneutem Lesen desselben Zustands trennen. |
| Hilfsfunktionen und Zuständigkeiten klären | RGE-06 bis 09 und [RGE-19](https://chatgpt.com/space/page_dd226e4d9f6c81918cbb9722b7b39a8e) prüfen Zustandsänderungen, Kartenparameter, Berechnungen und Abhängigkeiten. | Wo wird dieselbe Fachentscheidung an mehreren Stellen gepflegt? Welche bestehende Funktion kann sie übernehmen? |
| Einheitliches Verhalten sichern | RGE-03/04 prüfen Spielersichten und Chronik. [RGE-20](https://chatgpt.com/space/page_096b4f3b1df88191b281d3a275e5aecd), [RGE-21](https://chatgpt.com/space/page_96f3823d917081918643742d383014b0) und [RGE-22](https://chatgpt.com/space/page_6745b8f4d2388191b20a92ee0538c48e) prüfen Testaufbau, Aussagekraft und Wechselwirkungen über Sets hinweg. | Dieselbe Entscheidung von der CardSpec bis zur sichtbaren Folge mit mindestens zwei Aufrufwegen und einem abweichenden Fall vergleichen. |

[RGE-23](https://chatgpt.com/space/page_d50ee2d5a9188191a214b6bb874e7bdc)
enthält auch für fehlerfreie Abläufe eine eigene, priorisierte
Liste der Verbesserungen. Gleiche oder fachlich vereinbare Funktionen
sollen einen vorhandenen Baustein oder die kleinste gemeinsame Funktion
mit wenigen notwendigen Parametern verwenden. Pro Vorschlag zwei
Verwendungen und einen abweichenden Gegenfall belegen. Wo eine gemeinsame
Funktion viele Kartenschalter bräuchte, die abweichenden Regeln bei den
Aufrufern belassen.

Je Kandidat festhalten, was entfällt, welche Stelle die Regel übernimmt,
welche Unterschiede bleiben, wie groß Aufwand und Abhängigkeiten sind und
welche Gegenprobe die Entscheidung absichert. **Zusammenführen**,
**getrennt lassen** und **erst messen** sind gleichwertige Ergebnisse.
Kopierte Implementierungen, wiederholte Ausführung auf demselben Zustand
und notwendige Neuprüfung getrennt ausweisen. Zeitersparnis braucht
vergleichbare Messungen. Bereits übernommene Änderungen nur einmal zählen.

### Weitere Prüfaufträge für Dot

Am 30.12.2026 wurden alle vier P2-Prüfungen auf Basis von
[fb1e49caee](https://github.com/LevelX2/NETGRID/commit/fb1e49caee68898ddaa8b6804a86c3fa64e6c67b)
lokal abgenommen. Die 13 Anlagen stimmen in Größe und SHA-256. Die
Gegenproben zu P02 bis P04 liefen auf `ee09b7132b` jeweils mit und ohne
Versuchsänderung im Speicher. Keine dieser Varianten ist produktiv.
Zeitangaben stammen aus Dots Messreihen für einzelne Vorschauen.

**[RGE-P01](https://chatgpt.com/space/page_8fefffddc1808191a1af1205d811ed13) · Gutschriften.**
Corporate War meldete zwölf erhaltene Credits, obwohl bei vollständiger
Umleitung null in den Pool und 24 auf Investment Firm gingen. Auch
Corporate Retreat und Encryption Breakthrough veröffentlichten den
angeforderten Betrag zu früh. Die Konten waren korrekt. Bei direkter
Anrechnung auf eine offene Schuld meldete Corporate War ebenfalls den
Bruttobetrag. Die Korrektur `0bfdec854a` bindet die Agenda an den
[gemeinsamen Buchungsauftrag](../../../packages/engine/src/game/corp/scored-agenda/score-credit-gain.ts).
Solange die Verteilung offen ist, gibt es weder eine gemeldete Gutschrift
noch einen abgeschlossenen Gewinneffekt. Nach Abschluss zählt der
tatsächliche Zugang zum Pool, auch wenn er null beträgt.

Die [native Chronikprüfung](../../../apps/web/features/chronicle/model/scored-agenda-credit-gain.native.test.ts)
umfasst zusätzlich The Next Big Contract als Gutschrift je Agendapunkt.
21 Fälle prüfen Sofortzahlung, keine, teilweise und vollständige
Umleitung, Schwelle und Schulden samt Replay. Verdecktes ICE bleibt bei
Verzicht und bei Teilaufdeckung in der Runner-Sicht unbekannt.
Beide Sichten zeigen die Quelle und die Verteilung in DE, EN und FR.
Mit 26 bestehenden Enginefällen und einer weiteren Chronikprüfung
bestanden 48 verschiedene Fälle. Die strikte Typprüfung mit vier
Einstiegen blieb ohne Diagnose.

| Prüfung | Lokaler Befund | Weiteres Vorgehen |
| --- | --- | --- |
| [RGE-P02](https://chatgpt.com/space/page_6a87cba8a59c8191a1af1205d811ed13) · Runner-Zugbeginn | Je neun Fälle mit identischen Ergebnissen. Ein verdeckter Lars Dali erreicht die Reihenfolgeprüfung nicht. Zwei Mateo sind zulässig. Die Wahl der Reihenfolge von Lars und Mateo bleibt wirksam. | Den Runner-Filter bei der nächsten Änderung vereinheitlichen. Die Korp-Bedingungen bleiben eigenständig. |
| [RGE-P03](https://chatgpt.com/space/page_99b96495ccd08191ac70b81c557d5ebc) · Fortgesetzte Ziehzahlung | Je fünf Fälle. Alle 44 Messabschnitte und sieben nativen Belege stimmen überein. Pro gebundener Fortsetzung entfallen je eine Zustands- und Aktionskopie. | [Isolierte Kopie weiterverwenden](#optimierungsplan-für-runner-vorschauen). Bei null und drei Steuerquellen sank die Zeit der direkten Vorschau um rund 39–56 %. |
| [RGE-P04](https://chatgpt.com/space/page_e02fc0c367e4819181c91658000e74d1) · Selbstschaden | Je sieben Fälle. Mit Shield und Crash Cart sinken die Durchläufe ab dem Ausgangszustand von zehn auf einen und die Antwortübergänge von 18 auf neun. Die vollständigen Ergebnisse und Zufallszweige bleiben gleich. | [Gemeinsame Antwortfolgen](#weitere-doppelabfragen-in-vorschauen) bis zur Verzweigung einmal ausführen. Rund 24 % weniger Zeit bei kostenlosem Schutz und 27 % im Mehrfachfall. |

P03 verwendete den oberen der beiden mittleren Werte aus zehn Blöcken
und meldete 28–56 %. Mit dem Mittel der beiden mittleren Werte wie bei
P04 ergeben die vier Rohreihen rund 45, 39, 56 und 47 %. Eine Aussage
über die Laufzeit ganzer Partien ist daraus nicht möglich.

**P2-Umsetzungen bei Dot.** Beide Aufträge verwenden getrennte Patches
auf [42e8619f39](https://github.com/LevelX2/NETGRID/commit/42e8619f396d62668b92415ca8e448d71d915288).

### Lokale Abnahme der Ziehzahlung

[RGE-U19](https://chatgpt.com/space/page_dd6e3511204c8191814d051e0aaa34f8)
setzt P03 in `706fbe1d43` um. Die
[Prüfung der Bindung](../../../packages/engine/src/game/view/runner-draw-tax-quote.ts)
bestimmt den Preis der aktuell zulässigen Fortsetzung. Nur dann schließt
die [Vorschau](../../../packages/engine/src/ability-engine/runner-draw-tax-quote.ts)
das Kostenfenster auf einer privaten Kopie von Zustand und Aktion.
Der gemeinsame Zahlungsschritt verwendet beide Kopien weiter. Pro
gebundener Vorschau sinkt die Zahl der Kopien jeweils von zwei auf eine.
Ohne Bankfenster bleibt es bei je einer. Fenster und Zahlung werden
bei der Fortsetzung genau einmal verarbeitet.

Am 30.12.2026 stimmten alle sieben Anlagen in Größe und SHA-256.
Der Produktpatch ergab auf der GitHub-Basis den angegebenen Git-Baum.
Auf `5be2bad7db` waren die betroffenen Pfade unverändert. Lokal kam nur
die Projektformatierung hinzu. In beiden Varianten stimmten alle 44
Messabschnitte samt Zählern und Ergebnis- oder Fehlerwerten sowie sieben
native Belege mit der jeweiligen Rückgabe überein. Angebote, Folgen,
Spielersichten, Ereignisse, Zufallsfolge und Replay blieben gleich.

Zehn gezielte Fälle bestanden. Die [neuen Gegenproben](../../../packages/engine/src/game/view/runner-draw-tax-quote.native.test.ts)
prüfen unter anderem die unveränderten Eingaben, falsche und veraltete
Bindungen, fehlendes Geld sowie den Abwurf vor späteren Einnahmen.
Die strikte Typprüfung der fünf Einstiege und ihrer Abhängigkeiten
ergab keine Diagnose. Die Messhilfen liefen nur im Testprozess.

| City-Surveillance-Quellen | Ereignisse | Median vorher in ms | Median nachher in ms |
| ---: | ---: | ---: | ---: |
| 0 | 5 | 0,1006 | 0,0462 |
| 0 | 40 | 0,1077 | 0,0499 |
| 3 | 5 | 0,1264 | 0,0634 |
| 3 | 40 | 0,1368 | 0,0509 |

Die lokale Zeitmessung unter Node 24.22.3 umfasst je Variante 300
Aufwärmaufrufe und zehn Blöcke mit je 200 Aufrufen in wechselnder
Reihenfolge. Die 50 bis 63 % weniger Zeit gelten für die direkte
gebundene Vorschau in diesen vier Stellungen.

### Lokale Abnahme der Selbstschadensvorschau

[RGE-U20](https://chatgpt.com/space/page_152ffc79f5fc819181c20b57eb197c4d)
setzt P04 in `b1027470b9` um. Die
[Vorschau](../../../packages/engine/src/game/view/runner-self-damage-economy-quote.ts)
führt die gemeinsame Folge bis zur Schutzwahl einmal aus. Alle Antworten
desselben Fensters verwenden dasselbe Angebot. Der
[Projektor](../../../packages/engine/src/game/apply-action.ts)
kopiert Zustand und Aktion für jede Antwort. Das nächste Fenster ermittelt
sein eigenes Angebot. Für die
[möglichen Zufallsverläufe](../../../packages/engine/src/game/view/known-access-damage-outcomes.ts)
beginnt die Ausführung jeweils neu. Die spätere Auszahlung kann keinen
vorherigen Schutz finanzieren. Eine nicht unterstützte Ersatzwahl bleibt
ausdrücklich unvollständig.

Am 30.12.2026 stimmten Größe und SHA-256 aller sieben Anlagen. Der Patch
ergab auf `42e8619f39` den angegebenen Git-Baum. Die betroffenen Pfade
waren auf `ea4a29bd4a` unverändert. Die lokalen Messungen mit und ohne
Patch bestätigten sieben Vergleiche und sechs native Belege einschließlich
beider Spielersichten, Ereignissen, Zufallsfolge und Replay. Mit Shield und
Crash Cart hat die Stichprobe weiterhin sechs Antwortwege. Sie benötigt
einen statt zehn Starts, neun statt 18 Antwortübergänge und vier statt
18 Angebotsabfragen. Für die gesonderte Auswertung aller Zufallszweige
blieben die sechs Starts und 14 Antwortübergänge unverändert.

| Schutz | Median vorher in ms | Median nachher in ms |
| --- | ---: | ---: |
| Ohne Schutz | 1,400 | 1,295 |
| Shield | 6,864 | 5,176 |
| Crash Cart | 3,666 | 3,136 |
| Beide | 19,330 | 12,492 |

Lokale Einzelvorschauen unter Node 24.22.3 mit je 30 Aufwärmaufrufen
und zehn Blöcken zu je 30 Aufrufen in wechselnder Reihenfolge.
Ohne Schutz entfällt kein Schritt. Aus dem Zeitunterschied in diesem
Fall lässt sich kein verlässlicher Vorteil ableiten. Die Messhilfen
liefen nur im Testprozess.

Der Produktionscode wurde lokal nur formatiert. Die
[neuen Gegenproben](../../../packages/engine/src/game/view/runner-self-damage-economy-prefix.native.test.ts)
verwenden die Metadaten der angebotenen Schutzoption und die gemeinsame
Testhilfe `applyChoice`. So prüfen sie Quelle und Betrag unabhängig von
der Zuordnung im Vorschaucode. Alle 15 gezielten Fälle bestanden.
Die strikte Typprüfung der drei Einstiege und ihrer Abhängigkeiten blieb
ohne Diagnose.

### Prüfserie P05 bis P14

Am 30.12.2026 wurden zehn Prüfaufträge in der
[Dot-Auftragsliste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
als **BEREIT** eingereiht. P05 bis P10 und P13 hatten P2, P11, P12
und P14 hatten P3. Alle zehn Rückgaben sind lokal ausgewertet.
Die Auftragsseiten führen den aktuellen Bearbeitungsstand. Die Erteilung
umfasst Analyse und gezielte Gegenproben. Über produktive Änderungen wird
nach der lokalen Abnahme entschieden.

| Auftrag | Priorität | Was die Rückgabe belegen muss |
| --- | --- | --- |
| [RGE-P05](https://chatgpt.com/space/page_ff6ef598cd0081919eee63d758823e04) | P2 | 26 Gruppen bewerten und gemeinsame Funktionen mit Gegenfällen begründen. |
| [RGE-P06](https://chatgpt.com/space/page_332d0ef575688191b83f7fc425345356) | P2 | Karten mit demselben Regelschritt bei abweichendem Code und wenigen Parametern zuordnen. |
| [RGE-P07](https://chatgpt.com/space/page_dc762273b3f881918db9ee937ba008c6) | P2 | Doppelte Berechnungen von Stärke, Subtypen und Modifikatoren je Zustand messen. |
| [RGE-P08](https://chatgpt.com/space/page_d26de19e2dbc819195695a9dd5906df5) | P2 | Kartensuchen bei Cockroach, Incubator sowie im Rig und in Forts zählen. |
| [RGE-P09](https://chatgpt.com/space/page_bd2f31bfcba08191879b15c837d7a779) | P2 | Kopien, Simulationen, Zeit und Speicher je vollständiger Entscheidung vergleichen. |
| [RGE-P10](https://chatgpt.com/space/page_71d554bbd25c8191bc24914bb1a46f84) | P2 | Angebot, Vorschau und Ausführung auf gemeinsame Berechnungen und notwendige Neuprüfungen prüfen. |
| [RGE-P11](https://chatgpt.com/space/page_47a1b04dd5b08191a6f112ef5ce716dd) | P3 | Verbraucher ungenutzter Parameter, mehrfacher Übergaben und paralleler Schnittstellen ermitteln. |
| [RGE-P12](https://chatgpt.com/space/page_9987f39a807c8191862de53c5a32d61b) | P3 | Verbleibende Testhilfen für Aufbau, Auswahl und Replay nach ihrer Aussagekraft gruppieren. |
| [RGE-P13](https://chatgpt.com/space/page_9568b836478c8191a8c391f457931f13) | P2 | Offene MEDIUM- und LOW-Hinweise mit Gegenproben und späteren Abnahmen abgleichen. |
| [RGE-P14](https://chatgpt.com/space/page_85165ce452d481919f185862b35f51cb) | P3 | Geänderte und neue Pfade mit Objektkennungen und Einzelnachweisen je Fachpaket prüfen. |

#### Prüfbasis und lokale Abnahme

Grundlage der Prüfserie ist der
[GitHub-Stand 42e8619f39](https://github.com/LevelX2/NETGRID/commit/42e8619f396d62668b92415ca8e448d71d915288).
Der lokale Vergleichsstand `2d432f69e9` enthält zusätzlich die
Gutschriftenkorrektur P01 sowie U17 und U18. Bei der Abnahme zuerst
die betroffenen Dateifassungen abgleichen. Bereits erledigte Befunde nur
einmal zählen. Die lokalen Abnahmen von U19 und U20 beim Abgleich
späterer Vorschauänderungen berücksichtigen.

#### P05 und die Umsetzungen U21 bis U25

Die [Prüfung P05](https://chatgpt.com/space/page_ff6ef598cd0081919eee63d758823e04)
ist am 30.12.2026 auf `e8a61d18ee` lokal abgenommen. Größe und SHA-256
aller drei Anlagen stimmen mit der Rückgabe überein. Das Inventar ließ
sich auf `42e8619f39` bytegenau reproduzieren. Die G-Nummern beziehen
sich durchgehend auf die formatierten Gruppen dieses Inventars.

Das [bisherige Verfahren](#wo-sich-gemeinsame-funktionen-lohnen-können)
findet lokal in 991 produktiven Dateien mit 5.072 benannten Deklarationen
15 exakte Gruppen mit 34 Funktionen. Ein zweiter Durchgang gibt die Körper
vor dem Vergleich mit `ts.createPrinter({ removeComments: true })` und
`printNode(ts.EmitHint.Unspecified, body, source)` aus. Ab 120 Zeichen
und über mindestens zwei Dateien ergeben sich 26 Gruppen mit 68 Funktionen
in 45 Dateien. Die 15 exakten Gruppen sind darin enthalten. Auf der
GitHub-Basis sind es 16 bzw. 27 Gruppen. Dort kommt noch G09 mit
`appendScoreCreditEffect` hinzu. P01 hat diese Doppelung lokal beseitigt.

Für alle 26 Gruppen stimmen Funktionen, Pfade und formatierte Körper mit
dem Bericht überein. Nach Prüfung von Aufrufern, Signaturen und äußeren
Bindungen sind **15 Gruppen für die Umsetzung bestätigt**. Isolierte
Gegenproben für alle 35 Funktionen bestanden. Sie verwendeten die lokalen
Funktionskörper und kontrollierte Eingaben für Registry und Kartenauflösung.
Die nativen Vergleiche vor und nach dem Umbau gehören zur jeweiligen
Umsetzung. Bis zu 20 Körperkopien könnten entfallen. Die Zahl sagt nichts
über die Laufzeit aus.

Die fünf P2-Aufträge wurden als **BEREIT** eingereiht. Jeder verlangt einen
eigenständig anwendbaren Patch auf derselben GitHub-Basis.

| Auftrag | Gruppen | Funktionen | Umfang |
| --- | --- | ---: | --- |
| [RGE-U21](https://chatgpt.com/space/page_c756fd4e51748191ba0d2de2d801a765) | G01, G18 | 4 | Untertypen und installierte Hardware gemeinsam abfragen |
| [RGE-U22](https://chatgpt.com/space/page_ac3d42d28904819185ab2078883adbae) | G06, G14 | 4 | Sonderzonen und Mulligan beim Spielaufbau vereinheitlichen |
| [RGE-U23](https://chatgpt.com/space/page_1f5ad84ae48481919d253a27b78dcd36) | G02, G03, G21 | 7 | Aktionskosten und zusätzliche ICE-Rez-Kosten gemeinsam lesen |
| [RGE-U24](https://chatgpt.com/space/page_10def8cfa46c819192dee849574992a1) | G04, G23, G25, G27 | 8 | Run-Fenster, ICE-Zugehörigkeit und Zugriffszone bündeln |
| [RGE-U25](https://chatgpt.com/space/page_96a7071f94cc8191a7be4dd1e232bbb8) | G07, G08, G10, G11 | 12 | Aktionsbindungen und öffentliche Folgedaten vereinheitlichen |

**Weitere Zusammenführungen.** [P23](#lokale-abnahme-von-p22-bis-p24)
bestätigt G13, G15 und G19. [U41](#gemeinsame-lokale-abnahme-von-u41-und-u42)
setzt die Zusammenführung um. [P26](#lokale-abnahme-von-p26) bestätigt G12 und G16 für
Identitätswerte und wirksame Untertypen, G22 für die Gleichheit von
Vorschauen und G24 für optionale Aktionsdaten. [U46](#lokale-abnahme-von-u46)
setzt G22 und G24 um, [U47](#lokale-abnahme-von-u47) G12 und G16.

**Getrennt bleiben** G05 und G20 wegen der unterschiedlichen Zuständigkeiten
für Sicht und Fortsetzung sowie G26 für die unabhängige Zustandsdiagnose.
Bei G17 normalisiert die [Regelausführung](../../../packages/engine/src/game/engine-runtime-internal/lookup-runtime-services.ts)
Untertypen, die [Kartenansicht](../../../packages/engine/src/game/view/card-view.ts)
vergleicht sie exakt. Eine Regelabweichung ist damit nicht belegt.
Diese vier Gruppen umfassen acht Funktionen.

#### Lokale Abnahme von U21 und U22

Am 31.12.2026 auf Grundlage von `4fa8f317fc` geprüft. Die 18 Anlagen
stimmen in Größe und SHA-256. Beide Patches ergeben auf `42e8619f39`
die gemeldeten Git-Bäume. Für vier der 15 bestätigten Gruppen bleiben
vier statt acht Funktionskörper. U23 bis U25 decken die elf übrigen Gruppen ab.

- **U21** (`7ed6cc8ad2`) nutzt im [Lookup](../../../packages/engine/src/game/engine-runtime-internal/lookup-runtime-services.ts)
  dieselbe Untertypnormalisierung und Prüfung wie die Modifikatoren.
  [runnerHasTrodeSet](../../../packages/engine/src/game/run/trode-set.ts)
  erkennt installierte AP-Hardware an der deklarierten Fähigkeit.
  Eine bereits aktive Schutzwirkung bleibt unabhängig davon. Die Gegenprobe
  mit Cortical Scanner kostet ohne Hardware zwei, mit Hardware fünf Credits.
  Bei zwei Kopien endet der Nachweis erst mit dem letzten Abgang.
- **U22** (`1e4a7831ef`) nutzt [ensureSpecialZones](../../../packages/engine/src/game/state/zone-mutation.ts)
  auch für Spielbrettaktionen. Vorhandene Arrays und Reihenfolgen bleiben
  erhalten. Dot lieferte G06. Für G14 hat Codex lokal die beiden identischen
  Erzeuger der [Mulligan-Auswahl](../../../packages/engine/src/game/choices/setup-mulligan-choice.ts)
  vereinigt. Beim Start gilt die aktuelle Zustandsversion für den Runner.
  Die Korp-Fortsetzung übergibt die nächste Version. Die Wahl ist nur für
  die handelnde Seite sichtbar. Ziehen und Mischen bleiben getrennt.

Vor und nach der Umstellung bestanden dieselben 24 gezielten Tests in zehn
Dateien. Darunter sind echte Sonderzonenwechsel und alle vier Kombinationen
aus Behalten und Mulligan für Runner und Korp. Die Prüfung umfasst beide
Sichten, veraltete Anfragen, Zufallsjournal und Replay mit Endhash.
Ein ergänzender Vergleich ergab zwölf identische Prüfsummen für die
Auswahl und beide Sichten je Schritt sowie für Ereignisse, Zufallsfolge
und Endhash je Verlauf. Veraltete Wahlkennungen wurden abgelehnt.
Die strikte TypeScript-Prüfung mit 19 Einstiegsdateien und ihren
Abhängigkeiten ergab keine Diagnose.

#### Lokale Abnahme von U23

U23 ist am 31.12.2026 mit `dcd2d41007` im Worktree auf Basis von
`fd8e6b7395` abgenommen. Damit sind sieben der 15 bestätigten P05-Gruppen
umgesetzt. Die übrigen acht Gruppen gehören zu U24 und U25.

- **G02 und G03.** [sumIntegerActionCost](../../../packages/engine/src/game/payment/cost-quote.ts)
  summiert ganzzahlige Klicks oder Credits je Position. Die beiden
  typisierten Zugänge bleiben erhalten. Fünf bisherige Summierungen und
  eine weitere Creditsumme im Laufzeitmodul nutzen dieselbe Berechnung.
  Eine fehlende Komponente trägt nichts bei. Die Kostenliste selbst
  bleibt erforderlich. Die Chronik weist bei der Runner-Installation
  den tatsächlich eingesetzten Klick aus.
- **G21.** [corp-rez-cost.ts](../../../packages/engine/src/game/payment/corp-rez-cost.ts)
  liest die zusätzlichen ICE-Kosten in der deklarierten Reihenfolge.
  Nach dem Dot-Patch waren auch die Folgefunktionen für die Summe der
  öffentlichen Agendapunkte identisch. Deshalb nutzt die
  [Rez-Ausführung](../../../packages/engine/src/game/rez/rez-card.ts)
  direkt `selfRezAgendaPointCostForIce`. Die Kostenliste bleibt modulintern.
  Auswahl, Deckungsprüfung und Abbuchung bleiben getrennt.

Die sieben Anlagen stimmen in Größe und SHA-256. Der Patch ergibt auf
`42e8619f39` den gemeldeten Zielbaum. Die neueren Ereignisdaten zur
Stapelprüfung bleiben erhalten. 16 gezielte Tests vor dem Umbau, 21 mit
Dots Lösung und 22 mit der lokalen Ergänzung bestanden. Die neue Gegenprobe
prüft Glacier, gewöhnliches ICE und eine kontrollierte Nicht-ICE-Definition
mit derselben Kennung wie Glacier. Die fünf Replay-Hashes für Installation,
Entfernen einer Fort-Sperre, Fort-Passage und zwei ICE-Rez-Aktionen stimmen
mit Dots Vorher- und Nachherprotokoll überein. Strikte TypeScript-Prüfung mit 13 Einstiegen
ohne Diagnose. Die Laufzeit wurde hier nicht gemessen.

#### Gemeinsame Abnahme von U24 und U25

Auf `ecc6771a26` ließen sich die sieben Anlagen je Auftrag und die beiden
Zielbäume auf Dots Basis `42e8619f39` bestätigen. Mit U24 und U25 sind
alle 15 zur Umsetzung ausgewählten P05-Gruppen im Arbeitsbranch umgesetzt.
Die sieben bedingten und vier getrennt zu haltenden Gruppen bleiben
außerhalb dieser Abnahme.

- **U24** (`89ff58ab7a`) nutzt [accessQueueZone](../../../packages/engine/src/game/access/access-queue-zone.ts)
  auch für Zugriffsaktionen. Ein Run auf HQ kann weiterhin zum Zugriff auf
  F&E führen. Die [physische ICE-Zuordnung](../../../packages/engine/src/mechanics/effective-ice-run-subroutines.ts)
  bleibt von einer vorübergehenden Begegnung unterscheidbar.
  [Interventionen](../../../packages/engine/src/mechanics/run-encounter-intervention-kind.ts)
  und [Fort-Fenster](../../../packages/engine/src/mechanics/fort-run-window-implementation.ts)
  verwenden die vom Aufrufer ermittelte Definition. Timing und Finanzierung
  werden weiterhin vor Ort geprüft. Die Kostensumme aus U23 blieb erhalten.
- **U25** (`dc85517431`) bündelt die [Aktionsbindungen von Agenden](../../../packages/engine/src/game/corp/scored-agenda/scored-agenda-flow-host.ts)
  und die [Prüfung öffentlicher Folgedaten](../../../packages/engine/src/game/events/public-primitive-payload-patch.ts)
  vor der Änderung. Codex hat G08 für die drei Installations- und Rez-Folgen
  lokal ergänzt. [requireInstallRezPlayerAction](../../../packages/engine/src/game/corp/scored-agenda/scored-agenda-sequence-host.ts)
  behält die eigene Diagnose bei. Eine fehlende Spieleraktion ändert weder
  die Auswahl noch die gebundene Aktion. Ziel, Berechtigung und Bezahlung
  prüft weiterhin die jeweilige Fortsetzung.

55 gezielte Enginefälle vor und 70 nach dem Umbau bestanden. Darunter sind
umgeleiteter Zugriff, Smarteye, Speed Trap, Zweckbindung der Fortkosten,
Security Purge, Data Fort Reclamation und Priority Requisition mit Scrap
Eater. Die vier durch P01 geänderten Dateien wurden mit der Dot-Basis abgeglichen.
Die 21 Chronikfälle für tatsächliche Gutschriften, umgeleitete Einnahmen
und Teilaufdeckung bestanden erneut. Die strikte TypeScript-Prüfung mit
42 Einstiegen blieb ohne Diagnose.

#### Auswertung von P06 bis P10 und P13

Die 38 Anlagen wurden auf Größe und SHA-256 geprüft. Alle Pfadangaben mit
Git-Objektkennung in den sechs Quellenlisten stimmen mit `42e8619f39`
überein. P06 bis P10 und P13 enthalten in dieser Reihenfolge 92, 35, 26, 26, 47 und 23
verschiedene Pfade. Gegenüber dieser Basis haben sich insbesondere Suche,
Ziehzahlung, Selbstschadensvorschau, Aktions- und Ereignisaufbau sowie die
Agenda-Gutschrift geändert. Für die neuen Aufträge stimmen die sieben
zentralen Quelldateien mit dem erreichbaren
[GitHub-Stand 6391c4b440](https://github.com/LevelX2/NETGRID/commit/6391c4b44001044970b60d5ee1118ce02d8df523)
überein. Die [lokale Abnahme der drei Umsetzungen](#lokale-abnahme-von-u26-bis-u28)
ergänzt die folgenden Messungen und Entscheidungen.

| Auftrag | Befund vor dem Umbau | Abnahmekriterien |
| --- | --- | --- |
| [U26](https://chatgpt.com/space/page_a270e3b37ca88191819c039099c162ef) aus P07 | Die Stärkeberechnung erstellt dieselbe Beitragsliste für jedes Ziel neu. | Erst Begegnungsangebot, dann beide Spielersichten prüfen. Pro unverändertem Zustand, ICE, Empfänger und Geltungsbereich nur eine benötigte Liste bilden. |
| [U27](https://chatgpt.com/space/page_d7951bfefd908191a94758567b3e9af4) aus P08 und P06 B3 | Incubator durchsucht bei positivem Bestand die Registry zweimal. Cockroach hat einen ähnlichen Leser für den Korp-Bestand. | Gemeinsame Regelzuordnung mit getrennten Eindeutigkeitsprüfungen. Bestand aktuell lesen, Nullpfad, Schwelle, Würfel und Fehlerzeitpunkt erhalten. |
| [U28](https://chatgpt.com/space/page_7d76f34d578c8191899c87ac8fc4096b) aus P06 B6 | Microtech Backup Drive berechnet MU-Verbrauch und Kosten gültiger Programme neben den gemeinsamen Lesern. | [Vorhandene Leser](../../../packages/engine/src/mechanics/runner-program-memory-state.ts) nutzen, soweit die Bedeutung gleich ist. Unterschiede bei fehlenden Kosten, Untertypnormalisierung, Unterlauf und Freigabe gezielt prüfen. |

**P06.** Acht der zwölf Familien nutzen bereits gemeinsame Funktionen.
Für B6 stimmen beide Leser bei den kontrollierten Hostvarianten mit allen
Programm- und Hardwaredefinitionen sowie den gedruckten und expliziten
Programmkosten 0, 1 und 2 überein. Beide nativen Microtech-Fälle bestehen.
[P27](#lokale-abnahme-von-p27) schließt A1 und A2 ab. Die Ziehfolgen
bleiben getrennt. Die drei Suchkarten nutzen bereits gemeinsame Funktionen.

**P07.** Alle 48 Paare der Messung haben gleiche Ergebnisprüfsummen.
Beim skalaren Leser wurden mit drei und vier Programmen drei bzw. vier
Listen im Begegnungsangebot und acht bzw. zehn in der Runner-Sicht gezählt.
Die Versuchsvariante benötigt dafür im Angebot eine und in der Sicht zwei
Listen für `all` und `encounter`. Die vollständigen Aufrufe einschließlich
unabhängiger Berechnungen sind unter U26 ausgewiesen. Nachgerechnet ergeben sich bei vier Programmen
in der Begegnung 34,069 gegenüber 8,311 ms je 1.000 Durchläufe der
Beitragsrechnung. Das ist keine Messung der gesamten Sicht. Auch bei
gleicher Version ändern abweichende Verschleißmarker das Ergebnis.
Ausführung, Verstärkung, Abgang und Ende der Begegnung erfordern neue Werte.

**P08.** Dot verglich für null, einen und vier Zähler einen isolierten
Versuch mit der Referenz. Bei null bleibt es bei 971 Einträgen, bei positivem
Bestand ist das Ziel 971 statt 1.942. Lokal sind im positiven Startpfad
beide Suchen zu je 971 Einträgen belegt. Die drei nativen Fälle für
Incubator, den HQ-Abwurf durch Cockroach und Purge bestehen. U27 prüft auch die
abweichenden Würfelparameter und die tatsächliche Abwurffolge. Aus den
Suchzeiten allein lässt sich kein Vorteil für die gesamte Abwurffolge ableiten. Für Suchen im Rig und in Forts ist keine weitere doppelte Ausführung
derselben Abfrage innerhalb einer Entscheidung belegt.

**P09.** Die sechs Zeitreihen stimmen mit den Ergebnisprüfsummen der
Strukturmessung überein. Der bestehende Entscheidungsrahmen reduziert
Neuberechnungen in Hauptphase und Zahlung von neun auf drei, in der
Begegnung von 27 auf neun. Die Anzahl der Zustandskopien bleibt gleich.
Die nachgerechneten Mediane sinken für kurze und lange Begegnungsverläufe
um 18,9 und 17,8 Prozent. Bei langer Zahlung steigt der Median um 11,7
Prozent. Den Rahmen nur bei belegtem Nutzen erweitern. Speichergrößen
sind Schätzungen. [P25](#lokale-abnahme-von-p25) ergänzt den Vergleich mit
verdeckten Karten bei gleicher Version und vollständigen KI-Entscheidungen.

**P10.** Die neun Endhashes im öffentlichen Replay-Protokoll stimmen mit
dem Bericht überein. Für die geprüften Installationen, Rez-Kosten und
zweckgebundenen Zahlungen ist kein widersprüchlicher Preis belegt.
Die gemeinsame Kostenrechnung und die unabhängige erneute Prüfung bleiben.
[P22](#lokale-abnahme-von-p22-bis-p24) bestätigt die private Trace-Reaktion,
die unterbrochene Zahlung, beide Spielersichten und die Ablehnung
veralteter externer Aktionen für die geprüften Abläufe.

**P13.** 19 Kennungen ergeben 18 Ursachen. Die Gutschrift aus RGE-08
S2B-A und RGE-12 S1-A zählt einmal. Die 367 Textvorkommen, davon 202
mit Pfad, und 19 unnummerierte Hinweise sind keine zusätzlichen Fehlerzahlen.

| Einordnung | Kennungen und nächste Prüfung |
| --- | --- |
| Sechs korrigiert | P01 für beide Gutschrifthinweise, RGE-13 S1-A und RGE-17 S2-A sind auf `main` bestätigt. RGE-04 S1-A (tatsächlicher Klickverbrauch) und RGE-06 S1-B (Diagnose für sichere Ganzzahlen) sind im Quelltext bestätigt. [P22](#lokale-abnahme-von-p22-bis-p24) bestätigt für Chiba und Cascade auch den durchgehenden Ereignisnachweis. |
| Fünf [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) | RGE-01 S1-C und S3-A für freie Reaktionen bzw. Ziehreihenfolge, RGE-05 S1-A für den Umfang des Zugplans, RGE-08 S2C-A für die garantierte Reserve und RGE-09 S4A-A für die Reihenfolge von Niederlage und Run-Endpflichten. |
| Sieben in [P28](#lokale-abnahme-von-p28) geprüfte Hinweise | RGE-01 S1-B und RGE-06 S1-A behoben. RGE-02 S1-B am geprüften Ausgang widerlegt. RGE-12 S4B-A setzt ein vollständiges mechanisches Journal voraus. RGE-01 S2-C und S7-C sowie RGE-06 S2-A sind mit U48 bis U50 behoben. |
| Ein Wartungshinweis | RGE-02 S1-A bei der nächsten Erweiterung der typisierten Aktionsverteilung prüfen. Keine aktuelle Lücke belegt. |

#### Lokale Abnahme von U26 bis U28

Am 31.12.2026 aufbauend auf U24 und U25 geprüft. Größe und SHA-256
der 37 Anlagen und die drei Zielbäume auf der Auftragsbasis stimmen.
Der Gesamtdiff für U26 enthält A und B jeweils einmal. Die 19 ursprünglich ausgewählten Fälle
bestanden vor und nach dem Umbau. Mit den
zusätzlichen Gegenproben bestanden 33 Tests in zehn Dateien. Die strikte
TypeScript-Prüfung mit 20 Einstiegen blieb ohne Diagnose.

**U26** (`bf1a09cb85`) bildet die [Stärkebeiträge](../../../packages/engine/src/ability-engine/icebreaker-strength-modifiers.ts)
erst beim ersten benötigten Ziel. Die Liste gilt innerhalb eines
Begegnungsangebots oder einer Rig-Projektion pro Zustand, ICE, Empfänger
und Geltungsbereich. Die Ausführung, abgeleitete Stellungen und getrennte
Vorschauen lesen ihre eigenen Werte. Die beiden Geltungsbereiche `all`
und `encounter` bleiben getrennt.

| Programme im Rig | Gesamtes Runner-Angebot | Gesamte Runner-Sicht | Gesamte Korp-Sicht |
| ---: | ---: | ---: | ---: |
| 0 | 0 → 0 | 3 → 3 | 0 → 0 |
| 1 | 1 → 1 | 5 → 5 | 1 → 1 |
| 3 | 4 → 2 | 13 → 9 | 9 → 7 |
| 4 | 5 → 2 | 15 → 10 | 9 → 7 |

Lokal gezählt wurde jeder tatsächliche Listenaufbau in den vollständigen
Aufrufen. Alle zwölf Ergebnisprüfsummen blieben gleich. P07 zählte nur
die vom skalaren Leser ausgelösten Berechnungen. Im Angebot mit drei
oder vier Programmen sinkt dieser Teil auf einen Aufbau. Ein unabhängiger
Aufbau bleibt. Dots 55 Vergleiche für A und 89 für B stimmen jeweils
abseits der Messzähler überein. Bei leerem Rig belegt die isolierte
Zeitmessung keinen Vorteil. Eine Beschleunigung ganzer Partien ist offen.

**U27** (`da3b19594a`) löst die [gemeinsame Zählerregel](../../../packages/engine/src/game/engine-runtime-internal/counter-turn-runtime-services.ts)
für Cockroach und Incubator typisiert auf. Die aktuell vorhandene Menge
wird bei jedem Aufruf gelesen. Nur ein positiver Incubator-Bestand
erfordert die zusätzliche Prüfung der Würfelparameter. Die eindeutige
Quelle liefert diese bereits im ersten Durchlauf. Bei positivem Bestand
sinkt der Aufwand von 1.942 auf 971 betrachtete Einträge. Bei null bleibt
es bei 971. Die 16 Messvergleiche stimmen fachlich überein.

Die lokalen Originaltests für den zufälligen HQ-Abwurf, die private
Auswahl und Purge bestehen. Im [zusätzlichen Fortsetzungsfall](../../../packages/engine/src/game/engine-runtime-internal/shared-corp-pool-rule.native.test.ts)
führten 24 Zähler zu vier erfolgreichen Würfen. Alle vier Entscheidungen
erhöhten den Bestand ohne erneuten Wurf. Beide Fassungen lieferten im
Replay denselben Endhash `fnv1a:48c9ad28`. Die Korp sieht die Auswahl
nicht. Fehlende und mehrdeutige Regeln sowie falsche Würfelparameter
sind getrennt geprüft.

**U28** (`70d25f6754`) verwendet für [Microtech Backup Drive](../../../packages/engine/src/game/state/microtech-backup.ts)
die gemeinsame Prüfung, ob das gehostete Programm Runner-MU verbraucht.
241 Hostvarianten und 660 Kostenfälle stimmen für gültige Daten überein.
Die unvollständige Installationsangabe bei einem Programm mit gedrucktem
Bedarf von einer MU ergibt beim Ablegen eine MU, beim allgemeinen
Kostenleser null. Auch die Reaktion auf einen Unterlauf unterscheidet
sich. Diese Regeln bleiben getrennt. Einzel- und Mehrfachablage,
Reihenfolge, Rückkehr und Replay sind geprüft.

#### Weitere Abnahmekriterien

**P07 bis P10.** Aufrufe, tatsächliche Neuberechnungen und Kopien getrennt
zählen. Für Zeitvergleiche dieselben Eingaben, Seeds und Messgrenzen nutzen.
Der begrenzte Entscheidungsablauf in P09 ergänzt die Einzelmessungen.
Nach Zustandsänderungen, bei anderen Sichtrechten und in unabhängigen
Zweigen bleibt eine neue Prüfung erforderlich.

**P13 und P14.** Bei widersprüchlichen Zwischenständen die spätere
belegte Abnahme der jeweiligen Ursache zuordnen. P01 klärt damit auch
RGE-08 S2B-A und RGE-12 S1-A. Die übrigen Hinweise je nach Nachweis
als behoben, widerlegt, reproduziert, auslegungsbedürftig, Optimierung
oder ungeprüft führen. Für P14 gilt der Vergleich zum ursprünglichen
Bestand auf `cc7ddd1179` einschließlich Vitest-Konfiguration.

| Stand | Unverändert | Geändert | Neu | Gesamt | Abzugleichende Pfade |
| --- | ---: | ---: | ---: | ---: | ---: |
| GitHub `42e8619f39` | 1.357 | 280 | 45 | 1.682 | 325 |
| Lokal `2d432f69e9` | 1.345 | 292 | 46 | 1.683 | 338 |
| GitHub `ea2e6de7cc` | 1.332 | 305 | 51 | 1.688 | 356 |
| Lokal `4352d1cfbd` | 1.313 | 324 | 60 | 1.697 | 384 |
| Lokal `4a698ba1b0` | 1.291 | 346 | 70 | 1.707 | 416 |
| Lokal `2f4c072f6e` | 1.281 | 356 | 79 | 1.716 | 435 |

### Lokale Auswertung von P11, P12 und P14

Am 31.12.2026 auf `4352d1cfbd` geprüft. Die 42 Anlagen der drei
[P3-Aufträge](#prüfserie-p05-bis-p14) stimmen in Größe und SHA-256.
P11 und P12 sind als Analysen abgenommen. Die fachlichen Einzelnachweise
zu P14 sind in der [Folgeauswertung](#lokale-auswertung-von-p14-a-bis-p14-m) zusammengeführt.

**P11 · Schnittstellen und doppelte Arbeit.** Alle 242 untersuchten
Dateien stimmen mit den Git-Objekten von `42e8619f39` überein. 17 haben
sich danach geändert. Von neun vermeintlich ungenutzten Parametern
können zwei in der [Factory für Stärke und Kosten](../../../packages/engine/src/game/engine-runtime-internal/card-strength-cost-runtime-services.ts)
entfallen. Nur `state-runtime-services.ts` und der Factory-Test rufen sie
auf. Sechs kontrollierte Kostenfälle lasen weder `deps` noch `_runtime`.
Ein Zugriff im Standardwert wie bei der Mulligan-Auswahl zählt als
Nutzung. Die 57 direkten Weiterleitungen sind nach ihrer jeweiligen Aufgabe
zu beurteilen. Sie können etwa eigene Typgrenzen oder Kartenzuständigkeiten
erhalten.

Eine zusätzliche Messung im nativen AP-Test mit und ohne Trode Set
ergab je 27 Aufrufe von `breakSubroutineCostBreakdown` und 54 Suchen
über `runnerHardwareBreakCostSource`. Betrag und Beleg beziehen sich
auf dieselbe erste passende Hardware. Die Messung belegt doppelte
Arbeit innerhalb eines Aufrufs. Die Laufzeitwirkung ist offen.

**P12 · Testhilfen.** Die erneute Zählung benannter Funktionsdeklarationen
mit TypeScript bestätigt auf allen drei Ständen dieselben 47 Gruppen
mit 115 Funktionskörpern. Maßgeblich sind mindestens 120 Zeichen nach
Zusammenziehen von Leerraum und Vorkommen in mindestens zwei Dateien.

| Stand | Test- und Hilfsdateien | Deklarationen mit Körper | Ab 120 Zeichen |
| --- | ---: | ---: | ---: |
| `42e8619f39` | 687 | 1.286 | 1.118 |
| `ea2e6de7cc` | 691 | 1.298 | 1.130 |
| `4352d1cfbd` | 697 | 1.311 | 1.143 |

21 Gruppen mit 52 Körpern liegen ganz in der früheren Teilmenge aus
RGE-21/22, 23 mit 57 außerhalb und drei mit sechs in beiden. Fachlich
entfallen 21 Gruppen auf den Aufbau, acht auf Aktionen und 18 auf Replay.
Für sieben Gruppen sind die Bindungen ausreichend geklärt. Aus 19
Definitionen wurden sieben gemeinsame Funktionen. Die übrigen 40 Gruppen bleiben
getrennt, bis auch ihre Verträge und der Nutzen einer gemeinsamen
Funktion belegt sind. Besonders zu beachten sind der JSON-Rundlauf
(G25), die Versionsgrenze (G28) und die zusätzliche Zustandsvalidierung
(G01/G16).

**P14 · Reichweite der Nachweise.** Beide vollständigen Dateilisten,
alle 325 eindeutigen Paare alter und neuer Objektkennungen und die
Zeilensummen stimmen mit Git überein. Kein Originalpfad entfiel.
Bei 262 geänderten Dateien lag bereits ein historischer Einzelbeleg vor.
18 stammen aus den ersten 54 nur über Pfad und Fundstelle dokumentierten
Fällen von RGE-01. Die übrigen 36 dieser 54 blieben auf der Prüfbasis
unverändert.

- Dot führte 15 Fälle in 14 Testdateien aus. Für 30 weitere Pfade gibt
  es verwandte Tests und für 280 eine statische Auswertung. Sechs
  allgemeine Gegenfallkriterien ersetzen keine Prüfung der jeweiligen
  Regel, Sicht oder Fortsetzung.
- Die zunächst nur per Git identifizierte JSON-Fixture ist lokal über
  [den nativen Trace-Test](../../../packages/engine/src/game/run/trace-run-end-action.native.test.ts)
  geprüft. Beide Hardwareentscheidungen, der Verlauf ohne genutzten
  Brecher und die veraltete Auswahl bestanden. Die zwei inzwischen
  geänderten Testdateien aus Dots Stichprobe bestanden auch lokal die
  Fälle zur Stack-Inspektion und zur bereits verbrauchten Zahlungsquelle.
- Die 18 Unterschiede bis `2d432f69e9` betreffen zwölf Pfade der
  Agenda-Gutschriften (P01) und sechs Vorschaupfade (U17/U18).
  Fünf davon waren bereits in den 325 enthalten. Danach änderten U19
  bis U28 und die Chronik 89 Pfade, davon vier der 18 erneut.
  Auf `4352d1cfbd` sind von den 325 Objekten noch 281 identisch und 44
  erneut geändert. Mit 59 zusätzlichen Pfaden ergeben sich 384.

### P3-Folgeprüfungen zu P14

Am 31.12.2026 wurden [im Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
13 P3-Aufträge mit 44 einzeln abnehmbaren Etappen eingereiht.
Die Listen enthalten **383 eindeutige TypeScript-Pfade**. Hinzu kommt die
bereits lokal geprüfte JSON-Fixture. Zusammen ergeben sie exakt die
384 Änderungen gegenüber `cc7ddd1179`. Ein Pfad ist nur einem Auftrag
zugeordnet. Die Zuordnung sagt noch nichts über die Abdeckung seiner
einzelnen Regeln aus.

- **A bis E** beginnen bei den 44 erneut geänderten und den 59 zusätzlich
  betroffenen Pfaden. Bei **F bis M** sind die 280 Zielobjekte gegenüber
  dem P14-Inventar unverändert. Den früheren 14 Teststichproben,
  darunter zwei in A bis E, werden nur die jeweils belegten Aussagen
  angerechnet.
- **Vergleichsstand.** Die Aufträge nennen pro Pfad die Zielkennung von
  `4352d1cfbd`. Der Engine-Baum ist mit `1e3e841618` identisch. Auf
  [GitHub bei ea2e6de7cc](https://github.com/LevelX2/NETGRID/commit/ea2e6de7cc33b226d3152180b9cacb102fd90986)
  stimmen 336 dieser 383 Objekte überein. Für 38 liegen ältere Fassungen
  vor, neun fehlen dort. Die letzte Spalte zählt beide Fälle zusammen.
  Dot konnte den Zielstand anschließend direkt prüfen. Alle 47 zunächst
  abweichenden oder fehlenden Objekte stimmen mit der Zielfassung überein.

| Auftrag | Schwerpunkt | Etappen | Pfade | Abweichend auf GitHub |
| --- | --- | ---: | ---: | ---: |
| [RGE-P14-A](https://chatgpt.com/space/page_4cf63efe81c081919212bdbcea42d9a2) | Verdeckte Suche und öffentliche Ergebnisse | 3 | 20 | 1 |
| [RGE-P14-B](https://chatgpt.com/space/page_627690f3cf488191a091df2f6ee95511) | Agenda-Einnahmen und Folgeentscheidungen | 3 | 22 | 14 |
| [RGE-P14-C](https://chatgpt.com/space/page_dc119b1ad6b08191a7cb5d1a22e70c69) | Zugbeginn, Kartenbestand und Speicher | 3 | 20 | 9 |
| [RGE-P14-D](https://chatgpt.com/space/page_c0023e752148819181a8caffa66fb33e) | Zahlung und isolierte Vorschauen | 3 | 16 | 0 |
| [RGE-P14-E](https://chatgpt.com/space/page_323bcc3f0154819199b3b7f17f9a537b) | Run-Fenster, Zugriff und Brecherstärke | 3 | 25 | 23 |
| [RGE-P14-F](https://chatgpt.com/space/page_21e2e35579748191a9f4f3dbdcdc20a4) | Entscheidungen und verdeckte Zonen | 3 | 33 | 0 |
| [RGE-P14-G](https://chatgpt.com/space/page_42453ad4bf988191a7b06d0d65ec215f) | Regelaktionen, Zustandswechsel und Laufzeit | 4 | 39 | 0 |
| [RGE-P14-H](https://chatgpt.com/space/page_2e962f540f008191927820e2ac32606c) | Zugfolge, Sonderaktionen und Wertung | 3 | 33 | 0 |
| [RGE-P14-I](https://chatgpt.com/space/page_46e57d628c2881918f41ae64827d8869) | Installation, Aktivierung und Finanzierung | 4 | 45 | 0 |
| [RGE-P14-J](https://chatgpt.com/space/page_e13191cf79c48191bbae0e1340d1a827) | Run, Begegnung und Zugriff | 6 | 46 | 0 |
| [RGE-P14-K](https://chatgpt.com/space/page_ce65458acfdc8191b9359c0c47d993a4) | Schaden, Tags und Trace | 3 | 28 | 0 |
| [RGE-P14-L](https://chatgpt.com/space/page_389243005630819185ee6ec9372caaf7) | Spielersichten, Ereignisse und Wiedergabe | 3 | 28 | 0 |
| [RGE-P14-M](https://chatgpt.com/space/page_4fa196f0ac6c8191912b91683ebebdb0) | Kartentests, Testhilfen und Regressionen | 3 | 28 | 0 |
| **Gesamt** | | **44** | **383** | **47** |

### Lokale Auswertung von P14-A bis P14-M

Am 31.12.2026 wurden alle 13 Berichte und damit [P14](https://chatgpt.com/space/page_85165ce452d481919f185862b35f51cb)
als Analyse abgenommen. Größe und SHA-256 aller 44 Anlagen stimmen.
Die 383 Zeilen enthalten je Pfad die geprüfte Fassung, Symbol, Aufrufer,
Regel, Gegenfall, Beleg, Urteil und verbleibende Lücke. Jeder Zielpfad
auf `4352d1cfbd` kommt genau einmal vor. Zusammen mit der JSON-Fixture
ist das Inventar vollständig. Ein statischer Befund zählt weiterhin nur
für die untersuchte Aussage.

**Abgleich mit lokalem `main` auf `4a698ba1b0`.** Von den 383 TypeScript-Dateien
sind 363 unverändert. Von den 20 erneut geänderten betreffen neun U29 bis
U32, zehn die Chronik und eine die Korp-Risikoprojektion. Dazu kommen
32 weitere Pfade außerhalb der P14-Liste, davon 24 aus U29 bis U32 und
acht aus der Chronik. Für diese gelten die Nachweise der jeweiligen
Änderungen. Sie liegen außerhalb der 383 beauftragten Pfade.

**Lokale Gegenproben.** 32 gezielt ausgewählte Bestandstests bestanden.
27 betreffen unter anderem Stack-Reihenfolge, Herkunft privater Auswahlen,
Mystery Box, erneuten Zugriff nach Installation, Zahlung, Brecherstärke,
Risikoprojektion und Replay. Fünf weitere schließen die offene Prüfung
des zusätzlichen Schadenspreises bei [Through the Sparks](../../../tests/maintenance-window/through-the-sparks/engine.test.ts).
Mit All-Night Pharmacy wird erst nach Ziehen oder Ablehnen der bezahlte
Run gestartet. Die drei Handgrößen prüfen zusätzlich den tödlichen und
den überlebten Schaden. Sechs ergänzende Prüfungen im Speicher betreffen
A, B, F, H und K. Erst die Folgeprüfungen P17 und P19 bestätigten
Fehler im regulären Spielablauf.

**Regelauslegung und Zustandsgrenzen**

- **K · Total Genetic Retrofit (328).** Nach zwei nativ erzeugten
  Gutschriften wurde `addRunnerTagsWithPrevention` isoliert mit zwei Tags
  aufgerufen. [Die Vermeidung](../../../packages/engine/src/game/damage/runner-tag-avoidance.ts)
  verbraucht eine Gutschrift. Ein Tag und die zweite Gutschrift bleiben.
  Die [CardSpec](../../../packages/cards/src/specs/originalset-v1/onr_v1_116_total-genetic-retrofit.card-spec.ts)
  benennt den nächsten Tag. [P17](#lokale-abnahme-von-p16-bis-p20)
  bestätigt den Fehler im Spielablauf und klärt die Mehrfachanwendung
  anhand der Errata.
- **A · Restwahl.** Ein nachgestellter alter Chronikschritt 0 statt 1
  ergibt denselben mechanischen Hash. Die Engine lehnt ihn vor jeder
  Mutation ab. Aktuelle Fortsetzung und Replay funktionieren. Ein echter
  Versionswechsel wurde nicht simuliert. Für private Version 0 besteht
  kein Anlass, alte Zwischenstände automatisch umzuschreiben.
- **F · Private Einsicht.** Nach einer geöffneten Einsicht wurde im
  Speicher die oberste F&E-Karte mit einer anderen vertauscht.
  Zustandsprüfung und Abschluss akzeptierten den veränderten Stand.
  Der Hash änderte sich. Der [lokale Diagnoseimport](../../../apps/server/src/private-diagnostic-local-import.ts)
  prüft zusätzlich den erwarteten Hash. Ein legaler Weg zu diesem Tausch
  ist bisher unbelegt. Bei einem neuen Importpfad die Bindung an die
  eingesehenen Karten gesondert prüfen.

### P3-Gegenproben aus P14

Am 31.12.2026 wurden sieben Prüfaufträge mit jeweils drei einzeln
abnehmbaren Etappen im [Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
als **BEREIT · P3** eingereiht. Engine, Karten und Tests auf
[GitHub bei 8a891e2211](https://github.com/LevelX2/NETGRID/commit/8a891e22117c30ea68ca2451d1fa42417e9a7c69)
entsprechen dem lokalen Integrationsstand `d9779a2820`. Die P2-Aufträge
U33 bis U35 waren bei der Einreihung aktiv. Ihre Patches sind für die
Gegenproben nicht erforderlich.

| Auftrag | Aus P14 | Prüfauftrag |
| --- | --- | --- |
| [P15](https://chatgpt.com/space/page_ec79178b80a4819198eac56dba3dedf8) | D, I, J | Optionale Quelle vor der Rez-Zahlung verbrauchen, X-Kosten belegen, Sysop und Pavit im richtigen Zeitfenster prüfen. Die Archivwahl darf keine zweite Aktivierung auslösen. |
| [P16](https://chatgpt.com/space/page_ef4c53c3e75c8191b9c313a0952f5f3f) | J, K, L | Verdeckte Gebote, Abbruch und Restguthaben untersuchen. Für skalierbaren Zugriffsschaden Vorschau und zulässige Zahlung mit unterschiedlichen Reserven vergleichen. |
| [P17](https://chatgpt.com/space/page_ccea5b867fa0819184df9c6570e6fcd5) | K, L, M | Zwei gespeicherte Gutschriften von Total Genetic Retrofit gegen gleichzeitige und getrennte Tags prüfen. Fall Guy, bezahlte Umgehung, Würfel und die Zuordnung der Damage-Control-Reaktion belegen. |
| [P18](https://chatgpt.com/space/page_484a4eb6d9ec81918badf5e6e355e06a) | C, G | Viacox und konkurrierende Startfähigkeiten bei Unterbrechung verfolgen. Kontrollwechsel, regulär bezahlten Abgang und eine andere gleichnamige Quelle auseinanderhalten. |
| [P19](https://chatgpt.com/space/page_ad776a08fc68819180e19dbbaadb06a3) | E, J, L | Verschiebung und Aufdeckung kombinieren. Die Passage eines inneren ICE bei Umleitung und Rückkehr sowie Bewegungs- und Stärkevorschauen aus beiden Sichten prüfen. |
| [P20](https://chatgpt.com/space/page_da1d259a786481919fa101bfeb44dda3) | G, H, J, L | Start nach Opfer und Abgangsreaktion, Restguthaben aus mehreren Raymond-Ellison-Quellen und die tatsächliche Pattel- und Dupré-Fortsetzung am Run-Ende belegen. |
| [P21](https://chatgpt.com/space/page_a51cb740671c8191b93094c2ed663843) | A, F, L, M | Temple Microcode Outlet mit unterschiedlicher Suchtiefe prüfen. Private F&E-Einsicht, Herkunft der Restwahl und beide Empfängersichten bei Wiederaufnahme vergleichen. |

**Abgrenzung.** Die RGE-01-Frage zu `turn-runner-start-runtime-resolvers.ts`
überschneidet sich mit U27. Incubator und die abgewiesene Boardwalk-Wahl
vor Deep Thought belegen nur ihre jeweiligen Abläufe. Die zwei in M nur
statisch geprüften Release-Fälle gehören zu P17 und P21.
Die ursprünglichen elf konkreten und 17 statischen Pfadbelege in L sowie
sieben direkte und vier über Verbraucher belegte Fälle in M bleiben
von neuen Testläufen getrennt.

**Abnahme.** Pro Etappe Regelquelle, Ausgangsstellung, gültigen Ablauf und
Gegenfall, Befehl, Soll und Ist vergleichen. Native Spielabläufe, isolierte
Zustandsänderungen und statische Begründungen getrennt ausweisen. Bei
veränderten Abhängigkeiten auch bei gleichem Dateiinhalt neu prüfen.
Die Aufträge erlauben temporäre Gegenproben. Regelentscheidungen und
dauerhafte Änderungen werden getrennt behandelt.

### Lokale Abnahme von P15

[P15](https://chatgpt.com/space/page_ec79178b80a4819198eac56dba3dedf8)
ist am 31.12.2026 auf `d88f803193` als Analyse abgenommen. Die acht
Hauptdateien und fünf ergänzenden Dateien stimmen mit den angegebenen
Git-Objekten von `8a891e2211` überein. Alle 27 von Dot genannten
Bestandstests, drei zusätzliche Fälle zu Pavit und zur Archivinstallation
und sieben im Speicher nachgestellte Gegenproben bestanden. Der Bericht
stimmt in Größe und SHA-256. Beim ZIP war nur die Größe prüfbar.
Die sieben Gegenproben wurden daher aus dem Bericht unabhängig
rekonstruiert. Kein Fehler im regulären Spielablauf bestätigt.

- **Rez-Zahlung.** Bei Old Server Rack zahlt die Korp wahlweise mit der
  Reserve oder regulär. Wird die Reserve in einer offenen Wahl künstlich
  erschöpft, verwirft die [Zahlungsprüfung](../../../packages/engine/src/game/rez/ice-rez-payment-choice.ts)
  sowohl die alte Auswahl als auch eine neue Aufteilung auf Grundlage
  des alten Angebots. Die frische Aktion zahlt drei reguläre Credits.
  Im geprüften Wahlfenster gibt es keine zweite Aktion zum Verbrauch
  der Quelle. Bei Deus Ex Machina verlangt der X-Vorrat eine echte
  Zahlung. Die freie Aktivierung ohne diesen Beleg wird nicht angeboten.
- **Sysop und Pavit Bharat.** Fehlende Mittel oder ein nach der Wahlöffnung
  gewechseltes Zielfort verhindern die Sysop-Aktivierung. Die [Pavit-Freigabe](../../../packages/engine/src/game/turn/root-rez-timing.ts)
  gehört zum angegriffenen Nebenfort. Nach der Run-Erklärung ohne ICE
  entfällt sie bei nachträglich eingesetztem ICE. Nach der tatsächlichen
  [letzten Passage](../../../packages/engine/src/game/run/windows/after-passing-last-ice-window.ts)
  blieb sie bei einem künstlich ergänzten ICE erhalten. [U57](#lokale-abnahme-von-u57-bis-u60)
  korrigiert die erneute Gelegenheit nach der ersten Ablehnung und einer
  weiteren tatsächlichen Passage.
- **Archiv und Zugende.** Eine verschobene Archivinstallation oder ein
  verschobener Scrap Eater kann die alte Wahl nicht ausführen.
  [Sympathetic Vibrations](../../../packages/engine/src/game/turn/temporary-named-ice-rez.ts)
  bietet die nächste Kopie erst nach der gültigen Archivwahl an.
  Auch bei null gewählten Karten wird die Sequenz einmal fortgesetzt.
  Zugwechsel, Zahlung, Sicht und Replay stimmen in den geprüften Fällen.

### Lokale Abnahme von P16 bis P20

Am 31.12.2026 wurden auf `ff44d27b87` 51 Bestandstests, 14 unabhängig
rekonstruierte Fälle und acht Dot-Varianten geprüft. Vier dieser acht
Varianten reproduzieren die beiden Fehler aus P19. P16 bis P18
umfassen 41 Pfadnachweise, P19 weitere 27 und P20 weitere 25. Die Git-Objekte
stimmen mit `8a891e2211` überein. Alle fünf Berichte stimmen in Größe und
SHA-256. Bei P19 gilt das auch für beide Testquellen und vier Protokolle.
Bei den vier ZIP-Dateien war nur die Größe prüfbar. Die Gegenproben dazu
wurden anhand der Berichte im Speicher rekonstruiert.

**P16 · Gebote und Zweckbindung.** 23 Bestandstests und fünf unabhängige
Gegenproben bestanden. Die Profilregeln für offene und verdeckte Gebote
sowie Gleichstand blieben getrennt. Bei 14 Credits inklusive drei
reservierten Installations- und Rez-Credits lag das Höchstgebot bei elf.
Nach Gebot sechs und Sidecar blieben sieben, nach Gebot zwei und Abbruch
durch Back Door neun Credits. Beide Abläufe erhielten die Reserve.
Bei Lingering Brain-Death reichten zwölf Credits mit Reserven von null,
fünf oder zwölf für höchstens drei, einen oder null Schadenspunkte.

**P17 · Total Genetic Retrofit (328).** Vier Bestandstests bestanden.
Die Gegenprobe bestätigte vor U38 Dots Beobachtung. Nach zwei
ausgespielten Kopien und zwei gleichzeitig von Records Vault vergebenen
Tags blieben ein Tag und eine Gutschrift. Bei zwei getrennten Hunter-Traces
belegt Dot den Verbrauch beider Gutschriften ohne Tag. Dots Bericht lässt
die Auslegung offen. Die [Errata 1.70](../../source/Netrunner%20Errata%201.70.md#L2589-L2593)
präzisieren den Kartentext ausdrücklich. Zwei Kopien verhindern die nächsten
zwei Tags. Die Begrenzung auf eine Gutschrift pro Vergabe verletzte
diese Regel. [U38](#lokale-abnahme-von-u36-bis-u38) hebt sie auf. Die Zahl der tatsächlich erhaltenen Tags steuert
weiterhin die Folgereaktionen. Die Proben zu Fall Guy, Satellite Monitors
und Damage Control Center ergaben keinen weiteren Fehler.

**P18 · Unterbrochene Aktionen.** Zwölf Bestandstests und eine unabhängige
Gegenprobe mit zwei Airport Lockern bestanden. Änderungen an Kontrolle,
Akteur oder Zone machten die alte Aktivierung unzulässig. Bei regulärem
Trash als Kosten blieb die Folgeauswahl gültig und die zweite Kopie
installiert. Dot belegt für zwei Viacox-Würfe von sechs und zwei, dass
Abbruch und Wiederaufnahme der Speicherwahl weder neu würfeln noch
Zusatzaktionen verdoppeln. Nach Verbrauch beider Aktionen blieben vier
Klicks. Bei Tenebrum zählte jeweils das aktive Deck. Die isolierte
Triggerprüfung und der vorbereitete Data-Raven-Zähler belegen keinen
vollständig erspielten zweiten Auslöser.

**P19 · Wechsel der ICE-Instanz.** Alle acht Dot-Varianten wurden lokal
mit angepasster Protokollierung und zusätzlichen Zustandsprüfungen
nachgespielt. Zwei unabhängige Vergleichsfälle prüften die Annäherung
mit und ohne Verschiebung. Die Replay-Hashes stimmen auch in den beiden
fehlerhaften Abläufen. Die folgenden Befunde beschreiben den Stand
vor [U36 und U37](#lokale-abnahme-von-u36-bis-u38).

- Verschiebt die Korp Walking Wall am HQ für einen Credit nach innen,
  bindet die Engine das nun äußere verdeckte ICE korrekt. Die Korp kann
  es jedoch sofort aktivieren. Bei direkter Annäherung an dasselbe ICE
  darf der Runner zuvor Smarteye einsetzen. Der Fehler tritt auch nach
  einem Verzicht auf das Aufdecken der alten Instanz auf.
- Lenkt ein von Dr. Dreff eingesetzter Vortex den Run um, bleibt er nach
  Ende der Begegnung in `set_aside` und in `delayedSuccessfulRun` gebunden.
  Das gilt auch nach einer weiteren Passage im ursprünglichen oder einem
  anderen Fort. Die [CardSpec](../../../packages/cards/src/specs/originalset-v1/onr_v1_358_dr-dreff.card-spec.ts)
  verlangt den Abwurf nach der Begegnung. Die tatsächliche Passagehistorie
  stimmt. Die damalige Probe endete vor dem Zugriff.
- Glacier, Layered Wall, Sterdroid und zwei Kopien von Wall of Static
  zeigten in vier Varianten die erwarteten Kosten und Stärken. Die
  Installations- und Rez-Reserve finanzierte weder Bewegung noch Puls.

**P20 · Run-Kosten und Folgeaktionen.** Zwölf Bestandstests und fünf
unabhängige Gegenproben bestanden. Die lokalen Proben beginnen mit
vorbereiteter Auslage und prüfen die Folgeaktionen einschließlich Replay.
Bei Jayne und Mateo zog Street Enforcer die zwei verfügbaren Credits erst
beim tatsächlichen Start und genau einmal ab. Zwei Raymonds lieferten
sechs und drei Run-Credits. Nach Panic Button, Rez-Verzicht der Korp und
Ausstieg des Runners verfielen die übrigen acht. Zwei Pattel-Quellen auf
demselben vollständig gebrochenen ICE ergaben zwei Marker ohne Verhinderung
und einen bei Zahlung für den ersten oder zweiten Marker. Die Korp traf
die Wahl. Der Runner setzte seinen Zug fort. Dupré erhielt in allen drei
Varianten genau einen Zähler.

### Lokale Abnahme von P21

[P21](https://chatgpt.com/space/page_a51cb740671c8191b93094c2ed663843)
ist am 31.12.2026 auf `f233ba0ac5` als Analyse abgenommen. Auf diesem
Stand und der inhaltlich gleichen Engine der Vorprüfung auf `6e2160d74a`
bestanden alle elf Bestandstests, Dots drei temporäre Originalproben und
vier unabhängige Gegenproben. Die drei Tests zur privaten Einsicht zählen
zu den elf Bestandstests. Kein Fehler im regulären Spielablauf bestätigt.

Alle acht gelieferten Anlagen stimmen in Größe und SHA-256. Die
Prüfsummenliste nennt zusätzlich `ac-fixture-v1.log`, das fehlende
Protokoll des ersten Versuchs mit fehlerhaften Testannahmen. Beide finalen
Testquellen und die drei Abschlussprotokolle liegen vor. Von 18 lokal
verglichenen Pfaden hat sich gegenüber `8a891e2211` nur die [Zielprüfung](../../../packages/engine/src/game/hidden-zone/search-choice-activations.ts)
aus U35 geändert. Die lokalen Tests liefen mit dieser Änderung.

- **Temple Microcode Outlet.** Beim [Suchtest](../../../packages/engine/src/index-tests/releases/mechanic-package-smokes-v163-v172.test.ts)
  lag dasselbe Programm oben, mittig oder am Ende des Stacks. Die Zahlung
  von einem Credit, die öffentliche Quittung, der Zugang zur Hand ohne
  Installation, die Korp-Sicht und die Anzahl der Zufallsziehungen
  stimmten überein. Das Replay ab Spielstellung und ab geöffneter Wahl
  erreichte jeweils den eigenen Endhash. Die Auswahl verarbeitet
  [handleCardImplementationSearchToGripChoice](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts)
  mit [resolveSearchToGripSelections](../../../packages/engine/src/game/hidden-zone/search-choice-resolvers.ts).
- **Technician Lover.** Eine synthetische Partie führte ab Version null
  über Installation und Aktivierung zur [privaten Einsicht](../../../packages/engine/src/game/hidden-zone/private-look-source.native.test.ts).
  Nur der Runner konnte die Wahl abschließen. Wiederaufnahme und Replay
  stimmten. Der [Diagnoseimport](../../../apps/server/src/private-diagnostic-local-import.ts)
  bestätigte das vollständige Protokoll bis zur offenen Wahl. Nach dem
  künstlichen Tausch der obersten F&E-Karte akzeptierten Zustandsprüfung
  und Wahlabschluss die Kopie. Der Import lehnte sie bei unverändertem
  Soll-Hash mit `pre_error_state_hash_mismatch` ab. Der Tausch ist keine
  nachgewiesene Spielaktion. Beim Server-Test verwies Vitest im Speicher
  direkt auf die lokalen Paketquellen für Engine und Shared, da die
  Paketverknüpfungen im Worktree fehlten.
- **Private Restwahl.** Im [Profil 1236](../../../packages/engine/src/game/hidden-zone/stack-inspection-origin.native.test.ts)
  blieben bei geänderter privater Restkarte und bei umgekehrter Reihenfolge
  die Korp-Sicht und die öffentlichen Ereignisse beider Seiten gleich.
  Die private Wahl des Runners unterschied sich bei anderer Restkarte.
  Wiederaufnahme ohne vorheriges Ereignisprotokoll und Replay ab der
  Ausgangsstellung führten je Variante zum gleichen Endhash. Die
  öffentlichen Angaben zu Pico T-5 erzeugt [publicStackInspectionContext](../../../packages/engine/src/game/events/public-stack-inspection-context.ts)
  beim [Ereignisaufbau](../../../packages/engine/src/game/events/build-event.ts).

### Lokale Abnahme von U36 bis U38

Am 31.12.2026 wurden alle drei P2-Korrekturen gemeinsam geprüft und mit
`4aa65e7030` auf lokalem `main` integriert. Die Gesamtpatches von U36 und U37
sowie der Patch von U38 ergaben einzeln auf [3c4d586df9](https://github.com/LevelX2/NETGRID/commit/3c4d586df93dabec931433eb396eab0a73dc454c)
jeweils den von Dot angegebenen Git-Baum. Beim Zusammenführen auf
`9c132c2ca0` blieben beide Ergänzungen im [Engine-Vertrag](../../../packages/engine/mechanic-contracts.md)
und die jüngeren Chroniktexte erhalten.

- [U36 · Dr. Dreff und Vortex](https://chatgpt.com/space/page_907b2ec0439c8191a5249028016c87e0).
  Bei einer [Umleitung](../../../packages/engine/src/game/run/encounter-printed-nontrace-effects.ts)
  beendet die [bestehende Bereinigung](../../../packages/engine/src/game/run/successful-run-interventions.ts)
  den aufgeschobenen Erfolg der verlassenen Begegnung. Sie wirft nur das
  noch gebundene, beiseitegelegte ICE einmal ab. Die letzte tatsächliche
  Passage bleibt erhalten. Die Chronik zeigt den fortgesetzten Run.
  Geprüft wurden Rückkehr und Fortwechsel bis zum Zugriff oder Run-Ende,
  Archiv, Vorschau und Replay.
- [U37 · Walking Wall und Smarteye](https://chatgpt.com/space/page_7bc3b20743748191bb88c3f01cf7c36f).
  Ändert sich nach einer [Verschiebung](../../../packages/engine/src/game/run/fort-pass-window.ts)
  das erreichte ICE, prüft die Engine erneut, ob der Runner es vor der
  Rez-Entscheidung aufdecken darf. Ein Verzicht gilt für die bisherige
  Instanz, eine verbrauchte Fähigkeit bleibt verbraucht. Ein unverändertes
  Ziel öffnet kein zweites Fenster. Die Chronik nennt das ICE erst bei
  der Aufdeckung. Das öffentliche Ereignis enthält keine strukturierte
  Angabe zur auslösenden Karte. Die Anzeige leitet daraus keinen
  Quellnamen ab. Der bisherige Bewegungstext nennt keinen Zahlbetrag.
- [U38 · Total Genetic Retrofit](https://chatgpt.com/space/page_1ca237276e8c8191aa8e580f59188c2f).
  [Direkte Vergabe](../../../packages/engine/src/game/damage/damage-core.ts)
  und [Fortsetzung nach Schildwahl](../../../packages/engine/src/game/damage/prevention-window.ts)
  nutzen denselben [Verbrauch](../../../packages/engine/src/game/damage/runner-tag-avoidance.ts).
  Für jeden verbleibenden Tag wird, soweit vorhanden, die älteste
  Gutschrift verbraucht und einzeln quittiert. Geprüft wurden null bis
  zwei Gutschriften, gleichzeitige und getrennte Tags, Fall Guy, Sidecar,
  Folgeschaden und Replay. Die Grenzen der Vorschau beschreibt der
  [Ablaufvertrag](damage-runtime-architecture.md#automatische-einmal-tagvermeidung).

Alle 63 ausgewählten Engine- und 36 Webtests bestanden, darunter die
drei bei Dot blockierten Lokalisierungsfälle und drei temporäre
Chronikproben für U38. Die Chronikprüfungen deckten beide Spielseiten
auf Deutsch, Englisch und Französisch ab. Fehlende Paketverknüpfungen
im Worktree wurden für die Prüfung im Speicher auf lokale Quellen
aufgelöst. Die gezielte TypeScript-Prüfung, die Sprachkataloge und
`check-choice-source-access.mjs` waren fehlerfrei.

### U39 Importzyklus im Zugriffsmodul

[U39](https://chatgpt.com/space/page_be5ba40cbc548191a370d8adc60d60fd)
wurde am 31.12.2026 auf `8207fee1f0` lokal abgenommen (Commit `e8c5a9e5e0`).
Seit [U24](#gemeinsame-abnahme-von-u24-und-u25) importierten die
Zugriffsaktionen die Zonenfunktion aus dem Zugriffskontext. Der Kontext
importiert seinerseits den Typ `RunnerAccessActionHost` aus den Aktionen.
Die Strukturprüfung erfasst auch Typimporte. Ein Laufzeitfehler war
nicht nachgewiesen.

Das unabhängige Modul [access-queue-zone.ts](../../../packages/engine/src/game/access/access-queue-zone.ts)
enthält die unveränderte Funktion `accessQueueZone` und leitet den zuvor
dreifach definierten Typ `AccessQueueZone` aus `AccessQueueEntry["zone"]`
ab. Es importiert ausschließlich Typen aus `@netgrid/shared`. Die
Zugriffsaktionen und der Aufbau der Zugriffswarteschlange verwenden die
Funktion direkt. Der aktuelle Warteschlangeneintrag bestimmt die Zone.
Ohne Eintrag hat das abweichende Zugriffsfort Vorrang vor dem angegriffenen
Fort. Eine am HQ installierte Karte bleibt von einer Handkarte getrennt.

Beide Anhänge stimmten in Größe und SHA-256. Der Patch über sechs Dateien
ergab auf `12b23bf750` den von Dot angegebenen Zielbaum `0448fe96ba`.
Die unveränderte Strukturprüfung meldete vor der Änderung einen relativen
Importzyklus und danach keinen. Die Prüfung der Auswahlquellen bestand
beide Male für alle 276 Auswahlarten. Alle 21 Tests in [Zugriffsaktionen](../../../packages/engine/src/game/access/access-actions.test.ts),
[Warteschlange](../../../packages/engine/src/game/access/breach-state.test.ts)
und [Kartenherkunft](../../../packages/engine/src/game/access/central-root-source-zone.test.ts)
bestanden vor und nach der Änderung, einschließlich Sicht und Replay-Hash.
Nachher prüfte ein ergänzter synthetischer Fall zusätzlich den Vorrang
des aktuellen Eintrags. Die gezielte TypeScript-Prüfung bestand.

Bei der Zusammenführung mit [CHR-06b.8 N1](https://chatgpt.com/space/page_69a9149446248191bc19c4eb266ad49a)
die direkten Zonenimporte und die Chronikimporte in
[access-breach-lifecycle.ts](../../../packages/engine/src/game/access/access-breach-lifecycle.ts)
erhalten. Die kombinierte Fassung war kein Teil dieser Einzelabnahme.

### P2-Aufträge aus den P14-Folgeprüfungen

Die drei Rückgaben wurden am 31.12.2026 auf Basis von `ea53bf186f`
im Worktree abgenommen und mit `d88f803193` auf lokalem `main` integriert.
Größe und SHA-256 aller sieben Anlagen stimmen.
Die drei Patches ergeben jeweils auf [c068090a15](https://github.com/LevelX2/NETGRID/commit/c068090a15f538bab39531368c9e77fd72d79886)
den von Dot angegebenen Git-Baum. Die folgenden Ergebnisse berücksichtigen
die lokalen Anpassungen.

**[U33](https://chatgpt.com/space/page_cefa4af3251c819185c3f4f585e7c45c) aus B · Freie Rez-Auswahl** (`bea307fa08`).
Beim Öffnen ermittelt [Priority Requisition](../../../packages/engine/src/game/corp/scored-agenda/scored-agenda-free-rez-sequence.ts)
je geeignetem ICE die Varianten einmal. Ein Durchlauf sammelt nur Karten
mit Varianten. Kosten und Instanz-ID bestimmen die Reihenfolge. Die
Kandidatenzahl zählt Karten, auch wenn ein ICE mehrere Varianten hat.
Bei vier geeigneten ICE, davon einem ohne Variante, sank die Zahl der
Abfragen von sieben auf vier. Die Ausführung prüft die gewählte Variante
erneut. Die native Gegenprobe deckt auch den Verzicht und den tatsächlich
gezahlten Zusatzcredit für Caryatid ab.

**[U34](https://chatgpt.com/space/page_bc7b32f390fc819186ce75cce4c1a38c) aus H · Agendazahlung** (`2c6b212457`).
[spendCorpAgendaPoints](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts)
ermittelt vor der ersten Änderung den Wert jeder eindeutigen Karteninstanz.
Die Prüfung umfasst bei vollständiger Bonusdeckung auch fehlende Instanzen.
Sortiert wird nur, wenn die Zahlung gedeckt ist und Punkte von Agenden
braucht. Bonus, aufsteigender Restwert und Instanz-ID bleiben maßgeblich.
Bei zwei Agenden und einem Bonuspunkt erforderten Zahlungen von 1, 4
und 50 Punkten zuvor 8, 8 und 6 Wertabfragen, jetzt jeweils 2.
In 90 Vergleichen mit eindeutigen IDs blieben Zustand, Quittung oder
Fehler und Hash gleich.

Die bisherige Funktion und Dots Entwurf bestätigten im künstlichen
Fehlerfall vier Punkte, obwohl dieselbe Zweipunktekarte zweimal in der
Wertungszone stand und nur zwei Punkte abgebucht wurden. Die lokale
Fassung zählt jede ID einmal zur Deckung und lehnt diese Zahlung vor
jeder Mutation ab. Der [Import](../../../packages/engine/src/game/state-validation/board-invariants.ts)
weist doppelte Platzierungen bereits ab. Ein regulärer Spielablauf mit
diesem Fehler wurde nicht nachgewiesen.

**[U35](https://chatgpt.com/space/page_5b82efa4cd588191a350b88d1c0ced96) aus F · Zielprüfung bei der Suche** (`0f72a7d3ca`).
[searchTargetMembership](../../../packages/engine/src/game/hidden-zone/search-choice-activations.ts)
prüft für Trash und Stack auf die Hand sowie für Installation aus dem
Stack nach Instanz-ID. Ab 48 Optionen und 24 Zielen entsteht pro Öffnung
eine lokale Menge. Darunter bleibt die lineare Suche. Die Grenzwerte
berücksichtigen den Aufbau der Menge. Im isolierten lokalen Vergleich
des Optionenaufbaus mit Node 24.22.3 sank der Median bei 48/24 von
2.487 auf 1.419 ns, bei 96/24 von 5.961 auf 2.536 ns. Bei 16/1 stieg
er von 316 auf 323 ns. Daraus folgt keine Laufzeitprognose für eine Partie.
Die [gemeinsame Sichtprüfung](../../../packages/engine/src/index-tests/mechanics/runner-search-visibility.test-support.ts)
deckt Heap und Mantis ab. Ein weiterer Test ändert die Berechtigung bei
gleichbleibender ID und prüft das erneute Öffnen.

**Lokale Prüfungen.** 53 gezielte Tests in neun Dateien bestanden,
davon zehn für U33, 23 für U34 und 20 für U35. Die strikte Typprüfung
der zehn geänderten Dateien samt Imports lief ohne Diagnose durch,
einschließlich der nativen U33-Datei, bei der Dot die Speichergrenze
erreicht hatte. Die zusätzlichen Zahlungsvergleiche und Messungen
liefen im Speicher.

### P2-Aufträge aus P11 und P12

Die vier P2-Aufträge vom 31.12.2026 auf Basis von `ea2e6de7cc`
sind [lokal abgenommen](#lokale-abnahme-von-u29-bis-u32).

| Auftrag | Gemeinsame Aufgabe | Grenze und Gegenprobe |
| --- | --- | --- |
| [U29](https://chatgpt.com/space/page_5453fad42934819193bf8cbbee00c72b) | Je Berechnung eine Hardwarequelle für Preis und Beleg. Zwei Factory-Parameter und belegbar ungenutzte interne Durchleitungen entfernen. | Erste Quelle, Mehrfachbruch und Zahlungsbeleg erhalten. Gleichnamige Regeln in Sicht und Begegnung, relative ICE-Stärke sowie den U12-Alias behalten. Beim Abgleich die neue Incubator-Bindung aus U27 schützen. |
| [U30](https://chatgpt.com/space/page_8478af01b13881918ecb75900c8f09d1) | Abgang und Ereignis lesen die aktuelle Brecherstärke nach derselben Entscheidung. | Nur in der Begegnungsphase mit ICE den Begegnungshost auflösen. Beim Runbeginn bleibt die sichtbare eigene Stärke maßgeblich. Null, negative Stärke, Abgang und beide Sichten prüfen. U26 bleibt zuständig für Stärkebeiträge. |
| [U31](https://chatgpt.com/space/page_c883b9bb906c8191b1e87b0a4e27bf85) | U14-Replay und vorhandene Deckvorgaben übernehmen (G31/G43). Pflichtziehung und Ableitung der Spieleraktion teilen (G06/G07). | Loganfang, tatsächlicher Endhash, explizite Decks, aktuelle Version, Seite und gebundene Aktion erhalten. |
| [U32](https://chatgpt.com/space/page_8e727766285481918c7c978c2324dfb6) | Fünf gleiche Instanzhelfer für Begegnungen vereinigen (G14). Je einen eigenen Aufbau für Korp und Runner teilen (G18/G19). | Explizites `false`, Reihenfolge der Optionen, frische Zustände, Zonen und Aktionsreihenfolge erhalten. |

Lokal bestanden 37 gezielt ausgewählte Bestandstests. Sechs zusätzliche
Prüfläufe mit nur im Speicher eingesetzten Messungen und Gegenproben
bestätigten die Kostenbefunde und beide Wiederverwendungen. Der U14-Helfer
erkannte bei beiden Valu-Pak-Varianten einen zusätzlichen Runner-Credit
im Endzustand. Die Startzustände beider Aufbauhelfer stimmten mit
Standarddecks, je einem expliziten PRO007-Deck und beiden Decks überein.
Diese Ergebnisse beziehen sich auf den Stand vor der Umstellung.

### Lokale Abnahme von U29 bis U32

Alle vier Rückgaben wurden am 31.12.2026 auf Basis von `30d55b5ef6`
im Worktree abgenommen und mit `4a698ba1b0` auf lokalem `main` integriert.
Die 17 Anlagen stimmen in Größe und SHA-256.
Die vier Patches ergeben auf `ea2e6de7cc` die angegebenen Git-Bäume.
Die lokalen Abweichungen betreffen U29.

**U29** (`9f2bf4334b`) ermittelt die erste passende Hardware einmal pro
[Kostenberechnung](../../../packages/engine/src/game/engine-runtime-internal/card-strength-cost-runtime-services.ts).
Preis und Beleg nutzen dieselbe Quelle. Bei der Abnahme wurde der
verbliebene doppelte Zugriff auf die Kartenfähigkeit mit U21 in
[installedRunnerApHardwareSource](../../../packages/engine/src/game/run/trode-set.ts)
zusammengeführt. Die erste von zwei installierten Kopien liefert die
Quelle, nach ihrem Abgang die zweite. Der Zuschlag fällt je Routine
einmal an. Die getrennte Schutzwirkung bleibt bestehen. In den beiden
nativen AP-Fällen mit und ohne Trode Set sank die Zahl der Suchen je
27 Kostenberechnungen von 54 auf 27. Die Messung bezieht sich auf die
Berechnung, eine Aussage zur gesamten Spielzeit ist daraus nicht ableitbar.

Die private Factory benötigt keine Argumente mehr. Vier ungenutzte
Durchleitungen für ICE-Stärke und Brecherkosten entfallen. Die genutzten
Berechnungen für Begegnung und Sicht, der Lookup aus U12 und die im
lokalen Stand hinzugekommene Incubator-Bindung aus U27 bleiben erhalten.

**U30** (`2820966fdb`) verwendet [readCurrentBreakerStrength](../../../packages/engine/src/game/engine-runtime-internal/current-breaker-strength-reader.ts)
für den Abgang bei negativer Stärke und die öffentliche Folge einer
fortgesetzten Verstärkung. Der Leser fordert den Begegnungshost nur
bei gebundenem ICE in `encounter_ice` an. Sonst gilt die eigene sichtbare
Stärke. Beim Runbeginn bleibt der bisherige Leser zuständig.
Die Tests unterscheiden Stärke null von negativem Wert und prüfen die
bezahlte Worm-Fortsetzung, beide Sichten und das Replay.

**U31** (`ec175f8960`) nutzt die bestehenden Hilfen für Replay und
Deckvorgaben. [Pflichtziehung](../../../packages/engine/src/test-fixtures/mandatory-draw-legal-action.ts)
und [Ableitung der Spieleraktion](../../../packages/engine/src/test-fixtures/player-action.ts)
sind getrennte Testfunktionen. Zwei Gegenproben erkennen eine bereits
verbrauchte Pflichtziehung und einen erfundenen Runner-Credit im Endzustand.

**U32** (`6b69498bfb`) bündelt fünf [Instanzhelfer](../../../packages/engine/src/game/run/encounter-instance.test-support.ts)
und je zwei [Zustandsaufbauten für Korp und Runner](../../../packages/engine/src/game/turn/main-state.test-support.ts).
Explizite Werte, die Reihenfolge der Optionen und unabhängige Zustände
bleiben erhalten. Die gemeinsame Zählung nach P12 ergibt in 703 Test-
und Hilfsdateien 40 Gruppen mit 96 mehrfach vorkommenden Körpern. Genau
G06, G07, G14, G18, G19, G31 und G43 entfallen aus dem Inventar.
Ihre 19 Definitionen sind auf sieben gemeinsame Funktionen reduziert.

**Prüfungen.** 59 unterschiedliche gezielte Fälle bestanden, davon
17 für U29, zehn für U30, 19 für U31 und 13 für U32. Nach der lokalen
Ergänzung wurden 22 betroffene Fälle erneut erfolgreich ausgeführt.
Zusätzliche Messungen und Objektvergleiche liefen nur im Speicher.
Die strikte Typprüfung der 31 Patchdateien samt Importen und anschließend
der drei lokal nachgearbeiteten Einstiegspunkte blieb ohne Diagnose.

**Abgleich mit P14.** Die [Folgeauswertung](#lokale-auswertung-von-p14-a-bis-p14-m)
berücksichtigt die neun erneut geänderten Pfade aus A, C, E, G, H, I und J
sowie die 24 weiteren Pfade dieser vier Umsetzungen.

### Gemeinsame Regelentscheidungen

Für jede Mechanik dieselbe Kette verfolgen. Die CardSpec liefert die
Parameter. Angebot und Vorschau verwenden dieselbe fachliche Berechnung
wie die Ausführung, jeweils mit den zulässigen Informationen. Vor einer
Zustandsänderung prüft die Engine die aktuellen Voraussetzungen. Nach einer
Unterbrechung setzt sie am offenen Schritt fort. Sie bucht Kosten und
Wirkung jeweils einmal. Das Ereignis belegt das tatsächliche Ergebnis
für den jeweiligen Empfänger. Eine Vorhersage, eine begonnene Wahl und
eine abgeschlossene Zahlung können verschieden sein.

- **Bereits umgesetzt.** [RGE-U01](#auswertung-von-rge-u01) hat die
  Restmenge gebundener Aktionen und das Lesen von Optionskennungen
  vereinheitlicht. Die [gemeinsame Zielauswahl](../../../packages/engine/src/game/install/runner-program-install-targets.ts)
  gilt inzwischen auch für die private Suche und die verzögerte
  Installation. WNS License verwendet die vorhandene Prävention.
- **Gutschriften und Zugbeginn.** [P01 und P02](#weitere-prüfaufträge-für-dot)
  klären die offenen Vergleiche aus RGE-08 S2B-A, RGE-12 S1-A und RGE-07.
  Ein Gewinn darf erst nach der Buchung als erhalten erscheinen. Beim
  [Runner-Zugbeginn](../../../packages/engine/src/ability-engine/card-implementation-runtime-lifecycle-start.ts)
  entscheidet die vorgelagerte Fälligkeit, welche Quellen die spätere
  Reihenfolgeprüfung überhaupt erreichen.

### Gedruckte Zahlenparameter und Ziehsteuern

Die Engine liest die Zahlen von ACME Savings and Loan, Investment Firm,
City Surveillance, Hacker Tracker Central, Crybaby, Test Spin und Critical
Path Maintenance aus den jeweiligen CardSpecs. Die kanonische
[CardSpec-Validierung](../../../packages/cards/src/card-spec-validation.ts)
weist für die erweiterten Parameter negative, gebrochene, nicht endliche und
unsichere Zahlen zurück. Creditpreise und Mengen dürfen null sein; der
verpflichtende Agendapunkt-Rezpreis bleibt positiv, entsprechend dem
gemeinsamen Agendapunkt-Zahlungsowner.

[Die gemeinsame Ziehsteuer-Ableitung](../../../packages/engine/src/mechanics/runner-draw-tax.ts)
verwendet dieselben Preise in nativer Ausführung, geordneter Ressourcenquote
und side-sicherer Planung. Die KI übergibt die sichtbaren installierten
Quellen des aktuellen beziehungsweise nach Kosten projizierten Bretts.
Die Engine ermittelt die volle Zahlungsanforderung und die tatsächlichen
Credit-/Tagfolgen einer Zahlung mit den verfügbaren Credits. Archives-Abwürfe
und verdeckte Karten liefern keine Preise; gerezzte installierte
Archives-Quellen bleiben über den positiven DTO-Leser erhalten.

Die Ziehsteuer-Auswahl bindet den Preis als strukturiertes
`metadata.creditCost` an beide Alternativen, auch wenn nur der Tag wählbar
ist. Die öffentliche Quelldefinition und der Preis erreichen native und
nummerierte Angebote. DE/EN/FR verwenden diese Daten; rohe Engine-Labels sind
keine Preisquelle. Regressionen prüfen die Preise 0, 1 und 2, tatsächliche
Zahlungen, beide Spielersichten, gerenderte Chronik sowie Replay/StateHash.

### Pilot RGE-U02

Der [P2-Auftrag](https://chatgpt.com/space/page_37663f53bf748191abd1b605ee340f5c)
ist lokal geprüft und im Space abgenommen. `760c797f4c` ersetzt vier
Kopien von `runnerInstalledCardIds(state)` durch den [vorhandenen Leser](../../../packages/engine/src/mechanics/runner-installed-cards.ts).
Alle fünf geänderten Dateien stimmen mit dem geprüften Patch überein.
Elf gezielte Tests, die Typprüfung der betroffenen Dateien und die
Strukturprüfung bestanden. Es entfallen 26 Zeilen Produktcode. Eine
Zeitersparnis zur Laufzeit wurde nicht gemessen.

Die Funktion liefert eine frische Liste aus Programmen, Hardware und
Ressourcen in dieser Reihenfolge. Auf anderen Karten installierte Programme
zählen mit. Beiseitegelegte Karten zählen nicht mit. Die Aufrufer dürfen
die Liste sortieren, ohne das Rig zu verändern. Sie entscheiden weiterhin
über Kontrolle, Sichtbarkeit, Kosten und Timing. Ein weiterer Parameter
war dafür entbehrlich. Der [Leser mit Host-Parameter](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts#L1291)
bleibt außerhalb des Piloten. Die vier weiteren Vorschläge aus der
Vergleichstabelle sind mit RGE-U05 bis RGE-U08 umgesetzt.

### P2-Aufträge nach dem Piloten

Alle sechs P2-Aufträge sind lokal abgenommen. U03, U04 und U06 sind in
`e8c1746aaa` integriert, U05, U07 und U08 in `4386aaf856`.
Bei U07 und U08 ergänzte Codex die Teilrückgaben
von Dot. U05 wurde vollständig lokal umgesetzt.

| Auftrag | Ziel | Ergebnis oder nächste Prüfung |
| --- | --- | --- |
| [RGE-U03](https://chatgpt.com/space/page_0c8199f80968819193e175013d99a20f) · auf `main` | RGE-13 S1-A · Siren und A Fist in the Jar | Zwei zuvor fehlschlagende Gegenproben und sechs Kontrollen bestanden. [Grenzen der Vorschau](#auswertung-rge-13) |
| [RGE-U04](https://chatgpt.com/space/page_3447dbc66e2081919e91aed9adecab9d) · auf `main` | Mehrfachsuche bei Run-Zahlungen | Eine Liste pro Zahlungsabfrage. [Vergleich und Messwerte](#wiederholte-ausführung-prüfen) |
| [RGE-U05](https://chatgpt.com/space/page_71ca248dc9a481919a603819dcaf6be0) · auf `main` | Kartenwahl und Gebote | Zehn Zuordnungen von Optionskennungen zu Kartenwerten und drei Gebotsleser teilen jeweils eine Implementierung. Filter und Zielprüfung bleiben getrennt. |
| [RGE-U06](https://chatgpt.com/space/page_1cde239fac4c81919e7db155d7b5a0cf) · auf `main` | Kartenzähler in Zug und Run | Zug und Run verwenden die vorhandenen Zählerfunktionen. Virusbereinigung, letzter Marker, Erhalt anderer Typen, Ablehnung und Replay geprüft. |
| [RGE-U07](https://chatgpt.com/space/page_05043197d698819187e8348f35013ea5) · auf `main` | Trace-Kosten und Agendapunkte | Ein Durchlauf für deklarierte Trace-Kosten. Sieg, Anzeige und reguläres Rez-Angebot teilen die Punktesumme. Die exakte Vorschau prüft die Rohwerte. |
| [RGE-U08](https://chatgpt.com/space/page_ff5bd88c74908191896dd2782915730f) · auf `main` | Schaden in Begegnungen zusammenfassen | Die beiden Begegnungspfade teilen eine Auswertung. Eine Gegenprobe sichert den Unterschied zur allgemeinen Schadensauflösung. |

**Lokale Abnahme am 30.12.2026.** Alle vier Patchdateien für U03, U04
und U06 stimmten mit den angegebenen Prüfsummen überein. U03 liegt in
`a929960c66`. U04 und U06 ändern unterschiedliche Funktionen in derselben
Zahlungsdatei und sind zusammen in `a5777ca4e9` geprüft. Die 27 gezielten
Fälle umfassen sechs KI- und 21 Engine-Tests. Die beiden Varianten der
[Breaker-Zahlung](../../../packages/engine/src/game/run/run-counter-payment.native.test.ts)
teilen einen Testaufbau. Sowohl beim letzten Bit als auch bei Restguthaben
werden Quelle, Kontostand, Ereignis und Replay geprüft. Die gezielte
Typprüfung der acht Dateien und die Strukturprüfung bestanden.

Der [Zählerzugriff](../../../packages/engine/src/game/state/turn-flags-counters.ts)
übernimmt zwei lokale Leser, zwei Schreiber und einen Abbucher. Die
[Virusbereinigung](../../../packages/engine/src/game/turn/turn-counter-purge.native.test.ts)
erhält andere Marker. Berechtigung und Höhe der Zahlung bleiben am
jeweiligen Auslöser. Die Tests setzen bereits vorhandene Marker voraus.

Dot nutzte [`4b3d187e4a`](https://github.com/LevelX2/NETGRID/commit/4b3d187e4a3117554532f2da93d444c824080c3a).
Bei U04, U06 und der Trace-Etappe von U07 kommt der bereits integrierte
U02-Patch als Grundlage hinzu. Alle drei Teilpatches von U07 und U08
stimmten vor den lokalen Ergänzungen mit den Prüfsummen von Dot überein.

**U07 · Kosten und Punkte.** `ba5ab47a6d` vereinigt die Berechnungen.
Eine zusätzliche Gegenprobe zeigte, dass ein Kreditpreis ohne Betrag
als null durchging. Seit `40df9b554b` lehnt der [Kostenleser](../../../packages/engine/src/game/trace/trace-ability-cost.ts)
diesen Fall ab. Ausdrücklich null Credits oder alleinige Kosten durch
Erschöpfen oder Trash bleiben gültig. Die drei Filter über die Kostenliste
entfallen. Signpost, The Springboard und Back Door to Netwatch prüfen
die echten Reaktionsfenster. Für Glacier wurden Zahlung, beide
Punktestände, Ablehnung und Replay geprüft. Die [Punkteprüfung](#agendapunkte-für-rez-kosten)
beschreibt die unterschiedlichen Anforderungen an Anzeige und Vorschau.

**U08 · Abgeschlossener Schaden.** `e9f59d5a57` fasst gedruckte Effekte
und weiteren Begegnungsschaden gleich zusammen. Bei Netz-, Kern- und
Fleischschaden von 2, 1 und 3 mit fünf Abwürfen und Flatline melden
beide Auswertungen sechs Schaden. Die [Gegenprobe](../../../packages/engine/src/game/run/encounter-damage-summary.test.ts)
zeigt die Grenze. Die Begegnung meldet Fleischschaden ohne frühere
Kernwerte. Die allgemeine Auswertung behält Netzschaden und den
Kernschaden von eins samt Handlimit vier. Nur die Begegnung hat einen
Nullwert für eine leere Folge. Geprüft wurden auch Fatal Attractor,
Verhinderung, Teilersatz durch Please Don't Choke Anyone, Fortsetzung,
Spielende, öffentliche Ereignisse und Replay.

**U05 · Auswahlwerte.** `61f062a1ef` teilt die strenge Zuordnung in
Suche, Anordnung, sonstigen verdeckten Wahlen, zwei Agendafolgen,
dem bisherigen Helfer für verdeckte Karten, Korp-Zonen, zwei Laufzeitfunktionen
und Zugriff. Die ausgewählten Kennungen bestimmen die Reihenfolge.
Anzahl, Duplikate, Bindung und erlaubte Ziele werden weiterhin am
zuständigen Einstieg geprüft. Die [Begegnung](../../../packages/engine/src/game/run/encounter-resolution.ts#L1265)
filtert abweichende Werte. Ihre Aufrufer verlangen anschließend ein
installiertes Programm oder ein ICE im HQ. Die gemischte Testeingabe
belegt nur das Verhalten der Leser. Sie erlaubt keine neue Auswahl.
53 gezielte Tests umfassen unter anderem Ice Transmutation, New Blood,
Self-Modifying Code, Shock Treatment, Hijack, Test Spin, Social Engineering,
Secret Spend Compare und verdeckte Trace-Gebote.

### Karten und Funktionen aus RGE-U02

Die vier Kopien standen in den folgenden Regelpfaden. Die Tabellen ordnen
ihnen **89 unterschiedliche Kartendefinitionen** zu. Eine Karte kann in
mehreren Zeilen vorkommen. Gemeinsam ist jeweils das Ermitteln der
installierten Karten. Beispielsweise ändern Clown und Infinity Jest die
ICE-Stärke nach eigenen Regeln, verwenden aber dieselbe Liste ihrer
möglichen Quellen.

Grundlage ist die [Implementierungsregistrierung](../../../packages/engine/src/card-implementations/registry.ts)
auf `760c797f4c`. Erfasst sind Modifikatoren mit `sourceZone: runner_installed`,
passende zweckgebundene Bit-Quellen, feste Linkwerte und aktivierte
Fähigkeiten in den genannten Trace-Fenstern. Die Zuordnung beschreibt die
möglichen Quellen anhand ihrer Definition. Sie ist kein Einzeltest aller
Karten. Der allgemeine Leser selbst erfasst jede Karte im Rig.

#### Aktive Modifikatoren

[card-implementation-modifiers.ts](../../../packages/engine/src/ability-engine/card-implementation-modifiers.ts)

`activeCardImplementationModifiersForRunnerInstalled` findet die wirksamen Modifikatoren. Der Aufrufer legt fest, welche Regel er auswertet.

| Verwendung | Karten |
| --- | --- |
| Speicher (1/3) | *Little Black Box* · *Omnitech "Spinal Tap" Cybermodem* · *Cortical Cybermodem* · *Deck, The* · *Sunburst Cranial Interface* · *Arasaka Portable Prototype* · *Artemis 2020* · *Bodyweight™ Data Crèche* · *Pandora’s Deck* |
| Speicher (2/3) | *Parraline 5750* · *PK-6089a* · *Raven Microcyb Eagle* · *Raven Microcyb Owl* · *Techtronica™ Utility Suit* · *Tycho Mem Chip* · *WuTech Mem Chip* · *Zetatech Mem Chip* · *Morrow M-4* |
| Speicher (3/3) | *Aster B-3* · *Kestrel M-2* · *TENEBRUM™ Runabout* · *TENEBRUM™ Sidecar* · *Adaptek™ 2100* · *Return Channel* · *K-2 Socket Adapter* · *WuTech Memory Prototype* · *Lazarus IX* |
| Handlimit | *Little Black Box* · *Cortical Cybermodem* · *Sunburst Cranial Interface* · *Militech MRAM Chip* · *MRAM Chip* · *Vesper H-4* · *Hot-Plug Bay* · *Mailbox Zero* · *Fragment Catcher* · *The Wasteland* |
| Anzahl der Zugriffe | *HQ Interface* · *R&D Interface* |
| ICE-Stärke | *Clown* · *Infinity Jest* |
| Breaker-Stärke | *Dr. Keen's Diagnosis* · *Spindle S-2* |
| Kosten fürs Brechen | *Infinity Jest* |
| Agenda-Schwierigkeit | *Corporate Ally* · *Lars Dali, Consumer Advocate* |
| Installationskosten der Korp | *Restrictive Net Zoning* |
| Installationskosten des Runners | *Dr. Imani’s Backstreet Workshop* · *TENEBRUM™ Roundhouse* · *Adaptek™ 2100* · *Hardwired, Ripperdoc* |
| Trash-Verbot | *Infinity Jest* · *Hardwired Customization* |
| Pflicht zum Run | *Hardwired Customization* |
| Neue Datenforts sperren | *Precision Bribery* |
| Trash-Kosten | *Derek, Street Ronin* |

#### Zweckgebundene Credits

[run-duration-payment.ts](../../../packages/engine/src/game/run/run-duration-payment.ts)

`restrictedHostedCreditSourceIds` und `restrictedHostedCreditSourceMatchesUse` prüfen, welche installierten Quellen für die jeweilige Zahlung infrage kommen.

Für Breaker-Zahlungen verwendet `runnerRunRecurringCreditSourceIds` zuerst
Reserven für den laufenden Run, dann wiederkehrende und zuletzt dauerhaft
verbrauchte Bits. Innerhalb derselben Gruppe haben an den Breaker selbst
oder dessen Host gebundene Bits Vorrang. Danach folgen Killer, nicht laute
Breaker, beliebige Breaker und schließlich Quellen mit weiteren Zwecken
wie Link. Bei gleichem Rang entscheidet die Instanz-ID. So bezahlt beim
*Irren Schläger* zuerst der *Corolla-Beschleunigerchip*, während *Ganz, ganz
leise* für einen späteren Decoder verfügbar bleibt.

| Verwendung | Karten |
| --- | --- |
| Breaker im Run | *Omnitech "Spinal Tap" Cybermodem* · *Cortical Cybermodem* · *Eurocorpse (TM) Spin Chip* · *Arasaka Portable Prototype* · *Artemis 2020* · *Parraline 5750* · *Raven Microcyb Eagle* · *Aster B-3* · *Patience* · *Snowball in Beta* · *Looking Glass* · *One Hand Clapping* |
| Nicht laute Breaker | *Sunburst Cranial Interface* · *Cloak* · *Invisibility* · *Vewy Vewy Quiet* · *Raven Microcyb Owl* · *TENEBRUM™ Runabout* · *Misdirection* |
| Killer | *Corolla Speed Chip* · *ZZ22 Speed Chip* · *ZZ37 Speed Chip Prototype* |
| Link erhöhen | *Little Black Box* · *Omnitech "Spinal Tap" Cybermodem* · *Phone Freak* · *Pandora’s Deck* · *PK-6089a* · *Techtronica™ Utility Suit* · *Hell's Run* · *Return Channel* |
| Nodes trashen | *Poltergeist* |
| Upgrades trashen | *Scatter Shot* |
| Programme installieren | *Zetatech Software Installer* |
| Hardware installieren | *Diagnostic Agent* |
| Decks installieren | *Interface Upgrade* |
| Wartung | *Just-in-Case Kit* |
| Tags entfernen | *“Armadillo” Armored Road Home* · *“Drifter” Mobile Environment* |
| Ereignisse spielen | *Zetatech Portastation* |

#### Basis-Link im Trace

[base-link.ts](../../../packages/engine/src/game/trace/base-link.ts)

`quoteTraceBaseLinkChoices` und `quoteRolledTraceBaseLinkChoices` ermitteln die wählbaren Karten einschließlich der Würfelvariante.

| Verwendung | Karten |
| --- | --- |
| Basis-Link wählen | *Back Door to Rivals* · *Deck, The* · *Runner Sensei* · *Baedeker’s Net Map* · *Bakdoor™* · *Access through Alpha* · *Access to Arasaka* · *Access to Kiribati* · *Back Door to Hilliard* · *Back Door to Orbital Air* · *Submarine Uplink* · *Madame Rousseau’s House of Constructs* (Würfelwurf) · *Encryption Algorithm* · *Sita Link Chip* |

#### Sichtbare Trace-Unterstützung

[visible-runner-trace-support-quote.ts](../../../packages/engine/src/game/view/visible-runner-trace-support-quote.ts)

`visibleRunnerTraceSupportQuote` und `visibleRunnerMaximumPreRevealTraceStrength` werten die sichtbaren Optionen und Grenzen aus. Die Vorschau berücksichtigt auch feste Basis-Link-Angebote aus der vorherigen Gruppe. Verdeckte oder noch unbestimmte Unterstützung darf sie nicht als sichere Stärke ansetzen.

| Verwendung | Karten |
| --- | --- |
| Statischer Link | *Baedeker’s Net Map* · *Encryption Algorithm* |
| Link nach dem Gebot | *Back Door to Rivals* · *Deck, The* · *Runner Sensei* · *Wired Switchboard* · *Baedeker’s Net Map* · *Bakdoor™* · *Signpost* · *Access to Arasaka* · *Access to Kiribati* · *Back Door to Hilliard* · *Back Door to Orbital Air* · *The Springboard* · *Submarine Uplink* · *Encryption Algorithm* · *Sita Link Chip* |
| Erfolgreichen Trace aufheben | *Back Door to Netwatch* |

### Wo sich gemeinsame Funktionen lohnen können

Ein lokaler Vergleich der Funktionskörper ergänzt die Dateiprüfung.
Auf `d3410f0102` ergeben sich **25 Gruppen identischer Funktionskörper**
mit insgesamt 62 Funktionen in 43 Dateien. **15 Gruppen verteilen sich
auf mehrere Fachpakete.**
Auf `cc7ddd1179` waren es 26 Gruppen mit 73 Vorkommen. Der Unterschied
entspricht den elf in RGE-U01 entfernten Optionslesern. Die Tabelle
ordnet neun Gruppen in fünf Prüfungen nach Umsetzbarkeit und dem Risiko
abweichender Regeln. Gleicher Text kann andere lokale Funktionen aufrufen.
Er gibt weder die Häufigkeit der Ausführung noch die mögliche Zeitersparnis an.

| Reihenfolge | Beleg auf dem Integrationsstand | Kleinste Änderung und Gegenprobe |
| --- | --- | --- |
| 1. Installierte Runner-Karten · umgesetzt | Fünf gleiche Funktionen `runnerInstalledCardIds`, darunter der [vorhandene gemeinsame Leser](../../../packages/engine/src/mechanics/runner-installed-cards.ts) und [Run-Zahlungen](../../../packages/engine/src/game/run/run-duration-payment.ts#L159). | [Ergebnis des Piloten](#pilot-rge-u02) mit Gegenproben zu Reihenfolge, Hosts, Sonderzonen und unverändertem Rig. |
| 2. Kartenwahl und Gebote · umgesetzt | [Kartenwerte und Gebote](../../../packages/engine/src/game/choices/choice-validation.ts#L143) werden nach den Optionskennungen gelesen. | RGE-U05 teilt die Zuordnung für reine Kartenwahlen. Die [Tests](../../../packages/engine/src/game/choices/choice-validation.test.ts) trennen sie vom Filtern in Begegnungen und von ganzzahligen Geboten einschließlich null. |
| 3. Zähler verändern · umgesetzt | `setCardCounter` dreimal, `spendCardCounter` zweimal in Zug, Run und [Zustandsverwaltung](../../../packages/engine/src/game/state/turn-flags-counters.ts#L17). | RGE-U06 verwendet die gemeinsame Zustandsverwaltung. Null, letzter Marker, unzureichender Bestand und fehlende Instanz sind geprüft. |
| 4. Kosten und Punkte · umgesetzt | [Trace-Kosten](../../../packages/engine/src/game/trace/trace-ability-cost.ts) und [Punktesumme](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts#L22) sind gemeinsam nutzbar. | RGE-U07 trennt die Berechnung von Sichtbarkeit, Zahlungsrecht und Abbuchung. Die [exakte Vorschau](#agendapunkte-für-rez-kosten) braucht die ursprünglichen Werte. |
| 5. Schaden zusammenfassen · umgesetzt | [Begegnungsschaden](../../../packages/engine/src/game/run/encounter-damage-summary.ts) hat zwei Aufrufer. | RGE-U08 erhält Reihenfolge, Summen, Flatline sowie erste und letzte verfügbare Handgröße. Die [allgemeine Auswertung](../../../packages/engine/src/game/damage/damage-event-resolution.ts#L381) behält andere Angaben zu Typ und Kernschaden. |

Zu den übrigen 16 Gruppen ist jeweils ein Funktionsname als Einstieg
in die Suche angegeben. Die beiden Gruppen um `definitionForEvent` und
`definitionFor` überschneiden sich im Namen. Ihre Körper unterscheiden
sich.

- Bei **Zustand und Kartendaten** geht es um `definitionForEvent`,
  `definitionFor`, `hasHostingCycle` und `ensureSpecialZones`. Für Hostzyklen
  klären, ob die Importdiagnose unabhängig bleiben soll.
- Bei **Angeboten und Kosten** geht es um `searchStackToGripTargets`,
  `clickCostForAction`, `creditCostForAction` und
  `selfRezAdditionalCostsForIce`. Die vor Kosten geprüfte Zulässigkeit
  mit der tatsächlich bezahlten Variante vergleichen.
- Bei **Run und Zugriff** geht es um `fortRunWindowImplementationForCard`,
  `iceIsOnCurrentRunServer`, `hasRunEncounterInterventionKind`,
  `isBreachEntryHidden` und `accessQueueZone`. Insbesondere temporäre
  Begegnungen und Empfängerrechte unterscheiden.
- Bei **Ergebnis und Vergleich** geht es um `appendScoreCreditEffect`,
  `applySequencePayloadPatch` und `canonicalValue`. Öffentliche Ergebnisse,
  interne Zustandsänderung und Gleichheit der Eingaben getrennt prüfen.

**Vergleich nach U05, U07 und U08.** Von `e8c1746aaa` bis `e3c800e983`
sank die Zahl dateiübergreifender Gruppen von **22 auf 16**, die der
beteiligten Funktionen von 52 auf 36 und die ihrer Dateien von 39 auf 31.
Die sechs entfallenen Gruppen betreffen Kartenwerte, Gebote, Trace-Kosten,
Punktesumme, Restpunkte und Begegnungsschaden. Diese Messung erfasst
Quelltext, keine Laufzeit. Auf dem neuen Stand wurden 5.039 benannte
Funktionen in 987 Dateien untersucht.

**Reproduzierbarkeit.** Je Git-Stand unter `packages/engine/src` mit
TypeScript 6.0.3 alle benannten `FunctionDeclaration` mit Körper rekursiv
lesen. Für die Dateiauswahl gelten die [Ausschlüsse der Bestandsaufnahme](#weitere-wiederverwendung).
Auf `d3410f0102` sind es 5.053 Deklarationen in einer Auswahl von 985
TypeScript-Dateien. Zeilenenden auf LF setzen und `body.getText(source)`
ab 120 Zeichen einschließlich Klammern exakt gruppieren. Nur Gruppen in
mindestens zwei Dateien zählen. Der Grenzwert dient der Sichtung. Ab
300 Zeichen bleiben zehn Gruppen. Pfeilfunktionen, Methoden und bloß
sinngleiche Ausdrücke sind nicht erfasst.

### Wiederholte Ausführung prüfen

Bei den [zweckgebundenen Credits](../../../packages/engine/src/game/run/run-duration-payment.ts#L159)
liest `restrictedHostedCreditSourceIds` die aktuelle Installation einmal je
Abfrage. Der private Prüfer erhält nur Kandidaten aus genau dieser Liste.
Während des synchronen Durchlaufs ändert sich das Rig nicht. RGE-U04
entfernt daher die wiederholte Suche nach demselben Kandidaten. Bei einer
neuen Abfrage einschließlich der Abbuchung liest die Engine das Rig erneut.

Lokaler Vergleich mit `189b505a2c` am 30.12.2026 nach dem Messaufbau in
[RGE-U04](https://chatgpt.com/space/page_3447dbc66e2081919e91aed9adecab9d).
Die Varianten wurden im Speicher geladen. Nach 5.000 Aufwärmabfragen je
Variante folgten elf Runden in wechselnder Reihenfolge. Die Zeiten sind
Mediane für jeweils 10.000 synthetische Abfragen. Die Listenzählung lief
getrennt von der Zeitmessung.

| Karten im Rig | Listen vorher → nachher | Vorher | Mit U04 und U06 | Zeitrückgang |
| ---: | ---: | ---: | ---: | ---: |
| 5 | 5 → 1 | 14,03 ms | 13,13 ms | 6,4 % |
| 17 | 14 → 1 | 56,14 ms | 51,19 ms | 8,8 % |
| 49 | 38 → 1 | 179,54 ms | 151,84 ms | 15,4 % |

Auch U04 allein reduzierte die Listenanzahl auf eins. Quellenreihenfolge,
verfügbarer Betrag, Abbuchung und Folgezustand stimmten in beiden Vergleichen
überein. Die Zeiten gelten nur für diese Abfrage. Die Gesamtlaufzeit von
Partien oder KI-Entscheidungen wurde nicht gemessen.

### O6 Doppelte Abfragen in der Korp-Vorschau

Die Vorschau für Tag- und Schadensfolgen ermittelt das aktuelle
Angebot für `resolve_choice` und reicht es direkt an
[`projectPunishAction`](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts#L1163)
weiter. Vor O6 suchte die Projektion im selben Zustand für dieselbe
Seite erneut nach derselben Aktionskennung.
Die [Korp-KI](../../../packages/ai/src/runtime/ai-decision-input.ts#L171)
verwendet im Hauptaktionsfenster `withEngineFactFrameForState`.

Am 30.12.2026 auf `c33b1e991f` erfassten temporäre Messpunkte in
[acht gezielten Tests](../../../packages/engine/src/game/view/corp-punish-route-quotes.test.ts)
elf vollständige Vorschauen einschließlich Varianten. Gezählt sind nur
die beiden Abrufe pro projizierter Auswahl. Die separate Prüfung der
Startaktion ist ausgenommen.

| Vorschau | Auswahlen pro Vorschau | Erster Abruf im Rahmen, neu / kopiert | Zweiter Abruf im Rahmen, kopiert |
| --- | ---: | ---: | ---: |
| Aktivierte Trace-Folge | 3 | 2 / 1 | 3 |
| Direkte Tag-Verhinderung | 2 | 1 / 1 | 2 |
| Chance Observation, vier Varianten einzeln | 18 | 7 / 11 | 18 |
| Manhunt, Runner mit 3, 6 oder 7 Credits | 3, 6, 9 | 2 / 1, 3 / 3, 4 / 5 | 3, 6, 9 |
| Sichtbare Tag-Verhinderung nach Trace | 77 | 34 / 43 | 77 |
| Closed Accounts bei vorhandenem Tag | 0 | 0 / 0 | 0 |

Ohne Rahmen entstanden 344 Listen. Mit Rahmen ergaben die ersten Abrufe
74 Berechnungen und 98 Kopien. Die zweiten Abrufe lösten in allen 172
Fällen einen weiteren Zustandsvergleich und eine Kopie aus. Der
[selektive Abruf](../../../packages/engine/src/game/legal-actions.ts#L295)
kopiert beim Treffer nur die einzelne Aktion, behält aber die zweite
Abfrage. Die direkte Weitergabe spart alle 172 zweiten Abrufe.

**Laufzeit pro vollständiger Vorschau.** Median in Millisekunden je Prozess
(Lauf 1 / Lauf 2). Node 24.22.3, Vitest 4.1.12 unter Windows. Sechs
Varianten rotierten in 18 Blöcken mit je zwei Vorschauen pro Variante.
Nach vier bzw. acht Aufwärmrunden lief die Rotation im zweiten Prozess
rückwärts. Jeder Rahmen galt für eine Vorschau. Die Zähler und der
Ergebnisvergleich lagen außerhalb der Zeitmessung.

| Fall | Bisher | Selektiver Abruf | Direkte Weitergabe |
| --- | ---: | ---: | ---: |
| Chance Observation mit Rahmen | 6,50 / 7,56 | 6,43 / 6,98 | 5,50 / 7,05 |
| Sichtbare Verhinderung mit Rahmen | 22,72 / 22,44 | 19,81 / 21,31 | 17,67 / 18,68 |
| Chance Observation ohne Rahmen | 5,25 / 6,56 | 4,79 / 5,97 | 5,01 / 5,67 |
| Sichtbare Verhinderung ohne Rahmen | 15,75 / 13,83 | 15,20 / 14,17 | 13,75 / 14,35 |

Im Rahmen sank der Median bei direkter Weitergabe um 7 bis 15 Prozent
bzw. 17 bis 22 Prozent. Ohne Rahmen schwankte der zweite Fall bis zu
einer Verlangsamung um vier Prozent. Die Messung erlaubt keine Aussage
zur Gesamtdauer einer KI-Entscheidung oder Partie.

**Gegenproben und Umsetzung.** Im isolierten Testprozess blieben Angebote,
Auswahlbindungen, Vorschauen einschließlich Kosten, beide Spielersichten
des Ausgangszustands, Zufallsprotokolle und Hashes der projizierten
Zustände gleich. Die Eingaben blieben unverändert. Verdeckte Zwillinge
ergaben dieselbe Vorschau. Bei gleicher Version unterschied der Rahmen
abweichende Finanzierung auch nach einer Änderung am selben Zustandsobjekt.
Falsches Timing wurde abgewiesen.

**Produktive Umsetzung in `5e36643546` auf Basis von `52a65c3944`.**
Die Vorschau übergibt die gebundene `LegalAction` samt Auswahl direkt an
die Projektion. [`bindSimulatedHead`](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts#L1141)
bindet die Startaktion nach dem Ausblenden verdeckter Karten neu. Beim
Finanzierungsversuch erhält nur die Simulationskopie die benötigten
Credits. Die dort neu bestimmte Aktion gilt nur in diesem Zweig.
[Die Projektion](../../../packages/engine/src/game/apply-action.ts#L119)
prüft weiterhin Seite und Auswahl und kopiert die Aktion vor der Ausführung.
Die erneute Validierung externer Einreichungen blieb unverändert.

Der Vorher-Nachher-Vergleich umfasst 14 gezielte Tests mit 28 Aufrufen
einschließlich abgewiesener Anfragen. Die 173 projizierten Auswahlen
benötigten 173 statt 346 Angebotsabrufe. Außerhalb offener Auswahlen
sank die Zahl von 41 auf 39. Für alle 28 Aufrufe stimmten die Prüfsummen
über Vorschau, Aktionen, Auswahl, Zustands- und Zufallsdaten und beide
Ausgangssichten überein. Mit und ohne Rahmen waren die Ergebnisse gleich.
Der [Regressionstest](../../../packages/engine/src/game/view/corp-punish-route-quotes.test.ts#L1092)
ändert die Finanzierung bei gleicher Version im selben Rahmen. Acht
weitere Tests zu Trace-Profilen, Tag-Folgen, Timing und Version bestanden
ohne Messpunkte. Strikte Typprüfung beider Dateien ohne Diagnose.
Die Laufzeiten oben stammen aus dem Vorversuch.

### Weitere Doppelabfragen in Vorschauen

Am Stand `5e36643546` ergab die TypeScript-Suche 42 Abrufstellen in 22 von
166 untersuchten Dateien. Umfang unter `packages/engine/src/game` waren
`view/`, Pfade mit `quote`, `preview` oder `projection` und die
`randomized-*-selection`-Module ohne `*.test.ts`. Die Suche erfasste
`getLegalActions`, `findCurrentLegalAction`, `legalActionsFor`,
`legalActionsForState`, `runnerOffers` und `legalActions`. Temporäre
Messpunkte ordneten die Abrufe nach Aufrufstelle, Zustandsobjekt und
Seite. Die vier Befunde sind lokal bestätigt.

Am 30.12.2026 gingen die Punkte 1 und 2 als [RGE-O6-A](https://chatgpt.com/space/page_08053b74a80c819197d2e85536eb085e)
und 3 und 4 als [RGE-O6-B](https://chatgpt.com/space/page_bb6ce9a679c48191a0b20915b5e66851)
mit P2 an Dot. Beide Seiten enthalten den geprüften Diff der beiden
O6-Dateien für den [erreichbaren GitHub-Stand](https://github.com/LevelX2/NETGRID/commit/fb1e49caee68898ddaa8b6804a86c3fa64e6c67b).

**Lokale Abnahme am 30.12.2026 auf `ca7419fbb3`.** Alle sechs Anlagen
stimmen in Größe und SHA-256. Die Ausgangs- und Zielobjekte der Diffs
stimmen mit den angegebenen Git-Kennungen überein. Trotz zwischenzeitlicher
Änderungen an Chronik und StateHash ließen sich alle 45 Messabschnitte
mit ihren Abrufzahlen und Prüfsummen für Ergebnisse und Projektionsfolgen
lokal reproduzieren. Je Stand bestanden sechs Tests für A und fünf für B.
Messhilfen und Versuchsvarianten liefen nur im Testprozess.

| Fall | Abrufe vor und nach dem Versuch | Neuberechnungen mit Entscheidungsrahmen |
| --- | ---: | ---: |
| A · Chance Observation | 20 → 9 | 9 → 9 |
| A · Sichtbare Tag-Verhinderung | 79 → 36 | 36 → 36 |
| A · Bodyguard mit zwei bzw. drei Optionen | 4 → 3 bzw. 6 → 4 | 2 → 2 bzw. 3 → 3 |
| B · Zwei Auszahlungen | 6 → 5 | 3 → 3 |
| B · Hardware mit expliziter Aktionskennung und X = 1 | 2 → 1 | 1 → 1 |

Die Tabelle zählt die gesamte jeweilige Vorschau einschließlich der
Startabfragen und gegebenenfalls der erneuten Aktionsprüfung. Ohne Rahmen
sinkt die Zahl der Neuberechnungen, im Rahmen die Zahl der Trefferkopien.
Ein Zeitgewinn für eine Partie ist daraus nicht ableitbar.

**Lokale Abnahme der Umsetzungen am 30.12.2026.** Beide P2-Rückgaben
beruhen auf [42e8619f39](https://github.com/LevelX2/NETGRID/commit/42e8619f396d62668b92415ca8e448d71d915288).
Die acht Anlagen stimmen in Größe und SHA-256. Die betroffenen Dateien
waren auf `4529db89a2` gegenüber der Basis unverändert. Beide Diffs
ergaben einzeln die von Dot benannten Git-Bäume. Für die Kombination
wurden die Messungen nach den lokalen Anpassungen wiederholt.
Die Ergebnisse und Projektionsprüfsummen blieben in allen 90 Vergleichen
gleich. 23 gezielte Tests bestanden, die strikte Typprüfung der sieben
betroffenen Dateien samt Abhängigkeiten blieb ohne Diagnose. Die
Messhilfen liefen ausschließlich im Testprozess.

**[RGE-U17 · O6-A](https://chatgpt.com/space/page_4201807f90488191a0a36f2d52a47664) · `c6376eea0b`.**
Die 66 Vergleiche umfassen 382 native Projektionen.

- [Korp-Gebote und Tag-Verhinderung](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts#L1135)
  binden ein Angebot je unverändertem Wahlfenster. Jede Alternative
  startet beim selben Ausgangszustand. Gebote, Reaktionen und Folgeziele
  erhalten eigene Bindungen. Fehlt das Angebot, bleibt die Vorschau
  unvollständig. Bei direkten Tags sinkt die Zahl der Abrufe von vier auf drei.
- [Runner-Schutz](../../../packages/engine/src/game/view/runner-trash-prevention-quote.ts)
  prüft einmal pro Wahl, ob der Runner Trash verhindern kann. Erst
  die erste wählbare Option benötigt das Angebot. Fehlt es, bleibt
  `trash_prevention_quote_action_missing` erhalten. [Bodyguard mit Bank](../../../tests/maintenance-window/bodyguard/quote-window-reuse.test.ts)
  benötigt acht statt zuvor zehn Abrufe. Zielwahl und Zahlungsfenster
  bleiben unabhängig.

**[RGE-U18 · O6-B](https://chatgpt.com/space/page_33ddbf3166c081919f148db3db3ea200) · `c76a1a28cd`.**
Die 24 Vergleiche umfassen zwölf native Projektionen.

- [Government Contract](../../../packages/engine/src/game/view/corp-restricted-credit-route-quote.ts)
  verwendet dieselbe aktuelle Angebotsliste für die Suche nach Ziel und
  weiterer Auszahlung. Jede Zahlung durchläuft `applyAction` und führt
  zu neuen Angeboten. Bei fehlendem zweiten Marker sinken die Abrufe
  von vier auf drei, bei unerreichbarem Ziel von sieben auf fünf.
- Die [Startprüfung für Hardware](../../../packages/engine/src/game/view/corp-punish-route-quotes.ts#L1915)
  verwendet das bereits gebundene Angebot direkt. Die Einzelliste aus dem
  Dot-Patch entfällt. Mit und ohne vorgebundene Aktion gelten dieselben
  Bedingungen für Fähigkeit, Kosten, X und aktuelle Zielzahl. Bei
  geänderter Finanzierung oder Zielmenge zählt das aktuelle Angebot.
  X = 0 erzeugt hier keine vollständige Vorschau. Die Regressionen teilen
  sich den Aufbau der sichtbaren Hardware.

Die [Selbstschadensvorschau](#lokale-abnahme-der-selbstschadensvorschau)
teilt seit U20 den Ausgangszustand der Antworten innerhalb eines
Wahlfensters. Zufallsziehungen, Bezahlung und Spielende bleiben je Zweig
getrennt.
Verschiedene projizierte Zustände, etwa
[Rez oder Verzicht](../../../packages/engine/src/game/view/corp-aardvark-interception-quote.ts#L96),
bleiben getrennt. Aus der Anzahl der Abrufe allein folgt kein Zeitgewinn.

### P2-Aufträge aus RGE-18 und RGE-20

Am 30.12.2026 auf [GitHub-Stand e0a91791bb](https://github.com/LevelX2/NETGRID/commit/e0a91791bb0d75aa811fe02d6277f92474810523)
von Dot bearbeitet. Alle drei Patches wurden anhand von SHA-256 und
Bytezahl geprüft und auf dem Arbeitsstand ab `d3c797d7d5` lokal abgenommen.
69 gezielte Testfälle bestanden. Die strikten Typprüfungen mit 33
Einstiegen für U09/U10 und vier für U11 ergaben keine Diagnosen.

| Auftrag | Eingriff | Entscheidende Grenze |
| --- | --- | --- |
| [RGE-U09](https://chatgpt.com/space/page_c3d203d9bb6081919f66a231107a3acb) | [Neun Testhilfen](#optimierungsplan-für-testhilfen) in drei Gruppen bündeln. | Vorhandene Instanz installieren, zweite Kopie vorbereiten und Handkarte erzeugen sind verschiedene Vorgänge. |
| [RGE-U10](https://chatgpt.com/space/page_083988b1edb8819183de1a14d007a74f) | Bei `breakCurrentSubroutine` die Angebote pro Durchlauf einmal lesen und die Abfragen vorher und nachher zählen. | Nach Verstärkung neu lesen. Die Validierung in `applyAction` bleibt bestehen. |
| [RGE-U11](https://chatgpt.com/space/page_9b2c53581ad08191851bf1b5b12f5582) | [Looking Glass und Hot Plug Bay](#optimierungsplan-für-runner-vorschauen) vergleichen Forts, ICE und bekannte Karten gemeinsam. | Neue Information, Zufall und offene Wahl begrenzen beide Vorschauen. R&D und Run-Geometrie bleiben beim jeweiligen Aufrufer. |

**RGE-U09** ist in `553d0315c5` umgesetzt. Von den 58 gezielten Fällen
prüfen vier die [verdeckte Zahlungsunterstützung](../../../packages/engine/src/index-tests/mechanics/strength-counter-transfer-parameters.test.ts)
für Chinese Finger Puzzle. Auf der unveränderten Basis scheiterten beide
Preise, da der Test die erste Bankaktion auswählte und die größere Auszahlung
erwartete. [Swiss Bank Account](../../../packages/cards/src/specs/proteus/onr_proteus_152_swiss-bank-account.card-spec.ts)
bietet bei drei Credits beide Varianten an. Zwei Credits ohne Einsatz
ergeben fünf, sechs Credits bei drei Einsatz ergeben sechs. `bf7e3862d1`
prüft beide Auszahlungen mit den Preisen drei und fünf, jeweils an derselben
Quelle, einschließlich Restbetrag und Replay. Die Spielregel blieb gleich.

**RGE-U10** ist in `d9b930e4b4` umgesetzt. Juniper und Mule bestanden.
Der [Vorher-/Nachher-Vergleich](#optimierungsplan-für-testhilfen) bestätigt
die geringere Zahl von Abfragen in der Testhilfe.

**RGE-U11** ist in `7e77ef9f90` umgesetzt. Sechs Engine-Fälle und drei
native Hot-Plug-Bay-Fälle bestanden. Beide Vorschauen lieferten auch
nach Vertauschen zweier unbekannter ICE dieselbe Runner-Sicht und
dieselbe Vorschau. Die lokale Zusatzprüfung bestätigt, dass eine neue
Offenlegung oder eine geänderte sichtbare Reihenfolge die vollständige
Vorschau verhindert. Der Ausgangszustand bleibt unverändert.

### P2-Aufträge aus RGE-21 und RGE-23

Dot lieferte drei unabhängige Patches auf `e0a91791bb`. Die lokale
Prüfung ab `1106eef80f` bestätigte alle drei Prüfsummen und alle 15
Ergebnisdateien. 15 gezielte Fälle in 14 Dateien und eine separate
Replay-Gegenprobe bestanden. Die strikte Typprüfung mit 20 Einstiegen
ergab keine Diagnose.

| Auftrag | Gemeinsame Aufgabe | Entscheidende Gegenprobe |
| --- | --- | --- |
| [RGE-U12](https://chatgpt.com/space/page_4b847cb86f7881919bfc5e30e8536b9f) | Die beiden Abfragen für installierte Karten in [O5](#entscheidungen-zum-optimierungsplan) zusammenführen. | Beide Seiten und eine installierte inaktive Karte unterscheiden. Einzigartigkeit bleibt beim Aufrufer. |
| [RGE-U13](https://chatgpt.com/space/page_c085874d91ec8191bd709c7afe80bc48) | Für Pox und I Spy je einen Leser für den Zählerstand im Fort nutzen. | Zwei Forts, Entfernen und fehlender Bestand. Kosten, Aufdecken und Sichtrechte getrennt prüfen. |
| [RGE-U14](https://chatgpt.com/space/page_1b4397486bb881918c143e0be44f56e6) | Die sieben identischen [Proteus-Replay-Prüfungen](#weitere-gemeinsame-testhilfen) bündeln. | Gleicher Loganfang, erfolgreicher Nachvollzug und Endhash. Ein abweichender Endzustand muss weiterhin auffallen. |

- **U12** (`63a01013aa`) bindet beide bisherigen Zugänge an
  [hasInstalledCardDefinition](../../../packages/engine/src/game/engine-runtime-internal/lookup-runtime-services.ts#L128).
  Auch der historisch mit `runner` benannte Zugang akzeptiert beide Seiten.
  Drei Fälle prüfen Seitenbindung, die zweite Kopie, verdecktes ICE
  und die getrennte Entscheidung über einzigartige Karten.
- **U13** (`de5fe26a36`) ersetzt fünf Implementierungen durch
  [zwei Leser](../../../packages/engine/src/game/state/fort-counter-readers.ts).
  Sie unterscheiden Pox und I Spy und lesen nur das angegebene Fort.
  Fünf Fälle prüfen getrennte Bestände, die Wirkung der Installationssteuer,
  das Entfernen und die Anzeige für beide Seiten.
- **U14** (`f06be306aa`) teilt [expectReplayStable](../../../packages/engine/src/index-tests/proteus/proteus-replay-assertion.ts)
  zwischen sieben Testdateien. Der TypeScript-Vergleich bestätigt alle
  60 Aufrufe mit identischen Argumenten. Je ein echter Aufruf pro Datei
  bestand. Die isolierte Gegenprobe aus der Rückgabe prüft einen leeren
  und einen erhaltenen Loganfang. Ein zusätzlicher Korp-Credit nur im
  erwarteten Endzustand lässt die Hashprüfung wie vorgesehen scheitern.

## Auswertung RGE-23

Die lokale Abnahme der drei statischen Rückgaben RGE-21 bis RGE-23
bestätigt den [historischen Umfang](#abdeckung-und-änderungen-seit-der-beauftragung).
Alle 22 Verweise, Paketgrößen und Testdateizahlen stimmen mit den
Auftragslisten und dem Git-Bestand überein. Für 1.583 Einträge ließ sich
der historische Git-Hash direkt in der jeweiligen Belegzeile abgleichen.
Für die ersten 54 aus RGE-01 führen die Dateiverweise und Fundstellen.
Die dortige Belegform erlaubt keine gleichartige Hashprüfung.
Die [Einzelabnahmen](#lokale-abnahme-der-25-älteren-rückgaben) sind abgeschlossen.

Die acht Gruppen erklären, wo eine Regeländerung ansetzen muss.
Die 36 HIGH-Befunde sind bereits auf lokalem `main` behoben.

| Regelbereich | HIGH | Entscheidend bei der nächsten Änderung |
| --- | ---: | --- |
| Installation | 3 | Instanz, Ziel und Host auch nach einer Zwischenwahl erhalten. |
| Zusatzaktionen und Zugstart | 4 | Jede Kopie getrennt binden, verbrauchen und auslaufen lassen. |
| Unterbrechung und Abrechnung | 10 | Am offenen Schritt fortsetzen und nur tatsächlich eingetretene Folgen abrechnen. |
| Position und Zeitpunkt | 3 | Fort, ICE und aktuellen Zeitpunkt beim Ausführen erneut bestimmen. |
| Effektparameter | 2 | Die von der Regel vorgegebenen Werte vollständig weiterreichen. |
| Wahlmöglichkeiten | 2 | Jede bezahlbare Alternative anbieten und nur die gewählte ausführen. |
| Schutz und Zulässigkeit | 5 | Verhinderung, Verbote und die Sicht jedes Empfängers erhalten. |
| Zweckgebundene Kosten | 7 | Verfügbare Mittel für den konkreten Zweck bestimmen und einmal belasten. |

### Entscheidungen zum Optimierungsplan

- **O0 bis O4 sind berücksichtigt.** RGE-U01 und U02 vereinheitlichen
  Auswahlwerte und installierte Karten, U06 die Kartenzähler, U07
  Agendapunkte und Trace-Kosten, U08 abgeschlossene Schadenssummen.
  Die [lokalen Integrationsnachweise](#auftrag-und-stand) ersetzen die
  älteren Annahmen der Rückgabe zum Übernahmestand.
- **O5 ist lokal geprüft.** [U12 und U13](#p2-aufträge-aus-rge-21-und-rge-23)
  vereinheitlichen die reine Suche und das Lesen der Fortzähler.
  Einzigartigkeit, Aktivität, Steuer, Aufdecken und Entfernen bleiben
  bei der jeweils zuständigen Regel.
- **O6 und Folgearbeiten.** Die [Korp-Vorschau](#o6-doppelte-abfragen-in-der-korp-vorschau)
  reicht gebundene Aktionen direkt weiter. [U17 und U18](#weitere-doppelabfragen-in-vorschauen)
  teilen Angebote innerhalb einer unveränderten Wahl oder Zahlungsstufe.
  Die Reichweite des Entscheidungsrahmens bleibt unverändert.
- **Regelfragen.** Die [Gutschrift bei offener
  Verteilung](#weitere-prüfaufträge-für-dot) ist mit P01 geklärt.
  Die [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) enthalten die
  kombinierten Gegenproben zu RGE-09 S4A-A und RGE-15.

## Auswertung RGE-21

Alle 168 Pfade und Git-Objektkennungen stimmen mit `cc7ddd1179` überein.
167 Dateien registrieren Tests. Die [Aufbauhilfe](../../../packages/engine/src/index-tests/maintenance-window/from-prototype-to-production.test-support.ts)
für From Prototype to Production setzt die Ausgangslage künstlich.
Die Wertung selbst, veraltete Eingaben und das gespeicherte Ergebnis
lassen sich über echte Aktionen prüfen. 18 Originaldateien haben sich
bis `b19d0b6857` geändert.

Die zwei Registrierungsdateien für [Tenebrum Jukebox](../../../tests/chrysalid-matrix/tenebrum-jukebox/native-engine-regressions.ts)
und [Surge Suppressor](../../../tests/chrysalid-matrix/surge-suppressor/native-engine-regressions.ts)
verweisen auf externe Tests. Beide Ziele wurden separat abgeglichen.
Sie prüfen inzwischen die Zahlung von genau fünf Credits bzw. die
Identität der behaltenen Hardware. Sie zählen nicht als weitere
Originalpfade.

**24 gezielte Fälle bestanden.** Auf `162fe16f5d` liefen 21 Fälle zu
den drei genannten Karten, Valu-Pak und Club bei vollem Speicher,
Edgerunner, Swiss Bank, Rez-Reserven, Brecherwahl und verdeckten Zielen.
Auf `b19d0b6857` kamen drei Fälle hinzu. Die [Angebotsprüfung](../../../packages/engine/src/index-tests/mechanics/offered-actions-stay-executable.test.ts)
bindet die Installation aus dem Heap und die mehrmodige Archivaktion
an fachliche Merkmale. [TRAP](../../../packages/engine/src/index-tests/mechanics/trap-damage-return.test.ts)
wählt die tatsächliche Fall-Guy-Instanz statt ihres Anzeigetexts.

## Auswertung RGE-22

Alle 113 Testpfade und Git-Objektkennungen stimmen mit `cc7ddd1179`
überein. Acht Dateien haben sich geändert. **42 Fälle in sechs Dateien**
bestanden auf `162fe16f5d`. Diese Quellen blieben auf `b19d0b6857`
unverändert.

- [RIP-Marker](../../../packages/engine/src/index-tests/mechanics/rip-access-markers.test.ts)
  hängen von der jeweiligen Installation, dem tatsächlichen Zugriff
  und dem Rez-Zustand ab. Ein gemeinsamer Zähler entscheidet nicht,
  welche Instanzen den Effekt erhalten.
- [House of Wax](../../../packages/engine/src/mechanics/rip-house-of-wax.native.test.ts)
  kopiert Stärke. [House of Mirrors](../../../packages/engine/src/mechanics/rip-house-of-mirrors.native.test.ts)
  übernimmt ein Begegnungsprofil. Die Zahlung anhand von Rez-Kosten
  ist keine Rez-Zahlung. Die Kopierregeln bleiben getrennt.
- [Bootstrap](../../../packages/engine/src/mechanics/rip-bootstrap.native.test.ts),
  [WNS License](../../../packages/engine/src/mechanics/rip-wns-license.native.test.ts)
  und [Lingering Brain Death](../../../packages/engine/src/mechanics/rip-lingering-brain-death.native.test.ts)
  prüfen Schutz, zulässige Finanzierung und die Fortsetzung nach einer
  Wahl. Die vorhandenen Korrekturen zählen nur einmal.

### Weitere gemeinsame Testhilfen

Der TypeScript-Abgleich auf `b19d0b6857` über alle 281 Pfade ergab
**24 Gruppen mit 63 Funktionsdeklarationen**, davon 20 Gruppen in
RGE-21 und vier in RGE-22. Die Suche vergleicht Funktionskörper ab 120
Zeichen nach Zusammenziehen von Leerraum über mindestens zwei Dateien.
Sie ignoriert Signaturen, Standardwerte und äußere Bindungen.
Die beiden P2-Rückgaben auf [bc776aff0e](https://github.com/LevelX2/NETGRID/commit/bc776aff0e9208f8848339ddec07fee2ad34d0bd)
wurden am 30.12.2026 auf `d40e929d79` lokal geprüft. Vor und nach
der Umstellung bestanden dieselben 16 Fälle in fünf Dateien.
Die strikte Typprüfung der sieben geänderten Dateien und ihrer
Abhängigkeiten ergab keine Diagnose. Beide Änderungen betreffen nur Tests.

1. [RGE-U15 · Broker](https://chatgpt.com/space/page_b0e3ec4113ec8191b4c97e142bf2972d)
   (`fb40636022`). Die [gemeinsamen Broker-Hilfen](../../../packages/engine/src/test-fixtures/broker-capability-assertions.ts)
   ersetzen zwei Kopien je Funktion. Die 18 Aufrufe von
   `isBrokerCapabilityAction` filtern nach Instanz, Einzahlen oder Abheben
   und undefinierten Indizes. Die sechs Aufrufe von
   `expectCanonicalBrokerCapability` prüfen unabhängig davon, dass beide
   Indexfelder ganz fehlen. Drei Originaltests und eine Gegenprobe mit
   zwei Broker-Instanzen bestätigten die Zuordnung.
2. [RGE-U16 · Korp](https://chatgpt.com/space/page_17243b201ea08191a1d50bd768cacffb)
   (`79b92b443c`). Vier [gemeinsame Funktionen](../../../packages/engine/src/index-tests/proteus/prepared-corp-zone-fixtures.ts)
   übernehmen das Einfügen in Root, ICE, HQ und R&D für drei Proteus-Testdateien.
   Die Aufrufer behalten ihre Varianten von `removeEverywhere` und übergeben
   den Aufdeckzustand sowie „Remote“ oder „Remote 1“ für neue Forts.
   Alle 176 Aufrufe (73 Root, 49 ICE, 49 HQ, fünf R&D) blieben unverändert.
   Vier davon stammen aus dem seit Dots Basis hinzugekommenen Fall zur
   Zählerreserve. Auch die 16 Replay-Aufrufe in den beiden mit U14
   gemeinsamen Dateien stimmen überein. Neun Originaltests und drei
   Gegenproben bestätigten Reihenfolge, Aufdeckzustand und Wiederverwendung
   von Instanzen. Alle elf Zustandsfingerabdrücke blieben gleich.
3. 12 Gruppen mit 37 Deklarationen betreffen Replay. Die sieben
   identischen Proteus-Prüfungen sind [mit U14 zusammengeführt](#p2-aufträge-aus-rge-21-und-rge-23).
   Ereignisse nach Loglänge
   abzuschneiden setzt einen gemeinsamen Anfang voraus. Eine Auswahl
   nach Zustandsversion und zusätzliche Prüfungen von `validateGameState`,
   Replay-Erfolg oder Endhash haben jeweils eigene Aussagekraft.

## Auswertung RGE-20

Alle 62 Einzelbelege aus den vier Abschnitten (11, 8, 19 und 24) stimmen
in Reihenfolge und Git-Objektkennung mit dem Auftrag auf `cc7ddd1179`
überein. Auf `9185750bc1` sind 60 unverändert. Neu im
[Testhelfer](../../../packages/engine/src/test-fixtures/index-test-helpers.ts) ist die Vorbereitung
zweckgebundener Korp-Credits. Eines der zwei historischen JSON-Objekte hat
sich ebenfalls geändert. Der lokale Abgleich beider Originale beschränkte
sich auf die Git-Objektkennungen. Es gab keinen Import und kein Nachspiel.
Kein neuer HIGH- oder MEDIUM-Befund.

**Testauswahl und Importe.** `corepack pnpm --filter @netgrid/engine exec vitest list --filesOnly`
ermittelte genau die 604 aktuellen Testdateien. Gegenüber den 593
Namenskandidaten auf der Ausgangsbasis kamen elf hinzu. Keine der drei
`.test-support.ts`-Dateien erscheint als Test. Die [Vitest-Konfiguration](../../../packages/engine/vitest.config.ts)
setzt nur das Zeitlimit von 15 Sekunden. Der [Strukturcheck](engine-source-structure-guard.md#zweck)
hat einen anderen Umfang. Von 67 Hilfsmodulen unter `src` (59 aus dem
Auftrag und acht später ergänzte) erfasst er 65. Vom regulären
[Engine-Einstieg](../../../packages/engine/src/index.ts) war keines über die geprüften statischen
Importpfade erreichbar. Alle 173 gefundenen Importe der drei expliziten
[Test-Unterpfade](../../../packages/engine/package.json) verteilen sich auf
166 Importe in Testdateien und sieben in KI-Testhilfen. Den Importabgleich bei
Änderungen an den Exporten wiederholen. Die reine Dateiauswahl von Vitest
würde einen falschen Import im Produktivcode nicht erkennen.

**Aussagekraft.** Elf gezielte Fälle in acht Testdateien bestanden.
Die [Testinventur TQ-26](https://chatgpt.com/space/page_509387d5794481919c5e627622f56561)
und [Better Tests](../better-tests/better-tests.md) führen die allgemeine
Testpflege. Für die Regelengine sind folgende Grenzen wichtig.

- Bei [Marionette](../../../packages/engine/src/index-tests/mechanics/dreff-ice-return.test.ts)
  legt der Helfer ein vorhandenes Guthaben fest. Er setzt auch den gesamten
  Kontostand auf den Betrag der gewählten Quelle. Bei zwei Quellen muss
  der Aufrufer die Summe ausdrücklich herstellen. Die Gegenprobe mit
  [Government Contract](../../../packages/engine/src/game/payment/corp-general-credit-availability.test.ts)
  aktiviert die Karte und prüft, dass nur ein zusätzlich verdienter Credit
  das Entwickeln ermöglicht.
- Die [Tagvermeidung](../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture.ts) erzeugt
  eine Quelle im Heap. [Emergency Mandate](../../../packages/engine/src/index-tests/mechanics/maintenance-window-emergency-mandate.test.ts)
  prüft damit den tatsächlichen Tagempfang. Erst das [Ausspielen zweier Kopien](../../../packages/engine/src/index-tests/originalset/runner-events-hardware-programs-resources.test.ts)
  von *Total Genetic Retrofit* belegt getrennte Quellen und Reihenfolge.
- Beim [K-2 Socket Adapter](../../../packages/engine/src/test-fixtures/spare-part-memory-fixture.ts)
  laufen Installation und Bindung über echte Aktionen. Danach werden
  Programme und Speicherbelegung direkt gesetzt. Der [Test](../../../packages/engine/src/index-tests/mechanics/spare-part-memory.test.ts)
  belegt Rückgabe, Speicherbereinigung und Replay ab diesem Aufbau.
  Eine falsche Abbuchung beim Installieren der hinzugefügten Programme
  könnte er nicht erkennen.
- [Wrong Address](../../../packages/engine/src/test-fixtures/wrong-address-fixture.ts) begrenzt die Hand
  auf Kopien desselben Ereignisses. Bei einer weiteren spielbaren Karte
  die Quelle binden. Bei [All at Once](../../../packages/engine/src/test-fixtures/all-at-once-fixture.ts)
  reicht das Run-Ende für die geprüfte Wartungsfolge. Wo ausdrücklich
  der Rückzug entscheidend ist, die gewählte Aktion `jack_out` prüfen.

### Optimierungsplan für Testhilfen

RGE-U09 führt neun Implementierungen in [drei Testhilfen](../../../packages/engine/src/test-fixtures/runner-fixture-setup.ts)
zusammen. Die Teststellungen bleiben unabhängig.

1. **Eine vorhandene Instanz installieren.** `installReserveSource`
   ([Recovery Thread](../../../packages/engine/src/test-fixtures/program-reserve-fixture.ts)),
   `installMarket` ([Ring Road Grey Market](../../../packages/engine/src/test-fixtures/reserve-trade-fixture.ts)),
   `installWorkshop` ([Workshop Under Track Four](../../../packages/engine/src/test-fixtures/reserve-workshop-fixture.ts))
   und `installMemoryAdapter` ([K-2 Socket Adapter](../../../packages/engine/src/test-fixtures/spare-part-memory-fixture.ts))
   wählen dieselbe Installation über `payload.cardId`. Ein Helfer mit
   Spielzustand und Instanz genügt. Host- und Zahlungsvarianten gesondert binden.
2. **Eine Kopie vorbereiten und installieren.** Die drei lokalen
   `install`-Funktionen für [All-Night Pharmacy](../../../packages/engine/src/test-fixtures/first-damage-reward-fixture.ts),
   [Back Online](../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture.ts) und
   [Oskar Lehn, Parts Expert](../../../packages/engine/src/test-fixtures/runner-installation-reward-fixture.ts)
   holen zuerst eine noch nicht installierte Kopie auf die Hand und wählen über
   `action.source`. Neuer Zustand und gewählte Instanz müssen gemeinsam
   zurückkommen. Mit zwei gleichen Kopien prüfen, dass beide getrennt bleiben.
3. **Eine Handkarte direkt erzeugen.** [addIncomeFixtureGripCard](../../../packages/engine/src/test-fixtures/rip-runner-income.ts)
   und [addAllAtOnceGripCard](../../../packages/engine/src/test-fixtures/all-at-once-fixture.ts) legen identische
   verdeckte Instanzen an. Einen Helfer mit expliziter Instanzkennung
   verwenden. Das Verschieben einer vorhandenen Karte bleibt getrennt.

[breakCurrentSubroutine](../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts)
liest mit RGE-U10 die Angebote einmal pro Schleifendurchlauf.
`applySelectedAction` reicht die ausgewählte Aktion direkt ein. Nach
jeder Verstärkung wird neu gelesen. Drei isolierte Messfälle aus der
Dot-Rückgabe wurden vor und nach dem Patch lokal wiederholt.

| Juniper-Stellung mit zwei Brecherkopien | Angebotsabfragen vorher → nachher | Interne Validierungen vorher und nachher |
| --- | ---: | ---: |
| Sofort brechen | 2 → 1 | 1 |
| Zweimal verstärken, dann brechen | 8 → 3 | 3 |
| Kein passendes Angebot | 2 → 1 | 0 |

Brecherinstanz, Routine, Aktionsfolge, Zahlung, Fehler und Hash stimmten
überein. Gemessen wurden ausschließlich Aufrufzahlen in der Testhilfe.

## Auswertung RGE-19

Die 77 Pfade der vier Abschnitte (16, 22, 14 und 25) stimmen in Reihenfolge
und Git-Objektkennung mit dem Auftrag auf `cc7ddd1179` überein. Auf
`04eae79b26` sind 64 unverändert. Die 13 geänderten TypeScript-Dateien
betreffen vor allem Installation und Zahlung, die Fortsetzung von Auswahlen,
Zugbeginn, Forts und Virusmarker. Die Nachprüfung ergab keinen neuen HIGH-
oder MEDIUM-Befund.

**Laufzeit und Zuständigkeit.** Alle 420 Deklarationen in den
[Portbindungen](../../../packages/engine/src/game/engine-runtime-internal/runtime-port-bindings.ts)
haben genau eine gleichnamige Zuweisung aus der deklarierten Gruppe.
Nach dem Start waren alle 420 Funktionen gebunden. Der [Startpfad](runtime-port-architecture.md#komposition)
hat einen produktiven Aufrufer je Modulinstanz. Der isolierte Registry-Test
belegt nur das Verhalten der Registry. Für die echte Verdrahtung bei
Änderungen den Abgleich von Gruppe, Name und Zuweisung wiederholen.
Bei Entwicklungsmarkern prüft [applyAction](../../../packages/engine/src/game/apply-action.ts)
die [Auswahl](../../../packages/engine/src/game/choices/choice-validation.ts)
vor der Auflösung. Der [Resolver](../../../packages/engine/src/game/engine-runtime-internal/turn-corp-runtime.ts)
liest den Wert aus der angebotenen Option und prüft Bestand und Ziel.

**Lokale Nachweise.** Elf Laufzeittests und drei Tests zu Cockroach,
Incubator und Virusbereinigung bestanden. Das [Strukturskript](../../../scripts/check-engine-source-structure.mjs)
bestand den Selbsttest und erfasste 1.052 Dateien einschließlich [Testhilfen](#auswertung-rge-20)
ohne relativen Importzyklus. Seine Liste der 28 Portdateien stimmt mit den Portdateien des
Auftrags überein. Seit der Beauftragung änderte sich am Skript nur der Selbsttest.
Zur Wiederholung die fünf Testdateien der RGE-19-Liste und im
[Mechaniktest](../../../packages/engine/src/index-tests/releases/mechanic-package-smokes-v190-v191.test.ts)
die drei Fälle für zufälligen HQ-Abwurf, Würfe am Zugbeginn und Bereinigung
wählen.

Zwei zusätzliche Gegenproben liefen im Speicher. Für zwei verschiedene Seeds
wurden Pflichtziehen, Angebote, beide Spielersichten und Replay-Hashes über
Paket und Laufzeitfassade in wechselnder Reihenfolge verglichen. Das jeweils
andere Spiel blieb unverändert. Zehn Vergleiche der beiden Kartenabfragen
bei gleicher Zustandsversion ergaben dieselben erwarteten Antworten und
unveränderte StateHashes. Geprüft wurden beide Seiten, verdeckte Installation,
zwei Kopien und die Rückkehr auf die Hand. Diese Stichproben decken keine
vollständigen Partien ab.

### Optimierungsplan für die Laufzeit

1. **Doppelte Kartenabfrage erledigt.** [U12](#p2-aufträge-aus-rge-21-und-rge-23)
   führt die beiden Zugänge für installierte Karten auf eine Abfrage zurück.
   Die Einzigartigkeit prüfen weiterhin die jeweiligen Aufrufer.
2. **Brecherstärke und Hardwarekosten vereinheitlicht.**
   [U29 und U30](#lokale-abnahme-von-u29-bis-u32) teilen die Hardwarequelle
   für Preis und Beleg sowie den Leser für die aktuelle Brecherstärke
   bei Abgang und Ereignis. Die ungenutzten Parameter sind entfernt.
   Beim Runbeginn bleibt die sichtbare eigene Stärke maßgeblich.
3. **Regelsuche für Zähler gebündelt.** [U27](#lokale-abnahme-von-u26-bis-u28)
   ordnet Cockroach und Incubator die jeweilige Definition und den Zählertyp
   in einem Durchlauf zu. Bestand, Schwellen und Würfelregel bleiben
   getrennt. [U43](#lokale-abnahme-von-u43) beschränkt die Suche für
   öffentliche Zähler und Handlimit auf die passenden Regeln.

## Auswertung RGE-18

Auf `47f00288af` sind von 89 Quellen 86 unverändert. Alle 89 Einzelnachweise
und die sieben Referenzdateien stimmen mit ihren Git-Objekten auf
`cc7ddd1179` überein. Die vier Abschnitte umfassen 25, 27, 22 und 15 Pfade.
Die lokale Prüfung der Änderungen und der offenen Frage ergab keinen
neuen HIGH- oder MEDIUM-Befund.

**Lastregler (Load Regulator).** Der Name *Pressure Valve* in der Rückgabe
stammt aus dem [Dateinamen der Karte 624](../../../packages/cards/src/specs/maintenance-window/mw_c21_pressure-valve.card-spec.ts).
Der Rez kostet zwei Credits. Die Verstärkung um vier in der Begegnung
kostet keine Credits. Erst die getrennte Reparatur in der Hauptphase
kostet einen Klick und einen Credit. Die [Vorbereitung](../../../packages/engine/src/game/view/visible-encounter-strength-preparation-quote.ts)
darf die Reparatur nicht in die Begegnung einrechnen. Dots LOW-Hinweis
wird erst bei einem weiteren passenden Upgrade mit kostenpflichtiger
Stärkeaktivierung relevant. Dann nach dem Rez die frei verwendbaren
Credits wie bei [RGE-17](#auswertung-rge-17) prüfen und eine reine
Installationsreserve als Gegenfall verwenden.

**Drei Änderungen seit dem Auftrag.** Die [Trace-Vorschau](../../../packages/engine/src/game/view/visible-runner-trace-support-quote.ts)
verwendet die gemeinsamen Leser aus RGE-U02 und RGE-U07. Der
[Tag-Test](../../../packages/engine/src/game/view/tag-credit-exchange.native.test.ts)
bindet die Vermeidung an eine Quelle. Die [Ziehkosten](../../../packages/engine/src/game/view/runner-draw-tax-quote.ts)
berücksichtigen die Fortsetzung einer bereits finanzierbaren, gebundenen
Aktion. Nur deren passendes Kostenfenster wird auf der Kopie geschlossen.

**Nachweis.** Neun Engine- und 15 KI-Fälle bestanden. Geprüft wurden
unter anderem die tatsächlichen Kosten von Rez und Reparatur, Stoppwirkung
bei verschiedenen Runner-Guthaben, neue Informationen bei Installationen,
Trace-Unterstützung, Tagvermeidung und Ziehkosten mit null oder drei
Steuerquellen. Die 89 Dateinachweise belegen die statische Abdeckung.
Die Laufzeitprüfungen betreffen die genannten Gegenfälle.

### Optimierungsplan für Runner-Vorschauen

1. **Gemeinsame Prüfung nach einer Installation.** Die Vorschauen für
   [Looking Glass](../../../packages/engine/src/game/view/runner-initial-pool-install-quote.ts)
   und [Hot Plug Bay](../../../packages/engine/src/game/view/runner-pre-encounter-install-quote.ts)
   vergleichen Forts, ICE-Reihenfolge und vorher bekannte Karten im Fort
   und im Rig mit [demselben Vergleich](../../../packages/engine/src/game/view/runner-install-quote-board-comparison.ts).
   Eingaben sind der Ausgangszustand und
   die beiden bereits erzeugten Sichten. Offene Wahl, Zufall und neue
   Information müssen weiterhin zu einer unvollständigen Vorschau führen.
   R&D und Ziel im Rig bleiben beim ersten Aufrufer, laufender Run,
   angegriffenes ICE und Klickstand beim zweiten. Als Gegenproben dienen
   die Tests zu [Looking Glass](../../../packages/engine/src/game/view/runner-initial-pool-install-quote.test.ts)
   und [Hot Plug Bay](../../../packages/ai/src/runner/run-window/hot-plug-bay.native.test.ts).
2. **Automatischen Trace-Erfolg aus sichtbaren Karten bestimmen.** Zwei
   Zweige der [Gebotswirkung](../../../packages/engine/src/game/view/visible-trace-bid-effect.ts)
   und die [Startverstärkung](../../../packages/engine/src/game/view/visible-trace-start-boost.ts)
   übergeben denselben Filter für offene Runner-Karten an
   `traceAutoSuccessSource`. [U55](#gemeinsame-funktionen-aus-u55-und-u56) kapselt den Aufruf. Die
   [eigene Reaktion des Runners](../../../packages/engine/src/game/view/trace-start-reaction-quote.ts)
   benötigt die eigene Kartensicht. Sie bleibt getrennt. Die beiden
   Gebotszweige schließen einander aus. Hier sinkt der Pflegeaufwand,
   die Anzahl der Aufrufe pro Gebot bleibt gleich.
3. **Ziehzahlung fortsetzen.** [U19](#lokale-abnahme-der-ziehzahlung)
   behebt die in [P03](#weitere-prüfaufträge-für-dot) belegte Doppelkopie.
   Die Vorschau darf die private Arbeitskopie nur bei exakt gebundenem
   Kostenfenster weiterverwenden. Der
   [Zahlungstest](../../../packages/engine/src/game/payment/runner-payment-support.test.ts)
   deckt veraltete Bindungen ab.

## Auswertung RGE-17

### S2-A · Bezahlbare ICE-Verteidigung

Dot fand zwei Stellen mit derselben bedingten MEDIUM-Prognose. Der lokale
Vergleich auf `6f65f6102b` bestätigt beide Abweichungen. Die folgenden
Stellungen sind gezielte Gegenproben. Eine historische Fehlentscheidung
in einer gespielten Partie ist damit nicht belegt.

- **Sterdroid und Puzzle.** Bei fünf Credits, davon drei nur für Installation
  und Rez, hielt die KI die Vorbereitung für wirksam. Puzzle kostet zwei
  Credits. Danach sind drei übrig, aber nur zwei für die Aktivierung frei.
  Mit zwei reservierten und drei freien Credits gelingt die Folge. Sind
  zusätzlich Run-Credits beteiligt, verbraucht der Rez diese vor der Reserve.
- **Glacier.** Die Engine bot die Bewegung für einen Credit sogar dann an,
  wenn alle drei Credits reserviert waren. Ein Run-Credit genügt dagegen.
  Der anschließende Rez kostet einen Agendapunkt. Die drei reservierten
  Credits bleiben erhalten. Dieselbe Angebotsprüfung gilt für die Bewegung
  im eigenen Fort und das Bezahlen von Entwicklungsmarkern nach dem Passieren.

In `e6cdcb287d` verwenden [Stärkepuls](../../../packages/engine/src/game/view/visible-ice-strength-pulse-quote.ts)
und [Bewegung](../../../packages/engine/src/game/view/visible-mobile-ice-move-quote.ts)
gemeinsam [projectFixedDefenseIceRez](../../../packages/engine/src/game/view/visible-post-rez-run-quote.ts).
Die Vorschau führt die Zahlungen in Spielreihenfolge auf einer Kopie aus.
Bei offener Zahlungswahl wie mit *Old Server Rack* bleibt die Finanzierung
unbestätigt. Der [Vertrag zur Verfügbarkeit](README.md#sichtbare-zweckgebundene-corp-credits)
trennt den Kontostand von den für weitere Effekte verwendbaren Credits.
Aktivierte Korp-Fähigkeiten nutzen die allgemeine Zahlung ohne separate
Nachbuchung. Bei einer Bewegung im selben Fort entfällt eine doppelte
Abfrage der Kartenfähigkeit. Ein Laufzeitgewinn wurde nicht gemessen.

**Prüfung.** 34 gezielte KI-Fälle und 27 Engine-Fälle bestanden.
Sie prüfen unter anderem Angebot, Bewertung, tatsächliche Zahlung,
unveränderten Ausgangszustand, Spielersicht, öffentliche Ereignisse und
Replay mit StateHash. Die Typprüfung der zwölf geänderten TypeScript-Dateien
sowie die Engine- und KI-Strukturprüfungen bestanden.

## Auswertung RGE-16

Beide von Dot gemeldeten HIGH-Gruppen waren auf `eeeca861e7` reproduzierbar.
`17b7f0a788` behebt sie. Mit der Integration in `6f65f6102b` sind alle
**36 bestätigten HIGH-Gruppen** bis RGE-16 auf lokalem `main` korrigiert.

### S2-A · Kosten für die Umgehung von Verhinderung

Bei [TENEBRUM Sidecar](../../../tests/chrysalid-matrix/tenebrum-sidecar/engine.test.ts)
bot die Engine der Korp nach Datapool an, zwei Tags durchzulassen, obwohl
nur die drei reservierten Credits aus Government Contract übrig waren.
Ohne frei verwendbare Credits verhindert Sidecar jetzt beide Tags sofort.
Mit einem freien Credit kann die Korp null oder einen Tag durchlassen.
Vor der Zahlung prüft die Engine die verfügbare Summe erneut. Eine
inzwischen unbezahlbare Wahl lässt den Spielzustand unverändert.

Dasselbe Problem betraf [Full Body Conversion](../../../packages/engine/src/index-tests/originalset/ice-breakers.test.ts).
Die beiden Schutzwirkungen teilen die [Abbuchung](../../../packages/engine/src/game/payment/corp-run-credit-payment.ts).
Die Auswahl für körperlichen Schaden behält ihre ausdrückliche Nulloption.
Bei mehreren Schutzquellen gilt weiterhin der Gesamtpreis pro Schadenspunkt.

### S3-A · Rückgabe von Trace-Credits

Beim Abbruch des Hunter-Effekts durch Back Door to Netwatch behielt die
Korp nach einem Gebot von zwei aus fünf LDL-Credits die übrigen drei.
Jetzt rechnet der [gemeinsame Trace-Abschluss](../../../packages/engine/src/game/trace/temporary-trace-credit-lifecycle.ts)
das Restguthaben vor dem Entfernen des Trace-Zustands ab. Er gilt auch
für den normalen Abschluss und die Unterbrechung durch Schadensverhinderung.
Der Runner bezahlt und entsorgt Back Door weiterhin. Die aufgehobene
Wirkung gibt keinen Tag. Bei Verzicht auf den Abbruch gibt Hunter einen Tag.

### Gemeinsame Berechnung und Nachweis

Auch die Gebotsgrenze berücksichtigte die Installations- und Rezreserve
fälschlich. [Eine Berechnung](../../../packages/engine/src/game/trace/trace-rules-profile.ts)
gilt nun für Operationen, ICE und die Aktualisierung eines offenen Gebots.
Sie wahrt die unterschiedlichen Grenzen für offene und verdeckte Gebote.
Im [kombinierten Test](../../../packages/engine/src/game/trace/temporary-trace-credit-lifecycle.test.ts)
verbraucht ein Gebot von sechs die fünf LDL-Credits und einen der beiden
Run-Credits. Der zweite Run-Credit bezahlt Sidecar. Beide dauerhaften
Credits bleiben erhalten. Die Teststellung setzt den Run-Vorrat gezielt.

36 gezielte Fälle bestanden, einschließlich beider Sichten vor dem Abbruch,
verdeckter Gebote, Restbetrag null, unveränderter Reserven und Replay.
Die Typprüfung der zwölf geänderten Dateien und die Strukturprüfung bestanden.
Für die offene
Frage zur Wartung von Surge Suppressor gibt es aktuell keine entsprechende
Wartungsfähigkeit im CardSpec. Bei einer Erweiterung erneut prüfen.

## Auswertung RGE-15

Sechs neue Tests zeigten auf `d2ef581854` Fehler in der Verwendung
zweckgebundener Korp-Credits. `54ce0fa792` behebt beide Stellen der
HIGH-Gruppe S1A-A. Damit sind **34 HIGH-Gruppen** bis RGE-15 bestätigt
und mit `eeeca861e7` auf lokalem `main` integriert.

- **Zugriff.** Beim Angebot und vor der Zahlung entscheidet das
  [verfügbare Guthaben](../../../packages/engine/src/game/payment/corp-general-credit-availability.ts).
  Die [Run-Zahlung](../../../packages/engine/src/game/payment/corp-run-credit-payment.ts)
  verbraucht zuerst die für diesen Run gewährten Credits. Bei
  [Lingering Brain-Death](../../../packages/engine/src/mechanics/rip-lingering-brain-death.native.test.ts)
  kosten vier Credits aus einem Vorrat von sechs mit zwei Run-Credits
  genau zwei dauerhafte Credits. Zwei bleiben auch nach Runende übrig.
  Die [Vorschau](../../../packages/engine/src/game/view/visible-corp-access-damage-payment-quote.ts)
  ermittelt den temporären Anteil jetzt aus dem Run. Sie hatte zuvor
  den Trace-Vorrat verglichen. Ablehnen lässt beide Beträge unverändert.
  Die Reserve für Installation und Rez ist beim Zugriff eine gezielt
  gesetzte Testbedingung. Auch [TRAP!](../../../packages/engine/src/game/access/access-effect-handlers.test.ts)
  mit festem Preis lehnt eine nachträglich ungedeckte Zahlung ab.
- **Normale Korpwartung.** Nach der Aktivierung von Government Contract
  stehen drei Credits ausschließlich für Installation und Rez bereit.
  [Iris](../../../packages/engine/src/game/payment/corp-general-credit-availability.test.ts)
  lässt sich erst mit zwei freien Credits regulär warten. Die drei
  reservierten Credits bleiben erhalten. Bei einer
  [Ermäßigung](../../../tests/maintenance-window/extension-154.test.ts)
  gilt der reduzierte Preis gemäß [Wartungsvertrag](../card-rules/maintenance-state.md#normale-korpwartung).

**Wiederverwendung.** [Vorschau und Auflösung](../../../packages/engine/src/game/access/access-damage-package-options.ts)
berechnen für die gewählte Menge denselben Preis und Schaden aus der
Kartendefinition und prüfen sie gegen das Angebot. Die vollständige
Paketliste entsteht nur beim Öffnen der Auswahl. Die
[Wartungsaktionen](../../../packages/engine/src/game/access/maintenance-access-protection.ts)
sortieren nur wartbare Ziele und bestimmen Guthaben und mögliche
Ermäßigungen einmal je Abfrage. Eine neue Abfrage prüft den aktuellen Zustand.

27 gezielte Fälle bestanden, darunter 23 Engine-Fälle mit beiden Sichten,
Ablehnung, Runende und Replay, ein Wartungsfall und drei KI-Fälle.
Die Typprüfung der elf geänderten Dateien und die Strukturprüfung bestanden.

**Korrektur aus P28.** Bei tödlichem Schaden während der Abrechnung
entfallen nachfolgende Zahlungen. Die [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28)
belegen zwei unzulässige Folgeabbuchungen.

## Auswertung RGE-14

Auf `4386aaf856` waren alle vier HIGH-Gruppen an den fünf von Dot
genannten Stellen reproduzierbar. `dbb062e70c` korrigiert sie. Damit sind
bis RGE-14 insgesamt **33 HIGH-Gruppen** bestätigt und behoben.
Zwei zusätzliche Fehler in denselben Abläufen sind unten mit erfasst.

| Befund | Korrektur und Gegenprobe |
| --- | --- |
| S1-A · Smarteye und Viral-15 | Das [Ansehen](../../../packages/engine/src/game/run/encounter-entry.ts#L600) und die Bewegung teilen [Sperre und Rückzugspreis](../../../packages/engine/src/game/run/run-duration-payment.ts#L708). Smarteye erlaubt einen früheren Rückzug. Ein bereits fälliger Zuschlag bleibt zahlbar. Die [Probe](../../../packages/engine/src/index-tests/mechanics/run-access-multiaccess.test.ts) setzt einen Credit Zuschlag vor dem Aufdecken. Bei fehlendem Geld oder Sperre bleibt nur das Beenden der Ansicht. |
| S2-A · House of Wax, House of Mirrors und Perpetual Motion Machine | [ICE kopieren](../../../packages/engine/src/game/run/encounter-strength-copy.ts) und [eine Karte im Fort entwickeln](../../../packages/engine/src/game/run/printed-fort-advance.ts) verwenden die allgemeinen verfügbaren Korp-Credits und dieselbe [Run-Zahlung](../../../packages/engine/src/game/payment/corp-run-credit-payment.ts). Der halbe Rezpreis bei House of Mirrors bestimmt nur den Betrag. Government Contract bleibt gesperrt. Guthaben aus Executive Boot Camp wird genau einmal verbraucht. Dies gilt auch für die zusätzlich geprüfte [Zahlung bei Voicemail](../../../tests/chrysalid-matrix/voicemail/engine.test.ts), deren Restguthaben zuvor zu hoch blieb. |
| S2-B · Hecate und Dr. Dreff | Der Begegnungsbeginn bindet die ICE vor dem [Untertypwurf](../../../packages/engine/src/game/run/encounter-rolled-ice-subtype.ts). Eine aktuelle temporäre HQ-Begegnung benötigt kein Rez. Ohne Bindung gibt es keinen Wurf. Der Untertyp bleibt nach einer normalen Passage erhalten. Beim [Zonenwechsel](../../../packages/engine/src/game/state/zone-mutation.ts) verfällt er auch für temporäre ICE. Die [Gegenprobe](../../../packages/engine/src/index-tests/mechanics/dreff-ice-return.test.ts) prüft genau eine Zufallsziehung, beide Sichten, Archiv und Replay. |
| S3-A · Voicemail und Selective Power Spike | Die [bezahlte Umleitung](../../../packages/engine/src/game/run/corp-paid-run-subroutine.ts) verwendet den vollständigen Begegnungsabschluss. Vor dem Fortwechsel landet die betroffene installierte ICE einmal im Archiv. Die Korp verliert eine künftige Aktion. Das öffentliche Ereignis enthält die Folgen und die Umleitung. Die [Kombinationsprobe](../../../tests/chrysalid-matrix/selective-power-spike/engine.test.ts) beginnt mit einem bezahlten Break-Versuch und einem erfolgreichen Trace. |

43 gezielte Fälle bestanden einschließlich der regulären und temporären
Begegnungen, Abbruch, Verzicht, veränderter Zahlungsberechtigung und
Replay. Die gezielte Typprüfung der 17 Dateien und die Engine-Strukturprüfung
bestanden. Die acht Prüfungen zum gemeinsamen Suchpfad bei der Integration
von U05 zählen separat.

## Auswertung RGE-13

Alle fünf HIGH-Gruppen waren auf dem Arbeitsstand nach RGE-U02
reproduzierbar. `e26425b459` behebt sechs konkrete Fehlerstellen. S2-B
zählt als eine Gruppe mit zwei verschiedenen Zahlungswegen. Zusammen mit
den 24 früheren Gruppen sind damit 29 HIGH-Befunde lokal bestätigt und
behoben.

| Befund | Korrektur und Gegenprobe |
| --- | --- |
| S2-A · Singapore City Grid und Omni Kismet, Ph.D. | Beim [Tausch mit HQ](../../../packages/engine/src/game/run/fort-pass-window.ts) folgt die Annäherung dem neuen ICE am selben Platz. Der Tausch eines anderen Platzes lässt das aktuelle Ziel unverändert. Die verdeckte Karte bleibt geschützt. |
| S2-B · Marionette und Coyote | Die [Angebote nach der Passage](../../../packages/engine/src/game/run/run-movement.ts) berücksichtigen verwendbare Credits. Für die Korp bleiben gebundene Mittel von Government Contract gesperrt. Mittel aus Executive Boot Camp werden bei der Rücknahme nach HQ korrekt verbraucht. Coyote berücksichtigt Run-Guthaben und Ausgabenlimits. Die zugehörigen Gegenproben betreffen [Dr. Dreff](../../../packages/engine/src/index-tests/mechanics/dreff-ice-return.test.ts) und [Coyote](../../../packages/engine/src/index-tests/proteus/variable-ice.test.ts). |
| S2-C · Deus Ex Machina und Lesley Major | Die [letzte Passage](../../../packages/engine/src/game/run/ice-passage-history.ts) bleibt nach dem verpflichtenden Trash des innersten ICE belegt. Ein Abgang vor der Passage, ein anderes Fort oder ein fehlender Nachweis eröffnen kein zusätzliches Fenster. |
| S4-A · Swiss Bank Account | Die [Zahlungsprüfung](../../../packages/engine/src/game/payment/runner-payment-support.ts) lässt beide gedruckten Varianten zu, wenn sich die Rechnung noch begleichen lässt. Bei drei Credits und sechs fälligen Credits reicht die kleine Auszahlung allein nicht. Mit einer weiteren nutzbaren Quelle wie Chiba Bank Account kann sie genügen. |
| S4-B · Jayne, Apprentice Cynic und Mateo, Apprentice Incompetent | Der [bezahlte Run](../../../packages/engine/src/game/run/start-run-action-execution.ts) wartet auf die Folgen des Ressourcenabgangs. Die [Regeltests](../../../tests/chrysalid-matrix/group-6-sacrifice-cross.test.ts) prüfen Verhinderung, Verzicht, Flatline, Bindung und Replay. Die [Chronik](../../../apps/web/features/chronicle/chrysalid-matrix-jayne.test.tsx) trennt Zahlung und Start in DE, EN und FR für beide Seiten. |

**S1-A (MEDIUM) ist lokal behoben.** Bei einer dauerhaften Fortbindung
durch A Fist in the Jar zeigte die [Vorschau](../../../packages/engine/src/game/run/run-start-redirect-facts.ts)
eine unzulässige Siren-Umleitung. Damit stufte die KI den sonst sicheren
HQ-Zugriff als bedingt ein. Die [Gegenproben](../../../packages/ai/src/run-analysis/siren-redirect.native.test.ts)
belegen beides. Die native Zulässigkeit war korrekt. Ein Fehlzug in einer
gespielten Partie ist damit nicht belegt.

## Auswertung RGE-12

Die drei Abweichungen ließen sich auf `44e950fc35` mit regulären
Spielaktionen nachstellen. `eadefb0d0b` ist über `4d5175c6d7` in `main` enthalten.
Mit den 21 früheren Fällen sind damit 24 HIGH-Befunde lokal bestätigt und
behoben.

| Befund | Korrektur und Gegenprobe |
| --- | --- |
| S2A-A · Corporate Headhunters | Die [Schadensauflösung](damage-runtime-architecture.md#nicht-offensichtliche-verträge) erhält die Agenda als Quelle. Die Aktivierung zahlt einen Klick. Erst das abgeschlossene Paket senkt das Handlimit bei tatsächlichem Abwurf ohne Flatline einmal. [Gegenproben](../../../packages/engine/src/index-tests/proteus/agenda-suite.test.ts) mit Armored Fridge, PDCA und bis zu zwei Schadenspunkten decken Verzicht, Teilersatz und vollständigen Schutz ab. |
| S2A-B · Data Fort Reclamation | Nach dem Agendabudget verwenden Installation und Rez die [gemeinsame Zahlung](../../../packages/engine/src/game/payment/corp-install-rez-payment.ts). Von drei Government-Contract-Credits bleiben nach einem zusätzlichen Credit zwei übrig. Am Zugende verfallen nur diese zwei. Auch der unmittelbar anschließende Einbau zählt zum Beleg der Aktion. |
| S2B-A · Priority Requisition | Die [bestätigte ICE-Auswahl](../../../packages/engine/src/game/corp/scored-agenda/scored-agenda-free-rez-sequence.ts) endet vor dem Rez. Die Archivwahl von Scrap Eater bleibt erhalten. Verzicht auf den Rez, Hosten und Verzicht auf das Hosten sind getrennte Ergebnisse. |

Die [nativen Folgen](../../../packages/engine/src/game/corp/scored-agenda-continuations.native.test.ts)
prüfen Kontostände, Wahlgrenzen und Replay. Die [Chronik](../../../apps/web/features/chronicle/scored-agenda-continuations.test.tsx)
zeigt Quelle, tatsächlich eingetretene Folge und zulässige Ziele aus
beiden Spielersichten in DE, EN und FR. Zwei parallele Projektionen der
Rez-Auswahl sind in einer Funktion zusammengeführt.

Von den beiden MEDIUM-Gruppen ist S1-A gemeinsam mit RGE-08 S2B-A
durch [P01](#weitere-prüfaufträge-für-dot) geklärt. Die Gegenproben
umfassen auch den Aufdeckungseffekt mit Subtyp.
Bei Insider Trading (S4B-A) bleibt die Legalität trotz gekürzter
Anzeige erhalten. [P28](#lokale-abnahme-von-p28) zeigt den Unterschied
zu einem unvollständigen mechanischen Journal.

## Auswertung RGE-02 bis RGE-10

Die neun Rückgaben belegen 529 weitere eindeutige Pfade auf `cc7ddd1179`.
Zusammen mit RGE-01 sind das **629 von 1.637**. Dot meldete neun weitere
HIGH-Befunde aus der statischen Prüfung. Für die lokale Entscheidung zählt
eine ausführbare Gegenprobe auf dem aktuellen Code. Geprüfte Pfade,
bestätigte Spielfehler und die Abnahme im Space getrennt zählen.

| Fachpaket | Pfade | Ergebnis und weitere Prüfung |
| --- | ---: | --- |
| [RGE-02 · Aktionsausführung und Angebote](https://chatgpt.com/space/page_6cdb73bec55881918c3e247c69b3874b) | 43 | S3-A schützt den verdeckten Trash bei Insider Negotiations. S4-A prüft Installationsziele nach privater Suche. Interne Fehlermeldungen an der Ausgabegrenze prüfen, ein öffentliches Datenleck ist bisher unbelegt. |
| [RGE-03 · Spielersichten](https://chatgpt.com/space/page_88a0c41e55ac8191a8c7f22a674b41d6) | 32 | Kein neuer HIGH. Sichtbare Zielpositionen mit vertauschten verdeckten Karten vergleichen und private Auswahlwerte auf die berechtigte Seite begrenzen. |
| [RGE-04 · Öffentliche Ereignisse](https://chatgpt.com/space/page_c4332d239c048191adf1d297ee955702) | 48 | S1-A prüft, ob die Chronik schon beim Öffnen einer Zahlungshilfe einen Klick meldet und ihn beim Installieren erneut ausweist. Beide Ereignisse mit der tatsächlichen Zahlung vergleichen. |
| [RGE-05 · Zufall und Replay](https://chatgpt.com/space/page_a4e98c0a8830819191bc3525c6f670c7) | 20 | S1-A ist in den [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) geklärt. Aktuelle Ausführbarkeit und spätere Planung bleiben getrennt. |
| [RGE-06 · Zustandsprüfung und Lebenszyklus](https://chatgpt.com/space/page_806b1f59acfc819181f9340f28134034) | 81 | [P28](#lokale-abnahme-von-p28) bestätigt die Ablehnung falsch gebundener Zusatzaktionen (S1-A). U49 behebt die Übernahme der Pox- und Fait-Zähler bei einem neuen Fort mit gleicher ID (S2-A). |
| [RGE-07 · Fähigkeiten und Bindungen](https://chatgpt.com/space/page_205dc410eee0819183a9f3a91bc7b7cf) | 64 | Kein neuer HIGH oder MEDIUM. Valu-Pak (5/1) und Beta-of-the-Month Club (3/0) haben bewusst verschiedene Profile. Die Vermutung einer Verwechslung hat sich nicht bestätigt. |
| [RGE-08 · Effekte und Werte](https://chatgpt.com/space/page_ba648c3ec8f88191ace4890903e6f50a) | 110 | S1-A betrifft dieselbe Zielregel wie RGE-02 S4-A. S3A-A betrifft den effektiven ICE-Typ, S4A-A die freie Zählerzahl und S4B-A die erste Schadensreaktion. Vorläufige Gutschriften von Abrechnungen trennen. Zur Handreserve siehe [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28). |
| [RGE-09 · Zahlungen](https://chatgpt.com/space/page_8965ce30f544819196a3ecad86f2f214) | 64 | S1-A betrifft variable Rez-Alternativen, S4B-A die Reihenfolge der Geldquellen. S4A-A meldet zu viele zurückgegebene Credits. Siehe [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28). |
| [RGE-10 · Installation und Kartenabgang](https://chatgpt.com/space/page_8de0a94c76ec819181cc14fdaf95e9c6) | 67 | S4A-A prüft Prävention vor der Verbuchung von Bad Publicity aus WNS License. Agendaerwerb und Siegsperre getrennt belegen. |

### Lokal bestätigte Regelabweichungen

Alle neun Fehler ließen sich auf `4644402f61` nachstellen. Die Korrekturen
aus `22e2f10f2f` sind auf lokalem `main` enthalten. Die beiden
Installationswege teilen sich eine Korrektur. Zusammen mit RGE-01 sind
damit 21 HIGH-Befunde bestätigt und behoben.

| Befund | Korrektur und Gegenprobe |
| --- | --- |
| RGE-02 S3-A | [Insider Negotiations](../../../packages/engine/src/mechanics/rip-insider-negotiations.native.test.ts) lässt den Runner die Karte trashen. Verbietet Infinity Jest den Abgang, kann die Korp nur ablehnen. Bei leerem R&D darf sie annehmen. Die Prüfung vor dem Punktetransfer verhindert Teilbuchungen. |
| RGE-02 S4-A und RGE-08 S1-A | [Recombinant Source Code und The Shell Traders](../../../packages/engine/src/index-tests/originalset/runner-events-hardware-programs-resources.test.ts) binden dieselben Pflichtziele wie die reguläre Installation. Die private Suche gibt bei fehlendem ICE beide reservierten Credits zurück. Der letzte Shell-Counter bleibt bis zur gültigen Wahl liegen. Bei Speicherfreigabe bleibt das gewählte ICE erhalten. |
| RGE-08 S3A-A | [Arasaka License](../../../packages/engine/src/game/install/rip-arasaka-license.native.test.ts) prüft den für Stärke wirksamen ICE-Typ nach Würfelwurf oder Umwandlung. Nur die Grundstärke entfällt. Hecate würfelt erst bei der Begegnung. |
| RGE-08 S4A-A | [Raymond Ellison](../../../packages/engine/src/index-tests/proteus/corp-asset-upgrade-utility.test.ts) erlaubt null, einzelne oder alle Entwicklungsmarker im Quellenfort. Die Korp trasht die Quelle einmal bei der Aktivierung. Nur tatsächlich entfernte Marker erzeugen je drei Run-Credits. Nach dem Run verfällt der Rest. |
| RGE-08 S4B-A | [Through the Sparks](../../../tests/maintenance-window/through-the-sparks/engine.test.ts) wartet nach dem bezahlten Schaden auf die letzte Reaktion der All-Night Pharmacy. Nach Ziehen oder Verzicht beginnt der Run auf das gewählte Ziel genau einmal. Die Engine lost den Schaden nur einmal aus. Bei Flatline endet die Folge. |
| RGE-09 S1-A | [Forged Activation Orders](../../../packages/engine/src/index-tests/mechanics/maintenance-window-rez-reserves.test.ts) bietet die finanzierbaren Varianten von Galatea auch mit automatischen und wählbaren Rez-Reserven an. Eine offene Zahlung liefert die gebundenen Zahlungsdaten. Vollständige reine Poolzahlungen behalten ihre Ergebnisvorschau. |
| RGE-09 S4B-A | [Zahlungshilfen](../../../packages/engine/src/game/payment/runner-payment-support.test.ts) berücksichtigen, dass ein positiver Nettoerlös weitere Quellen freischaltet. Die Reihenfolge der Instanzkennungen entscheidet nicht mehr über die Finanzierbarkeit. Jede Quelle zählt einmal, der Spieler entscheidet über die tatsächliche Nutzung. |
| RGE-10 S4A-A | [WNS License](../../../packages/engine/src/mechanics/rip-wns-license.native.test.ts) nutzt beim Erwerb der Agenda die gemeinsame Prävention für vom Runner verursachte Bad Publicity. Bei Prävention bleibt die Agenda erworben, bei Verzicht erhält die Korp genau einen Punkt schlechte Publicity. Die Sperre des Agenda-Siegs gilt in beiden Fällen. |

Alle 123 gezielt ausgeführten Tests waren erfolgreich. Die betroffenen
TypeScript-Dateien und Abhängigkeiten, die Engine-Struktur, die
Auswahlquellen und die Sprachkataloge bestanden die Prüfungen.
Die [Prüfung der Menüs und Chronik](../../../apps/web/features/chronicle/continued-card-choices.test.tsx)
belegt die sichtbaren Ziele und Ergebnisse für beide Seiten in DE, EN und
FR.

Die [Korp-KI](../../../packages/ai/src/corp/defense/rez-or-trash-choice.ts)
erwartet für jede variable Rez-Variante eine vollständige
`forcedIceRezQuote`. Bei offenen Reservezahlungen liefert die Engine
`forcedIceRezPayment`. Die Planung für diese Kombination ist gesondert
zu prüfen. Für weitere Sonderinstallationen prüfen, ob sie den gemeinsamen
Zielvertrag bereits nutzen. Dazu gehören die freie Installation nach
offenem Vorzeigen und temporäre Programme aus Stack oder Heap.

### Weitere Prüfungen zu RGE-02 bis RGE-10

Von den ursprünglich sieben MEDIUM-Hinweisen einschließlich bedingter
Fälle ist RGE-08 S2B-A durch [P01](#weitere-prüfaufträge-für-dot) geklärt.
[P13](#auswertung-von-p06-bis-p10-und-p13) ordnet die übrigen Hinweise ein.

1. RGE-04 S1-A ist mit [P22](#lokale-abnahme-von-p22-bis-p24) geklärt.
   Bei Chiba und Cascade stimmen Klickverbrauch und öffentlicher Beleg überein.
2. RGE-06 S2-A ist mit U49 bei Entfernung und Wiederverwendung geprüft.
   Bei S1-A reguläre und gezielt beschädigte importierte Folgen vergleichen.
3. Die [Fachentscheidungen zu P28](#fachentscheidungen-zu-p28) für RGE-05 S1-A,
   RGE-08 S2C-A und RGE-09 S4A-A anwenden. Nur für den letzten Fall
   ist hier eine Korrektur des Produktcodes belegt.
4. Laufzeitideen erst nach einer Vergleichsmessung am selben Zustand umsetzen.

## Ergebnisse und nächste Schritte aus RGE-01

Alle zwölf neuen schwerwiegenden Befunde aus Dots statischer Prüfung
sind lokal reproduziert, behoben, gezielt nachgeprüft und auf `main`
übernommen. Das umfasst S2-A, S2-B, S3-A, S3-B, S4-A, S5-A, S5-B,
S6-A, S6-B, S7-A, S7-B und S7-D. S1-A und S6-C wurden getrennt
bearbeitet und zählen nicht zu den zwölf Fällen.

**Abgleich von RGE-01.** 28 der 100 Pfade hatten sich bis P14 verändert.
Auf `2f4c072f6e` sind es 31. Die drei weiteren Änderungen betreffen
`corp-main-actions.test.ts`, `runner-main-actions.test.ts` und
`main-action-hosts.test.ts`. Die neuen Dateien für private Einsicht,
Virusbereinigung und gehostete Installation sind im P14-Inventar
enthalten. Die [ergänzenden Gegenproben](#lokale-abnahme-der-25-älteren-rückgaben)
und P28 grenzen die verbleibenden Fragen ab.

**S2-A · Bargain with Viacox.** Bei leerem Stapel (Wurf 1) und einer
unspielbaren Handkarte (Wurf 6) blieben nach dem Verzicht fünf statt vier
Klicks. Die [Auflösung der unmöglichen Aktion](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.ts#L732)
hatte nur die Bindung entfernt. Sie verbraucht jetzt genau den gewährten
Klick. Erfüllt er bereits eine Pflichtstrafe, erlischt die Bindung bei
dieser Zahlung. Die [Regeltests](../../../packages/engine/src/index-tests/proteus/action-economy-debt-suite.test.ts)
vergleichen den leeren Stapel mit einer ziehbaren Karte und prüfen
Aktionszähler, Zufallsnachweis und Replay. Die [Chronikprüfung](../../../apps/web/features/chronicle/viacox-forfeit.test.tsx)
belegt den einmaligen Verlust aus beiden Sichten in DE, EN und FR.

**S2-B · Unterbrochene Installation.** Bei Wurf 6 verbrauchte das Öffnen
der Speicherwahl oder des Bankfensters die Bindung an die ausgewürfelte
Karte. Nach einem Abbruch konnte der Runner den fünften Klick frei nutzen.
Die [Installation](../../../packages/engine/src/game/engine-runtime-internal/card-lifecycle-runtime-hosts.ts#L266)
bucht den Klick und verbraucht die Zusatzaktion jetzt im selben Schritt.
Beide Fortsetzungen [prüfen die ursprüngliche Bindung](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.ts#L320)
vor der Zahlung. Wer bei vollem Speicher kein Programm aufgibt, behält die
Pflicht zur Installation derselben Karte. Der Wurf wird nicht wiederholt.

Die Regeltests oben prüfen Abbruch, erneuten Versuch, Zahlung über das
Chiba-Bankkonto, veränderte Quelle oder Zielkarte und Replay. Nach der
Installation bleiben vier normale Klicks. Die Chronik zeigt in beiden
Sichten in DE, EN und FR die offene Zahlung und erst danach die Installation.
Die eigene Abrechnung von Valu-Pak und Club bleibt erhalten.

**S4-A · Sneak Preview und Afreet.** Die direkte Rückgabe verschob den
vorübergehend installierten Daemon auf die Hand und ließ seine Gäste im Rig
zurück. Auch eine spätere Neuinstallation derselben Karte konnte die alte
Rückgabepflicht erben. Die [gemeinsame Programmrückgabe](turn-runtime-architecture.md#rückgabe-installierter-programme)
behandelt nun Gäste und Speicher für Zugriff und Zugende. Die
[Regeltests](../../../packages/engine/src/index-tests/mechanics/temporary-program-return.test.ts)
prüfen Stack, Heap, einfache und verschachtelte Programme, früheren Abgang,
Microtech mit Neuinstallation und Replay. Die
[Chronikprüfung](../../../apps/web/features/chronicle/temporary-program-return.test.tsx)
belegt Rückgabe und tatsächlichen Trash aus beiden Sichten in DE, EN und FR.
Auf `11025ef6ee` bestanden 45 gezielte Engine- und drei Chroniktests. Die
Kernfälle lassen sich aus dem Projektstamm einzeln wiederholen.

```powershell
corepack pnpm --filter @netgrid/engine exec vitest run src/index-tests/mechanics/temporary-program-return.test.ts
corepack pnpm --filter @netgrid/web exec vitest run features/chronicle/temporary-program-return.test.tsx
```

**S5-A · Verzögerte Agenda-Wertung.** Nach einem zweiten Run mit
Back Exit konnte die Korp dieselbe Agenda aus HQ im selben Fort neu
installieren. Der Runner erhielt trotzdem die Punkte aus dem ersten
Zugriff. Das betraf sowohl [Bizarre Encryption Scheme](../../source/Netrunner%20Errata%201.70.md#L513)
als auch die abgelehnte Programminstallation von
[Theorem Proof](../../source/Netrunner%20Errata%201.70.md#L1335).
Beide verwenden jetzt [dieselbe Vormerkung](../../../packages/engine/src/game/access/access-resolution-actions.ts).
Der [Abgang der Agenda](../../../packages/engine/src/game/state/zone-mutation.ts)
beendet sie. Ein erneuter Zugriff kann einen neuen Anspruch begründen.
Das Entfernen des Upgrades allein lässt den alten Anspruch bestehen.
Die [Regeltests](../../../packages/engine/src/index-tests/mechanics/delayed-agenda-installation.test.ts)
vergleichen auch die gesamte Runner-Sicht bei zwei verschiedenen
verdeckten Karten. Die [Chronik](../../../apps/web/features/chronicle/delayed-agenda-installation.test.tsx)
unterscheidet Aufschub, verdeckte Rückgabe und tatsächliche Wertung.

**S5-B · Territories.** Corporate Detective Agency konnte bei einem
getaggten Runner jedes der vier Territories auswählen und im Mehrfach-Trash
entfernen. Die [gemeinsame Prüfung](../../../packages/engine/src/game/install/runner-corp-trash-prohibition.ts)
prüft nun, wer die Karte trasht und welchen Schutz ihre Definition gewährt.
Sie gilt für die Basisaktion, die Zielauswahl, die erneute Prüfung und den
Einzel- und Mehrfachabgang. Der Schutz kostet nichts. Unterhalt und
Ersetzung durch ein neues Territory bleiben möglich.
Die [Regeltests](../../../packages/engine/src/index-tests/mechanics/territory-trash.test.ts)
prüfen auch eine veraltete Zielbindung und null bis zwei legale Ziele.
Die [Chronik](../../../apps/web/features/chronicle/territory-trash.test.tsx)
zeigt das tatsächliche Maximum und die wirklich entfernten Ressourcen.

Für beide Fälle bestanden auf `1e5a881676` 35 gezielte Engine- und drei
Chroniktests. Die Nachweise umfassen JSON-Replay und Zustandshash sowie
die Spielchronik aus beiden Sichten in DE, EN und FR. Für weitere
Karten mit verzögerten Effekten den Abgang und die Neuinstallation derselben
Instanz als Gegenprobe verwenden. Bei Trash-Verboten Einzel- und
Mehrfachziele mit verschiedenen Verursachern vergleichen.

**S7-A · Bootstrap.** Der direkte Trash von Black ICE überging Golden
Master Security und konnte bereits Erfolg melden, während die Korp noch
über den Schutz durch Damage Control Center entschied. [Bootstrap](../../../packages/engine/src/game/turn/runner-discard-for-root-trash.ts)
öffnet nach einem Klick und dem Abwurf einer Handkarte den
[gemeinsamen Schutz für installiertes ICE](../../../packages/engine/src/game/run/installed-ice-trash-protection.ts).
Die Korp kann Golden Master Security rezzen und den Trash für drei
Credits verhindern. Verzichtet sie darauf, kann sie das ICE mit Damage
Control Center für vier Credits schützen. Der Runner bezahlt seine Kosten
genau einmal.
Die [Regeltests](../../../packages/engine/src/mechanics/rip-bootstrap.native.test.ts)
prüfen beide Entscheidungen einzeln und zusammen, fehlende Credits und
ein inzwischen unbezahlbares Angebot. Die [Chronik](../../../apps/web/app/rip-bootstrap-chronicle.test.tsx)
trennt den bezahlten Versuch vom Ergebnis. Lässt die Korp den Trash zu,
bleibt der Runner der Verursacher.

**S7-B · Precision Bribery.** Die Korp konnte trotz aktiver Sperre über
[Data Fort Reclamation](../../../packages/engine/src/game/corp/scored-agenda/hq-to-new-remote-install-rez-sequence.ts)
ein neues Fort errichten. Die [Errata](../../source/Netrunner%20Errata%201.70.md#L614)
verlangen für die Installation ein neues Fort. Die Agenda darf im
bestehenden Fort gewertet werden. Die [Sperre](../../../packages/engine/src/game/turn/corp-data-fort-lock.ts)
unterbindet das HQ-Angebot und greift auch bei der
[Erstellung des Forts](../../../packages/engine/src/game/state/zone-mutation.ts).
Bei Sperre, fehlendem Ziel oder Verzicht gehen alle zehn temporären
Credits zurück. Eine leere Auswahl benötigt kein Fort zur Vorprüfung.
Die [Gegenproben](../../../packages/engine/src/game/turn/corp-data-fort-lock.test.ts)
prüfen die veraltete Auswahl und vergleichen die Runner-Sicht bei
ausgetauschten verdeckten Karten. Nach Entfernen der Sperre lässt sich
Data Wall installieren und für einen Credit rezzen. Die
[Chronik](../../../apps/web/features/chronicle/data-fort-reclamation.test.tsx)
nennt die Karte erst beim Rez und weist die übrigen neun Credits aus.

Auf `35be69f3db` bestanden 93 gezielte Regel- und 20 Chroniktests.
Die Gegenproben umfassen Zustandsprüfung, JSON-Replay mit identischem
Zustandshash und beide Spielersichten in DE, EN und FR. Bei weiteren
Karten mit Trash-Effekten vor der Ablage nach möglichen Schutzreaktionen
suchen. Bei Installationsfolgen Angebot, Vorprüfung und tatsächliche
Fort-Erstellung mit derselben Sperre prüfen.

**S3-A · AI Board Member.** Bei zwei gewerteten Kopien ging das zweite
Angebot nach jeder Antwort auf das erste verloren. Die
[Aktionsökonomie](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.ts#L613)
merkt sich die noch ausstehenden Agenden. Erst nach Annahme oder Ablehnung
würfelt die nächste Kopie. Jeder angenommene Klick bleibt an seine Quelle
und die gewürfelte Aktion gebunden. Die [Regeltests](../../../packages/engine/src/index-tests/proteus/action-economy-debt-suite.test.ts)
prüfen alle vier Antwortkombinationen. Bei unterschiedlichen Bindungen
kann die Korp erst den Credit nehmen und dann ziehen. Bei zwei gleichartigen
Bindungen für Credits verbraucht jede Creditaktion genau eine davon. Die alte Antwort
ist beim zweiten Angebot ungültig. [U53](#p2-aufträge-u51-bis-u54) schließt
alle Angebote vor der Pflichtziehung ab.

**S3-B · Boardwalk und Deep Thought.** Nach dem Blick ins HQ fehlte
der Blick auf die oberste Karte von F&E. Die
[Zugbeginn-Funktion](../../../packages/engine/src/game/turn/runner-start-virus-look.ts)
ermittelt die fälligen Rechte aus den gemeinsamen Viruszählern.
Diese bleiben laut [Boardwalk](../../source/Netrunner%20Errata%201.70.md#L1594)
und [Deep Thought](../../source/Netrunner%20Errata%201.70.md#L1735)
auch nach dem Abgang des Programms erhalten. Die HQ-Stichprobe erfolgt
einmal ohne Zurücklegen. Beim Bestätigen prüft die Engine die Zone und
die betrachteten Karten und setzt nur noch fällige Blicke fort.
Die [Gegenproben](../../../packages/engine/src/game/hidden-zone/private-look-source.native.test.ts)
decken auch leere Zonen, eine kleinere Hand als die Stichprobe und
nachträglich verschobene Karten ab. Eine andere oberste F&E-Karte
ändert erst beim zweiten Blick die Sicht des Runners. Die Korp erhält
in beiden Fällen dieselbe Ausgabe.

Auf `ccb897a955` bestanden nach dem Abgleich mit der parallelen
Zugbeginn-Chronik 36 gezielte Regel- und elf Chroniktests. Die
[Chronikprüfung](../../../apps/web/features/chronicle/turn-start-continuations.test.tsx)
umfasst beide Sichten in DE, EN und FR. Bei weiteren Zugbeginn-Effekten
nach Annahme und Verzicht jeweils auch vom gespeicherten Zwischenstand
aus prüfen. Ausstehende Quellen gehören zum Zustandshash. Die
Zufallsziehungen und der Endzustand müssen beim JSON-Replay übereinstimmen.

**Eigene Timingfrage.** Die [Errata zur Reihenfolge](../../source/Netrunner%20Errata%201.70.md#L170)
lassen die Seite ihre gleichzeitigen Effekte ordnen. Das
[Pflichtziehen](../../source/Netrunner%20Errata%201.70.md#L272) zählt
als Zugbeginn-Effekt und [kostet keinen Klick](../../source/Netrunner%20Errata%201.70.md#L293).
Der bestehende Ablauf bleibt bei S3 erhalten. Die Korp sieht das
Pflichtziehen zwischen erstem Wurf und erster Antwort. Der Runner sieht
HQ vor F&E. Für eine freie Reihenfolge getrennt prüfen, wie Wurf und
Antwort als zusammengehöriger Schritt vor oder nach dem Ziehen und die
privaten Blicke in beiden Reihenfolgen angeboten werden können.

**S6-A · Programme auf Daemons.** Auf einem freien Afrit erhielt die
Schwarze Witwe selbst ohne installiertes ICE ein Angebot. Bei zwei ICE
fehlte die Unterscheidung der Positionen. Das Wandelwerkzeug konnte
keinen Typ wählen. Die [gemeinsame Zielauswahl](../../../packages/engine/src/game/turn/runner-program-install-offers.ts)
gilt für das Rig, einen freien Host, eine Installation mit Programmtrash
und geordnete Hardware. Die [Bindung](../../../packages/engine/src/game/turn/runner-hosted-install-actions.ts)
hält den Host und die Pflichtwahl getrennt. Ohne passendes ICE entfällt
die Aktion. Bei der kostenlosen Neuinstallation über Electronic Registration
kann der Runner ein anderes ICE wählen und erhält genau einen Tag.

**S6-B · Pavit Bharat.** Der Run auf ein ungeschütztes Nebenfort erreichte
sofort den Zugriff. Gemäß [Errata](../../source/Netrunner%20Errata%201.70.md#L1098)
erfasst die Engine bei der Erklärung, ob dieses Fort ohne ICE war. Der
Runner kann aussteigen. Bleibt er im Run, kann die Korp für zwei Credits
rezzen und die Karten im Fort gegen gleich viele aus dem HQ tauschen.
Das [Rezfenster](run-runtime-architecture.md#allgemeine-asset-upgrade-rezfenster)
öffnet sich auch weiterhin nach dem letzten tatsächlich passierten ICE.
Ein anderes Fort und ein später entferntes ICE erfüllen die neue Bedingung
nicht. Bei Abbruch, fehlenden Credits oder veralteter Auswahl bleibt
die jeweils noch ausstehende Wirkung aus.

**S7-D · Sympathetic Vibrations.** Öffnete der kostenlose Rez von
Scrap Eater eine Archivwahl, scheiterte die Aktion mit
`temporary_named_ice_rez_window_invalid`. Die [Fortsetzung am Zugende](turn-runtime-architecture.md#kostenloser-rez-am-runner-zugende)
verbraucht die konkrete Instanz einmal. Die Korp trifft ihre Wahl,
danach folgen weitere gleichnamige Ziele oder die Ablagephase. Ein
leeres Archiv erfordert keine Wahl. Die Korp kann ein zweites ICE
ablehnen oder es ebenfalls kostenlos rezzen.

Auf `beb7d1d06d` bestanden 60 gezielte Regeltests und 29 Menü- und
Chroniktests. Die [Installations- und Forttests](../../../packages/engine/src/game/turn/hosted-install-and-fort.native.test.ts)
prüfen auch volle Runner-MU, drei Gäste auf Afrit, veraltete Ziele und
Replay. Die [Tests zum Zugende](../../../tests/chrysalid-matrix/sympathetic-vibrations/engine.test.ts)
prüfen null, ein und vier gewählte ICE, verschobene Quellen, beide
Rez-Entscheidungen und den Zugwechsel mit identischem Replay-Hash.
Die [Darstellungsprüfung](../../../apps/web/features/chronicle/hosted-install-and-rez.test.tsx)
unterscheidet alle fünf Hostvarianten und prüft die Chronik für beide
Seiten in DE, EN und FR. Verdeckte ICE bleiben über das Fort und ihre
Position erkennbar. Private Kandidaten aus HQ und Archiv bleiben verborgen.

### Weitere Prüffragen

**Abgleich mit späteren Ständen.** S6-C betrifft die Hardwarekosten von
Still Worth Something bei einer aktiven EBM-Lizenz. Der
[Kostenfilter](../../../packages/engine/src/mechanics/on-play-installed-card-cost.ts)
auf `454bcea7ea` entspricht dem korrigierten Stand aus `e3a2d88b14`
(Blob `ba0ff79d1a`). Damit entfällt ein zweiter Korrekturauftrag.
[U59 und U60](#lokale-abnahme-von-u57-bis-u60) beheben die falsche Quellzone beim
Graumarkt und die unvollständige Anzeige des Preises. Ausführung und
Zahlung waren korrekt.

**Weitere Prüfgrenzen.** S7-C betrifft die Zahl der [zulässigen ICE-Ziele](../../../packages/engine/src/game/turn/runner-fort-ice-trash-quote.ts)
im Vergleich zur [KI-Bewertung](../../../packages/ai/src/run-target/payoffs.ts).
U48 behebt den in [P28](#lokale-abnahme-von-p28) bestätigten Abbruch
der KI bei Scalper mit null erlaubten Zielen. Der getrennte
Schutzfall mit Infinity Jest bestand.
Bei der Wartung behebt [U58](#lokale-abnahme-von-u57-bis-u60) den
verspäteten Pflichtabgang von Private Kelp Tank.

Die allgemeinen Zugaktionen aus S2 und die Installationsfolgen aus
RGE-U01 haben unterschiedliche Zuständigkeiten. Gemeinsam nutzbar ist
die Abrechnung einer tatsächlich verbrauchten Aktion. Bei S3 ist die
Fortsetzung noch fälliger Quellen der gemeinsame Schritt. Die private
Einsicht und die Entscheidung über einen Zusatzklick bleiben getrennt.

**S1-C · Edgerunner.** Das [Fenster zwischen den Installationen](#fachentscheidungen-zu-p28)
ist mit U54 einschließlich der KI-Anbindung lokal abgenommen.

**Geklärt.** Bei Viacox mit Wurf 6 muss die
Korp [laut Errata](../../source/Netrunner%20Errata%201.70.md#L1569-L1578)
die ausgewählte Karte sehen können, auch wenn sie nicht spielbar ist
(S2-C). U50 stellt diese Einsicht auch nach Wiederverbindung sicher.
Der öffentliche Verlauf bleibt im geprüften Fall verdeckt.
S1-A wurde durch RGE-U01 behoben. Für die doppelt geführten Angaben
zur Berechtigung aus S1-B ist nach dem Umbau kein zusätzlicher Fehler
nachgewiesen.

## Abdeckung und Änderungen seit der Beauftragung

Die Dateilisten aus RGE-01 bis RGE-22 enthalten alle **1.637 Pfade** des
[Ausgangsstands cc7ddd1179](https://github.com/LevelX2/NETGRID/commit/cc7ddd1179dfc29a16dd80fe636469c03d26a5cb)
genau einmal. Die ursprüngliche Bestandsaufnahme bezieht sich auf diese
Version. Der Abgleich mit `b19d0b6857` ergibt 1.421 unveränderte und 216
geänderte Dateien, keine Abgänge und 26 neue Pfade. Das sind 1.663 Pfade
einschließlich der Konfiguration, davon 604 Testdateien. Gegenüber
`162fe16f5d` änderten sich ausschließlich drei Engine-Tests. Zwei gehören
zu RGE-21. In RGE-06 prüft [moveCard](../../../packages/engine/src/game/state/move-card.test.ts)
die exakte Zielzone und das Entfernen der Zähler und reservierten Credits
jetzt ausdrücklich. Für den nächsten Abgleich
`git diff --name-status cc7ddd1179 HEAD -- packages/engine/src packages/engine/vitest.config.ts`
verwenden und die Änderungen gegen die Dateiliste jedes Auftrags prüfen.

Am Prüfstand `5e36643546` stehen 1.383 unveränderten und 254 geänderten
Originalpfaden 37 neue Pfade gegenüber. Die 1.674 Pfade einschließlich
Konfiguration enthalten 608 Testdateien. Dieser Vergleich ist ein
Inventar. Die Einzelprüfung der ursprünglichen Serie bleibt an ihre Basis
gebunden. Elf neue Pfade seit `b19d0b6857` gehören zu den
[Testhilfen und Vorschauen aus U09 und U11](#p2-aufträge-aus-rge-18-und-rge-20),
[U12 bis U14](#p2-aufträge-aus-rge-21-und-rge-23),
[U15 und U16](#weitere-gemeinsame-testhilfen) sowie zur privaten
Stapelsuche mit [Mantis](../../../packages/engine/src/index-tests/mechanics/mantis-private-search.test.ts)
und [Testaufbau](../../../packages/engine/src/test-fixtures/private-stack-search-fixture.ts).
Die folgenden 26 Pfade kamen bis `b19d0b6857` hinzu.

| Fachpaket | Neuer Pfad | Entscheidende Gegenprobe |
| --- | --- | --- |
| RGE-14 | [Begegnungsschaden](../../../packages/engine/src/game/run/encounter-damage-summary.ts) und [Test](../../../packages/engine/src/game/run/encounter-damage-summary.test.ts) | Letzten Typ und früheren Kernschaden mit der allgemeinen Auswertung vergleichen. |
| RGE-16 | [Trace-Kosten](../../../packages/engine/src/game/trace/trace-ability-cost.ts) und [Test](../../../packages/engine/src/game/trace/trace-ability-cost.test.ts) | Deklarierte Null, fehlender Betrag und Kombination mit Erschöpfen oder Trash. |
| RGE-01 | [Virusbereinigung](../../../packages/engine/src/game/turn/turn-counter-purge.native.test.ts) | Klickverbrauch, entfernte und verbleibende Marker, öffentliches Ergebnis und Replay prüfen. |
| RGE-13 | [Breaker-Zahlung](../../../packages/engine/src/game/run/run-counter-payment.native.test.ts) | Letzten und vorletzten Bit-Marker mit tatsächlicher Zahlung und Replay vergleichen. |
| RGE-10 | [Installierte Runner-Karten](../../../packages/engine/src/mechanics/runner-installed-cards.test.ts) | Reihenfolge, Programme auf Hosts, beiseitegelegte Karten und unveränderte Ausgangslisten prüfen. |
| RGE-12 | [Fortsetzung von Agenden](../../../packages/engine/src/game/corp/scored-agenda-continuations.native.test.ts) | Nach dem Rez die Folgeauswahl oder die nächste Installation einschließlich Kontostand und Replay prüfen. |
| RGE-20 | [Spielaufbau für Agendafolgen](../../../packages/engine/src/test-fixtures/scored-agenda-continuations.ts) | Reguläre Aktivierung, Wertung und Auswahl aus kontrollierten Ausgangsstellungen prüfen. |
| RGE-02 | [Abrechnung der Entwicklungsmarker](../../../packages/engine/src/game/choices/advancement-run-credits.ts) | Nach der Wahl Quelle, Run, aktuelle Zähler und Fort erneut prüfen. Eine veraltete Auswahl darf keine Credits erzeugen. |
| RGE-08 | [Angebot der Entwicklungsmarker](../../../packages/engine/src/ability-engine/advancement-run-credits.ts) | Mehrere Karten desselben Forts, mehrere Marker auf einer Karte und Verzicht getrennt anbieten. |
| RGE-10 | [Installationsziele](../../../packages/engine/src/game/install/runner-program-install-targets.ts) | Fehlendes Pflichtziel, regulär ziellose Installation und gebundene Auswahl mit zwei verdeckten Positionen unterscheiden. |
| [RGE-16](https://chatgpt.com/space/page_0909730e95348191b57a62eb8ac7f8f9) | [Tagvermeidung](../../../packages/engine/src/game/damage/runner-tag-avoidance.ts) | Zwei verschiedene Quellen gewähren je einen Schutz. Der erste Tag verbraucht genau den ältesten Schutz. Quelle, verbleibende Anzahl und öffentlich sichtbarer Auslöser müssen auch nach einer Unterbrechung stimmen. |
| [RGE-20](https://chatgpt.com/space/page_096b4f3b1df88191b281d3a275e5aecd) | [Testaufbau für Tagvermeidung](../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture.ts) | Die künstlich in den Heap gelegte Quelle mit einer regulär gespielten Karte vergleichen. Der Aufbau darf eine fehlende Bindung an Instanz, Fähigkeit oder Effekt nicht verdecken. |
| [RGE-21](https://chatgpt.com/space/page_96f3823d917081918643742d383014b0) | [Regression für gebundene Programminstallationen](../../../packages/engine/src/index-tests/mechanics/restricted-program-sequence-repair.test.ts) | Valu-Pak und Club mit und ohne freie Klicks vergleichen. Eine zuvor gültige Reparatur muss während der Folge scheitern, der Stopp muss ausführbar bleiben. |
| RGE-20 | [Spielaufbau für temporäre Programme](../../../packages/engine/src/test-fixtures/temporary-program-install.ts) | Auswahl aus Stack und Heap sowie die Zielinstanz und den tatsächlich benutzten Host nachvollziehen. |
| RGE-21 | [Rückgabe temporärer Programme](../../../packages/engine/src/index-tests/mechanics/temporary-program-return.test.ts) | Früheren Abgang, Rückkehr mit verschachtelten Gästen und eine neue Installation derselben Karte unterscheiden. |
| RGE-20 | [Spielaufbau für die Rückgabe nach HQ](../../../packages/engine/src/test-fixtures/delayed-agenda-installation.ts) | Zwei Runs und die erneute Installation derselben Agenda über reguläre Aktionen erreichen. |
| RGE-21 | [Verzögerte Wertung](../../../packages/engine/src/index-tests/mechanics/delayed-agenda-installation.test.ts) | Durchgehende Installation, neuen Zugriff und Zugstart mit einer zweiten Quelle vergleichen. |
| RGE-20 | [Spielaufbau für Territory-Schutz](../../../packages/engine/src/test-fixtures/territory-trash.ts) | Das aktuelle Territory zusammen mit null bis zwei gewöhnlichen Ressourcen installieren. |
| RGE-21 | [Korp-Trash](../../../packages/engine/src/index-tests/mechanics/territory-trash.test.ts) | Alle vier Territories bei Einzel- und Mehrfachabgang sowie die zulässigen Ziele und Kosten prüfen. |
| RGE-20 | [Spielaufbau für Data Fort Reclamation](../../../packages/engine/src/test-fixtures/data-fort-reclamation.ts) | Ein bestehendes Fort über die Wertung hinaus erhalten und das neue Fort mit und ohne Precision Bribery prüfen. |
| RGE-01 | [Private Blicke am Zugbeginn](../../../packages/engine/src/game/turn/runner-start-virus-look.ts) | Zwei fällige Quellen mit den Fällen vergleichen, in denen jeweils eine der beiden Zonen leer ist. Nur die HQ-Stichprobe verbraucht Zufall. |
| RGE-20 | [Spielaufbau für Zugbeginn-Fortsetzungen](../../../packages/engine/src/test-fixtures/turn-start-continuations.ts) | Getrennte Kopien in der Wertungszone und unabhängige Viruszähler über einen echten Zugwechsel auslösen. |
| RGE-01 | [Installation und Fort-Rez](../../../packages/engine/src/game/turn/hosted-install-and-fort.native.test.ts) | Die ausführbaren Zielvarianten auf freien und vollen Hosts sowie den Zeitpunkt der Run-Erklärung mit dem letzten ICE vergleichen. |
| RGE-20 | [Spielaufbau für Daemon und Pavit](../../../packages/engine/src/test-fixtures/hosted-install-and-fort.ts) | Zwei verdeckte Positionen, keinen installierten Schutz und verschiedene HQ-Ersatzkarten mit regulären Aktionen prüfen. |

Für jede spätere Änderung prüfen, ob der betreffende Regelpfad noch
existiert und die Gegenprobe auf dem aktuellen Stand dieselbe Wirkung
hat. Neu hinzugekommene Dateien weiter separat erfassen. Regelverstöße, unspielbare Folgen, Sichtfehler und abweichende
Replays haben Vorrang vor Vereinheitlichung und Laufzeitoptimierung.

## Auswertung von RGE-U01

Die lokalen Commits `a192b60b05` und `a0420fdfb7` enthalten die
Korrektur der Installationsfolgen und die Zusammenführung der Optionsleser.
Die lokale Abnahme umfasste 243 bestandene Einzeltests. Zwei Lücken der
Rückgabe wurden vor der Übernahme geschlossen. Ein Test übergab die
Aktionszahl statt der typisierten Berechtigung. Außerdem akzeptierte die
[Importprüfung](../../../packages/engine/src/game/state-validation/turn-invariants.ts)
unter anderem `null` als Bestand oder einzelnen Eintrag. Für RGE-01 und
RGE-06 folgt daraus, auch direkte Aufrufer und beschädigte Eingaben zu
prüfen. Ein fehlender optionaler Bestand ist zulässig, ein ausdrücklich
übergebener ungültiger Bestand muss eine Diagnose liefern.

Bei [RGE-04](https://chatgpt.com/space/page_c4332d239c048191adf1d297ee955702)
den deutschen Valu-Pak-Titel separat abgleichen. Der
[Chroniktest](../../../apps/web/app/chronicle.test.ts#L6796) scheiterte
schon vor RGE-U01 mit derselben Textabweichung. Die nativen Anzeigeprüfungen
in DE, EN und FR bestanden. Zuerst öffentliches Ereignis, tatsächlichen
Anzeigetext und erwartete Formulierung vergleichen.

### Gebundene Aktionen

Im Ausgangsstand konnte [Hardwired](../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r057_hardwired-ripperdoc.card-spec.ts)
während einer [Valu-Pak-Folge](../../../packages/cards/src/specs/originalset-v1/onr_v1_117_valu-pak-software-bundle.card-spec.ts)
einen für Programminstallationen reservierten Klick verbrauchen.
Der Filter für klickpflichtige Angebote griff nur beim Kostenprofil
des [Clubs der Monatsbeta](../../../packages/cards/src/specs/chrysalid-matrix/cm_r020_beta-of-the-month-club.card-spec.ts).
Die Reparatur ließ vier Klicks bei fünf gebundenen Aktionen zurück.
Erst der angebotene Stopp scheiterte mit `ERR_INVALID_TARGET`.
Das Replay ergab trotzdem denselben StateHash. Deshalb prüft die
[native Gegenprobe](../../../packages/engine/src/index-tests/mechanics/restricted-program-sequence-repair.test.ts)
auch das Angebot, die Ablehnung einer zuvor gültigen Reparatur und den
tatsächlichen Verbrauch. Der [historische Fall 300255](https://chatgpt.com/space/page_b77ebeecae7081918956dbcbc326bfe7)
hat dieselbe Fehlermeldung. Seine Ursache bleibt offen.

Die [gemeinsame Verwaltung](../../../packages/engine/src/game/state/restricted-action-grants.ts)
führt die Restmenge für vier Karten. Valu-Pak Software Bundle gewährt
fünf Programminstallationen mit einem temporären Credit, Beta-of-the-Month
Club drei ohne diesen Credit. Edgerunner, Inc., Temps gewährt der Korp
drei Installationen. Pug Underwood, Rogue Mechanic gewährt eine optionale
Hardware-Installation. Die
[Zugarchitektur](turn-runtime-architecture.md) beschreibt die jeweiligen
Regeln. Bei neuen Karten zuerst prüfen, ob diese Profile passen.
Kartenspezifische Ereignisfelder und Bezeichnungen sind kein Beleg für
eine zweite Zustandsführung. Entscheidend ist, woraus Angebot, Zahlung,
Fortsetzung und Abschluss abgeleitet werden.

Für RGE-03, RGE-10 und RGE-19 ist die Speicherwahl die gemeinsame
Gegenprobe. Die [interne Fortsetzung](../../../packages/engine/src/game/engine-runtime-internal/card-lifecycle-runtime-hosts.ts)
muss die ursprüngliche Quelle und Restmenge wiederfinden. Weder das
[nummerierte Angebot](../../../packages/engine/src/game/player-offer.ts)
noch der [sichtbare Auswahlkontext](../../../packages/engine/src/game/view/choice-context.ts)
darf die interne Bindung preisgeben. Nach erfolgreicher Wiederaufnahme
dürfen Kosten und Aktion nur einmal verbucht sein.

### Auswahlfunktionen

Alle elf betroffenen Aufrufer verwenden jetzt [`selectedChoiceIds`](../../../packages/engine/src/game/choices/choice-validation.ts).
Der gemeinsame Leser verarbeitet die vier erlaubten Eingabeformen.
Die Eingabeprüfung weist insbesondere Mischformen und doppelte Optionen
ab. Welche Ziele zulässig sind, in welcher Reihenfolge sie verarbeitet
werden und wie die Aktion fortgesetzt wird, entscheiden weiterhin die
jeweiligen Regelpfade.

Die elf Kopien lasen ausschließlich die ausgewählten Optionskennungen.
Zehn hießen `selectedChoiceIds`, eine `selectedChoiceOptionIds`. Die
folgende Zuordnung nennt je Datei Beispiele aus den CardSpecs. Mehrere
Karten können über denselben Aufrufer laufen.

| Aufrufer | Beispiele | Wofür die Auswahl verwendet wird |
| --- | --- | --- |
| [Ziehersatz](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts) | Strategic Planning Group | Gezogene Karte unter R&D legen |
| [Zugbeginn](../../../packages/engine/src/game/corp/scored-agenda/scored-agenda-start-draw-choice-sequence.ts) | Employee Empowerment · Employee-Owned Franchise | Optional ziehen oder das reguläre Ziehen gegen einen Marker auslassen |
| [ICE markieren](../../../packages/engine/src/game/corp/scored-agenda/scored-rezzed-ice-mark-modifier-sequence.ts) | Ice Transmutation | Gerezztes ICE für den Modifikator wählen |
| [ICE aufdecken](../../../packages/engine/src/game/corp/scored-agenda/subtype-reveal-economy-sequence.ts) | Encryption Breakthrough · Superior Net Barriers | Installiertes ICE nach Subtyp für Credits aufdecken |
| [Reihenfolge](../../../packages/engine/src/game/hidden-zone/arrange-choice-handlers.ts) | New Blood | Installiertes ICE verdecken und neu ordnen |
| [Korp-Zonen](../../../packages/engine/src/game/hidden-zone/corp-zone-choice-handlers.ts) | Corporate Downsizing | Agenden aus HQ für die Rückgabe nach R&D wählen |
| [Verdeckte Wahl](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts) | Social Engineering | Geheime Ausgabe einschätzen und Ziel für das Umgehen wählen |
| [Suche](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts) | Self-Modifying Code · Airport Locker | Karte im Stack für die Installation wählen |
| [Begegnung](../../../packages/engine/src/game/run/encounter-resolution.ts) | Viral 15 | Nach der Passage ein Programm zum Trashen wählen |
| [Sonderfenster](../../../packages/engine/src/game/run/encounter-special-windows.ts) | Möbius | Rücksprung zum äußersten ICE abwickeln |
| [Fort und Run](../../../packages/engine/src/game/run/fort-run-side-families.ts) | Aardvark · Hammer | Abfangen oder Verlust von Stealth-Credits auflösen |

Die elf entfernten Kopien verteilen sich auf RGE-11 (5), RGE-12 (3),
RGE-13 (1) und RGE-14 (2). Den früheren Duplikationsbefund beim
Gesamtabgleich einmal als erledigt führen. Abweichungen bei erlaubten
Zielen, Abbruch oder Wiederaufnahme bleiben eigenständige Prüffragen.

## Weitere Wiederverwendung

Im Ausgangsstand enthielten 21 von 980 untersuchten TypeScript-Dateien
Schreibweisen von Valu-Pak und 15 solche von Edgerunner Temps. Ausgenommen
waren Tests, Testhilfen, die Verzeichnisse `index-tests`, `test` und
`test-fixtures` sowie `test-rules-scenarios.ts`. Die Treffer enthalten
auch Ausgabetexte. Maßgeblich für eine Zusammenführung sind gleiche
Regelentscheidungen und Zustandsänderungen.

| Reihenfolge | Beleg und Risiko | Vorschlag und Abnahme |
| --- | --- | --- |
| Wiederverwendung · umgesetzt | [RGE-09](https://chatgpt.com/space/page_8965ce30f544819196a3ecad86f2f214) umfasst die verfügbare Punktzahl für Rez-Kosten. | RGE-U07 teilt Restwert und Summe im regulären Spiel. Die strengere Vorschau prüft die Angaben vor jeder Begrenzung. |
| Bei weiterer Nutzung · mittel | [Strategic Planning Group](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts) teilt bereits die Ermittlung der Quelle für Vorschau und Ziehen. Prompt, Choice und Ergebnisfelder nennen die Karte. [Crash Everett](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) hat andere Zielzonen und Auswahlmöglichkeiten. | RGE-11 belegt als gemeinsamen Schritt bei positiver Ziehzahl eine zusätzliche Karte und eine Pflichtwahl aus den tatsächlich gezogenen Karten. [P27](#lokale-abnahme-von-p27) bestätigt unterschiedliche Zielzonen, Sicht, Reaktionen und Folgen bei leerem Deck. Den Abschluss getrennt lassen. Bei Strategic Planning Group die bereits gebildete Menge gezogener Instanzen für den Abschluss wiederverwenden. |
| Bewusst speziell lassen | [Murphy](../../../packages/engine/src/mechanics/murphy-program-markers.ts) reagiert auf bezahlte Programmfähigkeiten und würfelt pro Marker. [Trode Set](../../../packages/engine/src/game/run/trode-set.ts) erkennt die Quelle schon am mechanischen Merkmal. | Kartennamen im Dateinamen sind allein kein Mangel. Gemeinsame Zählermutation, Zufallsnachweis und Verhinderung nutzen. Eigene Auslöser und abweichende Subroutinenregeln erhalten. |

### Agendapunkte für Rez-Kosten

Im [Rez-Angebot](../../../packages/engine/src/game/payment/corp-rez-cost.ts#L1359)
überspringt `corpAgendaPointTotalForRezCost` eine fehlende Instanz und
rundet Werte ab. Die [Vorschau](../../../packages/engine/src/game/payment/corp-rez-cost.ts#L1378)
meldet bei unvollständigen oder widersprüchlichen Daten über
`exactCorpAgendaPointTotalForRezCost` eine unvollständige Berechnung.
Sieg, Spielersicht und reguläres Rez-Angebot teilen
[`remainingScoredAgendaPoints`](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts#L36)
und die Summe samt Bonus. Die Spielersicht berücksichtigt die wirksame
Definition, die Siegprüfung die gedruckte. Die exakte Vorschau bleibt
bei fehlender Instanz, Überziehung oder Bruchteilen auch mit einem
ausreichenden Bonus unvollständig.

- **Rechenprobe.** Zwei gedruckte Punkte plus ein Marker abzüglich
  zweier verbrauchter Punkte ergeben einen Restpunkt. Mit einem Bonuspunkt
  hat die Korp zwei verfügbare Punkte. Die [Glacier-Probe](../../../packages/engine/src/game/payment/corp-rez-cost.test.ts)
  vergleicht Angebot, Vorschau und Abbuchung für einen Punkt Kosten
  bei null, zwei und drei verfügbaren Punkten. Abgelehnte Zahlungen
  lassen Bonus und Karten unverändert.
- **Grenze der Wiederverwendung.** Die [Korp](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts#L50)
  verbraucht zuerst Bonuspunkte und kann mehrere Agenden belasten. Die
  [Runner-Installation](../../../packages/engine/src/game/install/runner-install-agenda-cost.ts#L19)
  sucht eine einzelne ausreichende Agenda. Zwei Karten mit je einem
  Restpunkt und eine Forderung von zwei Punkten unterscheiden beide
  Verfahren bereits auf Funktionsebene. Die Auswahl der zahlenden Karten
  bleibt deshalb getrennt.

## Aufwand je Entscheidung messen

Gemessen wurde die Ausgangsstellung der Valu-Pak-Gegenprobe mit Seed
`engine-review-vp-1` vor der ersten Kreditaktion. Die Runner-Hauptphase
hatte vier Klicks, 41 Karteninstanzen, vier Journaleinträge und 16 Angebote.
Node 24.22.3 unter Windows, TypeScript über `tsx`. Nach 20 Aufwärmungen
je Variante wurden 15 Blöcke mit je 20 Durchgängen in rotierender
Reihenfolge gemessen. Median in Millisekunden pro Durchgang, für fünf
Abrufe jeweils die Summe. Der Rahmen wurde pro Durchgang neu geöffnet.

| Abfrage | Ein Abruf | Fünf Abrufe desselben Zustands |
| --- | ---: | ---: |
| Alle Angebote direkt | 0,255 | 1,022 |
| Alle Angebote mit `withEngineFactFrame` | 0,372 | 0,608 |
| Alle Angebote mit `withEngineFactFrameForState` | 0,448 | 0,628 |
| Letzte Aktion direkt suchen | 0,246 | 1,018 |
| Letzte Aktion im gemeinsamen Rahmen suchen | 0,374 | 0,449 |

Die Ergebnisse der jeweiligen Varianten waren strukturell gleich und
der StateHash blieb unverändert. Der [Entscheidungsrahmen](../../../packages/engine/src/game/engine-fact-frame.ts)
bezahlt beim ersten Lesen für Snapshot und Kopie. Wiederverwendung kann
diesen Aufwand ausgleichen. Aus einer Stellung lässt sich keine
Beschleunigung für ganze Partien ableiten.

**Weitere Messungen.** [O6](#o6-doppelte-abfragen-in-der-korp-vorschau)
erfasst die Abrufe innerhalb einer konkreten Vorschau.
[P09](#auswertung-von-p06-bis-p10-und-p13) vergleicht Hauptphase,
ICE-Auswahl und Zahlung mit kurzer und langer Historie. [P25](#lokale-abnahme-von-p25)
trennt am KI-Einstieg Speicherbedarf, Erzeugung, Vergleich, Kopien
und Ereignisprojektion. [U44 und U45](#gemeinsame-lokale-abnahme-von-u44-und-u45)
bestätigen die Wiederverwendung von Regelfakten innerhalb der Eingabe
und von Ereignissen innerhalb des Simulationslaufs.
Nur bei wiederholbarem Vorteil die Reichweite der Wiederverwendung
ändern. Gleiche Version bei anderer Finanzierung, verdeckter Karte oder
anderem Geschwisterzweig muss verschiedene Ergebnisse erlauben.

## Fortsetzung und Aufbewahrung

1. Zuerst diese Seite, den [Entwicklungsstatus](../../entwicklungsstatus.md#proper-engine)
   und die zugehörige Dot-Seite lesen. Prüfstand, offene Pfade und Ausgangscommit
   vergleichen. Bei abweichenden Angaben die konkreten Dateinachweise zählen.
   Für Proper Engine übernimmt Dot die eigenständig in der Cloud
   ausführbaren Prüfserien und Gegenproben. Codex grenzt die Aufträge ab,
   stellt die Quellen bereit und prüft die Rückgaben gezielt gegen den
   aktuellen lokalen Stand. Gültige Nachweise wiederverwenden. Lokal
   verbleiben insbesondere nicht übertragbare Messungen und die Integration.
2. Die Regel aus CardSpec und Errata gegen das aktuelle Angebot, die
   Zustandsänderung und die sichtbare Folge prüfen. Eine Vermutung bleibt
   bis zur Reproduktion als solche gekennzeichnet. Die
   [Testregeln](../../runbooks/testing.md) bestimmen die gezielte Prüfung.
3. Je Etappe hier Ergebnis, Entscheidung, Gegenprobe und offene Grenze
   fortschreiben. Auch Vorschläge zur Vereinfachung ohne Regelverstoß
   und begründete Ausnahmen im [Optimierungsplan](#optimierungsplan-über-paketgrenzen-hinweg)
   festhalten. Den nächsten Einstieg im Projektstatus abgleichen.
   Gemeinsame Regeln wie die [Zugarchitektur](turn-runtime-architecture.md)
   an der fachlichen Quelle pflegen. Die [Bereichsübersicht](README.md#proper-engine)
   führt zu diesen Quellen.
4. Eine Projektseite genügt. Die Dot-Seiten tragen Aufträge und Einzelnachweise
   bis zum Gesamtabgleich mit RGE-23. Danach anhand der
   [Aufbewahrungsrichtlinie](../../decisions/documentation-retention.md#bestand-prüfen)
   jeden verbleibenden Anhang auf seinen Zweck prüfen. Historische Zwischenstände
   bleiben in Git. Löschkandidaten mit Pfad und Grund zur Freigabe vorlegen.

## Prüfmaßstab und Abschluss

Die [Aktionsprüfung](../../../packages/engine/src/game/apply-action.ts)
ermittelt das aktuelle Angebot neu und führt es auf einer Arbeitskopie
aus. [Spielerisolation](player-contract.md), [gebundene Rückkehr](execution-stack.md)
und [generische Mechaniken](../central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig)
bleiben die Leitplanken. Die Tests müssen auch unzulässige Kombinationen
vor der Ausführung und die Ausführbarkeit jedes zulässigen Angebots prüfen.

Der Strukturcheck erfasste auf dem Ausgangsstand 1.037 TypeScript-Dateien
ohne relative Importzyklen. Seine Auswahl schließt nur Test- und
Test-Support-Endungen aus und enthält daher auch Hilfsdateien. Der
Choice-Check erfasste 275 Kennungen. Für die Vollständigkeit der
Einzelprüfung zählt das Git-Inventar.

Für die [erste Fachprüfung](https://chatgpt.com/space/page_4614352b73c08191acb5fb6269c6b395)
und die weiteren Pakete RGE-02 bis RGE-22 gilt das Git-Inventar der
genannten Revision. Unter `packages/engine/src` liegen 1.633 TypeScript-Dateien
einschließlich 593 Testdateien und drei Testhilfen mit Endung
`.test-support.ts`, dazu zwei JSON-Dateien und eine README. Die Vitest-Konfiguration
im Paket ist separat zugeordnet. CardSpecs, gemeinsame Verträge und
Verbraucher außerhalb der Engine dienen dem Schnittstellenabgleich.

Der [Gesamtabgleich RGE-23 mit allen Fachpaketen](https://chatgpt.com/space/page_d50ee2d5a9188191a214b6bb874e7bdc)
prüft tatsächliche Einzelbelege, offene Pfade und Überschneidungen gegen
das Inventar. Vor jeder Umsetzung die Befunde gegen den dann
gültigen Stand prüfen. Der Abschluss setzt voraus, dass jede Datei zugeordnet
und geprüft ist und neue sowie geänderte Pfade abgeglichen sind.
Jeder wesentliche Befund braucht eine Entscheidung mit Nachweis oder
offener Grenze. Das gilt auch für wiederholte Arbeit, gemeinsame
Regelschritte und die begründete Trennung ähnlicher Abläufe.
Anschließend diese Seite gemäß der
[Dokumentationsrichtlinie](../../decisions/documentation-retention.md#fachliche-abschlussdokumentation)
als fachliche Abschlussbeschreibung fortführen.
