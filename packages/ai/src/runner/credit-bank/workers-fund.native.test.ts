import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  applyAction,
  createGameAfterSetup,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  workersFundFixture,
  workersFundDeck,
} from "../../../../engine/src/test-fixtures/workers-fund-fixture";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { patienceCorpDeck } from "../../../../engine/src/test-fixtures/patience-fixture";
import { bindTurnPlanChoices } from "../../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { exactBankCashOutPayout } from "../../actions/action-economy-projection";
afterEach(resetResidentPlanPortfolioMemory);
function protectedFixture(installed: boolean) {
  const f = workersFundFixture(installed, 1);
  putCorpIceOnServer(f.state, "rd", 449);
  return f;
}
function runnerInput(s: GameState, deck = workersFundDeck) {
  return buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    eventTail: s.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "runner",
      cards: deck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function decide(s: GameState, deck = workersFundDeck, reverse = false) {
  const input = runnerInput(s, deck);
  const dto = buildAiDecisionInputDto(input);
  if (reverse) {
    dto.legalActions.reverse();
    dto.playerView.legalActions.reverse();
  }
  for (const action of input.legalActions.filter(
    (a) => a.payload?.hostedCreditTakeMode === "chosen_up_to_amount",
  )) {
    const amount = action.payload!.hostedCreditTakeAmount;
    for (const offers of [dto.legalActions, dto.playerView.legalActions]) {
      const offer = offers.find((a) => a.actionId === action.actionId)!;
      expect(offer.executionParameters).toEqual({
        hostedCreditTakeAmount: amount,
      });
      expect(bindTurnPlanChoices(offer, undefined)).toContainEqual({
        choiceId: "action_parameter:hostedCreditTakeAmount",
        role: "route_defining",
        value: { kind: "number", value: amount },
      });
    }
    expect(
      dto.legalActions.find((a) => a.actionId === action.actionId)?.payload,
    ).toMatchObject({
      hostedCreditTakeAmount: action.payload!.hostedCreditTakeAmount,
      gainCreditsAmount: action.payload!.gainCreditsAmount,
      ...(action.payload!.cardImplementationHostedCreditCashOutMaxUses ===
      undefined
        ? {}
        : {
            cardImplementationHostedCreditCashOutMaxUses:
              action.payload!.cardImplementationHostedCreditCashOutMaxUses,
          }),
    });
  }
  const decision = chooseAiAction(Object.assign(input, dto));
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const a = getLegalActions(s, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(a).toBeDefined();
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, JSON.stringify(result)).toBe(true);
  if (!result.ok) throw Error("native failed");
  return { decision, a, state: result.state, input };
}
it.each([false, true])(
  "funds development with the planned payout and keeps an action after installation (reversed: %s)",
  (reverse) => {
    const deck = {
      ...workersFundDeck,
      cards: [
        { id: 1222, quantity: 1 },
        { id: 710, quantity: 1 },
        { id: 1046, quantity: 16 },
      ],
    };
    let state = createGameAfterSetup({
      seed: "workers-fund-dev",
      runnerDeck: deck,
      corpDeck: patienceCorpDeck,
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    const source = moveRunnerCardToGrip(state, 1222);
    const target = moveRunnerCardToGrip(state, 710);
    const ice = putCorpIceOnServer(state, "rd", 449);
    state.cardInstances[ice]!.rezzed = true;
    state.cardInstances[ice]!.faceup = true;
    state.runner.credits = 4;
    const before = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    const paid = decide(before, deck, reverse);
    const plan = paid.decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "runner.credit_bank",
      evidenceCodes: expect.arrayContaining([
        "runner_credit_bank_cashout_for_development_funding",
      ]),
    });
    expect(plan.route).toMatchObject({
      actionId: paid.a.actionId,
      planInstanceId: plan.selectedPlan!.instanceId,
      stepId: plan.selectedStep!.stepId,
      stateVersion: before.stateVersion,
    });
    const planning = plan.turnPlanning!;
    const line = planning.consideredLines!.find(
      (l) => l.lineId === planning.selectedLine.lineId,
    )!;
    expect(line.steps![0]!.currentActionId).toBe(paid.a.actionId);
    const withdrawals = paid.input.legalActions.filter(
      (offer) =>
        offer.source === source &&
        offer.payload?.hostedCreditTakeMode === "chosen_up_to_amount",
    );
    expect(withdrawals).toHaveLength(4);
    expect(
      planning.heads
        .filter((head) =>
          withdrawals.some((offer) => offer.actionId === head.actionId),
        )
        .map((head) => head.actionId),
    ).toEqual([paid.a.actionId]);
    expect(paid.a).toMatchObject({
      source,
      payload: { hostedCreditTakeAmount: 3 },
    });
    expect(paid.state.runner.credits).toBe(before.runner.credits + 3);
    expect(paid.state.cardInstances[source]!.counters?.bit).toBe(
      before.cardInstances[source]!.counters!.bit! - 3,
    );
    const installed = decide(paid.state, deck, reverse);
    expect(installed.input.observedTurnPlanAction?.boundChoices).toContainEqual(
      {
        choiceId: "action_parameter:hostedCreditTakeAmount",
        role: "route_defining",
        value: { kind: "number", value: 3 },
      },
    );
    expect(installed.a).toMatchObject({ type: "install_card", source: target });
    expect(installed.state.runner).toMatchObject({
      credits: paid.state.runner.credits - printedInstall(710),
      clicks: 1,
    });
    const replay = replayEvents(
      before,
      installed.state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(installed.state));
  },
);
it.each(["missing", "shifted", "missing_payload"] as const)(
  "rejects a %s withdrawal selector even on the zero option",
  (mode) => {
    const { state, source } = protectedFixture(true);
    const input = runnerInput(state);
    const zero = input.legalActions.find(
      (a) => a.source === source && a.payload?.hostedCreditTakeAmount === 0,
    )!;
    expect(zero.executionParameters).toEqual({ hostedCreditTakeAmount: 0 });
    if (mode === "missing") delete zero.executionParameters;
    else if (mode === "shifted")
      zero.executionParameters = { hostedCreditTakeAmount: 1 };
    else delete zero.payload!.hostedCreditTakeAmount;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);
it("chooses a real installation head then a fully bound three-credit payout", () => {
  const f = protectedFixture(false);
  const installed = decide(f.state);
  expect(installed.a).toMatchObject({ type: "install_card", source: f.source });
  expect(installed.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.credit_bank" },
    route: {
      actionId: installed.a.actionId,
      stateVersion: f.state.stateVersion,
    },
  });
  const paid = decide(installed.state);
  expect(paid.a).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
    payload: { hostedCreditTakeAmount: 3 },
  });
  expect(paid.a.payload?.xValue).toBeUndefined();
  expect(paid.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.credit_bank" },
    route: {
      actionId: paid.a.actionId,
      stateVersion: installed.state.stateVersion,
    },
  });
  expect(
    paid.decision.decisionDebug?.planFirstDecision?.selectedStep,
  ).toBeDefined();
  const planning =
    paid.decision.decisionDebug!.planFirstDecision!.turnPlanning!;
  expect(planning.mode).toBe("cutover");
  const line = planning.consideredLines!.find(
    (line) => line.firstActionId === paid.a.actionId,
  )!;
  expect(line).toBeDefined();
  expect(planning.selectedLine.lineId).toBe(line.lineId);
  expect(planning.heads).toContainEqual(
    expect.objectContaining({ actionId: paid.a.actionId, witnessValid: true }),
  );
  expect(exactBankCashOutPayout(paid.a)).toBe(3);
  expect(paid.state.runner.credits).toBe(installed.state.runner.credits + 3);
  expect(paid.state.cardInstances[f.source]!.counters?.bit).toBe(
    installed.state.cardInstances[f.source]!.counters!.bit! - 3,
  );
});
it("takes only the actual remainder and never plans the zero-income variant as funding", () => {
  const f = protectedFixture(true);
  f.state.cardInstances[f.source]!.counters = { bit: 2 };
  const paid = decide(f.state);
  expect(paid.a).toMatchObject({
    source: f.source,
    payload: { hostedCreditTakeAmount: 2, gainCreditsAmount: 2 },
  });
  expect(paid.state.runner.credits).toBe(f.state.runner.credits + 2);
  expect(paid.state.runner.heap).toContain(f.source);
});
it("preserves the finite reserve for an immediately available unprotected central run", () => {
  const f = workersFundFixture(true, 1);
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.source === f.source && a.payload?.hostedCreditTakeAmount === 3,
    ),
  ).toBe(true);
  const run = decide(f.state);
  expect(run.a).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd" },
  });
  expect(run.state.cardInstances[f.source]!.counters?.bit).toBe(
    f.state.cardInstances[f.source]!.counters!.bit,
  );
});
