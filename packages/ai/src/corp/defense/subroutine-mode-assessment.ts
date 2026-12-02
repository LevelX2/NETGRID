import type {
  AiDecisionInput,
  ChoiceOption,
  CorpPrintedModeFollowupRoute,
  VisiblePrintedTraceResponse,
} from "@netgrid/shared";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { assessCorpRezOpportunityCost } from "./corp-server-protection-reserve";
import { scoreContinuationClaims } from "./corp-defense-score-reserve";
import {
  assessModeContinuation,
  compareModeContinuations,
  type ModeContinuationAssessment,
} from "./subroutine-mode-path-assessment";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
type ModeDecision = {
  useOverload: boolean;
  evidence: string;
  traceBidCredits?: number;
};

/** Existing Defense owner compares complete, Engine-bound alternatives. No
 * future action, opponent private card or second choice authority is created. */
export function assessCorpPrintedSubroutineModes(
  input: AiDecisionInput,
  normal: ModeQuote,
  overload: ModeQuote,
): ModeDecision {
  const preserve = (evidence: string): ModeDecision => ({
    useOverload: false,
    evidence,
  });
  const ordinary = normal.outcomeQuote?.corpFollowupQuote;
  const peak = overload.outcomeQuote?.corpFollowupQuote;
  if (!ordinary || !peak || !overload.outcomeQuote?.repairCost)
    throw Error("corp_mode_complete_outcome_quote_missing");
  if (ordinary.status !== "known")
    return preserve(
      `corp_subroutine_mode_ordinary_projection_unknown:${ordinary.reason}`,
    );
  if (peak.status !== "known")
    return preserve(
      `corp_subroutine_mode_overload_projection_unknown:${peak.reason}`,
    );
  const before = bestContinuation(input, normal, ordinary.routes);
  if (!before)
    return preserve("corp_subroutine_mode_ordinary_access_projection_unknown");
  const trace = overload.outcomeQuote.trace;
  const frontier = trace?.publicResponseFrontier;
  if (trace && !frontier)
    throw Error("corp_mode_public_trace_response_frontier_missing");
  if (frontier && !frontier.complete)
    return preserve(
      `corp_subroutine_mode_trace_response_unknown:${frontier.unknownReason}`,
    );
  const variants = frontier?.complete
    ? frontier.bids
    : [{ bid: undefined, responses: [undefined] }];
  let selected: { after: ModeContinuationAssessment; bid?: number } | undefined;
  for (const variant of variants) {
    let worst: ModeContinuationAssessment | undefined;
    let unknown = false;
    for (const response of variant.responses) {
      const routes = peak.routes.filter(
        (route) =>
          route.condition.corpBid === variant.bid &&
          route.condition.traceResponseId === response?.responseId,
      );
      if (!routes.length)
        throw Error("corp_mode_response_followup_binding_missing");
      const after = bestContinuation(input, overload, routes, response);
      if (!after || !preservesModeReserves(input, before, after)) {
        unknown = true;
        break;
      }
      if (!worst || compareModeContinuations(after, worst) > 0) worst = after;
    }
    if (unknown || !worst || compareModeContinuations(worst, before) >= 0)
      continue;
    if (!selected || compareModeContinuations(worst, selected.after) < 0)
      selected = {
        after: worst,
        ...(variant.bid !== undefined ? { bid: variant.bid } : {}),
      };
  }
  if (!selected)
    return preserve("corp_subroutine_mode_preserves_operational_source");
  return {
    useOverload: true,
    evidence:
      compareExactProbabilities(
        selected.after.protection.runnerAccessSuccessProbability,
        before.protection.runnerAccessSuccessProbability,
      ) === -1
        ? "corp_subroutine_mode_overload_reduces_current_access"
        : "corp_subroutine_mode_closed_frontier_net_gain",
    ...(selected.bid !== undefined ? { traceBidCredits: selected.bid } : {}),
  };
}

function bestContinuation(
  input: AiDecisionInput,
  quote: ModeQuote,
  routes: CorpPrintedModeFollowupRoute[],
  response?: VisiblePrintedTraceResponse,
): ModeContinuationAssessment | undefined {
  let best: ModeContinuationAssessment | undefined;
  for (const route of routes) {
    const assessment = assessModeContinuation(input, quote, route, response);
    if (!assessment) continue;
    if (
      !best ||
      compareModeContinuations(assessment, best) < 0 ||
      (compareModeContinuations(assessment, best) === 0 &&
        route.regularCreditsAfterRoute > best.route.regularCreditsAfterRoute)
    )
      best = assessment;
  }
  return best;
}

function preservesModeReserves(
  input: AiDecisionInput,
  before: ModeContinuationAssessment,
  after: ModeContinuationAssessment,
): boolean {
  const serverId = input.playerView.run!.attackedServerId;
  const remaining = after.route.regularCreditsAfterRoute;
  const opportunity = assessCorpRezOpportunityCost(
    input,
    {
      targetServerId: serverId,
      before: before.protection,
      after: after.protection,
    },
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
  // The chosen current-run followup is ALREADY paid in remaining. It must not
  // be reserved for a second time. Competing finite-source claims, however,
  // cannot borrow the same consumed counters on a different fort.
  const finiteOpportunity =
    opportunity.claims.length > 0
      ? after.route.reserveClaims.reduce((sum, claim) => sum + claim.amount, 0)
      : 0;
  return (
    opportunity.preservesReserve &&
    remaining >=
      scoreReserve +
        opportunity.requiredCredits +
        finiteOpportunity +
        (input.playerView.own.corpEndTurnCreditObligation?.creditsDue ?? 0)
  );
}
