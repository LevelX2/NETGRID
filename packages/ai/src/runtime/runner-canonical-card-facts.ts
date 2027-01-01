import {
  countedCreditEffect,
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";

type RunnerPlanningCard = NonNullable<
  ReturnType<typeof planningCardByDefinitionId>
>;

/** This temporary bit belongs to the install sequence, never general income. */
export function runnerHasOnlyProgramInstallActionBundle(
  definitionId: number | undefined,
): boolean {
  if (!definitionId) return false;
  const planning = planningCardByDefinitionId(definitionId);
  if (planning?.side !== "runner") return false;
  const abilities = planning.engine.abilities ?? [];
  return (
    abilities.length === 1 &&
    abilities[0]?.kind === "on_play" &&
    abilities[0].effects.length === 1 &&
    abilities[0].effects[0]?.kind ===
      "start_runner_program_install_action_bundle"
  );
}

export function runnerEventStartsRunAfterProgramSearch(
  definitionId: number | undefined,
): boolean {
  if (!definitionId) return false;
  const planning = planningCardByDefinitionId(definitionId);
  return (
    planning?.side === "runner" &&
    planning.engine.runnerEventLongtail?.kind ===
      "search_stack_install_program_free_then_run_return_or_penalty"
  );
}

/** A selected printed multi-fort run event opens the first native run.
 * Bind the actual hand source and canonical on-play capability, not a
 * card-wide hint or a later optional choice. */
export function runnerSelectedEventStartsMultiFortSequence(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  candidate: ActionSemanticCandidate | undefined,
): boolean {
  if (
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "play_event" ||
    input.playerView.run ||
    !candidate ||
    candidate.actionId !== action.actionId ||
    candidate.actionType !== action.type ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== action.source ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    action.payload?.cardId !== action.source ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.payload.cardImplementationAbilityId !==
      action.abilityRef.sourceAbilityId ||
    candidate.abilityId !== action.abilityRef.sourceAbilityId ||
    candidate.abilityKey !== action.payload.cardImplementationAbilityKey
  )
    return false;
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  );
  if (
    !source?.known ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.definitionId === undefined ||
    source.definitionId !== candidate.sourceDefinitionId
  )
    return false;
  const planning = planningCardByDefinitionId(source.definitionId);
  return (
    planning?.side === "runner" &&
    planning.engine.abilities?.some(
      (ability) =>
        ability.kind === "on_play" &&
        ability.costs === "printed" &&
        ability.capabilityKey ===
          action.payload!.cardImplementationAbilityKey &&
        canonicalCapabilityId(
          planning.cardDefinitionId,
          ability.capabilityKey,
        ) === action.abilityRef!.sourceAbilityId &&
        ability.effects.some(
          (effect) => effect.kind === "make_run_each_data_fort_sequence",
        ),
    ) === true
  );
}

export function runnerSoleFortIceTrashTagAmount(
  definitionId: number | undefined,
): number | undefined {
  if (!definitionId) return undefined;
  const planning = planningCardByDefinitionId(definitionId);
  if (planning?.side !== "runner") return undefined;
  const abilities = (planning.engine.abilities ?? []).filter(
    (entry) => entry.kind === "on_play",
  );
  if (abilities.length !== 1) return undefined;
  const effects = abilities[0]!.effects;
  if (effects.length !== 1) return undefined;
  const effect = effects[0]!;
  return effect.kind ===
    "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags"
    ? effect.tagAmount
    : undefined;
}

export type RunnerRestrictedRunCreditUse =
  | "using_icebreaker_during_run"
  | "using_icebreaker_during_run_non_noisy"
  | "using_killer_during_run";

export type RunnerRestrictedRunCreditProfile =
  | Readonly<{
      kind: "refill";
      capacity: number;
      uses: readonly RunnerRestrictedRunCreditUse[];
      refreshTiming: "start_of_runner_turn" | "run_start";
    }>
  | Readonly<{
      kind: "accumulating";
      initialCredits: number;
      runStartCreditGain: number;
      uses: readonly RunnerRestrictedRunCreditUse[];
    }>;

/** A bounded renewal benefit, never general cash or a future payment quote. */
export function runnerRestrictedRunCreditRegenerationAmount(
  profile: RunnerRestrictedRunCreditProfile,
): number {
  return profile.kind === "refill"
    ? profile.capacity
    : profile.runStartCreditGain;
}

