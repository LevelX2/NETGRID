import type { Side } from "./game-types";
import type {
  EngineRandomizedIceInstallSelectionCommand,
  EngineRandomizedTurnPlanSelectionCommand,
  EngineRandomizedTraceBidSelectionCommand,
} from "./randomized-selection";

export type PlayerAction = {
  matchId: string;
  side: Side;
  actionId: string;
  clientKnownStateVersion: number;
  selectedTargets?: Record<string, string>;
  selectedChoices?: Record<string, unknown>;
  idempotencyKey?: string;
};

export type ReplayableEngineAction =
  | PlayerAction
  | EngineRandomizedIceInstallSelectionCommand
  | EngineRandomizedTurnPlanSelectionCommand
  | EngineRandomizedTraceBidSelectionCommand;
