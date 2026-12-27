# Project Lion 3 – Wie tief müssen Spielaktionen verschachtelt werden?

**Planfassung 1 vom 26.12.2026 · LION-19 bis LION-22 unabhängig abgenommen**

Die Untersuchung ist [lokal integriert](#lokale-übernahme).
Die folgenden Beobachtungen beziehen sich auf die Untersuchung vor den
Korrekturen. Der [Korrekturplan](project-lion-3-korrekturen.md) dokumentiert
die anschließenden Entscheidungen und Nachweise.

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
| LION-21 | Gegenproben und Alternativen | Reproduzierbare Befunde und Vergleich je Ablauf | Abgeschlossen |
| LION-22 | Unabhängige Abnahme | Begründete Entscheidung mit Grenzen und gegebenenfalls Folgeauftrag | Abgeschlossen |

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

### LION-21 · Reproduktion und Gegenproben

**Spielentscheidender Fehler im Verkauf.** Die unabhängige Wiederholung von
A braucht keine nachträgliche Änderung an Hand, Zonen oder Guthaben.
[Messprogramm](../../../tests/project-lion/measure-depth.ts), Block
`lion3-loan-563`, Testdecks mit 45 Runnerkarten und Korp aus
`globalModifiers`. Ab Spielaufbau zum ersten Runner-Zug, 380 installieren,
dann 278 oder 223. Aus derselben Stellung entweder 312 spielen und in
v6 nur 380 verkaufen oder 380 zum Zugende abgeben.

| Vorher | Soll Verkauf laut Errata | Tatsächlicher Verkauf in v7 mit Replay-Hash | Kontrolle zum Zugende |
| --- | --- | --- | --- |
| 7 nach 278 | Korp gewinnt vor Auszahlung | 380 im Heap, 10, Partie läuft, `fnv1a:a376463d` | Korp gewinnt, 7 |
| 10 nach 223 | 10 bezahlen, 3 erhalten | 380 im Heap, 13, Partie läuft, `fnv1a:c8351d25` | Partie läuft, 0 |

Die [Verkaufswahl](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts)
ruft in Zeilen 877–905 für jede gewählte Karte den Helfer ab Zeile 1287.
Dieser verschiebt die Ressource direkt in den Heap. Damit umgeht er
[`on_leave_play`](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts)
vor dem Entfernen. Dasselbe Replay reproduziert den Regelfehler.
Der ausführbare Gegenversuch zeigt das Ist auch nach einer künftigen
Korrektur an, ohne das falsche Ergebnis als Testsoll festzuschreiben.

#### Ablaufprotokoll am Stand 49aaf742b8

`node --import tsx tests/project-lion/measure-depth.ts` erzeugt je Schritt
eine Zeile mit Fall, Seite, Eingabe, erreichter Version, nächster Seite
und Frage oder Phase, Handgröße, Stapellänge und belegten Feldern in Bytes.
Die folgenden Zeilen ergänzen das fachliche Soll je Halt. R steht für
Runner, C für Korp. Die Aufgaben laufen von außen nach innen. Die Wahl
rechts ist der aktuelle Stopp. Eine bloße Frage zählt nicht als Aufrufer.
Bei T und M stammen Karten, Marker und Handgröße aus dem
[vorbereiteten Aufbau](../../../tests/project-lion/marker-fixture.ts)
mit Seed `spotcheck-cerberus-preventable-sources`. Ab dort nur angebotene
Aktionen. Ziel sieben außer beim ausdrücklich künstlichen M99.

| Fall und Version nach Eingabe | Handlung | Ausstehende Folge und erwartetes Angebot | Stapel |
| --- | --- | --- | --- |
| T v5 | R zieht | Ziehung abrechnen → R Steuer | 0 |
| T v6 | R nimmt Tag | Ziehung → Tag-Folge mit zweitem Treffer → R Apotheke nach Verlust von zwei Karten | 0 |
| T v7 | R zieht | Ziehung → Tag-Folge → Apothekenziehung abrechnen → R Steuer | 1 |
| T340 v6 | R nimmt Tag | Ziehung → Tag-Folge → R erster Schutz. Pass führt zu T v6–7 um eine Version versetzt | 0 |
| T340 v9 | R zahlt | Ziehung → Tag-Folge → R zweiter Schutz. Pass wie T v8 | 0 |
| T-paid v6 | R aktiviert 732 | Dreierziehung mit zwei Restkarten → R Steuer | 0 |
| T-paid v7 | R nimmt Tag | Dreierziehung → Tag-Folge → R erster Schutz | 0 |
| T-paid v8 | R passt | Dreierziehung → Tag-Folge → R erste Apotheke | 0 |
| T-paid v9 | R zieht | Dreierziehung → Tag-Folge → Apothekenziehung → R Steuer | 1 |
| T-paid v10 | R zahlt | Dreierziehung → Tag-Folge → R zweite Apotheke | 0 |
| T-paid v11 | R verzichtet | Dreierziehung → Tag-Folge → R zweiter Schutz | 0 |
| T-paid v12 | R passt | Erst jetzt zweite äußere Karte → R Steuer | 0 |
| T-paid v13 | R zahlt | Dritte äußere Karte → R Steuer. Tag in v14 löst keinen erneuten Ersttag aus | 0 |
| M7 v5 | R startet Run auf F&E | Markerfolge → C Reihenfolge | 0 |
| M7 v6 | C wählt Cerberus | Marker übernimmt Schaden → C PDCA | 1 |
| M7 v7 | C ersetzt nichts | Marker wartet nach zwei Schaden → R Apotheke | 1 |
| M7 v8 | R zieht | Marker → Apothekenziehung → R Steuer | 2 |
| M7 v9 | R nimmt Tag | Marker → Apothekenziehung → Fortsetzung der Steuer nach dem Tag → 724 übernimmt Schaden → C PDCA | 2 |
| M7 v10 | C ersetzt einen Punkt | Eine Karte verloren, Markerfolge → C neue Reihenfolge | 0 |
| M7 v11 | C wählt Mastiff | Marker übernimmt Schaden → C PDCA | 1 |
| M7 v12 | C ersetzt alles | Letzter Cerberus übernimmt Schaden → C PDCA. Kein Ersatz führt zur ICE-Annäherung in v13 | 1 |
| M99 v10 | C ersetzt einen Punkt | Wie v9 mit zweiter 724 statt erster → C PDCA. Vollersatz führt zu M7 v10–12 um eine Version versetzt | 2 |
| M-end v11 | Nach M7 v5–8 um zwei Versionen versetzt nimmt R den Tag | Marker → erste Apothekenziehung → Steuer → R Tag-Vermeidung | 2 |
| M-end v12 | R nutzt 1226 | Marker → R zweite Apotheke. Run-Ende vorgemerkt | 1 |
| M-end v13 | R zieht | Marker → zweite Apothekenziehung → R Steuer | 2 |
| M-end v14 | R nimmt Tag | Wie M7 v9, zusätzlich vorgemerktes Ende. C ersetzt einen Punkt, danach endet der Run in v15 | 2 |
| P v12 | R hat den Run verlassen | Ertragsfolge mit geparkter Apothekenwahl → C erster Ersatz | 0 |
| P v13 | C leitet um | Ertragsfolge → C zweiter Ersatz | 0 |
| P v14 | C verzichtet | R erhält die geparkte Wahl mit neuer Bindung. Ziehen ergibt fünf Handkarten | 0 |
| D1 v6, D2 v7 | R spielt 312 | R wählt eine bzw. zwei installierte Karten | 0 |
| D1 v7, D2 v8 | R verkauft | Abgangsfolge wartet nach erstem Hirnschaden → R Apotheke. Ziehen rettet mit leerer Hand | 0 |

**Auflösung der Streitpunkte.** T endet in v8 mit einem Tag, einer
Credit-Ausgabe und leerer Hand. Bei T-paid fehlen einschließlich
Aktivierung drei Credits. Die äußere Ziehung ist in der Apotheke in
`tagReturn` enthalten. Die zweite Apothekenkopie ist eine weitere Quelle.
M7 mit fünf Punkten endet bei einer Handkarte und zwei PDCA-Markern.
M99 mit acht Punkten bei Ziel 99 endet bei vier PDCA-Markern. M-end
verwendet wieder fünf Punkte und Ziel sieben. Die [Anforderung von 1226](../../../packages/engine/src/game/run/run-end-after-prevention.ts)
entsteht erst während des Markers. Sie löst weder diesen noch die zweite
Apotheke aus. Sie wartet separat auf das Ende der gebundenen Arbeit
und ruft einmal `finishRun` auf. Vier verschachtelte Aufrufer und ein
weiterer offener Auftrag erklären damit beide Zählweisen. Keine Aussage
über eine absolute Obergrenze.

Bei [P](../../../tests/project-lion/paid-return-fixture.ts) ist die Zahlung
abgeschlossen. Es fehlen weder Credits noch eine Entscheidung.
Beim [Mateo-Verkauf](../../../tests/project-lion/departure-fixture.ts)
mit Seed `lion3-departure` liegen bereits beide Karten im Heap,
sechs Credits sind gutgeschrieben und die Paketindizes stehen auf 1 und 0.
Umgekehrte Auswahl kehrt die Quellenfolge um. Der Code bewegt beide Karten
nacheinander in einer Antwort. Der gleichzeitige Abgang ist erst mit 498 in LION-22 belegt. Ob der Erlös hier vor dem ersten Schaden verfügbar sein darf, folgt
nicht aus der speziellen Chiba-Errata. Die letzte Antwort enthält Fleisch,
Hirn und Fleisch in `resolvedEffects`. Die Kurzfelder melden nur den letzten
Punkt Fleischschaden. [Die Summierung](../../../packages/engine/src/game/events/public-damage-context.ts)
erfasst Marker und Tag, aber keine Abgänge. Ungeklärt ist der Anspruch
an diese Kurzfelder. Kein Verlust eines Pakets im Spiel nachgewiesen.

#### Messung und gezielte Prüfungen

Pro Übergang zwei Aufrufe für Direktlauf und JSON-Kopie, dann neunmal
dieselbe Aktion auf derselben Ausgangslage. Median aller Einzelzeiten
pro Fall in ms einschließlich Aktionsauswahl, ohne Rücklesen, Replay
und Kontrollhash. Bei gerader Anzahl der obere mittlere Messwert.
Halte zählen neu erreichte Choices. P startet bereits am ersten Ersatz.
Hashes mit Präfix `fnv1a:`. Die Messwerte stammen aus einem lokalen Lauf.

| Fall | Halte | Höchster Stapel | ms je Aktion | Endhash |
| --- | ---: | ---: | ---: | --- |
| T | 3 | 1 | 1,723 | 4b2cd68e |
| T340 | 5 | 1 | 2,217 | c573d8c9 |
| T-paid | 8 | 1 | 1,272 | b3793873 |
| M7 | 8 | 2 | 1,374 | 538d03d4 |
| M99 | 9 | 2 | 1,956 | 5b86656d |
| M-end | 8 | 2 | 1,885 | b6fd880e |
| P | 2 | 0 | 1,173 | 7cd5ccf1 |
| D1 | 2 | 0 | 2,030 | f86d5193 |
| D2 | 2 | 0 | 2,151 | 80c932cf |

Wie in LION-17 nur UTF-8-Bytes des jeweiligen JSON-Werts. T v6 und
T340 v7 bestätigen 863 für die Belohnung einschließlich Rückweg. T-paid
v9 belegt 962 dafür, 248 für die neue Ziehung und 166 für den Stapel.
M7 v6 bestätigt 728 Wahl, 169 Markerrest, 207 Stapel und 532 Ereignis.
In v9 sind es 728, 152, 399 und 512, dazu 248 Ziehung, 261 Belohnung,
151 Tag-Reaktion und 204 Tag-Fortsetzung. M-end v14 belegt 417 im
Stapel und 37 für den Endauftrag. P v12 speichert 915 für die Folge
einschließlich 701 für die Wahl. In v14 steht die Wahl allein wieder
mit 701. D1 und D2 belegen 66 und 131 für die Liste neben jeweils 217
für die Belohnung. Es handelt sich um unterschiedliche Arbeit. Daraus
folgt kein Geschwindigkeitsvergleich der Varianten.

**Wiederaufnahme und Spieler.** JSON-Prüfung mit beiden Sichten,
Ereignissen, Zufallsbelegen und Endhash gegen Replay. Die
[SQLite-Proben](../../../tests/project-lion/stack-persistence.test.ts)
beginnen am jeweiligen vorbereiteten Brett mit eigener Match-ID und
Version null. Daher innerhalb derselben Partie vergleichen. M7 und M-end
nach jedem Schritt gegen den direkten Lauf und die drei
[Spielereingaben](../../../tests/project-lion/players.ts), D2 und P
mit Wiederöffnung einschließlich Journal, Replay und Reconnect beider
Seiten. Bei 1226 fehlt der KI das Webfeld `optionKind`. Der erste
Feldvergleich schlug deshalb fehl. Beide nativen Angebote binden über
`runnerPreventionQuote` dieselbe Option für null bzw. einen verhinderten
Tag. Die Prüfung kontrolliert diese Zuordnung vor dem Vergleich. Pass und
Einsatz führen jeweils zum gleichen Ergebnis für alle drei Controller.
Keine Strategieaussage. Bei M-end endet der Run erst nach der zweiten
Ziehung und PDCA mit vier Karten und einem Tag.

Gezielte Vitest-Läufe auf diesem Stand, jeweils mit Namensfilter.
22 Fälle zu Persistenz und Marker-Spielern einschließlich erlaubtem Undo,
Sperre nach Kartengewinn, erneuter Version mit alter Eingabe und verdeckten
Zwillingen 373/397. 21 weitere zu Trace, Tausch, verschachtelten Markern,
Tag-Priorität, PDCA und bezahlten Folgen. Acht Engine-Fälle zu Second
Spine, Mateo und regulärer Chiba-Abgabe. Alle 51 bestanden. Vier Dateien
der Untersuchung per TypeScript-API ohne Diagnose. Keine allgemeine
Abdeckung aller Spielersichten, Decks oder Kombinationen behauptet.

#### Einzelne Änderungen an Kopien

Jeweils `validateGameState` und dann die aktuelle Antwort auf der Kopie,
auch bei negativem Prüfergebnis. Kein Eingriff in SQLite. Die abgelehnten
Versuche ließen Eingabehash und Zufallszähler unverändert. Erfolgreich
eingelesene Kopien sind kein Nachweis einer erreichbaren Spieleraktion,
die diese Veränderung hervorbringt.

| Halt und Änderung | Importprüfung und Antwort | Vergleich zur intakten Stellung |
| --- | --- | --- |
| M7 v9, fremde Quelle, Typ, Menge 90, fehlende Tag-Reaktion, umgedrehter oder dritter Eintrag, alte Choice-Version jeweils einzeln | Beide lehnen ab | Teilersatz um eins ist zulässig |
| M7 v9, nur `pdcaReturnPhase` wie in B | Beide akzeptieren. Ein Zufallszug, danach `run_start_marker_order_invalid` | Bei M99 folgt stattdessen noch eine 724 und dann der von B gemeldete Bindungsfehler. Allein eine ältere Fensterkennung hatte in M7 keinen beobachtbaren Effekt |
| T v6, `resumeTurn` wie in B | Beide akzeptieren. Nach Zahlung `tag_damage_return_unbound` und Runner in Korp-Phase | Unverändert kehrt der Runner zur Aktionsphase zurück |
| P v12, Rest leeren oder Betrag 2 auf 5 erhöhen | Beide akzeptieren. Nach den verbleibenden Antworten ein bzw. sechs Poolcredits | Drei regulär. Fehlende Option in geparkter Wahl wird zweifach abgewiesen |
| D1 v7, Index zurücksetzen oder Liste löschen | Beide akzeptieren. Nach Ziehen falscher Korp-Sieg bzw. kein Fleischschaden | Regulär überlebt der Runner mit leerer Hand |
| D2 v8, Reihenfolge umkehren oder kürzen | Beide akzeptieren. Abweichender Replay-Hash bzw. fehlende Pakete | Fremde Definition wird zweifach abgewiesen. Duplikat scheitert an der Importprüfung, die Antwort allein verarbeitet es |

#### Architekturvergleich

Alle Aussagen zu Varianten ohne Implementierung sind Aufwandsschätzungen.
Ein verschobener Rückweg spart nur dann Daten, wenn der bisherige
Speicherort entfällt. Die fachlichen Restlisten, Preise, Auswahlrechte
und Ergebnisse bleiben erforderlich.

| Fall | Bestehende Zuständigkeit | Nur wartenden Aufrufer verschieben | Weitere Eltern und Kinder zulassen |
| --- | --- | --- | --- |
| T | Die Apotheke parkt die äußere Ziehung samt Tag-Folge und gibt sie vor dem nächsten Treffer zurück. Zugabschluss lokal binden | Eigener Eintrag für die Tag-Folge könnte `tagReturn` ersetzen. Er braucht Restquellen, ursprüngliche Steuer und Beleg auch ohne Ziehen | Unter Marker und Ziehung wäre ein zusätzlicher Tag-Aufrufer nötig. Zahlung, freiwilliger Verzicht und erster Tag müssen weiterhin getrennt bleiben |
| M | Marker und Erstschadenziehung besitzen bereits Einträge. Tag-Modul verbucht 724, Run-Modul den Endauftrag. Phase lokal binden | Nur 724 übertragen würde bei M7 schon einen dritten Platz erfordern. Die Herkunft der PDCA-Frage und die Markerreihenfolge bleiben | Konkreter Ablauf unten. Eine Stelle weniger für die Rückgabe des Treffers, neue Bindungen über drei Ebenen und Fälle ohne Marker |
| P | Bereits bezahlte Aktion bleibt abgeschlossen. Ertragsliste stellt die Wahl einmal neu gebunden her. Betrag und Quelle prüfen | Gemeinsamer Eintrag für unterbrochenen Ertrag könnte das Parken in Wartung und Run-Ende vereinheitlichen. Die 701 Bytes der Wahl bleiben fachlich nötig | Zusätzliche Kinder für Ersatz und Wartung brauchen getrennte Abschlussbedingungen. Kein verlorener Rückweg wie beim [Stresstest oder Zugriff](project-lion-piloten.md) |
| D | Abgangsliste behält Quelle und nächsten Paketindex, stoppt bei Wahl und Spielende. Verkauf muss den Abgang korrekt auslösen | Ein Abgangseintrag könnte die Bereitschaft vor dem nächsten Paket übernehmen. Reihenfolge und Index bleiben nötig | Eintrag unter Apotheke und etwaiger Tag-Reaktion erfordert auch nach letztem Paket eine klare Trennung von Beleg und Rest. Der übersprungene Abgang von 380 bleibt ungelöst |
| K | Erfolgreiche Trace hält ihre Zielbindung nach Run-Ende. Tausch besitzt seine Speicherwahl. Überlastung folgt nach Installation | Eine ausstehende Trace-Folge könnte ihren eigenen Rückweg ersetzen. Run und Installation dürften nicht wiederbelebt werden | Kein gezeigter gemeinsamer Elternauftrag für diese drei Fälle. Zusätzliche Kombinationen hätten keine belegte Wiederverwendung |

**Konkrete Erweiterungsprobe als Entwurf.** M7 v9 könnte über
`run_start_damage` und `first_damage_draw` einen typisierten Eintrag für
den aktuellen Agenda-Treffer erhalten. Nur die aktive, an Tag und Quelle
gebundene Steuer dürfte ihn erzeugen. Das oberste Ergebnis wäre genau
einmal zu verbuchen, auch bei vollständigem Ersatz. Erst die restlichen
Agenden abarbeiten, dann Steuer und Ziehung schließen, dann den Marker
zurückgeben. Bei 1226 stattdessen nach den verdienten Folgen den Run
beenden. Bei Flatline nur den letzten Beleg sichern und alle abhängigen
Rückwege verwerfen. Einfügen, Nachbarprüfung, Kopie, JSON-Validierung,
Wiederaufnahme, Replay und Undo müssten diese Kombination und die
kürzeren T-Varianten kennen. Dazu kommt ein weiterer kopierter und
gespeicherter Eintrag, abzüglich tatsächlich abgelöster Felder. Für die
drei Varianten sind gleich viele fachliche Entscheidungen zu erwarten.
Ein messbarer Gewinn pro Aktion ist offen.

**Weitere Karte als Prüfstein.** Für eine zweite Wirkung wie Mateo mit
anderer Paketfolge deklariert der Autor heute die geordneten Pakete am
Abgang und prüft Schutz, gezogene Karte, zweite Quelle und Tod. Mit einem
Abgangseintrag müsste der gemeinsame Treiber zusätzlich Quelle und
Paketübergabe garantieren. Ein tieferer Stapel verlangte zusätzlich den
Nachweis aller erlaubten Eltern bei unterbrochener Ziehung. Keine dieser
Varianten entscheidet, ob die Karte überhaupt abgegangen ist. Das
Schrittprotokoll genügte für die Diagnose. Kein Bedarf für zusätzliche
Laufzeitprotokolle.

## Abschlussbericht LION-22

1. **Hoch, reguläre Aktionen verhindern eine fällige Niederlage.** 312 umgeht beim
   Verkauf von 380 die Abgangspflicht. Die Gegenposition, drei Credits
   Erlös könnten die fehlenden drei decken, scheitert an der ausdrücklichen
   Errata und erklärt auch die dreizehn Credits bei ausreichendem Guthaben
   nicht. Beide Reproduktionen zeigen denselben Fehler. Die Zugendkontrolle
   belegt die richtige Abgabe außerhalb des Verkaufs.
2. **Hohe Wirkung bei beschädigten Zuständen, Eintritt offen.** D kann
   den Sieger ändern, M und T können den Rückweg verlieren, P kann Credits
   erfinden. Gegen die Annahme eines regulären Spielfehlers sprechen die
   intakten Durchläufe. Gegen die Annahme, die Zustandsprüfung genüge,
   sprechen die einzeln akzeptierten Änderungen samt erster Antwort.
   Die Beobachtung gilt für die geprüften Engine-Eingänge. Ob ein
   persistierter Fremdstand die vorgeschalteten Prüfungen passiert, ist offen.
3. **Klärungsbedarf bei Abgängen.** Bei 498 hängt die erste verlorene
   Karte von der Reihenfolge einer als ungeordnet angebotenen Auswahl ab.
   Die Kurzfelder zu D2 könnten als
   Gesamtschaden gelesen werden. Die drei einzelnen Belege der letzten
   Aktion sind vollständig. Ein sichtbarer Chronikfehler ist damit
   weder bewiesen noch ausgeschlossen. Auch die zeitliche Verfügbarkeit
   des Verkaufserlöses bei Mateo bleibt offen.

**Architekturentscheidung am Stand `49aaf742b8`.** Den gemeinsamen Stapel
in seiner heutigen Form beibehalten. Die fachliche Tiefe übersteigt
seine Länge. Das stärkste Argument für eine Erweiterung ist die verteilte
Rückgabe in M. Die zusätzliche Ebene würde eine Rückgabe zentralisieren,
aber weder die Liste gleichrangiger Quellen noch den späteren Run-Abschluss
ersetzen. Keine der beobachteten Fehlwirkungen entsteht durch erschöpfte
Stapeltiefe. Die Ablehnung eines synthetischen dritten Eintrags allein
wäre kein Beleg für diese Entscheidung.

| Fall | Größte belegte Tiefe fachlich / im Stapel | Rückweg, Urteil und Gegenargument | Grenze |
| --- | --- | --- | --- |
| T | 3 / 1 | **Lokal korrigieren.** Apotheke gibt Tag-Folge und Ziehung zurück. Zwei ausstehende äußere Steuern in T-paid widerlegen die bereits fertige Ziehung | Andere Zugabschlüsse separat binden |
| M | 4 / 2 | **Lokal korrigieren.** 724 → Steuer → Ziehung → Marker. M-end hat fünf offene Aufgaben, der Endauftrag ruft die Markerfolge aber nicht auf. M7 entkräftet den Einwand des bereits erreichten Spielziels | Vorbereitete Marker. Kein Nachweis einer globalen Höchsttiefe |
| P | 1 / 0 | **Lokal korrigieren.** Ertragsfolge wartet auf Umleitung. Die geparkte Wahl ist kein weiterer Zahlungsvorgang. Gleiches Ergebnis in beiden Reihenfolgen | Integrität einer gekürzten Liste braucht eine unabhängige Referenz |
| D | 2 / 1 mit Steuer, sonst 1 / 0 | **Lokal korrigieren.** Abgang wartet auf Apotheke, diese gegebenenfalls auf Steuer. Zweite Quelle verlängert die Liste. Das Umkehren der Auswahl kehrt die Quellenfolge um | Gleichzeitiger Abgang mit 498 belegt, Bedeutung der Auswahlreihenfolge offen |
| K | Je höchstens 1 / 0 in den Kontrollen | **Beibehalten.** Geschütztes Programm bleibt nach dem Run an die Trace gebunden. Speicherwahl und Überlastung brauchen keine gemeinsame Rückkehr zur Installation | Keine Kombination aller drei Kontrollfälle geprüft |

**Ergänzende Gegenproben zur Abnahme.** D2 aus `departure(2, 3)`,
zusätzlich 525 mit `putCorpRootInRemote` offen und aktiv setzen und das
Guthaben vor dem Verkauf auf null setzen. Nach Verkauf in v8 sechs
Credits, nach `draw` in v9 eine Steuerfrage bei unveränderten Paketindizes
1 und 0 und genau einem Eintrag `first_damage_draw`. Nach `pay_credit`
in v10 fünf Credits und alle drei restlichen Pakete. Endhash und Replay
`fnv1a:87dd8b7d`. Das bestätigt die technische Reihenfolge aus A.

Bei P in v12 nur `remaining[0].sourceCardId` auf die Instanz des gespielten
Events 310 oder nur `sourceDefinitionId` auf 310 setzen. Die Importprüfung
beanstandet jeweils die Quelle, `redirect_1` wird dennoch angenommen.
Beide Felder zusammen auf dieses zusammenpassende, fachlich falsche Paar
gesetzt passieren sogar beide Prüfungen. Nach `redirect_0` schreibt der
öffentliche Ersatzbeleg den Ertrag dem Event im Heap statt Anika zu.
Der Betrag bleibt gleich. Die Kartenidentität allein belegt also keine
Berechtigung für den Ertrag.

**Gleichzeitiger Abgang nachgewiesen.** Die unabhängige Abnahme
identifizierte die [Konzern-Detektei 498](../../../packages/cards/src/specs/originalset-v1/onr_v1_286_corporate-detective-agency.card-spec.ts).
Der [Korp-Auftrag](../../../packages/engine/src/game/engine-runtime-internal/corp-runtime-resolvers.ts)
übergibt beide Ziele an [die gemeinsame Zonenänderung](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts)
ab Zeile 193. Beide verlassen vor der ersten Abgangswirkung das Spiel.
Das Messprogramm wiederholt die unabhängige Probe mit Seed `lion3-batch`,
zwei installierten Mateo, 732, drei Handkarten und einem Tag.

| Version | Eingabe und Angebot | Ergebnis |
| --- | --- | --- |
| v9 | Korp spielt 498, Korp darf bis zu zwei Ziele wählen | Auswahl als `unordered` angeboten. Kein Stapel |
| v10 | Korp wählt beide Mateo, Runner erhält die Apothekenwahl | Beide im Heap, erster Hirnschaden verbucht. Die Abgangsliste wartet mit 1 und 0. Tiefe 1 / 0 |
| v11 | Runner zieht oder verzichtet | Vier Pakete insgesamt in der Reihenfolge Hirn, Fleisch, Hirn, Fleisch. Ziehen rettet mit leerer Hand, Verzicht führt zur Flatline. Keine Restliste |

Die Wiederholung bestätigt die vier Replay-Hashes der unabhängigen Probe.
In Installationsreihenfolge ergeben Ziehen und Verzicht `fnv1a:20b1fefb`
und `fnv1a:5d916e16`, umgekehrt `fnv1a:203c7709` und `fnv1a:075e4f7e`.
Die vollständigen Eingaben unterscheiden sich. Verschiedene Hashes allein
belegen daher keinen Fehler. Entscheidend ist, dass das öffentliche
Ergebnis `ordered` meldet und trotz gleicher Zielmenge beim ersten
Treffer je nach Eingabereihenfolge Karte 600 oder 595 fällt. Ob die Korp
die Reihenfolge steuern darf, ist zu klären. Dann entweder diese Wahl
ausdrücklich anbieten oder die ungeordnete Auswahl nach der maßgeblichen
Regel auflösen. Das betrifft den Auftrag vor der Schadensfolge.

**Empfohlener erster Folgeauftrag, noch nicht begonnen.** Den Verkauf in
`nonsearch-choice-handlers.ts` für Ressourcen an die bestehende
Abgangsbehandlung in `lifecycle-runtime.ts` anbinden. Vor jeder Gutschrift
die Verpflichtung von 380 genau einmal auflösen und bei Niederlage die
Auszahlung stoppen. Aufwand voraussichtlich klein bis mittel, da auch
Mehrfachauswahl, echte Abgänge, Hardware-Ersatz und Reihenfolge betroffen
sind. Abnahme mit beiden Guthabenvarianten aus LION-21, unveränderter Abgabe
am Zugende, Mehrfachverkauf in beiden Reihenfolgen, D2, öffentlichem
Beleg, Replay und Wiederöffnung.

**Danach getrennt bewerten.** Bei T und M die erlaubte Rückkehrphase beim
Erzeugen und vor Verbrauch fachlich binden. Bei P Beträge und Quelle gegen
den tatsächlichen Ertragsauftrag prüfen. Bei D Reihenfolge und Fortschritt
gegen den gebundenen Abgang prüfen. Aufwand für lokale Bindungen klein
bis mittel, für gelöschte oder verkürzte Listen abhängig vom vorhandenen
unabhängigen Journal- oder Snapshotnachweis. Ein aus der veränderten
Liste selbst berechneter Hash reicht nicht. Zuerst klären, was beim
Laden bereits abgefangen wird. Keine pauschale Zustandsprüfung je Aktion.
Ziel sind unveränderte legale Teilantworten und Ablehnung der belegten
Fehlbindungen vor Wirkung und Zufallsverbrauch.

**Revisionsgrenze.** Während der Untersuchung änderte sich das lokale
`main` nach dem Startabgleich. Der Vergleich von `6347383838` mit
`f3b1a903ab` zeigt unter anderem Änderungen an öffentlichen Chronikbelegen
und der Vergabe interner Effektkennungen bei Abgangsschäden. Der
Verkaufshelfer blieb in diesem Vergleich unverändert. Die Abnahme bezieht
sich auf die gemeinsame Prüfrevision. Vor einer späteren Übernahme
besonders die Belege bei D2 und die Sichtvergleiche erneut prüfen.

### Unabhängige Abnahme

Die dritte, an A und B unbeteiligte Instanz hat am Produktstand
`49aaf742b8` mit Nachweisen bis `d07f67dcef` den Abschlussbericht
unabhängig geprüft. Sie hat die neun Messfälle hashgleich wiederholt,
beide Chiba-Verkäufe und Kontrollen bestätigt, Spieler- und
Persistenzprüfungen im Code nachvollzogen und die vier Varianten von
498 selbst ausgeführt. Die fachliche Abnahme gilt mit der oben
eingearbeiteten Ergänzung zu D. Die anschließende eigene Wiederholung
bestätigte alle vier Varianten, einschließlich des ersten Zufallsverbrauchs
von Zähler 42 auf 43. Die gezielten Vitest-Läufe wurden im Hauptlauf
ausgeführt. Zwei zusätzliche Fälle zu verdeckten Zwillingen ergänzten
dabei die ersten 49 auf 51. Keine Änderung des Produktcodes.

**Ergebnis.** LION-19 bis LION-22 sind abgeschlossen. Die Entscheidung
gilt für die nachgewiesenen Abläufe. Der erste empfohlene Folgeauftrag
ist die Korrektur des Verkaufs. Die Umsetzung liegt außerhalb der Untersuchung.

## Lokale Übernahme

Der Merge `b4f616feb7` integriert `5d68c8e949` auf dem lokalen
`main` mit Chronikstand `f3b1a903ab`. Alle sieben Dateien wurden
konfliktfrei und unverändert aus dem Untersuchungsbranch übernommen.
Produktcode blieb unverändert.

Zwölf gezielte Fälle in `stack-persistence.test.ts` und
`marker-players.test.ts` bestanden. Geprüft wurden die vier neuen
LION-21-Fälle, verdeckte Zwillinge bei Wiederverbindung und Ziehung,
nummerierte Angebote, Kosten, Markerwahl und Undo nach Verteilung.
Das Messprogramm bestätigte alle neun Endhashes und alle vier
Replay-Hashes der Detektei. Die letzte Antwort in D2 lieferte drei
verschiedene interne Effektkennungen und die öffentlichen Belege
0, 1 und 2 für Fleisch, Hirn und Fleisch. Der Endhash blieb
`fnv1a:80c932cf`. Beide fehlerhaften Chiba-Verkäufe und die
Zugendkontrollen ließen sich auf dem Integrationsstand wiederholen.

Die [Korrekturplanung](project-lion-3-korrekturen.md) beginnt mit
diesem Spielfehler. Der folgende Startprompt gehört zur abgeschlossenen
Untersuchung.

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
