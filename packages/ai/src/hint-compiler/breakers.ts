import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { AiRuntimeValueHints, AiCardHint } from "../ai-hint-contracts";
import { closedPlanningValue } from "./values";
import { KNOWN_HINT_BREAKER_COVERAGES } from "../hint-ontology";

export function deriveMechanicalValueHints(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): AiRuntimeValueHints {
  const result: AiRuntimeValueHints = {};
  for (const ability of engine.abilities ?? [])
    for (const effect of ability.effects ?? [])
      if (
        effect.kind === "add_hosted_credits" &&
        effect.perControllerCredits === undefined
      )
        result.economy = effect.amount;
  for (const effect of engine.lifecycle?.on_install ?? [])
    if (effect.kind === "gain_credits" && effect.per === undefined)
      result.installCreditGain = effect.amount;
  for (const entry of engine.lifecycle?.start_of_runner_turn ?? [])
    for (const effect of entry.effects)
      if (effect.kind === "lose_credits" && effect.amount !== undefined)
        result.startOfTurnCreditLoss = effect.amount;
  for (const effect of engine.lifecycle?.on_leave_play ?? [])
    if (effect.kind === "pay_credits_or_lose_game")
      result.leavePlayPayCost = effect.amount;
  for (const access of engine.accessEffects ?? [])
    for (const effect of access.effects)
      if (
        effect.kind === "damage" ||
        effect.kind === "damage_with_runner_prevention_surcharge"
      )
        result.damage = Math.max(result.damage ?? 0, effect.amount);
      else if (effect.kind === "damage_from_source_advancement_counters")
        result.damage = Math.max(result.damage ?? 0, effect.minimumAmount);
  return result;
}

