import { isCorpRootZone } from "../mechanics/corp-root-zone";
import { hostedCreditAdditionAmount } from "./hosted-credit-amount";
import {
  countedCreditEffect,
  stateDependentCreditEffect,
  type CountedCreditEffect,
} from "@netgrid/cards/engine";
import {
  advancementSourceContext,
  quoteAdvancementDistribution,
} from "../mechanics/advancement-distribution";
/** Bind hidden ICE by its public fort position; never export its private instance ID. */
export function boundExposeIceTarget(
  state: GameState,
  action: LegalAction,
): CardInstanceId {
  const index = action.payload?.targetIceIndex;
  const server = state.corp.servers.find(
    (s) => s.id === action.payload?.targetServerId,
  );
  const id =
    typeof index === "number" && Number.isSafeInteger(index) && index >= 0
      ? server?.ice[index]
      : undefined;
  const ice = id ? state.cardInstances[id] : undefined;
  if (
    !id ||
    !ice ||
    ice.rezzed ||
    ice.owner !== "corp" ||
    ice.controller !== "corp" ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce" ||
    ice.zone.serverId !== server?.id
  )
    throw Error("expose_ice_position_binding_invalid");
  return id;
}

import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
  SubroutineDefinition,
} from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import {
  requireSubroutineProvenance,
  sameSubroutineProvenance,
} from "./subroutine-provenance";
import {
  advancementCounterCostForActivatedAbility,
  creditCostForActivatedAbility,
  hasTapSourceCostForActivatedAbility,
  hasTrashSourceCostForActivatedAbility,
  hasRemoveSourceCostForActivatedAbility,
  randomCorpHqDiscardCostForActivatedAbility,
  sourceCounterCostsForActivatedAbility,
} from "./card-implementation-runtime-activated-costs";
import type {
  ActivatedCardAbilityImplementation,
  CardEffectImplementation,
} from "./definition-types";
import { actionCapacityLegalActionPayloadForEffects } from "./card-implementation-action-capacity";
import { runnerOrderedHandProjection } from "./ordered-hand-projection";
import {
  activatedAbilityBindingPayload,
  type ActivatedAbilityBinding,
} from "./card-capability-binding";

