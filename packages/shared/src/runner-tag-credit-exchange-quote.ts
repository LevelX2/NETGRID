import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
export type RunnerTagCreditExchangeOutcome = {
  receivedTags: number;
  gainedCredits: number;
  creditsAfter: number;
  tagsAfter: number;
  handAfter: number;
  damage: number;
  flatline: boolean;
};
export type RunnerTagCreditExchangeBudget = { creditsBefore: number } & (
  | {
      complete: false;
      reason:
        | "tag_response_required"
        | "damage_response_required"
        | "damage_quote_budget_exhausted";
    }
  | { complete: true; outcomes: RunnerTagCreditExchangeOutcome[] }
);
/** Actor-private conditional receipt. New tag responses and damage replacements
 * remain explicit boundaries; future income never becomes installation money. */
export type RunnerTagCreditExchangeQuote = {
  schemaVersion: 1;
  visibility: "runner_private";
  context:
    | "after_install_before_first_success"
    | "current_successful_run_exchange"
    | "before_current_run_first_success";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: number;
  tagAmount: number;
  creditAmount: number;
  eligible: boolean;
  choice?: { choiceId: string; optionId: string };
} & (
  | { complete: false; reason: "source_response_required" }
  | {
      complete: true;
      after: RunnerRunContinuationBoard;
      handCountAfterSourceCosts: number;
      budgets: RunnerTagCreditExchangeBudget[];
    }
);
