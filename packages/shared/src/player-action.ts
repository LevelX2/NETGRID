import type { Side } from "./game-types";
import type { LegalAction } from "./legal-actions";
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

/** References from the actor's offer before any card changes zones. */
export type ActorActionReferences = Pick<
  LegalAction, "source" | "choiceRequirements" | "executionParameters" | "payload"
> & Pick<PlayerAction, "selectedChoices" | "selectedTargets">;

export type ReplayableEngineAction =
  | PlayerAction
  | EngineRandomizedIceInstallSelectionCommand
  | EngineRandomizedTurnPlanSelectionCommand
  | EngineRandomizedTraceBidSelectionCommand;
