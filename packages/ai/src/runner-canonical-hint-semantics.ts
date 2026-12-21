import type { AiCardHint } from "./ai-hint-contracts";
import type {
  AiHintEffectTargetProfile,
  AiHintStructuredEffect,
  AiHintTargetProfileV1,
} from "./hint-ontology";

/** A search result is acquired before any separately evaluated installation. */
export function runnerSearchToGripProfiles(
  effects: readonly AiHintStructuredEffect[] | undefined,
) {
  return (effects ?? []).flatMap((effect) => {
    const p = effect.searchToGrip;
    if (!p) return [];
    if (
      effect.kind !== "search" ||
      effect.scope !== "stack" ||
      ![
        "program",
        "non_icebreaker_program",
        "hardware",
        "cyberpunk_resource",
        "resource",
        "any_card",
      ].includes(effect.target ?? "") ||
      typeof p.optional !== "boolean" ||
      typeof p.revealToCorp !== "boolean" ||
      p.shuffleAfterwards !== true ||
      (p.distinctTitleLimit !== undefined &&
        (!Number.isSafeInteger(p.distinctTitleLimit) ||
          p.distinctTitleLimit < 1)) ||
      typeof p.installFoundCard !== "boolean"
    )
      throw Error("runner_search_to_grip_hint_invalid");
    return [{ ...p, filter: effect.target! }];
  });
}

/** Shared profile for source development, preparation and the next-turn choice. */
export function runnerReserveTradeProfile(hint: AiCardHint | undefined) {
  const p = hint?.reserveTrade;
  if (!p) return;
  if (
    !p.capabilityKey ||
    !p.target.length ||
    new Set(p.target).size !== p.target.length ||
    p.target.some((t) => t !== "program" && t !== "hardware") ||
    !Number.isSafeInteger(p.actions) ||
    p.actions < 0 ||
    (p.actions === 0 &&
      (p.fromZone !== "heap" ||
        p.target.length !== 1 ||
        p.target[0] !== "program" ||
        p.saleCredits !== null ||
        p.decline !== "keep" ||
        p.trashGripSubtype !== undefined)) ||
    (p.saleCredits !== null &&
      (!Number.isSafeInteger(p.saleCredits) || p.saleCredits < 0)) ||
    (p.fromZone !== "grip" && p.fromZone !== "heap") ||
    !["keep", "return", "none"].includes(p.decline) ||
    (p.decline === "none" && p.saleCredits === null) ||
    (p.trashGripSubtype !== undefined && !p.trashGripSubtype.trim()) ||
    !Number.isSafeInteger(p.installDiscount) ||
    p.installDiscount < 0
  )
    throw Error("reserve_trade_hint_invalid");
  return p;
}

/** One typed profile for preparation and the later successful-run response. */
export function runnerProgramReserveProfile(hint: AiCardHint | undefined) {
  const p = hint?.programReserve;
  if (!p) return;
  if (
    !p.capabilityKey ||
    !["hq", "rd", "archives"].includes(p.server) ||
    !Number.isSafeInteger(p.installDiscount) ||
    p.installDiscount < 0 ||
    p.installActions !== 1 ||
    p.wait !== "before_current_turn"
  )
    throw Error("program_reserve_hint_invalid");
  return p;
}

/** Typed reserve parameters are shared by development admission and current actions. */
export function runnerSparePartMemoryProfile(hint: AiCardHint | undefined) {
  const p = hint?.sparePartMemory;
  if (!p) return;
  if (
    !p.capabilityKey ||
    !["hardware", "program"].includes(p.target) ||
    !Number.isSafeInteger(p.actions) ||
    p.actions <= 0 ||
    !Number.isSafeInteger(p.memoryBonus) ||
    p.memoryBonus <= 0
  )
    throw Error("spare_part_memory_hint_invalid");
  return p;
}

type HintWithStructuredEffects = {
  readonly effects?: readonly AiHintStructuredEffect[];
};

