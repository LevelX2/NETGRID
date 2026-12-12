import type { LegalAction } from "./legal-actions";
import type { PlayerView } from "./index";
import type { RunId } from "./identifiers";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Current, source-bound run ability after its complete payment and effects. */
export type RunnerRunActionQuote = {
  schemaVersion: "runner-run-action-quote-v1";
  visibility: "runner_private";
  actionId: string;
  actionType: LegalAction["type"];
  stateVersion: number;
  timingPoint: LegalAction["timingPoint"];
  runId: RunId;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityKey: string;
  capabilityId: number;
  price: number;
  condition:
    | "after_current_action_costs_and_effects"
    | "after_current_action_costs_and_effects_before_run_continuation";
  /** Transfer resolution precedes movement/access and any forced run-end cleanup. */
  continuation?: "movement" | "forced_jack_out" | "delayed_successful_run";
} & (
  | {
      complete: false;
      reason:
        | "payment_support_choice"
        | "run_spend_limit"
        | "unresolved_transition";
    }
  | {
      complete: true;
      payment: {
        normalCreditsSpent: number;
        hostedCreditsSpent: number;
        badPublicityCreditsSpent: number;
        temporaryRunCreditsSpent: number;
      };
      after: RunnerRunContinuationBoard;
      /** Exact remaining packet for an offered source-consuming break. */
      encounterAfter?: {
        iceInstanceId: string;
        remainingSubroutineIds: string[];
      };
      runAfter: {
        badPublicityCredits: number;
        runnerRunTemporaryCredits?: NonNullable<
          NonNullable<PlayerView["run"]>["runnerRunTemporaryCredits"]
        >;
      };
    }
);
