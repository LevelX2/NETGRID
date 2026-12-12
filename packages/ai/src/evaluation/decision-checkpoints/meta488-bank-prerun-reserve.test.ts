import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { bindSyntheticAgendaStealQuotes } from "../../agenda-steal-quotes.test-support";
import { currentRemoteReserveFixture } from "./current-remote-reserve.test-support";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildDeckCapabilityProfileFromInput } from "../../deck-capabilities";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import {
  evaluateRunnerRunTargets,
  quoteRunnerRunAfterGuaranteedBankCashouts,
} from "../../runner-run-target-evaluation";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import { assessRunnerRunFundingAdmission } from "../../runtime/runner-run-funding-admission";
import { runnerTerminalRemoteLastChanceKnownPathFundingGap } from "../../runner/remote-contest/remote-contest-admission";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { runnerDefenseHandBufferFacts } from "../../runner/defense-recovery/defense-signals";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import { focusCheckpointActions } from "./focus-checkpoint-actions.test-support";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const parentId = expectedPlanId("runner.contest_remote", "remote:r1");
const needId = "run-support:remote:r1";

function engineFactsHash(input: AiDecisionInputWithDeckCapabilities) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        playerView: input.playerView,
        legalActions: input.legalActions,
        eventTail: input.eventTail,
      }),
    )
    .digest("hex");
}

function capture(game: 11 | 20) {
  // The old game-20 capture contains an unbound positive Hunt observation.
  // Preserve the reserve/bank geometry through a fresh current Engine input.
  if (game === 20) return currentRemoteReserveFixture();
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta488-r2-g11-bank-reserve.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  // Explicit current companion with no active public steal surcharge.
  bindSyntheticAgendaStealQuotes(f.input, "r1", 0, {});
  return { ...f, input: { ...f.input, ...buildAiDecisionInputDto(f.input) } };
}

function facts(input: AiDecisionInputWithDeckCapabilities) {
  const caps = buildDeckCapabilityProfileFromInput(input);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
  });
  const targets = evaluateRunnerRunTargets({ input, deckCapabilities: caps });
  const target = targets.find((t) => t.actionId === currentOffer(input, "start_run", "r1").actionId)!;
  const economy = buildRunnerEconomyPosture({ input, deckCapabilities: caps });
  const banks = candidates
    .filter((c) => c.economyProjection?.payoutMode === "all_available")
    .sort(
      (a, b) =>
        b.economyProjection!.netLiquidCreditGain! -
          a.economyProjection!.netLiquidCreditGain! ||
        a.actionId.localeCompare(b.actionId),
    );
  const quote = (fundingCandidates = banks) =>
    quoteRunnerRunAfterGuaranteedBankCashouts({
      input,
      deckCapabilities: caps,
      fundingCandidates,
      runActionId: target.actionId,
      targetServerId: target.targetServerId,
    });
  return { candidates, targets, target, economy, banks, quote };
}

