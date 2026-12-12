import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { VisibleCard } from "./visible-card";
import type { VisibleCorpIcePostRezRunQuote } from "./encounter-quotes";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";
import type { VisibleCorpRezCostQuote } from "./rez-quotes";

/** Public input basis only. This does not project a Runner action or a turn. */
export type MaintenanceEntryRigCard = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  strength: number | null;
  strengthAfterEncounter: number | null;
  hostedOn: CardInstanceId | null;
  subtypes: string[];
  pools: Array<{
    id: string;
    amount: number;
    kind: "stored_credit" | "restricted_credit" | "recurring_credit";
    capacity: number | null;
    requiresHostedBreaker: boolean;
    requiresSelf: boolean;
    uses: string[];
    refresh: null | { timing: string; behavior: string };
  }>;
};
export type MaintenanceEntryBreaker = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  effectiveStrength: number;
  subtypes: string[];
  pumps: Array<{ creditCost: number; strengthGain: number }>;
  breaks: Array<{
    indexes: number[];
    creditCost: number;
    maximumSubroutinesPerUse: number;
  }>;
};
export type MaintenanceEntryIdentity = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  counters: Record<string, number>;
};
/** The current own ICE remains unrezzed. The second profile is conditional,
 * backed by the existing private fixed-rez price and post-rez projection. */
export type MaintenanceEntryRezProfile = {
  kind: "current" | "fixed_rez";
  rezIceInstanceId: CardInstanceId | null;
  additionalRezCredits: number;
};
export type MaintenanceEntryIce = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  subtypes: string[];
  currentRezzed: boolean;
  runQuote: VisibleEffectiveIceRunQuote;
  breakers: MaintenanceEntryBreaker[];
  fixedRez: null | {
    costQuote: Extract<
      VisibleCorpRezCostQuote,
      { context: "installed"; complete: true; costKind: "fixed" }
    >;
    postRezQuote: Extract<VisibleCorpIcePostRezRunQuote, { complete: true }>;
  };
};
export type MaintenanceEntryFacts =
  | {
      complete: false;
      reason:
        | "multiple_unrezzed_ice"
        | "uncertified_rez_composition"
        | "unsupported_entry_mechanics"
        | "unsupported_breaker_effect"
        | "unproven_runner_visibility"
        | "entry_domain_limit";
    }
  | {
      complete: true;
      domain: "static_fixed_rez_profiles_etr_damage_paystop_next_lock_v2";
      condition: "same_prepared_board_rig_and_cash_no_intervening_actions";
      runnerHandCount: number;
      badPublicityCredits: number;
      identities: {
        corp: MaintenanceEntryIdentity;
        runner: MaintenanceEntryIdentity;
      };
      preparedRootOrder: CardInstanceId[];
      rig: MaintenanceEntryRigCard[];
      /** Null only when no conditional rez exists. */
      rezComposition: null | { status: "independent_fixed_branches" };
      /** One current profile, plus exactly one fixed-rez profile if applicable.
       * These are separate own choices, never one globally maximized wallet. */
      profiles: MaintenanceEntryRezProfile[];
      /** Actual encounter order, outermost first. Skip unrezzed rows in the
       * current profile; a skipped row never consumes a next-encounter lock. */
      ice: MaintenanceEntryIce[];
    };

/** One projection used by the Engine producer and the read-only Actor binder.
 * Cosmetic labels and unrelated card fields are not a second rule source. */
export function maintenanceEntryRigBasis(
  cards: readonly VisibleCard[],
): MaintenanceEntryRigCard[] {
  return cards.map((c) => ({
    instanceId: c.instanceId,
    definitionId: c.definitionId!,
    strength: c.strength === undefined ? null : c.strength,
    strengthAfterEncounter:
      c.strengthAfterEncounter === undefined ? null : c.strengthAfterEncounter,
    hostedOn: c.hostedOn ?? null,
    subtypes: [...(c.subtypes ?? [])],
    pools: (c.counterDisplays ?? []).flatMap((d) =>
      d.creditPool
        ? [
            {
              id: d.id,
              amount: d.amount,
              kind: d.creditPool.kind,
              capacity:
                d.creditPool.capacity === undefined
                  ? null
                  : d.creditPool.capacity,
              requiresHostedBreaker:
                d.creditPool.requireHostedBreakerForIcebreakerUse === true,
              requiresSelf:
                d.creditPool.requireSelfBreakerForIcebreakerUse === true,
              uses: [...(d.creditPool.uses ?? [])],
              refresh: d.creditPool.refresh
                ? { ...d.creditPool.refresh }
                : null,
            },
          ]
        : [],
    ),
  }));
}
export function maintenanceEntryIdentityBasis(
  card: VisibleCard,
): MaintenanceEntryIdentity {
  return {
    instanceId: card.instanceId,
    definitionId: card.definitionId!,
    counters: { ...(card.counters ?? {}) },
  };
}
