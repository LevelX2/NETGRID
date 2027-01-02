import type { PublicChroniclePart } from "./chronicle-sequence";
import type { AccessRigTrashOrigin, EventVisibilityClass, TraceHardwareOrigin } from "./event-windows";
import type { Side, CounterType, DamageType, Winner } from "./game-types";
import type {
  CardInstanceId,
  PublicInstallationRef,
  CardDefinitionId,
  RunId,
  TraceId,
  RunnerPaymentWindowId,
  MatchEventId,
  StateHash,
} from "./identifiers";
import type { SubroutineType } from "./card-definitions";
import type { RandomPurposeCode } from "./random-purpose";
import type { RestrictedActionFamily } from "./turn-state";
import type { ServerId } from "./server-ids";
import type {
  AccessProgress,
  PublicNextApproachRezDiscountChange,
} from "./run-state";

/** Public counters include fort-bound markers that are not card counters. */
export type PublicCounterType = CounterType | "pox" | "fait";

export type PublicStackInspectionFacts =
  | { phase: "opened"; lookedCount: number }
  | { phase: "empty"; lookedCount: number }
  | { phase: "selected"; lookedCount: number; foundDefinitionIds: CardDefinitionId[]; paidCredits: number; remainderCount: number; remainder: "shuffled" | "ordering" | "bottom" }
  | { phase: "ordered"; remainderCount: number };

export type PublicStackInspectionResult = {
  originStateVersion: number;
  startId: number;
  sourceDefinitionId: CardDefinitionId;
  facts: PublicStackInspectionFacts;
};

export type ResolvedGameEffectKind =
  | "look_top_stack_take_matching"
  | "prohibit_server_run"
  | "required_install_run_pending"
  | "start_run"
  | "gain_credits"
  | "add_bad_publicity"
  | "remove_bad_publicity"
  | "draw_cards"
  | "discard_cards"
  | "lose_credits"
  | "rez_card"
  | "score_agenda"
  | "prevent_scored_agenda_bonus"
  | "runner_stack_recall"
  | "prevent_runner_ice_trash"
  | "corp_hq_install_sequence"
  | "prohibit_installed_runner_trash"
  | "return_installed_hardware_instead_of_trash"
  | "steal_agenda"
  | "trash_card"
  | "purge_counters"
  | "counter_change"
  | "icebreaker_strength_change"
  | "ice_strength_copy"
  | "run_unbroken_subroutine_damage"
  | "corp_root_departure"
  | "fort_trash_damage"
  | "runner_strength_bound_bypass"
  | "runner_breaker_stealth_drain"
  | "runner_strength_bound_ice_trash"
  | "runner_run_ice_rez_lock"
  | "matched_hand_discard"
  | "negotiated_exchange"
  | "lose_actions"
  | "gain_actions"
  | "offer_restricted_action"
  | "private_look_started"
  | "add_tags"
  | "tag_prevention"
  | "remove_tags"
  | "bad_publicity"
  | "damage"
  | "damage_pending"
  | "ordered_runner_program_host"
  | "add_hosted_credits"
  | "take_hosted_credits"
  | "trash_source_when_empty"
  | "trash_source"
  | "pay_credits_or_lose_game"
  | "bypass_ice"
  | "prevent_ice_subroutine"
  | "resolve_subroutine";

/** Public turn-start roll provenance, from the actual native root cursor (not a card instance or choice ID). */
export type PublicTurnStartTagRollBinding = {
  originStateVersion: number;
  sourceDefinitionId: CardDefinitionId;
  turnSerial: number;
  sourceOrdinal: number;
  runAttempts: number;
  dieFaces: number;
  tagOn: number;
};

export function sameTurnStartTagRollBinding(
  a: PublicTurnStartTagRollBinding | undefined,
  b: PublicTurnStartTagRollBinding | undefined,
): boolean {
  return !!a && !!b &&
    a.originStateVersion === b.originStateVersion &&
    a.sourceDefinitionId === b.sourceDefinitionId && a.turnSerial === b.turnSerial &&
    a.sourceOrdinal === b.sourceOrdinal && a.runAttempts === b.runAttempts &&
    a.dieFaces === b.dieFaces && a.tagOn === b.tagOn;
}

export type PublicTurnStartTagRollDecision = PublicTurnStartTagRollBinding & (
  | { decision: "decline" }
  | { decision: "use"; pending: false }
  | { decision: "use"; pending: true; rolls: number[] }
);

/** Actual tag receipt while an independent tag-triggered damage/reward still suspends the roll's caller. */
export type PublicTurnStartTagRollReceived = PublicTurnStartTagRollBinding & {
  rolls: number[];
  receivedTags: number;
};

