import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
export type RunnerDamageFundingResponse = {
  sourceCardInstanceId?: string;
  amount: number;
};
export type RunnerSelfDamageEconomyOutcome = {
  responses: RunnerDamageFundingResponse[];
  flatline: boolean;
  handAfter: number;
  creditsAfter: number;
  creditCost: number;
  creditGain: number;
  damage: number;
  after: RunnerRunContinuationBoard;
};
/** All supported current own-response plans, each certified against every
 * possible damage discard. No future offer IDs or discarded identities. */
export type RunnerSelfDamageEconomyQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: number;
  damageAmount: number;
} & (
  | {
      complete: false;
      reason:
        | "response_required"
        | "projection_budget_exhausted"
        | "nonuniform_resource_outcomes";
    }
  | { complete: true; outcomes: RunnerSelfDamageEconomyOutcome[] }
);
