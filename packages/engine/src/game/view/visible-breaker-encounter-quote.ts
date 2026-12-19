import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type VisibleCard,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import {
  icebreakerAbilitiesForDefinition,
  type RuntimeIcebreakerAbility,
} from "../../ability-engine/icebreaker-abilities";
import { icebreakerEncounterStrengthFromFacts } from "../../ability-engine/icebreaker-encounter-strength";

export type VisibleBreakerConsequence =
  | { kind: "trash_source"; sourceLeavesPlay: true }
  | { kind: "return_source_to_grip"; sourceLeavesPlay: true }
  | { kind: "enter_maintenance"; sourceBecomesInactive: true }
  | {
      kind: "lose_stealth_credits";
      amount: number;
      fullDrain?: true;
      trigger: "per_subroutine" | "per_ability_use";
      sourceMode: "single_stealth_card" | "any_stealth_cards";
      optionalIfUnavailable: boolean;
    }
  | { kind: "end_run_after_use" }
  | { kind: "run_end_trash_source_if_used" }
  | { kind: "lose_future_clicks"; amountPerStrength: number }
  | {
      kind: "increase_breaker_strength";
      amount: number;
      duration:
        | "current_encounter"
        | "current_run"
        | "current_turn"
        | "persistent";
    }
  | {
      kind: "set_next_matching_ice_free_break";
      iceSubtype: "sentry";
      amount: number;
      expiresIfNextIceDoesNotMatch: true;
    }
  | {
      kind: "random_break_attempt";
      successResults: number[];
      successProbability: number;
      expectedNetDamage: number;
      maximumNetDamage: number;
      failureDamageType: "net";
      failureDamageEqualsRoll: true;
      limit: "once_per_subroutine_per_encounter";
    }
  | {
      kind: "trash_breaker_check_after_pass";
      dieResultsCausingTrash: number[];
      trigger: "once_per_passed_ice_if_used";
    };

export type VisibleBreakerStateChange =
  | { kind: "add_run_strength"; breakerInstanceId: string; amount: number }
  | {
      kind: "increment_broken_subroutine_count";
      breakerInstanceId: string;
      amount: number;
    }
  | {
      kind: "set_pending_free_break";
      breakerInstanceId: string;
      iceSubtype: "sentry";
      remainingUses: 1;
      mustBeNextEncounteredIce: true;
    };

export type VisibleBreakerEncounterQuote = {
  breakerInstanceId: string;
  iceInstanceId?: string;
  effectiveStrength: number;
  /** Self-wear at completion if this breaker alone broke every subroutine. */
  fullBreakSourceStrain?: number;
  pumpOptions: Array<{
    creditCost: number;
    strengthGain: number;
    duration:
      | "current_encounter"
      | "current_run"
      | "current_turn"
      | "persistent";
    consequences: VisibleBreakerConsequence[];
  }>;
  breakOptions: Array<{
    strengthRequirement?: "ignore" | "equal";
    breakableSubroutineIndexes: number[];
    creditCost: number;
    maximumSubroutinesPerUse: number;
    consequences: VisibleBreakerConsequence[];
  }>;
  coverageStatus: "full" | "partial" | "none" | "requires_selection";
  randomRunStrength?:
    | {
        status: "unresolved";
        minimumStrength: number;
        expectedStrength: number;
        maximumStrength: number;
      }
    | {
        status: "resolved";
        actualStrength: number;
        currentStrengthAdjustment: number;
      };
  stateChangesAfterUse: VisibleBreakerStateChange[];
};

