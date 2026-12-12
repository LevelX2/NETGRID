import { sanitizeReserveRunQuotes } from "./input-dto/reserve-runs";
import { sanitizeShellHardwareQuotes } from "./runner/shell-traders/shell-traders-hardware";
import { deferredNormalAdvanceActions } from "./actions/normal-advance-actions";
import { currentTraceStartFailureQuote } from "./actions/trace-start-failure-facts";
import { currentCorpTraceStartBoostQuote } from "./actions/corp-trace-start-boost-quote";
import {
  type AiDecisionInput,
  type AiDifficulty,
  type LegalAction,
  type PlayerView,
  type PublicGameEvent,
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
  runnerReserveRunQuotes?: AiDecisionInput["runnerReserveRunQuotes"];
  runnerDelayedInstallHardwareQuotes?: AiDecisionInput["runnerDelayedInstallHardwareQuotes"];
  runnerInstalledAgendaScoreQuotes?: AiDecisionInput["runnerInstalledAgendaScoreQuotes"];
  corpRestrictedCreditRouteQuotes?: AiDecisionInput["corpRestrictedCreditRouteQuotes"];
  matchId?: string;
  side: Side;
  playerView: PlayerView;
  eventTail: PublicGameEvent[];
  legalActions: LegalAction[];
  difficulty: AiDifficulty;
  seed: string;
  decisionId: string;
  actionNumber: number;
  profileId: string;
};

export const AI_DECISION_INPUT_TOP_LEVEL_FIELDS = [
  "matchId",
  "corpRestrictedCreditRouteQuotes",
  "runnerInstalledAgendaScoreQuotes",
  "runnerReserveRunQuotes",
  "runnerDelayedInstallHardwareQuotes",
  "side",
  "playerView",
  "eventTail",
  "legalActions",
  "difficulty",
  "seed",
  "decisionId",
  "actionNumber",
  "profileId",
] as const;

export function buildAiDecisionInputDto(
  params: BuildAiDecisionInputDtoParams,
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
    seed: params.seed,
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
