import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { RunnerDrawProjection } from "./action-payload";

export type RunnerInstallationRewardOption = {
  targetCardId: CardInstanceId;
  rewardSourceCardId: CardInstanceId;
  rewardSourceDefinitionId: CardDefinitionId;
  origin: "heap" | "spare_parts";
  amount: number;
  installCost: { clicks: number; credits: number };
  creditsAfterInstall: number;
  clicksAfterInstall: number;
  handCountAfterInstall: number;
  handLimitAfterInstall: number;
  draw: RunnerDrawProjection;
};

export type RunnerInstallationRewardQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  mode: "install_reward_source" | "qualifying_install";
  assumption: "other_optional_rewards_declined";
} & (
  | {
      complete: false;
      reason: "installation_response_required" | "preparation_budget_exhausted";
    }
  | { complete: true; options: RunnerInstallationRewardOption[] }
);