export function visibleBreakerEncounterQuote(params: {
  breakerDefinitionId: CardDefinitionId;
  breakerInstanceId: string;
  breakerStrength: number;
  selectedTargetCardId?: CardInstanceId;
  selectedSubtype?: string;
  iceDefinitionId: CardDefinitionId;
  iceInstanceId?: string;
  iceGeometry?: import("@netgrid/shared").IceEncounterGeometry | undefined;
  iceSubtypes?: readonly string[];
  subroutines?: readonly VisibleEffectiveSubroutine[];
  randomRunStrengthState?:
    | { status: "unresolved" }
    | {
        status: "resolved";
        actualStrength: number;
        currentStrengthAdjustment: number;
      };
}): VisibleBreakerEncounterQuote | undefined {
  const coverage = visibleBreakerCoverageQuote(params);
  if (!coverage) return undefined;
  const currentStrength = effectiveStrength(params);
  if (currentStrength === undefined) return undefined;
  const { breakOptions, coverageStatus } = coverage;
  const abilities = icebreakerAbilitiesForDefinition(
    CARD_DEFINITIONS_BY_ID[params.breakerDefinitionId]!,
  );
  const breakAbilities = abilities.filter(
    (ability) => ability.type === "break_subroutine",
  );
  const pumpOptions = abilities
    .filter((ability) => ability.type === "pump_strength")
    .map((ability) => ({
      creditCost: ability.cost.credits ?? 0,
      strengthGain: ability.amount!,
      duration: durationFor(ability.strengthDuration),
      consequences: [
        {
          kind: "increase_breaker_strength" as const,
          amount: ability.amount!,
          duration: durationFor(ability.strengthDuration),
        },
        ...(ability.pumpConsequences ?? []).map((consequence) => ({
          kind: consequence.kind,
          amountPerStrength: consequence.amountPerStrength,
        })),
      ],
    }));
  const stateChangesAfterUse = stateChangesFor(
    params.breakerInstanceId,
    breakAbilities,
  );
  const hasRunStartRandomStrength = abilities.some((ability) =>
    ability.specialEffects?.some(
      (effect) => effect.kind === "run_start_random_strength_bonus",
    ),
  );
  if (hasRunStartRandomStrength && !params.randomRunStrengthState)
    return undefined;
  assertResolvedRandomRunStrengthConsistency(params);
  const fullBreakSourceStrain = cardImplementationForDefinitionId(
    params.breakerDefinitionId,
  )?.encounterCompletionIceCounters?.sourceStrain;
  return {
    ...(fullBreakSourceStrain !== undefined ? { fullBreakSourceStrain } : {}),
    breakerInstanceId: params.breakerInstanceId,
    ...(params.iceInstanceId ? { iceInstanceId: params.iceInstanceId } : {}),
    effectiveStrength: currentStrength,
    pumpOptions,
    breakOptions,
    coverageStatus,
    ...(hasRunStartRandomStrength
      ? {
          randomRunStrength:
            params.randomRunStrengthState?.status === "resolved"
              ? {
                  status: "resolved",
                  actualStrength: params.randomRunStrengthState.actualStrength,
                  currentStrengthAdjustment:
                    params.randomRunStrengthState.currentStrengthAdjustment,
                }
              : {
                  status: "unresolved",
                  minimumStrength: 1,
                  expectedStrength: 3.5,
                  maximumStrength: 6,
                },
        }
      : {}),
    stateChangesAfterUse,
  };
}

export type VisibleBreakerCoverageQuote = Pick<
  VisibleBreakerEncounterQuote,
  "breakOptions" | "coverageStatus"
>;

/** Structural break coverage only; no current strength or future die roll is inferred. */
export function visibleBreakerCoverageQuote(params: {
  breakerDefinitionId: CardDefinitionId;
  selectedSubtype?: string;
  iceDefinitionId: CardDefinitionId;
  iceSubtypes?: readonly string[];
  subroutines?: readonly VisibleEffectiveSubroutine[];
}): VisibleBreakerCoverageQuote | undefined {
  const breaker = CARD_DEFINITIONS_BY_ID[params.breakerDefinitionId];
  if (!breaker) return undefined;
  const ice = CARD_DEFINITIONS_BY_ID[params.iceDefinitionId];
  const iceSubtypes = params.iceSubtypes ?? ice?.subtypes;
  if (!iceSubtypes) return undefined;
  const abilities = icebreakerAbilitiesForDefinition(breaker);
  const subroutines = params.subroutines ?? [];
  const breakAbilities = abilities.filter(
    (ability) => ability.type === "break_subroutine",
  );
  if (breakAbilities.length === 0) return undefined;
  const breakOptions = breakAbilities.flatMap((ability) => {
    const indexes = subroutines
      .map((subroutine, index) =>
        breakAbilityMatches(
          ability,
          params.selectedSubtype,
          params.iceDefinitionId,
          iceSubtypes,
          subroutine,
        )
          ? index
          : -1,
      )
      .filter((index) => index >= 0);
    const matchesIce =
      subroutines.length > 0
        ? indexes.length > 0
        : breakAbilityMatches(
            ability,
            params.selectedSubtype,
            params.iceDefinitionId,
            iceSubtypes,
          );
    if (!matchesIce) return [];
    return [
      {
        breakableSubroutineIndexes: indexes,
        creditCost: ability.cost.credits ?? 0,
        maximumSubroutinesPerUse: Math.max(1, ability.count ?? 1),
        ...(ability.strengthRequirement
          ? { strengthRequirement: ability.strengthRequirement }
          : {}),
        consequences: consequencesFor(ability),
      },
    ];
  });
  const unresolvedSelection =
    !params.selectedSubtype &&
    breakAbilities.some((ability) => ability.selectedIceSubtypeFromBreaker);
  const breakable = new Set(
    breakOptions.flatMap((option) => option.breakableSubroutineIndexes),
  );
  const coverageStatus = unresolvedSelection
    ? "requires_selection"
    : breakOptions.length === 0
      ? "none"
      : subroutines.length > 0 && breakable.size < subroutines.length
        ? "partial"
        : "full";
  return { breakOptions, coverageStatus };
}