export type RunnerNoRunRecurringEconomyProfile = Readonly<{
  installCost: number;
  turnStartCredits: number;
  earliestPayout: "start_of_runner_turn";
  invalidatingActionType: "start_run";
}>;

export type RunnerVoluntarySelfTrashLifecycleProfile = Readonly<{
  capabilityKey: string;
  actionCost: number;
  turnStartCreditGain: number;
  leavePlayCreditLoss: number;
  exposesRunnerToAutomaticTraceSuccess: boolean;
}>;

export function runnerVoluntarySelfTrashLifecycleProfile(
  definitionId: number | undefined,
): RunnerVoluntarySelfTrashLifecycleProfile | undefined {
  if (!definitionId) return undefined;
  const planning = planningCardByDefinitionId(definitionId);
  if (planning?.side !== "runner") return undefined;
  const abilities = planning.engine.abilities ?? [];
  const pureVoluntarySelfTrashAbilities = abilities.filter(
    (ability) =>
      ability.kind === "activated" &&
      ability.timing === "runner_main" &&
      ability.costs.length === 1 &&
      ability.costs[0]?.kind === "action" &&
      ability.costs[0].amount > 0 &&
      ability.effects.length === 1 &&
      ability.effects[0]?.kind === "trash_source",
  );
  if (pureVoluntarySelfTrashAbilities.length !== 1) return undefined;
  const voluntaryAbility = pureVoluntarySelfTrashAbilities[0]!;
  if (voluntaryAbility.kind !== "activated") return undefined;
  const voluntaryCost = voluntaryAbility.costs[0]!;
  if (voluntaryCost.kind !== "action") return undefined;
  const startTurnEffects = (
    planning.engine.lifecycle?.start_of_runner_turn ?? []
  ).flatMap((ability) => ability.effects);
  const startTurnCreditAmounts = startTurnEffects.flatMap((effect) =>
    effect.kind === "gain_credits" &&
    effect.per === undefined &&
    (effect.recipient === "runner" || effect.recipient === "controller") &&
    positiveSafeInteger(effect.amount)
      ? [effect.amount]
      : [],
  );
  if (
    startTurnCreditAmounts.length === 0 ||
    startTurnCreditAmounts.length !== startTurnEffects.length
  ) {
    return undefined;
  }
  const leavePlayEffects = planning.engine.lifecycle?.on_leave_play ?? [];
  const leavePlayCreditLossAmounts = leavePlayEffects.flatMap((effect) =>
    effect.kind === "lose_credits" &&
    (effect.recipient === "runner" || effect.recipient === "controller") &&
    positiveSafeInteger(effect.amount)
      ? [effect.amount]
      : [],
  );
  if (
    leavePlayCreditLossAmounts.length === 0 ||
    leavePlayCreditLossAmounts.length !== leavePlayEffects.length
  ) {
    return undefined;
  }
  return {
    capabilityKey: voluntaryAbility.capabilityKey,
    actionCost: voluntaryCost.amount,
    turnStartCreditGain: startTurnCreditAmounts.reduce(
      (sum, amount) => sum + amount,
      0,
    ),
    leavePlayCreditLoss: leavePlayCreditLossAmounts.reduce(
      (sum, amount) => sum + amount,
      0,
    ),
    exposesRunnerToAutomaticTraceSuccess:
      planning.engine.runnerUtilityLongtail?.kind ===
      "trace_attempts_auto_success_add_tag",
  };
}

