import { isCorpRootZone } from "../mechanics/corp-root-zone";
import {
  isCorpScoredTitleDifficultySource,
  corpHasScoredAgendaTitle,
} from "../mechanics/corp-scored-agenda-history";
import { sparePartMemoryBonus } from "./card-reserve-facts";
/**
 * Calculates effective game values derived from CardImplementation modifiers.
 *
 * This module is read-only. It combines base state/catalog values with active
 * modifier queries and injected host dependencies, but it must not create
 * actions, mutate state, or decide visibility beyond public modifier use.
 */
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CounterType,
  GameState,
  PurgeableRunnerVirusCounterType,
  Side,
} from "@netgrid/shared";
import { fortVirusCounterEffectCount } from "../mechanics/fort-virus-counter-effects";
import {
  activeCardImplementationModifiersForCorpRoot,
  activeCardImplementationModifiersForRunnerInstalled,
  activeCardImplementationModifiersForScoredCorpAgendas,
  cardDefinitionMatchesModifierAppliesTo,
  corpServerIdForInstalledCard,
  isPublicRezzedCorpRootModifier,
  isPublicRunnerInstalledModifier,
  isPublicScoredCorpAgendaModifier,
} from "./card-implementation-modifiers";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../card-implementations/registry";
import type { CardAgendaDifficultyModifierImplementation } from "./definition-types";

function compileIcebreakerStrengthCounterModifiers() {
  const modifiersByCounterType = new Map<CounterType, number>();
  for (const implementation of CARD_IMPLEMENTATIONS) {
    for (const window of implementation.fortRunWindows ?? []) {
      if (window.kind !== "transfer_strength_counter_after_pass") continue;
      const previous = modifiersByCounterType.get(window.counterType);
      if (
        previous !== undefined &&
        previous !== window.counterEffect.amountPerCounter
      )
        throw Error("STRENGTH_COUNTER_SEMANTICS_CONFLICT");
      modifiersByCounterType.set(
        window.counterType,
        window.counterEffect.amountPerCounter,
      );
    }
    for (const capability of [
      ...(implementation.abilities ?? []),
      ...(implementation.accessEffects ?? []),
    ]) {
      for (const effect of capability.effects ?? []) {
        if (
          effect.kind !== "add_counter_to_all_installed_runner_icebreakers" ||
          effect.counterType === "rip"
        )
          continue;
        const amountPerCounter = effect.counterEffect.amountPerCounter;
        const existing = modifiersByCounterType.get(effect.counterType);
        if (existing !== undefined && existing !== amountPerCounter)
          throw new Error(
            `Widerspruechliche Icebreaker-Counterwirkung fuer ${effect.counterType}.`,
          );
        modifiersByCounterType.set(effect.counterType, amountPerCounter);
      }
    }
  }
  return [...modifiersByCounterType];
}

const icebreakerStrengthCounterModifiers =
  compileIcebreakerStrengthCounterModifiers();

export function icebreakerStrengthModifierFromDeclarativeCounters(
  state: GameState,
  breakerId: CardInstanceId,
): number {
  const instance = state.cardInstances[breakerId];
  if (!instance) return 0;
  return icebreakerStrengthCounterModifiers.reduce(
    (sum, [counterType, amountPerCounter]) =>
      sum +
      Math.max(0, Math.floor(instance.counters?.[counterType] ?? 0)) *
        amountPerCounter,
    0,
  );
}

/** Wear cannot itself take a breaker below zero. Independent penalties may. */
export function breakerStrengthAfterStrain(
  unwornStrength: number,
  strain: number,
): number {
  return unwornStrength - Math.min(Math.max(0, unwornStrength), strain);
}

export function breakerStrain(instance: CardInstance): number {
  const count = instance.counters?.strain;
  return count &&
    cardImplementationForDefinitionId(instance.definitionId)
      ?.encounterCompletionIceCounters?.sourceStrain !== undefined
    ? count
    : 0;
}