/** A hosted refill for tag removal cannot satisfy a general bank need. */
export function runnerEffectsHaveOnlyTagClearCreditPool(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  const credits =
    effects?.filter(
      (effect) => effect.scope === "runner" && effect.resource === "credits",
    ) ?? [];
  const restricted = credits.filter(
    (effect) =>
      effect.kind === "recurring_economy" &&
      effect.target === "tag_clear" &&
      effect.economyMode === "restricted_credit" &&
      (effect.amount ?? 0) > 0,
  );
  if (restricted.length === 0) return false;
  return credits.every(
    (effect) =>
      restricted.includes(effect) ||
      // The explicit restriction binds this source's initial fill. Its amount
      // is independent of the later refill capacity; equal amounts do not
      // make a separate unrestricted pool part of this function.
      (effect.kind === "finite_economy_pool" &&
        effect.timing === "install" &&
        effect.target === "economy.hosted_credit_bank" &&
        effect.economyMode === "restricted_credit" &&
        effect.finite === true &&
        (effect.amount ?? 0) > 0),
  );
}

export function runnerEffectsProvideCorpForcedDraw(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "persistent_counter_effect" &&
        effect.scope === "corp" &&
        effect.timing === "start_of_turn" &&
        effect.resource === "cards" &&
        effect.target === "virus.corp_forced_draw_per_counter" &&
        (effect.amount ?? 0) > 0,
    ) ?? false
  );
}

export function runnerEffectsProvideEncounterIceDerez(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "rez" &&
        effect.scope === "ice" &&
        effect.target === "derez" &&
        effect.timing === "encounter_resolution",
    ) ?? false
  );
}

export function runnerEffectsOnlyTaxCorpIceInstalls(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects !== undefined &&
    effects.length > 0 &&
    effects.every(
      (effect) =>
        effect.kind === "run_tax" &&
        effect.scope === "corp" &&
        effect.timing === "persistent" &&
        effect.resource === "credits" &&
        effect.target === "ice.install_cost_increase" &&
        (effect.amount ?? 0) > 0,
    )
  );
}

export function runnerEffectsProvideAccessTriggeredInstalledExpose(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "expose_info" &&
        effect.scope === "installed_card" &&
        effect.timing === "on_access" &&
        effect.target === "installed_corp_cards",
    ) ?? false
  );
}

export function runnerEffectsProvidePostBreakIceTrash(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "ice_trash" &&
        effect.target === "trash_fully_broken_passed_ice" &&
        effect.timing === "encounter_resolution",
    ) ?? false
  );
}

const DAMAGE_PREVENTION_EFFECT_KINDS = new Set<AiHintStructuredEffect["kind"]>([
  "damage_prevention",
  "flatline_prevention",
  "meat_damage_prevention",
  "net_damage_prevention",
  "brain_damage_prevention",
]);

export function runnerEffectsProvideExposeInformation(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return effects?.some((effect) => effect.kind === "expose_info") ?? false;
}

export function runnerEffectsProvideTopTrashRecovery(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "card_recovery" &&
        effect.scope === "heap" &&
        effect.target === "move_top_trash_to_grip",
    ) ?? false
  );
}

export function runnerEffectsProvideHeapRecovery(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "card_recovery" &&
        effect.scope === "heap" &&
        (effect.target === "move_top_trash_to_grip" ||
          effect.target === "search_trash_to_grip"),
    ) ?? false
  );
}

export function runnerEffectsProvideSearch(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return effects?.some((effect) => effect.kind === "search") ?? false;
}

/** Paying credits/actions and sacrificing the search source are expenses.
 * A fully described search-only card supplies neither credit nor action income.
 * Additional canonical outputs keep their independent role evaluation. */
export function runnerEffectsHaveOnlySearchOutput(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    runnerEffectsProvideSearch(effects) &&
    effects!.every(
      (effect) =>
        effect.kind === "search" ||
        (effect.kind === "program_trash" &&
          effect.scope === "installed_program" &&
          effect.target === "source.trash"),
    )
  );
}

export function runnerTargetProfilesProvideSearch(
  targetProfiles:
    | readonly (AiHintEffectTargetProfile | AiHintTargetProfileV1)[]
    | undefined,
): boolean {
  return (
    targetProfiles?.some(
      (targetProfile) =>
        "kind" in targetProfile &&
        targetProfile.kind === "search_install_target",
    ) ?? false
  );
}

