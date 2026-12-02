import type { AiDecisionInput, ChoiceOption } from "@netgrid/shared";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  type KnownCorpScoreProtectionAssessment,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import { countAvoidableRunnerTags } from "../../runtime/visible-runner-tag-prevention";
import { fixedTaggedDamageOperation } from "../../runtime/corp-fixed-tag-damage-operation-facts";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { assessCorpRezOpportunityCost } from "./corp-server-protection-reserve";
import {
  exactCurrentRunFollowupStoppingRez,
  scoreContinuationClaims,
} from "./corp-defense-score-reserve";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
type ModeDecision = {
  useOverload: boolean;
  evidence: string;
  traceBidCredits?: number;
};

/** Existing Defense owner: compare the two actual Engine options and the
 * following public ICE. Conditional trace opportunities stay distinct from
 * a certified outcome; no hypothetical future Choice is constructed. */
export function assessCorpPrintedSubroutineModes(
  input: AiDecisionInput,
  normal: ModeQuote,
  overload: ModeQuote,
): ModeDecision {
  const preserve = (evidence: string): ModeDecision => ({
    useOverload: false,
    evidence,
  });
  const n = normal.outcomeQuote,
    p = overload.outcomeQuote;
  if (!n || !p || !p.repairCost) throw Error("corp_mode_outcome_quote_missing");
  const source = input.playerView.servers
    .flatMap((server) => server.ice)
    .find((ice) => ice.instanceId === normal.sourceCardInstanceId);
  if (source?.effectiveRunQuote?.subroutines.length !== 1)
    return preserve("corp_subroutine_mode_mixed_source_projection_unknown");
  const before = accessAfterMode(input, normal);
  if (!before)
    return preserve("corp_subroutine_mode_ordinary_access_projection_unknown");
  const trace = p.trace;
  const bid = trace?.guaranteedSuccessBid;
  if (overload.subroutine.type === "initiate_trace" && bid === undefined)
    return preserve(
      trace?.fundingUnknownReason !== undefined
        ? `corp_subroutine_mode_trace_funding_unknown:${trace.fundingUnknownReason}`
        : trace?.responseKnown === false
          ? `corp_subroutine_mode_trace_response_unknown:${trace.responseUnknownReason}`
          : "corp_subroutine_mode_trace_success_not_guaranteed",
    );
  const after = accessAfterMode(input, overload);
  if (!after)
    return preserve("corp_subroutine_mode_overload_access_projection_unknown");
  if (
    bid !== undefined &&
    !preservesTraceReserves(input, overload, before, after, bid)
  )
    return preserve("corp_subroutine_mode_trace_preserves_competing_reserves");
  const comparison = compareExactProbabilities(
    after.runnerAccessSuccessProbability,
    before.runnerAccessSuccessProbability,
  );
  if (comparison === -1)
    return {
      useOverload: true,
      evidence: "corp_subroutine_mode_overload_reduces_current_access",
      ...(bid !== undefined ? { traceBidCredits: bid } : {}),
    };
  if (comparison !== 0 || before.runnerAccessSuccessProbability.numerator === 0)
    return preserve("corp_subroutine_mode_preserves_operational_source");
  const tagPressure = trace ? conditionalTagPressure(input, overload, bid!) : 0;
  // Restoration is a comparison of effort, never an immediate payment or a
  // promised future repair. Equal outcomes preserve the operational source.
  const restorationEffort = p.repairCost.actions + p.repairCost.credits;
  const additionalPressure =
    before.runnerCreditsRemainingOnBestAccessPath -
    after.runnerCreditsRemainingOnBestAccessPath +
    tagPressure;
  if (additionalPressure > restorationEffort + (bid ?? 0))
    return {
      useOverload: true,
      evidence:
        "corp_subroutine_mode_guaranteed_pressure_exceeds_source_restoration",
      ...(bid !== undefined ? { traceBidCredits: bid } : {}),
    };
  return preserve("corp_subroutine_mode_preserves_operational_source");
}

