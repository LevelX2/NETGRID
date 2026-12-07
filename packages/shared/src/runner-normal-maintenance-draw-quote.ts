import type {
  CardDefinitionId,
  CardInstanceId,
  RunnerDrawProjection,
} from "./index";

/** Conditional repair preparation, stopping before one optional reward draw.
 * Other optional rewards are declined in this count-only counterfactual. */
export type RunnerNormalMaintenanceDrawQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  mode: "install_reward_source" | "normal_repair";
  assumption: "other_optional_rewards_declined";
} & (
  | {
      complete: false;
      reason: "installation_response_required" | "repair_response_required";
    }
  | {
      complete: true;
      options: Array<{
        targetCardId: CardInstanceId;
        rewardSourceCardId: CardInstanceId;
        rewardSourceDefinitionId: CardDefinitionId;
        amount: number;
        repairCost: { clicks: number; credits: number };
        creditsAfterRepair: number;
        clicksAfterRepair: number;
        handCountAfterPreparation: number;
        handLimitAfterRepair: number;
        draw: RunnerDrawProjection;
      }>;
    }
);
