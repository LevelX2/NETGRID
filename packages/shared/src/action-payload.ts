import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { TimingPointId } from "./game-types";
import type { AbilityPayloadDiscriminators } from "./ability-payload";
import type { VisibleCorpIcePostInstallRezQuoteDomain } from "./ice-quotes";
import type { PublicAbilityFamily } from "./events";

export const CORP_ROOT_REZ_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION =
  "corp-root-rez-credit-outcome-quote-v1" as const;

/**
 * Engine-certified actor quote for the immediate liquid-credit outcome of one
 * exact Corp root-rez LegalAction. `runner_interruptible` means the Engine has
 * found a current Runner rez interrupt that resolves before the quoted credit
 * effect, so consumers must not treat the gain as guaranteed.
 */
export type CorpRootRezCreditOutcomeQuote = {
  schemaVersion: typeof CORP_ROOT_REZ_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION;
  complete: true;
  sourceCardInstanceId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  timingPoint: TimingPointId;
  actionId: string;
  resolution: "guaranteed" | "runner_interruptible";
  grossCreditGain: number;
  rezCredits: number;
  netCreditGain: number;
};

export const RUNNER_DRAW_PROJECTION_SCHEMA_VERSION =
  "runner-draw-projection-v1" as const;

export const RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION =
  "runner-recycle-draw-projection-v1" as const;

export const CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION =
  "corp-zone-transition-projection-v1" as const;

export const RUNNER_AGENDA_POINT_TRANSFER_QUOTE_SCHEMA_VERSION =
  "runner-agenda-point-transfer-quote-v1" as const;

export const RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION =
  "runner-fort-ice-trash-quote-v1" as const;

/**
 * Actor-private planning projection for a currently legal Runner draw action,
 * including direct on-play and installed abilities. Source-card consumption
 * is separate from this signed net hand delta.
 * It separates gross draws from mandatory dispositions (draw replacements
 * and ordered full-hand discards). Dispositions can exceed gross draws when
 * existing hand cards are discarded, so net hand growth can be negative.
 */
export type RunnerDrawProjection = {
  schemaVersion: typeof RUNNER_DRAW_PROJECTION_SCHEMA_VERSION;
  projectedGrossDrawCount: number;
  projectedPostDrawDispositionCount: number;
  projectedNetHandDelta: number;
  visibleDrawTaxSourceCount: number;
};

/**
 * Actor-private, Engine-certified projection for one currently legal Corp
 * action whose draw and hidden-zone movements form one strategic effect.
 * Counts describe the complete action relative to the state in which the
 * LegalAction was quoted; no hidden card identity is exposed.
 */
export type CorpZoneTransitionProjection = {
  schemaVersion: typeof CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION;
  complete: boolean;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  stateVersion: number;
  timingPoint: TimingPointId;
  actionId: string;
  kind:
    | "draw_cards"
    | "draw_then_shuffle_one_hq_into_rd"
    | "draw_then_bottom_one_hq_into_rd"
    | "purge_location_then_draw"
    | "shuffle_hq_archives_into_rd_then_draw"
    | "shuffle_hq_into_rd_then_draw_same_count";
  resolution: "guaranteed" | "corp_deckout_before_completion";
  grossDrawCount: number;
  sourceHqConsumptionCount: number;
  postDrawDispositionCount: number;
  hqCardsRecycledBeforeDrawCount: number;
  archivesCardsRecycledBeforeDrawCount: number;
  rdCardsReplenishedAfterDrawCount: number;
  netHqDelta: number;
  netRdDelta: number;
  netRdConsumption: number;
  visibleDrawReplacementSourceCount: number;
  /** Required lower bound after all preceding deterministic effects. */
  mandatoryBaseDrawCountAfter: number;
  /** Required gross draw before any replacement return at the next mandatory draw. */
  mandatoryGrossDrawCountAfter: number;
  mandatoryVirusDrawCountAfter: number;
};