export function activatedAbilityPayload(
  cardId: CardInstanceId,
  ability: ActivatedCardAbilityImplementation,
  binding: ActivatedAbilityBinding,
  state?: GameState,
  offeredTiming: ActivatedCardAbilityImplementation["timing"] = ability.timing,
): Record<string, string | number | boolean> {
  const advancementCounterCreditPayout =
    sourceAdvancementCreditEffect(ability);
  const visibleAdvancementCounterCount =
    state?.cardInstances[cardId]?.advancementCounters;
  const advancementCost = advancementCounterCostForActivatedAbility(ability);
  const advancementUses =
    advancementCost > 0 &&
    state?.timingPoint === "corp_action.main" &&
    state.cardInstances[cardId]?.controller === "corp" &&
    offeredTiming === binding.ability.timing
      ? advancementCashOutMaxUses(
          ability,
          advancementCost,
          visibleAdvancementCounterCount,
        )
      : undefined;
  const advancementCounterCreditGain =
    advancementCounterCreditPayout &&
    Number.isSafeInteger(visibleAdvancementCounterCount) &&
    (visibleAdvancementCounterCount as number) >= 0 &&
    Number.isSafeInteger(
      (visibleAdvancementCounterCount as number) *
        advancementCounterCreditPayout.amount,
    )
      ? (visibleAdvancementCounterCount as number) *
        advancementCounterCreditPayout.amount
      : undefined;
  const poolLoad = ability.effects
    .filter((e) => e.kind === "add_hosted_credits")
    .find((e) => e.perControllerCredits !== undefined);
  const hostedCreditAddAmount = hostedCreditAddAmountForActivatedAbility(
    ability,
    poolLoad?.perControllerCredits !== undefined &&
      state &&
      state.cardInstances[cardId]
      ? state[state.cardInstances[cardId]!.controller].credits -
          creditCostForActivatedAbility(ability)
      : undefined,
  );
  const hostedCreditTakeEffect =
    hostedCreditTakeEffectForActivatedAbility(ability);
  const configuredHostedCreditTakeAmount =
    hostedCreditTakeAmountForActivatedAbility(ability);
  const availableHostedCredits = hostedCreditsOnSource(state, cardId);
  const hostedCreditTakeAmount = effectiveHostedCreditTakeAmount(
    hostedCreditTakeEffect,
    configuredHostedCreditTakeAmount,
    availableHostedCredits,
  );
  const hostedCreditCashOutMaxUses = hostedCreditCashOutMaxUsesFromState(
    ability,
    hostedCreditTakeEffect,
    configuredHostedCreditTakeAmount,
    availableHostedCredits,
  );
  const orderedCreditFormula = ability.effects.some(
    (effect) =>
      effect !== advancementCounterCreditPayout &&
      stateDependentCreditEffect(effect) !== undefined,
  );
  const directCreditGain = ability.effects.reduce(
    (sum, effect) =>
      effect.kind === "gain_credits" &&
      effect.per === undefined &&
      (effect.recipient === "runner" || effect.recipient === "controller")
        ? sum + effect.amount
        : sum,
    0,
  );
  const controller = state?.cardInstances[cardId]?.controller;
  const directCardDraw = ability.effects.reduce(
    (sum, effect) =>
      effect.kind === "draw_cards" &&
      (effect.recipient === "controller" ||
        (controller !== undefined && effect.recipient === controller))
        ? sum + effect.amount
        : sum,
    0,
  );
  const runnerDrawPayload =
    controller === "runner" &&
    (directCardDraw > 0 ||
      ability.effects.some((e) => e.kind === "discard_from_grip")) &&
    state
      ? runnerOrderedHandProjection(state, ability.effects)
      : undefined;
  const advancementDistribution = distributeAdvancementCountersEffect(ability);
  const advancementMove = ability.effects.find(
    (effect) => effect.kind === "move_advancement_counters",
  );
  const scoreConversionPayload = scoreConversionCapabilityPayloadForEffects(
    ability.effects,
  );
  const repeatableScorePlacement =
    ability.timing === "corp_main" &&
    ability.condition === undefined &&
    ability.limit === undefined &&
    ability.effects.length === 1 &&
    advancementDistribution?.target === "installed_advanceable_cards" &&
    advancementDistribution.distribution === "single_target" &&
    ability.costs.some((cost) => cost.kind === "action" && cost.amount > 0) &&
    ability.costs.every(
      (cost) =>
        (cost.kind === "action" || cost.kind === "credit") &&
        Number.isSafeInteger(cost.amount) &&
        cost.amount >= 0,
    );
  const actionCapacityPayload = actionCapacityLegalActionPayloadForEffects(
    ability.effects,
    state?.cardInstances[cardId]?.controller ?? "corp",
  );
  const scoresSourceAsAgenda = ability.effects.some(
    (effect) => effect.kind === "score_source_as_agenda",
  );
  const makeRunEffect = ability.effects.find(
    (effect) => effect.kind === "make_run",
  );
  const stackToGripSearchEffect = ability.effects.find(
    (effect) => effect.kind === "search_stack_to_grip",
  );
  const trashToGripSearchEffect = ability.effects.find(
    (effect) => effect.kind === "search_trash_to_grip",
  );
  const removeTagsEffect = ability.effects.find(
    (effect) => effect.kind === "remove_tags",
  );
  const moveTopTrashEffect = moveTopTrashToGripEffect(ability);
  const exactEndRunEffect =
    ability.effects.length === 1 && ability.effects[0]?.kind === "end_run";
  const restrictedCreditEffect =
    ability.effects.length === 1 &&
    ability.effects[0]?.kind === "gain_temporary_corp_credits"
      ? ability.effects[0]
      : undefined;
  const exactRestrictedCreditEffect =
    restrictedCreditEffect !== undefined &&
    ability.costs.every(
      (cost) =>
        cost.kind === "action" ||
        cost.kind === "credit" ||
        (cost.kind === "advancement_counter" && cost.source === "source"),
    ) &&
    restrictedCreditEffect.recipient === "corp" &&
    restrictedCreditEffect.usableFor === "install_or_rez" &&
    restrictedCreditEffect.cleanup === "end_of_turn" &&
    restrictedCreditEffect.visibility === "public" &&
    Number.isSafeInteger(restrictedCreditEffect.amount) &&
    restrictedCreditEffect.amount > 0;
  const discardEffect = ability.effects[1];
  const drawDiscardGain =
    ability.effects.length === 3 &&
    ability.effects[0]?.kind === "draw_cards" &&
    discardEffect?.kind === "discard_from_grip" &&
    ability.effects[2]?.kind === "gain_credits" && ability.effects[2].per === undefined &&
    ability.effects[0].recipient === "controller" &&
    ability.effects[2].recipient === "controller" &&
    ability.effects[2].condition === undefined &&
    ability.costs.every(
      (cost) => cost.kind === "action" || cost.kind === "credit",
    );
  const totalImmediateCreditGain =
    hostedCreditTakeAmount +
    directCreditGain +
    (advancementCounterCreditGain ?? 0);
  return {
    cardId,
    cardImplementationAbility: "activated",
    ...activatedAbilityBindingPayload(binding),
    cardImplementationAbilityTiming: offeredTiming,
    ...(ability.effects.some(
      (effect) => effect.kind === "private_look" && effect.insteadOfAccess,
    )
      ? { privateLookReplacesAccess: true }
      : {}),
    ...(repeatableScorePlacement ? { scoreConversionRepeatable: true } : {}),
    ...(exactRestrictedCreditEffect
      ? {
          cardImplementationEffectKind: "gain_temporary_corp_credits",
          restrictedCreditGainAmount: restrictedCreditEffect.amount,
          restrictedCreditGainUsableFor: "corp_install_or_rez",
          restrictedCreditGainCleanup: "end_of_turn",
          restrictedCreditGainComplete: true,
        }
      : {}),
    ...(ability.label ? { cardImplementationAbilityLabel: ability.label } : {}),
    ...(!orderedCreditFormula &&
    (totalImmediateCreditGain > 0 || advancementCounterCreditGain !== undefined)
      ? {
          gainCreditsAmount: totalImmediateCreditGain,
        }
      : {}),
    ...(!orderedCreditFormula &&
    ability.effects.length === 1 &&
    advancementCounterCreditPayout === undefined &&
    ability.effects[0]?.kind === "gain_credits" &&
    ability.effects[0].visibility === "public" &&
    (ability.effects[0].recipient === "controller" ||
      ability.effects[0].recipient === controller) &&
    ability.costs.every(
      (cost) => cost.kind === "action" || cost.kind === "credit",
    )
      ? {
          cardImplementationEffectKind: "gain_credits",
          gainCreditsAmount: ability.effects[0].amount,
        }
      : {}),
    ...(ability.effects.length === 1 &&
    ability.effects[0]?.kind === "draw_cards" &&
    directCardDraw > 0
      ? {
          cardImplementationEffectKind: "draw_cards",
          drawCardsRequestedAmount: directCardDraw,
        }
      : {}),
    ...(ability.effects.length === 1 &&
    ability.effects[0]?.kind === "corp_draw_then_discard"
      ? {
          cardImplementationEffectKind: "corp_draw_then_discard",
          drawCardsRequestedAmount: ability.effects[0].drawCount,
          discardCardsRequestedAmount: ability.effects[0].discardCount,
          ...(ability.effects[0].iceDiscardCreditBonus !== undefined
            ? {
                iceDiscardCreditBonus: ability.effects[0].iceDiscardCreditBonus,
              }
            : {}),
        }
      : {}),
    ...(drawDiscardGain
      ? {
          cardImplementationEffectKind: "draw_discard_gain",
          drawCardsRequestedAmount: directCardDraw,
          discardCardsRequestedAmount: discardEffect.amount,
          gainCreditsAmount: directCreditGain,
        }
      : {}),
    ...(directCardDraw > 0
      ? {
          drawCardsAmount:
            runnerDrawPayload?.projectedGrossDrawCount ?? directCardDraw,
        }
      : {}),
    ...runnerDrawPayload,
    ...(ability.effects.some((effect) => effect.kind === "add_hosted_credits")
      ? {
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: hostedCreditAddAmount,
          ...(poolLoad?.perControllerCredits !== undefined
            ? { hostedCreditPoolGroupSize: poolLoad.perControllerCredits }
            : {}),
        }
      : {}),
    ...(hostedCreditTakeEffect
      ? {
          cardImplementationTakesHostedCredits: true,
          ...(hostedCreditTakeAmount > 0 ? { hostedCreditTakeAmount } : {}),
          ...(hostedCreditCashOutMaxUses !== undefined
            ? {
                cardImplementationHostedCreditCashOutMaxUses:
                  hostedCreditCashOutMaxUses,
              }
            : {}),
          ...(hostedCreditTakeEffect.mode !== undefined
            ? { hostedCreditTakeMode: hostedCreditTakeEffect.mode }
            : {}),
        }
      : {}),
    ...(advancementCost > 0
      ? { cardImplementationAdvancementCounterCost: advancementCost }
      : {}),
    ...(advancementUses !== undefined
      ? { cardImplementationAdvancementCashOutMaxUses: advancementUses }
      : {}),
    ...sourceCounterCostsForActivatedAbility(ability).reduce<
      Record<string, string | number | boolean>
    >((payload, cost) => {
      payload.cardImplementationSourceCounterType = cost.counterType;
      payload.cardImplementationSourceCounterCost = cost.amount;
      return payload;
    }, {}),
    ...(hasTrashSourceCostForActivatedAbility(ability)
      ? { cardImplementationTrashSourceCost: true }
      : {}),
    ...(hasRemoveSourceCostForActivatedAbility(ability)
      ? { cardImplementationRemoveSourceCost: true }
      : {}),
    ...(hasTapSourceCostForActivatedAbility(ability)
      ? { cardImplementationTapSourceCost: true }
      : {}),
    ...(hasTrashSourceEffectForActivatedAbility(ability)
      ? { cardImplementationTrashesSource: true }
      : {}),
    ...(advancementCounterCreditPayout
      ? {
          cardImplementationEconomyKind:
            "gain_credits_per_advancement_counter_on_source",
          cardImplementationAmountPerAdvancementCounter:
            advancementCounterCreditPayout.amount,
          ...(advancementCounterCreditGain !== undefined
            ? {
                advancementCounterCount:
                  visibleAdvancementCounterCount as number,
              }
            : {}),
          cardImplementationTrashesSource:
            hasTrashSourceEffectForActivatedAbility(ability),
        }
      : {}),
    ...(randomCorpHqDiscardCostForActivatedAbility(ability) > 0
      ? {
          cardImplementationRandomHqDiscardCost:
            randomCorpHqDiscardCostForActivatedAbility(ability),
        }
      : {}),
    ...(scoresSourceAsAgenda
      ? { cardImplementationScoresSourceAsAgenda: true }
      : {}),
    ...(exactEndRunEffect ? { cardImplementationEffectKind: "end_run" } : {}),
    ...(advancementDistribution
      ? {
          cardImplementationEffectKind: "distribute_advancement_counters",
          advancementCounterAmount: advancementDistribution.amount,
          advancementCounterChoiceMode: advancementDistribution.distribution,
          ...(state
            ? {
                advancementCounterEligibleTargetIds:
                  quoteAdvancementDistribution(
                    state,
                    advancementDistribution,
                    advancementSourceContext(state, cardId),
                  ).targetIds.join(","),
              }
            : {}),
        }
      : {}),
    ...(advancementMove
      ? {
          cardImplementationEffectKind: "move_advancement_counters",
          advancementCounterMoveMaximum: advancementMove.maxAmount,
          advancementCounterMoveSource: advancementMove.source,
          advancementCounterMoveTarget: advancementMove.target,
        }
      : {}),
    ...(() => {
      const shuffle = ability.effects.find(
        (effect) => effect.kind === "shuffle_runner_pile",
      );
      return shuffle?.kind === "shuffle_runner_pile"
        ? {
            cardImplementationEffectKind: "shuffle_runner_pile",
            runnerPileShuffleTarget: shuffle.pile,
            runnerPileShufflePrivateTop: ability.effects.some(
              (effect) =>
                effect.kind === "private_look" &&
                effect.zone === "runner_stack",
            ),
          }
        : {};
    })(),
    ...(makeRunEffect?.kind === "make_run"
      ? makeRunLegalActionProjectionPayload(makeRunEffect)
      : {}),
    ...(stackToGripSearchEffect?.kind === "search_stack_to_grip"
      ? {
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: stackToGripSearchEffect.filter,
          ...(stackToGripSearchEffect.optional
            ? { cardImplementationOptionalSearch: true }
            : {}),
        }
      : {}),
    ...(trashToGripSearchEffect?.kind === "search_trash_to_grip"
      ? {
          cardImplementationEffectKind: "search_trash_to_grip",
          cardImplementationSearchFilter: trashToGripSearchEffect.filter,
        }
      : {}),
    ...(ability.effects.length === 1 && ability.effects[0]?.kind === "add_tags"
      ? {
          cardImplementationEffectKind: "add_tags",
          cardImplementationTagAmount: ability.effects[0].amount,
        }
      : {}),
    ...(removeTagsEffect?.kind === "remove_tags"
      ? {
          cardImplementationEffectKind: "remove_tags",
          cardImplementationTagMode: removeTagsEffect.mode,
          cardImplementationTagAmount:
            removeTagsEffect.mode === "all"
              ? ("all" as const)
              : (removeTagsEffect.amount ?? 1),
        }
      : {}),
    ...(moveTopTrashEffect
      ? { cardImplementationEffectKind: "move_top_trash_to_grip" }
      : {}),
    ...scoreConversionPayload,
    ...actionCapacityPayload,
    ...(ability.timing === "runner_cost_penalty_support" &&
    state?.runnerCostPenaltySupportWindow
      ? {
          costPenaltySupportWindowId:
            state.runnerCostPenaltySupportWindow.windowId,
          costPenaltySupportOriginalActionId:
            state.runnerCostPenaltySupportWindow.originalActionId,
          costPenaltySupportAmountDue:
            state.runnerCostPenaltySupportWindow.amountDue,
          costPenaltySupportRunnerCreditTarget:
            state.runnerCostPenaltySupportWindow.runnerCreditTarget,
          costPenaltySupportKind: state.runnerCostPenaltySupportWindow.kind,
        }
      : {}),
  };
}

