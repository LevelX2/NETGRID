import type {
  CardInstanceId,
  CardDefinitionId,
  EventWindowId,
  RunId,
  TraceId,
} from "./identifiers";
import type { ServerId } from "./server-ids";
import type { Side } from "./game-types";
import type { SpecialZoneVisibility, NormalZoneRef } from "./card-zones";

export type EventVisibilityClass =
  | "public"
  | "private_to_side"
  | "hidden_info_barrier"
  | "replay_only";

export type EffectSource =
  | { kind: "card"; cardInstanceId: CardInstanceId; abilityId?: string }
  | { kind: "core_rule"; ruleId: string }
  | { kind: "system"; systemId: string };

export type ImminentEventType =
  | "damage"
  | "add_tag"
  | "runner_installed_trash"
  | "test_interrupt";

export type EventModificationKind =
  | "prevent"
  | "avoid"
  | "interrupt"
  | "increase";

export type ReplacementEventType = ImminentEventType | "prevent_damage";

/** Printed encounter provenance retained even after the run has closed. */
export type TraceHardwareOrigin = {
  runId: RunId;
  serverId: Exclude<ServerId, "new_remote">;
  traceId: TraceId;
  subroutineIndex: number;
  sourceDefinitionId: CardDefinitionId;
  printedDamageAmount: number;
};

export type AccessRigTrashOrigin = {
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
};

export type ImminentEvent = {
  accessRigTrashOrigin?: AccessRigTrashOrigin;
  /** Private physical targets that were concealed when protection opened. */
  concealedRigTrashTargets?: CardInstanceId[];
  traceHardwareOrigin?: TraceHardwareOrigin;
  /** Repayment is ordinary preventable damage but cannot itself be deferred. */
  deferredDamageRepayment?: true;
  /** A sequential damage packet from a physically departed Runner installation. */
  runnerDepartureDamage?: true;
  eventId: string;
  eventType: ImminentEventType;
  source: {
    kind: "card" | "basic_action" | "game_rule" | "test_harness";
    instanceId?: CardInstanceId;
    definitionId?: CardDefinitionId;
  };
  controller: Side | "system";
  affectedSide?: Side;
  payload: Record<string, unknown>;
  visibility: EventVisibilityClass;
  createdAtStateVersion: number;
  modificationWindowId?: EventWindowId;
};

export type EventModificationCandidate = {
  candidateId: string;
  eventId: string;
  kind: EventModificationKind;
  controller: Side;
  sourceRef: {
    kind: "card" | "game_rule" | "test_harness";
    instanceId?: CardInstanceId;
    definitionId?: CardDefinitionId;
    label: string;
  };
  priority: number;
  visibility: EventVisibilityClass;
  optional: boolean;
  preventAmount?: number;
  /** One-time printed price in addition to the chosen prevention source. */
  damagePreventionSurcharge?: number;
  /**
   * The controller may choose any positive quantity up to preventAmount.
   * This is intentionally a candidate property rather than a card-specific
   * action shape: one prevention source can cover only part of one event.
   */
  selectablePreventAmount?: boolean;
  increaseAmount?: number;
  preventionSourceIndex?: number;
  preventedTags?: number;
  tagAvoidanceBypassCostPerTag?: number;
  damagePreventionTrashTargetId?: CardInstanceId;
  damagePreventionTrashTargetPosition?: number;
  tagPreventionSourceIndex?: number;
  preventedTrashTargetIds?: CardInstanceId[];
  /** The controller chooses a non-empty subset of the protected targets. */
  selectablePreventTrashTargets?: boolean;
  /** Upper bound for a selectable protected-target subset. */
  maxPreventedTrashTargets?: number;
  trashPreventionSourceIndex?: number;
  /** Targets eligible for the Microtech Backup Drive trash replacement. */
  microtechBackupTargetIds?: CardInstanceId[];
  bypassCostPerDamage?: number;
  bypassPaymentSide?: Side;
};

export type EventModificationWindow = {
  windowId: EventWindowId;
  eventId: string;
  eventType: ImminentEventType;
  kind: EventModificationKind;
  side: Side;
  candidates: EventModificationCandidate[];
  /** Public timing slots still owed to a Runner holding hidden responses. */
  protectedRunnerPriorities?: number[];
  createdAtStateVersion: number;
  optional: boolean;
  conflictBlocked?: boolean;
};

export type ReplacementCandidate = {
  candidateId: string;
  controller: Side;
  sourceRef: {
    kind: "card" | "game_rule" | "test_harness";
    instanceId?: CardInstanceId;
    definitionId?: CardDefinitionId;
    label: string;
  };
  replacesEventType: ImminentEventType;
  replacementEventType: ReplacementEventType;
  priority: number;
  visibility: EventVisibilityClass;
  optional: boolean;
  tagAmount?: number;
};

export type ReplacementWindow = {
  windowId: EventWindowId;
  originalEventId: string;
  eventType: ImminentEventType;
  candidates: ReplacementCandidate[];
  consumedCandidateIds: string[];
  createdAtStateVersion: number;
  optional: boolean;
  conflictBlocked?: boolean;
};

export type EventModificationTestHarness = {
  damagePrevention?: {
    side: Side;
    preventAmount: number;
    optional?: boolean;
    sourceLabel?: string;
    visibility?: EventVisibilityClass;
  };
  damageReplacement?: {
    side: Side;
    tagAmount: number;
    optional?: boolean;
    sourceLabel?: string;
    visibility?: EventVisibilityClass;
    priority?: number;
  };
  damageReplacementConflict?: boolean;
};

export type SpecialZoneTestHarness = {
  actor: Side;
  cardInstanceId: CardInstanceId;
  setAside?: {
    visibility: SpecialZoneVisibility;
    visibilitySide?: Side;
    reason?: string;
    allowReturn?: boolean;
    returnZone?: NormalZoneRef;
  };
  removedFromGame?: {
    visibility: SpecialZoneVisibility;
    visibilitySide?: Side;
    reason?: string;
  };
  controlChange?: {
    newController: Side;
    visibility?: EventVisibilityClass;
    reason?: string;
  };
};
