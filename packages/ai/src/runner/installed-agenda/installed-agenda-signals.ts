import type {
  AiDecisionInput,
  LegalAction,
  RunnerInstalledAgendaScoreQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { RunnerInstalledAgendaScoreSignal } from "./installed-agenda-types";

type ScoreContext = Pick<
  AiDecisionInput,
  "side" | "playerView" | "legalActions"
>;

/** Only instances with a visible, current scoring offer may enter a proof. */
export function sanitizeInstalledAgendaScoreQuotes(
  input: ScoreContext,
  quotes: readonly RunnerInstalledAgendaScoreQuote[],
  offers = input.legalActions.filter(isInstalledScoreOffer),
): RunnerInstalledAgendaScoreQuote[] {
  const byAction = new Map(quotes.map((quote) => [quote.actionId, quote]));
  if (quotes.length !== byAction.size || quotes.length > offers.length)
    throw new Error("invalid_installed_agenda_score_quote_set");
  const rig = new Set(
    input.playerView.own.rig
      ?.filter(
        (card) =>
          card.known && card.definitionId && card.controller === "runner",
      )
      .map((card) => card.instanceId),
  );
  const sources = new Set(
    offers
      .filter((action) => rig.has(action.source))
      .map((action) => action.source),
  );
  return offers.map((action) => {
    const quote = byAction.get(action.actionId);
    if (
      !quote ||
      !runnerInstalledAgendaScoreActionIsCurrent(
        input,
        action,
        quote.sourceCardInstanceId,
      ) ||
      !sources.has(action.source) ||
      quote.stateVersion !== input.playerView.stateVersion ||
      !Number.isSafeInteger(quote.agendaPoints) ||
      quote.agendaPoints < 0 ||
      !Array.isArray(quote.winningSources) ||
      new Set(quote.winningSources).size !== quote.winningSources.length ||
      quote.winningSources.some((id) => !sources.has(id)) ||
      (quote.winningSources.length > 0 &&
        quote.winningSources[0] !== action.source)
    )
      throw invalidInstalledAgendaScore(
        input,
        action,
        "Bind the score quote to the current Runner offer and its distinct visible scoring sources.",
      );
    return {
      actionId: action.actionId,
      sourceCardInstanceId: action.source,
      stateVersion: quote.stateVersion,
      agendaPoints: quote.agendaPoints,
      winningSources: [...quote.winningSources],
    };
  });
}

function isInstalledScoreOffer(action: LegalAction): boolean {
  return action.payload?.cardImplementationScoresSourceAsAgenda === true;
}

export function runnerInstalledAgendaScoreSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerInstalledAgendaScoreSignal[] {
  const offers = input.legalActions.filter(isInstalledScoreOffer);
  if (!offers.length) return [];
  const quotes = sanitizeInstalledAgendaScoreQuotes(
    input,
    input.runnerInstalledAgendaScoreQuotes ?? [],
    offers,
  );
  return quotes.map((quote, index) => {
    if (!installedScoreCandidate(input, candidates, quote))
      throw invalidInstalledAgendaScore(
        input,
        offers[index]!,
        "Bind the candidate to the exact current Runner score action.",
      );
    return {
      sourceCardInstanceId: quote.sourceCardInstanceId,
      actionId: quote.actionId,
      observedAtStateVersion: quote.stateVersion,
      agendaPoints: quote.agendaPoints,
      winningSources: quote.winningSources,
      evidenceCode: "runner_installed_agenda_score_conversion",
    };
  });
}

export function runnerInstalledAgendaScoreActionIsCurrent(
  input: ScoreContext,
  action: LegalAction,
  sourceCardInstanceId: string,
): boolean {
  return (
    input.side === "runner" &&
    action.side === "runner" &&
    action.type === "activated_card_ability" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.source === sourceCardInstanceId &&
    action.abilityRef?.sourceCardInstanceId === sourceCardInstanceId &&
    action.payload?.cardImplementationScoresSourceAsAgenda === true
  );
}

function invalidInstalledAgendaScore(
  input: ScoreContext,
  action: LegalAction,
  removalCondition: string,
): PlanResolutionFailure {
  return new PlanResolutionFailure("invalid_player_view_card_projection", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map(({ type }) => type),
    unresolvedActionIds: [action.actionId],
    owner: "rules_contract",
    removalCondition,
  });
}

/** A second interpretation of the action must not mask its current source. */
export function installedScoreCandidate(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  binding: { actionId: string; sourceCardInstanceId: string },
) {
  return semanticCandidatesByAction(input, candidates)
    .get(binding.actionId)
    ?.find(
      (candidate) =>
        candidate.actorSide === "runner" &&
        candidate.actionType === "activated_card_ability" &&
        candidate.stateVersion === input.playerView.stateVersion &&
        candidate.sourceCardInstanceId === binding.sourceCardInstanceId,
    );
}