export type ResolvedGameEffect<Id extends string | number = string> = {
  effectId: Id;
  /** Produced during the next turn's opening within the same action. */
  atTurnStart?: true;
  /** A replacement still holds these cards for a private selection. */
  awaitingCorpDrawChoice?: true;
  kind: ResolvedGameEffectKind;
  visibility: EventVisibilityClass;
  side?: Side;
  amount?: number;
  runnerRecallInstalledTrashed?: number;
  runnerRecallInstalledNotTrashed?: number;
  /** Public points used to calculate this specific gain, before any subsequent point payment. */
  lastCorpScoredPoints?: number;
  /** Number of runs that funded this public turn-end credit receipt. */
  runCount?: number;
  /** Counts at payout, independent of other sources resolving in the same action. */
  rezzedIcePayout?: { iceCount: number; sourceCount: number };
  /** Current matching resources at an AP encounter or Ambush access. */
  crewResourceCount?: number;
  reason?: string;
  counterType?: PublicCounterType;
  removedCounterAmount?: number;
  advancementCounterCount?: number;
  remainingCounters?: number;
  /** Actual delayed-install outcome on an automatic Runner turn-start counter receipt. */
  delayedInstallChoiceOpened?: boolean;
  delayedInstallInstalledTarget?: boolean;
  delayedInstallRemovedFromGame?: boolean;
  delayedInstallNormalCreditCostWaived?: boolean;
  installAgendaPointCost?: number;
  agendaPointCostPaid?: number;
  addedCounterAmount?: number;
  counterMutation?: PublicCounterMutation;
  /** Actual successful-run virus receipt for this transition (historic field name). */
  fortVirusCounter?: {
    pending: number;
    prevented: number;
    creditsPaid: number;
    chargesSpent: number;
    /** Installed ICE location even when all assigned counters are pending or prevented. */
    targetScope?: Extract<PublicCounterMutationScope, { kind: "installed_corp_card" }>;
  };
  /** Public recipient of a continuous strength contribution change. */
  targetCardInstanceId?: CardInstanceId;
  /** Identity of the counter recipient, only when publicly known. */
  targetCardDefinitionId?: CardDefinitionId;
  /** Authorized player projection only: the exact hand card selected by a forced turn-start reveal. Never in the public journal effect. */
  knownForcedGripCardDefinitionId?: CardDefinitionId;
  /** Public intended recipient before a counter placement was redirected. */
  redirectedCounterFromDefinitionId?: CardDefinitionId;
  /** Ordered tag offer, automatic shield, or actual one-shot grant/consumption. */
  tagPrevention?:
    | { kind: "runner_choice" }
    | { kind: "corp_choice"; shieldDefinitionId: CardDefinitionId; price: number }
    | { kind: "automatic"; shieldDefinitionId: CardDefinitionId }
    | { kind: "one_shot_granted"; grantId: string; remaining: number }
    | {
        kind: "one_shot_consumed";
        grantId: string;
        shieldDefinitionId: CardDefinitionId;
        remaining: number;
      };
  tagsAdded?: number;
  runnerTagsAfter?: number;
  redactedKind?: string;
  subroutineIndex?: number;
  subroutineType?: SubroutineType;
  /** Public one-based position; never the hidden target instance identity. */
  icePosition?: number;
  bypassScheduled?: boolean;
  /** Printed Trace N of the resolved subroutine, before profile-specific bids. */
  traceLimit?: number;
  dieRoll?: number;
  dieSize?: number;
  dieRolls?: string;
  randomPurpose?: RandomPurposeCode;
  randomCounterAfter?: number;
  randomDamageApplied?: boolean;
  randomEffectOutcome?: string;
  restrictedActionFamily?: RestrictedActionFamily;
  /** Bound only on the actual optional turn-start roll terminal receipt. */
  turnStartTagRoll?: PublicTurnStartTagRollBinding;
  runAttemptsLastTurn?: number;
  badPublicityAdded?: number;
  corpBadPublicityAfter?: number;
  permanentActionGain?: boolean;
  sourceTrashed?: boolean;
  runnerClicksAfter?: number;
  runnerForgoneActionOrdinal?: number;
  damageCannotBePrevented?: boolean;
  damageType?: DamageType;
  cardsTrashed?: number;
  markerOrdinal?: number;
  markerSourceDefinitionId?: CardDefinitionId;
  markerOutcome?: "suffered" | "prevented" | "ignored";
  coreDamageAfter?: number;
  runnerGripBefore?: number;
  runnerGripAfter?: number;
  runnerMaxHandSizeAfter?: number;
  flatline?: boolean;
  endedRun?: boolean;
  paidCredits?: number;
  paidCardDefinitionId?: CardDefinitionId;
  requiredMatchingDiscard?: number;
  negotiationStage?: "offered" | "accepted" | "declined" | "unavailable";
  negotiationTargetCount?: number;
  negotiationUnit?:
    | "credits"
    | "agenda_point"
    | "exposure"
    | "virus"
    | "publicity"
    | "scored_point";
  negotiationFacedownTrashCount?: number;
  negotiationRemovedBadPublicity?: number;
  negotiationRemovedCounterCount?: number;
  negotiationBaseCredits?: number;
  negotiationCreditsGained?: number;
  negotiationCreditsAfter?: number;
  negotiationExposedDefinitionIds?: CardDefinitionId[];
  negotiationPayerAgendaPointsAfter?: number;
  negotiationPayeeAgendaPointsAfter?: number;
  negotiationPayerCreditsAfter?: number;
  negotiationPayeeCreditsAfter?: number;
  preventable?: boolean;
  gameLost?: boolean;
  winner?: Winner;
  sourceDefinitionId?: CardDefinitionId;
  sourceCardInstanceId?: CardInstanceId;
  sourceTitle?: string;
  cardDefinitionId?: CardDefinitionId;
  cardTitle?: string;
  /** Public binding for a run started inside another action or choice. */
  runId?: RunId;
  /** Physical fort whose defenses the Runner attacked. */
  attackedServerId?: Exclude<ServerId, "new_remote">;
  /** Actual access destination; serverId remains the attacked server. */
  accessServerId?: Exclude<ServerId, "new_remote">;
  serverId?: ServerId;
  serverLabel?: string;
};

