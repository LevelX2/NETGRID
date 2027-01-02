import { sanitizeCorpVirusRemovals } from "./input-dto/corp-virus-removals";
import { sanitizeReserveRunQuotes } from "./input-dto/reserve-runs";
import { sanitizeShellHardwareQuotes } from "./runner/shell-traders/shell-traders-hardware";
import { deferredNormalAdvanceActions } from "./actions/normal-advance-actions";
import { currentTraceStartFailureQuote } from "./actions/trace-start-failure-facts";
import { currentCorpTraceStartBoostQuote } from "./actions/corp-trace-start-boost-quote";
import {
  type AiPlayerView,
  type CorpAgendaInstallRiskProjection,
  type AiPublicEvent,
  aiVariationKey,
  type AiDecisionInput,
  type AiDifficulty,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { sanitizeCorpRestrictedCreditRouteQuotes } from "./runtime/corp-restricted-credit-quote-input";
import { sanitizeInstalledAgendaScoreQuotes } from "./runner/installed-agenda/installed-agenda-signals";

import { sanitizeHistory, sanitizeEventTail } from "./input-dto/chronicle";
import {
  sanitizePlayerView,
  sanitizeLegalAction,
} from "./input-dto/player-view";

export { AiDecisionChronicle } from "./input-dto/chronicle";
export { sanitizeCorpPunishRouteQuoteSet } from "./input-dto/player-view";

export type BuildAiDecisionInputDtoParams = {
  corpVirusRemovalQuotes?: AiDecisionInput["corpVirusRemovalQuotes"];
  runnerReserveRunQuotes?: AiDecisionInput["runnerReserveRunQuotes"];
  runnerDelayedInstallHardwareQuotes?: AiDecisionInput["runnerDelayedInstallHardwareQuotes"];
  runnerInstalledAgendaScoreQuotes?: AiDecisionInput["runnerInstalledAgendaScoreQuotes"];
  corpRestrictedCreditRouteQuotes?: AiDecisionInput["corpRestrictedCreditRouteQuotes"];
  matchId?: string;
  side: Side;
  playerView: AiPlayerView;
  eventTail: AiPublicEvent[];
  legalActions: LegalAction[];
  difficulty: AiDifficulty;
  decisionId: string;
  actionNumber: number;
  profileId: string;
} & AiVariationSource;

/** The Engine boundary passes the match seed and only its one-way key enters
 * the input. A follow-up position reuses the key of its original input. */
export type AiVariationSource =
  | { seed: string; variationKey?: never }
  | { seed?: never; variationKey: string };

export const AI_DECISION_INPUT_TOP_LEVEL_FIELDS = [
  "matchId",
  "corpRestrictedCreditRouteQuotes",
  "corpVirusRemovalQuotes",
  "runnerInstalledAgendaScoreQuotes",
  "runnerReserveRunQuotes",
  "runnerDelayedInstallHardwareQuotes",
  "side",
  "playerView",
  "eventTail",
  "legalActions",
  "difficulty",
  "variationKey",
  "decisionId",
  "actionNumber",
  "profileId",
] as const;

export function buildAiDecisionInputDto(
  params: BuildAiDecisionInputDtoParams,
  nativeInstalls?: ReadonlyMap<LegalAction, CorpAgendaInstallRiskProjection>,
): AiDecisionInput {
  assertActorSideContract(params);
  const startReactionQuote = currentTraceStartFailureQuote(
    params.playerView,
    params.legalActions,
  );
  const startBoostQuote = currentCorpTraceStartBoostQuote(
    params.playerView,
    params.legalActions,
  );
  const sanitizedPublicEvents = sanitizeHistory(
    params.playerView.publicEvents,
    params.side,
  );
  const corpRestrictedCreditRouteQuotes = params.corpRestrictedCreditRouteQuotes
    ?.length
    ? sanitizeCorpRestrictedCreditRouteQuotes(
        params,
        params.corpRestrictedCreditRouteQuotes,
      )
    : undefined;
  const playerView = sanitizePlayerView(
    params.playerView,
    sanitizedPublicEvents,
    startReactionQuote,
    startBoostQuote,
    nativeInstalls,
  );
  return {
    ...(params.side === "runner" && params.runnerReserveRunQuotes?.length
      ? {
          runnerReserveRunQuotes: sanitizeReserveRunQuotes(
            params,
            params.runnerReserveRunQuotes,
          ),
        }
      : {}),
    ...(params.side === "runner" &&
    params.runnerDelayedInstallHardwareQuotes?.length
      ? {
          runnerDelayedInstallHardwareQuotes: sanitizeShellHardwareQuotes(
            params,
            params.runnerDelayedInstallHardwareQuotes,
          ),
        }
      : {}),
    ...(params.runnerInstalledAgendaScoreQuotes?.length &&
    params.side === "runner"
      ? {
          runnerInstalledAgendaScoreQuotes: sanitizeInstalledAgendaScoreQuotes(
            params,
            params.runnerInstalledAgendaScoreQuotes,
          ),
        }
      : {}),
    ...(params.matchId !== undefined ? { matchId: params.matchId } : {}),
    ...(params.corpVirusRemovalQuotes?.length
      ? {
          corpVirusRemovalQuotes: sanitizeCorpVirusRemovals(
            params,
            params.corpVirusRemovalQuotes,
          ),
        }
      : {}),
    ...(corpRestrictedCreditRouteQuotes
      ? { corpRestrictedCreditRouteQuotes }
      : {}),
    side: params.side,
    playerView,
    eventTail: sanitizeEventTail(
      params.playerView.publicEvents,
      sanitizedPublicEvents,
      params.eventTail,
      params.side,
    ),
    // Both surfaces normally originate from the exact same native offer set.
    // Preserve independent caller-owned copies without parsing every embedded
    // Engine projection a second time. Distinct source sets remain distinct.
    legalActions:
      params.legalActions === params.playerView.legalActions
        ? structuredClone(playerView.legalActions)
        : deferredNormalAdvanceActions(params.legalActions).map(
            sanitizeLegalAction,
          ),
    difficulty: params.difficulty,
    variationKey: params.variationKey ?? aiVariationKey(params.seed),
    decisionId: params.decisionId,
    actionNumber: params.actionNumber,
    profileId: params.profileId,
  };
}

function assertActorSideContract(params: BuildAiDecisionInputDtoParams): void {
  if (params.playerView.side !== params.side) {
    throw new Error("AI input actor side mismatch.");
  }
  const mismatchedAction = [
    ...params.legalActions,
    ...params.playerView.legalActions,
  ].find((action) => action.side !== params.side);
  if (mismatchedAction) {
    throw new Error("AI input LegalAction side mismatch.");
  }
}
