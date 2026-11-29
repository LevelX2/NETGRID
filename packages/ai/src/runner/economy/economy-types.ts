import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import type { InstalledMemorySurplusQuote } from "./installed-memory-surplus";
export type RunnerInstalledCardLiquidationChoiceSignal = {
  conversionId: string;
  sourceResourceInstanceId: string;
  sourceResourceDefinitionId: number;
  actionId: string;
  choiceId: string;
  sourceStateVersion: number;
  selectedOptionId: string;
  selectedCardInstanceId?: string;
  disposition:
    | "liquidate_proven_expendable"
    | "decline_nonpositive_conversion"
    | "decline_unproven_expendability";
  quote: Readonly<{
    gainCredits: number;
    retainedCardValue: number;
    netLiquidationValue: number;
    expendability: "proven_redundant" | "unproven";
    memoryCapacity?: InstalledMemorySurplusQuote;
  }>;
  priorityClass: "P4";
  value: number;
  evidenceCodes: string[];
};

export type EconomyState =
  | { kind: "economy"; need: RunnerFundingNeedSignal }
  | { kind: "restore_income"; signal: RunnerMaintenanceIncomeRepairSignal }
  | {
      kind: "installed_card_liquidation_choice";
      signal: RunnerInstalledCardLiquidationChoiceSignal;
    };

export type RunnerMaintenanceIncomeRepairSignal = {
  actionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  stateVersion: number;
  status: "restore_income" | "deferred";
  value: number;
  evidenceCode: string;
};
