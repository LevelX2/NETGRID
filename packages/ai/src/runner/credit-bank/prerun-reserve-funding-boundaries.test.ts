import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expect, it } from "vitest";
import original from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-g37-d305-bank-original.json";
import hazardOriginal from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r03-g26-d349-hazard-bank.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
  quoteRunnerRunAfterGuaranteedBankCashouts,
} from "../../runner-run-target-evaluation";
import {
  runnerRunHasExactUrgency,
  runnerRunRequiredPostRunReserve,
} from "../../run-analysis/runner-plan-run-funding";
import {
  runnerTerminalRemoteContestIsDirectlyMandatory,
  runnerTerminalRemoteContestVisibleHazardFundingGap,
  runnerTerminalRemoteLastChanceKnownPathFundingGap,
} from "../remote-contest/remote-contest-admission";
import { runnerCreditBankSignals } from "./credit-bank-signals";

// Use the checked-in component positions and current offers. In the hazard
// cases remove the visible prevention card, then vary only the funded quote
// handed to this consumer; neither case tests a freely played choice.
const faults = [
  "valid",
  "wrong_action",
  "wrong_server",
  "unpaid",
  "blocked_reserve",
  "trace",
  "damage",
  "no_payoff",
] as const;
it.each([
  {
    label: "prerun reserve already satisfied",
    original,
    fault: "no_need" as const,
  },
  {
    label: "terminal hazard with prevention",
    original: hazardOriginal,
    fault: "no_need" as const,
  },
  ...faults.map((fault) => ({
    label: "terminal hazard",
    original: hazardOriginal,
    fault,
  })),
])(
  "certifies only the bound $label bank provider: $fault",
  ({ original, fault }) => {
    const input = structuredClone(
      original.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities;
    // Distinguish the existing harmless prevention configuration from a
    // genuine liquidity need; the untouched hazard fixture never called quote.
    if (fault !== "no_need")
      input.playerView.own.rig = input.playerView.own.rig!.filter(
        (card) => card.definitionId !== 347,
      );
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const params = {
      input,
      deckCapabilities: input.ownDeckCapabilities!,
      actionCandidates: candidates,
      ...(input.ownRunnerStrategicIntent
        ? { strategicIntent: input.ownRunnerStrategicIntent }
        : {}),
    };
    const economy = buildRunnerEconomyPosture(params);
    const targets = evaluateRunnerRunTargets(params);
    const run = currentOffer(input, "start_run", "r1");
    const payout = input.legalActions.find(
      (action) => action.payload?.cardImplementationTakesHostedCredits === true,
    )!;
    expect(payout.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    const boundTarget = targets.find((t) => t.actionId === run.actionId)!;
    const hazardGap = runnerTerminalRemoteContestVisibleHazardFundingGap(
      input,
      boundTarget,
    );
    if (fault === "no_need") {
      expect(hazardGap).toBeUndefined();
      expect(boundTarget.prerunReserveQuote).toMatchObject({
        status: "satisfied",
        creditGap: 0,
      });
    } else {
      expect(hazardGap).toBeGreaterThan(0);
    }
    let evaluatedBoundFundingQuote = false;
    const quote = (
      target: (typeof targets)[number],
      ids: readonly string[],
    ) => {
      const funded = quoteRunnerRunAfterGuaranteedBankCashouts({
        input,
        deckCapabilities: input.ownDeckCapabilities!,
        fundingCandidates: ids.map(
          (id) => candidates.find((candidate) => candidate.actionId === id)!,
        ),
        runActionId: target.actionId,
        targetServerId: target.targetServerId,
      });
      if (target.actionId === run.actionId && ids.includes(payout.actionId)) {
        expect(funded).toMatchObject({
          actionId: run.actionId,
          targetServerId: "r1",
          prerunReserveQuote: { status: "satisfied" },
        });
        evaluatedBoundFundingQuote = true;
      }
      if (!funded) return undefined;
      if (fault === "wrong_action")
        funded.actionId = currentOffer(input, "start_run", "hq").actionId;
      if (fault === "wrong_server") funded.targetServerId = "hq";
      if (fault === "unpaid") funded.routeQuote!.fundingGap = 1;
      if (fault === "blocked_reserve")
        funded.prerunReserveQuote!.status = "blocked";
      if (fault === "trace") funded.visibleTraceTagHazardUnavoidable = true;
      if (fault === "damage") funded.unavoidableVisibleIceHazardCount = 1;
      if (fault === "no_payoff")
        funded.knownAccessState = "known_no_current_payoff";
      return funded;
    };
    const signals = runnerCreditBankSignals(
      input,
      candidates,
      input.ownDeckCapabilities!,
      economy,
      targets,
      [],
      2,
      {
        turnLiquidityFundingNeeds: [],
        hasExactRunUrgency: (target) => runnerRunHasExactUrgency(input, target),
        requiredPostRunReserve: (target) =>
          runnerRunRequiredPostRunReserve(input, candidates, economy, target),
        terminalVisibleHazardFundingGap: (target) =>
          runnerTerminalRemoteContestVisibleHazardFundingGap(input, target),
        isDirectlyMandatoryRun: (target) =>
          runnerTerminalRemoteContestIsDirectlyMandatory(input, target),
        terminalKnownPathFundingGap: (target) =>
          runnerTerminalRemoteLastChanceKnownPathFundingGap(input, target),
        quoteRunAfterCashout: (target, id) => quote(target, [id]),
        quoteRunAfterCashoutRoute: quote,
        runFundingAfterCashout: () => undefined,
        developmentFundingRoute: () => ({ actionIds: [], evidenceCodes: [] }),
      },
    );
    expect(evaluatedBoundFundingQuote).toBe(fault !== "no_need");
    const provider = signals.find(
      (signal) => signal.runFunding?.runActionId === run.actionId,
    );
    if (fault === "valid") {
      expect(provider?.runFunding).toMatchObject({
        runActionId: run.actionId,
        stateVersion: input.playerView.stateVersion,
        routeAssessment: {
          status: "covered_guaranteed",
          firstStepActionId: payout.actionId,
          totalClickCost: 1,
        },
      });
    } else {
      expect(provider).toBeUndefined();
    }
  },
);
