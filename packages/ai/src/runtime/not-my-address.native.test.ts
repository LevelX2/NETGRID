import { afterEach, expect, it } from "vitest";
import {
  advance,
  finish,
} from "../../../../tests/maintenance-window/an-open-tab/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture,
  hunter,
  apply,
  offer,
  choose,
  assertReplay,
  definitionId,
} from "../../../../tests/maintenance-window/not-my-address/fixture";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chooseValue } from "../../../../tests/maintenance-window/not-my-address/fixture";
import {
  moveRunnerCardCopyToGrip,
  moveCorpCardToHq,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);

function decide(state: ReturnType<typeof fixture>["state"]) {
  const d = chooseAiAction(input(state));
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const plan = d.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBeTruthy();
  expect(plan.selectedStep?.stepId).toBeTruthy();
  expect(plan.route?.actionId).toBe(d.actionId);
  const action = offer(state, "runner", (a) => a.actionId === d.actionId);
  return { d, plan, action, after: apply(state, action, d.selectedChoices) };
}

it("chooses the real hidden avoidance and completes its one-card draw through the Run owner", () => {
  const f = fixture();
  const state = hunter(f.state),
    before = structuredClone(state);
  const result = decide(state);
  expect(result.plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(result.after.runner.heap).toContain(f.sources[0]);
  expect(result.after.runner.tags).toBe(0);
  expect(result.after.runner.grip).toHaveLength(before.runner.grip.length + 1);
  assertReplay(before, result.after);
});

it("resolves native draw-tax tag avoidance outside a run and resumes the original draw", () => {
  const f = fixture(1, true);
  const before = structuredClone(f.state),
    grip = before.runner.grip.length;
  let state = apply(
    before,
    offer(before, "runner", (a) => a.type === "draw_card"),
  );
  state = choose(state, "take_tag");
  expect(state.run).toBeUndefined();
  const reaction = decide(state);
  expect(reaction.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  state = reaction.after;
  // The avoidance's additional card has its own ordinary tax response.
  if (state.pendingChoice?.source.startsWith("runner_draw.draw_tax:")) {
    const d = chooseAiAction(input(state));
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    state = apply(
      state,
      offer(state, "runner", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    );
  }
  expect(state.runner.heap).toContain(f.sources[0]);
  expect(state.runner.tags).toBe(0);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.grip).toHaveLength(grip + 2);
  assertReplay(before, state);
});

it("prepares hidden protection against a natively observed lethal next-turn tag payoff", () => {
  let { state } = fixture(0);
  const source = moveRunnerCardCopyToGrip(state, definitionId);
  for (const id of state.runner.grip.filter((id) => id !== source).slice(2)) {
    state.runner.grip = state.runner.grip.filter((c) => c !== id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  for (const id of state.corp.hq.splice(0)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  moveCorpCardToHq(state, 495); // Audit of Call Records is learned by real HQ access.
  const payoff = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 519,
  )!;
  state.corp.rd = [payoff, ...state.corp.rd.filter((id) => id !== payoff)];
  for (const server of ["hq", "rd"]) {
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      ),
    );
    state = finish(advance(state));
  }
  state.runner.clicks = 1;
  state.runner.credits = 5;
  const before = structuredClone(state);
  const result = decide(state);
  expect(result.action.type).toBe("install_card");
  expect(result.action.source).toBe(source);
  expect(result.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  expect(result.after.runner.credits).toBe(4);
  expect(result.after.cardInstances[source]!.faceup).toBe(false);
  state = apply(
    result.after,
    offer(result.after, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        state.cardInstances[a.source]?.definitionId === 495,
    ),
  );
  state = chooseValue(chooseValue(state, 0), 0);
  const reaction = decide(state);
  expect(reaction.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  expect(reaction.after.runner.heap).toContain(source);
  expect(reaction.after.runner.tags).toBe(0);
  expect(
    getLegalActions(reaction.after, "corp").some(
      (a) =>
        a.type === "play_operation" &&
        reaction.after.cardInstances[a.source]?.definitionId === 519,
    ),
  ).toBe(false);
  assertReplay(before, reaction.after);
});

it("declines the optional source despite affordable self-trash when draw taxes erase the benefit", () => {
  const f = fixture(1, true);
  addRezzedCorpRootForTest(f.state, 525, "r2", "address_second_tax");
  f.state.runner.credits = 1;
  let state = apply(
    f.state,
    offer(f.state, "runner", (a) => a.type === "draw_card"),
  );
  state = choose(state, "take_tag");
  const before = structuredClone(state);
  const view = getPlayerView(state, "runner");
  const option = view.pendingChoice!.options.find(
    (o) => o.metadata?.tagAvoidanceDrawAmount === 1,
  )!;
  expect(option.runnerPreventionQuote).toMatchObject({
    complete: true,
    baseDrawCount: 1,
    visibleDrawTaxSourceCount: 2,
    creditCost: 0,
  });
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "runnerPreventionQuote",
  );
  const selected = decide(state);
  expect(selected.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  expect(selected.d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(selected.after.runner.rig.resources).toContain(f.sources[0]);
  expect(selected.after.runner.credits).toBe(1);
  expect(selected.after.runner.tags).toBe(1);
  assertReplay(before, selected.after);

  resetResidentPlanPortfolioMemory();
  const invalid = input(state);
  delete invalid.playerView.pendingChoice!.options.find((o) => o.id === "pass")!
    .runnerPreventionQuote;
  expect(() => chooseAiAction(invalid)).toThrow(
    /runner_prevention|window_origin_missing|Plan resolution failed/,
  );
});
