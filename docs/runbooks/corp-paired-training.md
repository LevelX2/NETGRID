# Corporation · Training mit zwei Wegen aus derselben Stellung

Stand 17.12.2026 · Training und unabhängige Prüfung V2 abgeschlossen

## Stand nach PR #33

Die [Umsetzungsstrategie](../architecture/ai/learned-evaluation.md#einstieg-für-die-fortsetzung)
ordnet den Versuch ein. Die folgende Übersicht trennt den abgeschlossenen
Versuch vom [Vorschlag für die nächste Serie](#nächste-trainingsgeneration).

| Phase | Ergebnis | Beleg |
| --- | --- | --- |
| Pilot | 8 Starts, 16 Partien. Zwei Wiederholungspartien getrennt gezählt. | [Pilot und Training](corp-paired-training-results.md) |
| Training | 200 Starts, 370 gewertete Partien, 172 Paare. 26 Starts ohne Alternative, zwei Referenzen am Aktionslimit. | [Manifest](corp-paired-training-manifest.json) und [Modelle](corp-paired-training-models.json) |
| Prüfung V1 | 24 von 40 Starts dokumentiert. Die Prüfung stoppte bei `heldout-005`. | [Historischer Zwischenstand](corp-paired-training-results.md#unabhängige-prüfung-fortsetzbarer-zwischenstand) |
| Prüfung V2 | Alle 40 ursprünglichen Starts, 120 Versuche, 117 reguläre Partien mit Replay. Nur `known-008` erreichte in allen drei Varianten das Limit von 600 Aktionen. | [Abschlussbericht](corp-paired-evaluation-v2-results.md) und [Ergebnisdaten](corp-paired-evaluation-v2-results.json) |

V2 ersetzt V1 für die unabhängige Auswertung. Dieselben Starts werden
einmal gezählt. Die 16 vormals offenen Starts sind erledigt. Bei allen
[15 reproduzierten Ausschlüssen](corp-paired-evaluation-v2-audit.json)
wich ausschließlich der Bewertungsvektor ab. V2 prüft die Werte für
jedes Modell separat. Bis zur ersten abweichenden Aktion müssen Befehle,
Zustände, sichtbare Eingaben, Zufall, Ereignisse und die modellunabhängigen
Angebote samt Reihenfolge und Bindung übereinstimmen. Andere Absichten
bei gleichem Befehl werden separat erfasst. Jede Einzelpartie hat ein
eigenes Zeitbudget von 420 Sekunden und einen eigenen gesicherten Stand.

| Corp-Decks | Gemeinsame Starts | A · Referenz | B · linear | C · neuronal |
| --- | ---: | ---: | ---: | ---: |
| Bekannt | 19 | 7 Siege | 8 | 6 |
| Neu | 20 | 5 Siege | 6 | 4 |
| Gesamt | 39 | 12 Siege | 14 | 10 |

Die beiden neuen Corp-Listen wurden jeweils mit zehn Starts geprüft.
Alle vier Runner-Listen waren aus dem Training bekannt. Gegenüber A
gewann B zwei zusätzliche Partien und verlor keine zuvor gewonnene.
C verlor zwei und gewann keine hinzu. Die geringe Zahl unabhängiger
Deckgruppen lässt die Übertragbarkeit offen. Kein Modell wird aktiviert.

## Nächste Trainingsgeneration

Für G2 gelten inzwischen der [gebundene Versuch](corp-g2-learning.md)
und die [öffentliche Sicherung durch Dot](corp-g2-dot-sicherung.md).
Die früheren Rückgaberegeln für private Checkpoints weiter unten
beziehen sich auf die historische Serie.

**Planungsstand nach PR #33.** Die nächste Frage ist, ob der lineare Zusatz die
deterministische Versuchsreferenz auch auf neuen Corp- und Runner-Strategien
verlässlich verbessert. Der nächste Dot-Auftrag soll dafür folgende Punkte
vor dem ersten Lauf konkret festlegen.

1. **Gruppen und Trennung.** Weitere unabhängige Deckfamilien beider
   Seiten auswählen und nach Inhalt trennen. Neue Seeds reservieren.
   Bekannte Decks, neue Corp-Decks und neue Runner-Gruppen getrennt
   auswerten. Alle Wege eines Starts gehören in dieselbe Datengruppe.
   Bereits ausgewertete V2-Fälle dienen nur noch der Diagnose.
2. **Trainingssignal.** Bei 23 Siegerwechseln in 172 Paaren zunächst
   die Ausbeute je Rechenstunde messen. Vorab unterscheiden, ob der
   Runner kurz vor dem Sieg steht, Credits knapp sind, eine Wertung
   gerade noch erreichbar ist oder Verteidigung mit Wirtschaft konkurriert.
   Je geeigneter Stellung neben der Referenz zwei bis drei ausführbare
   Alternativen prüfen. Fehlende Angebote und ausgeschlossene Wege
   getrennt zählen. Die unabhängige Prüfung bleibt freies Spiel.
3. **Ziel und Vergleich.** Sieg als Hauptziel beibehalten. Agendaertrag
   und Wertungschancen als getrennte Zusatzfragen untersuchen. Modelle
   vor der Prüfung einfrieren. Für die Spielstärke den linearen Zusatz
   gegen dieselbe deterministische Referenz paaren. Über eine weitere
   neuronale Variante erst anhand der Trainingsabdeckung entscheiden.
4. **Budget und Entscheidung.** V2 benötigte für 117 reguläre Partien
   zusammen 97,8 Minuten Worker-Laufzeit. Gesperrte Versuche, Sicherung
   und Prüfung kommen hinzu. Einen Pilot zur Laufzeitmessung einplanen.
   Vorab Zahl der Deckgruppen, Starts und Varianten, Zeit- und
   Speicherbudget, Sicherungsintervalle, Mindestabdeckung, praktisch
   relevanten Sieggewinn und zulässige Rückschritte in kritischen
   Stellungen festhalten. Unsicherheit über ganze Starts und Deckgruppen
   ausweisen. Umfang und Schwellen sind noch offen.

Große Läufe sind für Dot mit Rückgabe per GitHub-PR vorgesehen.
Eine Einsatzentscheidung erfordert zusätzlich den Vergleich zur
regulären Corp.

## Reproduktion

Die folgenden Stände in einem sauberen, getrennten Checkout verwenden.
Der weiterentwickelte `main` enthält andere Pakete und Daten. Die
Quellprüfung der Skripte verhindert die Vermischung der Versuche.

- Die [technische Basis](corp-paired-training-manifest.json) ist
  `c714760124e047348065303012d52dae640e7eab`. Das [Training und die erste Prüfung](corp-paired-training-execution.md)
  sind auf `390ca4fbc7feafe06280f2d1019efd8b250b323d` dokumentiert.
- Für den [V2-Ablauf](corp-paired-evaluation-v2.md) mit bestehendem privatem
  Checkpoint gilt exakt `63b43ef058c968df70f745fceb70b1a6044b8246`,
  Node `v24.24.0` und pnpm `10.33.2`. Für einen frischen Prüflauf ist
  auch der PR-Stand `38f4dbac19bf6a05304a0c88f744908de8a715f5` mit
  denselben Werkzeugversionen geeignet. Das Modell bleibt eingefroren.
- Die historischen Regeln für die Datenbildung folgen unten. Für die
  unabhängige Prüfung gelten die V2-Regeln. Private Spielverläufe und
  Checkpoints bleiben außerhalb von Git.

Die Integration prüft fehlende Set- und Versionsangaben bei der
Deckvorbereitung und trennt abgelehnte Vergleiche bei der Auswertung.
Die Prüfsumme des Designs mit allen 248 Starts ist unverändert. Die
veröffentlichten Modellparameter und Ergebnisdateien stammen weiterhin
aus dem ursprünglichen Versuch.

Auf einem sauberen `main` mit vollständiger Git-Historie lassen sich
die Bindung der Ergebnisdaten und die Sperre einer abweichenden
Laufzeitbasis ohne Simulation prüfen. Auf dem ursprünglichen PR-Stand
prüft der Checkpoint-Test die Wiederverwendung des Manifests und die
Abweisung einer manipulierten Prüfsumme.

```sh
node --import tsx --test scripts/corp-paired-training.test.mts scripts/corp-paired-evaluation-v2.test.mts
```

## Ziel und Abgrenzung

Welche von zwei ausführbaren Corp-Strategien verbessert in derselben
Stellung die Aussicht auf einen Sieg? Das Lernziel ist die Differenz der
Ergebnisse zweier gespielter Wege. Der bisherige Versuch zur Vorhersage des
Siegers aus einem einzelnen Zugende ist im [Entwicklungsplan](../architecture/ai/learned-evaluation.md#planbarkeit-und-verbleibende-wertungszüge)
dokumentiert.

Der Versuch umfasst native Simulationen, ein Training und einen getrennten
Vergleich. Ausschließlich die experimentelle Wahl der Corporation ist
Gegenstand des Versuchs. Reguläre KI, Runner, Karten, Engine-Regeln
und bestehende Sicherheitsgrenzen bleiben unverändert. Ein PR dient
der Prüfung. Die Aktivierung im Spiel ist eine separate Entscheidung.

## Arbeitsumgebung

- Von dem vereinbarten Basisbranch in einem isolierten Checkout abzweigen.
  Basis-SHA, Laufcode-SHA, Node- und pnpm-Version festhalten. Keine
  zwischenzeitlichen Änderungen an der Vergleichsbasis einmischen.
- `AGENTS.md`, `packages/ai/AGENTS.md`, [Testregeln](testing.md),
  [Cloud-Umgebung](cloud-development.md) und die verlinkten KI-Verträge lesen.
  Node 24, pnpm 10.33.2 und `corepack pnpm install --frozen-lockfile`
  verwenden. Die Simulation läuft ohne App-Server, Browser oder persönliche
  Datenbank.
- Aus dem versionierten Standarddeckkatalog und der nativen Deckvorbereitung
  neue Snapshots erzeugen. Das Beispiel in
  `packages/ai/src/simulation/corp-strategy-choice.test-support.ts`
  zeigt Aufbau und Aufzeichnung. Keine Abhängigkeit von alten Studienordnern,
  Windows-Pfaden, lokalen Deckbibliotheken oder privaten Bildquellen.
- Nur Originalset, Proteus und Classic verwenden. Beide Seiten vollständig
  prüfen. Maintenance Window und alle anderen Sets ausschließen.
  Format `unlimited`, sieben Agendapunkte, beide Seiten `hard`.
  Den Runner mit demselben unveränderten Controller frei spielen lassen.

## Ursprünglicher Versuchsaufbau

1. Vor dem Pilotlauf vorhandene Einstiegspunkte prüfen.
   `scripts/corp-midgame-study.mjs` enthält Auswahl und Paarprüfung für
   eine frühere Studie. Deren Annahmen über die Referenzwahl gelten nur
   dort. `scripts/lib/corp-ability-model.mjs` enthält eine lineare
   Paarbewertung. `scripts/lib/corp-terminal-value.mjs` enthält eine
   Stellungsbewertung mit verdeckter Schicht. Die bisherigen Skripte
   bilden zusammen noch keinen vollständigen Generator für diesen Versuch.
2. **Pilot mit acht eigenen Starts.** Je Start eine Referenzpartie und
   soweit möglich eine Partie mit genau einem Eingriff. Mindestens ein
   Paar erneut rechnen und auf Gleichheit prüfen. Laufzeit, Speicherbedarf,
   tatsächliche Zahl geeigneter Entscheidungen und Anteil der Paare mit
   unterschiedlichem Sieger protokollieren. Den Neustart nach Unterbrechung testen.
   Pilotfälle bleiben aus Training und Prüfung heraus.
3. **200 frische Trainingsstarts** in Blöcken zu 20. Mindestens acht
   Corp-Decks und mehrere Runner-Stile ausgewogen einplanen. Vor dem
   ersten Trainingsstart Decklisten, Paarungen, Seeds, Auswahlregel,
   Abbruchregeln, Merkmale und Auswertung festschreiben. Kennungen
   und Hashes für Herkunft und Gruppierung verwenden.
4. **40 weitere Prüfstarts** mit dem gleichen Runner pro Start. Eine Hälfte
   verwendet bekannte Corp-Decks mit neuen Seeds, die andere mindestens
   zwei zurückgehaltene Corp-Decks. Nach Deckinhalt gruppieren, damit
   Umbenennungen die Trennung nicht aufheben. Alle Varianten eines Starts
   bleiben in derselben Gruppe. Vor den Prüfpartien Modelle und
   Eingriffsgrenzen einfrieren.
5. Die Startzahlen sind Zielgrößen. Für einen Start ohne geeignete Wahl
   gibt es kein Paar. Solche Starts gesondert ausweisen und keine Ergebnisse
   ergänzen. Bei Laufzeitgrenzen den belegten Stand, die verbleibenden
   Blöcke und den genauen Fortsetzungsbefehl liefern. Je Block Konfiguration
   und Prüfsummen binden. Bereits bestätigte Ergebnisse wiederverwenden.
   Unvereinbare Stände oder technische Fehler sichtbar sperren.

## Eine Entscheidung pro Trainingspaar

Die Referenz ist die deterministische Versuchsvariante mit vollständiger
Planprüfung. Bei `simulateAiGame` in `packages/ai/src/simulation.ts`
die folgenden Einstellungen für `corpStrategyExperiment` verwenden.

```ts
{
  mode: "evaluate",
  scope: "portfolio",
  positionPlanning: true,
  continuation: "bind",
  purposeCredits: true,
  followUpOffers: true,
  resolveTies: true,
  incomeActions: true,
  earlyDefense: true,
  planReview: true,
  goalPressure: true,
  evaluate: evaluateDeterministicCorpStrategy,
}
```

- In A das tatsächlich ausgeführte Angebot über `corpStrategyCapture`
  und `diagnosticAppliedActionCapture` feststellen. Die ausgeführte
  Wahl kann vom ursprünglichen Planvorschlag und vom höchsten Einzelwert
  abweichen. Nur freie Entscheidungen mit unterschiedlichen ausführbaren
  Befehlen und vollständig messbaren Zugenden zulassen.
- Die Auswahl darf weder Sieger noch spätere Ereignisse sehen. Vorab
  festgelegte Prioritäten und Seed verwenden. Bevorzugt zwischen Schutz,
  Wertung und Finanzierung vergleichen. Gesondert zählen, ob bei sechs
  Runner-Punkten ein wirksamer Schutzweg vorliegt und welche Wertung mit
  den verbleibenden Pflichtzügen erreichbar ist. Fehlende Alternativen
  nach Ursache aufschlüsseln.
- B vom identischen Spielstart samt Deckreihenfolge, Match-ID, Spiel- und
  Simulationsseed vollständig neu spielen. So entstehen auch Plangedächtnis
  und Gegnerbeobachtungen neu. Bis zur gewählten Stelle unverändert
  bewerten. Dort ausschließlich im freien Vergleich den vorab bestimmten
  Gegenweg bevorzugen. Eingriff anhand der gezählten Aktionen und der
  übereinstimmenden Eingaben binden. Der gebundene Versuch unterstützt
  kein isoliertes `actionIndex`-Experiment. Keine Aktion direkt erzwingen.
  Danach wieder die gleiche deterministische Bewertung benutzen.
- Für jedes Paar identische Eingaben, Reihenfolge und Bindungen der
  Angebote, Befehle und Zustands-Hashes bis unmittelbar vor dem Eingriff
  belegen. Zufallsverlauf und Historie müssen bis dahin übereinstimmen.
  Nur aufnehmen, wenn der erste abweichende Befehl genau der ausgewählte
  Gegenweg ist. Eine geschützte Entscheidung oder fortbestehende
  Planbindung gilt als ausgebliebener Eingriff.
- Beide Wege bis zum regulären Spielende führen. Alle Befehle einschließlich
  Engine-Zufallsentscheidungen nativ wiederholen. Legalität, Planbindung,
  Replay, Ereignisse, Zufallsbelege und StateHash prüfen. Bei
  Datenleck, ungeklärter Abweichung, Timeout oder Ersatzentscheidung den
  betroffenen Lauf mit Diagnose kennzeichnen und von der Wertung sperren.

## Modell und Entscheidungskriterium

Je gültigem Paar gilt `Ziel = Sieg(Corp in B) − Sieg(Corp in A)` mit
Werten −1, 0 und +1. Gleiche Sieger zählen mit. Zahl der Paare mit
unterschiedlichem Sieger gesondert ausweisen. Als Eingaben dienen nur
die vor der Entscheidung bekannten, seitensicheren Merkmale der Angebote,
einschließlich der automatischen Deckstrategie, beobachteter Runner-Mittel,
Schutzkosten und Wertungsfristen. Keine IDs, konkreten Deckschlüssel,
verdeckten Karten, zukünftigen Ereignisse oder Endergebnisse als Merkmale.

Lineare und kleine neuronale Paarbewertung auf denselben Beispielen
trainieren. Vertauschen der beiden Angebote muss das Vorzeichen der
Differenz umkehren. Die Vorhersagen müssen zu einer konsistenten Bewertung
aller Angebote führen. Parameterwahl nur innerhalb der Trainingsgruppen.
Wenn die Zielwerte keine unterscheidbare Information enthalten, den Befund
ausweisen und keine Verbesserung behaupten.

Auf jedem Prüfstart drei freie Partien vergleichen. A ist die obige
Referenz, B ergänzt die lineare Schätzung und C die neuronale.
Im Trainingspaar bezeichnet B die vor dem Modelltraining gezielt
bevorzugte Alternative. Für beide Modelle denselben vorab definierten
Einflussbereich verwenden. Die
Planmodule führen weiterhin ihre eigenen gebundenen Schritte aus.
Corp-Siege, gewonnene und verlorene Siegerwechsel, unveränderte Partien,
tatsächlich geänderte Befehle, fehlende Folgeangebote und erreichte
Wertungsfenster getrennt nach bekannten und neuen Decks berichten.
Zeit und Speicher pro Block ergänzen. Unsicherheit auf Ebene der
gemeinsamen Starts und Decks ausweisen. Ein besserer Modellfehler allein
belegt keine höhere Spielstärke.

## Rückgabe und Prüfung

- Kleine, geprüfte Änderungen am Versuchscode, Tests, reproduzierbare
  Befehle, kompakte Modellparameter und ein maschinenlesbares Manifest
  mit Prüfsummen. Eine aggregierte Ergebnistabelle und Grenzen des
  Versuchs in die PR-Beschreibung aufnehmen. Unvollständige Läufe klar
  als Zwischenstand markieren.
- Neue Tests für wiederholbare Paarbildung, falsche Zielbindung,
  widersprüchliche Verlaufsdaten, Gruppenüberschneidung, Modellrichtung
  und Fortsetzung. Die betroffenen nativen KI- und Modelltests ausführen.
  Je nach Änderung die im Projekt vorgesehenen Typ- und Strukturprüfungen
  ergänzen. Keine Tests abschwächen.
- Vollständige Spielverläufe, lokale Berichte, Datenbanken, persönliche
  Dateien, Zugangsdaten und ungeprüfte Artefakte bleiben außerhalb von Git.
  Für die Wiederholung auf einem anderen Rechner ein sauberes Kommando ab
  dem Repository-Checkout nachweisen. Nur einen gesondert freigegebenen
  Ergebnisbranch und PR verwenden. Kein automatischer Merge.
