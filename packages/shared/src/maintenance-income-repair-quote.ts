import type {
  CanonicalCapabilityId,
  CardDefinitionId,
  CardInstanceId,
} from "./identifiers";

/** Current repair and restored unconditional income function. Later activations
 * remain conditional on a fresh Engine offer; this receipt grants no credits. */
export type MaintenanceIncomeRepairQuote = {
  schemaVersion: "maintenance-income-repair-v2";
  side: "corp" | "runner";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetCardInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  currentCost: { clicks: number; credits: number };
  creditsBeforeRepair: number;
  creditsAfterRepair: number;
  actionsAfterRepair: number;
  currentIncomePerAction: number;
  restoredIncome: {
    sourceAbilityId: CanonicalCapabilityId;
    actionCost: 1;
    baseCreditGain: number;
    creditedGain: number;
  };
  futureActivations: "require_fresh_engine_offer";
};
