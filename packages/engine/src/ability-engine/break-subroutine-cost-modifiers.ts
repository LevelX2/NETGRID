/**
 * Quotes additional break-subroutine costs from CardImplementation modifiers.
 *
 * This module reads active server-scoped sources for the encountered ICE and
 * returns a cost quote for the existing icebreaker action path. It does not
 * break subroutines, spend credits, or alter run state.
 */
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  SubroutineType,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpRoot,
  activeCardImplementationModifiersForRunnerInstalled,
  runnerInstalledCardIds,
  isPublicRunnerInstalledModifier,
  cardDefinitionForInstance,
  cardHasNormalizedSubtype,
  cardDefinitionMatchesModifierAppliesTo,
  isPublicRezzedCorpRootModifier,
  corpServerIdForInstalledCard,
  sameServerAsSourceApplies,
} from "./card-implementation-modifiers";
import { isCurrentTemporaryIceEncounter } from "../mechanics/temporary-ice-encounter";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { totalPublicRunnerIcebreakerCounters } from "./public-runner-icebreaker-counters";
import type {
  CardBreakAbilityUseCostModifierImplementation,
  CardBreakSubroutineCostModifierImplementation,
} from "./definition-types";

export type BreakSubroutineCostModifierQuote = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinition["id"];
  sourceTitle: string;
  amount: number;
  runDuration?: true;
};

/** The first prevented index carries its own per-attempt price. Unlike a
 * normal Icebreaker activation, a normally free finishing break still pays it. */
export function quotePreventedPaidBreakRetry(
  state: GameState,
  iceId: CardInstanceId,
  subroutineIndexes: readonly number[],
): BreakSubroutineCostModifierQuote | undefined {
  const prevention = state.run?.paidBreakerTracePrevention;
  if (
    state.run?.encounteredIceId !== iceId ||
    prevention?.iceId !== iceId ||
    !subroutineIndexes.includes(prevention.preventedIndex) ||
    prevention.retryAdditionalCreditCost === 0
  )
    return undefined;
  const source = cardDefinitionForInstance(state, prevention.sourceCardId);
  if (
    source.id !== prevention.sourceDefinitionId ||
    !Number.isSafeInteger(prevention.retryAdditionalCreditCost) ||
    prevention.retryAdditionalCreditCost < 0
  )
    throw new Error("paid_break_countertrace_surcharge_source_changed");
  return {
    sourceCardInstanceId: prevention.sourceCardId,
    sourceDefinitionId: source.id,
    sourceTitle: source.title,
    amount: prevention.retryAdditionalCreditCost,
  };
}

export type BreakSubroutineCostQuote = {
  subroutineCount: number;
  perSubroutineAdditionalCost: number;
  perAbilityUseAdditionalCost: number;
  selectedSubroutineAdditionalCost: number;
  totalAdditionalCost: number;
  modifiers: BreakSubroutineCostModifierQuote[];
  abilityUseModifiers: BreakSubroutineCostModifierQuote[];
  selectedModifiers: BreakSubroutineCostModifierQuote[];
  publicPayload: NonNullable<LegalAction["payload"]>;
};

function breakSubroutineCostModifierAppliesToIce(
  state: GameState,
  modifier:
    | CardBreakSubroutineCostModifierImplementation
    | CardBreakAbilityUseCostModifierImplementation,
  sourceCardInstanceId: CardInstanceId,
  iceId: CardInstanceId,
  iceDefinition: CardDefinition,
  breakerId?: CardInstanceId,
): boolean {
  if (
    modifier.operation !== "increase" ||
    modifier.sourceZone !== "corp_root" ||
    modifier.side !== "corp" ||
    !isPublicRezzedCorpRootModifier(modifier)
  )
    return false;
  if (
    !cardDefinitionMatchesModifierAppliesTo(iceDefinition, modifier.appliesTo)
  )
    return false;
  if (modifier.appliesToRunner) {
    if (!breakerId) return false;
    const breakerDefinition = cardDefinitionForInstance(state, breakerId);
    if (breakerDefinition.type !== modifier.appliesToRunner.cardType)
      return false;
    if (
      !cardHasNormalizedSubtype(
        breakerDefinition,
        modifier.appliesToRunner.subtype,
      )
    )
      return false;
  }
  if (
    modifier.sameServerAsSource &&
    isCurrentTemporaryIceEncounter(state, iceId)
  )
    return (
      corpServerIdForInstalledCard(state, sourceCardInstanceId) ===
      state.run?.attackedServerId
    );
  return sameServerAsSourceApplies(
    state,
    sourceCardInstanceId,
    iceId,
    modifier.sameServerAsSource,
  );
}