export type PublicAbilityFamily =
  | "agenda-scoring"
  | "damage-prevention"
  | "hidden-zone"
  | "hosting-counters"
  | "payment-costs"
  | "random-effects"
  | "run-access"
  | "trace-tags";

export type PublicAbilityVisibility = {
  class: EventVisibilityClass;
  hiddenZoneBarrier?: boolean;
  redactedKind?: string;
};

export const PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION =
  "public-counter-mutation-v1" as const;

/**
 * Public, side-safe location of one counter aggregate.
 *
 * Installed Corp cards intentionally use their public board position rather
 * than a private CardInstanceId. `public_card` is reserved for cards whose
 * instance reference is already public to both sides.
 */
export type PublicCounterMutationScope =
  | {
      kind: "public_card";
      side: Side;
      cardInstanceId: CardInstanceId;
    }
  | {
      kind: "installed_corp_card";
      serverId: Exclude<ServerId, "new_remote">;
      area: "root" | "ice";
      positionKey: string;
    }
  | {
      kind: "server";
      serverId: Exclude<ServerId, "new_remote">;
    }
  | {
      kind: "side";
      side: Side;
    }
  | {
      kind: "shared_pool";
      ownerSide: Side;
    }
  | {
      kind: "game";
    };

/** One aggregate counter state change produced by a single engine transition. */
export type PublicCounterMutation = {
  schemaVersion: typeof PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION;
  operation: "add" | "remove" | "set" | "purge" | "refresh";
  counterType: PublicCounterType;
  scope: PublicCounterMutationScope;
  before: number;
  amount: number;
  after: number;
};

export type PublicInstalledCorpCardIdentity = {
  definitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  area: "root" | "ice";
  positionKey: string;
};

export type PublicCounterThresholdVisibilityTransition = {
  kind: "counter_threshold_identity_visibility_ended";
  counterType: CounterType;
  scope: Extract<PublicCounterMutationScope, { kind: "server" }>;
  activeAtOrAbove: number;
  before: number;
  after: number;
  cards: PublicInstalledCorpCardIdentity[];
};

/** The effect ID is its zero-based position in the originating public event. */
export type PublicResolvedGameEffect = ResolvedGameEffect<number>;

/** Individually resolved public hits which also feed the event damage summary. */
export function isPublicDamagePacket(effect: Pick<ResolvedGameEffect, "kind" | "visibility" | "reason">) {
  return effect.kind === "damage" && effect.visibility === "public" &&
    (effect.reason === "runner_counter_run_start_damage" ||
      effect.reason === "first_runner_tag_damage" ||
      effect.reason === "runner_own_departure_damage");
}

export function isPublicResolvedGameEffectId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export type PublicIceMeasurementChange = {
  status:
    | "prepared"
    | "replaced"
    | "consumed"
    | "run_ended"
    | "source_left"
    | "target_left"
    | "installation_ended";
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetDefinitionId?: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  iceIndex: number;
  amount: number;
};

export type PublicCreditChange = {
  side: Side;
  before: number;
  after: number;
};

/** Settled additional break cost, separate from the means of funding it. */
export type PublicBreakCostReceipt = {
  runId: RunId;
  serverId: Exclude<ServerId, "new_remote">;
  iceDefinitionId: CardDefinitionId;
  subroutineCount: number;
  baseCredits: number;
  sources: Array<{
    sourceDefinitionId: CardDefinitionId;
    scope: "perSubroutine" | "perActivation" | "selected";
    credits: number;
  }>;
};

/** Settled Runner debit. Hidden reserves have no per-card rows. */
export type PublicRunCreditPayment = {
  amount: number;
  poolCredits: number;
  hiddenHostedCredits: number;
  reserves: Array<{
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    remaining: number;
    counterType: "bit" | "recurring_credit";
  }>;
} & (
  | { purpose: "startTax"; causeDefinitionIds: CardDefinitionId[] }
  | {
      runId: RunId;
      temporaryCredits: number;
      badPublicityCredits: number;
    } & (
      | { purpose: "jackOut" | "encounterTax" | "postPassFortTax" | "postPassFutureStrength" }
      | { purpose: "subroutine"; sourceDefinitionId: CardDefinitionId; subroutineIndexes: number[] }
    )
);

/** Actual decision in a post-pass window, independent of the funding receipt. */
export type PublicPostPassPaymentDecision = {
  runId: RunId;
  serverId: Exclude<ServerId, "new_remote">;
  causeDefinitionIds: CardDefinitionId[];
  paidCredits: number;
} & (
  | { kind: "postPassFortTax"; outcome: "pending" | "continued" | "ending" | "ended" }
  | { kind: "postPassFutureStrength"; outcome: "pending" | "prevented" | "allowed"; strength: number }
);

