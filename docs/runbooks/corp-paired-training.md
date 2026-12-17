# Corporation · Training mit zwei Wegen aus derselben Stellung

Stand 17.12.2026 · Technische Basis `c779b14dfa9e8ae977cee8b924c4516d399b92d4`

## Ziel und Abgrenzung

Welche von zwei ausführbaren Corp-Strategien verbessert in derselben
Stellung die Aussicht auf einen Sieg? Das Lernziel ist die Differenz der
Ergebnisse zweier gespielter Wege. Der bisherige Versuch zur Vorhersage des
Siegers aus einem einzelnen Zugende ist im [Entwicklungsplan](../architecture/ai/learned-evaluation.md#planbarkeit-und-verbleibende-wertungszüge)
dokumentiert.

Der Versuch braucht ein reproduzierbares, fortsetzbares Kommando im
Repository, native Simulationen, ein Training und einen getrennten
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
  `packages/ai/src/simulation/corp-strategy-choice.native.test.ts`
  zeigt Aufbau und Aufzeichnung. Keine Abhängigkeit von alten Studienordnern,
  Windows-Pfaden, lokalen Deckbibliotheken oder privaten Bildquellen.
- Nur Originalset, Proteus und Classic verwenden. Beide Seiten vollständig
  prüfen. Maintenance Window und alle anderen Sets ausschließen.
  Format `unlimited`, sieben Agendapunkte, beide Seiten `hard`.
  Den Runner mit demselben unveränderten Controller frei spielen lassen.

## Versuchsaufbau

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
Referenz, L ergänzt die lineare Schätzung und N die neuronale. Für beide
Modelle denselben vorab definierten Einflussbereich verwenden. Die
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