function hostedCreditsOnSource(
  state: GameState | undefined,
  cardId: CardInstanceId,
): number | undefined {
  const amount = state?.cardInstances[cardId]?.counters?.bit;
  return typeof amount === "number" && Number.isFinite(amount)
    ? Math.max(0, Math.floor(amount))
    : undefined;
}

function effectiveHostedCreditTakeAmount(
  effect:
    | Extract<CardEffectImplementation, { kind: "take_hosted_credits" }>
    | undefined,
  configuredAmount: number,
  availableAmount: number | undefined,
): number {
  if (!effect) return 0;
  if (effect.mode === "all") return availableAmount ?? configuredAmount;
  if (availableAmount === undefined) return configuredAmount;
  return Math.min(configuredAmount, availableAmount);
}

// The source is unchanged apart from one known debit per use. Check the
// activation minimum *before* each debit, independently of the payout.
function advancementCashOutMaxUses(
  ability: ActivatedCardAbilityImplementation,
  cost: number,
  counters: number | undefined,
): number | undefined {
  const effect = ability.effects[0];
  const condition = ability.condition;
  if (
    ability.costs.length !== 1 ||
    !Number.isSafeInteger(cost) ||
    counters === undefined ||
    !Number.isSafeInteger(counters) ||
    ability.effects.length !== 1 ||
    effect?.kind !== "gain_credits" || effect.per !== undefined ||
    effect.condition !== undefined ||
    effect.recipient !== "controller" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0 ||
    (condition && condition.kind !== "source_has_advancement_counters")
  )
    return;
  const required = Math.max(cost, condition?.minimum ?? 0);
  if (counters < required) return;
  return ability.limit ? 1 : 1 + Math.floor((counters - required) / cost);
}