/**
 * Calculates the additional cost for breaking one or more subroutines on an ICE.
 *
 * The quote carries public source attribution so LegalAction payloads and
 * revalidation can stay aligned without exposing private source instance data.
 */
export function quoteBreakSubroutineCostModifiers(
  state: GameState,
  iceId: CardInstanceId,
  subroutineCount = 1,
  breakerId?: CardInstanceId,
  subroutineTypes: readonly SubroutineType[] = [],
  subroutineIndexes: readonly number[] = [],
  includeRunDuration = true,
): BreakSubroutineCostQuote {
  const safeSubroutineCount = Math.max(1, Math.floor(subroutineCount));
  const iceDefinition = cardDefinitionForInstance(state, iceId);
  const selectedModifiers: BreakSubroutineCostModifierQuote[] = [];
  const modifiers: BreakSubroutineCostModifierQuote[] = [];
  const abilityUseModifiers: BreakSubroutineCostModifierQuote[] = [];
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "break_subroutine_cost",
  )) {
    if (
      !breakSubroutineCostModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        breakerId,
      )
    )
      continue;
    const selectedType =
      match.modifier.sourceZone === "corp_root"
        ? match.modifier.onlySubroutineType
        : undefined;
    const matches = selectedType
      ? subroutineTypes.filter((type) => type === selectedType).length
      : 0;
    if (selectedType && matches === 0) continue;
    (selectedType ? selectedModifiers : modifiers).push({
      sourceCardInstanceId: match.sourceCardInstanceId,
      sourceDefinitionId: match.sourceDefinitionId,
      sourceTitle: match.sourceDefinition.title,
      amount: match.modifier.amount * (selectedType ? matches : 1),
    });
  }
  // Only the target ICE contributes its own price, including when a public
  // temporary encounter binds it without installing or rezzing it.
  const ice = state.cardInstances[iceId];
  if (
    iceDefinition.type === "ice" &&
    ice &&
    !ice.maintenance &&
    ((ice.rezzed &&
      ice.zone.side === "corp" &&
      ice.zone.zone === "serverIce") ||
      isCurrentTemporaryIceEncounter(state, iceId))
  ) {
    for (const modifier of cardImplementationForDefinitionId(iceDefinition.id)
      ?.modifiers ?? []) {
      if (
        modifier.kind !== "break_subroutine_cost" ||
        modifier.sourceZone !== "corp_installed"
      )
        continue;
      const amount =
        modifier.amount *
        totalPublicRunnerIcebreakerCounters(state, modifier.repeat.counterType);
      if (amount > 0)
        modifiers.push({
          sourceCardInstanceId: iceId,
          sourceDefinitionId: iceDefinition.id,
          sourceTitle: iceDefinition.title,
          amount,
        });
    }
  }
  const run = state.run;
  if (
    includeRunDuration &&
    run &&
    (run.encounteredIceId === iceId ||
      run.attackedServerId === corpServerIdForInstalledCard(state, iceId))
  ) {
    for (const modifier of run.runBreakSubroutineCostModifiers ?? []) {
      const source = cardDefinitionForInstance(
        state,
        modifier.sourceCardInstanceId,
      );
      if (
        source.id !== modifier.sourceDefinitionId ||
        !Number.isSafeInteger(modifier.amount) ||
        modifier.amount <= 0
      )
        throw Error("run_break_cost_source_changed");
      modifiers.push({
        ...modifier,
        sourceTitle: source.title,
        runDuration: true,
      });
    }
  }
  if (
    run?.runRipBreakCostModifiers?.length &&
    (run.encounteredIceId === iceId ||
      run.attackedServerId === corpServerIdForInstalledCard(state, iceId)) &&
    totalPublicRunnerIcebreakerCounters(state, "rip") > 0
  ) {
    for (const modifier of run.runRipBreakCostModifiers) {
      const source = cardDefinitionForInstance(
        state,
        modifier.sourceCardInstanceId,
      );
      if (source.id !== modifier.sourceDefinitionId)
        throw Error("rip_break_cost_source_changed");
      modifiers.push({
        ...modifier,
        sourceTitle: source.title,
      });
    }
  }
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "break_ability_use_cost",
  )) {
    if (
      match.modifier.sourceZone !== "corp_root" ||
      !breakSubroutineCostModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        breakerId,
      )
    )
      continue;
    abilityUseModifiers.push({
      sourceCardInstanceId: match.sourceCardInstanceId,
      sourceDefinitionId: match.sourceDefinitionId,
      sourceTitle: match.sourceDefinition.title,
      amount: match.modifier.amount,
    });
  }
  const runnerAbilityUseModifiers =
    activeCardImplementationModifiersForRunnerInstalled(
      state,
      "break_ability_use_cost",
    );
  if (iceDefinition.type === "ice" && runnerAbilityUseModifiers.length > 0) {
    const distinctBreakerTitles = new Set(
      runnerInstalledCardIds(state)
        .map((id) => cardDefinitionForInstance(state, id))
        .filter(
          (definition) =>
            definition.type === "program" &&
            cardHasNormalizedSubtype(definition, "icebreaker"),
        )
        .map((definition) => definition.title),
    ).size;
    for (const match of runnerAbilityUseModifiers) {
      const modifier = match.modifier;
      if (
        modifier.sourceZone !== "runner_installed" ||
        !isPublicRunnerInstalledModifier(modifier)
      )
        continue;
      const amounts = modifier.amountsByDistinctInstalledBreakerTitleCount;
      if (
        amounts.length === 0 ||
        amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0)
      )
        throw new Error("INVALID_DISTINCT_BREAKER_TITLE_COST_SCHEDULE");
      if (distinctBreakerTitles >= amounts.length) continue;
      const amount = amounts[distinctBreakerTitles]!;
      if (amount === 0) continue;
      abilityUseModifiers.push({
        sourceCardInstanceId: match.sourceCardInstanceId,
        sourceDefinitionId: match.sourceDefinitionId,
        sourceTitle: match.sourceDefinition.title,
        amount,
      });
    }
  }
  const preventionCost = quotePreventedPaidBreakRetry(
    state,
    iceId,
    subroutineIndexes,
  );
  if (preventionCost) selectedModifiers.push(preventionCost);
  modifiers.sort((left, right) =>
    `${left.sourceDefinitionId}:${left.sourceCardInstanceId}`.localeCompare(
      `${right.sourceDefinitionId}:${right.sourceCardInstanceId}`,
    ),
  );
  abilityUseModifiers.sort((left, right) =>
    `${left.sourceDefinitionId}:${left.sourceCardInstanceId}`.localeCompare(
      `${right.sourceDefinitionId}:${right.sourceCardInstanceId}`,
    ),
  );
  const perSubroutineAdditionalCost = modifiers.reduce(
    (sum, modifier) => sum + modifier.amount,
    0,
  );
  const perAbilityUseAdditionalCost = abilityUseModifiers.reduce(
    (sum, modifier) => sum + modifier.amount,
    0,
  );
  const selectedSubroutineAdditionalCost = selectedModifiers.reduce(
    (sum, modifier) => sum + modifier.amount,
    0,
  );
  const totalAdditionalCost =
    perSubroutineAdditionalCost * safeSubroutineCount +
    perAbilityUseAdditionalCost +
    selectedSubroutineAdditionalCost;
  const publicPayload: NonNullable<LegalAction["payload"]> = {};
  if (totalAdditionalCost > 0) {
    if (modifiers.length > 0) {
      publicPayload.breakSubroutineCostSourceDefinitionIds = modifiers
        .map((modifier) => modifier.sourceDefinitionId)
        .join(",");
      publicPayload.breakSubroutineCostSourceTitles = modifiers
        .map((modifier) => modifier.sourceTitle)
        .join(",");
      publicPayload.breakSubroutineCostPerSubroutine =
        perSubroutineAdditionalCost;
    }
    if (selectedModifiers.length) {
      publicPayload.breakSubroutineSelectedAdditionalCost =
        selectedSubroutineAdditionalCost;
      publicPayload.breakSubroutineSelectedCostSourceDefinitionIds =
        selectedModifiers
          .map((modifier) => modifier.sourceDefinitionId)
          .join(",");
    }
    if (abilityUseModifiers.length > 0) {
      publicPayload.breakAbilityUseCostSourceDefinitionIds = abilityUseModifiers
        .map((modifier) => modifier.sourceDefinitionId)
        .join(",");
      publicPayload.breakAbilityUseCostSourceTitles = abilityUseModifiers
        .map((modifier) => modifier.sourceTitle)
        .join(",");
      publicPayload.breakAbilityUseAdditionalCost = perAbilityUseAdditionalCost;
    }
  }
  return {
    subroutineCount: safeSubroutineCount,
    perSubroutineAdditionalCost,
    perAbilityUseAdditionalCost,
    selectedSubroutineAdditionalCost,
    totalAdditionalCost,
    modifiers,
    abilityUseModifiers,
    selectedModifiers,
    publicPayload,
  };
}
