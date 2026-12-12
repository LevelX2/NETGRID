import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { RunnerDrawProjection } from "./action-payload";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
import type { RunnerPostPassDerezPreparationFacts } from "./runner-post-pass-derez-quote";
export type RunnerMaintenanceFundingOption = {
  /** Version of the isolated fact frame, never a future action authorization. */
  boardStateVersion: number;
  targetCardId: string;
  repairTargetIds: string[];
  fundingSourceCredits: number;
  repairCost: { clicks: number; credits: number; poolCredits: number };
  prepared: RunnerRunContinuationBoard;
  clicksAfterPreparation: number;
  derez?:
    | {
        complete: false;
        reason: "additional_preparation_costs" | "unresolved_preparation";
      }
    | {
        complete: true;
        facts: Omit<RunnerPostPassDerezPreparationFacts, "prepared">;
      };
};

export type RunnerMaintenanceDiscountOption = {
  boardStateVersion: number;
  repairTargetIds: string[];
  /** Liquid credits saved by the native repair prefix, before setup expense. */
  creditsSaved: number;
  repairCost: { clicks: number; credits: number; poolCredits: number };
  prepared: RunnerRunContinuationBoard;
  clicksAfterPreparation: number;
};

/** Bounded paid repair prefixes; reward options stop before one optional draw.
 * Other optional rewards are declined in the declared reward counterfactual. */
export type RunnerNormalMaintenancePreparationQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  mode:
    | "install_reward_source"
    | "install_funding_source"
    | "install_discount_source"
    | "normal_repair";
  assumption: "other_optional_rewards_declined";
} & (
  | {
      complete: false;
      reason:
        | "installation_response_required"
        | "repair_response_required"
        | "preparation_budget_exhausted";
    }
  | {
      complete: true;
      fundingOptions: RunnerMaintenanceFundingOption[];
      /** Present for a normal-maintenance discount source, not a funding pool. */
      discountOptions?: RunnerMaintenanceDiscountOption[];
      options: Array<{
        targetCardId: CardInstanceId;
        rewardSourceCardId: CardInstanceId;
        rewardSourceDefinitionId: CardDefinitionId;
        amount: number;
        repairCost: { clicks: number; credits: number };
        fundingSourceCredits: number;
        creditsAfterRepair: number;
        clicksAfterRepair: number;
        handCountAfterPreparation: number;
        handLimitAfterRepair: number;
        draw: RunnerDrawProjection;
      }>;
    }
);
