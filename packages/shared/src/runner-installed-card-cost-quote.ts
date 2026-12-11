import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

export type RunnerInstalledCardCostQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  targetCardInstanceId: string;
  targetDefinitionId: number;
  assumption: "after_printed_and_installed_card_costs_before_effects";
} & (
  | { complete: false; reason: "payment_support_required" | "unresolved_cost" }
  | {
      complete: true;
      normalCreditsSpent: number;
      before: RunnerRunContinuationBoard;
      after: RunnerRunContinuationBoard;
    }
);
