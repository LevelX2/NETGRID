import { afterEach, expect, it } from "vitest";
import { getLegalActions, applyAction } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  workersFundFixture,
  workersFundDeck,
} from "../../../../engine/src/test-fixtures/workers-fund-fixture";
import { putCorpIceOnServer } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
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
function decide(s: GameState) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    eventTail: s.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: workersFundDeck.id,
      side: "runner",
      cards: workersFundDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const dto = buildAiDecisionInputDto(input);
  for (const action of input.legalActions.filter(
    (a) => a.payload?.hostedCreditTakeMode === "chosen_up_to_amount",
  )) {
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
  return { decision, a, state: result.state };
}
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
  expect(paid.state.runner.credits).toBe(3);
  expect(paid.state.cardInstances[f.source]!.counters?.bit).toBe(6);
});
it("takes only the actual remainder and never plans the zero-income variant as funding", () => {
  const f = protectedFixture(true);
  f.state.cardInstances[f.source]!.counters = { bit: 2 };
  const paid = decide(f.state);
  expect(paid.a).toMatchObject({
    source: f.source,
    payload: { hostedCreditTakeAmount: 2, gainCreditsAmount: 2 },
  });
  expect(paid.state.runner.credits).toBe(2);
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
  expect(run.state.cardInstances[f.source]!.counters?.bit).toBe(9);
});
