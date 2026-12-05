import type { CardInstanceId, LegalAction, PlayerView, RunId } from "./index";

/** Fresh Engine board facts, without future actions, run receipts or access. */
export type RunnerPostPassDerezBoard = {
  own: Pick<
    PlayerView["own"],
    | "credits"
    | "rig"
    | "memoryUsed"
    | "memoryLimit"
    | "maxHandSize"
    | "freeNetOrCoreDamagePreventionRemaining"
    | "runnerTraceSupportQuote"
  >;
  corpCredits: number;
  servers: PlayerView["servers"];
};
export type RunnerPostPassDerezOutcome = {
  targetIceId: CardInstanceId;
  targetServerId: string;
  targetIceIndex: number;
} & (
  | { complete: false; reason: "unfunded_activation" | "unresolved_transition" }
  | { complete: true; after: RunnerPostPassDerezBoard }
);
export type RunnerPostPassDerezQuote = {
  schemaVersion: "runner-post-pass-derez-v1";
  visibility: "runner_private";
  context: "current_post_pass" | "prepare_install" | "prepare_repair";
  condition:
    | "after_current_source_cost_and_derez"
    | "same_prepared_board_after_conditional_full_break_and_source_cost";
  actionId: string;
  actionType: LegalAction["type"];
  stateVersion: number;
  timingPoint: LegalAction["timingPoint"];
  runId: RunId | null;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: number;
  capabilityKey: string;
  capabilityId: number;
  cost:
    | { kind: "credit"; amount: number; enterMaintenance: true }
    | { kind: "trash_source" };
} & (
  | {
      complete: false;
      reason: "additional_preparation_costs" | "unresolved_preparation";
    }
  | {
      complete: true;
      prepared: RunnerPostPassDerezBoard;
      outcomes: RunnerPostPassDerezOutcome[];
    }
);
