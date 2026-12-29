import { hostedArchivesIce } from "../mechanics/corp-archives-ice-host-state";
import { effectiveIceRunSubroutines } from "../mechanics/effective-ice-run-subroutines";
import {
  extraNonStrengthIceSubtypes,
  filterIceStrengthIncrease,
  projectedIceSubtypeSet,
} from "./encounter-rolled-ice-subtype";
import { temporaryFortIceStrengthDelta } from "./temporary-fort-ice-strength";
/**
 * Calculates public ICE strength bonuses from CardImplementation modifiers.
 *
 * The query is read-only and current-state based. It supports scored agenda and
 * rezzed Corp installed sources but does not contain card-specific strength rules.
 */
import { totalPublicRunnerIcebreakerCounters } from "./public-runner-icebreaker-counters";
import { requireInstalledCardEncounterSnapshot } from "./encounter-installed-card-snapshot";
import type { RunEncounterStrengthEffect } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  VisibleCard,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import {
  activeCardImplementationModifiersForCorpInstalled,
  activeCardImplementationModifiersForCorpRoot,
  activeCardImplementationModifiersForRunnerInstalled,
  activeCardImplementationModifiersForScoredCorpAgendas,
  cardDefinitionForInstance,
  cardHasNormalizedSubtype,
  cardInstanceFor,
  cardInstanceMatchesModifierAppliesTo,
  isPublicRezzedCorpRootModifier,
  isPublicRunnerInstalledModifier,
  isPublicScoredCorpAgendaModifier,
  sameServerAsSourceApplies,
} from "./card-implementation-modifiers";
import type { CardIceStrengthModifierImplementation } from "./definition-types";
import {
  encounterIceStrengthBonusFor,
  runnerIceStrengthReductionsIgnored,
} from "./encounter-ice-strength";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { runIceStrengthBonusFor } from "./run-ice-strength";
import { isCurrentTemporaryIceEncounter } from "../mechanics/temporary-ice-encounter";
import {
  applyDeclaredIceCounterMinimum,
  installedIceCounterStrength,
} from "./installed-ice-counters";

/**
 * Marginal encounter quote for an additional passive Runner installation.
 * The caller must bind its legal install separately. Mixed effects and scoped
 * sources without a visible target binding are deliberately unsupported.
 */
export function projectVisibleIceAfterPassiveRunnerInstall(
  sourceDefinitionId: number,
  ice: VisibleCard,
): VisibleCard | undefined {
  const implementation = cardImplementationForDefinitionId(sourceDefinitionId);
  const modifiers = implementation?.modifiers;
  if (
    !implementation ||
    !modifiers?.length ||
    Object.keys(implementation).some(
      (key) => key !== "cardDefinitionId" && key !== "modifiers",
    ) ||
    modifiers.some(
      (modifier) =>
        modifier.kind !== "ice_strength" ||
        modifier.operation !== "reduce" ||
        !isPublicRunnerInstalledModifier(modifier) ||
        modifier.appliesTo.sameServerAsSource === true ||
        modifier.appliesTo.sourceCardOnly === true ||
        modifier.appliesTo.position !== undefined ||
        modifier.appliesTo.subroutineComposition !== undefined ||
        modifier.repeat !== undefined ||
        modifier.appliesTo.side !== "corp" ||
        modifier.appliesTo.cardType !== "ice" ||
        !Number.isSafeInteger(modifier.amount) ||
        modifier.amount <= 0,
    )
  )
    return undefined;
  const quote = ice.effectiveRunQuote;
  // A new installation changes a future entry count. This marginal, stateless
  // helper cannot certify the after-board; callers need the native rig projection.
  if (
    quote?.installedCardEncounter?.assumption ===
    "same_installed_cards_at_entry"
  )
    return undefined;
  if (
    !ice.known ||
    ice.rezzed !== true ||
    ice.type !== "ice" ||
    !quote ||
    quote.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId ||
    !Number.isSafeInteger(quote.effectiveStrength) ||
    !Number.isSafeInteger(quote.encounterStrength)
  )
    return undefined;
  if (
    quote.runnerStrengthReductionsIgnored &&
    CARD_DEFINITIONS_BY_ID[sourceDefinitionId]?.side === "runner"
  )
    return structuredClone(ice);
  const reduction = (encounter: boolean) =>
    modifiers.reduce((sum, modifier) => {
      if (modifier.kind !== "ice_strength") return sum;
      if (!encounter && modifier.appliesTo.encounteredOnly) return sum;
      if (
        modifier.appliesTo.subtype &&
        !ice.subtypes?.includes(modifier.appliesTo.subtype)
      )
        return sum;
      return sum + modifier.amount;
    }, 0);
  return {
    ...ice,
    effectiveRunQuote: {
      ...quote,
      effectiveStrength: applyDeclaredIceCounterMinimum(
        ice.counters,
        quote.effectiveStrength - reduction(false),
      ),
      encounterStrength: applyDeclaredIceCounterMinimum(
        ice.counters,
        quote.encounterStrength! - reduction(true),
      ),
    },
  };
}