export function runnerEffectsProvideMultiaccess(
  effects: readonly AiHintStructuredEffect[] | undefined,
  serverId?: "hq" | "rd" | "archives" | "remote",
): boolean {
  const canonicalScope = serverId === "rd" ? "rnd" : serverId;
  return (
    effects?.some(
      (effect) =>
        effect.kind === "multiaccess" &&
        (canonicalScope === undefined || effect.scope === canonicalScope),
    ) ?? false
  );
}

export function runnerEffectsProvideNonNoisyBreakerCredits(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "recurring_economy" &&
        effect.resource === "credits" &&
        effect.target === "non_noisy_icebreaker",
    ) ?? false
  );
}

export function runnerEffectsProvideBreakerCredits(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "recurring_economy" &&
        effect.resource === "credits" &&
        (effect.target === "icebreaker" ||
          effect.target === "non_noisy_icebreaker" ||
          effect.target === "killer" ||
          effect.target === "fracter" ||
          effect.target === "decoder"),
    ) ?? false
  );
}

export function runnerEffectsProvideDamagePrevention(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some((effect) =>
      DAMAGE_PREVENTION_EFFECT_KINDS.has(effect.kind),
    ) ?? false
  );
}

export type RunnerPreventableDamageType = "net" | "meat" | "core";

export function runnerEffectsDamagePreventionTypes(
  effects: readonly AiHintStructuredEffect[] | undefined,
): RunnerPreventableDamageType[] {
  const types = new Set<RunnerPreventableDamageType>();
  for (const effect of effects ?? []) {
    if (!DAMAGE_PREVENTION_EFFECT_KINDS.has(effect.kind)) continue;
    if (
      effect.kind === "flatline_prevention" ||
      effect.target === "run.damage_prevention_pool"
    ) {
      types.add("net");
      types.add("meat");
      types.add("core");
    } else if (effect.target === "prevent.core_and_net_damage") {
      types.add("core");
      types.add("net");
    } else if (effect.target === "prevent.meat_and_net_damage") {
      types.add("meat");
      types.add("net");
    } else if (
      effect.kind === "meat_damage_prevention" ||
      effect.target === "prevent.meat_damage" ||
      effect.target === "meat_damage"
    ) {
      types.add("meat");
    } else if (
      effect.kind === "net_damage_prevention" ||
      effect.target === "prevent.net_damage" ||
      effect.target === "ap_net_damage_reduction"
    ) {
      types.add("net");
    } else if (
      effect.kind === "brain_damage_prevention" ||
      effect.target === "prevent.core_damage"
    ) {
      types.add("core");
    } else {
      throw new Error(
        `runner_damage_prevention_scope_missing:${effect.kind}:${effect.target}`,
      );
    }
  }
  return [...types].sort();
}

export function runnerEffectsProvideProgramTrashPrevention(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return (
    effects?.some(
      (effect) =>
        effect.kind === "program_trash_prevention" &&
        effect.scope === "runner" &&
        effect.target === "installed_program",
    ) ?? false
  );
}

export function runnerEffectsProvideTagPrevention(
  effects: readonly AiHintStructuredEffect[] | undefined,
): boolean {
  return effects?.some((effect) => effect.kind === "tag_prevention") ?? false;
}

export function runnerHintProvidesExposeInformation(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideExposeInformation(hint?.effects);
}

export function runnerHintProvidesTopTrashRecovery(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideTopTrashRecovery(hint?.effects);
}

export function runnerHintProvidesSearch(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideSearch(hint?.effects);
}

export function runnerHintProvidesMultiaccess(
  hint: HintWithStructuredEffects | undefined,
  serverId?: "hq" | "rd" | "archives" | "remote",
): boolean {
  return runnerEffectsProvideMultiaccess(hint?.effects, serverId);
}

export function runnerHintProvidesNonNoisyBreakerCredits(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideNonNoisyBreakerCredits(hint?.effects);
}

export function runnerHintProvidesDamagePrevention(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideDamagePrevention(hint?.effects);
}

export function runnerHintProvidesTagPrevention(
  hint: HintWithStructuredEffects | undefined,
): boolean {
  return runnerEffectsProvideTagPrevention(hint?.effects);
}
