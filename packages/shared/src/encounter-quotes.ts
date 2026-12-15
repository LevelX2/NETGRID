import type { CardInstanceId, CardDefinitionId, RunId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";

/**
 * Engine-certified run projection for one currently unrezzed, installed ICE
 * after a fixed rez in the current board state. Normally Corp-private; the
 * Runner receives it only on run.approachedIce during that ICE's expose
 * viewing continuation, after its identity was shown by the Engine.
 *
 * Incomplete quotes intentionally expose no projected run effect. Consumers
 * must not reconstruct it from printed definitions, card text, or AI hints.
 */
export type VisibleCorpIcePostRezRunQuote =
  | {
      context: "installed_post_rez";
      cardId: CardInstanceId;
      iceDefinitionId: CardDefinitionId;
      targetServerId: Exclude<ServerId, "new_remote">;
      projectedServerId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: false;
      reason:
        | "rez_payment_choice_required"
        | "variable_rez_choice_required"
        | "on_rez_lifecycle_projection_required"
        | "active_run_context"
        | "effective_run_projection_unavailable";
    }
  | {
      context: "installed_post_rez";
      cardId: CardInstanceId;
      iceDefinitionId: CardDefinitionId;
      targetServerId: Exclude<ServerId, "new_remote">;
      projectedServerId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: true;
      effectiveRunQuote: VisibleEffectiveIceRunQuote;
      /** Fixed inner-ICE continuation after this run's outer bypass soak. */
      bypassContinuation?: {
        runId: RunId;
        outerIceId: CardInstanceId;
        rezCredits: number;
      };
      /** Marginal fixed inner ICE if the intervening outer layers stay unrezzed. */
      unrezzedOuterContinuation?: {
        runId: RunId;
        skippedIceIds: CardInstanceId[];
        assumption: "outer_ice_remain_unrezzed";
      };
      /** Canonical public Corp credit-only lifecycle outcome before rez payment. */
      creditGainOnRez?: {
        creditsBefore: number;
        creditGain: number;
        creditsAfter: number;
      };
      /** One optional paid ETR at the next encounter; never a free rez effect. */
      paidEncounterDefense?: {
        creditCost: number;
        exchange: VisibleCorpIceRezResourceExchangeQuote;
      };
    };

/**
 * Engine-certified current-run resource exchange for a legal Corp ICE rez.
 *
 * The quote deliberately stays side-safe: it may only describe an installed
 * Runner card that is already visible to the Corp. An incomplete quote carries
 * no inferred cost or effect, so consumers cannot fall back to printed card
 * data or card hints.
 */
export type VisibleCorpIceRezResourceExchangeQuote =
  | {
      context: "installed";
      cardId: CardInstanceId;
      targetServerId: Exclude<ServerId, "new_remote">;
      projectedServerId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: false;
      reason:
        | "not_current_approached_ice"
        | "current_encounter_bypassed"
        | "effective_run_projection_unavailable"
        | "no_hard_end_the_run_subroutine"
        | "unsupported_encounter_cost_projection"
        | "visible_runner_break_projection_unknown";
    }
  | {
      context: "installed";
      cardId: CardInstanceId;
      targetServerId: Exclude<ServerId, "new_remote">;
      projectedServerId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: true;
      hardEndTheRunSubroutineCount: number;
      runnerBreak: {
        breakerCardId: CardInstanceId;
        breakerDefinitionId: CardDefinitionId;
        requiredCredits: number;
        pumpCredits: number;
        breakCredits: number;
        breakUses: number;
        /** Unrestricted credits required after current run-only pools apply. */
        normalCreditsRequired: number;
        /** Current run-only or restricted credits applied before that amount. */
        nonNormalRunCreditsApplied: number;
        canPayFromCurrentCredits: boolean;
        paymentEvidenceSource: "engine_icebreaker_ability";
        consumedCards: Array<{
          cardId: CardInstanceId;
          definitionId: CardDefinitionId;
          kind: "trash_at_run_end_after_break";
          evidenceSource: "engine_icebreaker_ability";
        }>;
        randomConsequences?: Array<{
          cardId: CardInstanceId;
          definitionId: CardDefinitionId;
          kind: "post_encounter_self_trash_check";
          numerator: number;
          denominator: number;
          evidenceSource: "engine_icebreaker_ability";
        }>;
      };
      runnerBreakUnavailable?: never;
    }
  | {
      context: "installed";
      cardId: CardInstanceId;
      targetServerId: Exclude<ServerId, "new_remote">;
      projectedServerId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: true;
      hardEndTheRunSubroutineCount: number;
      runnerBreak?: never;
      runnerBreakUnavailable: {
        reason: "no_visible_eligible_breaker";
        evidenceSource: "engine_icebreaker_ability";
      };
    };

export type VisibleCorpIceRezActionResourceExchangeQuote = {
  actionId: string;
  quote: VisibleCorpIceRezResourceExchangeQuote;
};

/** Exact current trace defense after the action-bound ICE rez. */
export type VisibleCorpTraceIceRezQuote = {
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  runId: RunId;
  rezCredits: number;
  variableValue?: number;
  corpBid: 0;
  corpTraceStrength: number;
  maximumRunnerTraceStrength: number;
  runnerCanBreak: boolean;
  guaranteedRunEnd: boolean;
};

export type VisibleCorpPassTaxRezQuote = {
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  stateVersion: number;
  runId: RunId;
  rezCredits: number;
  creditsPerPass: number;
  remainingPasses: number;
  remainingPassCredits: number;
  runnerSpendableCredits: number;
};

/** Exact legal paid ETR addition and the visible response to its new subroutine. */
export type VisibleCorpEncounterDefenseQuote =
  | {
      kind: "add_end_the_run";
      actionId: string;
      creditCost: number;
      existingUnbrokenEndTheRunCount: number;
      exchange: VisibleCorpIceRezResourceExchangeQuote;
    }
  | VisibleCorpEncounterStrengthQuote;

/** Encounter-end consequence; the marker applies if its exact ICE remains installed. */
export type VisibleEncounterStrengthEncounterEndCounter = {
  counterType: "strain";
  amount: number;
  counterEffect: {
    kind: "ice_strength";
    amountPerCounter: number;
    minimumStrength: 0;
  };
};

/** Current, Corp-private repair action and conditional next-encounter exchange.
 * It does not certify that the Runner will attack this fort. */
export type VisibleCorpIceCounterRepairQuote = {
  schemaVersion: 1;
  kind: "repair_ice_counters";
  condition: "same_board_and_visible_runner_budget";
  actionId: string;
  stateVersion: number;
  capabilityKey: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  targetServerId: Exclude<ServerId, "new_remote">;
  counterType: "strain";
  countersRemoved: number;
  creditCost: number;
  clickCost: number;
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      corpCreditsAfter: number;
      corpClicksAfter: number;
      remainingEndTheRunCount: number;
      before: VisibleEffectiveIceRunQuote;
      after: VisibleEffectiveIceRunQuote;
      beforeExchange: VisibleCorpIceRezResourceExchangeQuote | null;
      afterExchange: VisibleCorpIceRezResourceExchangeQuote | null;
    }
);

