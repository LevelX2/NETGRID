import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
  visibleRunnerPreparationIncomePerClick,
  buildMatchPlayerOffer,
} from "../../../packages/engine/src/index";
import {
  currentRunnerPrepaidRunQuote,
  validateRunnerPrepaidRunQuote,
} from "../../../packages/ai/src/actions/runner-prepaid-run-facts";
import { currentRunnerIncomeRepairQuote } from "../../../packages/ai/src/actions/runner-income-repair-facts";
import { runnerMaintenanceIncomeRepairSignals } from "../../../packages/ai/src/runner/economy/maintenance-income-repair";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import {
  apply,
  fixture,
  strong,
  sourceActions,
  finishEmptyArchivesRun,
  placeCorpRoot,
  runnerDeck,
} from "./fixture";

function actor(state: ReturnType<typeof fixture>["state"]) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: runnerDeck.id,
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function candidates(input: ReturnType<typeof actor>) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
  });
}
it.each(["version", "target", "source", "cost", "money", "extra"])(
  "rejects prepaid receipt drift in %s without inventing a default",
  (kind) => {
    const { state, source } = fixture(0),
      action = structuredClone(strong(state, source));
    const q = action.runnerPrepaidRunQuote!;
    if (kind === "version") q.stateVersion++;
    if (kind === "target") q.targetServerId = "hq";
    if (kind === "source") q.sourceCardInstanceId = "foreign";
    if (kind === "cost")
      action.costs.push({ maintenanceSourceCardId: "foreign" });
    if (kind === "money") q.creditsAfterGain++;
    if (kind === "extra") Object.assign(q, { hiddenCard: 432 });
    expect(() => validateRunnerPrepaidRunQuote(action)).toThrow(
      "invalid_runner_prepaid_run_quote",
    );
  },
);
it("binds the current actor, funds and active source, without broad maintenance-cost admission", () => {
  const { state, source } = fixture(0),
    input = actor(state),
    action = input.legalActions.find((a) => a.runnerPrepaidRunQuote)!;
  expect(
    currentRunnerPrepaidRunQuote(input, action)?.sourceCardInstanceId,
  ).toBe(source);
  const c = candidates(input).find((c) => c.actionId === action.actionId)!;
  expect(boundCurrentStepProjection(input, c)).toEqual({
    liquidCreditCost: 0,
    boundaryKind: "engine_continuation",
  });
  input.playerView.own.credits++;
  expect(() => currentRunnerPrepaidRunQuote(input, action)).toThrow(
    "runner_prepaid_run_actor_binding_failed",
  );
  input.playerView.own.credits--;
  Reflect.deleteProperty(
    input.legalActions.find((a) => a.actionId === action.actionId)!,
    "runnerPrepaidRunQuote",
  );
  expect(boundCurrentStepProjection(input, c)).toBeUndefined();
});
it.each(["credits", "actions", "phase", "side"])(
  "revalidates %s before source costs and income",
  (kind) => {
    const { state, source } = fixture(0),
      action = strong(state, source, "hq");
    if (kind === "credits") {
      for (let n = 0; n < 5; n++) placeCorpRoot(state, 544, "hq", n);
    }
    if (kind === "actions") state.runner.clicks = 0;
    if (kind === "phase") {
      state.phase = "runner_discard_phase";
      state.timingPoint = "runner_discard.select_cards";
    }
    const before = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: kind === "side" ? "corp" : "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(before);
    expect(state.runner.credits).toBe(0);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  },
);
it("keeps maintained income absent and binds repair to current source, costs and a fresh future offer", () => {
  let { state, source } = fixture(6);
  state = finishEmptyArchivesRun(apply(state, strong(state, source)));
  expect(
    visibleRunnerPreparationIncomePerClick(
      getPlayerView(state, "runner").own.rig!,
    ),
  ).toBe(1);
  const input = actor(state),
    action = input.legalActions.find((a) => a.type === "repair_card")!;
  expect(currentRunnerIncomeRepairQuote(input, action)).toMatchObject({
    sourceCardInstanceId: source,
    restoredIncome: { creditedGain: 2 },
  });
  const altered = structuredClone(input);
  Reflect.deleteProperty(
    altered.playerView.own.rig!.find((c) => c.instanceId === source)!,
    "maintenance",
  );
  expect(() => currentRunnerIncomeRepairQuote(altered, action)).toThrow(
    "runner_income_repair_actor_binding_failed",
  );
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "runner"))),
  ).not.toContain("runnerMaintenanceIncomeRepairQuote");
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
it.each(["credit_floor", "no_followup_action", "current_tags"])(
  "keeps repair's current %s deferral distinct from future income",
  (kind) => {
    let { state, source } = fixture(6);
    state = finishEmptyArchivesRun(apply(state, strong(state, source)));
    if (kind === "credit_floor") state.runner.credits = 3;
    if (kind === "no_followup_action") state.runner.clicks = 1;
    if (kind === "current_tags") state.runner.tags = 1;
    const input = actor(state),
      signals = runnerMaintenanceIncomeRepairSignals(input, candidates(input));
    expect(signals).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: source,
        status: "deferred",
      }),
    ]);
    expect(
      input.legalActions.find((a) => a.type === "repair_card")!
        .runnerMaintenanceIncomeRepairQuote?.futureActivations,
    ).toBe("require_fresh_engine_offer");
  },
);