function hostedCreditCashOutMaxUsesFromState(
  ability: ActivatedCardAbilityImplementation,
  effect:
    | Extract<CardEffectImplementation, { kind: "take_hosted_credits" }>
    | undefined,
  configuredAmount: number,
  availableAmount: number | undefined,
): number | undefined {
  if (!effect || availableAmount === undefined || availableAmount <= 0) {
    return undefined;
  }
  if (ability.limit !== undefined || effect.mode === "all") return 1;
  if (!Number.isSafeInteger(configuredAmount) || configuredAmount <= 0) {
    return undefined;
  }
  return Math.max(1, Math.floor(availableAmount / configuredAmount));
}

function makeRunLegalActionProjectionPayload(
  effect: Extract<CardEffectImplementation, { kind: "make_run" }>,
): Record<string, string | number | boolean> {
  const targetServerId =
    effect.target.kind === "central_server" ? effect.target.server : undefined;
  return {
    cardImplementationEffectKind: "make_run",
    runActionKind: "make_run",
    ...(effect.encounterIceStrengthDelta !== undefined
      ? {
          cardImplementationRunEncounterIceStrengthDelta:
            effect.encounterIceStrengthDelta,
        }
      : {}),
    ...(targetServerId
      ? { serverId: targetServerId, runServerId: targetServerId }
      : { runTargetChoiceRequired: true }),
    ...(effect.accessServerOverride
      ? { accessServerId: effect.accessServerOverride }
      : {}),
    ...(effect.successfulRunServerOverride
      ? { successfulRunServerId: effect.successfulRunServerOverride }
      : {}),
    ...(effect.successfulRunAccessReplacement
      ? {
          successfulRunAccessReplacement: effect.successfulRunAccessReplacement,
        }
      : {}),
    ...(effect.successfulRunArchiveService
      ? { successfulRunArchiveService: true, archiveServiceOnEmptyArchives: true }
      : {}),
    ...(effect.successfulRunBeforeAccessCreditGain !== undefined
      ? {
          successfulRunBeforeAccessCreditGain:
            effect.successfulRunBeforeAccessCreditGain,
        }
      : {}),
    ...(effect.successfulRunHardwareInstallMaxCost !== undefined
      ? {
          successfulRunHardwareInstallMaxCost:
            effect.successfulRunHardwareInstallMaxCost,
        }
      : {}),
    ...(effect.lockSparePartOnRun ? { lockSparePartOnRun: true as const } : {}),
    ...(effect.successfulRunReturnSparePart !== undefined
      ? {
          successfulRunReturnSparePart: true,
          ...(typeof effect.successfulRunReturnSparePart === "object"
            ? {
                successfulRunSparePartKind: effect.successfulRunReturnSparePart.kind,
                successfulRunSparePartCredits: effect.successfulRunReturnSparePart.credits,
              }
            : {}),
        }
      : {}),
    ...(effect.successfulRunPrivateLookCount !== undefined
      ? { successfulRunPrivateLookCount: effect.successfulRunPrivateLookCount }
      : {}),
    ...(effect.successfulRunRdTopReorderCount !== undefined
      ? {
          successfulRunRdTopReorderCount: effect.successfulRunRdTopReorderCount,
        }
      : {}),
    ...(effect.accessCount !== undefined
      ? { runAccessCount: effect.accessCount }
      : {}),
    ...(effect.bypassFirstIce !== undefined
      ? { bypassFirstIce: effect.bypassFirstIce }
      : {}),
    ...(effect.prohibitNoisyIcebreakers !== undefined
      ? { noNoisyBreakers: effect.prohibitNoisyIcebreakers }
      : {}),
    ...(effect.runTraceLinkBonus !== undefined
      ? { runTraceLinkBonus: effect.runTraceLinkBonus }
      : {}),
    ...(effect.runTemporaryCredits
      ? { runTemporaryCredits: effect.runTemporaryCredits.amount }
      : {}),
    ...(effect.conditionalAccessBonus
      ? {
          conditionalAccessBonusKind: effect.conditionalAccessBonus.kind,
          conditionalAccessBonusAmount: effect.conditionalAccessBonus.amount,
        }
      : {}),
  };
}

