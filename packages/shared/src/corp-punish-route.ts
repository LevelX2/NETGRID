import type {
  CardInstanceId,
  CanonicalCapabilityId,
  CardDefinitionId,
} from "./identifiers";
import type { TimingPointId } from "./game-types";
import type { LegalAction } from "./legal-actions";
import type { EngineError } from "./engine-results";

export const CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION =
  "corp-punish-route-quote-v2" as const;

export type CorpPunishRouteIncompleteReason =
  | "malformed_route_request"
  | "source_unavailable"
  | "source_zone_unsupported"
  | "source_identity_unknown"
  | "source_capability_missing"
  | "source_capability_unsupported"
  | "source_effects_unsupported"
  | "source_condition_unsatisfied"
  | "head_legal_action_unavailable"
  | "cost_quote_incomplete"
  | "target_quote_incomplete"
  | "response_window_unknown"
  | "trash_prevention_quote_incomplete"
  | "damage_prevention_quote_incomplete"
  | "future_state_transition_unavailable";

export type CorpPunishRouteStepKind =
  | "tag"
  | "trace_tag"
  | "meat_damage"
  | "net_damage"
  | "core_damage"
  | "hardware_trash"
  | "other_punish";

export type CorpPunishRouteStepRequest = {
  stepId: string;
  order: number;
  kind: CorpPunishRouteStepKind;
  sourceCardInstanceId: CardInstanceId;
  sourceCapabilityBindingKind: "card_spec_capability_key";
  sourceCapabilityId: CanonicalCapabilityId;
  /**
   * Exact current head action selected by the caller when multiple legal
   * variants exist. Omitted only when asking the Engine to certify a
   * funding-only minimum horizon or a uniquely identified fixed action.
   */
  currentLegalActionId?: string;
};

/**
 * Caller-selected, ordered route description. The caller owns campaign and
 * route identity; the Engine certifies only state-bound rules facts.
 */
export type CorpPunishRouteQuoteRequest = {
  schemaVersion: typeof CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION;
  matchId: string;
  side: "corp";
  stateVersion: number;
  timingPoint: TimingPointId;
  campaignId: string;
  routeId: string;
  steps: CorpPunishRouteStepRequest[];
};

/**
 * One exact Engine-known source capability in an ordered Corp punish route.
 *
 * Only the current head may carry `currentLegalAction`. Future steps remain
 * source/capability bindings until the Engine reaches and re-quotes them in
 * their actual state.
 */
export type CorpPunishRouteStepQuote = {
  stepId: string;
  order: number;
  kind: CorpPunishRouteStepKind;
  sourceCardInstanceId: CardInstanceId;
  sourceCardDefinitionId: CardDefinitionId;
  sourceCapabilityBindingKind: "card_spec_capability_key";
  sourceCapabilityId: CanonicalCapabilityId;
  clicks: number;
  /** Full cost of this step, including any public operation surcharge. */
  credits: number;
  operationSurcharge?: number;
  agendaPointCost?: number;
  hardwareTrashProjection?: {
    kind: "installed_runner_hardware";
    targetKnowledge: "public_exact";
    eligibleTargetInstanceIds: CardInstanceId[];
    eligibleTargetCount: number;
    excludedSubtype: "cybernetics";
    costKind: "variable_x";
    minimumX: number;
    selectedX: number;
    legalMaximumX: number;
    creditsPerX: number;
    preventionKnowledge: "none_visible";
  };
  currentLegalAction?: LegalAction;
};

export type CorpPunishRouteTagTriggerQuote =
  | {
      kind: "existing_tag";
      status: "satisfied";
      currentRunnerTags: number;
      requiredRunnerTags: number;
    }
  | {
      kind: "direct_tag_step";
      status: "projected";
      currentRunnerTags: number;
      requiredRunnerTags: number;
      sourceStepId: string;
    }
  | {
      kind: "trace_tag_step";
      status: "response_required";
      currentRunnerTags: number;
      requiredRunnerTags: number;
      sourceStepId: string;
      traceLimit: number;
    }
  | {
      kind: "none";
      status: "not_required";
      currentRunnerTags: number;
      requiredRunnerTags: 0;
    }
  | {
      kind: "unknown";
      status: "unknown";
      currentRunnerTags: number;
      requiredRunnerTags: number;
    };

export type CorpPunishRouteTagOutcomeEnvelope = {
  currentRunnerTags: number;
  addedTags: {
    minimum: number;
    maximum: number;
  };
  projectedRunnerTags: {
    minimum: number;
    maximum: number;
  };
};

