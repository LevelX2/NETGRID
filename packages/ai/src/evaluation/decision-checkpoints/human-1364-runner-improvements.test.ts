import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { runnerCoveragePreInstallIncome } from "../../runner/rig-coverage/coverage-pre-install-income";
import { runnerCreditBankProspectivePlan } from "../../runner/credit-bank/credit-bank-prospective-planning";
import { creditBankInstallHasSameTurnWindow } from "../../runner/credit-bank/credit-bank-investment-window";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";

afterEach(resetResidentPlanPortfolioMemory);
function captured(index: number) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-human-1364-runner-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return input;
}
function decide(index: number) {
  const input = captured(index);
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }) ===
      before,
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  return { input, action, plan, decision };
}

it("D25 searches for the observed Wall blockage before a generic Code Gate role", () => {
  const { plan } = decide(25);
  expect(plan.selectedPlan).toMatchObject({
    moduleId: "runner.rig_and_coverage",
    target: { id: "breaker_wall" },
  });
  expect(plan.route!.capabilityId).toBe("search_answer_breaker_wall");
});
it("D43 installs the held Wall answer before unrelated generic coverage", () => {
  const { action, plan } = decide(43);
  expect(action).toMatchObject({ type: "install_card", source: "c1rl" });
  expect(plan.selectedPlan!.target!.id).toBe("breaker_wall");
});
it("D61 preserves the available income threshold before paying for the held breaker", () => {
  const { action, plan } = decide(61);
  expect(action).toMatchObject({ type: "play_event", source: "c1z7" });
  expect(plan.selectedPlan).toMatchObject({
    moduleId: "runner.rig_and_coverage",
    phase: "prepare_coverage",
    target: { id: "breaker_wall" },
  });
});
it("D65 develops current liquidity instead of a deferred bank or an unneeded Sentry campaign at matchpoint", () => {
  const { action, plan } = decide(65);
  expect(action.type).toBe("gain_credit");
  expect(plan.selectedPlan!.moduleId).toBe("runner.economy");
});
it("D68 retains liquid credits instead of installing another delayed bank with the last action", () => {
  const { action } = decide(68);
  expect(action.type).toBe("gain_credit");
});
it("D10 does not treat unquoted random income as an acute guaranteed economy engine", () => {
  const { input, action, plan } = decide(10);
  const source = input.playerView.own.gripOrHq.find(card => card.definitionId === 316);
  const randomOffer = input.legalActions.find(a => a.type === "play_event" && a.source === source?.instanceId);
  expect(randomOffer).toBeDefined();
  expect(action.source).not.toBe(source!.instanceId);
  expect(
    plan.turnPlanning!.heads.some(
      (h) =>
        h.actionId === randomOffer!.actionId &&
        h.assessment?.effectivePriorityClass === "P4",
    ),
  ).toBe(false);
});

it.each([
  "last_action",
  "hand_floor",
  "urgent",
  "threshold_remains",
  "stale_income",
  "restricted_income",
  "random_income",
  "self_tag",
])(
  "does not defer Coverage for an unfit pre-install income route: %s",
  (variant) => {
    const input = captured(61);
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        input.playerView.own.gripOrHq.map((c) => [
          c.instanceId,
          c.definitionId!,
        ]),
      ),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const gap: RunnerCoverageGapSignal = {
      gapId: "coverage:breaker_wall:run:rs.hq",
      requiredRole: "breaker_wall",
      priorityClass: "P4",
      evidenceCode: "known_path",
      deckHasAnswer: true,
      answerInHand: true,
      handAnswerDefinitionId: 286,
      installActionIds: input.legalActions
        .filter((a) => a.type === "install_card" && a.source === "c1rl")
        .map((a) => a.actionId),
      fundingActionIds: [],
      directSearchActionIds: [],
      searchEngineSetupActionIds: [],
      drawForAnswerActionIds: [],
    };
    const income = candidates.find((c) => c.sourceCardInstanceId === "c1z7")!;
    expect(
      runnerCoveragePreInstallIncome(input, candidates, gap, 3)
        .preInstallIncome,
    ).toBeDefined();
    if (variant === "last_action") input.playerView.own.clicks = 1;
    if (variant === "urgent") gap.priorityClass = "P2";
    if (variant === "threshold_remains") input.playerView.own.credits = 20;
    if (variant === "stale_income")
      input.legalActions = input.legalActions.filter(
        (a) => a.source !== "c1z7",
      );
    if (variant === "restricted_income")
      income.economyProjection!.creditRestriction = "restricted";
    if (variant === "random_income")
      income.economyProjection!.reliability = "unknown";
    if (variant === "self_tag") income.costProfile.selfTag = 1;
    expect(
      runnerCoveragePreInstallIncome(
        input,
        candidates,
        gap,
        variant === "hand_floor" ? 4 : 3,
      ).preInstallIncome,
    ).toBeUndefined();
  },
);

it("keeps genuinely current-turn prefilled bank windows distinct from delayed manual and automatic banks", () => {
  const projection = (definitionId: number, currentActions: number) =>
    runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: definitionId,
      sourceCardInstanceId: `bank-${definitionId}`,
      currentCredits: 10,
      currentActions,
      stateIdentity: {
        stateVersion: 1,
        sideSafePlanningFingerprint: "bank-window",
      },
    })!;
  expect(creditBankInstallHasSameTurnWindow(projection(366, 4))).toBe(false);
  expect(creditBankInstallHasSameTurnWindow(projection(208, 4))).toBe(false);
  expect(creditBankInstallHasSameTurnWindow(projection(390, 1))).toBe(false);
  expect(creditBankInstallHasSameTurnWindow(projection(390, 2))).toBe(true);
  const moreExpensivePayout = projection(390, 2);
  if (moreExpensivePayout.cashOut.kind !== "activated")
    throw new Error("Expected manual bank");
  moreExpensivePayout.cashOut.actionCost = 2;
  expect(creditBankInstallHasSameTurnWindow(moreExpensivePayout)).toBe(false);
  moreExpensivePayout.cashOut.actionCost = undefined;
  expect(creditBankInstallHasSameTurnWindow(moreExpensivePayout)).toBe(false);
});
