# Engine Source Structure Guard

Status: current  
Stand: 2026-12-30

## Zweck

`corepack pnpm check:engine-source-structure` schützt die produktive Rules Engine gegen neue Importzyklen, untypisierte Runtime-Komposition, rückwärts gerichtete Schichtabhängigkeiten und die Wiedereinführung bereits entfernter Legacy-Strukturen.

Die [Dateiauswahl](../../../scripts/check-engine-source-structure.mjs) erfasst
rekursiv `.ts` und `.tsx` unter `packages/engine/src`. Sie überspringt
`.test.ts`, `.test.tsx`, `.test-support.ts` und `.test-support.tsx`.
Andere Testhilfen etwa in `src/test-fixtures/` sind enthalten. Die
ausgegebene Zahl `production` zählt alle so erfassten Dateien. Ob ein
Modul vom öffentlichen Engine-Einstieg erreichbar ist, erfordert einen
eigenen Abgleich der Importpfade.

Mit `corepack pnpm --filter @netgrid/engine exec vitest list --filesOnly`
lässt sich die [Vitest-Auswahl](../../../packages/engine/vitest.config.ts)
ohne Ausführung der Tests prüfen. Die Regeln für direkte Paketimporte
stehen im [Paketgrenzencheck](../../../scripts/check-package-boundaries.mjs).

## Aktuell geschützte Verträge

### Importgraph und Schichten

- Relative Imports im produktiven Engine-Graph müssen azyklisch bleiben.
- `game/engine-runtime-internal/` darf von außen nur über `game/engine-runtime.ts` betreten werden.
- `ability-engine/` und `card-implementations/` dürfen nicht zurück in `game/` importieren.
- Das Zahlungsfenster liefert die Aktualisierung seiner ausstehenden Choice
  über den typisierten Engine-Port. Die Modifier-Inspektion der
  Regelregressionen gehört zu den Testfixtures.

### Runtime-Komposition

Die früheren Runtime-Delegate-Dateien, der dynamische Delegate-Store und der Delegate-Barrel dürfen nicht wieder eingeführt werden.

`runtime-port-contracts.ts`, `runtime-port-bindings.ts` und die fachlichen Runtime-Portmodule müssen ohne `any` bleiben. Die deklarativen Portmodule dürfen keine ausführbaren Runtime-Statements enthalten.

Jeder Export aus `runtime-port-bindings.ts` braucht einen Nutzer. Tests zählen
als Nutzer, weil sie darüber die zusammengesetzte Engine erreichen. Funktionen,
die nur ihre eigene Gruppe aufruft, gehören nicht in diese Datei.

Innerhalb von `game/engine-runtime-internal/` darf das stabile `deps`-Objekt nicht per Object-Destructuring als Momentaufnahme eingefroren werden. Factories müssen spätere Vervollständigung der Komposition weiterhin über das gemeinsame Dependency-Objekt sehen.

### Ability-Verträge

Alle `definition-*-contracts.ts` unter `ability-engine/` sind reine deklarative Typverträge. Ausführbare Statements in diesen Dateien sind ein Strukturfehler.

### CardSpec-, Registry- und Coverage-Grenze

- Nummerierte `card-implementation-group-NNN.ts`-Subregistries sind verboten.
- `card-implementations/coverage-source-locations.ts` muss entfernt bleiben; CardSpec-Source-Refs sind die Quellautorität.
- `card-implementations/coverage.ts` muss aus `@netgrid/cards/engine` mindestens
  `cardSpecImplementationDefinitionIds`, `cardSpecRuntimeDefinitionIds` und
  `cardSpecSourceRefByDefinitionId` konsumieren.

### Öffentliche Effektverträge

Produktive Engine-Dateien dürfen `ResolvedGameEffect` nicht durch Type Assertions umgehen. Ein Effekt muss seinen gemeinsamen Vertrag beim Producer erfüllen.

## Selftest

`corepack pnpm check:engine-source-structure:selftest` erzeugt isolierte Gegenbeispiele für die geschützten Fehlerklassen und beweist, dass der Guard nicht nur einen grünen Ist-Zustand beschreibt, sondern Verstöße tatsächlich erkennt.
