# Projekt Meister Proper · Regelengine prüfen und verbessern

Diese Seite ist das führende Dokument für Meister Proper. Ziel ist eine
Regelengine, die zulässige Aktionen zuverlässig ausführt, gemeinsame
Mechaniken für weitere Karten nutzbar macht und wiederholte Arbeit dort
vermeidet, wo ein messbarer Vorteil entsteht.

## Auftrag und Stand

Die gesamte Regelengine wird dateiweise geprüft. Die Engine bleibt die
einzige Regelautorität. Für jeden Pfad zählen Angebot und erneute Prüfung,
Kosten, Ziele, Timing, Unterbrechungen, Zustandsänderung, Sicht beider
Seiten, öffentliche Folgen und deterministisches Replay. Gleiche
Regelschritte sollen dieselbe Funktion verwenden. Verschiedene
Kartenregeln bleiben unterscheidbar. Die [aktuellen Architekturverträge](README.md)
führen die technischen Einzelheiten.

**Stand am 29.12.2026 um 10:39 MEZ.** Der P2-Auftrag
[RGE-U01](https://chatgpt.com/space/page_d2debf3f78148191a20d76ecb617e92e)
ist lokal abgenommen und in `main` enthalten. Von den 22 P3-Fachpaketen
hat eines einen Zwischenstand. Keines ist vollständig geliefert.

- [RGE-01](https://chatgpt.com/space/page_4614352b73c08191acb5fb6269c6b395)
  ist nach Etappe 4 von 7 für P2-Nacharbeit pausiert. Die vier Prüftabellen
  belegen genau die ersten 54 von 100 zugewiesenen Dateien. Als Nächstes
  stehen in Etappe 5 sechs Dateien zur Run-Historie an. 46 Dateien sind offen.
- RGE-02 bis RGE-22 stehen ohne dokumentierten Zwischenstand bereit.
  [RGE-23](https://chatgpt.com/space/page_d50ee2d5a9188191a214b6bb874e7bdc)
  gleicht die Fachpakete nach deren Rückgabe ab.
- Die [Auftragsliste und Arbeitsseiten im Netgrid-Space](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
  dienen der Übergabe, Fortsetzung und lokalen Abnahme. P3 umfasst
  Analyse und Vorschläge. Eine Umsetzung erfordert einen eigenen Auftrag.
  Priorität und Abnahme bleiben getrennt.

## Nächste Schritte aus RGE-01

Dot hat die fünf Befunde auf `cc7ddd1179` statisch untersucht. S2-A und
S2-B sind mit Spielaktionen reproduziert und korrigiert. Als Nächstes
S4-A mit einem vorübergehenden Host prüfen, danach die beiden ausgelassenen
Zugbeginn-Effekte.

**S2-A · Bargain with Viacox.** Bei leerem Stapel (Wurf 1) und einer
unspielbaren Handkarte (Wurf 6) blieben nach dem Verzicht fünf statt vier
Klicks. Die [Auflösung der unmöglichen Aktion](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.ts#L662)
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
Beide Fortsetzungen [prüfen die ursprüngliche Bindung](../../../packages/engine/src/game/engine-runtime-internal/turn-action-economy-runtime.ts#L319)
vor der Zahlung. Wer bei vollem Speicher kein Programm aufgibt, behält die
Pflicht zur Installation derselben Karte. Der Wurf wird nicht wiederholt.

Die Regeltests oben prüfen Abbruch, erneuten Versuch, Zahlung über das
Chiba-Bankkonto, veränderte Quelle oder Zielkarte und Replay. Nach der
Installation bleiben vier normale Klicks. Die Chronik zeigt in beiden
Sichten in DE, EN und FR die offene Zahlung und erst danach die Installation.
Die eigene Abrechnung von Valu-Pak und Club bleibt erhalten.

| Befund | Kleinster Ansatz | Gezielte Abnahme |
| --- | --- | --- |
| S4-A · Sneak Preview mit Afreet | Die [Rückgabe am Zugende](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts#L622) verschiebt den Host direkt auf die Hand. Die [bestehende Programmrückgabe](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts#L437) behandelt auch dessen Gäste. Diesen Abgang gemeinsam nutzen. | Afreet vorübergehend installieren und ein Programm darauf ablegen. Am Zugende muss Afreet auf der Hand und der Gast im Heap liegen. Speicher und Hostbindung prüfen, auch bei vorherigem Abgang eines der Programme. |
| S3-A · Zwei AI Board Member | Das [Angebot zu Zugbeginn](../../../packages/engine/src/game/engine-runtime-internal/turn-corp-start-runtime-resolvers.ts#L1212) endet nach der ersten Quelle. Nach Annahme oder Ablehnung die noch fälligen Instanzen in stabiler Reihenfolge bearbeiten. | Eine und zwei gewertete Kopien vergleichen. Je fälliger Quelle genau ein Wurf und eine Entscheidung, auch nach Wiederaufnahme. Die Reihenfolge gegenüber dem Pflichtziehen gesondert klären. |
| S3-B · Boardwalk und Deep Thought | Der [private Blick ins HQ](../../../packages/engine/src/game/engine-runtime-internal/turn-runner-start-runtime-resolvers.ts#L944) kann den Blick auf F&E verdrängen. Nach [Abschluss der Auswahl](../../../packages/engine/src/game/engine-runtime-internal/choice-hidden-zone-resolvers.ts#L141) nur den noch fälligen Zugbeginn-Effekt fortsetzen. | Bei zwei Boardwalk- und drei Deep-Thought-Markern beide Rechte genau einmal gewähren. Leere Zonen, private Sicht und unveränderte Zufallsziehung beim zweiten Blick prüfen. |

Die allgemeinen Zugaktionen aus S2 und die Installationsfolgen aus
RGE-U01 haben unterschiedliche Zuständigkeiten. Gemeinsam nutzbar ist
die Abrechnung einer tatsächlich verbrauchten Aktion. Bei S3 ist die
Fortsetzung noch fälliger Quellen der gemeinsame Schritt. Die private
Einsicht und die Entscheidung über einen Zusatzklick bleiben getrennt.

**Noch zu klären.** Bei Edgerunner die zulässigen klickfreien Reaktionen
im jeweiligen Zeitfenster prüfen (S1-C). Bei Viacox mit Wurf 6 muss die
Korp [laut Errata](../../source/Netrunner%20Errata%201.70.md#L1569)
die ausgewählte Karte sehen können, auch wenn sie nicht spielbar ist
(S2-C). Dafür beide Sichten und den öffentlichen
Verlauf vergleichen. Ein Informationsleck ist bisher nicht belegt.
Die Valu-Pak-Befunde S1-A und S1-B sind durch RGE-U01 bereits bearbeitet.

## Abdeckung und Änderungen seit der Beauftragung

Die Dateilisten aus RGE-01 bis RGE-22 enthalten alle **1.637 Pfade** des
[Ausgangsstands cc7ddd1179](https://github.com/LevelX2/NETGRID/commit/cc7ddd1179dfc29a16dd80fe636469c03d26a5cb)
genau einmal. Die ursprüngliche Bestandsaufnahme und die Laufzeitmessungen
beziehen sich auf diese Version. Beim Abgleich mit `main` auf `def9bbf395`
waren 1.574 Dateien unverändert, 63 geändert und drei neu. Von den
66 abweichenden Pfaden betreffen 37 auch RGE-U01. Die 63 Änderungen
verteilen sich auf 19 Fachpakete. In RGE-01 sind 15 Dateien betroffen,
darunter 14 der 54 bereits untersuchten. Die vollständige Liste lässt sich mit
`git diff --name-status cc7ddd1179 def9bbf395 -- packages/engine/src packages/engine/vitest.config.ts`
nachvollziehen.

Die drei neuen Pfade fehlen im ursprünglichen Auftrag. Für die lokale
Nachprüfung sind sie wie folgt zugeordnet.

| Fachpaket | Neuer Pfad | Entscheidende Gegenprobe |
| --- | --- | --- |
| [RGE-16](https://chatgpt.com/space/page_0909730e95348191b57a62eb8ac7f8f9) | [Tagvermeidung](../../../packages/engine/src/game/damage/runner-tag-avoidance.ts) | Zwei verschiedene Quellen gewähren je einen Schutz. Der erste Tag verbraucht genau den ältesten Schutz. Quelle, verbleibende Anzahl und öffentlich sichtbarer Auslöser müssen auch nach einer Unterbrechung stimmen. |
| [RGE-20](https://chatgpt.com/space/page_096b4f3b1df88191b281d3a275e5aecd) | [Testaufbau für Tagvermeidung](../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture.ts) | Die künstlich in den Heap gelegte Quelle mit einer regulär gespielten Karte vergleichen. Der Aufbau darf eine fehlende Bindung an Instanz, Fähigkeit oder Effekt nicht verdecken. |
| [RGE-21](https://chatgpt.com/space/page_96f3823d917081918643742d383014b0) | [Regression für gebundene Programminstallationen](../../../packages/engine/src/index-tests/mechanics/restricted-program-sequence-repair.test.ts) | Valu-Pak und Club mit und ohne freie Klicks vergleichen. Eine zuvor gültige Reparatur muss während der Folge scheitern, der Stopp muss ausführbar bleiben. |

Beim Eingang eines Fachpakets die belegten Pfade mit seiner Liste
vergleichen. Bei einer geänderten Datei zuerst prüfen, ob der betreffende
Regelpfad noch existiert und die Gegenprobe auf dem aktuellen Stand
dieselbe Wirkung hat. Bis zum Abschluss neu hinzugekommene Dateien separat
erfassen. Regelverstöße, unspielbare Folgen, Sichtfehler und abweichende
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
[Chroniktest](../../../apps/web/app/chronicle.test.ts#L7095) scheiterte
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
führt die Restmenge für die Programmfolgen, die Korp-Installationen
von Edgerunner und die optionale Hardware-Installation. Die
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
jeweiligen Regelpfade. Dazu gehören [Suche](../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts),
[Begegnung](../../../packages/engine/src/game/run/encounter-resolution.ts)
und [Ziehersatz](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts).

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
| Als Nächstes · mittel | [RGE-09](https://chatgpt.com/space/page_8965ce30f544819196a3ecad86f2f214) umfasst die verfügbare Punktzahl für Rez-Kosten. Zwei Berechnungen prüfen die Eingaben unterschiedlich streng. Ein Fehlbetrag im regulären Spiel ist bisher unbelegt. | Die Restpunkte je Agenda gemeinsam berechnen. Die nachfolgenden Gegenproben klären, welche Unterschiede erhalten bleiben müssen. |
| Bei weiterer Nutzung · mittel | [Strategic Planning Group](../../../packages/engine/src/game/choices/strategic-planning-group-draw-choice.ts) teilt bereits die Ermittlung der Quelle für Vorschau und Ziehen. Prompt, Choice und Ergebnisfelder nennen die Karte. [Crash Everett](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) hat andere Zielzonen und Auswahlmöglichkeiten. | Zunächst nur die Bindung an tatsächlich gezogene Karten und die einmalige Rückkehr vergleichen. Korp legt eine Karte unter F&E, Runner legt zurück oder trasht. Eine gemeinsame Transaktion lohnt sich nur bei nachweislich gleichen Schritten. Leerzug, Mehrfachzug, Abbruch und beide Sichten prüfen. |
| Bewusst speziell lassen | [Murphy](../../../packages/engine/src/mechanics/murphy-program-markers.ts) reagiert auf bezahlte Programmfähigkeiten und würfelt pro Marker. [Trode Set](../../../packages/engine/src/game/run/trode-set.ts) erkennt die Quelle schon am mechanischen Merkmal. | Kartennamen im Dateinamen sind allein kein Mangel. Gemeinsame Zählermutation, Zufallsnachweis und Verhinderung nutzen. Eigene Auslöser und abweichende Subroutinenregeln erhalten. |

### Nächster Vergleich für RGE-09

Im [Rez-Angebot](../../../packages/engine/src/game/payment/corp-rez-cost.ts#L1355)
überspringt `corpAgendaPointTotalForRezCost` eine fehlende Instanz und
rundet Werte ab. Die [Vorschau](../../../packages/engine/src/game/payment/corp-rez-cost.ts#L705)
meldet bei unvollständigen oder widersprüchlichen Daten über
`exactCorpAgendaPointTotalForRezCost` eine unvollständige Berechnung.
Auf gültigen Daten kann die vorhandene Funktion
[`remainingScoredAgendaPoints`](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts#L20)
den Restwert je Karte liefern. Die strengere Prüfung muss vorher erfolgen,
damit ein überzogener Punktestand erkennbar bleibt.

- **Rechenprobe.** Zwei gedruckte Punkte plus ein Marker abzüglich
  zweier verbrauchter Punkte ergeben einen Restpunkt. Mit einem Bonuspunkt
  hat die Korp zwei verfügbare Punkte. Angebot, Vorschau und Abbuchung
  bei Kosten von null, zwei und drei Punkten vergleichen. Eine abgelehnte
  Zahlung darf weder Bonus noch Karten verändern.
- **Grenze der Wiederverwendung.** Die [Korp](../../../packages/engine/src/game/state/corp-agenda-point-cost.ts#L34)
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

**Nächste Messung mit kleinem Umfang.** In einem isolierten Prüfprozess
die tatsächliche Zahl identischer Abfragen pro Entscheidung erfassen.
Hauptphase, große ICE-Auswahl, unterbrochene Zahlung sowie kurze und
lange Historie getrennt messen. Laufzeitverteilung und Speicheraufwand
für Erzeugung, Vergleich, Kopie und Ereignisprojektion vergleichen.
Nur bei wiederholbarem Vorteil die Reichweite der Wiederverwendung
ändern. Gleiche Version bei anderer Finanzierung, verdeckter Karte oder
anderem Geschwisterzweig muss verschiedene Ergebnisse erlauben.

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
und geprüft ist, neue und geänderte Pfade abgeglichen sind und jeder
wesentliche Befund mit Entscheidung und Nachweis oder offener Grenze
erklärt ist. Anhand der [Dokumentationsrichtlinie](../../decisions/docs-retention-current-state-policy-2026-07-08.md#ein-führendes-dokument-je-projekt)
diese Seite als Abschlussbeschreibung fortführen. Die Arbeitsseiten
und Anhänge nach der letzten Abnahme auf weiteren Bedarf prüfen.
Fachübergreifende Verträge behalten ihre eigene Aufgabe.
