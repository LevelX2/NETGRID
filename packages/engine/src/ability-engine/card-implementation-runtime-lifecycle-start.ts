import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { trashEmptyCorpCreditSource } from "./hosted-credit-checkpoint";
import { startHostedCreditWithdrawal } from "./hosted-credit-withdrawal";
import { executeCardImplementationEffects } from "./effect-interpreter";
import type {
  CardImplementationRuntimeDependencies,
  RuntimeEffectCollector,
} from "./card-implementation-runtime-dependency-types";
import { cardImplementationConditionMet } from "./card-implementation-runtime-shared";
import type { CardLifecycleTriggeredAbilityImplementation } from "./definition-types";
import { lifecycleForDefinition } from "./card-capability-binding";

export function cardImplementationStartOfCorpTurnAbilities(
  definition: CardDefinition,
): NonNullable<
  import("./definition-types").CardLifecycleImplementation["start_of_corp_turn"]
> {
  return lifecycleForDefinition(definition)?.start_of_corp_turn ?? [];
}

export function cardImplementationStartOfRunnerTurnAbilities(
  definition: CardDefinition,
): readonly CardLifecycleTriggeredAbilityImplementation[] {
  return lifecycleForDefinition(definition)?.start_of_runner_turn ?? [];
}

export function cardImplementationRunnerRunStartAbilities(
  definition: CardDefinition,
): readonly CardLifecycleTriggeredAbilityImplementation[] {
  return lifecycleForDefinition(definition)?.on_runner_run_start ?? [];
}

export function cardImplementationStartOfCorpTurnSourceIds(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
): CardInstanceId[] {
  return [...deps.rezzedCorpRootCardIds(state), ...state.corp.scoreArea].sort();
}

export function cardImplementationRunnerInstalledSourceIds(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
): CardInstanceId[] {
  return deps.runnerInstalledCardIds(state).slice().sort();
}

/** Shared source eligibility for actual turnstart execution and private facts. */
export function isActiveCardImplementationStartOfCorpTurnSource(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): boolean {
  const instance = state.cardInstances[cardId];
  if (!instance || instance.maintenance || instance.controller !== "corp")
    return false;
  if (
    definition.type === "agenda" &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "scoreArea" &&
    state.corp.scoreArea.includes(cardId)
  )
    return true;
  if (definition.type === "agenda") return false;
  return (
    instance.zone.side === "corp" &&
    instance.zone.zone === "serverRoot" &&
    instance.rezzed === true &&
    state.corp.servers.some((server) => server.root.includes(cardId))
  );
}

export function isActiveCardImplementationStartOfRunnerTurnSource(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const instance = state.cardInstances[cardId];
  return (
    instance?.controller === "runner" &&
    !instance.maintenance &&
    instance.zone.side === "runner" &&
    instance.zone.zone === "rig" &&
    deps.runnerInstalledCardIds(state).includes(cardId)
  );
}

export function hasDueCardImplementationStartOfRunnerTurnAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  if (!isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId))
    return false;
  const definition = deps.definitionFor(state, cardId);
  return cardImplementationStartOfRunnerTurnAbilities(definition).some(
    (ability) => isRunnerStartAbilityDue(deps, state, cardId, ability),
  );
}

function isRunnerStartAbilityDue(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
  ability: CardLifecycleTriggeredAbilityImplementation,
): boolean {
  if (
    ability.effects.some((effect) => effect.kind === "forgo_runner_actions") &&
    state.cardInstances[cardId]?.faceup !== true
  )
    return false;
  return !ability.condition ||
    cardImplementationConditionMet(deps, state, ability.condition, cardId);
}

export function hasCopyOrderIndependentDueCardImplementationStartOfTurnAbilities(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
  side: Side,
): boolean {
  const definition = deps.definitionFor(state, cardId);
  if (
    !(side === "corp"
      ? isActiveCardImplementationStartOfCorpTurnSource(
          state,
          cardId,
          definition,
        )
      : isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId))
  )
    return false;
  const abilities =
    side === "corp"
      ? cardImplementationStartOfCorpTurnAbilities(definition)
      : cardImplementationStartOfRunnerTurnAbilities(definition);
  const dueAbilities = abilities.filter(
    (ability) =>
      !ability.condition ||
      cardImplementationConditionMet(deps, state, ability.condition, cardId),
  );
  return (
    dueAbilities.length > 0 &&
    dueAbilities.every(
      (ability) =>
        ability.simultaneousResolution?.kind ===
        "order_independent_between_copies",
    )
  );
}

export function hasDueCardImplementationRunnerRunStartAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  if (!isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId))
    return false;
  const definition = deps.definitionFor(state, cardId);
  return cardImplementationRunnerRunStartAbilities(definition).some(
    (ability) =>
      !ability.condition ||
      cardImplementationConditionMet(deps, state, ability.condition, cardId),
  );
}