export type PublicCreditGainWindow = {
  serverId?: Exclude<ServerId, "new_remote">;
  serverLabel?: string;
  reason?: "unsuccessful_run";
  choiceId: string;
  requestedCredits: number;
  sourceCardInstanceId?: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
};

export type PublicRigLoss = {
  type: "hardware" | "program";
  cardDefinitionId: CardDefinitionId | null;
  /** Public host at resolution, including storage during a replacement. */
  hostDefinitionId?: CardDefinitionId | null;
  destination: "heap" | "removed_from_game";
};

/** Rezzed ICE after a pass. A zero count means there was no installed program. */
export type PassIceProgramTrashStep = { sourceDefinitionId: CardDefinitionId } & (
  | { candidateCount: number }
  | { lost: PublicRigLoss[] }
);

type PublicRunLocation = {
  runId: RunId;
  serverId: Exclude<ServerId, "new_remote">;
};

type PublicRunRootSource = {
  sourceDefinitionId: CardDefinitionId;
  sourceRootPosition: number;
};

/**
 * Side-safe fields shared by Chronicle, replay, AI and server projections.
 * Event-specific fields remain possible, but common semantics must use these
 * names and types instead of introducing another parallel payload vocabulary.
 *
 * Hidden-zone mutation fields describe an actual side-safe state change.
 * Opaque ability IDs remain useful diagnostics, but consumers must never infer
 * a mutation from words contained in those IDs. The zone flags describe the
 * zones actually changed; a no-op has all flags false and a zero card count.
 */
