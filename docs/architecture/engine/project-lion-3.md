# Project Lion 3 – Wie tief müssen Spielaktionen verschachtelt werden?

**Planfassung 1 vom 26.12.2026 · Zwei unabhängige Untersuchungen abgeschlossen**

## Entscheidungsfrage

Kann die Engine eine neue, mehrfach unterbrochene Kartenwirkung korrekt
fortsetzen, ohne für jede Kombination einen eigenen Rückweg zu brauchen?
Für welche konkreten Abläufe würde ein gemeinsamer Stapel das Schreiben
und Prüfen der nächsten Karte vereinfachen? Das Ergebnis darf auch lauten,
dass die heutige Aufteilung der Aufgaben zweckmäßig ist.

Der Auftrag endet mit einer unabhängig geprüften Architekturentscheidung.
Er umfasst weder den Umbau der Engine noch neue Karten, KI-Strategien,
Datenmigrationen oder eine Diagnoseoberfläche. Ein entdeckter Spielfehler
erhält eine eigene Reproduktion und eine Empfehlung zur Behebung. Seine
Dringlichkeit wird getrennt vom Nutzen einer Architekturänderung bewertet.

## Ausgangslage und Grenzen

Planungsbasis ist das lokale `main` auf `790eb1fce8` mit dem
[integrierten Lion 2](project-lion-2.md#übernahme-des-restprogramms)
auf `4dc5251dae`. Die [Gesamtabnahme](project-lion-2.md#lion-18--gesamtabnahme)
enthält im geprüften Umfang keinen offenen Befund. Vor einer späteren
Untersuchung die tatsächliche Prüfrevision festhalten und relevante
Änderungen gegenüber dieser Basis ausweisen.

- Der [Spielervertrag](player-contract.md) und die
  [Kapselung aus Lion 1](project-lion.md#lion-05--kapselung-abnehmen)
  bleiben verbindlich. Mensch, KI und Testspieler wählen aus den
  Angeboten ihrer Seite. Die Engine besitzt Regelentscheidung und Rückkehr.
  Die Untersuchung prüft diese Grenze an den ausgewählten Fällen auf
  Regressionen. Ein Wechsel des Spielers mitten in der Partie bleibt außen vor.
- [Fünf Eintragsarten](../../../packages/shared/src/execution-stack.ts)
  bilden vier Schadensaufrufer und eine unterbrochene Erstschadenziehung ab.
  Der [Treiber](../../../packages/engine/src/mechanics/execution-stack.ts)
  arbeitet den jeweils innersten Eintrag ab. Für gespeicherte Schadensfolgen
  akzeptiert [validDamageReturnOrder](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
  gegenwärtig höchstens zwei Einträge. Zusätzlich gelten die Bindungen beim
  Einfügen und die [Bedingungen für die Rückkehr](../../../packages/engine/src/game/choices/advance-execution.ts).
- Die [46 Felder mit Präfix `pending`](project-lion-2.md#welche-daten-die-engine-behalten-muss)
  beschreiben unter anderem Entscheidungen, Quellenlisten, Phasen und
  Rückwege. Weitere Daten liegen etwa im Run und in der Ziehfolge.
  Die Zahl der Felder ist kein Maß für die nötige Stapeltiefe.

**Zwei Größen getrennt erheben.** Am selben Halt die Zahl der wartenden
Aufrufer entlang *einer* Abhängigkeitskette und die tatsächliche Länge von
`executionStack` ausweisen. Ein Aufrufer wartet, wenn er nach einem
inneren Vorgang dessen Ergebnis übernehmen oder eine gebundene Folge
ausführen muss. Eine zusätzliche Quelle auf derselben Ebene, eine
angezeigte Frage oder eine weitere Antwort erhöht für sich die Tiefe
nicht. Ein künstlich angehängter dritter Eintrag prüft am heutigen Stand
die Ablehnung einer ungültigen Struktur.

## Arbeitsstand

| Schritt | Gegenstand | Ergebnis | Stand |
| --- | --- | --- | --- |
| LION-19 | Prüfbasis und Begriffe | Gemeinsame Fälle, Erwartungen, Quellen und Messverfahren | Abgeschlossen |
| LION-20 | Zwei unabhängige Untersuchungen | Getrennte Berichte über Spielabläufe und technische Bindungen | Abgeschlossen |
| LION-21 | Gegenproben und Alternativen | Reproduzierbare Befunde und Vergleich je Ablauf | Geplant |
| LION-22 | Unabhängige Abnahme | Begründete Entscheidung mit Grenzen und gegebenenfalls Folgeauftrag | Geplant |

### LION-19 – Prüfbasis festlegen

Den Stand von [Abläufen](project-lion-ablaeufe.md#umfang-nach-den-piloten),
[Ausführungsstapel](execution-stack.md), [Tag-Schaden](damage-runtime-architecture.md)
und [Persistenz](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
mit dem Code abgleichen. Für Karteneffekte die passenden Quellen aus dem
[Quellenkatalog](../card-rules/card-authoring-sources.json) verwenden.
Die [Testregeln](../../runbooks/testing.md) gelten vor jeder Prüfauswahl.

Für die folgenden Fälle zuerst die Regel und die erwartete Folge ohne
Rückgriff auf das beobachtete Ergebnis notieren. Direkte Aktionen über
`LegalActions` und `applyAction` verwenden. Den Aufbau einer Teststellung,
einen regulär gespielten Übergang, einen künstlich erzeugten Stressfall
und eine absichtlich beschädigte Kopie eindeutig unterscheiden.

| Priorität | Ausgangsfall | Zu klärende Frage und Gegenprobe |
| --- | --- | --- |
| Hoch | [Zwei Notfallvollmachten und Ziehsteuer](../../../tests/project-lion/tag-priority.test.ts) | Wer wartet auf Nachtapotheke, Steuerzahlung und zweiten Treffer? Mit und ohne Schutz, Verzicht und tödlichem Treffer vergleichen. Äußere und innere Ziehung müssen getrennt abzurechnen sein. |
| Hoch | [Gemischte Marker, PDCA und Tag-Schaden](../../../tests/project-lion/marker-pdca.test.ts) | Den längsten erreichbaren Pfad suchen. Für jede Unterbrechung zeigen, wo die übrigen Marker, der aktuelle Schaden und die Ziehung warten. Vollersatz, erneute Korp-Wahl, angefordertes Run-Ende und Flatline getrennt betrachten. |
| Mittel | [Bezahlte Folgen und ausgesetzte Wahl](../../../tests/project-lion/paid-returns.test.ts) | Eine bereits bezahlte Aktion über zwei Erträge verfolgen. Welche Daten braucht die Zahlung, welche nur die Rückkehr? Mit der Wartungsreaktion und den [beiden Stapelpiloten](project-lion-piloten.md) vergleichen. |
| Mittel | [Abgänge](../../../packages/engine/src/game/install/runner-own-departure-damage.ts) und [Mateo](../../../packages/engine/src/game/run/chrysalid-mateo.native.test.ts) | Zwei Pakete einer Quelle von zwei tatsächlich gleichzeitig abgegangenen Quellen unterscheiden. Eine legale Stellung suchen, bei der die erste Folge unterbrochen wird. Bleibt die zweite Quelle genau einmal und in richtiger Reihenfolge erhalten? |
| Kontrolle | [Trace](../../../tests/project-lion/trace-program.test.ts), [Programmtausch](../../../packages/engine/src/game/play/runner-program-swap-execution.ts), [gleichzeitige Installationsaufträge](../../../packages/engine/src/index-tests/maintenance-window/second-spine.native.test.ts) | Wo endet ein Auftrag trotz fortbestehender Phase? Welche Quellen brauchen eine eigene Wahl oder eine feste Reihenfolge? Eine Zusammenlegung muss auch diese Fälle erklären. |

Als Protokoll je Halt eine Zeile mit Fall, Ausgangsrevision, Aktion,
Seite, Version, wartenden Aufgaben von außen nach innen, Stapeleinträgen,
weiteren Feldern, erwartetem Ergebnis und nächstem Angebot führen.
Aufbau, Seed und Eingaben so festhalten, dass der Fall wiederholbar ist.
Private Spieldaten bleiben in der technischen Prüfung.

**Abschluss.** Für beide Untersuchungen dieselbe Revision, dieselben
Fragestellungen und die Ausgangsfälle bereitstellen. Eine vermutete
Tiefe von drei oder mehr bleibt bis zum Nachweis eine Hypothese.

### LION-20 – Unabhängig untersuchen

Zwei frische Reviewer erhalten getrennte Aufträge auf derselben Basis.
Sie lesen den jeweils anderen Bericht erst nach Abgabe ihres eigenen
Urteils. Beide dürfen die Ausgangshypothese verwerfen. Jeder Bericht
enthält Revision, Fundstellen, tatsächlich ausgeführte Gegenproben,
Gegenbelege und verbleibende Unsicherheit.

**A · Spielregeln und beobachtbares Verhalten.** Aus Quellen und
Spielerangeboten die zulässige Reihenfolge ableiten. Für jede Antwort
handelnde Seite, Kosten, Wirkung, nächste Entscheidung und Verfall bei
Spielende verfolgen. An mindestens einem anspruchsvollen Fall den
vermuteten zusätzlichen Rückweg durch eine einfachere Erklärung zu
widerlegen versuchen. Die aktuelle Stapelform darf das Soll nicht vorgeben.

**B · Zustände und Rückkehr.** Vom Erzeuger über die Unterbrechung bis
zum letzten Verbraucher verfolgen, wer den nächsten Schritt auslösen darf.
Den [Aktionsabschluss](../../../packages/engine/src/game/apply-action.ts)
mit [Tag-Reaktionen](../../../packages/engine/src/game/damage/tag-damage-reactions.ts),
[Erstschaden](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
und den jeweiligen Regelmodulen abgleichen. Je Rückweg Ergebnis, Quelle,
zulässige Nachbarn, Bereitschaft und Abbruch festhalten. Bei wiederholten
Aufrufen prüfen, ob dazwischen neue Arbeit entsteht. Die nächste Quelle
einer Liste und die Rückkehr zum äußeren Auftrag separat einzeichnen.

**Abschluss.** Beide Berichte müssen für die Fälle hoher Priorität zeigen,
ob ein weiterer wartender Aufrufer belegt ist. Fehlende Erreichbarkeit
als Nachweislücke festhalten. Ein gültiges Replay allein bestätigt die
Regelauslegung nicht.

### LION-21 – Gegenproben und Architekturvergleich

Abweichende Aussagen aus A und B an der kleinsten entscheidenden Stellung
nachstellen. Vorrang haben falscher Spielausgang, Informationspreisgabe,
verlorene oder doppelte Wirkung und ein Stillstand ohne legales Angebot.
Ein Befund enthält Soll, Ist, auslösende Eingabe, betroffene Revision und
eine Gegenprobe ohne die vermutete Ursache. Ein Konflikt zwischen Regeln
und Technik bleibt bis zur Klärung sichtbar.

Für den tiefsten belegten Fall und je einen betroffenen Rückweg nur die
relevanten Stopps prüfen. Vorhandene gültige Nachweise wiederverwenden.

| Prüfung | Erwartung |
| --- | --- |
| Direkter Ablauf und [Wiederaufnahme](../../../tests/project-lion/stack-persistence.test.ts) | Nach JSON und isolierter SQLite-Wiederöffnung dieselben berechtigten Angebote. Bei gleicher Folge gleiche Kosten, Kartenbewegungen, Zufallsziehungen, Belege und Endhash. Replay gegen den Endhash des direkten Laufs prüfen. |
| Undo, Abbruch und Spielende | Zulässiges Undo stellt die ursprünglichen Bindungen wieder her. Nach neuem verdecktem Wissen bleibt Undo gesperrt. Alte Eingaben scheitern auch bei wiederkehrender Zustandsversion. Bei Spielende letzten Beleg erhalten und abhängige Arbeit verwerfen. |
| Beschädigte Kopien | Einzeln Quelle, Menge, Typ, Reihenfolge, Versionsbindung oder Rückweg verändern. Import und erste Antwort getrennt prüfen. Ablehnung darf weder Zustand noch Zufallsverbrauch verändern. Legale Teilprävention bleibt möglich. |
| [Spielergrenze](../../../tests/project-lion/marker-players.test.ts) | Bei gleicher Fenstersteuerung nummerierte Eingabe, KI-Eingabe und Testspieler vergleichen. [Verdeckte Zwillinge](hidden-information-architecture.md) bleiben auch bei Rückfragen und Wiederverbindung ununterscheidbar. Keine internen Kennungen, Stapeldaten oder gegnerischen Geheimnisse in den Ausgaben. |

**Alternativen je Kandidat**

1. Heutige Zuständigkeit beibehalten, bei einem konkreten Defekt lokal korrigieren.
2. Nur den wartenden Aufrufer in einen typisierten Stapeleintrag überführen.
   Gleichrangige Quellen und Phasen behalten ihre fachliche Ordnung.
3. Die erlaubten Kombinationen von Eltern und Kindern erweitern. An einem
   konkreten Fall zeigen, wie Ergebnis, Rückkehr und Abbruch für jede
   zusätzliche Ebene eindeutig bleiben. Auch die Folgen für Einfügen,
   Prüfung, Kopieren, Speichern und Wiederaufnahme benennen.

Für alle drei Varianten dieselben Kriterien anwenden. Welche verteilten
Rückkehrentscheidungen und gespeicherten Doppelungen entfallen? Welche
Bindungen, Sonderfälle und Änderungen in Regelmodulen kommen hinzu?
An einer weiteren Kartenwirkung erklären, welche Arbeit ein Autor leisten
müsste. Den Aufwand für eine optionale interne Stapeldiagnose nur bei einer
konkreten Diagnoselücke bewerten. Normale Logs und Spielersichten bleiben
frei von privaten Daten.

Die [Messung aus Lion 2](../../../tests/project-lion/measure-returns.ts)
liefert Vergleichswerte. UTF-8-Bytes der gespeicherten Werte, Zahl der
Halte und Aufwand pro Aktion bei gleicher Arbeit vergleichen. Enthaltene
Werte nicht doppelt zählen. Für unimplementierte Varianten Schätzungen
als solche ausweisen. Keine Geschwindigkeitsgewinne aus Feldzahlen ableiten.

### LION-22 – Entscheidung unabhängig abnehmen

Ein frischer Reviewer, der an keinem der beiden Berichte mitgewirkt hat,
prüft Quellen, Gegenproben, Spielergrenze und Schlussfolgerung. Für jeden
strittigen Befund die stärkste Gegenposition und den entscheidenden Beleg
nennen. Fehler in der Untersuchung korrigieren und gezielt nachprüfen.

Der Abschlussbericht beginnt mit den fachlichen Befunden nach Schweregrad.
Für jeden Kandidaten dokumentiert er die größte nachgewiesene fachliche
und technische Tiefe, den aktuellen Rückweg, das Urteil und die verbleibende
Unsicherheit. Mögliche Urteile sind **beibehalten**, **lokal korrigieren**,
**gezielt auf den Stapel übertragen**, **Stapel erweitern** oder
**Nachweis fehlt**.

Eine Erweiterung braucht einen nachvollziehbaren Vorteil gegenüber der
kleineren Lösung. Das kann eine konkret verlorene Rückkehr oder eine
belegte Vereinfachung mehrerer gleichartiger Rückwege sein. Ein künstlicher
dritter Eintrag oder weniger Feldnamen genügen dafür nicht. Bleibt ein
Kandidat ungeklärt, die fehlende Beobachtung benennen und die Empfehlung
entsprechend begrenzen.

**Endpunkt.** Die Untersuchung ist abgeschlossen, wenn beide Berichte,
Abgleich, Nachprüfung und unabhängiges Urteil am selben Prüfstand vorliegen.
Bei Bedarf einen kleinen Folgeauftrag mit betroffenen Modulen, Risiken,
Aufwand und Abnahmekriterien vorschlagen. Eine Umsetzung erfordert einen
eigenen Auftrag.

## Untersuchung am Stand 49aaf742b8

### LION-19 · Prüfbasis und Regelerwartungen

Der Abgleich von `fca46a2683` mit dem lokalen `main` auf `6347383838`
ergab `49aaf742b8`. Seit der Planung änderten sich auf `main` nur
KI-Tests zu F32 und F33. Engine, Shared, Karten und Vergleichsfälle
sind unverändert. Der Abgleich mit den Quellen bestätigt die fünf
Eintragsarten und die Beschränkung in `validDamageReturnOrder`.
Die Schleife in `advanceExecutionStack` allein bestimmt keine zulässige Tiefe.
Beim Wiederöffnen zählen auch die gespeicherten Zustände neben dem Stapel.

**Gemeinsames Soll vor Versuchsbeginn.** Die Nummern bezeichnen die
Definitionen der aktuellen [CardSpecs](../../../packages/cards/src/specs).
Für die Priorität gelten die [Timingregeln](../../source/Netrunner%20Errata%201.70.md)
ab Zeile 164, der [Erstschadenvertrag](../card-rules/first-damage-draw.md)
und die [Regelentscheidung zu B-08](project-lion-2.md#nachweis-lion-13).

| Fall | Eingabe und erwartete Wirkung |
| --- | --- |
| T | Zwei Handkarten, aktive 525 und 732, zweimal 724. Ziehen und ersten Tag nehmen. Der erste Treffer kostet zwei Karten. Die Apotheke muss vor dem zweiten Treffer entscheiden. Die neue Karte für einen Credit oder einen weiteren Tag rettet mit leerer Hand, Verzicht führt zur Flatline. 340 mit Pass darf das Ergebnis nicht verändern. |
| M | Fünf Handkarten, zwei Cerberus, ein Mastiff, 64, 732, 525 und zweimal 724. Die Korp wählt Cerberus. Nach zwei Netzschäden zieht der Runner und nimmt einen Tag. Ersetzt die Korp von den zwei Agenda-Treffern einen und zwei Punkte, bleiben drei Karten. Erst jetzt darf sie erneut wählen. Ersatz für Mastiff und kein Ersatz für Cerberus lassen eine Karte und vier PDCA-Marker. Vollersatz beim ersten Paket lässt die erste Gelegenheit ungenutzt. Bei angefordertem Run-Ende verdiente Reaktionen abschließen, bei Tod nur den letzten Beleg erhalten. |
| P | 310, zwei Anika Pell und 541. Nach erfolglosem Run und Hirnschaden einmal umleiten, einmal verzichten. Drei Poolcredits und zwei auf 541, ursprüngliche Runner-Wahl einmal zur aktuellen Version. Beim Wartungsertrag bleibt stattdessen der Trace gebunden. |
| D | [Diverses zu verkaufen](../../../packages/cards/src/specs/originalset-v1/onr_v1_100_misc-for-sale.card-spec.ts) mit einer bzw. zwei installierten [Mateo-Kopien](../../../packages/cards/src/specs/chrysalid-matrix/cm_r027_mateo-apprentice-incompetent.card-spec.ts). Pro wirklich getrashter Karte drei Credits. Pro Mateo ein Hirn- und ein Fleischschaden. Erstschaden oder Schutz am ersten Paket darf die weiteren Pakete weder verlieren noch verdoppeln. Auswahl in einer Aktion und Gleichzeitigkeit des Abgangs getrennt nachweisen. |
| K | Fragmentation Storm beendet den Run vor Abschluss der Trace-Folge. Der Programmtausch bindet seine eigene Speicherentscheidung. Bei Second Spine endet die Installation vor dem optionalen Aktionsgewinn durch [Überlastung](../card-rules/maintenance-state.md). |

Je Halt die noch ausstehende Folge in Worten notieren. Nur Aufgaben
zählen, die nach einem inneren Vorgang selbst noch etwas erledigen.
Lesereihenfolge außen nach innen. Den Stopp vor dem ersten Schaden
vom Stopp nach seinem Ergebnis trennen. Die Tiefe wird fallbezogen
berichtet. Die Verfahren aus [Lion 2](project-lion-2.md#lion-17--zustände-und-speicherbedarf)
für JSON und Hash sowie die SQLite- und Spielerprüfungen sind die
Vergleichsbasis. Beide Reviews erhalten diesen Stand getrennt.

### LION-20 · Bericht A zu Regeln und sichtbaren Folgen

Eigenständiges Urteil der ersten Instanz auf `49aaf742b8` mit Aufgabenstand
`3d93ab8ba6`. Die folgenden Ergebnisse stammen aus ihren eigenen Node-Proben
über `node --import tsx --input-type=module` und angebotene Aktionen. Beide
Instanzen lieferten ihr Urteil vor Einsicht in den anderen Bericht.

**Hoch · falscher Spielausgang bei 312 und 380.** Der
[Kredit aus Chiba](../../../packages/cards/src/specs/originalset-v1/onr_v1_168_loan-from-chiba.card-spec.ts)
verlangt beim Verlassen zehn Credits oder die Niederlage. Die
[Errata](../../source/Netrunner%20Errata%201.70.md) schließen in Zeilen
2058–2060 die Verwendung des Verkaufserlöses ausdrücklich aus. Seed
`lion3-380`, Testdecks `damagePrevention` mit 380 und 312, beide in die
Hand, 380 installieren, vor dem Verkauf in v4 sieben bzw. zehn Credits
setzen. 312 spielen und nur 380 verkaufen. In v6 lagen zehn bzw. dreizehn
Credits im Pool, 380 im Heap und zehn Runner-Angebote vor. Die Replay-Hashes
`fnv1a:cd49ded5` und `fnv1a:a35fd9a6` bestätigen beide falschen Verläufe.
Der Abgang am Zugende führte zur Niederlage bzw. zum Abzug auf null.
Die [Verkaufsauflösung](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts)
umgeht bei der Ressource die Abgangspflicht. Lokal korrigieren.

**T.** Alle sechs Kombinationen aus Schutzpass oder direktem Treffer und
Zahlung, erneutem Tag oder Verzicht entsprechen dem Soll. Die Vermutung,
die äußere Ziehung sei längst fertig, scheitert an der bezahlten
Dreierziehung mit zwei Apotheken und 340. In v9 warten zwei Restkarten,
die Fortsetzung nach dem Tag und die laufende Apothekenziehung. Drei
Aufgaben bei einem Eintrag. Nach Zahlung, Verzicht und Schutzpass folgen
die beiden äußeren Steuerfragen. Zwei Handkarten, zwei Tags, drei Credits
einschließlich Aktivierung ausgegeben.

**M.** 64 und zweimal 724 ergeben acht Punkte. Bei normalem Ziel sieben
bestätigte die Siegprüfung das Ende. Der Aufbau mit Ziel 99 erreichte
die geplanten Ergebnisse, auch für Vollersatz, tödlichen Treffer und
1226 mit zweiter Apotheke. Bei `lion3-2tax` mit zwei 525 in getrennten
Forts und zwei Apotheken waren am ersten Agenda-Ersatz vier Aufgaben
sichtbar. Markerfolge, Erstschadenfolge, Ziehung mit weiterer Steuer,
Tag-Schaden. Zwei Stapelplätze. Auch mit einer 724 bei Ziel sieben kam
die zweite Steuer vor der nächsten Apotheke und der Markerwahl zurück.
Die Marker waren vorbereitet.

**P, D und K.** Beide Umleitungsreihenfolgen mit `lion14` ergeben drei
Poolcredits, zwei auf 541 und die Wahl in v14. Wartung gibt die
Trace-Reaktion zurück. Bei `lion3-review-A` lagen beide Mateo vor der
ersten Apothekenentscheidung im Heap. Umgekehrte Auswahl kehrt die
Quellenfolge um. Zwei Hirn- und zwei Fleischpakete, sechs Credits.
Mit Steuer warten Abgangsfolge und Apothekenziehung bei einem Eintrag.
Bei null Startcredits war der Verkaufserlös schon für die Steuer nutzbar.
Ob die Chiba-Regel auf diese Reaktion übertragbar ist, bleibt offen.
Trace, Programmtausch mit Speicherwahl und Second Spine mit anschließender
Überlastung behielten eigene Folgen ohne Stapeleinträge.

**Urteil A.** Die zusätzliche Verschachtelung ist real. Der Fehler bei 380
braucht die bestehende Abgangsregel. Ein Vorteil eines tieferen gemeinsamen
Stapels ist dadurch nicht belegt.

### LION-20 · Bericht B zu Zuständen und Rückkehr

Eigenständiges Urteil der zweiten Instanz auf `49aaf742b8` mit Aufgabenstand
`3d93ab8ba6`. Node-Proben über angebotene Aktionen wie in A. Bei Kopien
wurden `validateGameState` und erste Antwort getrennt geprüft. Hier wurde
keine SQLite-Datenbank verändert.

**Hohe Auswirkung bei manipulierten Kopien.** Für keine der folgenden
Änderungen hat B einen regulären Erzeuger nachgewiesen.

| Fall | Einzeländerung und beobachtete Folge |
| --- | --- |
| M | In v9 bei Agenda-PDCA `pdcaReturnPhase` auf `runner_action_phase` setzen. Importprüfung und erster Ersatz gelingen, ein Zufallszug, eine Karte verloren. Der nächste Ersatz scheitert an `run_start_damage_binding_invalid`. Am Marker in v6 scheitert dieselbe Änderung sofort. Die [Bindungsprüfung](../../../packages/engine/src/game/damage/damage-execution-binding.ts) deckt den Rückkehrkontext beim Tag nicht gleichwertig ab. |
| T | In v6 vor der Apothekenantwort `resumeTurn = "runner_end"` ergänzen. Nach Ziehen und Bezahlen steht der Runner in `corp_draw_phase`. Die [Rückkehr nach der Wahl](../../../packages/engine/src/game/choices/pending-choice-damage.ts) übernimmt einen fremden Zugabschluss. |
| D | Nach dem ersten Hirnschaden `nextPacket` von eins auf null setzen und verzichten. Bereits ein Mateo verursacht erneut Hirnschaden. Bei zwei Quellen bleiben auch Vertauschen, Kürzen und Löschen unentdeckt. Die [Zugprüfung](../../../packages/engine/src/game/state-validation/turn-invariants.ts) begrenzt Index und Duplikate. |
| P | In v12 verbleibenden Anika-Ertrag von zwei auf fünf setzen. Die [Ertragsfolge](../../../packages/engine/src/game/economy/run-end-credit-rewards.ts) schreibt insgesamt sechs statt drei Credits gut. Leeren der Liste ergibt einen Credit. Bei einer fremden Quelle widersprechen sich Importprüfung und erste Antwort. |

**Reguläre Gegenproben.** Bei T parkt [die Agenda](../../../packages/engine/src/game/damage/tag-damage-reactions.ts)
nur ihren eigenen Erstschaden. Die [Apotheke](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
stellt nach der letzten Kopie die ursprüngliche Ziehung wieder her.
Drei Aufgaben bei einem Eintrag, auch mit 340. Bei M warten Markerabschluss,
Ziehung, Steuer und Übernahme des aktuellen Agenda-Schadens, vier Aufgaben
bei zwei Einträgen. Die zweite Agenda ist eine gleichrangige Quelle.
Bei zwei Apotheken und 1226 bleibt zusätzlich ein
[Run-Endauftrag](../../../packages/engine/src/game/run/run-end-after-prevention.ts)
bis v16 gebunden. Ob dieser als fünfter Aufrufer zählt, hängt von seiner
Rolle gegenüber der Markerfolge ab. Vollersatz, tödlicher Treffer und
eine künstliche dritte Stapelposition wurden ebenfalls geprüft.

P stellt die Wahl in v14 wieder her. D mit Seed `lion3-B`, 732 und
einem oder zwei Mateo bestätigt auch mit 342 und Pass die Quellenfolge.
Der Verkauf bewegt die Karten nacheinander innerhalb einer Antwort.
K und Wartung wurden von B nur im Code geprüft. Mehrere Aufrufe in
`applyAction` können wegen zwischenzeitlicher Erträge, Abgänge und
automatischem Zugende nötig sein.

**Urteil B.** Aufteilung beibehalten, vier lokale Bindungen nachschärfen.
Die Stapeltiefe erklärt die Fehler in beschädigten Kopien nicht.

## Startprompt für einen neuen Chat

```text
Starte die unabhängige Architekturuntersuchung Project Lion 3 nach
docs/architecture/engine/project-lion-3.md. Lies den vollständigen Plan.
Nutze den bestehenden Worktree codex/project-lion-3 und prüfe vor Beginn
die Basis gegen das lokale main. Arbeite LION-19 bis LION-22 autonom ab.
Beauftrage für LION-20 zwei voneinander unabhängige Reviewer und für
LION-22 eine weitere frische Instanz. Dokumentiere Prüfrevision,
Gegenproben, Befunde, Grenzen und Entscheidung im Projektplan.
Nur gezielte Untersuchungen, keine Produktänderungen, keine Integration
nach main, kein Push und keine Bereinigung. Beende die Arbeit mit dem
unabhängig geprüften Urteil oder bei einem echten externen Blocker.
```