export function serverDifficultyIncreaseFromRunCounters(
  state: GameState,
  agendaId: CardInstanceId,
): number {
  const zone = state.cardInstances[agendaId]?.zone;
  if (!zone || !isCorpRootZone(zone)) return 0;
  return fortVirusCounterEffectCount(
    state.serverAgendaCostCountersByServer?.[zone.serverId] ?? 0,
  );
}

export type EffectiveAgendaDifficultyDependencies = {
  // The server's run-counter rule is supplied by the host. Card modifiers are
  // evaluated here from their declared agenda_difficulty contract.
  definitionFor: (state: GameState, cardId: CardInstanceId) => CardDefinition;
  serverDifficultyIncreaseFromRunCounters: (
    state: GameState,
    agendaId: CardInstanceId,
  ) => number;
};

/**
 * Returns the effective maximum hand size used by PlayerView and cleanup.
 */
export function maxHandSize(state: GameState, side: Side): number {
  if (side === "corp")
    return Math.max(
      0,
      state.corp.maxHandSize - (state.corp.permanentHandSizeLoss ?? 0) +
        cardImplementationHandSizeModifier(state, "corp") -
        cardImplementationCorpHandSizeVirusReduction(state),
    );
  return (
    state.runner.maxHandSize +
    cardImplementationHandSizeModifier(state, "runner") -
    state.runner.coreDamage -
    (state.runner.permanentHandSizeLoss ?? 0)
  );
}

// Select only immutable matching declarations. Scope validation and all
// counter arithmetic still happen at the live hand-size read.
const corpHandSizeVirusReductions = CARD_IMPLEMENTATIONS.flatMap(
  (implementation) => {
    const virusCounter = implementation.virusCounter;
    const effect = virusCounter?.continuousEffect;
    return virusCounter &&
      effect?.kind === "corp_hand_size_reduce_per_two_counters"
      ? [
          {
            cardDefinitionId: implementation.cardDefinitionId,
            virusCounter,
            effect,
          },
        ]
      : [];
  },
);

function cardImplementationCorpHandSizeVirusReduction(
  state: GameState,
): number {
  return corpHandSizeVirusReductions.reduce(
    (sum, { cardDefinitionId, virusCounter, effect }) => {
      const scope = virusCounter.addOnSuccessfulRun?.counterScope.kind;
      if (!scope)
        throw new Error(
          "Virus-Handkartenlimit-Effekt hat keinen Counter-Scope.",
        );
      const counters =
        scope === "shared_corp_pool"
          ? Math.max(
              0,
              Math.floor(
                state.purgeableRunnerVirusCounters?.corp?.[
                  virusCounter.counterKind as PurgeableRunnerVirusCounterType
                ] ?? 0,
              ),
            )
          : scope === "source_card"
            ? Object.values(state.cardInstances).reduce(
                (total, instance) =>
                  instance.definitionId === cardDefinitionId
                    ? total +
                      Math.max(0, Math.floor(instance.counters?.virus ?? 0))
                    : total,
                0,
              )
            : 0;
      return (
        sum + Math.floor(counters / effect.perCounters) * effect.amountPerGroup
      );
    },
    0,
  );
}

const runnerMemoryCounterReductions = CARD_IMPLEMENTATIONS.flatMap((card) =>
  (card.runnerCounterEffects ?? []).flatMap((counter) => {
    const reduction = counter.memoryLimitReduction;
    if (!reduction) return [];
    if (
      !Number.isSafeInteger(reduction.countersPerGroup) ||
      reduction.countersPerGroup < 1 ||
      !Number.isSafeInteger(reduction.amountPerGroup) ||
      reduction.amountPerGroup < 1
    )
      throw Error("RUNNER_MEMORY_LIMIT_COUNTER_REDUCTION_INVALID");
    return [{ counterType: counter.counterType, ...reduction }];
  }),
);
function runnerMemoryLimitCounterReduction(state: GameState): number {
  return runnerMemoryCounterReductions.reduce((sum, rule) => {
    const counter =
      state.cardInstances[state.runner.identity]?.counters?.[
        rule.counterType
      ] ?? 0;
    return (
      sum + Math.floor(counter / rule.countersPerGroup) * rule.amountPerGroup
    );
  }, 0);
}

