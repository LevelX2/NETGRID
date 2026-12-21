import type {
  CardInstanceId,
  CardDefinitionId,
  TraceId,
  RunId,
} from "./identifiers";
import type { ServerId } from "./server-ids";
import type {
  TraceRulesProfile,
  Phase,
  TimingPointId,
  Side,
} from "./game-types";
import type { TraceSuccessEffect } from "./card-definitions";

export type TraceCorpPaymentSourceKind =
  | "temporary_trace_credit"
  | "fort_trace_bit_pool"
  | "corp_credits"
  | "corp_trace_bit_pool"
  | "corp_trace_counter_pool";

export type TraceRunnerPaymentSourceKind =
  | "runner_credits"
  | "runner_trace_link_credit";

export type TraceCorpPaymentChoice = {
  bid: number;
  minimumSpecializedAmount: number;
  requiredTraceCounters: number;
};

export type TraceCorpPaymentSourceOffer = {
  kind: Extract<
    TraceCorpPaymentSourceKind,
    "corp_trace_bit_pool" | "corp_trace_counter_pool"
  >;
  maxAmount: number;
  recommendedAmount: number;
};

export type TraceCorpBidPaymentCommitment = {
  side: "corp";
  bid: number;
  canPay: boolean;
  breakdown: Array<{
    kind: TraceCorpPaymentSourceKind;
    amount: number;
    sourceCardInstanceId?: CardInstanceId;
    sourceDefinitionId?: CardDefinitionId;
    serverId?: Exclude<ServerId, "new_remote">;
  }>;
  normalCreditsToPay: number;
  temporaryTraceCreditsToPay: number;
  fortTraceBitPoolToPay: number;
  corpTraceBitsToPay: number;
  corpTraceCountersToPay: number;
};

export type TraceRunnerBidPaymentCommitment = {
  side: "runner";
  purpose: "runner_trace_bid";
  amount: number;
  canPay: boolean;
  breakdown: Array<{
    kind: TraceRunnerPaymentSourceKind;
    amount: number;
    sourceCardInstanceId?: CardInstanceId;
    sourceDefinitionId?: CardDefinitionId;
    publicKind?: "runner_trace_link_bonus_credit";
  }>;
  traceLinkCreditsToPay: number;
  bonusTraceLinkCreditsToPay: number;
  normalCreditsToPay: number;
  sourceDefinitionIds: CardDefinitionId[];
};

export type TraceState = {
  traceId: TraceId;
  /** Present only for a trace initiated by a printed encounter subroutine. */
  sourceRunId?: RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  traceRulesProfile?: TraceRulesProfile;
  subroutineIndex?: number;
  traceLimit: number;
  effectiveTraceLimit?: number;
  corpBidMax?: number;
  rabbitTraceLimitReduction?: number;
  fortTraceBitPoolSourceCardInstanceId?: CardInstanceId;
  fortTraceBitPoolServerId?: Exclude<ServerId, "new_remote">;
  encounterTemporaryTraceCreditSourceIceId?: CardInstanceId;
  encounterTemporaryTraceCreditSourceDefinitionId?: CardDefinitionId;
  /** Sources captured at initiation; each pays or declines exactly once. */
  startBoostSources?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    abilityIndex: number;
    amount: number;
  }>;
  /** Paid strength, retained even after loss of its source. Not a bid-limit increase. */
  baseStrengthBonus?: number;
  /** Bound only while the current pre-payment reaction is offered. */
  startReactionRunId?: RunId;
  /** Paid additive contributions survive source shutdown until this trace ends. */
  startLinkBonuses?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    abilityIndex: number;
    amount: number;
  }>;
  status:
    | "corp_start_reaction"
    | "start_reaction"
    | "corp_bid"
    | "base_link"
    | "runner_bid"
    | "post_bid_link"
    | "trace_success_cancel"
    | "trace_success_program_trash";
  successEffect: TraceSuccessEffect;
  returnPhase?: Phase;
  returnTimingPoint?: TimingPointId;
  returnActiveSide?: Side;
  corpBid?: number;
  bidsRevealed?: boolean;
  traceValue?: number;
  runnerLink?: number;
  baseLinkSourceId?: CardInstanceId;
  baseLinkValue?: number;
  baseLinkDieRoll?: number;
  baseLinkCostPaid?: number;
  traceAvoidRewardUsages?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    timing: "trace_base_link_window" | "trace_post_bid_link_window";
  }>;
  runnerBidPaymentSelection?: {
    /** A post-bid ability binds its source while the same Link payment is allocated. */
    postBidLinkSourceId?: CardInstanceId;
    bid: number;
    sourceCardInstanceIds: CardInstanceId[];
    sourceIndex: number;
    allocations: Array<{
      sourceCardInstanceId: CardInstanceId;
      amount: number;
    }>;
  };
  corpBidPaymentSelection?: {
    bid: number;
  };
  /** Private, transient and authoritative until both Blind bids reveal. */
  corpBidPaymentCommitment?: TraceCorpBidPaymentCommitment;
  /** Private, transient and authoritative until both Blind bids reveal. */
  runnerBidPaymentCommitment?: TraceRunnerBidPaymentCommitment;
  runnerBid?: number;
  runnerStrength?: number;
  postBidLinkSourceIds?: CardInstanceId[];
  postBidLinkBonus?: number;
  successful?: boolean;
  corpTemporaryTraceCredits?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    includedInCorpCreditPool: true;
    usableFor: "unrestricted_during_current_trace";
    returnUnusedAtTraceEnd: true;
  };
};
