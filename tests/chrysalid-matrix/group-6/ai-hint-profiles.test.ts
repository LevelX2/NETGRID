import { expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";

it("describes Vid Rights as variable economy, never as guaranteed credits", () => {
  const hint = AI_HINTS_BY_CARD.get(1069)!;
  expect(hint.functionSignals).toContain("economy.runner_credit_burst");
  expect(hint.effects).toContainEqual({
    kind: "economy",
    scope: "runner",
    timing: "action",
    resource: "credits",
    target: "economy.burst_credit",
    amountKind: "dynamic",
    finite: true,
  });
  expect(hint.effects?.some((effect) => "amount" in effect)).toBe(false);
});

it.each([
  [1068, "program"],
  [1073, "connection"],
] as const)(
  "limits %i to the authored private stack search (%s)",
  (id, type) => {
    const hint = AI_HINTS_BY_CARD.get(id)!;
    expect(hint.functionSignals).toContain("setup.search");
    expect(hint.effects).toContainEqual({
      kind: "search",
      scope: "stack",
      timing: "action",
      resource: "cards",
      target: type,
      finite: true,
    });
    expect(
      hint.effects?.some(
        (effect) => effect.kind === "economy" || effect.kind === "install",
      ),
    ).toBe(false);
  },
);

it("classifies Word on the Street as an install surcharge, never a run tax", () => {
  const hint = AI_HINTS_BY_CARD.get(1013)!;
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "global_modifier",
      target: "resource.tagged_install_surcharge",
      amount: 2,
    }),
  );
  expect(hint.effects?.some((effect) => effect.kind === "run_tax")).toBe(false);
});
