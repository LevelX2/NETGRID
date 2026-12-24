import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard } from "../projections";
import { cardSpec } from "../specs/repeat-intrusion-patterns/rip_r022_data-fort-technical-readouts.card-spec";
import { projectCardSpecImplementation } from "./card-spec-engine-projections";

function cloneSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("Data Fort Technical Readouts fixed run surcharge", () => {
  it("projects the printed card's one-credit surcharge and its five-credit play price", () => {
    const spec = finalizeCardSpec(cardSpec);
    const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
    const implementation = projectCardSpecImplementation(engine, spec);
    expect(implementation.abilities?.[0]?.effects).toEqual([
      expect.objectContaining({
        kind: "make_run",
        target: { kind: "chosen_server" },
        corpRezCostSurcharge: { kind: "fixed", amount: 1 },
        visibility: "public",
      }),
    ]);
    expect(engine.engine.characteristics.playCost).toEqual({
      kind: "fixed",
      credits: 5,
    });
  });

  it.each([0, 1, 3])(
    "preserves a declared fixed amount of %s through the normal projection",
    (amount) => {
      const raw = cloneSerializable(cardSpec);
      raw.engine.abilities[0]!.effects[0]!.corpRezCostSurcharge.amount = amount;
      const spec = finalizeCardSpec(raw);
      const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
      const implementation = projectCardSpecImplementation(engine, spec);
      expect(implementation.abilities?.[0]?.effects).toEqual([
        expect.objectContaining({
          kind: "make_run",
          target: { kind: "chosen_server" },
          corpRezCostSurcharge: { kind: "fixed", amount },
        }),
      ]);
      expect(engine.engine.characteristics.playCost).toEqual({
        kind: "fixed",
        credits: 5,
      });
    },
  );

  it.each([
    { kind: "fixed" },
    { kind: "fixed", amount: -1 },
    { kind: "fixed", amount: 0.5 },
    { kind: "fixed", amount: "1" },
    { kind: "fixed", amount: Number.MAX_SAFE_INTEGER + 1 },
    { kind: "fixed", amount: 1, amountPerFort: 1 },
    { kind: "fixed", amount: 1, attackedFortOnly: true },
    { kind: "unknown", amount: 1 },
    { kind: "per_other_fort_with_rezzed_ice", amountPerFort: 0 },
  ])("rejects malformed or silently scoped run surcharge: %j", (rule) => {
    const raw = cloneSerializable(cardSpec);
    Object.assign(raw.engine.abilities[0]!.effects[0]!, {
      corpRezCostSurcharge: rule,
    });
    expect(() => assertCardSpecContract(raw)).toThrow();
  });
});