export type CorpPunishRouteResponsePaymentEnvelope = {
  responseKind: "none" | "runner_optional" | "trace_bid" | "mixed" | "unknown";
  paymentKnowledge: "exact_public" | "bounded_public" | "unknown";
  /** Available for operations and responses, excluding install/rez-only funds. */
  corpCreditsAvailable: number;
  runnerCreditsVisible: number;
  /** Credits spent while resolving responses after action costs are paid. */
  corpResponseCredits: {
    minimum: number;
    maximum: number;
  };
  /** Action credits plus Corp response credits. Fund conservatively to maximum. */
  totalCorpCredits: {
    minimum: number;
    maximum: number;
  };
  runnerResponseCredits: {
    minimum: number;
    maximum: number;
  };
};

export type CorpPunishRouteDamageEnvelope = {
  runnerHandCount: number;
  rawDamage: {
    meat: number;
    net: number;
    core: number;
    total: number;
  };
  effectiveDamage: {
    minimum: number;
    maximum: number;
  };
  visiblePrevention: {
    knowledge: "none_visible" | "exact_public" | "bounded_public" | "unknown";
    maximumPreventableDamage: number;
    creditCost: {
      minimum: number;
      maximum: number;
    };
  };
  visiblePiercing: {
    knowledge: "none_visible" | "exact_public" | "bounded_public" | "unknown";
    maximumBypassedDamage: number;
    creditCost: {
      minimum: number;
      maximum: number;
    };
  };
};

export type CorpPunishRouteNonDamageEnvelope = {
  runnerCreditLoss: {
    knowledge: "exact_public";
    minimum: number;
    maximum: number;
  };
};

export type CorpPunishRouteQuote = {
  schemaVersion: typeof CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION;
  visibility: "private_to_actor";
  matchId: string;
  side: "corp";
  routeId: string;
  /**
   * Stable caller-owned campaign binding echoed by the Engine. The Engine
   * certifies route facts but never invents strategic campaign identity.
   */
  campaignId: string;
  campaignIdOrigin: "request_binding";
  stateVersion: number;
  timingPoint: TimingPointId;
  requestFingerprint: string;
  requestEcho: CorpPunishRouteQuoteRequest;
  complete: boolean;
  incompleteReasons: CorpPunishRouteIncompleteReason[];
  steps: CorpPunishRouteStepQuote[];
  totalClicks: number;
  /** Fixed credits paid by the ordered LegalAction sequence itself. */
  totalActionCredits: number;
  /** Ordered deterministic income before the first Trace bid, never before its source cost. */
  creditFlow?: {
    sourceStepId: string;
    creditGain: number;
    requiredStartingCredits: number;
  };
  tagTrigger: CorpPunishRouteTagTriggerQuote;
  /** Exact bid certified for a trace head, independent of its normal credit cost. */
  traceBid?: { sourceStepId: string; amount: number };
  /** Exact or public-bounded tag delta certified by the Engine route probe. */
  tagOutcomeEnvelope?: CorpPunishRouteTagOutcomeEnvelope;
  responsePaymentEnvelope: CorpPunishRouteResponsePaymentEnvelope;
  damageEnvelope: CorpPunishRouteDamageEnvelope;
  /** Exact public payoff for supported punish effects that do not deal damage. */
  nonDamageEnvelope?: CorpPunishRouteNonDamageEnvelope;
  guarantee:
    | "guaranteed"
    | "conditional_on_runner_response"
    | "not_guaranteed"
    | "unknown";
  responseKnowledge: "public_exact" | "public_bounded" | "unknown";
};

export type CorpPunishRouteQuoteResult =
  | {
      ok: true;
      quote: CorpPunishRouteQuote;
    }
  | {
      ok: false;
      error: EngineError;
    };

/**
 * Corp-only, actor-private transport collection. Each route remains
 * independently complete or fail-closed; one unsupported route never masks or
 * invalidates a sibling route.
 */
export type CorpPunishRouteQuoteSet = {
  schemaVersion: typeof CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION;
  visibility: "private_to_actor";
  side: "corp";
  stateVersion: number;
  timingPoint: TimingPointId;
  complete: boolean;
  incompleteReasons: CorpPunishRouteIncompleteReason[];
  runnerHandCount: number;
  runnerTags: number;
  runnerCreditsVisible: number;
  routes: CorpPunishRouteQuote[];
};
