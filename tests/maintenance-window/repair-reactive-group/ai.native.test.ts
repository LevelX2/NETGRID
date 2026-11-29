import { afterEach, expect, it } from "vitest";
import { chooseCorpAction, chooseRunnerAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { apply, assertReplay, chooseValue, encounter, fire, fixture, offer } from "./fixture";
import { input } from "./ai-fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("the actual Runner executor uses the paid current damage-prevention option and finishes its source shutdown", () => {
  const f = fixture([676]), source = f.installed[676]![0]!;
  // Exactly three cards in hand expose the packet as a concrete current threat.
  while (f.state.runner.grip.length > 3) { const id = f.state.runner.grip.pop()!; f.state.runner.heap.push(id); Object.assign(f.state.cardInstances[id]!, { zone: { side: "runner", zone: "heap" }, faceup: true }); }
  const before = structuredClone(f.state), state = fire(encounter(f)), d = chooseRunnerAction(input(state)), debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false); expect(d.timeoutUsed).toBe(false); expect(debug, JSON.stringify(debug)).toMatchObject({ selectedPlan: { moduleId: "runner.convert_run_window" } }); expect(debug.selectedStep?.stepId).toBeTruthy(); expect(debug.selectedRoute?.head.actionId).toBe(d.actionId);
  const after = apply(state, offer(state, "runner", (a) => a.actionId === d.actionId), d.selectedChoices);
  expect(after.cardInstances[source]!.maintenance).toBe(true); expect(after.runner.grip).toHaveLength(3); assertReplay(before, after);
});
it("the actual Runner executor consumes Alibi Contact and its completed draw without a second choice owner", () => {
  const f = fixture([678], 461), source = f.installed[678]![0]!, before = structuredClone(f.state);
  let state = fire(encounter(f)); state = chooseValue(state, 0); state = chooseValue(state, 0);
  const grip = state.runner.grip.length, d = chooseRunnerAction(input(state)), debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false); expect(debug, JSON.stringify(debug)).toMatchObject({ selectedPlan: { moduleId: "runner.convert_run_window" } }); expect(debug.selectedStep?.stepId).toBeTruthy(); expect(debug.selectedRoute?.head.actionId).toBe(d.actionId);
  state = apply(state, offer(state, "runner", (a) => a.actionId === d.actionId), d.selectedChoices);
  expect(state.runner.tags).toBe(0); expect(state.runner.heap).toContain(source); expect(state.runner.grip).toHaveLength(grip + 2); assertReplay(before, state);
});
