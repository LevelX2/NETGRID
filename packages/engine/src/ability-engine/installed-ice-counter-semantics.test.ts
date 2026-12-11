import { expect, it } from "vitest";
import { CARD_IMPLEMENTATIONS } from "../card-implementations/registry";
import { compileInstalledIceCounterSemantics } from "./installed-ice-counter-semantics";

it("keeps all strength-transfer counter types distinct and signed, without importing the strain floor", () => {
  const source = CARD_IMPLEMENTATIONS.find((i) =>
    i.fortRunWindows?.some(
      (w) => w.kind === "transfer_strength_counter_after_pass",
    ),
  )!;
  const rule = source.fortRunWindows!.find(
    (w) => w.kind === "transfer_strength_counter_after_pass",
  )!;
  const types = ["puzzle", "acid", "leech"] as const;
  const declarations = types.map((counterType, index) => ({
    ...source,
    fortRunWindows: [
      {
        ...rule,
        counterType,
        counterEffect: {
          ...rule.counterEffect,
          amountPerCounter: -(index + 1),
        },
      },
    ],
  }));
  expect(
    compileInstalledIceCounterSemantics([
      ...declarations,
      postPassDeclaration(-1),
    ]),
  ).toEqual([
    { counterType: "puzzle", amountPerCounter: -1 },
    { counterType: "acid", amountPerCounter: -2 },
    { counterType: "leech", amountPerCounter: -3 },
    { counterType: "strain", amountPerCounter: -1, minimumStrength: 0 },
  ]);
});

function postPassDeclaration(amountPerCounter: number) {
  const source = CARD_IMPLEMENTATIONS.find(
    (implementation) =>
      implementation.runnerUtilityLongtail?.kind ===
      "add_counters_to_fully_broken_passed_ice",
  );
  if (
    !source ||
    source.runnerUtilityLongtail?.kind !==
      "add_counters_to_fully_broken_passed_ice"
  )
    throw new Error("post-pass counter declaration missing");
  return {
    ...source,
    runnerUtilityLongtail: {
      ...source.runnerUtilityLongtail,
      counterEffect: {
        ...source.runnerUtilityLongtail.counterEffect,
        amountPerCounter,
      },
    },
  };
}

it("combines repeated declarations once and freezes the declared semantics", () => {
  const first = postPassDeclaration(-2);
  const duplicate = postPassDeclaration(-2);
  const index = compileInstalledIceCounterSemantics([first, duplicate]);
  expect(index).toEqual([
    {
      counterType: first.runnerUtilityLongtail.counterType,
      amountPerCounter: -2,
      minimumStrength: 0,
    },
  ]);
  expect(Object.isFrozen(index)).toBe(true);
  expect(index.every(Object.isFrozen)).toBe(true);
});

it("rejects conflicting amounts instead of silently choosing a declaration", () => {
  expect(() =>
    compileInstalledIceCounterSemantics([
      postPassDeclaration(-1),
      postPassDeclaration(-3),
    ]),
  ).toThrow("ICE_COUNTER_STRENGTH_CONFLICT");
});

it("includes encounter entry, delayed encounter strength and activated declarations", () => {
  const entry = CARD_IMPLEMENTATIONS.find(
    (implementation) =>
      implementation.iceEncounter?.kind === "optional_counter_for_subroutine",
  );
  const delayed = CARD_IMPLEMENTATIONS.find(
    (implementation) =>
      implementation.iceEncounter?.kind ===
      "optional_strength_with_encounter_end_counter",
  );
  const activated = CARD_IMPLEMENTATIONS.find((implementation) =>
    implementation.abilities?.some((ability) =>
      ability.effects.some(
        (effect) =>
          effect.kind === "add_current_encounter_ice_strength" &&
          effect.encounterEndCounter,
      ),
    ),
  );
  if (!entry || !delayed || !activated)
    throw new Error("native counter declarations missing");
  for (const source of [entry, delayed, activated]) {
    expect(compileInstalledIceCounterSemantics([source])).toEqual([
      { counterType: "strain", amountPerCounter: -1, minimumStrength: 0 },
    ]);
  }
});