export function transferHostedCreditsEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<CardEffectImplementation, { kind: "transfer_hosted_credits" }>
  | undefined {
  return ability.effects.find(
    (effect) => effect.kind === "transfer_hosted_credits",
  ) as
    | Extract<CardEffectImplementation, { kind: "transfer_hosted_credits" }>
    | undefined;
}

export function transferHostedCreditsMaximum(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  sourceCardId: CardInstanceId,
  ability: ActivatedCardAbilityImplementation,
): number {
  const effect = transferHostedCreditsEffect(ability);
  if (!effect) return 0;
  if (effect.direction === "source_to_controller")
    return Math.max(0, deps.cardCounter(state, sourceCardId, "bit"));
  const controller = deps.mustInstance(
    state.cardInstances,
    sourceCardId,
  ).controller;
  const reserved =
    controller === "corp"
      ? Math.max(
          0,
          Math.floor(state.corpTemporaryInstallRezCredits?.remaining ?? 0),
        )
      : 0;
  const credits =
    controller === "corp" ? state.corp.credits : state.runner.credits;
  return Math.max(
    0,
    credits - reserved - creditCostForActivatedAbility(ability),
  );
}

export function scoreConversionCapabilityPayloadForEffects(
  effects: readonly CardEffectImplementation[],
): Record<string, string | number | boolean> {
  const advancementDistribution = effects.find(
    (effect) => effect.kind === "distribute_advancement_counters",
  );
  if (advancementDistribution?.kind === "distribute_advancement_counters") {
    return {
      scoreConversionCapability: "place_advancement",
      scoreConversionAdvancementAmount: advancementDistribution.amount,
      scoreConversionAdvancementMode: advancementDistribution.distribution,
      scoreConversionTargetMode: advancementDistribution.target,
      scoreConversionTiming: "immediate",
    };
  }
  const advancementMove = effects.find(
    (effect) => effect.kind === "move_advancement_counters",
  );
  if (advancementMove?.kind === "move_advancement_counters") {
    return {
      scoreConversionCapability: "move_advancement",
      scoreConversionAdvancementMaximum: advancementMove.maxAmount,
      scoreConversionSourceMode: advancementMove.source,
      scoreConversionTargetMode: advancementMove.target,
      scoreConversionTiming: "immediate",
    };
  }
  const actionGainAmount = effects.reduce(
    (sum, effect) =>
      effect.kind === "gain_actions" &&
      (effect.recipient === "corp" || effect.recipient === "controller")
        ? sum + effect.amount
        : sum,
    0,
  );
  return actionGainAmount > 0
    ? {
        scoreConversionCapability: "gain_action_capacity",
        scoreConversionTiming: "immediate",
      }
    : {};
}

