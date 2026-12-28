import { afterEach, expect, it, vi } from "vitest";
import { bindPostPassPrice } from "./price-fixture";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec";
import { currentPostPassCounterFacts } from "../../../packages/ai/src/actions/post-pass-counter-facts";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { costProfileForAction } from "../../../packages/ai/src/actions/action-cost-timing";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import {
  fixture,
  counters,
  apply,
  assertReplay,
  runnerDeck,
  nextEncounter,
  breakAndPass,
} from "./fixture";

function inputFor(state: Parameters<typeof buildAiDecisionInput>[0]) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("cavitation-native");
});

it("keeps an unmodeled run-wide spend limit explicit at the existing Run owner", () => {
  const f = fixture(),
    start = inputFor(f.state);
  start.legalActions = start.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const decision = chooseAiAction(start);
  const state = breakAndPass(
    nextEncounter(
      apply(
        f.state,
        start.legalActions.find((a) => a.actionId === decision.actionId)!,
      ),
    ),
  );
  state.run!.runCreditSpendCap = {
    sourceCardInstanceId: f.ice,
    sourceDefinitionId: 446,
    announcedSpendCap: 4,
    spentDuringRun: 0,
  };
  const input = inputFor(state),
    action = input.legalActions.find(
      (a) => a.actionId === counters(state)[0]!.actionId,
    )!;
  expect(currentPostPassCounterFacts(input, action)!.quote).toMatchObject({
    complete: false,
    reason: "run_spend_limit",
  });
  const current = chooseAiAction(input);
  expect(current.fallbackUsed || current.timeoutUsed).toBe(false);
  expect(current.actionId).not.toBe(action.actionId);
});

it.each([false, true])(
  "preserves run/access funding for a paid counter variant (inner ICE: %s)",
  (twoIce) => {
    bindPostPassPrice(2);
    const f = fixture(1, false, twoIce);
    const start = inputFor(f.state);
    start.legalActions = start.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const started = apply(
      f.state,
      start.legalActions.find(
        (a) => a.actionId === chooseAiAction(start).actionId,
      )!,
    );
    const state = breakAndPass(nextEncounter(started));
    state.runner.credits = twoIce ? 0 : 6;
    state.run!.badPublicityCredits = 2;
    const before = structuredClone(state),
      input = inputFor(state);
    const offered = input.legalActions.find(
      (a) => a.actionId === counters(state)[0]!.actionId,
    )!;
    expect(costProfileForAction(offered)).toMatchObject({
      creditCost: 0,
      hostedCreditCost: 2,
    });
    const facts = currentPostPassCounterFacts(input, offered)!;
    expect(facts.quote.complete).toBe(true);
    const decision = chooseAiAction(input);
    if (twoIce) {
      expect(decision.actionId).not.toBe(offered.actionId);
      expect(facts.afterInput!.playerView.run!.badPublicityCredits).toBe(0);
      expect(facts.afterInput!.playerView.own.credits).toBe(0);
    } else {
      expect(decision.actionId).toBe(offered.actionId);
      const debug = decision.decisionDebug!.planFirstDecision!;
      expect(debug.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(debug.route).toMatchObject({
        actionId: offered.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: debug.selectedStep!.planInstanceId,
        stepId: debug.selectedStep!.stepId,
      });
      const after = apply(state, offered, decision.selectedChoices);
      expect(after.runner.credits).toBe(6);
      expect(after.run!.badPublicityCredits).toBe(0);
      assertReplay(before, after);
    }
  },
);

it("natively chooses the free post-pass counter route in its run owner and applies it", () => {
  const f = fixture();
  const start = inputFor(f.state);
  // Isolate one real run route; the native owner establishes its reserve/origin.
  start.legalActions = start.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const startDecision = chooseAiAction(start);
  const started = apply(
    f.state,
    start.legalActions.find((a) => a.actionId === startDecision.actionId)!,
    startDecision.selectedChoices,
  );
  const state = breakAndPass(nextEncounter(started)),
    before = structuredClone(state);
  const input = inputFor(state);
  const counterAction = input.legalActions.find(
    (a) => a.actionId === counters(state)[0]!.actionId,
  )!;
  expect(
    currentPostPassCounterFacts(input, counterAction),
    JSON.stringify(counterAction),
  ).toBeDefined();
  const decision = chooseAiAction(input);
  const offered = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    offered.actionId,
    JSON.stringify(decision.decisionDebug?.planFirstDecision?.dispositions),
  ).toBe(counters(state)[0]!.actionId);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.selectedPlan?.instanceId);
  expect(plan.route).toMatchObject({
    actionId: offered.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = apply(state, offered, decision.selectedChoices);
  expect(result.cardInstances[f.ice]!.counters?.strain).toBe(2);
  expect(result.runner.credits).toBe(
    state.runner.credits - cardSpec.engine.runnerUtilityLongtail.cost.amount,
  );
  expect(result.run?.runId).toBe(state.run!.runId);
  assertReplay(before, result);
});
it("keeps the legal continuation when further counters cannot lower the current strength", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.counters = { strain: 20 };
  const start = inputFor(f.state);
  start.legalActions = start.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const startDecision = chooseAiAction(start);
  const started = apply(
    f.state,
    start.legalActions.find((a) => a.actionId === startDecision.actionId)!,
    startDecision.selectedChoices,
  );
  const state = breakAndPass(nextEncounter(started));
  expect(
    counters(state, f.source).some((offer) => offer.payload?.targetIceId === f.ice),
  ).toBe(true);
  const input = inputFor(state);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("continue_run");
  const after = apply(state, action, decision.selectedChoices);
  expect(after.cardInstances[f.ice]!.counters?.strain).toBe(20);
});
