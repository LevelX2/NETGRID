import type {
  RunId,
  TraceId,
  CardInstanceId,
  CardDefinitionId,
} from "./identifiers";
import type { TraceSuccessEffect } from "./card-definitions";
import type { TraceRulesProfile } from "./game-types";
import type {
  TraceState,
  TraceCorpPaymentSourceKind,
  TraceRunnerPaymentSourceKind,
} from "./trace-state";

export type VisibleTraceStartReactionQuote = {
  schemaVersion: "trace-start-reaction-v1";
  stateVersion: number;
  runId: RunId | null;
  traceId: TraceId;
  traceSourceCardInstanceId: CardInstanceId;
  traceSourceDefinitionId: CardDefinitionId;
  sourceSubroutineIndex: number | null;
  actionId: string;
  choiceId: string;
  beforeBothPayments: true;
  successOutcome:
    | { complete: false; reason: "response_required" }
    | { complete: true; allOutcomesFlatline: boolean };
  /** Actor-private full source-cost projections of current offered link payments. */
  linkPayments:
    | {
        complete: false;
        reason: "projection_budget_exhausted" | "source_response_required";
      }
    | {
        complete: true;
        options: Array<{
          optionIds: string[];
          linkBonus: number;
          after: import("./runner-run-continuation-board").RunnerRunContinuationBoard;
        }>;
      };
  paidLinkBonus: number;
  automaticSuccess: boolean;
  /** Exact public fixed effect; all other payoffs deliberately remain open. */
  successExposure:
    | { kind: "net_damage"; amount: number }
    | { kind: "tags"; amount: number }
    | { kind: "not_evaluated" };
  options: Array<
    {
      optionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      abilityIndex: number;
      creditCost: 0;
    } & (
      | { kind: "final_failure"; trashSource: true }
      | { kind: "link_bonus"; enterMaintenance: true; amount: number }
    )
  >;
};

export type VisibleTraceState = {
  /** Runner-private comparison after the same forced run ending. */
  runnerExitBidQuote?: {
    stateVersion: number;
    traceId: TraceId;
    runId: RunId;
    actionId: string;
    choiceId: string;
    takeTagOptionId: string;
    avoidTagOptionId: string;
    cleanupClicks: number;
    creditSavings: number;
  };
  startBoostQuote?: {
    stateVersion: number;
    actionId: string;
    choiceId: string;
    traceId: TraceId;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    baseBefore: number;
    baseAfter: number;
    sequence:
      | { complete: false; reason: "source_cost_response_required" }
      | {
          complete: true;
          baseAfterAllBoosts: number;
          baseAfterRemainingBoosts: number;
          remainingSources: Array<{
            sourceCardInstanceId: CardInstanceId;
            sourceDefinitionId: CardDefinitionId;
            amount: number;
          }>;
        };
    automaticSuccess: boolean;
    successEffect: TraceSuccessEffect;
    maximumVisibleRunnerStrength?: number;
  };
  startReactionQuote?: VisibleTraceStartReactionQuote;
  traceId: TraceId;
  sourceRunId?: RunId;
  sourceCardInstanceId?: CardInstanceId;
  sourceSubroutineIndex?: number;
  /** Public Engine fact. The bounded-loss case guarantees success, while the
   * final loss is still clamped to the Runner's cash after payments. */
  bidEffect?:
    | "automatic_success_fixed_effect"
    | "automatic_success_bounded_credit_loss"
    | "zero_corp_bid_guaranteed_fixed_effect";
  sourceDefinitionId: CardDefinitionId;
  profile: TraceRulesProfile;
  phase: TraceState["status"];
  printedTrace: number;
  baseStrengthBonus?: number;
  effectiveTraceLimit: number;
  corpBidMax?: number;
  bidsRevealed: boolean;
  corpBidCommitted: boolean;
  runnerBidCommitted: boolean;
  /** Corp-only current choice whose fixed run lock defeats every visible response. */
  currentRunLockBidQuote?: {
    runId: RunId;
    stateVersion: number;
    actionId: string;
    choiceId: string;
    optionId: string;
    amount: number;
  };
  /** Aggregate capacity derived only from information visible to this viewer. */
  visibleOpponentBidCapacity: number;
  ownCommittedPayment?: {
    amount: number;
    sources: Array<{
      kind: TraceCorpPaymentSourceKind | TraceRunnerPaymentSourceKind;
      amount: number;
      sourceCardInstanceId?: CardInstanceId;
      sourceDefinitionId?: CardDefinitionId;
    }>;
  };
  corpBid?: number;
  corpStrength?: number;
  runnerLink?: number;
  runnerBid?: number;
  runnerStrength?: number;
  postRevealLinkBonus?: number;
  successful?: boolean;
};
