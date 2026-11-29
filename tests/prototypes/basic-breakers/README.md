# Isolierte Basis-Breaker R01–R03

Die experimentellen CardSpecs setzen Flechtwerk / Lattice (629), Keil / Wedge
(630) und Fechter / Fencer (631) aus den kanonischen Studioentwürfen unverändert
um. Die gebundenen Kartenrevisionen tragen jeweils angenommene Regeln-, Namens-
und Balanceprüfungen. Das lokale Quellenpaket bewahrt die vollständigen Texte,
DesignNotes, JSON-Verweise und ReviewCoverage des gebundenen AgentInput
`54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275`.

Die Dateien unter `packages/cards/src/experimental/basic-breakers/` stehen
außerhalb der normalen Discovery. Ihre Publikation bleibt `experimental`.
Die Testdrucke verwenden das interne Testset mit Common-Rarität; daraus folgt
keine Festlegung der endgültigen Setraritäten. Keine Karte verwendet Wartung
oder Reparatur. Die neue gemeinsame Setregel ist deshalb keine Voraussetzung
für diese isolierte Implementierungsprüfung.

Alle Fähigkeiten verwenden vorhandene generische Breakermechaniken. Es gibt
keine Änderung an Engine- oder KI-Verhalten, keine Karten-ID-Sonderlogik und
keinen Ersatzchooser. Die vier übernommenen Cards-Dateien für echte DE-/EN-
Texte und `project_ruling`-Provenienz entsprechen der unabhängig angenommenen
Spielbrücke auf `ade896b4dca9310877537a729c79e7d1334cd5f2`.

`adapter.ts` ergänzt nur den isolierten Testkatalog und die beiden vorhandenen
Capability-IDs. `ai-adapter.ts` lässt diese drei Definitionen lokal zur nativen
Hintkompilierung zu. PublicView, Engine, LegalActions, Zahlungen und native
Runnerplanung bleiben echt. Ohne Adapter fehlen die IDs im normalen Katalog.
Die Tests binden die gewählte Aktion an den aktuellen Plan, Step, Route und
StateVersion. Der Fechter-Test verwendet eine bekannte, tatsächlich tödliche
Cerberus-Begegnung ohne Handkarten. Das ist eine fokussierte Mechanik- und
Planprüfung, keine frei gespielte Partie.

Geprüft werden echte Installation und Zahlung, Kosten und Stärkewirkung,
das Ende der Stärkewirkung am nächsten ICE desselben Runs sowie beim nächsten
Run, Subtypgrenzen trotz ausreichender Stärke, Replay, Hidden-Info-Schutz,
abweichende Seite, veraltete StateVersion und nachträglich fehlendes Geld.
Spielstärke, Deckvielfalt, Kartennutzung in freien Spielen und Setbalance
bleiben getrennte offene Nachweise. Dieser Batch startet keine Spiele und
ändert weder Standarddecks noch die zentrale Evidence-Registry.

Aus dem eigenen Checkout, mit dem persönlichen Teststarter falls vorhanden:

```powershell
corepack pnpm exec vitest run tests/prototypes/basic-breakers packages/cards/src/localized-card-text.test.ts --maxWorkers=1 --testTimeout=30000
corepack pnpm exec tsc -p tests/prototypes/basic-breakers/tsconfig.json --noEmit
corepack pnpm --filter @netgrid/cards typecheck
corepack pnpm --filter @netgrid/engine typecheck
```