function assertResolvedRandomRunStrengthConsistency(params: {
  breakerStrength: number;
  randomRunStrengthState?:
    | { status: "unresolved" }
    | {
        status: "resolved";
        actualStrength: number;
        currentStrengthAdjustment: number;
      };
}): void {
  const state = params.randomRunStrengthState;
  if (state?.status !== "resolved") return;
  const visibleStrength = Math.floor(params.breakerStrength);
  const expectedVisibleStrength =
    state.actualStrength + state.currentStrengthAdjustment;
  if (visibleStrength !== expectedVisibleStrength) {
    throw new Error(
      "Aufgeloeste zufaellige Breakerstaerke stimmt nicht mit der sichtbaren Staerke ueberein.",
    );
  }
}

export function withCurrentBreakerEncounter(
  card: VisibleCard,
  ice: VisibleCard | undefined,
  quote: VisibleEffectiveIceRunQuote | undefined,
): VisibleCard {
  if (
    !ice?.known ||
    !card.known ||
    card.type !== "program" ||
    !card.subtypes?.includes("icebreaker") ||
    !card.rezzed ||
    card.maintenance ||
    card.strength === undefined
  )
    return card;
  if (
    card.definitionId === undefined ||
    ice.definitionId === undefined ||
    !ice.subtypes ||
    !quote ||
    quote.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId
  )
    throw new Error("breaker_display_encounter_ice_quote_invalid");
  const strength = effectiveStrength({
    breakerDefinitionId: card.definitionId,
    breakerStrength: card.strength,
    ...(card.selectedTargetCardId !== undefined
      ? { selectedTargetCardId: card.selectedTargetCardId }
      : {}),
    iceInstanceId: ice.instanceId,
    iceSubtypes: ice.subtypes,
    iceGeometry: quote.iceGeometry,
  });
  if (strength === undefined || !Number.isSafeInteger(strength))
    throw new Error("breaker_display_encounter_strength_quote_invalid");
  return {
    ...card,
    currentBreakerEncounter: { iceInstanceId: ice.instanceId, strength },
  };
}

function effectiveStrength(params: {
  breakerDefinitionId: CardDefinitionId;
  breakerStrength: number;
  selectedTargetCardId?: CardInstanceId;
  iceInstanceId?: string;
  iceSubtypes?: readonly string[];
  iceGeometry?: import("@netgrid/shared").IceEncounterGeometry | undefined;
}): number | undefined {
  const bonus = icebreakerEncounterStrengthFromFacts(
    params.breakerDefinitionId,
    params,
  );
  return bonus === undefined
    ? undefined
    : Math.floor(params.breakerStrength) + bonus;
}

function breakAbilityMatches(
  ability: ReturnType<typeof icebreakerAbilitiesForDefinition>[number],
  selectedSubtype: string | undefined,
  iceDefinitionId: CardDefinitionId,
  iceSubtypes: readonly string[],
  subroutine?: VisibleEffectiveSubroutine,
): boolean {
  if (ability.type !== "break_subroutine" || subroutine?.runnerBreakProhibited) return false;
  if (ability.selectedIceSubtypeFromBreaker)
    return (
      selectedSubtype !== undefined && hasSubtype(iceSubtypes, selectedSubtype)
    );
  if (ability.iceSubtype && !hasSubtype(iceSubtypes, ability.iceSubtype))
    return false;
  if (
    ability.iceDefinitionIds &&
    !ability.iceDefinitionIds.includes(iceDefinitionId)
  )
    return false;
  if (
    ability.iceSubtypes &&
    !ability.iceSubtypes.some((subtype) => hasSubtype(iceSubtypes, subtype))
  )
    return false;
  if (ability.subroutineBreakTags) {
    if (!subroutine) return false;
    const tags = new Set(
      [
        ...(subroutine.breakTags ?? []),
        ...(subroutine.type === "initiate_trace" ? ["trace"] : []),
      ].map(key),
    );
    return ability.subroutineBreakTags.some((tag) => tags.has(key(tag)));
  }
  return true;
}

