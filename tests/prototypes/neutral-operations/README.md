# Isolierte Operationsprototypen C26 und C27

Diese explizite Testbindung setzt die kanonischen Entwürfe `card:mw-c26`
(627) und `card:mw-c27` (628) unverändert um. Die CardSpecs liegen unter
`packages/cards/src/test-fixtures/maintenance-window-neutral-operations.ts`
außerhalb der generierten Produkt-Discovery. Ihre reguläre Publikation bleibt
`experimental`; weder Kartenpool noch Deckbibliothek werden erweitert.

Gebundener AgentInput:
`54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275`.
Die exakten DE-/EN-Texte, Revisionen und Revisionshashes stehen im Fixture.
Das lokale Zweikarten-Quellenpaket enthält zusätzlich die vollständigen
unveränderten DesignNotes, Originalpfad, JSON-Verweise und ReviewCoverage.

`adapter.ts` ergänzt ausschließlich innerhalb des betreffenden Vitest-Isolats
die echte CardSpec-Registry und deren Capability-Ledger. `ai-adapter.ts`
kompiliert daraus im Speicher die nativen Hints unter einer ausdrücklich
lokalen Testzulassung. Beide verändern keine produktive Supportdatei und
belegen keine öffentliche Freischaltung. Ohne Adapter fehlen beide IDs in
Engine und Katalog; `isolation.test.ts` prüft das gesondert.

Die Engine führt ausschließlich die generischen On-Play-Effekte aus. C26
prüft über `corp_general_credits_at_most` den allgemeinen Creditvorrat beim
Angebot und bei `applyAction`; die vorhandene Installations-/Rezreserve zählt
nicht dazu. Der Geldgewinn unterliegt keiner dauerhaften Schwellenprüfung.
C27 verwendet unverändert den vorhandenen Draw-Owner einschließlich Deckout,
HQ-Überlauf und zusätzlicher Draw-/Filtereffekte.

Die native KI nutzt bei knapper Liquidität `corp.economy` für C26. In der
gebundenen dünnen Hand wählt `corp.defend_servers` C27 für aktuellen
Verteidigungsnachschub. Die Tests belegen tatsächliche Action, Plan, Step,
Route, Kosten, StateVersion und die Informationsgrenze. Sie behaupten weder
garantierte Kartennutzung in freien Spielen noch Spielstärke oder Setbalance.
Die setweiten Economy- und Ziehdichtebefunde bleiben offen.

Aus dem eigenen Checkout mit Node 24:

```powershell
corepack pnpm exec vitest run tests/prototypes/neutral-operations packages/engine/src/game/play/corp-operation-resolution.test.ts --maxWorkers=1 --testTimeout=30000
corepack pnpm exec tsc --noEmit -p tests/prototypes/neutral-operations/tsconfig.json
corepack pnpm --filter @netgrid/cards typecheck
corepack pnpm --filter @netgrid/engine typecheck
```

Falls der persönliche `run-tests.ps1` vorhanden ist, gelten die
Starteranweisungen aus AGENTS.md. Für Tests ist ein äußeres Zeitfenster von
mindestens 180 Sekunden vorzusehen; laufende Prozess-IDs werden fortgesetzt.
Der Prototyp startet keinen Server und benötigt keine SQLite-Datei.

Ein späterer echter Vergleich benötigt zuerst die unabhängige Codeprüfung.
Der lokale Handoff enthält dafür eingefrorene Decklisten, explizite
Austauschplätze, identische Seeds und den Plan zur Nutzung der bestehenden
Simulationsruntime im selben isolierten Adapterprozess. Vor diesem Peer
werden keine Vergleichspartien oder Registryeinträge erzeugt.
