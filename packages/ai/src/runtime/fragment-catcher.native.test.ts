import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture,
  runDamage,
  corpDamage,
  apply,
  offer,
  assertReplay,
} from "../../../../tests/maintenance-window/fragment-catcher/fixture";
afterEach(resetResidentPlanPortfolioMemory);

it.each(["run", "corp"] as const)(
  "applies a real native AI prevention decision during %s damage",
  (mode) => {
    const f = fixture();
    while (f.state.runner.grip.length > 3) {
      const id = f.state.runner.grip.pop()!;
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const state = mode === "run" ? runDamage(f) : corpDamage(f);
    const i = input(state);
    const d = chooseAiAction(i);
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(debug.selectedPlan?.moduleId).toBe(
      mode === "run"
        ? "runner.convert_run_window"
        : "runner.defense_and_recovery",
    );
    expect(debug.selectedStep?.stepId).toBeTruthy();
    expect(debug.route?.actionId).toBe(d.actionId);
    expect(d.selectedChoices?.choiceId).toBe(state.pendingChoice!.choiceId);
    const optionIds = d.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(optionIds) || typeof optionIds[0] !== "string")
      throw Error("Current prevention invocation has no bound option.");
    const option = state.pendingChoice!.options.find(
      (o) => o.id === optionIds[0],
    );
    expect(option?.metadata).toMatchObject({
      amount: 2,
      maintenanceSourceCardId: f.installed[733]![0],
    });
    const after = apply(
      state,
      offer(state, "runner", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    );
    expect(after.cardInstances[f.installed[733]![0]!]!.maintenance).toBe(true);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.runner.grip).toHaveLength(
      state.runner.grip.length - (mode === "run" ? 1 : 2),
    );
    assertReplay(state, after);
  },
);

it("fails closed on a missing current source quote outside a Run", () => {
  const state = corpDamage(fixture());
  const i = input(state);
  for (const option of i.playerView.pendingChoice!.options)
    if (option.metadata?.maintenanceSourceCardId)
      delete option.metadata.preventionSourceIndex;
  expect(() => chooseAiAction(i)).toThrow(/Plan resolution failed/);
});

it("resolves two independent copies against the same Corp packet in the Defense owner", () => {
  const f = fixture([733, 733]);
  let state = corpDamage(f);
  const before = structuredClone(state);
  let instance: string | undefined;
  for (let step = 0; step < 2; step++) {
    const d = chooseAiAction(input(state));
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
    if (instance) expect(debug.selectedPlan!.instanceId).toBe(instance);
    instance = debug.selectedPlan!.instanceId;
    expect(debug.route?.actionId).toBe(d.actionId);
    expect(d.selectedChoices?.choiceId).toBe(state.pendingChoice!.choiceId);
    state = apply(
      state,
      offer(state, "runner", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    );
  }
  expect(state.runner.grip).toEqual(before.runner.grip);
  for (const source of f.installed[733]!)
    expect(state.cardInstances[source]!.maintenance).toBe(true);
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(before, state);
});