/** Corp-private conditional preparation bound to the current install/rez offer.
 * It guarantees neither a future action nor an unchanged future Runner budget. */
export type VisibleCorpEncounterStrengthPreparationQuote = {
  schemaVersion: 1;
  kind: "prepare_encounter_strength";
  condition: "same_board_and_visible_runner_budget";
  context: "install" | "rez";
  actionId: string;
  stateVersion: number;
  runId: RunId | null;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote"> | null;
  targetServerId: ServerId;
  iceOrder: CardInstanceId[];
  capabilityKey: string;
  sourceTrashed: boolean;
  expires: "encounter_end";
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      targetIceInstanceId: CardInstanceId;
      targetDefinitionId: CardDefinitionId;
      actionCredits: number;
      actionClicks: number;
      rezCredits: number;
      activationCredits: number;
      corpCreditsAfterPreparationAndUse: number;
      encounterEndCounter: VisibleEncounterStrengthEncounterEndCounter | null;
      remainingEndTheRunCount: number;
      before: VisibleEffectiveIceRunQuote;
      after: VisibleEffectiveIceRunQuote;
      beforeExchange: VisibleCorpIceRezResourceExchangeQuote;
      afterExchange: VisibleCorpIceRezResourceExchangeQuote;
    }
);

type TemporaryEncounterExchange<T> = T extends unknown
  ? Omit<T, "context"> & { context: "temporary_encounter"; runId: RunId }
  : never;

/** The same Engine payment facts with the actual encounter location binding. */
export type VisibleCorpEncounterBreakExchangeQuote =
  | VisibleCorpIceRezResourceExchangeQuote
  | TemporaryEncounterExchange<VisibleCorpIceRezResourceExchangeQuote>;

/** Corp-private counterfactual of an offered current-encounter ability or choice. */
export type VisibleCorpEncounterStrengthQuote = {
  kind:
    | "ice_strength"
    | "ice_strength_protection"
    | "ice_subroutine_augmentation";
  schemaVersion: 1;
  actionId: string;
  capabilityKey: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  targetIceInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  targetServerId: Exclude<ServerId, "new_remote">;
  runId: RunId;
  stateVersion: number;
  creditCost: number;
  sourceTrashed: boolean;
  expires: "encounter_end";
  remainingEndTheRunCount: number;
  /** Public option within a bound paid encounter choice. */
  choiceOptionId?: string;
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      corpCreditsAfter: number;
      encounterEndCounter: VisibleEncounterStrengthEncounterEndCounter | null;
      /** Present for an optional encounter choice: binds the current board,
       * while before/after certify the resolved decline/use alternatives. */
      beforeChoice?: VisibleEffectiveIceRunQuote;
      before: VisibleEffectiveIceRunQuote;
      after: VisibleEffectiveIceRunQuote;
      beforeExchange: VisibleCorpEncounterBreakExchangeQuote | null;
      afterExchange: VisibleCorpEncounterBreakExchangeQuote | null;
    }
);