/**
 * Returns the effective Runner memory limit used by PlayerView and install
 * legality. The base state remains the legacy/base value; modifiers are added
 * here to avoid double counting in card data.
 */
export function runnerMemoryLimit(state: GameState): number {
  return Math.max(
    0,
    runnerBaseMemoryLimit(state) +
      cardImplementationMemoryUnitModifier(state) +
      sparePartMemoryBonus(state) +
      temporaryRunnerMemoryLimitModifier(state) -
      runnerMemoryLimitCounterReduction(state),
  );
}

/**
 * Calculates the effective agenda difficulty used by score LegalActions and
 * revalidation.
 *
 * Only declared agenda_difficulty modifiers and the server's run-counter rule
 * change the printed value. Run-window restrictions do not imply a discount.
 */
export function effectiveAgendaDifficulty(
  deps: EffectiveAgendaDifficultyDependencies,
  state: GameState,
  agendaId: CardInstanceId,
): number {
  const definition = deps.definitionFor(state, agendaId);
  if (definition.type !== "agenda")
    throw new Error("Difficulty kann nur fuer Agenda-Karten berechnet werden.");
  let difficulty = definition.advancementRequirement ?? 0;
  difficulty += cardImplementationAgendaDifficultyModifier(
    state,
    agendaId,
    definition,
  );
  difficulty += deps.serverDifficultyIncreaseFromRunCounters(state, agendaId);
  return Math.max(0, difficulty);
}

function positiveCardImplementationModifierAmount(
  kind: string,
  amount: number,
): number {
  if (!Number.isInteger(amount) || amount <= 0)
    throw new Error(`${kind}-Modifier ist ungueltig.`);
  return amount;
}

function cardImplementationHandSizeModifier(
  state: GameState,
  side: Side,
): number {
  const runnerInstalled = activeCardImplementationModifiersForRunnerInstalled(
    state,
    "hand_size",
  ).filter(
    (active) =>
      active.modifier.side === side &&
      isPublicRunnerInstalledModifier(active.modifier),
  );
  const scoredCorpAgendas =
    side === "corp"
      ? activeCardImplementationModifiersForScoredCorpAgendas(
          state,
          "hand_size",
        ).filter((active) => isPublicScoredCorpAgendaModifier(active.modifier))
      : [];
  const rezzedCorpRoots =
    side === "corp"
      ? activeCardImplementationModifiersForCorpRoot(state, "hand_size").filter(
          (active) => isPublicRezzedCorpRootModifier(active.modifier),
        )
      : [];
  return [...runnerInstalled, ...scoredCorpAgendas, ...rezzedCorpRoots].reduce(
    (sum, active) =>
      sum +
      (active.modifier.operation === "decrease" ? -1 : 1) *
        positiveCardImplementationModifierAmount(
          "hand_size",
          active.modifier.amount,
        ),
    0,
  );
}

function cardImplementationMemoryUnitModifier(state: GameState): number {
  return activeCardImplementationModifiersForRunnerInstalled(
    state,
    "memory_units",
  )
    .filter((active) => isPublicRunnerInstalledModifier(active.modifier))
    .reduce(
      (sum, active) =>
        sum +
        positiveCardImplementationModifierAmount(
          "memory_units",
          active.modifier.amount,
        ),
      0,
    );
}

function runnerBaseMemoryLimit(state: GameState): number {
  return state.runner.rig.hardware.some((cardId) => {
    const definitionId = state.cardInstances[cardId]?.definitionId;
    return (
      definitionId &&
      cardImplementationForDefinitionId(definitionId)?.runnerUtilityLongtail
        ?.kind === "base_memory_equals_grip_count"
    );
  })
    ? state.runner.grip.length
    : state.runner.memoryLimit;
}

