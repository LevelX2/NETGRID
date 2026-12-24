import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r65_k-2-socket-adapter.card-spec";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";

it("projects the printed base MU separately from the one spare-part MU", () => {
  const spec = finalizeCardSpec(cardSpec);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.numeric.installCost).toBe(1);
  const projected = projectCardSpecImplementation(engine, spec);
  expect(projected.modifiers).toContainEqual(
    expect.objectContaining({
      kind: "memory_units",
      operation: "increase",
      amount: 1,
      activeWhile: "installed",
      sourceZone: "runner_installed",
      side: "runner",
      visibility: "public",
    }),
  );
  expect(projected.runnerSparePartMemory).toMatchObject({
    timing: "owner_main_outside_run",
    fromZone: "heap",
    target: "hardware",
    capacity: 1,
    actions: 1,
    memoryBonus: 1,
    onSourceLeave: "return_to_heap",
    visibility: "public",
  });
});

it("validates the independent spare target, action price and conditional capacity", () => {
  for (const target of ["hardware", "program"])
    for (const actions of [1, 2])
      for (const memoryBonus of [1, 3]) {
        const spec = JSON.parse(JSON.stringify(cardSpec));
        Object.assign(spec.engine.runnerSparePartMemory, {
          target,
          actions,
          memoryBonus,
        });
        expect(() => assertCardSpecContract(spec)).not.toThrow();
        const finalized = finalizeCardSpec(spec);
        const projected = projectCardSpecImplementation(
          projectEngineCard(finalized, cardSectionFingerprints(finalized)),
          finalized,
        );
        expect(projected.runnerSparePartMemory).toMatchObject({
          fromZone: "heap", target, actions, memoryBonus, capacity: 1,
          onSourceLeave: "return_to_heap",
        });
        expect(projected.modifiers).toContainEqual(expect.objectContaining({
          kind: "memory_units", operation: "increase", amount: 1,
          sourceZone: "runner_installed", activeWhile: "installed",
        }));
      }
  for (const patch of [
    { target: "resource" },
    { fromZone: "grip" },
    { capacity: 2 },
    { actions: 0 },
    { actions: 1.5 },
    { memoryBonus: 0 },
    { memoryBonus: -1 },
    { onSourceLeave: "trash" },
    { extra: true },
  ]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    Object.assign(spec.engine.runnerSparePartMemory, patch);
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
  }
  const corp = JSON.parse(JSON.stringify(cardSpec));
  Object.assign(corp.identity, { side: "corp" });
  expect(() => assertCardSpecContract(corp)).toThrow(CardSpecValidationError);
});
