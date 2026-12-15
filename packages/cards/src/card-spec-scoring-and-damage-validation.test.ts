import { describe, expect, it } from "vitest";
import { capabilityKey } from "./capability-identity";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { minimalCardSpec } from "./test-fixtures";
import { cardSpec as syntheticIntelligence } from "./specs/repeat-intrusion-patterns/rip_c010_synthetic-intelligence.card-spec";

describe("score restrictions and printed damage contracts", () => {
  it("accepts the static scoring restriction without creating an activated capability", () => {
    expect(() => assertCardSpecContract(syntheticIntelligence)).not.toThrow();
  });

  it.each([
    { kind: "next_corp_turn" },
    { kind: "not_installed_this_turn", fallback: true },
    {},
    null,
  ])("rejects an unsupported score restriction: %j", (restriction) => {
    const spec = JSON.parse(JSON.stringify(syntheticIntelligence)) as CardSpec;
    Object.assign(spec.engine, { scoreRestriction: restriction });
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
  });

  it.each([
    { side: "runner", cardType: "agenda" },
    { side: "corp", cardType: "asset" },
  ])("rejects score restrictions outside Corp agendas: %j", (identity) => {
    const spec = JSON.parse(JSON.stringify(syntheticIntelligence)) as CardSpec;
    Object.assign(spec.identity, identity);
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
  });

  it.each([true, false])(
    "accepts an explicit preventable=%s",
    (preventable) => {
      expect(() =>
        assertCardSpecContract(damageSpec(preventable, false)),
      ).not.toThrow();
    },
  );

  it.each([undefined, null, "false", 0, 1])(
    "rejects malformed damage preventability %j, including appended subroutines",
    (preventable) => {
      for (const additional of [false, true]) {
        const spec = damageSpec(true, additional);
        const node = additional
          ? (spec.engine.modifiers![0] as unknown as { subroutine: object })
          : { subroutine: spec.engine.printedSubroutines![0]! };
        if (preventable === undefined)
          Reflect.deleteProperty(node.subroutine, "preventable");
        else Object.assign(node.subroutine, { preventable });
        expect(() => assertCardSpecContract(spec)).toThrow(
          "preventable: must be an explicit boolean",
        );
      }
    },
  );
});

function damageSpec(preventable: boolean, additional: boolean): CardSpec {
  const spec = minimalCardSpec();
  spec.identity = { ...spec.identity, side: "corp", cardType: "ice" };
  spec.engine.characteristics.numeric.rezCost = 2;
  spec.engine.characteristics.playCost = null;
  spec.engine.characteristics.strength = { kind: "fixed", value: 2 };
  const damage = {
    kind: "damage" as const,
    damageType: "net" as const,
    amount: 2,
    preventable,
  };
  if (additional) {
    const subroutine = {
      kind: "end_the_run" as const,
      visibility: "public" as const,
    };
    // Negative contract input only: damage is not a supported appended profile.
    Object.assign(subroutine, damage);
    spec.engine.modifiers = [
      {
        kind: "additional_subroutine",
        activeWhile: "rezzed",
        sourceZone: "corp_installed",
        visibility: "public",
        appliesTo: { side: "corp", cardType: "ice" },
        append: "after_existing",
        subroutine,
      },
    ];
  } else {
    spec.engine.printedSubroutines = [
      {
        ...damage,
        capabilityKey: capabilityKey("printed_damage"),
        addressability: ["quote", "debug"],
      },
    ];
  }
  return spec;
}