function iceStrengthModifierAppliesToIce(
  state: GameState,
  modifier: CardIceStrengthModifierImplementation,
  sourceCardInstanceId: CardInstanceId,
  iceId: CardInstanceId,
  iceDefinition: CardDefinition,
  encounteredIceId: CardInstanceId | undefined,
): boolean {
  if (
    !isPublicRezzedCorpRootModifier(modifier) &&
    !isPublicRunnerInstalledModifier(modifier) &&
    !isPublicScoredCorpAgendaModifier(modifier) &&
    !(
      modifier.activeWhile === "rezzed" &&
      modifier.sourceZone === "corp_installed" &&
      modifier.visibility === "public"
    )
  )
    return false;
  if (modifier.appliesTo.encounteredOnly && encounteredIceId !== iceId)
    return false;
  if (modifier.appliesTo.side !== "corp") return false;
  if (modifier.appliesTo.sourceCardOnly && sourceCardInstanceId !== iceId)
    return false;
  if (
    modifier.appliesTo.position === "outermost" &&
    !state.corp.servers.some((server) => server.ice.at(-1) === iceId)
  )
    return false;
  if (
    modifier.appliesTo.position === "innermost" &&
    !state.corp.servers.some((server) => server.ice[0] === iceId)
  )
    return false;
  if (
    modifier.appliesTo.position === "only" &&
    !state.corp.servers.some(
      (server) => server.ice.length === 1 && server.ice[0] === iceId,
    )
  )
    return false;
  if (
    extraNonStrengthIceSubtypes(iceDefinition).length &&
    modifier.appliesTo.subtype &&
    !cardHasNormalizedSubtype(iceDefinition, modifier.appliesTo.subtype)
  )
    return false;
  if (
    !cardInstanceMatchesModifierAppliesTo(
      state,
      iceId,
      iceDefinition,
      modifier.appliesTo,
    )
  )
    return false;
  if (modifier.appliesTo.subroutineComposition === "all_trace") {
    const subroutines = effectiveIceRunSubroutines(state, iceId, iceDefinition);
    if (
      subroutines.length === 0 ||
      subroutines.some((subroutine) => subroutine.type !== "initiate_trace")
    )
      return false;
  }
  return sameServerAsSourceApplies(
    state,
    sourceCardInstanceId,
    iceId,
    modifier.appliesTo.sameServerAsSource,
  );
}

/** Installed order is public; unrezzed, unidentified and maintained ICE count. */
function iceStrengthRepeatCount(
  state: GameState,
  sourceId: CardInstanceId,
  modifier: CardIceStrengthModifierImplementation,
): number {
  if (!modifier.repeat) return 1;
  if (modifier.repeat.kind === "for_each_runner_icebreaker_counter") {
    if (
      modifier.sourceZone !== "corp_installed" ||
      modifier.appliesTo.sourceCardOnly !== true ||
      modifier.repeat.counterType !== "rip"
    )
      throw new Error("ICE_STRENGTH_COUNTER_REPEAT_CONTRACT_INVALID");
    return totalPublicRunnerIcebreakerCounters(
      state,
      modifier.repeat.counterType,
    );
  }
  if (
    modifier.repeat.kind !== "for_each_installed_ice" ||
    modifier.repeat.scope !== "outside_source_same_server" ||
    modifier.repeat.excludeSource !== true ||
    modifier.sourceZone !== "corp_installed" ||
    modifier.appliesTo.sourceCardOnly !== true
  )
    throw new Error("ICE_STRENGTH_REPEAT_CONTRACT_INVALID");
  const source = state.cardInstances[sourceId];
  if (source?.zone.side !== "corp" || source.zone.zone !== "serverIce")
    throw new Error("ICE_STRENGTH_REPEAT_SOURCE_NOT_INSTALLED");
  const serverId = source.zone.serverId;
  const server = state.corp.servers.find((entry) => entry.id === serverId);
  const index = server?.ice.indexOf(sourceId);
  if (!server || index === undefined || index < 0)
    throw new Error("ICE_STRENGTH_REPEAT_SOURCE_POSITION_MISSING");
  return server.ice.length - index - 1;
}