function consequencesFor(
  ability: RuntimeIcebreakerAbility,
): VisibleBreakerConsequence[] {
  const result: VisibleBreakerConsequence[] = [];
  if (ability.additionalCost?.kind === "enter_maintenance")
    result.push({ kind: "enter_maintenance", sourceBecomesInactive: true });
  if (ability.additionalCost?.kind === "trash_source")
    result.push({ kind: "trash_source", sourceLeavesPlay: true });
  if (ability.postBreakStealthLoss !== undefined)
    result.push({
      kind: "lose_stealth_credits",
      amount: ability.postBreakStealthLoss,
      trigger: requiredStealthLossTrigger(ability),
      sourceMode: requiredStealthLossSourceMode(ability),
      optionalIfUnavailable: requiredStealthLossOptionality(ability),
    });
  if (ability.drainAllStealthOnUse)
    result.push({
      kind: "lose_stealth_credits",
      amount: 0,
      fullDrain: true,
      trigger: "per_ability_use",
      sourceMode: "any_stealth_cards",
      optionalIfUnavailable: true,
    });
  if (ability.returnsSourceToGripOnBreak)
    result.push({ kind: "return_source_to_grip", sourceLeavesPlay: true });
  if (ability.onUseEndRun) result.push({ kind: "end_run_after_use" });
  for (const effect of ability.specialEffects ?? []) {
    if (effect.kind === "run_end_trash_source_if_used")
      result.push({ kind: "run_end_trash_source_if_used" });
    if (effect.kind === "set_next_sentry_free_break_after_fully_breaking_wall")
      result.push({
        kind: "set_next_matching_ice_free_break",
        iceSubtype: "sentry",
        amount: 1,
        expiresIfNextIceDoesNotMatch: true,
      });
    if (effect.kind === "random_break_or_damage")
      result.push({
        kind: "random_break_attempt",
        successResults: [...effect.successDieResults],
        successProbability: effect.successDieResults.length / 6,
        expectedNetDamage: expectedFailureDamage(effect.successDieResults, 6),
        maximumNetDamage: effect.maxFailureDamage,
        failureDamageType: "net",
        failureDamageEqualsRoll: true,
        limit: "once_per_subroutine_per_encounter",
      });
    if (effect.kind === "post_encounter_self_trash_check")
      result.push({
        kind: "trash_breaker_check_after_pass",
        dieResultsCausingTrash: [...effect.trashDieResults],
        trigger: "once_per_passed_ice_if_used",
      });
  }
  return result;
}

function requiredStealthLossSourceMode(
  ability: RuntimeIcebreakerAbility,
): "single_stealth_card" | "any_stealth_cards" {
  if (ability.postBreakStealthLossSourceMode)
    return ability.postBreakStealthLossSourceMode;
  throw new Error("Breaker-Stealth-Verlust hat keinen Quellenmodus.");
}

function requiredStealthLossTrigger(
  ability: RuntimeIcebreakerAbility,
): "per_subroutine" | "per_ability_use" {
  if (ability.postBreakStealthLossTrigger)
    return ability.postBreakStealthLossTrigger;
  throw new Error("Breaker-Stealth-Verlust hat keinen Ausloeser.");
}

function requiredStealthLossOptionality(
  ability: RuntimeIcebreakerAbility,
): boolean {
  if (ability.postBreakStealthLossOptionalIfUnavailable !== undefined)
    return ability.postBreakStealthLossOptionalIfUnavailable;
  throw new Error("Breaker-Stealth-Verlust hat keine Verfuegbarkeitssemantik.");
}

function expectedFailureDamage(
  successResults: readonly number[],
  dieSides: number,
): number {
  const success = new Set(successResults);
  return Array.from({ length: dieSides }, (_, index) => index + 1).reduce(
    (sum, result) => sum + (success.has(result) ? 0 : result / dieSides),
    0,
  );
}

function stateChangesFor(
  breakerInstanceId: string,
  abilities: readonly RuntimeIcebreakerAbility[],
): VisibleBreakerStateChange[] {
  const effects = abilities.flatMap((ability) => ability.specialEffects ?? []);
  const changes: VisibleBreakerStateChange[] = [];
  if (
    effects.some(
      (effect) =>
        effect.kind === "strength_bonus_per_successful_break_this_run",
    )
  )
    changes.push(
      { kind: "add_run_strength", breakerInstanceId, amount: 1 },
      {
        kind: "increment_broken_subroutine_count",
        breakerInstanceId,
        amount: 1,
      },
    );
  if (
    effects.some(
      (effect) =>
        effect.kind === "set_next_sentry_free_break_after_fully_breaking_wall",
    )
  )
    changes.push({
      kind: "set_pending_free_break",
      breakerInstanceId,
      iceSubtype: "sentry",
      remainingUses: 1,
      mustBeNextEncounteredIce: true,
    });
  return changes;
}

function durationFor(
  duration: "current_encounter" | "current_run" | "current_turn" | undefined,
): "current_encounter" | "current_run" | "current_turn" | "persistent" {
  return duration === "current_run"
    ? "current_run"
    : duration === "current_turn"
      ? "current_turn"
      : "current_encounter";
}
function key(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}
function hasSubtype(subtypes: readonly string[], expected: string): boolean {
  return subtypes.some((subtype) => key(subtype) === key(expected));
}