export function cardImplementationRunnerRunStartSourceIds(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
): CardInstanceId[] {
  return cardImplementationRunnerInstalledSourceIds(deps, state).filter(
    (cardId) =>
      hasDueCardImplementationRunnerRunStartAbility(deps, state, cardId),
  );
}

export function hasDueCardImplementationStartOfCorpTurnAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const definition = deps.definitionFor(state, cardId);
  if (
    !isActiveCardImplementationStartOfCorpTurnSource(state, cardId, definition)
  )
    return false;
  return cardImplementationStartOfCorpTurnAbilities(definition).some(
    (ability) =>
      !ability.condition ||
      cardImplementationConditionMet(deps, state, ability.condition, cardId),
  );
}

/**
 * Runs deterministic start-of-Corp-turn lifecycle effects for active Corp
 * sources only. The caller owns turn transition ordering; this helper just
 * queries eligible CardImplementation sources and executes their effects.
 */
export function executeCardImplementationStartOfCorpTurnEffects(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  effects?: RuntimeEffectCollector,
  onlySourceCardId?: CardInstanceId,
): void {
  const sourceIds = cardImplementationStartOfCorpTurnSourceIds(
    deps,
    state,
  ).filter((cardId) => !onlySourceCardId || cardId === onlySourceCardId);
  for (const cardId of sourceIds) {
    const instance = state.cardInstances[cardId];
    if (!instance) continue;
    const definition = deps.definitionFor(state, cardId);
    const startAbilities =
      cardImplementationStartOfCorpTurnAbilities(definition);
    if (startAbilities.length === 0) continue;
    if (
      !isActiveCardImplementationStartOfCorpTurnSource(
        state,
        cardId,
        definition,
      )
    )
      continue;
    for (const ability of startAbilities) {
      if (
        ability.condition &&
        !cardImplementationConditionMet(deps, state, ability.condition, cardId)
      )
        continue;
      if (ability.chooseHostedCreditAmount) {
        startHostedCreditWithdrawal(deps, state, cardId);
        return;
      }
      const sourceZone = instance.zone;
      const localIncome =
        ability.condition?.kind === "source_fort_no_successful_run_last_runner_turn" ||
        (ability.condition?.kind === "source_has_hosted_credits" &&
          lifecycleForDefinition(definition)?.on_runner_start_corp_fort_income_bank !== undefined);
      const localFort =
        localIncome && sourceZone.zone === "serverRoot"
          ? state.corp.servers.find(
              (server) => server.id === sourceZone.serverId,
            )
          : undefined;
      if (localIncome && !localFort)
        throw Object.assign(
          new Error("Missing fort for start-of-turn income"),
          {
            code: "start_of_turn_income_fort_missing",
            sourceCardInstanceId: cardId,
          },
        );
      const result = executeCardImplementationEffects(
        state,
        {
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          controller: instance.controller,
          reason: "start_of_turn",
          gainCredits: (side, amount, gainOrdinal, kind) =>
            deps.gainCredits(state, {
              side,
              amount,
              sourceCardId: cardId,
              sourceDefinitionId: definition.id,
              gainOrdinal,
              kind,
              reason: "start_of_turn",
            }),
          grantSourceBoundActions: (side, amount) =>
            deps.grantSourceBoundActions(state, {
              side,
              sourceCardInstanceId: cardId,
              sourceDefinitionId: definition.id,
              amount,
            }),
          drawCards: (side, amount, deckEnd) =>
            deps.drawCards(state, side, amount, deckEnd),
          addHostedCredits: (sourceCardId, amount) =>
            deps.addHostedCredits(state, sourceCardId, amount),
          takeHostedCredits: (sourceCardId, side, amount) =>
            deps.takeHostedCredits(state, sourceCardId, side, amount),
          trashSourceWhenEmpty: (sourceCardId) =>
            deps.trashSourceWhenEmpty(state, sourceCardId),
          trashSource: (sourceCardId) => deps.trashSource(state, sourceCardId),
          startShowHqAgendasForCredits: (creditPerAgenda) =>
            deps.startShowHqAgendasForCreditsChoice(
              state,
              cardId,
              definition.id,
              creditPerAgenda,
            ),
        },
        ability.effects,
      );
      effects?.push(
        ...result.resolvedEffects.map((effect) =>
          localFort
            ? {
                ...effect,
                sourceCardInstanceId: cardId,
                serverId: localFort.id,
                serverLabel: localFort.label,
              }
            : effect,
        ),
      );
      if (
        ability.effects.some((effect) => effect.kind === "take_hosted_credits")
      ) {
        const departure = trashEmptyCorpCreditSource(deps, state, cardId);
        if (departure) effects?.push(...departure);
      }
      if (
        !isActiveCardImplementationStartOfCorpTurnSource(
          state,
          cardId,
          definition,
        )
      )
        break;
    }
  }
}

/**
 * Runs deterministic start-of-Runner-turn lifecycle effects for installed
 * Runner sources only. This is intentionally narrower than a general trigger
 * system and has no optional trigger or priority handling.
 */