export function deriveBreakerProfile(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): AiCardHint["breakerProfile"] {
  const abilities = engine.icebreakerAbilities;
  if (abilities === undefined) return undefined;
  const breaker = abilities.find(
    (ability) => ability.kind === "break_subroutine",
  );
  const pump = abilities.find(
    (ability) => ability.kind === "increase_strength",
  );
  if (breaker?.kind !== "break_subroutine") return undefined;
  const tieredBreaks = abilities.filter((a) => a.kind === "break_subroutine");
  if (
    engine.icebreakerCreditSourceRestriction === "stealth" &&
    tieredBreaks.length > 1 &&
    new Set(tieredBreaks.map((a) => a.cost.amount)).size > 1 &&
    tieredBreaks.every(
      (a) =>
        a.matches.kind === "ice_subtype" ||
        a.matches.kind === "ice_subtype_any_of",
    )
  ) {
    // Unequal subtype prices stay in the native quotes, not one scalar hint.
    const { breakCost: _, ...profile } = breakerProfileWithoutPump(
      engine,
      breaker,
    );
    return {
      ...profile,
      coverage: [
        ...new Set(
          tieredBreaks.flatMap((a) => breakerCoverageForMatches(a.matches)),
        ),
      ],
      ...(pump?.kind === "increase_strength"
        ? { pumpCost: pump.cost.amount, pumpStrengthAmount: pump.amount }
        : {}),
    };
  }

  if (
    pump?.kind !== "increase_strength" &&
    breaker.special?.kind === "run_start_random_strength_bonus" &&
    breaker.matches.kind === "ice_subtype"
  )
    return {
      coverage: [
        closedPlanningValue(
          breakerCoverageForSubtype(breaker.matches.subtype),
          KNOWN_HINT_BREAKER_COVERAGES,
          "breaker_coverage",
        ),
      ],
      breakCost: breaker.cost.amount,
      sideEffects: ["random_failure"],
    };
  if (pump?.kind !== "increase_strength")
    return {
      ...breakerProfileWithoutPump(engine, breaker),
      ...(breaker.special?.kind === "blink_random_break_or_net_damage"
        ? {
            sideEffects: ["random_failure"],
            randomOutcome: {
              kind: "random_break_or_damage",
              successProbabilityPerAttempt: 0.5,
              failureDamageType: "net",
              maxSingleFailureDamage: 3,
            },
          }
        : {}),
    };
  if (breaker.matches.kind === "selected_ice_subtype")
    return {
      // A choice from visible ICE offers no static primary-type coverage in a deck.
      ...(engine.icebreakerSubtypeChange?.fromRezzedIce
        ? { coverage: ["unknown_special" as const] }
        : {
            configurableCoverage: true,
            coverageCandidates: [
              ...(engine.installTargetBinding?.kind ===
              "choose_icebreaker_subtype_on_install"
                ? (engine.installTargetBinding.choices ?? [])
                : (engine.icebreakerSubtypeChange?.choices ?? [])),
            ],
          }),
      breakCost: breaker.cost.amount,
      ...(breaker.count === undefined && breaker.breakTarget === undefined
        ? { maxSubroutinesPerBreak: 1 }
        : {
            maxSubroutinesPerBreak: breaker.breakTarget
              ? Number.MAX_SAFE_INTEGER
              : breaker.count!,
            multiSubroutineBreak:
              breaker.breakTarget !== undefined || breaker.count! > 1,
          }),
      pumpCost: pump.cost.amount,
      pumpStrengthAmount: pump.amount,
      ...(engine.icebreakerSubtypeChange?.limit === "once_until_selected"
        ? { oneTimeModeChoice: true }
        : { reconfigurableType: engine.icebreakerSubtypeChange !== undefined }),
      ...(breaker.onSuccessfulBreak?.some(
        (effect) => effect.kind === "lose_bits_from_stealth_sources",
      )
        ? { sideEffects: ["stealth_loss"] }
        : {}),
    };
  if (breaker.matches.kind === "any")
    return {
      coverage: ["universal"],
      ...(breaker.onUse?.some((effect) => effect.kind === "end_run")
        ? { emergencyCoverage: true, sideEffects: ["ends_run_after_use"] }
        : {}),
      breakCost: breaker.cost.amount,
      ...(engine.characteristics.strength.kind === "fixed"
        ? { baseStrength: engine.characteristics.strength.value }
        : {}),
      ...(breaker.onUse?.some(
        (effect) => effect.kind === "drain_all_stealth_credits",
      )
        ? { sideEffects: ["stealth_loss"] }
        : {}),
      ...(breaker.additionalCost?.kind === "trash_source" &&
      breaker.breakTarget === "all_matching_subroutines"
        ? {
            maxSubroutinesPerBreak: Number.MAX_SAFE_INTEGER,
            multiSubroutineBreak: true,
          }
        : { maxSubroutinesPerBreak: 1 }),
      pumpCost: pump.cost.amount,
      pumpStrengthAmount: pump.amount,
      ...(breaker.special?.kind === "run_end_trash_source_if_used"
        ? {
            restrictions: ["trashes_self_at_end_of_run_after_break_use"],
            sideEffects: ["program_trash_risk"],
          }
        : breaker.special?.kind === "bartmoss_post_encounter_self_trash_check"
          ? { sideEffects: ["program_trash_risk"] }
          : {}),
    };
  if (breaker.matches.kind !== "ice_subtype")
    return {
      ...breakerProfileWithoutPump(engine, breaker),
      pumpCost: pump.cost.amount,
      pumpStrengthAmount: pump.amount,
    };
  return {
    coverage: [
      closedPlanningValue(
        breakerCoverageForSubtype(breaker.matches.subtype),
        KNOWN_HINT_BREAKER_COVERAGES,
        "breaker_coverage",
      ),
    ],
    breakCost: breaker.cost.amount,
    ...(engine.installTargetBinding === undefined &&
    engine.icebreakerEncounterStrengthBonus === undefined &&
    engine.icebreakerSubtypeChange === undefined &&
    engine.characteristics.strength.kind === "fixed"
      ? { baseStrength: engine.characteristics.strength.value }
      : {}),
    ...(engine.installTargetBinding === undefined &&
    engine.icebreakerEncounterStrengthBonus === undefined &&
    engine.icebreakerSubtypeChange === undefined
      ? breaker.count === undefined && breaker.breakTarget === undefined
        ? { maxSubroutinesPerBreak: 1 }
        : {
            maxSubroutinesPerBreak: breaker.breakTarget
              ? Number.MAX_SAFE_INTEGER
              : breaker.count!,
            multiSubroutineBreak:
              breaker.breakTarget !== undefined || breaker.count! > 1,
          }
      : {}),
    pumpCost: pump.cost.amount,
    pumpStrengthAmount: pump.amount,
    ...(breaker.special?.kind === "once_per_run_break_tag_and_all_stealth_loss"
      ? {
          restrictions: ["first_sentry_break_each_run_gives_runner_tag"],
          sideEffects: ["stealth_loss"],
        }
      : breaker.onSuccessfulBreak?.some(
            (effect) => effect.kind === "lose_bits_from_stealth_sources",
          )
        ? { sideEffects: ["stealth_loss"] }
        : pump.duration === "current_turn"
          ? { sideEffects: ["temporary_strength"] }
          : {}),
    targetedIceBonus: engine.installTargetBinding !== undefined,
    strengthBonusVsChosenIce:
      engine.icebreakerEncounterStrengthBonus?.kind ===
      "against_selected_installed_ice",
  };
}

