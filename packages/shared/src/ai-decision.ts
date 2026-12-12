import type {
  RunnerReserveRunQuote,
  RunnerDelayedInstallHardwareQuote,
  RunnerInstalledAgendaScoreQuote,
} from "./runner-action-quotes";
import type { CorpRestrictedCreditRouteQuote } from "./corp-restricted-credit-route";
import type { Side } from "./game-types";
import type { PlayerView } from "./player-view";
import type { PublicGameEvent } from "./events";
import type { LegalAction } from "./legal-actions";
import type { AiDifficulty } from "./game-setup";
import type { AiDecisionDebug } from "./ai-decision-debug";
import type { PlayerAction } from "./player-action";
import type {
  EngineRandomizedIceInstallSelectionCommand,
  EngineRandomizedTurnPlanSelectionCommand,
  EngineRandomizedTraceBidSelectionCommand,
} from "./randomized-selection";

export type AiDecisionInput = {
  runnerReserveRunQuotes?: RunnerReserveRunQuote[];
  runnerDelayedInstallHardwareQuotes?: RunnerDelayedInstallHardwareQuote[];
  /** Actor-private, current Engine funding facts; never future action authority. */
  corpRestrictedCreditRouteQuotes?: CorpRestrictedCreditRouteQuote[];
  runnerInstalledAgendaScoreQuotes?: RunnerInstalledAgendaScoreQuote[];
  /** Actor-private match binding used only for Engine-certified commands. */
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
