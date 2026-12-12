import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { CorpIceRezPaymentSource } from "./corp-ice-rez-payment";
import type {
  VisibleEffectiveIceRunQuote,
  VisibleEffectiveSubroutine,
} from "./ice-quotes";
import type { ServerId } from "./server-ids";
import type { TraceRulesProfile } from "./game-types";

export type VisiblePrintedTraceResponse = {
  responseId: string;
  kind: "zero_payment" | "pay_link" | "trace_start_failure" | "prevent_tag";
  outcome: "success" | "failure";
  corpGeneralCreditsSpent: number;
  runnerGeneralCreditsSpent: number;
  runnerRestrictedCreditsSpent: number;
  runnerCreditsLost: number;
  runnerCreditsGained: number;
  tagsBeforePrevention: number;
  tagsAdded: number;
  consumedPublicSourceIds: CardInstanceId[];
  tappedPublicSourceIds: CardInstanceId[];
  runnerFutureActionsForgone: number;
  remainingCorpGeneralCredits: number;
  remainingRunnerGeneralCredits: number;
  remainingTraceCreditSources: Array<{
    sourceCardInstanceId: CardInstanceId;
    counter: "bit" | "recurring_credit";
    amount: number;
  }>;
};

/** Public responses only. An open hidden/support branch invalidates the whole
 * frontier; a partial set must never look like all available responses. */
export type VisiblePrintedTraceResponseFrontier = {
  schemaVersion: 1;
  profile: TraceRulesProfile;
  corpBidVisibility: "immediate" | "after_both_commit";
} & (
  | {
      complete: true;
      bids: Array<{ bid: number; responses: VisiblePrintedTraceResponse[] }>;
    }
  | {
      complete: false;
      unknownReason:
        | "hidden_runner_support"
        | "additional_trace_response"
        | "unmodeled_tag_prevention"
        | "credit_gain_replacement_choice_required";
      bids: [];
    }
);

export type CorpPrintedModeSourceState = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  rezzed: boolean;
  maintenance: boolean;
  repairCost?: { actions: number; credits: number };
};

export type CorpPrintedModeFollowupEncounter = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  strength: number;
  subtypes: string[];
  rez: "already_rezzed" | "conditional_rez";
  rezPayment?: {
    totalCreditCost: number;
    regularCredits: number;
    restrictedPayments: Array<{
      sourceCardInstanceId: CardInstanceId;
      amount: number;
    }>;
  };
  /** One exclusive choice, conditional on this routine remaining unbroken. */
  mode?: {
    subroutineIndex: number;
    id: string;
    costs: import("./card-definitions").MaintenanceEntryCostDefinition[];
    subroutine: VisibleEffectiveSubroutine;
    sourceMaintenance: boolean;
    repairCost?: { actions: number; credits: number };
  };
  effectiveRunQuote: VisibleEffectiveIceRunQuote;
};

export type CorpPrintedModeFollowupRoute = {
  routeId: string;
  condition: {
    traceResponseId?: string;
    corpBid?: number;
    runnerContinues: true;
    unbrokenSubroutines: true;
  };
  /** Encounter order: outermost remaining ICE first. */
  encounters: CorpPrintedModeFollowupEncounter[];
  regularCreditsAfterRoute: number;
  remainingRestrictedSources: CorpIceRezPaymentSource[];
  /** Finite sources committed by this route, never an additional cash pool. */
  reserveClaims: Array<{
    sourceCardInstanceId: CardInstanceId;
    amount: number;
  }>;
  sourcesBefore: CorpPrintedModeSourceState[];
  sourcesAfter: CorpPrintedModeSourceState[];
  maintenanceSources: Array<{
    instanceId: CardInstanceId;
    repairCost: { actions: number; credits: number };
  }>;
};

/** Corp-actor-only continuation facts. Never stored in the public raw choice.
 * This closed scope certifies conditional fixed rezzes and exclusive fixed
 * non-trace modes (payment, action loss, stop), not future Actions or a promise
 * that the Runner will continue.
 */
export type CorpPrintedModeFollowupQuote = {
  schemaVersion: 1;
  stateVersion: number;
  choiceId: string;
  optionId: string;
  runId: RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  iceOrder: CardInstanceId[];
} & (
  | {
      status: "known";
      scope: "conditional_fixed_rez_and_paystop_modes";
      routes: CorpPrintedModeFollowupRoute[];
    }
  | {
      status: "unknown";
      reason:
        | "current_mode_projection_unavailable"
        | "trace_response_projection_unavailable"
        | "credit_gain_replacement_choice_required"
        | "hidden_runner_support"
        | "rez_projection_unavailable"
        | "rez_lifecycle_projection_required"
        | "source_leave_play_projection_required"
        | "following_mode_projection_unavailable"
        | "runner_payment_projection_unavailable"
        | "route_scope_exceeded";
    }
);

/** Public current-board facts for one exclusive printed mode. No future Action
 * or opponent private zone is represented. Bids quote a regular-credit route;
 * later trace offers still own actual payment and revalidation.
 */
export type VisiblePrintedSubroutineModeOutcomeQuote = {
  /** Added only while constructing the owning Corp actor's PlayerView. */
  corpFollowupQuote?: CorpPrintedModeFollowupQuote;
  sourceMaintenance: boolean;
  /** Actual bounded loss if this mode resolves on the current board. */
  runnerActionsLost?: number;
  repairCost?: { actions: number; credits: number };
  followingIce: Array<{
    instanceId: string;
    definitionId: CardDefinitionId;
    strength: number;
    subtypes: string[];
    effectiveRunQuote: VisibleEffectiveIceRunQuote;
  }>;
  trace?: {
    publicResponseFrontier?: VisiblePrintedTraceResponseFrontier;
    profile: TraceRulesProfile;
    corpBaseStrength: number;
    /** General money after the mode's costs and completed automatic income. */
    regularCreditBalance?: number;
    regularCreditBidLimit?: number;
    /** Automatic mode income is not numeric until its real replacement choice resolves. */
    fundingUnknownReason?: "credit_gain_replacement_choice_required";
    responseKnown: boolean;
    responseUnknownReason?:
      | "hidden_runner_support"
      | "additional_trace_response";
    runnerMaximumStrength?: number;
    guaranteedSuccessBid?: number;
    automaticSuccess: boolean;
    automaticAdditionalTags: number;
  };
};