function accessAfterMode(
  input: AiDecisionInput,
  quote: ModeQuote,
): KnownCorpScoreProtectionAssessment | undefined {
  const outcome = quote.outcomeQuote!;
  let credits = input.playerView.opponent.credits;
  let runOnly = visibleRunnerRunOnlyCredits(input.playerView.run);
  const sub = quote.subroutine;
  if (sub.type === "runner_lose_credits")
    credits = Math.max(0, credits - sub.amount!);
  else if (sub.type === "end_the_run_unless_runner_pays") {
    if (quote.runnerCanPay === undefined) return undefined;
    if (!quote.runnerCanPay)
      return {
        knowledge: "known",
        protectsScore: true,
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        requiredRandomBreakSuccesses: 0,
        randomBreaks: [],
        runnerCreditsRemainingOnBestAccessPath: credits,
        evidence: ["engine_current_mode_fee_unaffordable"],
      };
    const restrictedSpent = Math.min(runOnly, sub.amount!);
    runOnly -= restrictedSpent;
    credits -= sub.amount! - restrictedSpent;
    // Current payment support can make the fee legal without this closed cash
    // path. Preserve that as unknown instead of inventing a funded balance.
    if (credits < 0) return undefined;
  } else if (sub.type === "initiate_trace") {
    if (
      outcome.trace?.guaranteedSuccessBid === undefined ||
      sub.traceSuccessEffect?.type !== "add_tags_and_lose_credits"
    )
      return undefined;
    // Giving the Runner all pre-bid cash is an optimistic access bound, not a
    // prediction of its bid. Tag prevention cannot cancel independent loss.
    credits = Math.max(0, credits - sub.traceSuccessEffect.creditAmount);
  } else return undefined;
  const result = assessCorpScoreProtection({
    serverIce: outcome.followingIce.map((ice) => ({
      ...ice,
      known: true,
      rezzed: true,
    })),
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerCredits: credits,
    runnerRunOnlyCredits: runOnly,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return result.knowledge === "known" ? result : undefined;
}

function preservesTraceReserves(
  input: AiDecisionInput,
  quote: ModeQuote,
  before: KnownCorpScoreProtectionAssessment,
  after: KnownCorpScoreProtectionAssessment,
  bid: number,
): boolean {
  if (bid === 0) return true;
  const serverId = input.playerView.run!.attackedServerId;
  const balance = quote.outcomeQuote?.trace?.regularCreditBalance;
  if (typeof balance !== "number")
    throw Error("corp_mode_trace_regular_budget_missing");
  const remaining = balance - bid;
  const opportunity = assessCorpRezOpportunityCost(
    input,
    { targetServerId: serverId, before, after },
    remaining,
  );
  const projects =
    residentPlanPortfolioSnapshot(input)?.instances.flatMap((instance) => {
      const state = instance.moduleState as ScoreState | undefined;
      return instance.moduleId === "corp.score_agenda" &&
        state?.kind === "score"
        ? [state.signal]
        : [];
    }) ?? [];
  const claims = scoreContinuationClaims(projects);
  const scoreReserve =
    opportunity.reason !== "current_terminal_access" &&
    !claims.some((claim) => claim.serverId === serverId)
      ? (claims[0]?.requiredCreditsBeforeNextCorpTurn ?? 0)
      : 0;
  const followup =
    after.runnerAccessSuccessProbability.numerator === 0
      ? 0
      : (exactCurrentRunFollowupStoppingRez(input, quote.sourceCardInstanceId)
          ?.credits ?? 0);
  return (
    opportunity.preservesReserve &&
    remaining >=
      scoreReserve +
        opportunity.requiredCredits +
        followup +
        (input.playerView.own.corpEndTurnCreditObligation?.creditsDue ?? 0)
  );
}

function conditionalTagPressure(
  input: AiDecisionInput,
  quote: ModeQuote,
  bid: number,
): number {
  const effect = quote.subroutine.traceSuccessEffect;
  if (effect?.type !== "add_tags_and_lose_credits") return 0;
  const tags =
    effect.tagAmount + quote.outcomeQuote!.trace!.automaticAdditionalTags;
  const remainingTags =
    tags -
    countAvoidableRunnerTags(
      input.playerView.opponent.rig ?? [],
      tags,
      input.playerView.opponent.credits,
      "current",
    );
  if (remainingTags >= 2) return remainingTags * 2;
  if (remainingTags <= 0) return 0;
  const balance = quote.outcomeQuote!.trace!.regularCreditBalance;
  if (typeof balance !== "number")
    throw Error("corp_mode_trace_regular_budget_missing");
  const currentTags = input.playerView.opponent.tags;
  const payoff = input.playerView.own.gripOrHq.some((card) => {
    const operation =
      card.known && card.definitionId
        ? fixedTaggedDamageOperation(card.definitionId)
        : undefined;
    return (
      operation &&
      operation.minimumTags > currentTags &&
      operation.minimumTags <= currentTags + remainingTags &&
      operation.credits <= balance - bid
    );
  });
  // A bounded conditional purpose from a real held payoff, never a promise
  // that the tag survives the intervening Runner actions.
  return payoff ? 4 : 0;
}
