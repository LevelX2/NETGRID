import { describe, expect, it } from "vitest";
import { capabilityKey } from "./capability-identity";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { minimalCardSpec } from "./test-fixtures";
import { cardSpec as syntheticIntelligence } from "./specs/repeat-intrusion-patterns/rip_c010_synthetic-intelligence.card-spec";

const SCORE_PATH = "$cardSpec.engine.scoreRestriction";
const SCORE_REASON = "requires a Corp agenda and a supported score restriction";

function cloneSyntheticIntelligence(): CardSpec {
  return JSON.parse(JSON.stringify(syntheticIntelligence)) as CardSpec;
}

function expectContractError(
  spec: CardSpec,
  path: string,
  reason: string,
  code: CardSpecValidationError["code"] = "invalid_contract_shape",
) {
  expect(() => assertCardSpecContract(spec)).toThrow(
    expect.objectContaining({
      name: CardSpecValidationError.name,
      code,
      path,
      message: expect.stringContaining(reason),
    }),
  );
}

describe("score restrictions and printed damage contracts", () => {
  it("accepts the static scoring restriction on Synthetic Intelligence", () => {
    expect(syntheticIntelligence.engine.scoreRestriction).toEqual({
      kind: "not_installed_this_turn",
    });
    expect(() => assertCardSpecContract(syntheticIntelligence)).not.toThrow();
  });

  it.each([
    { restriction: { kind: "next_corp_turn" }, reason: SCORE_REASON },
    { restriction: {}, reason: SCORE_REASON },
    { restriction: null, reason: "must be a plain object" },
  ])(
    "rejects an unsupported score restriction: $restriction",
    ({ restriction, reason }) => {
      const spec = cloneSyntheticIntelligence();
      Object.assign(spec.engine, { scoreRestriction: restriction });
      expectContractError(spec, SCORE_PATH, reason);
    },
  );

  it.each([
    { field: "fallback", value: true },
    { field: "capabilityKey", value: capabilityKey("score_restriction_test") },
    { field: "addressability", value: ["action"] },
  ])("rejects $field on the static scoring rule", ({ field, value }) => {
    const spec = cloneSyntheticIntelligence();
    Object.assign(spec.engine.scoreRestriction!, { [field]: value });
    expectContractError(
      spec,
      `${SCORE_PATH}.${field}`,
      "field is outside the closed CardSpec contract",
      "unknown_contract_field",
    );
  });

  it.each([
    { side: "runner", cardType: "agenda" },
    { side: "corp", cardType: "asset" },
  ])("rejects score restrictions outside Corp agendas: %j", (identity) => {
    const spec = cloneSyntheticIntelligence();
    Object.assign(spec.identity, identity);
    expectContractError(spec, SCORE_PATH, SCORE_REASON);
  });

  it.each([true, false])(
    "accepts an explicit preventable=%s",
    (preventable) => {
      const spec = damageSpec(preventable, false);
      expect(() => assertCardSpecContract(spec)).not.toThrow();
      expect(spec.engine.printedSubroutines?.[0]).toMatchObject({
        kind: "damage",
        preventable,
      });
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
        expectContractError(
          spec,
          additional
            ? "$cardSpec.engine.modifiers[0].subroutine.preventable"
            : "$cardSpec.engine.printedSubroutines[0].preventable",
          "must be an explicit boolean",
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
