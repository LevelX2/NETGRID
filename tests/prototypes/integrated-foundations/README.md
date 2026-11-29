# Acht Funktionsprototypen im gemeinsamen Teststand

Der isolierte Katalog kombiniert die unabhängig angenommenen Prototypen
627–634: zwei Korp-Operationen, drei Basis-Breaker und drei Runner-Karten für
Geld beziehungsweise Nachschub. Alle übernehmen ihre unveränderten
CardSpecs aus den angenommenen Quellen. Gemeinsame Basis ist `ade896b4d`;
die beiden folgenden Integrationscommits übernehmen ausschließlich die
weiteren experimentellen Specs und deren Tests. Engine, produktive KI,
normale Discovery und Standarddecks ändern sich dadurch nicht.

Ein einzelner Adapter ergänzt den experimentellen Testkatalog, die benötigten
Capability-IDs und die lokale Zulassung zur echten nativen Hintkompilierung.
Mehrere getrennte Vitest-Katalogmocks würden einander überschreiben. Die
normalen Projektionen, Format-/Deckprüfungen, LegalActions, Zahlungen,
KI-Entscheidungen und Capture-/Replaypfade bleiben unverändert.

Das gebundene lokale Quellenpaket hält die vollständigen kanonischen
DE-/EN-Fassungen, Notes, 24 ursprüngliche Fachpässe, die unveränderten aktuellen
Kopfbindungen und die angenommenen Spec-Gitblobs. Die acht Karten verwenden
keine Wartung oder Reparatur. Der Vergleich entscheidet keine Frage des
gemeinsamen Wartungsvertrags und ersetzt keine Prüfung der Setbalance.

Der vorbereitete Vergleich hat vier Varianten mit jeweils denselben zwei
neuen Seeds: unveränderte Kontrolle, nur Korpänderungen, nur Runneränderungen
und beide Seiten geändert. Alle vier Decks enthalten exakt 45 Karten, beide
Korpdecks 20 Agendapunkte. Korp ersetzt je zwei Efficiency Experts und Annual
Reviews durch 627/628. Runner verwendet je zwei der sechs neuen Karten,
behält einen universellen Krash, drei Clown und fünf Programmtutoren. Die
genauen entfernten Plätze, Kosten und Fragen stehen im eingefrorenen
Deckentwurf. Die vier Varianten trennen die Seitenänderungen; zwei Seeds
liefern eine begrenzte Funktions-/Nutzungsprobe, keine belastbare Siegquote.

Die sieben Vorprüfungen laden alle acht echten Definitionen, prüfen ihre
beiden Sprachen und nativen Hints sowie die vier Decks mit dem normalen
V2-Vertrag. Falsche Specquelle, unbenannte Karte, Kopienüberschreitung und
falsche Seite werden verworfen. Normale initiale Enginezustände und der
Schutz der gegnerischen Hand werden für alle vier Varianten geprüft. Das
startet keine Simulation und reserviert keine Registryzeilen.

Das Harness fordert den tatsächlich importierten nativen Hintbuilder
ausdrücklich als `requiredRuntimeFiles` vom Manifestverifier an. Er gehört
außerdem zu den Standard-Snapshotroots. Ein Gegenfall verwendet das
unveränderte ursprüngliche P1-Manifest und muss wegen der fehlenden
Laufzeitquelle scheitern. Der R2-Stand bindet vollständige Archivbytes,
Assignment, Preflight, Entry und Launcher neu; Karten, Decks und Seeds
bleiben unverändert. P1-Belege werden erhalten.

Der eigentliche Testentry liegt ausdrücklich unter dem lokalen
`data/local/integrated-foundations/` und benötigt eine eingefrorene
Zuweisung, Quellarchiv, unabhängigen Integrationspeer und serielles
Registryfenster. Sein Preflight ruft keine Simulation auf. Der echte Lauf
ist einmalig gebunden und protokolliert zusätzlich zu unverändertem Capture
nur beobachtete Angebote und gewählte Prototypaktionen. Nicht gewählte Karten
werden nicht als genutzt ausgegeben; Abbruchpräfixe sind keine abgeschlossenen
Partien. Keine automatische Ersatzserie oder Poolfreischaltung.

Die lokalen Quellen-/Deckpakete müssen vor diesen expliziten Vorprüfungen
vorhanden sein:

```powershell
corepack pnpm exec vitest run tests/prototypes/integrated-foundations/preflight.native.test.ts --maxWorkers=1 --testTimeout=30000
corepack pnpm exec tsc -p tests/prototypes/integrated-foundations/tsconfig.json --noEmit
```