/** The source's own counters are public, so this count needs no ordered quote. */
function sourceAdvancementCreditEffect(
  ability: ActivatedCardAbilityImplementation,
): CountedCreditEffect | undefined {
  for (const effect of ability.effects) {
    const counted = countedCreditEffect(effect, "source_advancement_counters");
    if (counted) return counted;
  }
  return undefined;
}

export function hostedCreditTakeAmountForActivatedAbility(
  ability: ActivatedCardAbilityImplementation,
): number {
  const amount = ability.effects
    .filter((effect) => effect.kind === "take_hosted_credits")
    .reduce((total, effect) => total + Number(effect.amount ?? 0), 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

export function hostedCreditAddAmountForActivatedAbility(
  ability: ActivatedCardAbilityImplementation,
  controllerCredits?: number,
): number {
  const additions = ability.effects.filter(
    (effect) => effect.kind === "add_hosted_credits",
  );
  if (
    additions.some((effect) => effect.perControllerCredits !== undefined) &&
    ability.effects.some((effect) => effect.kind !== "add_hosted_credits")
  )
    throw Error("hosted_credit_pool_quote_requires_direct_additions");
  const amount = additions.reduce(
    (total, effect) =>
      total + hostedCreditAdditionAmount(effect, controllerCredits),
    0,
  );
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("hosted_credit_amount_overflow");
  return amount;
}

export function hostedCreditTakeEffectForActivatedAbility(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<CardEffectImplementation, { kind: "take_hosted_credits" }>
  | undefined {
  return ability.effects.find(
    (effect) => effect.kind === "take_hosted_credits",
  ) as
    | Extract<CardEffectImplementation, { kind: "take_hosted_credits" }>
    | undefined;
}

export function hasTrashSourceEffectForActivatedAbility(
  ability: ActivatedCardAbilityImplementation,
): boolean {
  return ability.effects.some((effect) => effect.kind === "trash_source");
}

export function exposeInstalledCardEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<CardEffectImplementation, { kind: "expose_installed_card" }>
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "expose_installed_card"
    ? ability.effects[0]
    : undefined;
}

export function moveTopTrashToGripEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<CardEffectImplementation, { kind: "move_top_trash_to_grip" }>
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "move_top_trash_to_grip"
    ? ability.effects[0]
    : undefined;
}

export function moveTopHostedProgramToGripEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      { kind: "move_top_hosted_program_to_grip" }
    >
  | undefined {
  const effect = ability.effects[0];
  return effect?.kind === "move_top_hosted_program_to_grip"
    ? effect
    : undefined;
}

export function trashOwnRezzedIceForCreditsEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      { kind: "trash_own_rezzed_ice_for_credits" }
    >
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "trash_own_rezzed_ice_for_credits"
    ? ability.effects[0]
    : undefined;
}

export function copySameFortIceSubroutineEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      { kind: "copy_same_fort_ice_subroutine_for_run" }
    >
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "copy_same_fort_ice_subroutine_for_run"
    ? ability.effects[0]
    : undefined;
}

export function doubleChosenIceStrengthEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      { kind: "double_chosen_ice_strength_until_end_of_turn" }
    >
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "double_chosen_ice_strength_until_end_of_turn"
    ? ability.effects[0]
    : undefined;
}

export function currentEncounterIceStrengthEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      {
        kind:
          | "add_current_encounter_ice_strength"
          | "ignore_runner_ice_strength_reductions";
      }
    >
  | undefined {
  return ability.effects.find(
    (
      effect,
    ): effect is Extract<
      CardEffectImplementation,
      {
        kind:
          | "add_current_encounter_ice_strength"
          | "ignore_runner_ice_strength_reductions";
      }
    > =>
      effect.kind === "add_current_encounter_ice_strength" ||
      effect.kind === "ignore_runner_ice_strength_reductions",
  );
}

export function distributeAdvancementCountersEffect(
  ability: ActivatedCardAbilityImplementation,
):
  | Extract<
      CardEffectImplementation,
      { kind: "distribute_advancement_counters" }
    >
  | undefined {
  return ability.effects.length === 1 &&
    ability.effects[0]?.kind === "distribute_advancement_counters"
    ? ability.effects[0]
    : undefined;
}

