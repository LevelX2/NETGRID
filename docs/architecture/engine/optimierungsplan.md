# Meister Proper · Regelengine prüfen und verbessern

Die [Einzelprüfung im Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
läuft als P3-Serie auf dem [Ausgangsstand cc7ddd1179](https://github.com/LevelX2/NETGRID/commit/cc7ddd1179dfc29a16dd80fe636469c03d26a5cb).
Alle Zahlen zur Bestandsaufnahme und die Laufzeitmessungen beziehen sich
auf diese Revision vom 29.12.2026. Vor einer Umsetzung jeden Befund mit
dem aktuellen Code abgleichen.

**Stand vom 29.12.2026.** [RGE-U01](https://chatgpt.com/space/page_d2debf3f78148191a20d76ecb617e92e)
ist lokal umgesetzt. Die nächsten Kandidaten sind die Agendapunkte bei
Rez-Kosten und der Aufwand wiederholter Angebotsabfragen.

## 1. Was bei der weiteren Prüfung zu beachten ist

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
führt die Restmenge für die Programmfolgen, die Korp-Installationen
von Edgerunner und die optionale Hardware-Installation. Die
[Zugarchitektur](turn-runtime-architecture.md) beschreibt die jeweiligen
Regeln. Bei neuen Karten zuerst prüfen, ob diese Profile passen.
Kartenspezifische Ereignisfelder und Bezeichnungen sind kein Beleg für
eine zweite Zustandsführung. Entscheidend ist, woraus Angebot, Zahlung,
Fortsetzung und Abschluss abgeleitet werden.

### Auswahlfunktionen

Alle elf betroffenen Aufrufer verwenden jetzt [`selectedChoiceIds`](../../../packages/engine/src/game/choices/choice-validation.ts).
Der gemeinsame Leser verarbeitet die vier erlaubten Eingabeformen.
Die Eingabeprüfung weist insbesondere Mischformen und doppelte Optionen
ab. Welche Ziele zulässig sind, in welcher Reihenfolge sie verarbeitet
werden und wie die Aktion fortgesetzt wird, entscheiden weiterhin die
jeweiligen Regelpfade. Dazu gehören [Suche](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts),
[Begegnung](../../../packages/engine/src/game/run/encounter-resolution.ts)
und [Ziehersatz](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts).

## 2. Weitere Wiederverwendung

Im Ausgangsstand enthielten 21 von 980 untersuchten TypeScript-Dateien
Schreibweisen von Valu-Pak und 15 solche von Edgerunner Temps. Ausgenommen
waren Tests, Testhilfen, die Verzeichnisse `index-tests`, `test` und
`test-fixtures` sowie `test-rules-scenarios.ts`. Die Treffer enthalten
auch Ausgabetexte. Maßgeblich für eine Zusammenführung sind gleiche
Regelentscheidungen und Zustandsänderungen.

| Reihenfolge | Beleg und Risiko | Vorschlag und Abnahme |
| --- | --- | --- |
| Als Nächstes · mittel | [corp-rez-cost.ts](../../../packages/engine/src/game/payment/corp-rez-cost.ts) berechnet ab Zeile 1355 und 1375 verfügbare Agendapunkte unterschiedlich streng. Die [Abbuchung](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts) hat bereits die Restwertberechnung. | Auf gültigen Eingaben Bonuspunkte, gedruckte Punkte, Marker und bereits verbrauchte Punkte mit derselben Rechnung bestimmen. Unvollständige Vorschau und zwingende Zahlung getrennt behandeln. Grenzfälle mit null, genau ausreichenden und zu wenigen Punkten vergleichen. Ein Fehlbetrag im normalen Spiel ist bisher unbelegt. |
| Bei weiterer Nutzung · mittel | [Strategic Planning Group](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts) teilt bereits die Ermittlung der Quelle für Vorschau und Ziehen. Prompt, Choice und Ergebnisfelder nennen die Karte. [Crash Everett](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) hat andere Zielzonen und Auswahlmöglichkeiten. | Zunächst nur die Bindung an tatsächlich gezogene Karten und die einmalige Rückkehr vergleichen. Korp legt eine Karte unter F&E, Runner legt zurück oder trasht. Eine gemeinsame Transaktion lohnt sich nur bei nachweislich gleichen Schritten. Leerzug, Mehrfachzug, Abbruch und beide Sichten prüfen. |
| Bewusst speziell lassen | [Murphy](../../../packages/engine/src/mechanics/murphy-program-markers.ts) reagiert auf bezahlte Programmfähigkeiten und würfelt pro Marker. [Trode Set](../../../packages/engine/src/game/run/trode-set.ts) erkennt die Quelle schon am mechanischen Merkmal. | Kartennamen im Dateinamen sind allein kein Mangel. Gemeinsame Zählermutation, Zufallsnachweis und Verhinderung nutzen. Eigene Auslöser und abweichende Subroutinenregeln erhalten. |

## 3. Aufwand je Entscheidung messen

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

**Nächste Messung mit kleinem Umfang.** In einem isolierten Prüfprozess
die tatsächliche Zahl identischer Abfragen pro Entscheidung erfassen.
Hauptphase, große ICE-Auswahl, unterbrochene Zahlung sowie kurze und
lange Historie getrennt messen. Laufzeitverteilung und Speicheraufwand
für Erzeugung, Vergleich, Kopie und Ereignisprojektion vergleichen.
Nur bei wiederholbarem Vorteil die Reichweite der Wiederverwendung
ändern. Gleiche Version bei anderer Finanzierung, verdeckter Karte oder
anderem Geschwisterzweig muss verschiedene Ergebnisse erlauben.

## 4. Prüfmaßstab und Abschluss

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
gültigen Stand prüfen. Nach Abschluss dauerhafte Regeln in die zuständigen
Verträge übernehmen und diesen Arbeitsplan gemäß
[Dokumentationsrichtlinie](../../decisions/docs-retention-current-state-policy-2026-07-08.md)
neu bewerten.
