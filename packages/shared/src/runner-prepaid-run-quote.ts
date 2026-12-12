import type {
  CanonicalCapabilityId,
  CardDefinitionId,
  CardInstanceId,
} from "./identifiers";
import type { ServerId } from "./server-ids";

/** Current Engine receipt for an atomic source shutdown, income and run route.
 * The remaining normal-credit value is a guaranteed lower bound: optional
 * payment support or recurring-credit spending can preserve more cash. */
export type RunnerPrepaidRunQuote = {
  schemaVersion: "runner-prepaid-run-quote-v1";
  stage: "activation" | "run_payment_continuation";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceAbilityId: CanonicalCapabilityId;
  targetServerId: Exclude<ServerId, "new_remote">;
  activationCost: { clicks: number; credits: number };
  maintenanceSourceCardId: CardInstanceId;
  creditsBeforeActivation: number;
  baseCreditGain: number;
  creditedGain: number;
  creditsAfterGain: number;
  runStartCreditCost: number;
  runStartAvailableWithoutSupport: number;
  runStartTaxSourceDefinitionIds: CardDefinitionId[];
  runStartCreditLoss: number;
  runStartLossSourceDefinitionIds: CardDefinitionId[];
  guaranteedNormalCreditsAfterStart: number;
};
export type RunnerPrepaidRunRoute = Omit<
  RunnerPrepaidRunQuote,
  "actionId" | "sourceAbilityId"
>;
