import type { LegalAction } from "./legal-actions";
import type { RunId, CanonicalCapabilityId } from "./identifiers";

/** Current-board, current Runner budget only. Neither future fort entry nor
 * unresolved access effects/choices or HQ safety are certified. Corp-private. */
export type CorpRootAccessRemovalBudget =
  | { complete: false; reason: "unresolved_access_effects" }
  | {
      complete: true;
      creditCost: number;
      affordable: boolean;
      alternativeTrash: boolean;
    };

export type CorpRootToHqQuote = {
  schemaVersion: "corp-root-to-hq-quote-v1";
  visibility: "corp_private";
  scope: "current_board_and_runner_budget_before_access_effects";
  context: "resolve" | "install" | "rez" | "repair";
  actionId: string;
  actionType: LegalAction["type"];
  stateVersion: number;
  runId: RunId | null;
  choiceId: string | null;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: CanonicalCapabilityId;
  targetServerId: string;
  sourceRezzed: boolean;
  sourceInMaintenance: boolean;
  rootOrder: string[];
  iceOrder: string[];
  currentCost: { clicks: number; credits: number };
  activationCredits: number;
} & (
  | {
      complete: false;
      reason:
        | "unproven_runner_visibility"
        | "unsupported_preparation_costs"
        | "preparation_continuation_required"
        | "no_matching_preparation_window";
    }
  | {
      complete: true;
      remainingRezCredits: number;
      activationFundedAfterPreparation: boolean;
      targets: {
        cardInstanceId: string;
        definitionId: number;
        removal: CorpRootAccessRemovalBudget;
      }[];
    }
);