export type LegalActionPayload = Record<string, string | number | boolean> &
  AbilityPayloadDiscriminators & {
    /** Corp-private proof domain for this exact ICE installation. This is not
     * a certification that either future proof is complete. */
    postInstallRezQuoteDomain?: VisibleCorpIcePostInstallRezQuoteDomain;
    abilityFamily?: PublicAbilityFamily;
    abilityId?: string;
    effectKind?: string;
    /**
     * Engine-certified current quote for a lifecycle action that makes its
     * source leave play and then requires a payment or loses the game.
     */
    cardImplementationLifecycleLeavePlayPaymentAmount?: number;
    cardImplementationLifecycleLeavePlayPaymentStatus?: "payable" | "unpayable";
    /**
     * Engine-certified number of times the currently quoted hosted-credit
     * cash-out payout can still resolve unchanged from the visible source pool
     * this turn. Other click, credit and timing costs remain separate
     * LegalAction facts.
     */
    cardImplementationHostedCreditCashOutMaxUses?: number;
    /** Remaining identical, click-free payouts from this source's advancement
     * counters, including this offer. Each use needs a fresh legal action.
     * The amount is gross income, before any credit-gain debt. */
    cardImplementationAdvancementCashOutMaxUses?: number;
    runnerDrawProjectionSchemaVersion?: typeof RUNNER_DRAW_PROJECTION_SCHEMA_VERSION;
    projectedGrossDrawCount?: number;
    projectedPostDrawDispositionCount?: number;
    projectedNetHandDelta?: number;
    visibleDrawTaxSourceCount?: number;
    runnerRecycleDrawProjectionSchemaVersion?: typeof RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION;
    runnerRecycleDrawProjectionGripBefore?: number;
    runnerRecycleDrawProjectionHeapBefore?: number;
    runnerRecycleDrawProjectionStackBefore?: number;
    runnerRecycleDrawProjectionSourceConsumption?: number;
    runnerRecycleDrawProjectionGrossDrawCount?: number;
    runnerRecycleDrawProjectionNetHandDelta?: number;
    runnerRecycleDrawProjectionNetStackDelta?: number;
    corpZoneTransitionProjectionSchemaVersion?: typeof CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION;
    corpZoneTransitionProjectionComplete?: boolean;
    corpZoneTransitionProjectionSourceCardInstanceId?: CardInstanceId;
    corpZoneTransitionProjectionSourceDefinitionId?: CardDefinitionId;
    corpZoneTransitionProjectionStateVersion?: number;
    corpZoneTransitionProjectionTimingPoint?: TimingPointId;
    corpZoneTransitionProjectionActionId?: string;
    corpZoneTransitionProjectionKind?: CorpZoneTransitionProjection["kind"];
    corpZoneTransitionProjectionResolution?: CorpZoneTransitionProjection["resolution"];
    corpZoneTransitionProjectionGrossDrawCount?: number;
    corpZoneTransitionProjectionSourceHqConsumptionCount?: number;
    corpZoneTransitionProjectionPostDrawDispositionCount?: number;
    corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount?: number;
    corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount?: number;
    corpZoneTransitionProjectionRdCardsReplenishedAfterDrawCount?: number;
    corpZoneTransitionProjectionNetHqDelta?: number;
    corpZoneTransitionProjectionNetRdDelta?: number;
    corpZoneTransitionProjectionNetRdConsumption?: number;
    corpZoneTransitionProjectionVisibleDrawReplacementSourceCount?: number;
    corpZoneTransitionProjectionMandatoryBaseDrawCountAfter?: number;
    corpZoneTransitionProjectionMandatoryGrossDrawCountAfter?: number;
    corpZoneTransitionProjectionMandatoryVirusDrawCountAfter?: number;
    /**
     * Engine-certified actor-private quote for an action that transfers the
     * Runner's currently eligible agenda points to the Corp.
     */
    runnerAgendaPointTransferQuoteSchemaVersion?: typeof RUNNER_AGENDA_POINT_TRANSFER_QUOTE_SCHEMA_VERSION;
    runnerAgendaPointTransferQuoteComplete?: true;
    runnerAgendaPointTransferQuoteStateVersion?: number;
    runnerAgendaPointsTransferredToCorp?: number;
    corpAgendaPointsAfterRunnerTransfer?: number;
    runnerFortIceTrashQuoteSchemaVersion?: typeof RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION;
    runnerFortIceTrashQuoteStateVersion?: number;
    runnerFortIceTrashServerId?: ServerId;
    runnerFortIceTrashRezzedIceCount?: number;
    runnerFortIceTrashTagsAdded?: number;
  };

export type { Cost } from "./action-binding";
