import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  assertReplay,
  chooseValue,
  encounter,
  fire,
  fixture,
  offer,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  input,
  pairFixture,
} from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { addKnownSentryForAiFixture } from "../../../../tests/maintenance-window/nightjar/ai-fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("the actual Runner executor uses the paid current damage-prevention option and finishes its source shutdown", () => {
  const f = fixture([676]),
    source = f.installed[676]![0]!;
  // Exactly three cards in hand expose the packet as a concrete current threat.
  while (f.state.runner.grip.length > 3) {
    const id = f.state.runner.grip.pop()!;
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
  }
  const before = structuredClone(f.state),
    state = fire(encounter(f)),
    d = chooseRunnerAction(input(state)),
    debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(debug, JSON.stringify(debug)).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
  });
  expect(debug.selectedStep?.stepId).toBeTruthy();
  expect(debug.route?.actionId).toBe(d.actionId);
  const after = apply(
    state,
    offer(state, "runner", (a) => a.actionId === d.actionId),
    d.selectedChoices,
  );
  expect(after.cardInstances[source]!.maintenance).toBe(true);
  expect(after.runner.grip).toHaveLength(3);
  assertReplay(before, after);
});
it("removes one received tag under Runner Defense and leaves the grip unchanged", () => {
  const f = fixture([678], 461),
    source = f.installed[678]![0]!,
    before = structuredClone(f.state);
  let state = fire(encounter(f));
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  const grip = state.runner.grip.length,
    d = chooseRunnerAction(input(state)),
    debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(debug, JSON.stringify(debug)).toMatchObject({
    selectedPlan: { moduleId: "runner.defense_and_recovery" },
  });
  expect(debug.selectedStep?.stepId).toBeTruthy();
  expect(debug.route?.actionId).toBe(d.actionId);
  state = apply(
    state,
    offer(state, "runner", (a) => a.actionId === d.actionId),
    d.selectedChoices,
  );
  expect(state.runner.tags).toBe(0);
  expect(state.runner.heap).toContain(source);
  expect(state.runner.grip).toHaveLength(grip);
  assertReplay(before, state);
});
it("the actual Coverage executor restores two required installed killers together through Pit Crew", () => {
  const f = fixture([677, 660, 660], 98),
    crew = f.installed[677]![0]!,
    killers = f.installed[660]!;
  // Explicit public-board precondition: two known real installed Sentries per central.
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  addKnownSentryForAiFixture(f.state, "hq");
  for (const fort of ["rd", "archives"] as const) {
    addKnownSentryForAiFixture(f.state, fort);
    addKnownSentryForAiFixture(f.state, fort);
  }
  for (const id of killers) f.state.cardInstances[id]!.maintenance = true;
  f.state.runner.clicks = 2;
  f.state.runner.credits = 6;
  const before = structuredClone(f.state);
  const d = chooseRunnerAction(input(f.state));
  const debug = d.decisionDebug!.planFirstDecision!,
    action = offer(f.state, "runner", (a) => a.actionId === d.actionId);
  expect(d.fallbackUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId, JSON.stringify(debug)).toBe(
    "runner.rig_and_coverage",
  );
  expect(debug.route).toMatchObject({
    actionId: d.actionId,
    stepId: debug.selectedStep.stepId,
  });
  expect(action.source).toBe(crew);
  expect(action.payload?.maintenanceRepairSecondTargetId).toBeTruthy();
  const after = apply(f.state, action, d.selectedChoices);
  expect(after.runner.credits).toBe(4);
  expect(after.runner.clicks).toBe(1);
  expect(after.cardInstances[crew]!.maintenance).toBe(true);
  for (const id of killers)
    expect(after.cardInstances[id]!.maintenance).toBeUndefined();
  assertReplay(before, after);
});

it("keeps mixed repair payoff unassessed while other actual owned routes remain executable", () => {
  const f = pairFixture(),
    before = structuredClone(f.state),
    i = input(f.state);
  const d = chooseRunnerAction(i),
    debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId).toBeTruthy();
  const action = offer(f.state, "runner", (a) => a.actionId === d.actionId);
  expect(action.actionId).not.toBe(f.action.actionId);
  const after = apply(f.state, action, d.selectedChoices);
  assertReplay(before, after);
});

it("accounts for the exact prevention-only normal repair without inventing a damage opportunity", () => {
  const f = fixture([676]);
  const source = f.installed[676]![0]!;
  f.state.cardInstances[source]!.maintenance = true;
  f.state.runner.clicks = 2;
  f.state.runner.credits = 7;
  const i = input(f.state);
  const repair = offer(
    f.state,
    "runner",
    (a) => a.type === "repair_card" && a.source === source,
  );
  expect(repair.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: true,
    mode: "normal_repair",
    sourceCardInstanceId: source,
    options: [],
    fundingOptions: [],
  });
  const ai = chooseRunnerAction(i);
  expect(ai.fallbackUsed).toBe(false);
  expect(ai.actionId).not.toBe(repair.actionId);
  expect(ai.decisionDebug?.planFirstDecision?.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: repair.actionId,
      ownerModuleId: "runner.defense_and_recovery",
      evidenceCode: expect.stringMatching(/^runner_prevention_repair_/),
    }),
  );
  const actual = offer(f.state, "runner", (a) => a.actionId === ai.actionId);
  const after = apply(f.state, actual, ai.selectedChoices);
  expect(after.cardInstances[source]!.maintenance).toBe(true);
  assertReplay(f.state, after);
  // Controlled sibling only: repair is genuinely legal and restores the
  // source; the free planner above must not fabricate a future prevention.
  const repaired = apply(f.state, repair);
  expect(repaired.cardInstances[source]!.maintenance).toBeUndefined();
  expect(repaired.runner.credits).toBe(f.state.runner.credits - 2);
  expect(repaired.runner.clicks).toBe(f.state.runner.clicks - 1);
  assertReplay(f.state, repaired);
});