/**
 * Returns the active CardImplementation strength bonus for one rezzed ICE.
 *
 * PlayerView, encounter, and revalidation callers must add this to the same
 * base strength they already use, rather than duplicating modifier traversal.
 */
function currentStrengthContribution(
  state: GameState,
  iceId: CardInstanceId,
  sourceId: CardInstanceId,
  amount: number,
) {
  return amount < 0 &&
    cardDefinitionForInstance(state, sourceId).side === "runner" &&
    runnerIceStrengthReductionsIgnored(state, iceId)
    ? 0
    : filterIceStrengthIncrease(state, iceId, amount);
}

function runScopedEncounterStrengthContribution(
  state: GameState,
  iceId: CardInstanceId,
  encounteredIceId: CardInstanceId | undefined,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  const runEffect = prospectiveRunEffect ?? state.run;
  if (
    encounteredIceId === iceId &&
    (runEffect?.encounterIceStrengthDelta !== undefined ||
      runEffect?.encounterIceBaseStrengthZeroSubtype !== undefined)
  ) {
    const selected = runEffect.encounterIceBaseStrengthZeroSubtype;
    const delta = runEffect.encounterIceStrengthDelta;
    const sourceId = runEffect.successfulRunSourceCardId,
      definitionId = runEffect.successfulRunSourceDefinitionId;
    if (
      (selected === undefined
        ? !Number.isSafeInteger(delta) || delta === 0
        : (selected !== "code_gate" && selected !== "wall") ||
          delta !== undefined) ||
      !sourceId ||
      !definitionId ||
      state.cardInstances[sourceId]?.definitionId !== definitionId ||
      state.cardInstances[sourceId]?.owner !== "runner" ||
      state.cardInstances[sourceId]?.controller !== "runner"
    )
      throw new Error("RUN_ENCOUNTER_STRENGTH_DELTA_INVALID");
    if (selected) {
      const definition = cardDefinitionForInstance(state, iceId);
      if (
        !projectedIceSubtypeSet(
          definition,
          state.cardInstances[iceId],
          false,
        ).some((s) => s.toLowerCase().replace(/[ -]+/gu, "_") === selected)
      )
        return 0;
      const variable = state.cardInstances[iceId]?.variableIceState;
      const base =
        variable?.family === "x_strength" &&
        typeof variable.strength === "number"
          ? variable.strength
          : (definition.strength ?? 0);
      return currentStrengthContribution(state, iceId, sourceId, -base);
    }
    return currentStrengthContribution(state, iceId, sourceId, delta!);
  }
  return 0;
}

function runnerInstalledIceStrengthContribution(
  state: GameState,
  iceId: CardInstanceId,
  iceDefinition: CardDefinition,
  encounteredIceId: CardInstanceId | undefined,
  temporaryEncounter = false,
): number {
  let bonus = 0;
  for (const match of activeCardImplementationModifiersForRunnerInstalled(
    state,
    "ice_strength",
  )) {
    if (
      (temporaryEncounter && !match.modifier.duringBoundTemporaryEncounter) ||
      !iceStrengthModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        encounteredIceId,
      )
    )
      continue;
    bonus += currentStrengthContribution(
      state,
      iceId,
      match.sourceCardInstanceId,
      match.modifier.operation === "reduce"
        ? -match.modifier.amount
        : match.modifier.amount,
    );
  }
  return bonus;
}

