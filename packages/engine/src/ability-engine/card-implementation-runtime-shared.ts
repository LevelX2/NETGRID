import { isCorpRootZone } from "../mechanics/corp-root-zone";
import {
  RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
  type RunnerRecycleDrawProjection,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { runnerDirectDrawProjectionPayload } from "./runner-draw-projection";
import { runnerOrderedHandProjection } from "./ordered-hand-projection";
import { onPlayDamageCost } from "./on-play-damage-cost";
import {
  controllerHasInstalledUnrezzedIce,
  projectedCreditGain,
} from "./installed-unrezzed-ice-condition";
import { projectedDrawAmount } from "./corp-installed-draw-condition";
import { stateDependentCreditEffect } from "@netgrid/cards/engine";
import { sourceFortHadNoSuccessfulRunLastRunnerTurn } from "../mechanics/runner-turn-run-history";
import { runnerInstalledProgramOrHardwareThisTurn } from "../mechanics/runner-installation-history";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import type {
  CardAbilityImplementation,
  CardConditionImplementation,
  OnPlayCardAbilityImplementation,
} from "./definition-types";
import {
  actionCapacityLegalActionPayloadForEffects,
  type ActionCapacityLegalActionPayload,
} from "./card-implementation-action-capacity";

export function isPrintedCostOnPlayAbility(
  ability: CardAbilityImplementation,
): ability is OnPlayCardAbilityImplementation {
  return (
    ability.kind === "on_play" &&
    (ability.costs === "printed" || ability.costs.kind === "printed")
  );
}

export function onPlayCardImplementationClickCost(
  ability: OnPlayCardAbilityImplementation,
): number {
  return ability.costs === "printed" ? 1 : 1 + ability.costs.additionalClicks;
}

export function printedCostOnPlayImplementation(
  definition: CardDefinition,
): OnPlayCardAbilityImplementation | undefined {
  return cardImplementationForDefinitionId(definition.id)?.abilities?.find(
    isPrintedCostOnPlayAbility,
  );
}

/** Identify the ordinary public chosen-list on-play capability at both its
 * payment and Choice owners. Scalar and other scoped exposure keep their
 * existing owners; no card identifier or text decides the profile. */
export function scopedExposureProfile(ability: OnPlayCardAbilityImplementation | undefined) {
  const effects=ability?.effects.filter(effect=>effect.kind==="expose_installed_cards" &&
    effect.targets==="chosen_installed_corp_cards" && effect.visibility==="public" &&
    (effect.scope==="all_ice_single_fort" || effect.scope==="one_card_each_of_distinct_forts"));
  const effect=effects?.length===1?effects[0]:undefined;
  return effect?.kind==="expose_installed_cards" && (effect.scope==="all_ice_single_fort" || effect.scope==="one_card_each_of_distinct_forts") ? effect : undefined;
}

export function chosenExposureProfile(ability: OnPlayCardAbilityImplementation | undefined) {
  const effects = ability?.effects.filter(effect =>
    effect.kind === "expose_installed_cards" && effect.targets === "chosen_installed_corp_cards" &&
    effect.visibility === "public" && (effect.scope === "single_data_fort" ||
      ((effect.scope === undefined || effect.scope === "any_installed") && (effect.min !== 1 || effect.max !== 1))));
  return effects?.length === 1 && effects[0]?.kind === "expose_installed_cards" ? effects[0] : undefined;
}

/**
 * Projects direct controller resources from a declarative printed-cost
 * on-play ability into its LegalAction payload. State-bound effects participate
 * only when their payout is completely determined while the action is built.
 *
 * Consumers must use these structured facts instead of inferring economy
 * values from card text. Nested, variable and delayed effects deliberately do
 * not participate here because their payout is not guaranteed by selecting
 * the action alone.
 */
export function deterministicOnPlayResourcePayload(
  definition: CardDefinition,
  controller: "corp" | "runner",
  state?: GameState,
  selectedAbility?: OnPlayCardAbilityImplementation,
): ActionCapacityLegalActionPayload &
  Record<string, string | number | boolean> {
  const cardImplementation = cardImplementationForDefinitionId(definition.id);
  const implementation =
    selectedAbility ?? printedCostOnPlayImplementation(definition);
  const recycle = implementation?.effects.find(
    (effect) => effect.kind === "shuffle_grip_trash_and_stack_then_draw",
  );
  if (controller === "runner" && recycle) {
    if (implementation!.effects.length !== 1)
      throw Object.assign(
        new Error(
          "Runner recycle projection requires a single compound effect.",
        ),
        {
          code: "unsupported_runner_recycle_projection_effects",
          definitionId: definition.id,
        },
      );
    return runnerRecycleDrawPayload(definition.id, recycle, state);
  }

  const run = implementation?.effects.find(
    (effect) => effect.kind === "make_run",
  );
  const runStrengthDelta =
    controller === "runner" && run?.kind === "make_run"
      ? run.encounterIceStrengthDelta
      : undefined;
  if (
    runStrengthDelta !== undefined &&
    (implementation?.effects.length !== 1 ||
      !Number.isSafeInteger(runStrengthDelta) ||
      runStrengthDelta >= 0)
  )
    throw new Error(
      "RUN_STRENGTH_PROJECTION_REQUIRES_PURE_NEGATIVE_RUN_EFFECT",
    );
  const effects = implementation?.effects ?? [];
  // The ordered quote pays actual costs and resolves each preceding gain/loss.
  // A pre-cost nominal sum cannot represent a current-state formula.
  const orderedCreditFormula = effects.some(
    (effect) =>
      stateDependentCreditEffect(effect) !== undefined &&
      effect.kind === "gain_credits" &&
      effect.condition?.kind !== "controller_has_installed_unrezzed_ice",
  );
  const conditionalGainIndex = effects.findIndex(
    (effect) =>
      effect.kind === "gain_credits" && effect.condition !== undefined,
  );
  if (
    !orderedCreditFormula &&
    conditionalGainIndex >= 0 &&
    effects
      .slice(0, conditionalGainIndex)
      .some((effect) => effect.kind !== "gain_credits")
  )
    throw new Error(
      "Conditional credit projection requires preceding credit gains only.",
    );
  let gainCreditsAmount = 0;
  let drawCardsAmount = 0;
  const directDrawAmounts: number[] = [];
  let runnerDrawPayload:
    | ReturnType<typeof runnerDirectDrawProjectionPayload>
    | undefined;
  let badPublicityAdded = 0;
  const selfDamageEffects = [] as Extract<
    NonNullable<typeof implementation>["effects"][number],
    { kind: "damage" }
  >[];
  const damageCost = implementation && onPlayDamageCost(implementation);
  if (controller === "runner" && damageCost) selfDamageEffects.push(damageCost);
  for (const effect of implementation?.effects ?? []) {
    if (effect.kind === "add_bad_publicity") {
      badPublicityAdded += Math.max(0, effect.amount);
    }
    if (
      controller === "runner" &&
      effect.kind === "damage" &&
      effect.recipient === "runner"
    ) {
      selfDamageEffects.push(effect);
    }
    const recipientMatchesController =
      "recipient" in effect &&
      (effect.recipient === "controller" || effect.recipient === controller);
    if (!recipientMatchesController) continue;
    if (effect.kind === "gain_credits" && !orderedCreditFormula) {
      gainCreditsAmount += Math.max(
        0,
        projectedCreditGain(state, controller, effect),
      );
    } else if (
      effect.kind === "gain_credits_for_runner_trash_history" &&
      !orderedCreditFormula &&
      controller === "runner" &&
      state !== undefined
    ) {
      gainCreditsAmount +=
        state.runnerTurnFlags?.trashedAdvertisementThisTurn === true
          ? Math.max(0, effect.advertisementAmount)
          : state.runnerTurnFlags?.trashedTransactionsThisTurn === true
            ? Math.max(0, effect.transactionsAmount)
            : 0;
    } else if (effect.kind === "draw_cards") {
      const drawAmount = projectedDrawAmount(state, controller, effect);
      if (drawAmount > 0) {
        drawCardsAmount += drawAmount;
        directDrawAmounts.push(drawAmount);
      }
    }
  }

  const hasDirectDraw = drawCardsAmount > 0;
  const hasHandDiscard = effects.some((e) => e.kind === "discard_from_grip");
  if (controller === "runner" && (hasDirectDraw || hasHandDiscard)) {
    if (state === undefined) {
      throw Object.assign(
        new Error(
          "Runner on-play draw projection requires the current game state.",
        ),
        {
          code: "missing_runner_draw_projection_state",
          owner: "deterministicOnPlayResourcePayload",
          definitionId: definition.id,
        },
      );
    }
    runnerDrawPayload = implementation?.effects.some(
      (e) => e.kind === "discard_from_grip",
    )
      ? runnerOrderedHandProjection(
          state,
          implementation.effects,
          Math.max(0, state.runner.grip.length - 1),
        )
      : runnerDirectDrawProjectionPayload(state, directDrawAmounts);
    drawCardsAmount = runnerDrawPayload.projectedGrossDrawCount;
  }

  const actionCapacityPayload = implementation
    ? actionCapacityLegalActionPayloadForEffects(
        implementation.effects,
        controller,
      )
    : {};
  const removeTagsEffect = implementation?.effects.find(
    (effect) => effect.kind === "remove_tags",
  );
  const heapRecoveryEffect = implementation?.effects.find(
    (effect) => effect.kind === "search_trash_to_grip",
  );
  const advancementDistribution = implementation?.effects.find(
    (effect) => effect.kind === "distribute_advancement_counters",
  );
  const makeRunEffect = implementation?.effects.find(
    (effect) => effect.kind === "make_run",
  );
  const utility = cardImplementation?.corpUtility;
  const restrictedCorpInstallPayload =
    controller === "corp" &&
    utility?.kind === "gain_restricted_install_actions" &&
    utility.amount > 0
      ? {
          gainActionsAmount: Math.floor(utility.amount),
          actionCapacityTiming: "immediate" as const,
          actionCapacityRestriction: "install_only" as const,
          actionCapacityAllowedActionType: "install_card",
          actionCapacityReliability: "guaranteed" as const,
          actionCapacityExpiresAt: "side_turn_end" as const,
        }
      : {};
  const selfDamage =
    selfDamageEffects.length > 0 &&
    selfDamageEffects.every(
      (effect) =>
        effect.damageType === selfDamageEffects[0]!.damageType &&
        effect.preventable === selfDamageEffects[0]!.preventable,
    )
      ? {
          damageAmount: selfDamageEffects.reduce(
            (sum, effect) => sum + Math.max(0, effect.amount),
            0,
          ),
          damageType: selfDamageEffects[0]!.damageType,
          preventableDamage: selfDamageEffects[0]!.preventable,
          unpreventableDamage: selfDamageEffects[0]!.preventable === false,
        }
      : undefined;

  return {
    ...(runStrengthDelta !== undefined
      ? { cardImplementationRunEncounterIceStrengthDelta: runStrengthDelta }
      : {}),
    ...(gainCreditsAmount > 0 ? { gainCreditsAmount } : {}),
    // A pure run has an exact zero draw before its continuation. This keeps
    // source-card consumption projectable even without a credit/draw gain.
    ...(hasDirectDraw ||
    (controller === "runner" && effects.length === 1 && run)
      ? { drawCardsAmount }
      : {}),
    ...runnerDrawPayload,
    ...(badPublicityAdded > 0 ? { badPublicityAdded } : {}),
    ...(selfDamage?.damageAmount ? selfDamage : {}),
    ...(heapRecoveryEffect
      ? {
          cardImplementationEffectKind: "search_trash_to_grip",
          cardImplementationSearchFilter: heapRecoveryEffect.filter,
        }
      : {}),
    ...(removeTagsEffect &&
    !(
      removeTagsEffect.mode === "up_to_amount" &&
      implementation?.effects[0] !== removeTagsEffect
    )
      ? {
          cardImplementationEffectKind: "remove_tags",
          cardImplementationTagMode: removeTagsEffect.mode,
          cardImplementationTagAmount:
            removeTagsEffect.mode === "all"
              ? ("all" as const)
              : (removeTagsEffect.amount ?? 1),
        }
      : {}),
    ...(advancementDistribution
      ? {
          cardImplementationEffectKind: "distribute_advancement_counters",
          advancementCounterAmount: advancementDistribution.amount,
          advancementCounterChoiceMode: advancementDistribution.distribution,
          scoreConversionCapability: "place_advancement",
          scoreConversionAdvancementAmount: advancementDistribution.amount,
          scoreConversionAdvancementMode: advancementDistribution.distribution,
          scoreConversionTargetMode: advancementDistribution.target,
          scoreConversionTiming: "immediate",
        }
      : {}),
    ...(makeRunEffect?.kind === "make_run" &&
    makeRunEffect.followupRunOnEnd === "optional"
      ? { followupRunOnEnd: "optional" }
      : {}),
    ...(makeRunEffect?.kind === "make_run"
      ? {
          ...(makeRunEffect.bypassFirstIce !== undefined
            ? { bypassFirstIce: makeRunEffect.bypassFirstIce }
            : {}),
          ...(makeRunEffect.prohibitNoisyIcebreakers !== undefined
            ? { noNoisyBreakers: makeRunEffect.prohibitNoisyIcebreakers }
            : {}),
          ...(makeRunEffect.runTraceLinkBonus !== undefined
            ? { runTraceLinkBonus: makeRunEffect.runTraceLinkBonus }
            : {}),
          ...(makeRunEffect.corpRezCostSurcharge !== undefined
            ? {
                corpRezCostSurchargeKind:
                  makeRunEffect.corpRezCostSurcharge.kind,
                ...(makeRunEffect.corpRezCostSurcharge.kind === "fixed"
                  ? {
                      corpRezCostSurchargeAmount:
                        makeRunEffect.corpRezCostSurcharge.amount,
                    }
                  : {}),
                ...(makeRunEffect.corpRezCostSurcharge.kind ===
                "per_other_fort_with_rezzed_ice"
                  ? {
                      corpRezCostSurchargeAmountPerFort:
                        makeRunEffect.corpRezCostSurcharge.amountPerFort,
                    }
                  : {}),
              }
            : {}),
          ...(makeRunEffect.runnerCreditGainOnCorpRez !== undefined
            ? {
                runnerCreditGainOnCorpRez:
                  makeRunEffect.runnerCreditGainOnCorpRez,
              }
            : {}),
          ...(makeRunEffect.damagePreventionPool !== undefined
            ? { damagePreventionPool: makeRunEffect.damagePreventionPool }
            : {}),
          ...(makeRunEffect.eventApproachIceExposeBeforeRez
            ? { eventApproachIceExposeBeforeRez: true }
            : {}),
          ...(makeRunEffect.runnerCreditRepaymentAtRunEnd
            ? {
                runnerRunRepaymentDue:
                  makeRunEffect.runnerCreditRepaymentAtRunEnd.credits,
                runnerRunRepaymentMeatDamage:
                  makeRunEffect.runnerCreditRepaymentAtRunEnd
                    .unpreventableMeatDamage,
              }
            : {}),
          ...(makeRunEffect.runTemporaryCredits
            ? { runTemporaryCredits: makeRunEffect.runTemporaryCredits.amount }
            : {}),
          ...(makeRunEffect.afterRunCompletedUnpreventableCoreDamage !==
          undefined
            ? {
                afterRunUnpreventableCoreDamage:
                  makeRunEffect.afterRunCompletedUnpreventableCoreDamage,
              }
            : {}),
        }
      : {}),
    ...actionCapacityPayload,
    ...restrictedCorpInstallPayload,
  };
}

/**
 * Projects direct, unconditional controller credit gains from the canonical
 * on-install lifecycle into the exact install LegalAction. This keeps the
 * Rules Engine as the source of the quote while allowing planners to bind a
 * guaranteed funding step before the card is installed.
 */
export function deterministicOnInstallResourcePayload(
  definition: CardDefinition,
  controller: "corp" | "runner",
): Record<string, number> {
  const effects =
    cardImplementationForDefinitionId(definition.id)?.lifecycle?.on_install ??
    [];
  const gainCreditsAmount = effects.reduce((sum, effect) => {
    if (
      effect.kind !== "gain_credits" || effect.per !== undefined ||
      effect.condition !== undefined ||
      (effect.recipient !== "controller" && effect.recipient !== controller) ||
      !Number.isSafeInteger(effect.amount) ||
      effect.amount <= 0
    ) {
      return sum;
    }
    return sum + effect.amount;
  }, 0);
  return gainCreditsAmount > 0 ? { gainCreditsAmount } : {};
}

/**
 * Evaluates the small declarative condition vocabulary used by migrated cards.
 *
 * Conditions are checked during LegalAction generation and revalidation;
 * unsupported condition kinds fail closed instead of silently becoming legal.
 */
export function cardImplementationConditionMet(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  condition: CardConditionImplementation,
  sourceCardId?: CardInstanceId,
): boolean {
  switch (condition.kind) {
    case "source_fort_no_successful_run_last_runner_turn":
      return sourceFortHadNoSuccessfulRunLastRunnerTurn(state, sourceCardId);
    case "corp_has_installed_unrezzed_ice":
      return controllerHasInstalledUnrezzedIce(state, "corp");
    case "corp_has_installed_ice_with_strain":
      return state.corp.servers.some((server) =>
        server.ice.some(
          (id) =>
            deps.mustInstance(state.cardInstances, id).controller === "corp" &&
            deps.cardCounter(state, id, "strain") > 0,
        ),
      );
    case "corp_installed_ice_last_turn":
      if (typeof state.corpTurnFlags?.installedIceLastTurn !== "boolean")
        throw Object.assign(new Error("Die Installationshistorie fehlt."), {
          code: "corp_install_history_missing",
          owner: "cardImplementationConditionMet",
          path: "corpTurnFlags.installedIceLastTurn",
        });
      return state.corpTurnFlags.installedIceLastTurn;
    case "all_of":
      if (condition.conditions.length === 0)
        throw Object.assign(
          new Error("Eine verknüpfte Spielbedingung darf nicht leer sein."),
          {
            code: "empty_card_condition_conjunction",
            owner: "cardImplementationConditionMet",
          },
        );
      return condition.conditions.every((entry) =>
        cardImplementationConditionMet(deps, state, entry, sourceCardId),
      );
    case "credit_pool_at_least":
      if (
        !Number.isSafeInteger(condition.amount) ||
        condition.amount < 0 ||
        (condition.side !== "corp" && condition.side !== "runner")
      )
        throw Object.assign(
          new Error("Die Credit-Spielbedingung ist ungültig."),
          {
            code: "invalid_credit_pool_condition",
            owner: "cardImplementationConditionMet",
          },
        );
      return state[condition.side].credits >= condition.amount;
    case "corp_general_credits_at_most":
      if (!Number.isSafeInteger(condition.amount) || condition.amount < 0)
        throw Object.assign(
          new Error("Die Credit-Spielbedingung ist ungültig."),
          {
            code: "invalid_credit_pool_condition",
            owner: "cardImplementationConditionMet",
          },
        );
      return deps.corpGeneralCreditAvailability(state) <= condition.amount;
    case "runner_is_tagged":
      return state.runner.tags > 0;
    case "source_has_no_hosted_credits":
      return Boolean(
        sourceCardId &&
        state.cardInstances[sourceCardId] &&
        deps.cardCounter(state, sourceCardId, "bit") === 0,
      );
    case "source_has_hosted_credits":
      return Boolean(
        sourceCardId &&
        state.cardInstances[sourceCardId] &&
        deps.cardCounter(state, sourceCardId, "bit") > 0,
      );
    case "source_has_advancement_counters":
      return Boolean(
        sourceCardId &&
        state.cardInstances[sourceCardId] &&
        Math.floor(state.cardInstances[sourceCardId].advancementCounters) >=
          condition.minimum,
      );
    case "runner_attempted_run_last_turn":
      return (
        deps.runnerRunAttemptsLastTurn(state) >=
        Math.max(0, condition.minimumRuns)
      );
    case "runner_attempted_run_this_game":
      return (
        deps.runnerRunAttemptsThisGame(state) >=
        Math.max(0, condition.minimumRuns)
      );
    case "runner_stole_agenda_last_turn":
      return state.runnerTurnFlags?.stoleAgendaLastTurn === true;
    case "runner_trashed_node_last_turn":
      return deps.runnerTrashedNodeLastTurn(state);
    case "runner_trashed_advertisement_this_turn":
      return deps.runnerTrashedAdvertisementThisTurn(state);
    case "runner_trashed_transactions_this_turn":
      return deps.runnerTrashedTransactionsThisTurn(state);
    case "runner_installed_resource_last_turn":
      return deps.runnerInstalledResourceLastTurn(state);
    case "runner_accessed_unscored_agenda_this_turn":
      return (state.runnerTurnFlags?.accessedAgendaIdsThisTurn ?? []).some(
        (id) =>
          !state.runner.scoreArea.includes(id) &&
          !state.runnerTurnFlags?.stolenAgendaIdsThisTurn?.includes(id),
      );
    case "runner_installed_program_or_hardware_this_turn":
      return runnerInstalledProgramOrHardwareThisTurn(state);
    case "runner_damaged_during_last_three_actions":
      return deps.runnerWasDamagedDuringLastThreeActions(state);
    case "runner_liberated_agenda_subtype_this_turn":
      return deps.runnerLiberatedAgendaSubtypeThisTurn(
        state,
        condition.subtype,
      );
    case "corp_scored_agenda_subtype_last_turn":
      return deps.corpScoredAgendaSubtypeLastTurn(state, condition.subtype);
    case "runner_made_successful_run_on_server_this_turn":
      return deps.runnerMadeSuccessfulRunOnServerThisTurn(
        state,
        condition.server,
      );
    case "runner_made_successful_hq_and_rd_runs_this_turn":
      return (
        deps.runnerMadeSuccessfulRunOnServerThisTurn(state, "hq") &&
        deps.runnerMadeSuccessfulRunOnServerThisTurn(state, "rd")
      );
    case "corp_rezzed_black_ice_this_turn": {
      const target = state.runnerTurnFlags?.lastRezzedBlackIceThisTurn;
      const instance = target ? state.cardInstances[target.cardId] : undefined;
      if (
        !target ||
        !instance ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== "serverIce" ||
        instance.zone.serverId !== target.serverId ||
        instance.rezzed !== true
      )
        return false;
      const definition = deps.definitionFor(state, target.cardId);
      return (
        definition.id === target.definitionId &&
        definition.type === "ice" &&
        hasNormalizedSubtype(definition.subtypes, "black_ice")
      );
    }
    case "current_encounter_ice":
      return (
        state.timingPoint === "run.encounter_ice" &&
        state.run?.phase === "encounter_ice" &&
        Boolean(state.run.encounteredIceId)
      );
    case "current_encounter_start_for_source": {
      const run = state.run,
        source = sourceCardId && state.cardInstances[sourceCardId];
      if (
        state.timingPoint !== "run.encounter_ice" ||
        run?.phase !== "encounter_ice" ||
        !source ||
        !isCorpRootZone(source.zone) ||
        run.position.kind !== "ice"
      )
        return false;
      const sourceServerId = source.zone.serverId,
        targetServerId = run.position.serverId;
      return (
        run.encounterStartSources?.some(
          (entry) =>
            entry.sourceCardInstanceId === sourceCardId &&
            entry.sourceDefinitionId === source.definitionId &&
            entry.targetIceId === run.encounteredIceId &&
            entry.serverId === targetServerId &&
            entry.serverId === sourceServerId,
        ) === true
      );
    }
    case "current_encounter_ice_subtype": {
      if (
        state.timingPoint !== "run.encounter_ice" ||
        state.run?.phase !== "encounter_ice" ||
        !state.run.encounteredIceId
      )
        return false;
      return deps
        .definitionFor(state, state.run.encounteredIceId)
        .subtypes.includes(condition.subtype);
    }
    case "current_run_server":
      return (
        (condition.serverBasis === "successful_run"
          ? (state.run?.successfulRunServerOverride ??
            state.run?.attackedServerId)
          : (state.run?.accessServerOverride ??
            state.run?.attackedServerId)) === condition.server
      );
    default: {
      const unknownCondition = condition as { kind?: string };
      throw new Error(
        `Unsupported card implementation condition: ${
          unknownCondition.kind ?? "unknown"
        }`,
      );
    }
  }
}

function runnerRecycleDrawPayload(
  definitionId: CardDefinition["id"],
  effect: { drawCount: number; removePlayedCardFromGame: boolean },
  state: GameState | undefined,
): Record<string, string | number | boolean> {
  if (!state)
    throw Object.assign(
      new Error("Runner recycle projection requires the current game state."),
      {
        code: "missing_runner_recycle_projection_state",
        owner: "deterministicOnPlayResourcePayload",
        definitionId,
      },
    );
  if (
    !Array.isArray(state.runner.grip) ||
    !Array.isArray(state.runner.heap) ||
    !Array.isArray(state.runner.stack) ||
    state.runner.grip.length < 1 ||
    !Number.isSafeInteger(effect.drawCount) ||
    effect.drawCount <= 0 ||
    effect.removePlayedCardFromGame !== true
  )
    throw Object.assign(
      new Error("Invalid Runner recycle projection source or effect."),
      {
        code: "invalid_runner_recycle_projection_state",
        owner: "deterministicOnPlayResourcePayload",
        definitionId,
      },
    );
  const gripBefore = state.runner.grip.length,
    heapBefore = state.runner.heap.length,
    stackBefore = state.runner.stack.length;
  const available = gripBefore - 1 + heapBefore + stackBefore;
  if (!Number.isSafeInteger(available))
    throw Object.assign(
      new Error("Runner recycle count exceeds safe integer range."),
      { code: "invalid_runner_recycle_projection_count", definitionId },
    );
  const grossDrawCount = Math.min(effect.drawCount, available);
  const quote: RunnerRecycleDrawProjection = {
    schemaVersion: RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
    gripBefore,
    heapBefore,
    stackBefore,
    sourceConsumption: 1,
    grossDrawCount,
    netHandDelta: grossDrawCount - gripBefore,
    netStackDelta: gripBefore - 1 + heapBefore - grossDrawCount,
  };
  return {
    runnerRecycleDrawProjectionSchemaVersion: quote.schemaVersion,
    runnerRecycleDrawProjectionGripBefore: quote.gripBefore,
    runnerRecycleDrawProjectionHeapBefore: quote.heapBefore,
    runnerRecycleDrawProjectionStackBefore: quote.stackBefore,
    runnerRecycleDrawProjectionSourceConsumption: quote.sourceConsumption,
    runnerRecycleDrawProjectionGrossDrawCount: quote.grossDrawCount,
    runnerRecycleDrawProjectionNetHandDelta: quote.netHandDelta,
    runnerRecycleDrawProjectionNetStackDelta: quote.netStackDelta,
    drawCardsAmount: quote.grossDrawCount,
  };
}

export function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function hasNormalizedSubtype(
  subtypes: readonly string[] | undefined,
  subtype: string,
): boolean {
  const target = normalizeSubtypeLabel(subtype);
  return (
    subtypes?.some(
      (candidate) => normalizeSubtypeLabel(candidate) === target,
    ) ?? false
  );
}