export function executeCardImplementationStartOfRunnerTurnEffects(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  effects?: RuntimeEffectCollector,
  onlySourceCardId?: CardInstanceId,
  forgoActions?: (
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    amount: number,
  ) => import("@netgrid/shared").ResolvedGameEffect[],
): void {
  const sourceIds = onlySourceCardId
    ? [onlySourceCardId]
    : cardImplementationRunnerInstalledSourceIds(deps, state);
  for (const cardId of sourceIds) {
    const instance = state.cardInstances[cardId];
    if (!instance) continue;
    const definition = deps.definitionFor(state, cardId);
    const startAbilities =
      cardImplementationStartOfRunnerTurnAbilities(definition);
    if (startAbilities.length === 0) continue;
    if (!isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId))
      continue;
    for (const ability of startAbilities) {
      if (!isRunnerStartAbilityDue(deps, state, cardId, ability)) continue;
      const result = executeCardImplementationEffects(
        state,
        {
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          controller: instance.controller,
          reason: "start_of_turn",
          ...(forgoActions
            ? {
                forgoRunnerActions: (amount: number) =>
                  forgoActions(cardId, definition.id, amount),
              }
            : {}),
          gainCredits: (side, amount, gainOrdinal, kind) =>
            deps.gainCredits(state, {
              side,
              amount,
              sourceCardId: cardId,
              sourceDefinitionId: definition.id,
              gainOrdinal,
              kind,
              reason: "start_of_turn",
            }),
          grantSourceBoundActions: (side, amount) =>
            deps.grantSourceBoundActions(state, {
              side,
              sourceCardInstanceId: cardId,
              sourceDefinitionId: definition.id,
              amount,
            }),
          addHostedCredits: (sourceCardId, amount) =>
            deps.addHostedCredits(state, sourceCardId, amount),
          takeHostedCredits: (sourceCardId, side, amount) =>
            deps.takeHostedCredits(state, sourceCardId, side, amount),
          trashSourceWhenEmpty: (sourceCardId) =>
            deps.trashSourceWhenEmpty(state, sourceCardId),
          trashSource: (sourceCardId) => deps.trashSource(state, sourceCardId),
        },
        ability.effects,
      );
      effects?.push(
        ...result.resolvedEffects.map((effect) =>
          effect.kind === "gain_credits" && effect.visibility === "public"
            ? { ...effect, sourceCardInstanceId: cardId }
            : effect,
        ),
      );
      if (
        !isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId)
      )
        break;
    }
  }
}

/**
 * Runs the narrow runner-run-start lifecycle path for installed Runner sources.
 *
 * It exists for source-scoped cleanup effects and must not grow into a general
 * run/access replacement engine.
 */
export function executeCardImplementationRunnerRunStartEffects(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction?: LegalAction,
  onlySourceCardId?: CardInstanceId,
): void {
  const sourceIds = onlySourceCardId
    ? [onlySourceCardId]
    : cardImplementationRunnerInstalledSourceIds(deps, state);
  for (const cardId of sourceIds) {
    const instance = state.cardInstances[cardId];
    if (!instance) continue;
    const definition = deps.definitionFor(state, cardId);
    const runStartAbilities =
      cardImplementationRunnerRunStartAbilities(definition);
    if (runStartAbilities.length === 0) continue;
    if (!isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId))
      continue;
    for (const ability of runStartAbilities) {
      if (
        ability.condition &&
        !cardImplementationConditionMet(deps, state, ability.condition, cardId)
      )
        continue;
      const result = executeCardImplementationEffects(
        state,
        {
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          controller: instance.controller,
          reason: "run_start",
          gainCredits: (side, amount, gainOrdinal, kind) =>
            deps.gainCredits(state, {
              side,
              amount,
              sourceCardId: cardId,
              sourceDefinitionId: definition.id,
              gainOrdinal,
              kind,
              reason: "run_start",
            }),
          grantSourceBoundActions: (side, amount) =>
            deps.grantSourceBoundActions(state, {
              side,
              sourceCardInstanceId: cardId,
              sourceDefinitionId: definition.id,
              amount,
            }),
          addHostedCredits: (sourceCardId, amount) =>
            deps.addHostedCredits(state, sourceCardId, amount),
          takeHostedCredits: (sourceCardId, side, amount) =>
            deps.takeHostedCredits(state, sourceCardId, side, amount),
          trashSourceWhenEmpty: (sourceCardId) =>
            deps.trashSourceWhenEmpty(state, sourceCardId),
          trashSource: (sourceCardId) =>
            deps.trashSource(state, sourceCardId, legalAction),
        },
        ability.effects,
      );
      deps.appendResolvedEffectsToPayload(legalAction, result.resolvedEffects);
      if (
        !isActiveCardImplementationStartOfRunnerTurnSource(deps, state, cardId)
      )
        break;
    }
  }
}