export function breakerCoverageForSubtype(
  subtype: string,
): (typeof KNOWN_HINT_BREAKER_COVERAGES)[number] {
  if (subtype === "barrier") return "wall";
  if (subtype === "code_gate" || subtype === "sentry") return subtype;
  return closedPlanningValue(
    subtype,
    KNOWN_HINT_BREAKER_COVERAGES,
    "breaker_coverage",
  );
}

function breakerProfileWithoutPump(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
  breaker: Extract<
    NonNullable<
      ReturnType<
        typeof listPlanningCardsWithFacts
      >[number]["planning"]["engine"]["icebreakerAbilities"]
    >[number],
    { kind: "break_subroutine" }
  >,
): NonNullable<AiCardHint["breakerProfile"]> {
  const coverage = breakerCoverageForMatches(breaker.matches);
  return {
    coverage,
    ...(breaker.onUse?.some((effect) => effect.kind === "end_run")
      ? { emergencyCoverage: true, sideEffects: ["ends_run_after_use"] }
      : {}),
    breakCost: breaker.cost.amount,
    ...(engine.characteristics.strength.kind === "fixed"
      ? { baseStrength: engine.characteristics.strength.value }
      : {}),
    ...(breaker.count === undefined && breaker.breakTarget === undefined
      ? { maxSubroutinesPerBreak: 1 }
      : {
          maxSubroutinesPerBreak: breaker.breakTarget
            ? Number.MAX_SAFE_INTEGER
            : breaker.count!,
          multiSubroutineBreak:
            breaker.breakTarget !== undefined || breaker.count! > 1,
        }),
  };
}

function breakerCoverageForMatches(
  matches: Extract<
    NonNullable<
      ReturnType<
        typeof listPlanningCardsWithFacts
      >[number]["planning"]["engine"]["icebreakerAbilities"]
    >[number],
    { kind: "break_subroutine" }
  >["matches"],
): NonNullable<NonNullable<AiCardHint["breakerProfile"]>["coverage"]> {
  if (matches.kind === "any") return ["universal"];
  if (matches.kind === "ice_subtype")
    return [breakerCoverageForSubtype(matches.subtype)];
  if (matches.kind === "ice_subtype_any_of")
    return [
      ...new Set(
        matches.subtypes.map((subtype) =>
          breakerCoverageForSpecializedSubtype(subtype),
        ),
      ),
    ];
  if (matches.kind === "subroutine_traces") return ["trace"];
  if (matches.kind === "subroutine_tag")
    return [breakerCoverageForSpecializedSubtype(matches.tag)];
  if (matches.kind === "subroutine_tag_any_of")
    return [
      ...new Set(
        matches.tags.map((tag) => breakerCoverageForSpecializedSubtype(tag)),
      ),
    ];
  return ["unknown_special"];
}

function breakerCoverageForSpecializedSubtype(
  subtype: string,
): (typeof KNOWN_HINT_BREAKER_COVERAGES)[number] {
  if (subtype === "barrier") return "wall";
  if (KNOWN_HINT_BREAKER_COVERAGES.includes(subtype as never))
    return subtype as (typeof KNOWN_HINT_BREAKER_COVERAGES)[number];
  return "unknown_special";
}