export function runnerRestrictedRunCreditProfile(
  definitionId: number | undefined,
): RunnerRestrictedRunCreditProfile | undefined {
  if (!definitionId) return undefined;
  return runnerRestrictedRunCreditProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerRestrictedRunCreditProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerRestrictedRunCreditProfile | undefined {
  if (card?.side !== "runner") return undefined;
  const source = card.engine.restrictedHostedCreditSource;
  if (
    !source ||
    source.requireHostedBreakerForIcebreakerUse === true ||
    source.requireSelfBreakerForIcebreakerUse === true
  )
    return undefined;
  const uses = [...new Set(source.usableFor)]
    .filter(
      (use): use is RunnerRestrictedRunCreditUse =>
        use === "using_icebreaker_during_run" ||
        use === "using_icebreaker_during_run_non_noisy" ||
        use === "using_killer_during_run",
    )
    .sort();
  if (uses.length === 0) return undefined;
  if (source.refresh && positiveSafeInteger(source.capacity)) {
    return {
      kind: "refill",
      capacity: source.capacity,
      uses,
      refreshTiming: source.refresh.timing,
    };
  }
  if (
    source.refresh ||
    source.capacity !== undefined ||
    source.availability !== "runner_installed" ||
    source.onEmpty !== "retain"
  )
    return undefined;
  const install = card.engine.lifecycle?.on_install ?? [];
  const runStart = card.engine.lifecycle?.on_runner_run_start ?? [];
  // Conditional or mixed triggers are not an unconditional regeneration source.
  if (
    !runStart.length ||
    runStart.some(
      (ability) =>
        Object.keys(ability).some((key) => key !== "effects") ||
        !ability.effects.length ||
        ability.effects.some(
          (effect) =>
            effect.kind !== "add_hosted_credits" ||
            effect.target !== "source" ||
            !positiveSafeInteger(effect.amount),
        ),
    ) ||
    install.some(
      (effect) =>
        effect.kind !== "add_hosted_credits" ||
        effect.target !== "source" ||
        !positiveSafeInteger(effect.amount),
    )
  )
    return undefined;
  const initialCredits = install.reduce(
    (sum, effect) =>
      sum + (effect.kind === "add_hosted_credits" ? effect.amount : 0),
    0,
  );
  const runStartCreditGain = runStart
    .flatMap((ability) => ability.effects)
    .reduce(
      (sum, effect) =>
        sum + (effect.kind === "add_hosted_credits" ? effect.amount : 0),
      0,
    );
  if (
    !Number.isSafeInteger(initialCredits) ||
    !positiveSafeInteger(runStartCreditGain)
  )
    return undefined;
  return { kind: "accumulating", initialCredits, runStartCreditGain, uses };
}

export type RunnerDebtFinancingProfile = Readonly<{
  installCost: number;
  installCreditGain: number;
  startOfTurnCreditLoss: number;
  leavePlayPayCost: number;
  canTrashAtEndOfRunnerTurn: true;
}>;

export type RunnerDebtFinancingLiability = Readonly<{
  instanceCount: number;
  nextTurnCreditLoss: number;
  totalLeavePlayPayCost: number;
}>;

export type RunnerStartOfTurnCreditProfile = Readonly<{
  orderClass: "credit_loss" | "credit_gain";
  amount: number;
  sourceEffect: "lose_credits" | "gain_credits" | "take_hosted_credits";
}>;

export type RunnerStartOfTurnRandomEffectProfile = Readonly<{
  orderClass: "random_effect";
  dieFaces: number;
  maximumDamage: number;
  maximumExtraActions: number;
  sourceEffect: "start_turn_random_effect_table";
}>;

export type RunnerStartOfTurnOptionalInstalledCardConversionProfile = Readonly<{
  orderClass: "optional_installed_card_conversion";
  gainCredits: number;
  sourceEffect: "start_turn_trash_for_credits";
}>;

export type RunnerStartOfTurnDelayedInstallCountdownProfile = Readonly<{
  orderClass: "delayed_install_countdown";
  sourceEffect: "remove_delayed_install_counter";
}>;

export type RunnerRunStartTrashSourceProfile = Readonly<{
  sourceEffect: "trash_source";
}>;

export type RunnerRunStartRandomStrengthSourceProfile = Readonly<{
  sourceEffect: "random_run_strength";
  dieSides: number;
}>;

export function runnerInstalledDebtFinancingLiability(
  definitionIds: readonly (number | undefined)[],
): RunnerDebtFinancingLiability {
  const profiles = definitionIds.flatMap((definitionId) => {
    const profile = runnerDebtFinancingProfile(definitionId);
    return profile ? [profile] : [];
  });
  return {
    instanceCount: profiles.length,
    nextTurnCreditLoss: profiles.reduce(
      (sum, profile) => sum + profile.startOfTurnCreditLoss,
      0,
    ),
    totalLeavePlayPayCost: profiles.reduce(
      (sum, profile) => sum + profile.leavePlayPayCost,
      0,
    ),
  };
}

export function runnerDebtFinancingProfile(
  definitionId: number | undefined,
): RunnerDebtFinancingProfile | undefined {
  if (!definitionId) return undefined;
  return runnerDebtFinancingProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerDebtFinancingProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerDebtFinancingProfile | undefined {
  const planning = card;
  if (planning?.side !== "runner") return undefined;
  const debtFinancing = planning.planningAnnotations?.card?.some(
    (annotation) =>
      annotation.kind === "strategic_exchange" &&
      annotation.exchange === "debt_financing",
  );
  if (!debtFinancing) return undefined;

  const lifecycle = planning.engine.lifecycle;
  const installCreditGain = sumExactPositiveAmounts(
    lifecycle?.on_install ?? [],
    (effect) =>
      effect.kind === "gain_credits" &&
      effect.per === undefined &&
      (effect.recipient === "runner" || effect.recipient === "controller"),
  );
  const startOfTurnCreditLoss = sumExactPositiveAmounts(
    (lifecycle?.start_of_runner_turn ?? []).flatMap(
      (ability) => ability.effects,
    ),
    (effect) =>
      effect.kind === "lose_credits" &&
      (effect.recipient === "runner" || effect.recipient === "controller"),
  );
  const leavePlayPayments = (lifecycle?.on_leave_play ?? []).flatMap(
    (effect) =>
      effect.kind === "pay_credits_or_lose_game" &&
      (effect.payer === "runner" || effect.payer === "controller") &&
      (effect.loseSide === "runner" || effect.loseSide === "controller")
        ? [effect.amount]
        : [],
  );
  const leavePlayPayCost =
    leavePlayPayments.length === 1 && positiveSafeInteger(leavePlayPayments[0])
      ? leavePlayPayments[0]
      : undefined;
  const canTrashAtEndOfRunnerTurn = (lifecycle?.end_of_runner_turn ?? []).some(
    (ability) =>
      ability.effects.some((effect) => effect.kind === "trash_source"),
  );
  const installCost = planning.engine.characteristics.numeric.installCost;
  if (
    !nonNegativeSafeInteger(installCost) ||
    installCreditGain === undefined ||
    startOfTurnCreditLoss === undefined ||
    leavePlayPayCost === undefined ||
    !canTrashAtEndOfRunnerTurn
  ) {
    return undefined;
  }
  return {
    installCost,
    installCreditGain,
    startOfTurnCreditLoss,
    leavePlayPayCost,
    canTrashAtEndOfRunnerTurn: true,
  };
}

export function runnerNoRunRecurringEconomyProfile(
  definitionId: number | undefined,
): RunnerNoRunRecurringEconomyProfile | undefined {
  if (!definitionId) return undefined;
  return runnerNoRunRecurringEconomyProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerNoRunRecurringEconomyProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerNoRunRecurringEconomyProfile | undefined {
  const planning = card;
  if (planning?.side !== "runner") return undefined;

  const recoveryInvestment = planning.planningAnnotations?.card?.some(
    (annotation) =>
      annotation.kind === "plan_role" && annotation.role === "recover_economy",
  );
  if (!recoveryInvestment) return undefined;

  const lifecycle = planning.engine.lifecycle;
  const turnStartCredits = (lifecycle?.start_of_runner_turn ?? []).reduce(
    (sum, ability) =>
      sum +
      ability.effects.reduce(
        (abilitySum, effect) =>
          effect.kind === "gain_credits" &&
          effect.per === undefined &&
          (effect.recipient === "runner" ||
            effect.recipient === "controller") &&
          positiveSafeInteger(effect.amount)
            ? abilitySum + effect.amount
            : abilitySum,
        0,
      ),
    0,
  );
  const trashesOnRunStart = (lifecycle?.on_runner_run_start ?? []).some(
    (ability) =>
      ability.effects.some((effect) => effect.kind === "trash_source"),
  );
  const installCost = planning.engine.characteristics.numeric.installCost;
  return turnStartCredits > 0 &&
    trashesOnRunStart &&
    nonNegativeSafeInteger(installCost)
    ? {
        installCost,
        turnStartCredits,
        earliestPayout: "start_of_runner_turn",
        invalidatingActionType: "start_run",
      }
    : undefined;
}

/**
 * Canonical source profile for a Runner start-of-turn ordering window.
 *
 * The Engine opens that window only for installed sources that have a due
 * start-of-turn implementation.  The AI therefore accepts a source only when
 * its complete lifecycle effect list is an explicitly understood credit
 * consequence.  This deliberately does not identify cards by title or ID.
 */
export function runnerStartOfTurnCreditProfile(
  definitionId: number | undefined,
): RunnerStartOfTurnCreditProfile | undefined {
  if (!definitionId) return undefined;
  return runnerStartOfTurnCreditProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerStartOfTurnCreditProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerStartOfTurnCreditProfile | undefined {
  const planning = card;
  if (planning?.side !== "runner") return undefined;
  const effects = (
    planning.engine.lifecycle?.start_of_runner_turn ?? []
  ).flatMap((ability) => ability.effects);
  if (effects.length === 0) return undefined;

  const creditEffects: RunnerStartOfTurnCreditProfile[] = [];
  for (const effect of effects) {
    if (
      effect.kind === "lose_credits" &&
      (effect.recipient === "runner" || effect.recipient === "controller") &&
      positiveSafeInteger(effect.amount)
    ) {
      creditEffects.push({
        orderClass: "credit_loss",
        amount: effect.amount,
        sourceEffect: "lose_credits",
      });
      continue;
    }
    if (
      effect.kind === "gain_credits" &&
      effect.per === undefined &&
      (effect.recipient === "runner" || effect.recipient === "controller") &&
      positiveSafeInteger(effect.amount)
    ) {
      creditEffects.push({
        orderClass: "credit_gain",
        amount: effect.amount,
        sourceEffect: "gain_credits",
      });
      continue;
    }
    if (
      effect.kind === "take_hosted_credits" &&
      effect.source === "source" &&
      effect.recipient === "controller" &&
      positiveSafeInteger(effect.amount)
    ) {
      creditEffects.push({
        orderClass: "credit_gain",
        amount: effect.amount,
        sourceEffect: "take_hosted_credits",
      });
      continue;
    }
    // A forgone action costs the same in every order of the due sources.
    if (effect.kind === "forgo_runner_actions") continue;
    if (effect.kind !== "trash_source_when_empty") return undefined;
  }
  if (creditEffects.length !== 1) return undefined;
  return creditEffects[0]!;
}

/** Credits a source puts on itself at turn start; they do not fund general costs. */
export function runnerStartOfTurnOwnCreditDeposit(
  definitionId: number,
): number | undefined {
  const card = planningCardByDefinitionId(definitionId);
  const abilities = card?.engine.lifecycle?.start_of_runner_turn;
  const ability = abilities?.[0];
  const effect = ability?.effects[0];
  return card?.side === "runner" &&
    abilities?.length === 1 &&
    ability?.condition === undefined &&
    ability?.effects.length === 1 &&
    effect?.kind === "add_hosted_credits" &&
    effect.target === "source" &&
    effect.visibility === "public" &&
    positiveSafeInteger(effect.amount)
    ? effect.amount
    : undefined;
}

/** Printed credits per counted public unit of a pure start-of-turn gain. */
export function runnerStartOfTurnCountedCreditRate(
  definitionId: number,
): number | undefined {
  const card = planningCardByDefinitionId(definitionId);
  const abilities = card?.engine.lifecycle?.start_of_runner_turn;
  const ability = abilities?.[0];
  if (
    card?.side !== "runner" ||
    abilities?.length !== 1 ||
    ability?.condition !== undefined ||
    ability?.effects.length !== 1
  )
    return undefined;
  return countedCreditEffect(ability.effects[0])?.amount;
}

/** One deterministic public lifecycle operation; settlement uses the
 * installed source's current hosted balance, not a second rules interpreter. */
export function runnerStartOfTurnAlternatingHostedCredit(
  definitionId: number | undefined,
): boolean {
  const card = definitionId
    ? planningCardByDefinitionId(definitionId)
    : undefined;
  const abilities = card?.engine.lifecycle?.start_of_runner_turn;
  const ability = abilities?.[0];
  const effect = ability?.effects[0];
  return (
    card?.side === "runner" &&
    abilities?.length === 1 &&
    ability?.condition === undefined &&
    ability?.effects.length === 1 &&
    effect?.kind === "alternate_hosted_credit_at_turn_start" &&
    effect.visibility === "public"
  );
}

/**
 * Canonical profile for an Engine-owned Runner start-of-turn random table.
 * The AI orders sources deterministically without simulating or consuming RNG.
 */
export function runnerStartOfTurnRandomEffectProfile(
  definitionId: number | undefined,
): RunnerStartOfTurnRandomEffectProfile | undefined {
  if (!definitionId) return undefined;
  return runnerStartOfTurnRandomEffectProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerStartOfTurnRandomEffectProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerStartOfTurnRandomEffectProfile | undefined {
  const planning = card;
  const table = planning?.engine.runnerUtilityLongtail;
  if (
    planning?.side !== "runner" ||
    table?.kind !== "start_turn_random_effect_table" ||
    !positiveSafeInteger(table.dieFaces) ||
    table.randomPurpose !== "runner_start_turn_source" ||
    table.visibility !== "public" ||
    table.defaultOutcome.kind !== "no_effect" ||
    table.outcomes.length === 0 ||
    new Set(table.outcomes.map((outcome) => outcome.roll)).size !==
      table.outcomes.length ||
    table.outcomes.some(
      (outcome) =>
        !positiveSafeInteger(outcome.roll) ||
        outcome.roll > table.dieFaces ||
        (outcome.kind === "unpreventable_damage"
          ? !positiveSafeInteger(outcome.amount) ||
            !["core", "net", "meat"].includes(outcome.damageType)
          : !positiveSafeInteger(outcome.extraActions)),
    )
  ) {
    return undefined;
  }
  return {
    orderClass: "random_effect",
    dieFaces: table.dieFaces,
    maximumDamage: Math.max(
      0,
      ...table.outcomes.map((outcome) =>
        outcome.kind === "unpreventable_damage" ? outcome.amount : 0,
      ),
    ),
    maximumExtraActions: Math.max(
      0,
      ...table.outcomes.map((outcome) =>
        outcome.kind === "trash_source_and_grant_persistent_extra_action"
          ? outcome.extraActions
          : 0,
      ),
    ),
    sourceEffect: "start_turn_random_effect_table",
  };
}

/**
 * Canonical profile for an optional start-of-turn conversion of another
 * installed card into credits. The Engine owns whether the source is due and
 * opens the later target choice; this profile only lets the ordering resolver
 * place already-due automatic effects before the optional conversion.
 */
export function runnerStartOfTurnOptionalInstalledCardConversionProfile(
  definitionId: number | undefined,
): RunnerStartOfTurnOptionalInstalledCardConversionProfile | undefined {
  if (!definitionId) return undefined;
  return runnerStartOfTurnOptionalInstalledCardConversionProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerStartOfTurnOptionalInstalledCardConversionProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerStartOfTurnOptionalInstalledCardConversionProfile | undefined {
  const planning = card;
  const conversion = planning?.engine.uniqueDirectLongtail;
  return planning?.side === "runner" &&
    conversion?.kind === "start_turn_trash_for_credits" &&
    positiveSafeInteger(conversion.gainCredits) &&
    conversion.visibility === "public"
    ? {
        orderClass: "optional_installed_card_conversion",
        gainCredits: conversion.gainCredits,
        sourceEffect: "start_turn_trash_for_credits",
      }
    : undefined;
}

/**
 * Canonical source profile for an already-due delayed-install countdown.
 * The Engine owns the source window and opens the later target choice. This
 * profile only makes multiple equivalent countdown sources orderable; it does
 * not select the staged card or duplicate the delayed-install plan.
 */
export function runnerStartOfTurnDelayedInstallCountdownProfile(
  definitionId: number | undefined,
): RunnerStartOfTurnDelayedInstallCountdownProfile | undefined {
  if (!definitionId) return undefined;
  return runnerStartOfTurnDelayedInstallCountdownProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerStartOfTurnDelayedInstallCountdownProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerStartOfTurnDelayedInstallCountdownProfile | undefined {
  const planning = card;
  const countdown = planning?.engine.hiddenReplacementLongtail;
  return planning?.side === "runner" &&
    countdown?.kind === "delayed_install_with_counter_countdown" &&
    countdown.visibility === "hidden_info_barrier"
    ? {
        orderClass: "delayed_install_countdown",
        sourceEffect: "remove_delayed_install_counter",
      }
    : undefined;
}

/**
 * Canonical profile for the Engine run-start ordering window.  It is accepted
 * only when the complete lifecycle consequence is one self-trash, so ordering
 * it among other equally profiled sources cannot make a strategic choice.
 */
export function runnerRunStartTrashSourceProfile(
  definitionId: number | undefined,
): RunnerRunStartTrashSourceProfile | undefined {
  if (!definitionId) return undefined;
  return runnerRunStartTrashSourceProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerRunStartTrashSourceProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerRunStartTrashSourceProfile | undefined {
  const planning = card;
  if (planning?.side !== "runner") return undefined;
  const effects = (
    planning.engine.lifecycle?.on_runner_run_start ?? []
  ).flatMap((ability) => ability.effects);
  return effects.length === 1 && effects[0]?.kind === "trash_source"
    ? { sourceEffect: "trash_source" }
    : undefined;
}

/** A pure resource departure without another leave-play lifecycle effect.
 * The visible binding separately excludes hosted cards and installed-as-program sources. */
export function runnerRunStartIndependentResourceTrashProfile(
  definitionId: number,
): boolean {
  const card = planningCardByDefinitionId(definitionId);
  return (
    card?.cardType === "resource" &&
    runnerRunStartTrashSourceProfileFromPlanningCard(card) !== undefined &&
    !card.engine.lifecycle?.on_leave_play?.length &&
    card.engine.lifecycle?.on_runner_run_start?.length === 1 &&
    card.engine.lifecycle.on_runner_run_start[0]?.condition === undefined
  );
}

/** Complete public run-start consequence of an independently funded source. */
export function runnerRunStartHostedCreditAddSourceProfile(
  definitionId: number | undefined,
):
  | Readonly<{ sourceEffect: "add_hosted_credits"; amount: number }>
  | undefined {
  const card = definitionId
    ? planningCardByDefinitionId(definitionId)
    : undefined;
  const abilities = card?.engine.lifecycle?.on_runner_run_start;
  const ability = abilities?.[0];
  const effect = ability?.effects[0];
  return card?.side === "runner" &&
    abilities?.length === 1 &&
    ability !== undefined &&
    (ability.condition === undefined ||
      ability.condition.kind === "source_has_no_hosted_credits") &&
    ability.effects.length === 1 &&
    effect?.kind === "add_hosted_credits" &&
    effect.visibility === "public" &&
    effect.target === "source" &&
    positiveSafeInteger(effect.amount)
    ? { sourceEffect: "add_hosted_credits", amount: effect.amount }
    : undefined;
}

/**
 * Canonical profile for a random-strength breaker that the Engine resolves at
 * the start of every run. Multiple copies of the same definition are
 * order-equivalent; the Engine still requires one exact source payload.
 */
export function runnerRunStartRandomStrengthSourceProfile(
  definitionId: number | undefined,
): RunnerRunStartRandomStrengthSourceProfile | undefined {
  if (!definitionId) return undefined;
  return runnerRunStartRandomStrengthSourceProfileFromPlanningCard(
    planningCardByDefinitionId(definitionId),
  );
}

export function runnerRunStartRandomStrengthSourceProfileFromPlanningCard(
  card: RunnerPlanningCard | undefined,
): RunnerRunStartRandomStrengthSourceProfile | undefined {
  const planning = card;
  const strength = planning?.engine.characteristics?.strength;
  const hasRunStartRandomStrengthAbility =
    planning?.engine.icebreakerAbilities?.some(
      (ability) =>
        ability.kind === "break_subroutine" &&
        ability.special?.kind === "run_start_random_strength_bonus",
    ) === true;
  return planning?.side === "runner" &&
    strength?.kind === "random_die" &&
    positiveSafeInteger(strength.dieSides) &&
    hasRunStartRandomStrengthAbility
    ? {
        sourceEffect: "random_run_strength",
        dieSides: strength.dieSides,
      }
    : undefined;
}

function positiveSafeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function sumExactPositiveAmounts(
  effects: readonly unknown[],
  predicate: (effect: Record<string, unknown>) => boolean,
): number | undefined {
  const matched = effects.flatMap((effect) =>
    effect !== null &&
    typeof effect === "object" &&
    predicate(effect as Record<string, unknown>)
      ? [effect]
      : [],
  );
  if (
    matched.length === 0 ||
    matched.some(
      (effect) =>
        !positiveSafeInteger((effect as Record<string, unknown>).amount),
    )
  ) {
    return undefined;
  }
  return matched.reduce(
    (sum, effect) => sum + Number((effect as Record<string, unknown>).amount),
    0,
  );
}
