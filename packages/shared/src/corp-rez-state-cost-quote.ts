import type { CardInstanceId, RunId, ServerId, VisibleCard } from "./index";

/** Corp-private conditional board, with payment authority retained by the
 * separate current ICE payment quote. No future run or response is promised. */
export type CorpRezStateCostQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  runId: RunId;
  sourceCardInstanceId: CardInstanceId;
  donorIceInstanceId: CardInstanceId;
  targetIceInstanceId: CardInstanceId;
  scope: "after_state_costs_and_target_rez_before_credit_payment_and_responses";
} & (
  | {
      complete: false;
      reason:
        | "post_rez_projection_unavailable"
        | "unproven_runner_visibility"
        | "unresolved_automatic_credit_gain";
    }
  | {
      complete: true;
      servers: Array<{
        id: Exclude<ServerId, "new_remote">;
        ice: VisibleCard[];
        root: VisibleCard[];
      }>;
      runnerRig: VisibleCard[];
    }
);