describe("native unknown-ICE reserve bank support", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("retains the ordinary high-risk hand floor for an already convertible run", () => {
    const { input } = capture(20);
    input.playerView.opponent.agendaPoints = 2;
    expect(runnerTerminalContestThreat(input)).toBeUndefined();
    // Explicit attractive-route companion: the native nonterminal quote may
    // still recommend funding, which does not exercise the high-risk branch.
    const target = {
      ...facts(input).target,
      recommendation: "run_now" as const,
      score: 100,
      unrezzedIceRisk: 0.9,
      multiaccessAvailable: false,
    };
    const buffer = runnerDefenseHandBufferFacts(input, [target], () => true);
    expect(buffer.minimumHandBuffer).toBe(4);
    expect(buffer.riskAdjustedHandBuffer.evidenceCode).toContain(
      "runner_high_risk_run_hand_buffer:4",
    );
  });

  it.each([11, 20] as const)(
    "uses only the financing still needed by the exact terminal Remote parent in game %s",
    (game) => {
      const { input, runtime, validation } = capture(game);
      expect(Object.values(validation).every(Boolean)).toBe(true);
      if (game === 11) {
        // Isolate this funding need from an independent affordable Central
        // preparation that now exists in the full recorded hand.
        focusCheckpointActions(
          input,
          (offer) =>
            offer.payload?.cardImplementationAbilityId === 441 ||
            (offer.type === "start_run" && offer.payload?.serverId === "r1") ||
            ["gain_credit", "draw_card", "end_turn"].includes(offer.type),
        );
      }
      const before = engineFactsHash(input);
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const result = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      )!;
      if (game === 20) {
        expect(action.actionId).toBe(currentOffer(input, "start_run", "r1").actionId);
        expect(result.fallbackUsed).toBe(false);
        expect(result.decisionDebug?.planFirstDecision).toMatchObject({
          rootPlanInstanceId: parentId,
          leafExecutorInstanceId: parentId,
          route: {
            actionId: action.actionId,
            stateVersion: input.playerView.stateVersion,
          },
        });
        expect(
          residentPlanPortfolioSnapshot(input)!.instances.filter(
            (p) => p.parentNeedId === needId,
          ),
        ).toHaveLength(0);
        expect(engineFactsHash(input)).toBe(before);
        return;
      }
      expect(
        facts(input).banks.find((c) => c.actionId === action.actionId)
          ?.economyProjection?.storedCreditsTaken,
      ).toBe(9);
      expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
      expect(result.fallbackUsed).toBe(false);
      expect(result.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: parentId,
        leafExecutorInstanceId: planInstanceIdForProposal({
          moduleId: "runner.credit_bank",
          dedupeKey: action.source,
        }),
        selectedStep: { parentInstanceId: parentId, needId },
        route: {
          actionId: action.actionId,
          stateVersion: input.playerView.stateVersion,
        },
      });
      const providers = residentPlanPortfolioSnapshot(input)!.instances.filter(
        (p) => p.parentNeedId === needId,
      );
      expect(providers).toHaveLength(1);
      expect(providers[0]!.moduleState).toMatchObject({
        signal: {
          runFunding: {
            gap: 3,
            routeAssessment: {
              totalClickCost: 1,
              status: "covered_guaranteed",
            },
          },
        },
      });
      expect(engineFactsHash(input)).toBe(before);
    },
  );

  it.each([11, 20] as const)(
    "retains the full standard reserve for the nonterminal variant of game %s",
    (game) => {
      const { input } = capture(game);
      // Without a public terminal deadline the full investment reserve stays.
      input.playerView.opponent.agendaPoints = 2;
      expect(runnerTerminalContestThreat(input)).toBeUndefined();
      const { target, targets, economy, banks, quote } = facts(input);
      expect(
        assessRunnerRunFundingAdmission({
          input,
          target,
          runTargets: targets,
          economy,
        }),
      ).toMatchObject({
        admitted: true,
        targetDirectlyConvertible: false,
        prerunReserveCreditGap: game === 11 ? 17 : 2,
        concreteFundingGap: game === 11 ? 17 : 2,
      });
      expect(
        runnerTerminalRemoteLastChanceKnownPathFundingGap(input, target),
      ).toBeUndefined();
      if (game === 11)
        expect(quote(banks.slice(0, 1))?.prerunReserveQuote).toMatchObject({
          status: "blocked",
          creditGap: 8,
          requiredCredits: 14,
        });
      const funded = quote(banks.slice(0, game === 11 ? 2 : 1))!;
      expect(funded.pathPassability).toBe("reachable");
      expect(funded.routeQuote).toMatchObject({
        reachability: "conditional_access",
        unknownIceCount: game === 11 ? 1 : 2,
      });
      expect(funded.prerunReserveQuote).toMatchObject({
        status: "satisfied",
        riskTolerance: "standard",
        requiredCredits: game === 11 ? 14 : 20,
      });
      expect(funded.creditsAfterRun).toBe(game === 11 ? 15 : 21);
    },
  );

  it.each([11, 20] as const)(
    "keeps unknown ICE conditional while removing only terminal investment in game %s",
    (game) => {
      const { input } = capture(game);
      const { target, banks, quote } = facts(input);
      expect(target.prerunReserveQuote).toMatchObject({
        riskTolerance: "terminal_remote_last_chance",
        requiredCredits: 0,
        creditGap: game === 11 ? 3 : 0,
      });
      const funded = quote(banks.slice(0, 1))!;
      expect(funded.routeQuote).toMatchObject({
        reachability: "conditional_access",
        unknownIceCount: game === 11 ? 1 : 2,
      });
      expect(funded.prerunReserveQuote).toMatchObject({
        status: "satisfied",
        requiredCredits: 0,
      });
    },
  );

  it.each([
    "insufficient_payout",
    "no_run_click",
    "missing_cashout",
    "missing_hand_buffer",
  ] as const)("does not bind an incomplete bank proof: %s", (boundary) => {
    const { input, runtime } = capture(11);
    if (
      boundary === "insufficient_payout" ||
      boundary === "missing_hand_buffer"
    )
      input.playerView.opponent.agendaPoints = 2;
    if (boundary === "insufficient_payout") {
      input.playerView.own.credits = 0;
      input.playerView.own.clicks = 3;
    }
    if (boundary === "no_run_click") input.playerView.own.clicks = 1;
    if (boundary === "missing_cashout")
      input.legalActions = input.legalActions.filter(
        (a) => a.payload?.cardImplementationAbilityId !== 441,
      );
    if (boundary === "missing_hand_buffer")
      input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.slice(0, 1);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const result = chooseAiAction(input);
    expect(result.fallbackUsed).toBe(false);
    expect(result.actionId).not.toBe(currentOffer(input, "start_run", "r1").actionId);
    expect(
      residentPlanPortfolioSnapshot(input)!.instances.filter(
        (p) => p.parentNeedId === needId && p.moduleId === "runner.credit_bank",
      ),
    ).toHaveLength(0);
  });

  it("does not count the same finite source twice or reuse a stale payout", () => {
    const { input } = capture(11);
    const { banks, quote } = facts(input);
    expect(quote([banks[0]!, banks[0]!])).toBeUndefined();
    input.legalActions.find((a) => a.actionId === banks[0]!.actionId)!
      .expiresAtStateVersion--;
    expect(quote(banks.slice(0, 2))).toBeUndefined();
  });
});
