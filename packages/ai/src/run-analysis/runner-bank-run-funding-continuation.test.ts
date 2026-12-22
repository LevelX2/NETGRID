import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r05-g27-d211-composite-funding.json";
import bankDebtCredit from "../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r06-g25-d351-bank-debt-credit.json";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { runnerBankRunFundingContinuation } from "./runner-bank-run-funding-continuation";

function facts(
  source: unknown = checkpoint,
  options?: { withoutTagPrevention: true },
) {
  const input = structuredClone(
    (source as typeof checkpoint).input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  if (options?.withoutTagPrevention) {
    input.playerView.own.rig = input.playerView.own.rig!.filter(
      (card) => card.definitionId !== 347,
    );
  }
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const target = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find((entry) => entry.actionId === currentOffer(input, "start_run", "r1").actionId)!;
  const bankAction = input.legalActions.find(
    (action) => action.payload?.cardImplementationTakesHostedCredits === true,
  );
  const bank = candidates.find(
    (entry) => entry.actionId === bankAction?.actionId,
  );
  if (!bank)
    throw new Error(
      "Expected a candidate for the Engine bank withdrawal action.",
    );
  return { input, candidates, target, bank };
}

it("includes the basic credit after bank and loan while preserving the run click", () => {
  const { input, candidates, target, bank } = facts(bankDebtCredit);
  expect(
    runnerBankRunFundingContinuation(
      input,
      candidates,
      input.ownDeckCapabilities!,
      target,
      bank.actionId,
    ),
  ).toMatchObject({
    routeActionIds: [bank.actionId],
    routeAssessment: {
      status: "covered_guaranteed",
      projectedGap: 0,
      totalClickCost: 3,
      firstStepActionId: bank.actionId,
    },
  });
});

it.each(["one_credit_short", "one_click_short", "no_loan"] as const)(
  "rejects the three-step native funding route with %s",
  (variant) => {
    const { input, candidates, target, bank } = facts(bankDebtCredit);
    if (variant === "one_credit_short") input.playerView.own.credits = 7;
    if (variant === "one_click_short") input.playerView.own.clicks = 3;
    if (variant === "no_loan")
      input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.filter(
        (card) => card.definitionId !== 380,
      );
    expect(
      runnerBankRunFundingContinuation(
        input,
        candidates,
        input.ownDeckCapabilities!,
        target,
        bank.actionId,
      ),
    ).toBeUndefined();
  },
);

it("certifies bank plus two basic credits without installed tag prevention and exposes the bank's first step", () => {
  const { input, candidates, target, bank } = facts(checkpoint, {
    withoutTagPrevention: true,
  });
  const quote = runnerBankRunFundingContinuation(
    input,
    candidates,
    input.ownDeckCapabilities!,
    target,
    bank.actionId,
  );
  expect(quote).toMatchObject({
    parentPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
    needId: "run-support:remote:r1",
    routeActionIds: [bank.actionId],
    routeAssessment: {
      status: "covered_guaranteed",
      totalClickCost: 3,
      projectedGap: 0,
      firstStepActionId: bank.actionId,
    },
  });
  const run = currentOffer(input, "start_run", "r1");
  const basic = currentOffer(input, "gain_credit");
  expect(quote!.routeAssessment.totalClickCost + run.costs[0]!.clicks!).toBe(
    input.playerView.own.clicks,
  );
  expect(quote!.routeAssessment.evidenceCodes).toContain(
    `funding_route_best_id:${quote!.needId}:legal_action:${basic.actionId}+legal_action:${basic.actionId}`,
  );
});

it("retains the fully funded basic-credit continuation when the unnecessary loan is absent", () => {
  const { input, candidates, target, bank } = facts(checkpoint, {
    withoutTagPrevention: true,
  });
  input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.filter(
    (card) => card.definitionId !== 380,
  );
  const quote = runnerBankRunFundingContinuation(
    input,
    candidates,
    input.ownDeckCapabilities!,
    target,
    bank.actionId,
  );
  expect(quote).toMatchObject({
    routeActionIds: [bank.actionId],
    routeAssessment: {
      status: "covered_guaranteed",
      totalClickCost: 3,
      projectedGap: 0,
    },
  });
});

it("does not require the composite bank prefix when installed prevention covers Hunter", () => {
  const { input, candidates, target, bank } = facts();
  expect(target.routeQuote?.knownCost).toBe(13);
  expect(target.visibleIceRunHazards?.[0]).toMatchObject({
    kind: "trace_tag",
    minimumAvoidanceCost: 3,
    unavoidable: false,
  });
  expect(
    runnerBankRunFundingContinuation(
      input,
      candidates,
      input.ownDeckCapabilities!,
      target,
      bank.actionId,
    ),
  ).toBeUndefined();
});

it.each([
  "insufficient_total_exit",
  "no_run_click",
  "wrong_run",
  "stale_bank",
  "empty_bank",
  "nonfinite_source",
  "central_consumer",
] as const)("does not bind an unsupported composite prefix: %s", (variant) => {
  const { input, candidates, target, bank } = facts(checkpoint, {
    withoutTagPrevention: true,
  });
  if (variant === "insufficient_total_exit") input.playerView.own.credits = 12;
  if (variant === "no_run_click") input.playerView.own.clicks = 2;
  if (variant === "wrong_run")
    target.actionId = currentOffer(input, "start_run", "hq").actionId;
  if (variant === "central_consumer") target.accessTargetKind = "hq";
  if (variant === "stale_bank")
    input.legalActions.find((entry) => entry.actionId === bank.actionId)!
      .expiresAtStateVersion--;
  if (variant === "empty_bank") bank.economyProjection!.storedCreditsTaken = 0;
  if (variant === "nonfinite_source")
    bank.economyProjection!.sourcePool = "unknown";
  expect(
    runnerBankRunFundingContinuation(
      input,
      candidates,
      input.ownDeckCapabilities!,
      target,
      bank.actionId,
    ),
  ).toBeUndefined();
});