export function ownRezzedIceTargetIds(state: GameState): CardInstanceId[] {
  return state.corp.servers
    .flatMap((server) => server.ice)
    .filter((cardId): cardId is CardInstanceId => {
      const instance = state.cardInstances[cardId];
      return Boolean(
        instance &&
        instance.controller === "corp" &&
        instance.zone.side === "corp" &&
        instance.zone.zone === "serverIce" &&
        instance.rezzed === true,
      );
    })
    .sort();
}

export function rezzedInstalledIceTargetIds(
  state: GameState,
): CardInstanceId[] {
  return ownRezzedIceTargetIds(state);
}

export type SameFortSubroutineTarget = {
  iceId: CardInstanceId;
  iceDefinition: CardDefinition;
  subroutineIndex: number;
  subroutineId: string;
  subroutine: SubroutineDefinition;
};

export function sourceServerId(
  state: GameState,
  sourceCardId: CardInstanceId,
): Exclude<ServerId, "new_remote"> | undefined {
  const source = state.cardInstances[sourceCardId];
  return !!source && isCorpRootZone(source.zone)
    ? source.zone.serverId
    : undefined;
}

export function sameFortSubroutineTargets(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  sourceCardId: CardInstanceId | undefined,
): SameFortSubroutineTarget[] {
  if (!sourceCardId || !state.run) return [];
  const serverId = sourceServerId(state, sourceCardId);
  if (!serverId || state.run.attackedServerId !== serverId) return [];
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return [];
  const targets: SameFortSubroutineTarget[] = [];
  for (const iceId of server.ice.slice().sort()) {
    const instance = state.cardInstances[iceId];
    if (!instance || instance.controller !== "corp") continue;
    const definition = deps.definitionFor(state, iceId);
    const subroutines = deps.effectiveIceRunSubroutines(
      state,
      iceId,
      definition,
    );
    subroutines.forEach((subroutine, subroutineIndex) => {
      if (
        state.run?.encounterAdditionalSubroutines?.some(
          (record) =>
            record.sourceCardInstanceId === sourceCardId &&
            record.targetIceId === iceId &&
            sameSubroutineProvenance(
              record.originalSubroutineProvenance,
              requireSubroutineProvenance(subroutine),
            ),
        )
      )
        return;
      targets.push({
        iceId,
        iceDefinition: definition,
        subroutineIndex,
        subroutineId: subroutine.id,
        subroutine,
      });
    });
  }
  return targets;
}

export function sameFortSubroutineTargetForLegalAction(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  sourceCardId: CardInstanceId,
  legalAction: LegalAction,
): SameFortSubroutineTarget | undefined {
  const targetCardId = String(legalAction.payload?.targetCardId ?? "");
  const subroutineIndex = Number(legalAction.payload?.subroutineIndex);
  const subroutineId = String(legalAction.payload?.subroutineId ?? "");
  if (
    !targetCardId ||
    !Number.isInteger(subroutineIndex) ||
    subroutineIndex < 0
  )
    return undefined;
  return sameFortSubroutineTargets(deps, state, sourceCardId).find(
    (target) =>
      target.iceId === targetCardId &&
      target.subroutineIndex === subroutineIndex &&
      target.subroutineId === subroutineId,
  );
}
