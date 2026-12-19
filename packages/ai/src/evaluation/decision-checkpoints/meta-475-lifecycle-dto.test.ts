import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint() {
  return readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-475-r6-g9-d161-lifecycle-dto.json",
      import.meta.url,
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;

    engineLifecycleQuoteProof: {
      stateVersion: number;
      actionId: string;
      rawHistoricalPayload: Record<string, string | number | boolean>;
      restoredFields: string[];
    };
  };
}

function ordinaryEndTurn(input: AiDecisionInputWithDeckCapabilities) {
  const end = currentOffer({
    ...input,
    legalActions: input.legalActions.filter((action) => action.source === "game_rule"),
  }, "end_turn");
  expect(end.costs).toEqual([]);
  return end.actionId;
}

function choose(cp: ReturnType<typeof checkpoint>) {
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return { input, result: chooseAiAction(input) };
}

it.each([11, 10])(
  "preserves the real Engine lifecycle quote and repays at %i credits",
  (credits) => {
    const cp = checkpoint();

    const { actionId, rawHistoricalPayload, restoredFields } =
      cp.engineLifecycleQuoteProof;
    const source = cp.input.legalActions.find((a) => a.actionId === actionId)!;
    for (const key of restoredFields)
      expect(source.payload![key]).toBe(rawHistoricalPayload[key]);
    cp.input.playerView.own.credits = credits;
    source.payload!.privateProbe = "must-not-cross-dto";
    const first = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
    const input = { ...first, ...buildAiDecisionInputDto(first) };
    for (const actions of [input.legalActions, input.playerView.legalActions]) {
      const action = actions.find((a) => a.actionId === actionId)!;
      expect(action.payload).toMatchObject({
        cardImplementationLifecycleAction: "end_of_runner_turn",
        cardImplementationLifecycleLeavePlayPaymentAmount: 10,
        cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
      });
      expect(action.payload).not.toHaveProperty("privateProbe");
      expect(action.expiresAtStateVersion).toBe(160);
      expect(action.abilityRef).toEqual(source.abilityRef);
    }
    const facts = JSON.stringify({
      view: input.playerView,
      actions: input.legalActions,
      events: input.eventTail,
    });
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const result = chooseAiAction(input);
    expect(result.actionId).toBe(actionId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
    const pf = result.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan!.moduleId).toBe("runner.resource_lifecycle");
    const plan = pf.turnPlanning!;
    const line = plan.consideredLines?.find(
      (entry) => entry.lineId === plan.selectedLine.lineId,
    );
    expect(line?.firstActionId).toBe(actionId);
    expect(line?.projectedEndState).toMatchObject({
      creditMinimum: credits - 10,
      creditMaximum: credits - 10,
    });
    expect(pf.leafExecutorInstanceId).toBe(pf.rootPlanInstanceId);
    expect(pf.route).toMatchObject({
      actionId,
      stateVersion: 160,
      planInstanceId: pf.leafExecutorInstanceId,
      stepId: pf.selectedStep!.stepId,
    });
    expect(
      JSON.stringify({
        view: input.playerView,
        actions: input.legalActions,
        events: input.eventTail,
      }),
    ).toBe(facts);
  },
);

it("keeps an immediately unpayable lifecycle action out of the executable plan", () => {
  const cp = checkpoint();
  cp.input.playerView.own.credits = 9;
  for (const actions of [
    cp.input.legalActions,
    cp.input.playerView.legalActions,
  ]) {
    actions.find(
      (a) => a.actionId === cp.engineLifecycleQuoteProof.actionId,
    )!.payload!.cardImplementationLifecycleLeavePlayPaymentStatus = "unpayable";
  }
  const { input, result } = choose(cp);
  expect(result.actionId).toBe(ordinaryEndTurn(input));
  const plan = result.decisionDebug!.planFirstDecision!.turnPlanning!;
  const line = plan.consideredLines?.find(
    (entry) => entry.lineId === plan.selectedLine.lineId,
  );
  expect(line?.projectedEndState).toMatchObject({
    creditMinimum: 9,
    creditMaximum: 9,
  });
  expect(result.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId).toBe(
    "runner.complete_turn",
  );
});

it("retains the loan when the visible remaining-turn ceiling does not repay the exit cost", () => {
  const cp = checkpoint();
  cp.input.playerView.opponent.deckCount = 10;
  const { input, result } = choose(cp);
  expect(result.actionId).toBe(ordinaryEndTurn(input));
});

it.each([
  "cardImplementationLifecycleAction",
  "cardImplementationLifecycleLeavePlayPaymentAmount",
  "cardImplementationLifecycleLeavePlayPaymentStatus",
])("does not manufacture a missing Engine field: %s", (missing) => {
  const cp = checkpoint();
  for (const actions of [
    cp.input.legalActions,
    cp.input.playerView.legalActions,
  ]) {
    delete actions.find(
      (a) => a.actionId === cp.engineLifecycleQuoteProof.actionId,
    )!.payload![missing];
  }
  const { input, result } = choose(cp);
  expect(result.actionId).toBe(ordinaryEndTurn(input));
});
