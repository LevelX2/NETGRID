import type {
  RunnerReserveRunQuote,
  RunnerDelayedInstallHardwareQuote,
  RunnerInstalledAgendaScoreQuote,
} from "./runner-action-quotes";
import type { CorpRestrictedCreditRouteQuote } from "./corp-restricted-credit-route";
import type { Side } from "./game-types";
import type { PlayerView } from "./player-view";
import type { AiPublicEvent } from "./events";
import type { LegalAction } from "./legal-actions";
import type { AiDifficulty } from "./game-setup";
import type { AiDecisionDebug } from "./ai-decision-debug";
import type { PlayerAction } from "./player-action";
import type {
  EngineRandomizedIceInstallSelectionCommand,
  EngineRandomizedTurnPlanSelectionCommand,
  EngineRandomizedTraceBidSelectionCommand,
} from "./randomized-selection";

/** The actor's view with the events the planner may read. */
export type AiPlayerView = Omit<PlayerView, "publicEvents"> & {
  publicEvents: AiPublicEvent[];
};

/** Actor-private. Only the first command belongs to this decision. */
export type CorpVirusRemovalQuote = {
  stateVersion: number;
  actionId: string;
  sourceId: string;
  abilityId: number;
  activationCost: number;
  removals: number;
  fundingClicks: number;
  grossAfter: number;
  effect:
    | { kind: "draw"; counterType: string; initialCount: number }
    | { kind: "score"; serverId: string; agendaId: string; wins: boolean };
};

export type AiDecisionInput = {
  corpVirusRemovalQuotes?: CorpVirusRemovalQuote[];
  runnerReserveRunQuotes?: RunnerReserveRunQuote[];
  runnerDelayedInstallHardwareQuotes?: RunnerDelayedInstallHardwareQuote[];
  /** Actor-private, current Engine funding facts; never future action authority. */
  corpRestrictedCreditRouteQuotes?: CorpRestrictedCreditRouteQuote[];
  runnerInstalledAgendaScoreQuotes?: RunnerInstalledAgendaScoreQuote[];
  /** Actor-private match binding used only for Engine-certified commands. */
  matchId?: string;
  side: Side;
  playerView: AiPlayerView;
  eventTail: AiPublicEvent[];
  legalActions: LegalAction[];
  difficulty: AiDifficulty;
  /** Stable key for memory and pseudo-random variation. It is derived one-way
   * from the match seed; the seed itself would reveal every shuffle. */
  variationKey: string;
  decisionId: string;
  actionNumber: number;
  profileId: string;
};

type AiDecisionBase = {
  reasonCode: string;
  explanation: string;
  consideredActionIds: string[];
  fallbackUsed: boolean;
  confidence?: number;
  evidence?: string[];
  decisionDebug?: AiDecisionDebug;
  timeoutUsed?: boolean;
  profileId?: string;
  difficulty?: AiDifficulty;
  reason?: string;
};

export type AiDecision = AiDecisionBase &
  (
    | {
        selectionKind?: "direct";
        actionId: string;
        selectedChoices?: PlayerAction["selectedChoices"];
        engineCommand?: never;
      }
    | {
        selectionKind: "engine_randomized_ice_install_selection";
        engineCommand: EngineRandomizedIceInstallSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
    | {
        selectionKind: "engine_randomized_turn_plan_selection";
        engineCommand: EngineRandomizedTurnPlanSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
    | {
        selectionKind: "engine_randomized_trace_bid_selection";
        engineCommand: EngineRandomizedTraceBidSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
  );