export type PublicEventPayload = Partial<AccessProgress> & {
  restrictedInstallWindowPassed?: boolean;
  restrictedInstallWindowClosed?: boolean;
  restrictedInstallWindowNextSide?: Side;
  /** Native result only; never supplied by a player. */
  rezzedIceRewind?: import("./run-state").RezzedIceRewindReceipt;
  [field: string]: unknown;
  /** Only on the transition that first establishes success for this run. */
  runBecameSuccessful?: true;
  actor?: Side;
  traceId?: TraceId;
  /** Runner projection only. Actual losses in damage order, excluding lethal hits. */
  runnerDamageLosses?: CardDefinitionId[];
  damageCannotBePrevented?: boolean;
  /** Only a completed damage step uses the action's actual damage fields.
   * During a choice they may instead describe an earlier run-end payment.
   * damagePending means the hit is outstanding, not that a window is open. */
  traceHardware?: TraceHardwareOrigin & {
    /** Actual departures on this transition, including programs spent as payment. */
    departedPrograms?: {
      cardDefinitionId: CardDefinitionId | null;
      paidAsCost?: true;
      destination: "heap" | "removed_from_game";
    }[];
  } & (
    | { step: "choose" | "stopped" | "protectionDecision" }
    | { step: "damage"; damagePending: boolean }
    | { step: "protection"; targetDefinitionId: CardDefinitionId | null }
    | { step: "trashed"; targetDefinitionId: CardDefinitionId | null; damagePending: boolean }
    | { step: "noTarget"; damagePending: boolean }
    | {
        step: "returned" | "prevented";
        targetDefinitionId: CardDefinitionId | null;
        protectionSourceDefinitionId: CardDefinitionId;
        damagePending: boolean;
      }
  );
  /** Installed hardware and programs affected by one access. A choice and
   * a pending protection have no confirmed losses yet. */
  accessRigTrash?: AccessRigTrashOrigin & (
    | { step: "choosePrograms"; count: number; hardwareCount: number }
    | { step: "protection" }
    | { step: "resolved"; lost: PublicRigLoss[] }
  );
  /** Destinations at host removal, before any subsequent damage discard. */
  deckHostDepartures?: {
    sourceDefinitionId: CardDefinitionId;
    decks: ({
      cardDefinitionId: CardDefinitionId;
    } & (
      | { destination: "heap" }
      | { destination: "grip"; replacementSourceDefinitionId: CardDefinitionId }
    ))[];
  }[];
  traceSourceRunId?: RunId;
  traceSourceCardInstanceId?: CardInstanceId;
  traceSourceSubroutineIndex?: number;
  /** Trace-window grant spent from the Corp credit pool, before returns. */
  traceGrantCreditsSpent?: number;
  traceGrantCreditsRemaining?: number;
  traceGrantPaymentSourceDefinitionId?: CardDefinitionId;
  /** Separate ICE encounter reserve, never part of the Corp credit pool. */
  temporaryTraceCreditsSpent?: number;
  temporaryTraceCreditsRemaining?: number;
  encounterPaymentSourceDefinitionId?: CardDefinitionId;
  /** Settled runner link sources, including declined contributions. */
  traceLinkCreditPayments?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    remaining: number;
  }>;
  actionType?: string;
  label?: string;
  abilityFamily?: PublicAbilityFamily;
  abilityId?: string;
  effectKind?: string;
  sourceCardInstanceId?: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
  amounts?: Record<string, number>;
  targets?: Record<string, string | number | boolean>;
  visibility?: PublicAbilityVisibility;
  /** Only on the action that actually started this side's turn. */
  nextTurnSide?: Side;
  resolvedEffects?: PublicResolvedGameEffect[];
  stackInspectionResults?: PublicStackInspectionResult[];
  agendaPurgeChroniclePhase?: import("./chronicle-sequence").AgendaPurgeReceipt["phase"];
  agendaPurgeChronicleSourceDefinitionId?: CardDefinitionId;
  agendaPurgeInstalledPositions?: Array<{revealIndex:number; serverId:Exclude<ServerId,"new_remote">; position?:number}>;
  agendaPurgePayment?: import("./chronicle-sequence").AgendaPurgePayment;
  exposureChronicleSourceDefinitionId?: CardDefinitionId;
  exposureActivationPaidCredits?: number;
  exposurePlayPaidCredits?: number;
  exposurePreventionRez?: { sourceDefinitionId: CardDefinitionId; paidCredits: number };
  freeMaintenancePlayPaidCredits?: number;
  exposePreventionDecision?: "pass" | "rez" | "use";
  exposureChroniclePhase?: import("./chronicle-sequence").ExposureReceiptPhase;
  exposureScopeProfile?: import("./chronicle-sequence").ScopedExposureProfile;
  exposureScopeReaction?: import("./chronicle-sequence").ScopeExposureReaction;
  exposureBreachRunId?: RunId;
  /** The actual native review targets, not the merged public observations. */
  exposureBreachTargetPositions?: string;
  freeMaintenanceSourceDefinitionId?: CardDefinitionId;
  freeMaintenanceChroniclePhase?: import("./chronicle-sequence").FreeMaintenanceReceiptPhase;
  /** Paid bank activation. The grant remains in gainedCredits even when the
   * observer does not receive the hidden-info barrier effect itself. */
  paymentSupport?: { gainEffectId: number; paidCredits: number };
  /** Payment order within this event, independent of the action's actor. */
  runCreditPayments?: PublicRunCreditPayment[];
  postPassPaymentDecision?: PublicPostPassPaymentDecision;
  /** Active run before a settled subroutine payment, even if the action ends it. */
  subroutinePaymentRunId?: RunId;
  breakCostReceipt?: PublicBreakCostReceipt;
  /** Source of the optional no-click action spent on this run, even on an immediate end. */
  optionalBonusRunSourceDefinitionId?: CardDefinitionId;
  /** A new offer can coexist with the start of a different (even optional) run. */
  runEndBonusRunOfferDefinitionId?: CardDefinitionId;
  bonusRunDecline?: { sourceDefinitionId: CardDefinitionId; afterRun: boolean };
  /** The attempt belongs to the announced fort, even after redirection. */
  fortSequenceStart?: {
    sourceDefinitionId: CardDefinitionId;
    runId: RunId;
    attemptedServerId: Exclude<ServerId, "new_remote">;
    first: boolean;
    remaining: number;
  };
  fortSequenceResult?: {
    sourceDefinitionId: CardDefinitionId;
    attemptedServerId: Exclude<ServerId, "new_remote">;
  } & (
    | { stage: "unavailable"; actionDebtAdded: 1 }
    | ({
        runId: RunId;
        attackedServerId: Exclude<ServerId, "new_remote">;
        runSuccessful: boolean;
      } & (
        | {
            stage: "pending";
            remaining: number;
            nextServerId: Exclude<ServerId, "new_remote">;
            anyUnsuccessful: boolean;
          }
        | { stage: "scored"; agendaPoints: 1 }
        | { stage: "failed"; actionDebtAdded: 1 }
      ))
  );
  /** Roll and actual consequence at the moment of entry, even when the
   * same action already passed this ICE by the time the event is built. */
  encounterStrengthRoll?: {
    sourceDefinitionId: CardDefinitionId;
    runId: RunId;
    roll: number;
    outcome: { kind: "strength"; amount: number } | { kind: "derezzed_and_passed" };
  };
  /** A rezzed upgrade can initiate a private permutation. Only the public
   * size of the fort's ICE stack and the upgrade slot cross the barrier. */
  runStartReorderWindow?: {
    decision: "offered" | "declined";
    runId: RunId;
    serverId: Exclude<ServerId, "new_remote">;
    iceCount: number;
    sources: { sourceDefinitionId: CardDefinitionId; sourceRootPosition: number }[];
  };
  runStartReorder?: {
    stage: "selecting" | "confirmed" | "insufficient";
    runId: RunId;
    serverId: Exclude<ServerId, "new_remote">;
    iceCount: number;
    sourceDefinitionId: CardDefinitionId;
    sourceRootPosition: number;
  };
  /** Movement between forts at run start. Only public, active upgrades
   * appear here, once per root slot, never their private target options.
   * Payment can coexist with a new offer. Positions count from zero. */
  runStartIceMovement?: {
    runId: RunId;
    serverId: Exclude<ServerId, "new_remote">;
    sources?: {
      kind: "move" | "swap";
      sourceDefinitionId: CardDefinitionId;
      sourceRootPosition: number;
      creditCost: number;
    }[];
    payment?: {
      sourceDefinitionId: CardDefinitionId;
      creditCost: number;
      originServerId: Exclude<ServerId, "new_remote">;
      sourceRootPosition: number;
    };
  };
  /** Binds a redirect offer, renewal or decision to the originating run. */
  runStartRedirectRunId?: RunId;
  /** A redirect can enter an ICE which supplies its own source in this event. */
  runStartRedirectSourceDefinitionId?: CardDefinitionId;
  /** A closed window never identifies an unrezzed option. */
  runStartWindowPassed?: PublicRunLocation;
  /** Only publicly active upgrades. A declaration may open another offer. */
  runSpendLimitOffer?: PublicRunLocation & { sources: PublicRunRootSource[] };
  runSpendLimitRequest?: PublicRunLocation & PublicRunRootSource &
    ({ kind: "automatic" | "enforce" } | { kind: "rez"; rezCost: number });
  runSpendLimitDeclaration?: PublicRunLocation & PublicRunRootSource & { amount: number };
  /** Public run source of tags actually received, independent of the action ending the run. */
  runEndTagSourceDefinitionId?: CardDefinitionId;
  /** Run-end core damage, then repayment hits. With another damage source
   * the general fields belong to the separate action in the specified order. */
  runEndDamagePosition?: "only" | "beforeActionDamage" | "afterActionDamage";
  runEndCoreDamage?: PublicRunLocation & {
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    cardsTrashed: number;
    flatline: boolean;
    runnerGripBefore?: number;
    runnerGripAfter?: number;
    coreDamageAfter?: number;
    runnerMaxHandSizeAfter?: number;
    returnedCredits?: number;
  };
  /** One entry per public advance, in actual collection order. The incident
   * identifies the payment within the run without naming a physical copy. */
  runCreditRepayment?: PublicRunLocation & {
    entries: {
      incident: number;
      sourceDefinitionId: CardDefinitionId;
      due: number;
      paid: number;
      meatDamage: {
        amount: number;
        cardsTrashed: number;
        flatline: boolean;
        runnerGripBefore?: number;
        runnerGripAfter?: number;
      } | null;
    }[];
  };
  /** Credits charged against the limit and the final loss are distinct.
   * serverId is the final run target, even after redirection. The upgrade
   * may already have left play by this point. */
  runSpendLimitSettlement?: PublicRunLocation & {
    sourceDefinitionId: CardDefinitionId;
    announced: number;
    spent: number;
    shortfall: number;
    lostCredits: number;
  };
  /** Public ICE slots, counted from the inside starting at zero. A paid
   * overload can open a fresh choice on other copies in the same event. */
  runStartStrength?: {
    serverId: Exclude<ServerId, "new_remote">;
    runId: RunId;
    sourceDefinitionId?: CardDefinitionId;
    sourceIcePosition?: number;
    sources?: { sourceDefinitionId: CardDefinitionId; icePosition: number }[];
  };
  /** A Corp rez that triggers entry can be in a different fort. */
  encounterTaxServerId?: Exclude<ServerId, "new_remote">;
  /** Quoted by a public ICE subroutine, separately from any actual payment. */
  deflectorCost?: number;
  deflectorBlocked?: "noTarget" | "insufficientCredits";
  jackOutAvoidedProgramTrashDefinitionIds?: CardDefinitionId[];
  passIceProgramTrash?: PassIceProgramTrashStep[];
  /** Execution order when a run start includes both a loss and an advance. */
  runStartLossAfterAdvance?: boolean;
  /** The paid attempt was stopped, independently of any later trash prevention. */
  canceledBreaker?:
    | { kind: "strength"; breakerDefinitionId: CardDefinitionId }
    | {
        kind: "break";
        breakerDefinitionId: CardDefinitionId;
        iceDefinitionId: CardDefinitionId;
        subroutineIndexes: number[];
      };
  /** Result of a previously paid Runner action. A further reaction defers the break. */
  resumedBreaker?:
    | {
        kind: "strength";
        breakerDefinitionId: CardDefinitionId;
        amount: number;
        duration: "current_encounter" | "current_run" | "current_turn";
        strengthAfter: number;
      }
    | {
        kind: "broken" | "reaction";
        breakerDefinitionId: CardDefinitionId;
        iceDefinitionId: CardDefinitionId;
        subroutineIndexes: number[];
      };
  /** Ordered references to public receipts from this transition. */
  chronicleParts?: PublicChroniclePart[];
  /** Native atomic Grip return. The movement identity was already public. */
  runnerGripReturnLocal?: import("./chronicle-sequence").RunnerGripReturnLocalFacts;
  /** Native Archives-to-HQ phase and permission; no private card identity. */
  corpArchivesRecoveryReveal?: true;
  corpArchivesRecoveryPhase?: import("./chronicle-sequence").CorpArchivesRecoveryReceipt["phase"];
  corpArchivesRecoveryLocal?: import("./chronicle-sequence").CorpArchivesRecoveryLocalFacts;
  /** Native private Stack-to-Rig search phase; independent marker for a damaged receipt. */
  temporaryProgramInstallPhase?: import("./chronicle-sequence").TemporaryProgramInstallReceipt["phase"];
  temporaryProgramInstallLocal?: import("./chronicle-sequence").TemporaryProgramInstallLocalFacts;
  directStackInstallPhase?: import("./chronicle-sequence").DirectStackInstallReceipt["phase"];
  directStackInstallTargetPending?: true;
  directStackInstallLocal?: import("./chronicle-sequence").DirectStackInstallLocalFacts;
  /** Native public Stack-to-Grip search with an optional found-card install. */
  revealedSearchInstall?: true;
  /** Actual validated activation price for the revealed search without an install grant. */
  revealedSearchActivationPaidCredits?: number;
  /** Public progress of a turn-start ordering; contains no private source identities. */
  turnStartOrderOpened?: { side: Side; stateVersion: number };
  turnStartOrderResolved?: { side: Side; stateVersion: number };
  /** A scored agenda offers a change to the upcoming mandatory draw. No cards moved yet. */
  scoredAgendaStartDrawOpened?:
    | { sourceDefinitionId: CardDefinitionId; amount: number }
    | { sourceDefinitionId: CardDefinitionId; franchiseCounters: number };
  scoredAgendaStartDrawDecision?: "draw" | "skip";
  selectedAdditionalDrawCount?: number;
  turnStartTagRollOpenedSourceDefinitionId?: CardDefinitionId;
  turnStartTagRollOpened?: PublicTurnStartTagRollBinding;
  turnStartTagRollDecision?: PublicTurnStartTagRollDecision;
  turnStartTagRollReceived?: PublicTurnStartTagRollReceived;
  /** Actual HQ discards made publicly face up by a shared Corp virus pool.
   * Never populated for undisclosed selections or other moves to Archives. */
  faceupCorpHqDiscards?: Array<{
    sourceDefinitionId: CardDefinitionId;
    discardedDefinitionId: CardDefinitionId;
  }>;
  resourceSacrificeRemoteRun?: {
    sourceDefinitionId: CardDefinitionId;
    paidResourceDefinitionId: CardDefinitionId;
    stage: "banked" | "spent" | "direct" | "paid";
    serverId?: import("./server-ids").RemoteServerId;
  };
  strengthMarkerCentralRun?: {
    sourceDefinitionId: CardDefinitionId;
    breakerDefinitionId: CardDefinitionId;
    serverId?: "hq" | "rd";
    stage?: "banked" | "spent";
  };
  accessedIceInstallation?: {
    sourceDefinitionId: CardDefinitionId;
    iceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    rezzed: boolean;
    additionalCosts?: {
      installCredits: number;
      rezCredits: number;
      agendaPoints: number;
    };
  };
  /** Completed credit replacement and/or the next still-open gain; no ICE targets. */
  creditGainReplacement?: {
    opened?: PublicCreditGainWindow;
    resolved?: PublicCreditGainWindow & {
      poolCredits: number;
      redirectedCredits: number;
      hostedCredits: number;
      interceptedCredits: number;
      targetCardInstanceId?: CardInstanceId;
      targetDefinitionId?: CardDefinitionId;
    };
  };
  maintenanceCompletionChanges?: Array<{
    status:
      | "reserve"
      | "draw_opened"
      | "draw_declined"
      | "draw_taken"
      | "repair_opened"
      | "repair_declined"
      | "repaired"
      | "hardware_opened"
      | "hardware_searching"
      | "hardware_installed"
      | "hardware_not_found"
      | "hardware_declined";
    /** For a reserve discount, the public advancement debit in this event. */
    reserveEffectId?: number;
    sourceDefinitionId: CardDefinitionId;
    targetDefinitionId?: CardDefinitionId;
    serverId?: Exclude<ServerId, "new_remote">;
    position?: number;
    credits?: number;
  }>;
  iceMeasurementChanges?: PublicIceMeasurementChange[];
  nextApproachRezDiscountChanges?: PublicNextApproachRezDiscountChange[];
  /** Public reserve lifecycle: only the selected, openly prepared card is named. */
  iceReserveChanges?: Array<{
    status:
      | "opened"
      | "prepared"
      | "declined"
      | "installed"
      | "returned"
      | "preparation_opened"
      | "preparation_declined"
      | "score_prepared"
      | "score_returned"
      | "turn_opened"
      | "turn_declined"
      | "turn_installed"
      | "success_reward"
      | "lock_opened"
      | "lock_declined"
      | "locked"
      | "sabotage_opened"
      | "sabotage_declined"
      | "sabotaged"
      | "salvage_opened"
      | "salvage_declined"
      | "salvaged";
    /** Public rule only; never the actual zones or counts of offered cards. */
    preparation?: { sources: "hq_or_archives"; capacity: number };
    sourceDefinitionId: CardDefinitionId;
    targetDefinitionId?: CardDefinitionId;
    serverId?: Exclude<ServerId, "new_remote">;
    credits?: number;
  }>;
  programReserveChanges?: Array<{
    status:
      | "opened"
      | "prepared"
      | "declined"
      | "installed"
      | "returned"
      | "sold"
      | "reclaimed"
      | "kept"
      | "trade_opened";
    sourceDefinitionId: CardDefinitionId;
    targetDefinitionId?: CardDefinitionId;
    credits?: number;
    memoryBonus?: number;
    actions?: number;
    materialDefinitionId?: CardDefinitionId;
  }>;
  hostedCreditWithdrawal?: {
    opened?: {
      sourceDefinitionId: CardDefinitionId;
      maximum: number;
      storedCredits: number;
    };
    resolved?: {
      sourceDefinitionId: CardDefinitionId;
      effectId: number;
      maximum: number;
      amount: number;
      storedCredits: number;
      poolCredits: number;
    };
  };
  /** Actual changes to the players' public credit pools over this transition. */
  creditChanges?: PublicCreditChange[];
  /** Canonically ordered aggregate mutations from this engine transition. */
  counterMutations?: PublicCounterMutation[];
  publicVisibilityTransitions?: PublicCounterThresholdVisibilityTransition[];
  hiddenZoneMutationKind?: "move" | "shuffle" | "reorder" | "swap";
  hiddenZoneAffectedCardCount?: number;
  hiddenZoneContentsChanged?: boolean;
  hiddenZoneOrderChanged?: boolean;
  hiddenZoneChangesHq?: boolean;
  hiddenZoneChangesRd?: boolean;
  /** Public HQ sizes at the boundaries of this event, with no hand identities. */
  corpHqCountBefore?: number;
  corpHqCountAfter?: number;
  /** A basic Runner draw is waiting before its first card reaches the grip. */
  runnerDrawPending?: true;
  /** Base entitlement is separate from effects and from observed HQ arrivals. */
  corpMandatoryDraw?: boolean;
  corpMandatoryDrawCompleted?: boolean;
  corpMandatoryCardCount?: number;
  corpMandatoryTotalBaseDrawCount?: number;
  corpDrawChoiceOpened?: {
    sourceDefinitionId: CardDefinitionId;
    count: number;
    base: number;
    drawSourceDefinitionId?: CardDefinitionId;
  };
  drawReplacementSourceDefinitionId?: CardDefinitionId;
  /** Original event-local trash_card effect, absent on a private Stack return. */
  drawReplacementTrashEffectId?: number;
  strategicPlanningGroupDrawnCardCount?: number;
  /** Event-local public draw receipt already accounted for by a replacement or HQ move. */
  corpDrawResultEffectId?: number;
  /** Proven movement of a top R&D prefix into HQ by this completed draw. */
  corpRdDrawnToHqCount?: number;
  /** A draw opened a choice or did not certify movement of a contiguous prefix. */
  corpRdDrawOrderUnresolved?: true;
  /** Actor-safe canonical location of an installed Corp card. */
  serverId?: ServerId;
  installPlacement?: "ice" | "root";
  /** The installed root card identity was exposed, rather than merely installed. */
  corpRootExposedOnInstall?: true;
  /** Public name of the installation; never derived from the card. */
  installedPositionKey?: PublicInstallationRef;
  runnerCostPenaltySupportWindowOpened?: boolean;
  runnerCostPenaltySupportWindowId?: RunnerPaymentWindowId;
  /** Side-private projection for the payer; never part of the public event. */
  runnerCostPenaltySupportOriginalActionId?: string;
  hostedCreditsReserved?: boolean;
  hostedCreditsAfter?: number;
  /** Ordinary repair without a reserve discount, including an empty offer. */
  normalMaintenancePayment?: {
    poolCredits: number;
    sources: {
      sourceCardId: CardInstanceId;
      definitionId: CardDefinitionId;
      amount: number;
      remaining: number;
      trashed: boolean;
    }[];
  };
};