export function iceStrengthModifierBonusFor(
  state: GameState,
  iceId: CardInstanceId,
  encounteredIceId = state.run?.encounteredIceId,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  const iceInstance = cardInstanceFor(state, iceId);
  const rawFortDelta = temporaryFortIceStrengthDelta(state, iceId);
  const fortDelta =
    rawFortDelta && runnerIceStrengthReductionsIgnored(state, iceId)
      ? 0
      : filterIceStrengthIncrease(state, iceId, rawFortDelta);
  if (!iceInstance.rezzed) {
    let bonus = fortDelta + installedIceCounterStrength(state, iceId);
    if (!isCurrentTemporaryIceEncounter(state, iceId)) return bonus;
    bonus += encounterIceStrengthBonusFor(state, iceId);
    const definition = cardDefinitionForInstance(state, iceId);
    if (definition.type !== "ice") return bonus;
    for (const modifier of cardImplementationForDefinitionId(definition.id)
      ?.modifiers ?? []) {
      if (
        modifier.kind === "ice_strength" &&
        modifier.duringBoundTemporaryEncounter === true &&
        iceStrengthModifierAppliesToIce(
          state,
          modifier,
          iceId,
          iceId,
          definition,
          encounteredIceId,
        )
      ) {
        const amount =
          modifier.amount * iceStrengthRepeatCount(state, iceId, modifier);
        bonus += filterIceStrengthIncrease(
          state,
          iceId,
          modifier.operation === "reduce" ? -amount : amount,
        );
      }
    }
    bonus += runnerInstalledIceStrengthContribution(
      state,
      iceId,
      definition,
      encounteredIceId,
      true,
    );
    return (
      bonus +
      runScopedEncounterStrengthContribution(
        state,
        iceId,
        encounteredIceId,
        prospectiveRunEffect,
      )
    );
  }
  const iceDefinition = cardDefinitionForInstance(state, iceId);
  if (iceDefinition.type !== "ice") return 0;
  requireInstalledCardEncounterSnapshot(state, iceId);
  let bonus =
    fortDelta +
    encounterIceStrengthBonusFor(state, iceId) +
    filterIceStrengthIncrease(
      state,
      iceId,
      runIceStrengthBonusFor(state, iceId),
    ) +
    installedIceCounterStrength(state, iceId);
  const host = cardImplementationForDefinitionId(iceDefinition.id)?.corpArchivesIceHost;
  if (host) bonus += filterIceStrengthIncrease(
    state, iceId, hostedArchivesIce(state, iceId).length * host.strengthPerHostedIce,
  );
  bonus += runScopedEncounterStrengthContribution(
    state,
    iceId,
    encounteredIceId,
    prospectiveRunEffect,
  );
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "ice_strength",
  )) {
    if (
      match.modifier.sourceZone !== "corp_root" ||
      !iceStrengthModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        encounteredIceId,
      )
    )
      continue;
    bonus += currentStrengthContribution(
      state,
      iceId,
      match.sourceCardInstanceId,
      match.modifier.operation === "reduce"
        ? -match.modifier.amount
        : match.modifier.amount,
    );
  }
  for (const match of activeCardImplementationModifiersForCorpInstalled(
    state,
    "ice_strength",
  )) {
    if (
      match.modifier.sourceZone !== "corp_installed" ||
      !iceStrengthModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        encounteredIceId,
      )
    )
      continue;
    const amount =
      match.modifier.amount *
      iceStrengthRepeatCount(state, match.sourceCardInstanceId, match.modifier);
    bonus += currentStrengthContribution(
      state,
      iceId,
      match.sourceCardInstanceId,
      match.modifier.operation === "reduce" ? -amount : amount,
    );
  }
  bonus += runnerInstalledIceStrengthContribution(
    state,
    iceId,
    iceDefinition,
    encounteredIceId,
  );
  for (const match of activeCardImplementationModifiersForScoredCorpAgendas(
    state,
    "ice_strength",
  )) {
    if (
      !iceStrengthModifierAppliesToIce(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        iceId,
        iceDefinition,
        encounteredIceId,
      )
    )
      continue;
    bonus += currentStrengthContribution(
      state,
      iceId,
      match.sourceCardInstanceId,
      match.modifier.operation === "reduce"
        ? -match.modifier.amount
        : match.modifier.amount,
    );
  }
  return bonus;
}
