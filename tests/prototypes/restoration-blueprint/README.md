# C04 / 646: Wiederaufbauplan

Der [führende Vertrag](../../../docs/architecture/card-rules/restoration-blueprint.md)
beschreibt Mechanik, Owner, Quellen und Abnahmegrenzen. Die ursprünglichen vier
Testadapter-Hooks bleiben reine Katalog-/Support-/Hintaktivierung; die gesamte
Ausführung und Planung laufen über die echten Pakete.

Die Karte ist als normale aktive Setkarte vorbereitet. Setlisten und generierte
Registrierungen integriert Root zentral. Die lokalen Tests verwenden bis dahin
die vorhandenen Testkatalog-Hooks. Der optionale Quellenabgleich liest die
vorhandenen Originale unter `data/local/restoration-blueprint-prototype/inputs/`;
diese Dateien sind keine Laufzeitvoraussetzung für die Karte. Die KI-Kontrolle
schreibt ihren tatsächlichen Planbeleg lokal unter
`data/local/restoration-blueprint-prototype/ai-plan-proof.json`.

```powershell
corepack pnpm exec vitest run tests/prototypes/restoration-blueprint --maxWorkers=1 --reporter=json --outputFile=data/local/restoration-blueprint-prototype/native-final-results.json
corepack pnpm exec tsc -p tests/prototypes/restoration-blueprint/tsconfig.json --noEmit --listFiles
```

Die Tests sind kontrollierte native Regel-/KI-Fälle und gezielte adversarielle
Grenzkontrollen. Sie sind keine Vollspiele und erzeugen keinen Registryeintrag.
Es gibt keine zusätzliche Export-, Quarantäne- oder Freigabestufe.