export type PublicGameEvent = {
  eventId: MatchEventId;
  type: string;
  stateVersionBefore: number;
  stateVersionAfter: number;
  turnSerial?: number;
  /** Undos accepted before this event. Together with the event ID it tells a
   * replaced event from its successor. Assigned by the server. */
  historyRevision?: number;
  visibilityClass?: EventVisibilityClass;
  publicPayload: PublicEventPayload;
};

/** Public event as the AI planner sees it. */
export type AiPublicEvent = Omit<PublicGameEvent, "historyRevision">;

/** Journal entry of the Engine. The state hash covers the seed and every
 * hidden card, so it stays with the Engine, storage and replay checks. */
export type GameEvent = PublicGameEvent & {
  /** Engine journal only. Ordered pending sources, cursor and sale at this stop. */
  departureProgress?: string;
  /** Engine journal only. Current allocation and ordered unpaid run rewards. */
  runEndCreditProgress?: string;
  /** Engine journal only. Bound publicity gains and outstanding response. */
  publicityProgress?: string;
  /** Engine journal only. Turn work waiting on this first damage event. */
  firstDamageTurnReturn?: {
    damageId: string;
    turnSerial: number;
    resumeTurn: "runner_start" | "runner_end";
  };
  stateHashAfter: StateHash;
  /** Engine/storage only. Neither player receives the other controller's policy. */
  reinforcedWindowHold?: Partial<Record<Side, boolean>>;
  // Persisted/local replay input is validated structurally at the replay edge;
  // malformed stored data must remain representable so it can be rejected.
  privatePayload?: Partial<Record<Side, Record<string, unknown>>>;
};

/** Committed entries may be shared by successive action states. */
export type GameJournalEvent = Readonly<
  Omit<GameEvent, "publicPayload" | "privatePayload"> & {
    publicPayload: Readonly<PublicEventPayload>;
    privatePayload?: Readonly<
      Partial<Record<Side, Readonly<Record<string, unknown>>>>
    >;
  }
>;