function temporaryRunnerMemoryLimitModifier(state: GameState): number {
  return (state.temporaryRunnerMemoryLimitModifiersUntilEndOfTurn ?? []).reduce(
    (sum, modifier) => sum - Math.max(0, Math.floor(modifier.amount)),
    0,
  );
}

function cardImplementationAgendaDifficultyModifier(
  state: GameState,
  agendaId: CardInstanceId,
  agendaDefinition: CardDefinition,
): number {
  const scoredModifier = activeCardImplementationModifiersForScoredCorpAgendas(
    state,
    "agenda_difficulty",
  ).reduce((sum, active) => {
    const modifier: CardAgendaDifficultyModifierImplementation =
      active.modifier;
    if (!isPublicScoredCorpAgendaModifier(modifier)) return sum;
    if (
      !cardDefinitionMatchesModifierAppliesTo(
        agendaDefinition,
        modifier.appliesTo,
      )
    )
      return sum;
    if (
      typeof modifier.amount !== "number" ||
      !Number.isInteger(modifier.amount) ||
      modifier.amount <= 0
    )
      return sum;
    return (
      sum +
      (modifier.operation === "reduce" ? -modifier.amount : modifier.amount)
    );
  }, 0);
  let previouslyScored: boolean | undefined;
  const runnerInstalledModifier =
    activeCardImplementationModifiersForRunnerInstalled(
      state,
      "agenda_difficulty",
    ).reduce((sum, active) => {
      const modifier: CardAgendaDifficultyModifierImplementation =
        active.modifier;
      if (!isPublicRunnerInstalledModifier(modifier)) return sum;
      if (
        !cardDefinitionMatchesModifierAppliesTo(
          agendaDefinition,
          modifier.appliesTo,
        )
      )
        return sum;
      if (modifier.appliesTo.corpScoredSameTitle) {
        if (!isCorpScoredTitleDifficultySource(state, active)) return sum;
        previouslyScored ??= corpHasScoredAgendaTitle(state, agendaDefinition);
        if (!previouslyScored) return sum;
      }
      if (
        typeof modifier.amount !== "number" ||
        !Number.isInteger(modifier.amount) ||
        modifier.amount <= 0
      )
        return sum;
      return (
        sum +
        (modifier.operation === "reduce" ? -modifier.amount : modifier.amount)
      );
    }, 0);
  const rootModifier = activeCardImplementationModifiersForCorpRoot(
    state,
    "agenda_difficulty",
  ).reduce((sum, active) => {
    const modifier: CardAgendaDifficultyModifierImplementation =
      active.modifier;
    if (!isPublicRezzedCorpRootModifier(modifier)) return sum;
    if (
      !cardDefinitionMatchesModifierAppliesTo(
        agendaDefinition,
        modifier.appliesTo,
      )
    )
      return sum;
    if (
      modifier.appliesTo.sameServerAsSource &&
      !sameCorpServerAsSource(state, active.sourceCardInstanceId, agendaId)
    )
      return sum;
    if (
      typeof modifier.amount !== "number" ||
      !Number.isInteger(modifier.amount) ||
      modifier.amount <= 0
    )
      return sum;
    return (
      sum +
      (modifier.operation === "reduce" ? -modifier.amount : modifier.amount)
    );
  }, 0);
  return scoredModifier + runnerInstalledModifier + rootModifier;
}

function sameCorpServerAsSource(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
  targetCardInstanceId: CardInstanceId,
): boolean {
  const sourceServerId = corpServerIdForInstalledCard(
    state,
    sourceCardInstanceId,
  );
  const targetServerId = corpServerIdForInstalledCard(
    state,
    targetCardInstanceId,
  );
  return Boolean(sourceServerId) && sourceServerId === targetServerId;
}
