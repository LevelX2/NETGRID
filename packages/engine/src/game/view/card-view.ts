import { isTurnDerezLocked } from "../../mechanics/turn-ice-derez-state";
import { copiedEncounterIceSubtypes } from "../../ability-engine/card-implementation-modifiers";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
export {
  isConcealedRunnerResource,
  resolveHiddenRunnerResourceSlot,
} from "../../mechanics/concealed-runner-resource-state";
import {
  projectedIceSubtypeSet,
  filterIceStrengthIncrease,
} from "../../ability-engine/encounter-rolled-ice-subtype";
import { scoredFortIceStrengthBonus } from "../../mechanics/scored-fort-ice-strength";
import { runnerAgendaSubtypeBonus } from "../install/runner-agenda-subtype-license";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { runRemainderStrengthBonusForBreaker } from "../state/temporary-breaker-strength";
import { corpStartIncomeQuote } from "./corp-start-income-quote";
import { runnerEncounterStrength } from "./runner-encounter-strength";
import { quoteRunStartHostedCredits } from "../payment/run-scoped-hosted-credits";
import {
  conditionalIcebreakerStrengthSourceIds,
  icebreakerStrengthModifier,
} from "../../ability-engine/icebreaker-strength-modifiers";
import {
  encounterIceStrengthBonusFor,
  runnerIceStrengthReductionsIgnored,
} from "../../ability-engine/encounter-ice-strength";
import { relativeIceStrengthBonusFor } from "../../mechanics/relative-ice-strength";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { isRemoteServerId } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { resolvedDefinitionFor as effectiveDefinitionFor } from "../state/card-server-lookup";
import {
  hiddenRunnerResourceSlotId,
  hiddenVisibleCardId,
} from "./hidden-card-slot";
export { hiddenRunnerResourceSlotId } from "./hidden-card-slot";
// ARCH-6 read-only View-Helfer.
// Keine State-Mutation, keine LegalAction-Erzeugung, kein Import aus index.ts,
// keine PublicPayload-Vertragsaenderung.
import {
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CardDefinition,
  type CardInstance,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type PlayerView,
  type PurgeableRunnerVirusCounterBucket,
  type PurgeableRunnerVirusCounterType,
  type ResolvedCardDefinition,
  type ServerId,
  type Side,
  type VisibleCard,
} from "@netgrid/shared";
import { corpServerIdForInstalledCard } from "../payment";
import {
  breakerStrain,
  breakerStrengthAfterStrain,
  effectiveAgendaDifficulty,
  serverDifficultyIncreaseFromRunCounters,
  icebreakerStrengthModifierFromDeclarativeCounters,
  type EffectiveAgendaDifficultyDependencies,
} from "../../ability-engine/effective-values";
import { applyIceCounterStrengthMinimum } from "../../ability-engine/installed-ice-counters";
import type { RunEncounterStrengthEffect } from "@netgrid/shared";
import { iceStrengthModifierBonusFor } from "../../ability-engine/ice-strength-modifiers";
import { icebreakerAbilitiesForDefinition } from "../../ability-engine/icebreaker-abilities";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import type { RestrictedHostedCreditUse } from "../../ability-engine/definition-types";
import type { CardImplementationDefinition } from "../../card-implementations/types";
import { serverChoiceDisplayLabel } from "./server-view";
import { temporaryBreakerStrengthBonusUntilEndOfTurn } from "../state/temporary-breaker-strength";
import { quoteStealCostForKnownAgenda } from "../../ability-engine/steal-cost-modifiers";
import { damagePreventionUsedThisTurn } from "../state/turn-flags-counters";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { persistentFortCounterExposureActive } from "../mechanics/fort-counter-exposure";
import {
  runnerRemembersInstalledExposure,
  runnerRemembersInstalledRootAccess,
} from "./installed-exposure-memory";
import { turnStartOrderSide } from "./turn-start-order-source";

const effectiveAgendaDifficultyDeps: EffectiveAgendaDifficultyDependencies = {
  definitionFor,
  serverDifficultyIncreaseFromRunCounters,
};
export function visibleOwnCard(
  state: GameState,
  id: CardInstanceId,
): VisibleCard {
  return visibleKnownCardWithReferenceViewer(state, id, "own");
}

export function visibleOwnCardForViewer(
  state: GameState,
  id: CardInstanceId,
  viewer: Side,
): VisibleCard {
  return visibleKnownCardWithReferenceViewer(state, id, viewer);
}

/**
 * The run path only consumes prevention that is both free and automatically
 * available to the Runner. Project its current remaining amount here so AI
 * does not have to reinterpret CardImplementation damage rules.
 */
export function visibleFreeNetOrCoreDamagePreventionRemaining(
  state: GameState,
): number {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].reduce((total, cardId) => {
    if (
      state.cancelledDamagePreventionSourceIdsUntilEndOfTurn?.includes(cardId)
    )
      return total;
    const definition = definitionFor(state, cardId);
    const remainingForCard = (
      cardImplementationForDefinitionId(definition.id)
        ?.damagePreventionSources ?? []
    )
      .filter(
        (source) =>
          source.cost.kind === "none" &&
          source.limit?.kind === "per_turn" &&
          source.damageTypes.some((type) => type === "net" || type === "core"),
      )
      .reduce(
        (sum, source) =>
          sum +
          Math.max(
            0,
            Math.floor(source.limit?.amount ?? 0) -
              damagePreventionUsedThisTurn(state, cardId),
          ),
        0,
      );
    return total + remainingForCard;
  }, 0);
}

function visibleKnownCardWithReferenceViewer(
  state: GameState,
  id: CardInstanceId,
  referenceViewer: Side | "own",
): VisibleCard {
  const definition = definitionFor(state, id);
  const instance = mustInstance(state.cardInstances, id);
  const orderSide = turnStartOrderSide(definition, instance);
  const concealedHiddenRunnerResource = isConcealedRunnerResource(state, id);
  const runRemainderStrengthBonus =
    definition.type === "program"
      ? runRemainderStrengthBonusForBreaker(state.run, id)
      : 0;
  const runStartStrength =
    state.run?.runStartRandomStrengthByBreaker?.[id] ??
    (state.run?.runStartRandomStrengthSourceCardId === id
      ? state.run.runStartRandomStrength
      : undefined);
  const hasRunStartRandomStrength = icebreakerAbilitiesForDefinition(
    definition,
  ).some((ability) =>
    ability.specialEffects?.some(
      (effect) => effect.kind === "run_start_random_strength_bonus",
    ),
  );
  const variableIceStrength =
    definition.type === "ice" &&
    instance.variableIceState?.family === "x_strength" &&
    typeof instance.variableIceState.strength === "number"
      ? instance.variableIceState.strength
      : undefined;
  const visibleBaseStrength =
    typeof runStartStrength === "number"
      ? runStartStrength
      : (variableIceStrength ??
        (definition.strengthModel.kind === "fixed"
          ? definition.strengthModel.value
          : undefined));
  const unwornStrength =
    visibleBaseStrength !== undefined
      ? definition.type === "ice"
        ? iceStrengthFor(state, id)
        : visibleBaseStrength +
          instance.strengthModifier +
          hostedProgramStrengthModifier(state, id) +
          icebreakerStrengthModifier(state, id) +
          icebreakerStrengthModifierFromDeclarativeCounters(state, id) +
          temporaryBreakerStrengthBonusUntilEndOfTurn(state, id) +
          runRemainderStrengthBonus -
          breakerStrengthPenaltyCounterAmount(instance) +
          Math.max(0, instance.counters?.breaker_strength_bonus ?? 0) +
          Math.max(0, instance.counters?.hack ?? 0)
      : undefined;
  const strain = definition.type === "program" ? breakerStrain(instance) : 0;
  const visibleStrength =
    unwornStrength === undefined
      ? undefined
      : breakerStrengthAfterStrain(unwornStrength, strain);
  const conditionalStrength =
    visibleStrength !== undefined &&
    definition.type === "program" &&
    isInstalledRunnerCard(state, id) &&
    conditionalIcebreakerStrengthSourceIds(state).length > 0
      ? icebreakerStrengthModifier(state, id, undefined, "encounter")
      : undefined;
  const unwornBoundary =
    unwornStrength !== undefined &&
    (instance.strengthModifier !== 0 || (conditionalStrength ?? 0) !== 0) &&
    state.runner.rig.programs.includes(id)
      ? unwornStrength - instance.strengthModifier - (conditionalStrength ?? 0)
      : undefined;
  const strengthAfterEncounter =
    unwornBoundary === undefined
      ? undefined
      : breakerStrengthAfterStrain(unwornBoundary, strain);
  const strengthDebt =
    visibleStrength !== undefined && unwornStrength !== undefined
      ? visibleStrength + strain - unwornStrength
      : 0;
  const strengthDebtAfterEncounter =
    strengthAfterEncounter !== undefined && unwornBoundary !== undefined
      ? strengthAfterEncounter + strain - unwornBoundary
      : 0;
  const randomRunStrengthState = hasRunStartRandomStrength
    ? typeof runStartStrength === "number"
      ? visibleStrength === undefined
        ? (() => {
            throw new Error(
              "Aufgeloeste zufaellige Breakerstaerke ist nicht sichtbar.",
            );
          })()
        : {
            status: "resolved" as const,
            actualStrength: runStartStrength,
            currentStrengthAdjustment: visibleStrength - runStartStrength,
          }
      : ({ status: "unresolved" } as const)
    : undefined;
  const visibleStrengthModifier =
    visibleStrength !== undefined
      ? visibleStrengthModifierForKnownCard(
          state,
          id,
          definition,
          visibleStrength,
        )
      : undefined;
  const encounterStrengthModifier =
    definition.type === "ice" ? encounterIceStrengthBonusFor(state, id) : 0;
  const overadvance = overadvanceViewFields(
    cardImplementationForDefinitionId(definition.id),
  );
  const lifecycleMarkers = visibleCardLifecycleMarkers(
    state,
    id,
    referenceViewer,
  );
  const strengthSupport =
    referenceViewer === "runner" && instance.controller === "runner"
      ? runnerEncounterStrength(state, id)
      : undefined;
  const runnerPaymentSupportAbilities = visibleRunnerPaymentSupportAbilities(
    state,
    id,
    definition,
    referenceViewer,
  );
  return {
    instanceId: id,
    known: true,
    ...(orderSide ? { turnStartOrderSide: orderSide } : {}),
    faceup: instance.faceup,
    title: definition.title,
    definitionId: definition.id,
    type: definition.type,
    ...(instance.iceReserve ? { iceReserve: { ...instance.iceReserve } } : {}),
    ...(instance.programReserve
      ? { programReserve: { ...instance.programReserve } }
      : {}),
    ...(instance.installedAsRunnerProgram
      ? { installedAsRunnerProgram: { ...instance.installedAsRunnerProgram } }
      : {}),
    subtypes: effectiveSubtypesForCard(state, id, definition),
    ...(alternateIceSubtypeIsActive(instance)
      ? { alternateIceSubtypeActive: true }
      : {}),
    rulesText: definition.rulesText,
    ...(definition.cost !== undefined ? { cost: definition.cost } : {}),
    ...(definition.playCost !== undefined && definition.playCost !== null
      ? {
          playCost:
            definition.playCost.kind === "fixed"
              ? { ...definition.playCost }
              : {
                  ...definition.playCost,
                  maximumX: { ...definition.playCost.maximumX },
                },
        }
      : {}),
    ...(definition.installCost !== undefined
      ? { installCost: definition.installCost }
      : {}),
    ...(definition.memoryCost !== undefined
      ? { memoryCost: definition.memoryCost }
      : {}),
    ...(definition.memoryLimitBonus !== undefined
      ? { memoryLimitBonus: definition.memoryLimitBonus }
      : {}),
    ...(definition.maxHandSizeBonus !== undefined
      ? { maxHandSizeBonus: definition.maxHandSizeBonus }
      : {}),
    ...(definition.rezCost !== undefined
      ? { rezCost: definition.rezCost }
      : {}),
    ...(randomRunStrengthState ? { randomRunStrengthState } : {}),
    ...(strengthSupport ? { runnerEncounterStrength: strengthSupport } : {}),
    ...(definition.baseLink !== undefined
      ? { baseLink: definition.baseLink }
      : {}),
    rezzed: instance.rezzed,
    advancementCounters: instance.advancementCounters,
    ...(definition.advancementRequirement !== undefined
      ? {
          advancementRequirement:
            definition.type === "agenda"
              ? effectiveAgendaDifficulty(
                  effectiveAgendaDifficultyDeps,
                  state,
                  id,
                )
              : definition.advancementRequirement,
        }
      : {}),
    ...overadvance,
    ...(visibleStrength !== undefined ? { strength: visibleStrength } : {}),
    ...(strengthAfterEncounter !== undefined ? { strengthAfterEncounter } : {}),
    ...(strengthDebt > 0 ? { strengthDebt } : {}),
    ...(strengthDebtAfterEncounter > 0 ? { strengthDebtAfterEncounter } : {}),
    ...(conditionalStrength !== undefined
      ? { conditionalEncounterStrength: conditionalStrength }
      : {}),
    ...(visibleStrengthModifier !== undefined
      ? { strengthModifier: visibleStrengthModifier }
      : {}),
    ...(encounterStrengthModifier !== 0 ? { encounterStrengthModifier } : {}),
    ...(definition.agendaPoints !== undefined
      ? { agendaPoints: definition.agendaPoints }
      : {}),
    ...(definition.trashCost !== undefined
      ? { trashCost: definition.trashCost }
      : {}),
    ...visibleCountersField(visibleCountersForKnownCard(definition, instance)),
    ...counterDisplaysField(
      counterDisplaysForKnownCard(state, id, definition, instance),
    ),
    ...(instance.faceup && !instance.maintenance &&
      instance.zone.side === "runner" && instance.zone.zone === "rig" &&
      instance.runnerCentralRunCreditBanks
      ? { runnerCentralRunCreditBanks: { ...instance.runnerCentralRunCreditBanks } }
      : {}),
    ...(instance.maintenance ? { maintenance: true as const } : {}),
    ...(instance.tapped ? { tapped: true } : {}),
    ...(concealedHiddenRunnerResource
      ? { concealed: true, hiddenRunnerResource: true }
      : {}),
    ...(instance.hostedOn
      ? {
          hostedOn: instance.hostedOn,
          hostedOnLabel: visibleCardReferenceLabel(
            state,
            instance.hostedOn,
            referenceViewer,
          ),
        }
      : {}),
    ...(instance.selectedServerId
      ? {
          selectedServerId: instance.selectedServerId,
          selectedServerLabel: serverChoiceDisplayLabel(
            state,
            instance.selectedServerId,
          ),
        }
      : {}),
    ...(instance.selectedSubtype
      ? {
          selectedSubtype: instance.selectedSubtype,
          selectedSubtypeLabel: icebreakerSubtypeLabel(
            instance.selectedSubtype,
          ),
        }
      : {}),
    ...(instance.selectedCardId
      ? {
          ...(referenceViewer === "own" ||
          referenceViewer === instance.controller
            ? { selectedTargetCardId: instance.selectedCardId }
            : {}),
          selectedTargetLabel: visibleCardReferenceLabel(
            state,
            instance.selectedCardId,
            referenceViewer,
          ),
          ...selectedInstalledIceTargetLocation(state, instance.selectedCardId),
        }
      : {}),
    owner: instance.owner,
    controller: instance.controller,
    ...(lifecycleMarkers.length > 0 ? { lifecycleMarkers } : {}),
    ...(runnerPaymentSupportAbilities.length > 0
      ? { runnerPaymentSupportAbilities }
      : {}),
    ...visibleAgendaStealCostQuote(
      state,
      id,
      definition,
      instance,
      referenceViewer,
    ),
  };
}

function visibleAgendaStealCostQuote(
  state: GameState,
  id: CardInstanceId,
  definition: CardDefinition,
  instance: CardInstance,
  referenceViewer: Side | "own",
): Pick<VisibleCard, "effectiveStealCostQuote"> | Record<string, never> {
  if (
    referenceViewer !== "runner" ||
    definition.type !== "agenda" ||
    instance.zone.side !== "corp" ||
    (instance.zone.zone !== "serverRoot" && instance.zone.zone !== "archives")
  ) {
    return {};
  }
  const serverId =
    instance.zone.zone === "serverRoot" ? instance.zone.serverId : "archives";
  const quote = quoteStealCostForKnownAgenda(state, serverId, id, definition);
  return {
    effectiveStealCostQuote: {
      stateVersion: state.stateVersion,
      serverId,
      agendaInstanceId: id,
      creditCost: quote.totalCost,
      complete: true,
    },
  };
}

function selectedInstalledIceTargetLocation(
  state: GameState,
  targetId: CardInstanceId,
): Pick<
  VisibleCard,
  "selectedTargetServerLabel" | "selectedTargetIcePosition"
> {
  const target = state.cardInstances[targetId];
  const zone = target?.zone;
  if (!zone || zone.side !== "corp" || zone.zone !== "serverIce") {
    return {};
  }
  const server = state.corp.servers.find(
    (candidate) => candidate.id === zone.serverId,
  );
  const position = server?.ice.indexOf(targetId);
  return {
    selectedTargetServerLabel: serverChoiceDisplayLabel(state, zone.serverId),
    ...(position !== undefined && position >= 0
      ? { selectedTargetIcePosition: position + 1 }
      : {}),
  };
}

function visibleRunnerPaymentSupportAbilities(
  state: GameState,
  id: CardInstanceId,
  definition: CardDefinition,
  referenceViewer: Side | "own",
): NonNullable<VisibleCard["runnerPaymentSupportAbilities"]> {
  const instance = state.cardInstances[id];
  if (
    referenceViewer === "corp" ||
    instance?.owner !== "runner" ||
    instance.controller !== "runner" ||
    instance.zone.side !== "runner" ||
    instance.zone.zone !== "rig" ||
    definition.type !== "resource" ||
    !cardHasSubtype(definition, "hidden")
  )
    return [];
  return activatedAbilityBindingsForDefinition(definition).flatMap(
    (binding) => {
      const { ability } = binding;
      if (
        ability.kind !== "activated" ||
        ability.timing !== "runner_cost_penalty_support"
      )
        return [];
      const creditCost = ability.costs.reduce(
        (sum, cost) =>
          cost.kind === "credit" ? sum + Math.max(0, cost.amount) : sum,
        0,
      );
      const gainCredits = ability.effects.reduce(
        (sum, effect) =>
          effect.kind === "gain_credits" &&
          (effect.recipient === "runner" || effect.recipient === "controller")
            ? sum + Math.max(0, effect.amount)
            : sum,
        0,
      );
      return [
        {
          sourceAbilityId: binding.sourceAbilityId,
          capabilityKey: binding.capabilityKey,
          timing: ability.timing,
          label: ability.label ?? `${definition.title}: Fähigkeit nutzen`,
          creditCost,
          gainCredits,
          trashesSource: ability.costs.some(
            (cost) => cost.kind === "trash_source",
          ),
        },
      ];
    },
  );
}

function visibleCardLifecycleMarkers(
  state: GameState,
  id: CardInstanceId,
  referenceViewer: Side | "own",
): NonNullable<VisibleCard["lifecycleMarkers"]> {
  const instance = state.cardInstances[id];
  const scheduledCorpTrashAtRunnerTurnEnd =
    instance?.zone.side === "corp" &&
    instance.zone.zone === "serverIce" &&
    state.runnerTurnFlags?.delayedCorpInstalledCardTrashAtTurnEndIds?.includes(
      id,
    ) === true;
  if (scheduledCorpTrashAtRunnerTurnEnd) {
    return [
      {
        kind: "scheduled_trash_at_runner_turn_end",
        label: "Verzögerter Trash",
        detail: "Am Ende dieses Runner-Zugs trashen",
      },
    ];
  }
  if (
    referenceViewer === "corp" ||
    instance?.zone.side !== "runner" ||
    instance.zone.zone !== "rig"
  )
    return [];
  const sourceDefinitionIds = new Set(
    (state.temporaryProgramInstallReturns ?? [])
      .filter((entry) => entry.cardId === id)
      .map((entry) => entry.sourceCardDefinitionId),
  );
  return [...sourceDefinitionIds].flatMap((sourceDefinitionId) => {
    const sourceDefinition = CARD_DEFINITIONS_BY_ID[sourceDefinitionId];
    if (!sourceDefinition) return [];
    return [
      {
        kind: "temporary_return_to_grip" as const,
        label: sourceDefinition.title,
        detail: "Am Runner-Zugende zurück auf die Hand, falls noch installiert",
      },
    ];
  });
}

export function overadvanceViewFields(
  implementation: CardImplementationDefinition | undefined,
):
  | Pick<VisibleCard, "overadvanceThreshold" | "overadvanceReward">
  | Record<string, never> {
  const scoredAgenda = implementation?.scoredAgenda;
  if (!scoredAgenda) return {};
  switch (scoredAgenda.kind) {
    case "overadvance_bonus_agenda_points":
      return {
        overadvanceThreshold: scoredAgenda.perExcessAdvancementCounters,
        overadvanceReward: "agenda_points",
      };
    case "overadvance_start_of_corp_turn_actions":
      return {
        overadvanceThreshold: scoredAgenda.perExcessAdvancementCounters,
        overadvanceReward: "start_of_corp_turn_actions",
      };
    case "overadvance_start_of_corp_turn_credits":
      return {
        overadvanceThreshold: scoredAgenda.perExcessAdvancementCounters,
        overadvanceReward: "start_of_corp_turn_credits",
      };
    default:
      return {};
  }
}

export function visibleCorpIdentityCard(state: GameState): VisibleCard {
  const card = visibleOwnCard(state, state.corp.identity);
  return {
    ...card,
    ...counterDisplaysField([
      ...(card.counterDisplays ?? []),
      ...(badPublicityCounterDisplays(state) ?? []),
      ...(purgeableRunnerVirusCounterDisplaysForBucket(
        state.purgeableRunnerVirusCounters?.corp,
        "corp",
      ) ?? []),
    ]),
  };
}

function visibleCountersField(
  counters: Partial<Record<CounterType, number>> | undefined,
): Pick<VisibleCard, "counters"> | Record<string, never> {
  return counters && Object.keys(counters).length > 0 ? { counters } : {};
}

export function counterDisplaysField(
  counterDisplays: VisibleCard["counterDisplays"],
): Pick<VisibleCard, "counterDisplays"> | Record<string, never> {
  return counterDisplays && counterDisplays.length > 0
    ? { counterDisplays }
    : {};
}

function visibleCountersForKnownCard(
  definition: CardDefinition,
  instance: CardInstance,
): Partial<Record<CounterType, number>> | undefined {
  if (!instance.counters) return undefined;
  const counters = cloneCounters(instance.counters);
  if (corpProjectedVirusCounterKind(definition)) delete counters.virus;
  return counters;
}

function counterDisplaysForKnownCard(
  state: GameState,
  id: CardInstanceId,
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  return [
    ...(advancementCounterDisplays(instance.advancementCounters) ?? []),
    ...(storedCreditCounterDisplays(definition, instance) ?? []),
    ...(restrictedPoolCounterDisplays(state, id, definition, instance) ?? []),
    ...(recurringCreditCounterDisplays(definition, instance) ?? []),
    ...(specialCounterDisplays(definition, instance) ?? []),
    ...bugCounterDisplays(instance),
    ...(["hq", "rd", "archives"] as const).flatMap((serverId) => {
      const amount = instance.runnerCentralRunCreditBanks?.[serverId];
      const label = { hq: "HQ", rd: "R&D", archives: "Archives" }[serverId];
      return instance.faceup && instance.zone.side === "runner" && instance.zone.zone === "rig" && amount
        ? [{ id: "run-success-bank-" + serverId, amount, displayKind: "stored_credits" as const,
             label, ariaLabel: label + ": " + amount, usageHint: "status_marker" as const }]
        : [];
    }),
    ...(variablePaidEndTheRunSubroutineDisplays(definition, instance) ?? []),
  ];
}

function bugCounterDisplays(instance: CardInstance) {
  return singleCounterDisplay(instance.counters?.bug, {
    id: "bug",
    displayKind: "virus",
    label: "Bugmarker",
    ariaLabelName: "Bugmarker",
    counterType: "bug",
    usageHint: "status_marker",
  });
}

function counterDisplaysForHiddenCorpRootCard(
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  return advancementCounterDisplays(instance.advancementCounters);
}

function advancementCounterDisplays(
  advancementCounters: number,
): VisibleCard["counterDisplays"] {
  const amount = Math.max(0, Math.floor(advancementCounters));
  if (amount <= 0) return undefined;
  return [
    {
      id: "advancement",
      amount,
      displayKind: "advancement",
      label: "Entwicklung",
      ariaLabel: `${amount} öffentliche Advancement-Counter`,
      usageHint: "score_modifier",
    },
  ];
}

function storedCreditCounterDisplays(
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (!hasStoredCreditCounterDisplay(implementation)) return undefined;
  const amount = Math.max(0, Math.floor(instance.counters?.bit ?? 0));
  if (amount <= 0) return undefined;
  return [
    {
      id: "stored_credits",
      amount,
      displayKind: "stored_credits",
      label: "Credits",
      ariaLabel: `${amount} gespeicherte Credits`,
      counterType: "bit",
      usageHint: "spendable",
      creditPool: {
        kind: "stored_credit",
      },
    },
  ];
}

function recurringCreditCounterDisplays(
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  const amount = Math.max(
    0,
    Math.floor(instance.counters?.recurring_credit ?? 0),
  );
  if (amount <= 0) return undefined;
  const capacity = Math.max(
    0,
    Math.floor(definition.recurringCredits ?? amount),
  );
  return [
    {
      id: "recurring_credit",
      amount,
      displayKind: "recurring_credit",
      label: "Wiederkehrende Credits",
      ariaLabel: `${amount} wiederkehrende Credits`,
      counterType: "recurring_credit",
      usageHint: "refreshing",
      creditPool: {
        kind: "recurring_credit",
        capacity,
        refresh: {
          timing: "start_of_runner_turn",
          behavior: "refill_to_capacity_if_used",
        },
      },
    },
  ];
}

function restrictedPoolCounterDisplays(
  state: GameState,
  id: CardInstanceId,
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  const amount = Math.max(0, Math.floor(instance.counters?.bit ?? 0));
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (hasStoredCreditCounterDisplay(implementation)) return undefined;
  const restrictedSource = implementation?.restrictedHostedCreditSource;
  // An exhausted installed renewable pool still has public capacity and usage
  // restrictions. Losing that metadata would make next-turn quotes treat the
  // source as absent. Uninstalled cards and consumable pools stay unchanged.
  if (
    amount <= 0 &&
    !(instance.zone.zone === "rig" && restrictedSource?.refresh)
  )
    return undefined;
  const runStartQuote = quoteRunStartHostedCredits(state, id);
  const traceCounterAsset =
    implementation?.remainingReplacementLongtail?.kind ===
    "trace_bit_counter_pool_asset";
  const tracePoolSource =
    traceCounterAsset ||
    implementation?.fortRunWindows?.some(
      (window) => window.kind === "corp_trace_bits_during_runs_on_this_fort",
    );
  if (!restrictedSource && !tracePoolSource) return undefined;
  const label = tracePoolSource
    ? "Trace-Bits"
    : restrictedPoolDisplayLabel(restrictedSource?.usableFor ?? []);
  return [
    {
      id: traceCounterAsset
        ? "trace_bit_counter_pool_asset"
        : "restricted_pool",
      amount,
      displayKind: "restricted_pool",
      label,
      ariaLabel: `${amount} ${label}`,
      counterType: "bit",
      usageHint: "spendable",
      creditPool: {
        kind: "restricted_credit",
        ...(restrictedSource && "expires" in restrictedSource
          ? { expires: restrictedSource.expires }
          : {}),
        ...(runStartQuote ? { runStartQuote } : {}),
        ...(instance.hostedCreditsReserved ? { reserved: true as const } : {}),
        ...(restrictedSource
          ? {
              uses: restrictedSource.usableFor.slice(),
              ...(restrictedSource.requireSelfBreakerForIcebreakerUse
                ? { requireSelfBreakerForIcebreakerUse: true as const }
                : {}),
              ...(restrictedSource.requireHostedBreakerForIcebreakerUse
                ? { requireHostedBreakerForIcebreakerUse: true as const }
                : {}),
              ...(restrictedSource.refresh
                ? {
                    capacity: Math.max(
                      0,
                      Math.floor(restrictedSource.capacity),
                    ),
                    refresh: {
                      timing: restrictedSource.refresh.timing,
                      behavior: restrictedSource.refresh.mode,
                      ...(restrictedSource.refresh.mode ===
                      "replace_spent_credits"
                        ? {
                            pendingReplacement:
                              instance.hostedCreditsSpentSinceRefresh ?? 0,
                          }
                        : {}),
                    },
                  }
                : {}),
            }
          : {}),
      },
    },
  ];
}

function hasStoredCreditCounterDisplay(
  implementation: CardImplementationDefinition | undefined,
): boolean {
  if (!implementation || implementation.restrictedHostedCreditSource)
    return false;
  if (
    implementation.fortRunWindows?.some(
      (window) => window.kind === "corp_trace_bits_during_runs_on_this_fort",
    )
  )
    return false;
  return implementationHasHostedCreditEconomy(implementation);
}

function implementationHasHostedCreditEconomy(
  implementation: CardImplementationDefinition,
): boolean {
  const directEffects = [
    ...(implementation.abilities ?? []).flatMap((ability) => ability.effects),
    ...(implementation.lifecycle?.on_rez ?? []),
    ...(implementation.lifecycle?.on_install ?? []),
    ...(implementation.lifecycle?.on_score ?? []),
    ...(implementation.lifecycle?.on_leave_play ?? []),
  ];
  const triggeredEffects = [
    ...(implementation.lifecycle?.start_of_corp_turn ?? []),
    ...(implementation.lifecycle?.start_of_runner_turn ?? []),
    ...(implementation.lifecycle?.end_of_runner_turn ?? []),
    ...(implementation.lifecycle?.on_runner_run_start ?? []),
  ].flatMap((trigger) => trigger.effects);
  return [...directEffects, ...triggeredEffects].some(
    (effect) =>
      effect.kind === "add_hosted_credits" ||
      effect.kind === "take_hosted_credits",
  );
}

function restrictedPoolDisplayLabel(
  uses: readonly RestrictedHostedCreditUse[],
): string {
  if (uses.includes("increase_link")) return "Link-Bits";
  if (uses.includes("install_decks")) return "Deck-Installations-Bits";
  if (uses.includes("install_programs")) return "Installations-Bits";
  if (uses.includes("remove_tags")) return "Tag-Entfernungs-Bits";
  if (uses.includes("normal_maintenance")) return "Wartungs-Bits";
  if (uses.includes("play_events")) return "Prep-Bits";
  if (uses.includes("rez_ice")) return "ICE-Rezcredits";
  if (uses.includes("trash_nodes") || uses.includes("trash_upgrades"))
    return "Trash-Bits";
  if (
    uses.includes("using_icebreaker_during_run") ||
    uses.includes("using_icebreaker_during_run_non_noisy") ||
    uses.includes("using_killer_during_run")
  )
    return "Run-Bits";
  return "Eingeschränkte Bits";
}

function variablePaidEndTheRunSubroutineDisplays(
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  const variableIce = instance.variableIceState;
  if (
    !instance.rezzed ||
    variableIce?.family !== "paid_end_the_run_subroutines"
  )
    return undefined;
  const amount = Math.max(
    0,
    Math.floor(variableIce.subroutineCount ?? variableIce.value ?? 0),
  );
  if (amount <= 0) return undefined;
  const additionalCost = Math.max(
    0,
    Math.floor(variableIce.additionalCostPaid),
  );
  const totalRezCost =
    definition.rezCost !== undefined
      ? Math.max(0, Math.floor(definition.rezCost + additionalCost))
      : undefined;
  const subroutineLabel =
    amount === 1 ? "End-the-run-Subroutine" : "End-the-run-Subroutinen";
  const paidLabel =
    totalRezCost !== undefined
      ? `${additionalCost} zusätzliche ${creditLabel(additionalCost)} beim Rezzen, ` +
        `${totalRezCost} ${creditLabel(totalRezCost)} insgesamt`
      : `${additionalCost} zusätzliche ${creditLabel(additionalCost)} beim Rezzen`;
  return [
    {
      id: "variable_paid_etr_subroutines",
      amount,
      displayKind: "generic_counter",
      label: "End-the-run-Subroutinen",
      ariaLabel: `${definition.title}: ${amount} ${subroutineLabel}; ${paidLabel}`,
      usageHint: "status_marker",
    },
  ];
}

function creditLabel(amount: number): string {
  return amount === 1 ? "Credit" : "Credits";
}

function specialCounterDisplays(
  definition: CardDefinition,
  instance: CardInstance,
): VisibleCard["counterDisplays"] {
  const counters = instance.counters ?? {};
  const markCounterDisplay = definition.markCounterDisplay
    ? {
        id: definition.markCounterDisplay.id,
        displayKind: "generic_counter" as const,
        label: definition.markCounterDisplay.label,
        ariaLabelName: definition.markCounterDisplay.ariaLabelName,
        counterType: "mark" as const,
        usageHint: "status_marker" as const,
      }
    : {
        id: definition.type === "ice" ? "ice_mark_modifier" : "mark",
        displayKind: "generic_counter" as const,
        label: definition.type === "ice" ? "ICE-Modifikator" : "Mark-Counter",
        ariaLabelName:
          definition.type === "ice" ? "ICE-Mark-Modifikator" : "Mark-Counter",
        counterType: "mark" as const,
        usageHint: "status_marker" as const,
      };
  return [
    ...singleCounterDisplay(counters.shell, {
      id: "shell",
      displayKind: "shell",
      label: "Shell-Counter",
      ariaLabelName: "Shell-Counter",
      counterType: "shell",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.remap, {
      id: "remap",
      displayKind: "generic_counter",
      label: "Remap-Counter",
      ariaLabelName: "Remap-Counter",
      counterType: "remap",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.ablative, {
      id: "ablative",
      displayKind: "damage_prevention",
      label: "Ablative-Counter",
      ariaLabelName: "Ablative-Counter",
      counterType: "ablative",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.trauma, {
      id: "trauma",
      displayKind: "damage_prevention",
      label: "Trauma-Counter",
      ariaLabelName: "Trauma-Counter",
      counterType: "trauma",
      usageHint: "status_marker",
    }),
    ...(corpProjectedVirusCounterKind(definition)
      ? []
      : singleCounterDisplay(counters.virus, {
          id: "virus",
          displayKind: "virus",
          label: "Virus-Counter",
          ariaLabelName: "Virus-Counter",
          counterType: "virus",
          usageHint: "status_marker",
        })),
    ...singleCounterDisplay(counters.trace_tag_counter, {
      id: "trace_tag_counter",
      displayKind: "trace",
      label: "Data-Raven-Counter",
      ariaLabelName: "Data-Raven-Counter",
      counterType: "trace_tag_counter",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.baskerville, {
      id: "baskerville",
      displayKind: "trace",
      label: "Baskerville-Counter",
      ariaLabelName: "Baskerville-Counter",
      counterType: "baskerville",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.cerberus, {
      id: "cerberus",
      displayKind: "trace",
      label: "Cerberus-Counter",
      ariaLabelName: "Cerberus-Counter",
      counterType: "cerberus",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.mastiff, {
      id: "mastiff",
      displayKind: "trace",
      label: "Mastiff-Counter",
      ariaLabelName: "Mastiff-Counter",
      counterType: "mastiff",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.crying, {
      id: "crying",
      displayKind: "trace",
      label: "Crying-Counter",
      ariaLabelName: "Crying-Counter",
      counterType: "crying",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.militech, {
      id: "militech",
      displayKind: "generic_counter",
      label: "Militech-Counter",
      ariaLabelName: "Militech-Counter",
      counterType: "militech",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.power, {
      id: "power",
      displayKind: "generic_counter",
      label: "Power-Counter",
      ariaLabelName: "Power-Counter",
      counterType: "power",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.partition, {
      id: "partition",
      displayKind: "generic_counter",
      label: "Partition counter",
      ariaLabelName: "Partition counter",
      counterType: "partition",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.obsolescence, {
      id: "obsolescence",
      displayKind: "generic_counter",
      label: "Obsolescence counter",
      ariaLabelName: "Obsolescence counter",
      counterType: "obsolescence",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.tangle, {
      id: "tangle",
      displayKind: "generic_counter",
      label: "Tangle counter",
      ariaLabelName: "Tangle counter",
      counterType: "tangle",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.yank, {
      id: "yank",
      displayKind: "generic_counter",
      label: "Yank counter",
      ariaLabelName: "Yank counter",
      counterType: "yank",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.doppelganger, {
      id: "doppelganger",
      displayKind: "generic_counter",
      label: "Doppelganger-Counter",
      ariaLabelName: "Doppelganger-Counter",
      counterType: "doppelganger",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.pattel, {
      id: "pattel",
      displayKind: "virus",
      label: "Pattel-Counter",
      ariaLabelName: "Pattel-Counter",
      counterType: "pattel",
      usageHint: "status_marker",
    }),
    ...(["puzzle", "acid", "leech"] as const).flatMap((counterType) =>
      singleCounterDisplay(counters[counterType], {
        id: counterType,
        displayKind: "generic_counter",
        label: `${counterType[0]!.toUpperCase()}${counterType.slice(1)}-Marker`,
        ariaLabelName: `${counterType[0]!.toUpperCase()}${counterType.slice(1)}-Marker`,
        counterType,
        usageHint: "status_marker",
      }),
    ),
    ...(
      [
        ["term", "Term-Marker", "status_marker"],
        ["kludge", "Kludge-Marker", "status_marker"],
        ["deus", "Deus-Marker", "status_marker"],
        ["drip", "Drip-Counter", "status_marker"],
        ["quality", "Qualitätsmarker", "spendable"],
        ["emergency_power", "Notstrommarker", "spendable"],
        ["ldl", "LDL-Marker", "spendable"],
        ["boon", "Bonusmarker", "spendable"],
        ["pdca", "PDCA-Counter", "spendable"],
        ["franchise", "Franchisemarker", "spendable"],
        ["rebuild", "Wiederaufbaumarker", "spendable"],
      ] as const
    ).flatMap(([counterType, label, usageHint]) =>
      singleCounterDisplay(counters[counterType], {
        id: counterType,
        displayKind: "generic_counter",
        label,
        ariaLabelName: label,
        counterType,
        usageHint,
      }),
    ),
    ...singleCounterDisplay(counters.murphy, {
      id: "murphy",
      displayKind: "generic_counter",
      label: "Murphy-Marker",
      ariaLabelName: "Murphy-Marker",
      counterType: "murphy",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.software, {
      id: "software",
      displayKind: "generic_counter",
      label: "Softwaremarker",
      ariaLabelName: "Softwaremarker",
      counterType: "software",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.rip, {
      id: "rip",
      displayKind: "generic_counter",
      label: "RIP",
      ariaLabelName: "RIP-Marker",
      counterType: "rip",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.strain, {
      id: "strain",
      displayKind: "generic_counter",
      label: "Verschleißmarker",
      ariaLabelName: "Verschleißmarker",
      counterType: "strain",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.hack, {
      id: "hack",
      displayKind: "generic_counter",
      label: "Hackmarker",
      ariaLabelName: "Hackmarker",
      counterType: "hack",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.breaker_strength_bonus, {
      id: "breaker_strength_bonus",
      displayKind: "generic_counter",
      label: "+1-Stärkemarker",
      ariaLabelName: "+1-Stärkemarker",
      counterType: "breaker_strength_bonus",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(counters.breaker_strength_penalty, {
      id: "breaker_strength_penalty",
      displayKind: "generic_counter",
      label: "−1-Stärkemarker",
      ariaLabelName: "−1-Stärkemarker",
      counterType: "breaker_strength_penalty",
      usageHint: "status_marker",
    }),
    ...singleCounterDisplay(instance.counters?.mark, markCounterDisplay),
  ];
}

function corpProjectedVirusCounterKind(
  definition: CardDefinition,
): string | undefined {
  const virusCounter = cardImplementationForDefinitionId(
    definition.id,
  )?.virusCounter;
  if (
    virusCounter?.addOnSuccessfulRun?.counterScope.kind === "shared_corp_pool"
  )
    return virusCounter.counterKind;
  return undefined;
}

function badPublicityCounterDisplays(
  state: GameState,
): VisibleCard["counterDisplays"] {
  const amount = Math.max(0, Math.floor(state.corp.badPublicity));
  if (amount <= 0) return undefined;
  return [
    {
      id: "bad_publicity",
      amount,
      displayKind: "bad_publicity",
      label: "Bad Publicity",
      ariaLabel: `${amount} Bad Publicity`,
      counterType: "bad_publicity",
      usageHint: "status_marker",
    },
  ];
}

export function poxCounterDisplaysForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCard["counterDisplays"] {
  const amount = poxCountersForServer(state, serverId);
  if (amount <= 0) return undefined;
  return [
    {
      id: "pox",
      amount,
      displayKind: "virus",
      label: "Pox-Counter",
      ariaLabel: `${amount} Pox-Counter auf diesem Server`,
      counterType: "virus",
      usageHint: "status_marker",
    },
  ];
}

export function agendaCostCounterDisplaysForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCard["counterDisplays"] {
  const amount = Math.max(
    0,
    Math.floor(state.serverAgendaCostCountersByServer?.[serverId] ?? 0),
  );
  if (amount <= 0) return undefined;
  return [
    {
      id: "agenda_cost_virus",
      amount,
      displayKind: "virus",
      label: "Agenda-Kosten-Counter",
      ariaLabel: `${amount} Agenda-Kosten-Counter auf diesem Server`,
      counterType: "virus",
      usageHint: "status_marker",
    },
  ];
}

export function runDestinationLockCounterDisplaysForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCard["counterDisplays"] {
  const lock = state.runnerRunDestinationLock;
  if (lock?.serverId !== serverId) return undefined;
  return [
    {
      id: lock.counterType,
      amount: 1,
      displayKind: "generic_counter",
      label: "Jar counter",
      ariaLabel: "1 Jar counter on this fort",
      counterType: lock.counterType,
      usageHint: "status_marker",
    },
  ];
}

export function spyCounterDisplaysForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCard["counterDisplays"] {
  const amount = spyCountersForServer(state, serverId);
  if (amount <= 0) return undefined;
  return [
    {
      id: "spy",
      amount,
      displayKind: "generic_counter",
      label: "Spy-Counter",
      ariaLabel: `${amount} Spy-Counter auf diesem Server`,
      counterType: "spy",
      usageHint: "status_marker",
    },
  ];
}

export function purgeableRunnerVirusCounterDisplaysForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCard["counterDisplays"] {
  return purgeableRunnerVirusCounterDisplaysForBucket(
    state.purgeableRunnerVirusCounters?.servers?.[serverId],
    `server_${serverId}`,
  );
}

function purgeableRunnerVirusCounterDisplaysForBucket(
  bucket: PurgeableRunnerVirusCounterBucket | undefined,
  scopeId: string,
): VisibleCard["counterDisplays"] {
  if (!bucket) return undefined;
  const displays = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.flatMap(
    (counterType) => {
      const amount = Math.max(0, Math.floor(Number(bucket[counterType] ?? 0)));
      if (amount <= 0) return [];
      const label = purgeableRunnerVirusCounterLabel(counterType);
      return [
        {
          id: `runner_virus_${scopeId}_${counterType}`,
          amount,
          displayKind: "virus" as const,
          label,
          ariaLabel: `${amount} ${label}`,
          counterType,
          usageHint: "status_marker" as const,
        },
      ];
    },
  );
  return displays.length > 0 ? displays : undefined;
}

function purgeableRunnerVirusCounterLabel(
  counterType: PurgeableRunnerVirusCounterType,
): string {
  const cardSpecLabels = [
    ...new Set(
      CARD_IMPLEMENTATIONS.flatMap((implementation) => {
        const virusCounter = implementation.virusCounter;
        return virusCounter?.counterKind === counterType &&
          virusCounter.publicLabel
          ? [virusCounter.publicLabel]
          : [];
      }),
    ),
  ];
  if (cardSpecLabels.length > 1)
    throw new Error("Virus-Counter-Pool hat widersprüchliche CardSpec-Labels.");
  if (cardSpecLabels[0]) return cardSpecLabels[0];
  switch (counterType) {
    case "cascade":
      return "Cascade-Counter";
    case "socket_archives":
      return "Socket-Counter Archives";
    case "socket_hq":
      return "Socket-Counter HQ";
    case "socket_rd":
      return "Socket-Counter R&D";
    default:
      return `${counterType[0]?.toUpperCase() ?? ""}${counterType.slice(1)}-Counter`;
  }
}

function singleCounterDisplay(
  rawAmount: number | undefined,
  display: {
    id: string;
    displayKind: NonNullable<
      VisibleCard["counterDisplays"]
    >[number]["displayKind"];
    label: string;
    ariaLabelName: string;
    counterType: CounterType;
    usageHint: NonNullable<
      NonNullable<VisibleCard["counterDisplays"]>[number]["usageHint"]
    >;
  },
): NonNullable<VisibleCard["counterDisplays"]> {
  const amount = Math.max(0, Math.floor(rawAmount ?? 0));
  if (amount <= 0) return [];
  return [
    {
      id: display.id,
      amount,
      displayKind: display.displayKind,
      label: display.label,
      ariaLabel: `${amount} ${display.ariaLabelName}`,
      counterType: display.counterType,
      usageHint: display.usageHint,
    },
  ];
}

function breakerStrengthPenaltyCounterAmount(instance: CardInstance): number {
  return Math.max(
    0,
    Math.floor(instance.counters?.breaker_strength_penalty ?? 0),
  );
}

export function visibleRunnerRigCardForViewer(
  state: GameState,
  id: CardInstanceId,
  viewer: Side,
): VisibleCard {
  if (viewer !== "corp" || !isConcealedRunnerResource(state, id))
    return {
      ...visibleKnownCardWithReferenceViewer(state, id, viewer),
      ...(state.cardInstances[id]?.orderedHostedProgramIds?.length
        ? {
            orderedHostedPrograms: state.cardInstances[
              id
            ]!.orderedHostedProgramIds!.map((cardId, index) => {
              const definition = definitionFor(state, cardId);
              return {
                instanceId: cardId,
                definitionId: definition.id,
                title: definition.title,
                inPlay: index === 0,
              };
            }),
          }
        : {}),
    };
  const instance = mustInstance(state.cardInstances, id);
  return {
    instanceId: hiddenRunnerResourceSlotId(state, id),
    known: false,
    concealed: true,
    hiddenRunnerResource: true,
    type: "resource",
    subtypes: ["hidden_runner_resource"],
    rezzed: false,
    owner: instance.owner,
    controller: instance.controller,
  };
}

function visibleKnownCardForReference(
  state: GameState,
  id: CardInstanceId,
  viewer: Side | "own",
): VisibleCard {
  const instance = mustInstance(state.cardInstances, id);
  if (viewer === "own") return visibleOwnCard(state, id);
  if (instance.zone.side === "corp") {
    return visibleCorpCard(
      state,
      id,
      viewer,
      instance.zone.zone === "serverIce" ? "ice" : "root",
    );
  }
  if (instance.zone.side === "runner") {
    return visibleRunnerRigCardForViewer(state, id, viewer);
  }
  return visibleSpecialZoneCard(state, id, viewer);
}

function visibleCardReferenceLabel(
  state: GameState,
  id: CardInstanceId,
  viewer: Side | "own",
): string {
  const visible = visibleKnownCardForReference(state, id, viewer);
  if (visible.known && visible.title) return visible.title;
  const instance = state.cardInstances[id];
  if (!instance) return "unbekannte Karte";
  if (instance.zone.side === "corp") {
    if (instance.zone.zone === "serverIce")
      return corpIcePositionLabel(state, id, instance.zone.serverId);
    if (instance.zone.zone === "serverRoot")
      return `Karte in ${serverChoiceDisplayLabel(state, instance.zone.serverId)}`;
    if (instance.zone.zone === "hq") return "Karte in HQ";
    if (instance.zone.zone === "rd") return "Karte in F&E";
    if (instance.zone.zone === "archives") return "Karte im Archiv";
  }
  if (instance.zone.side === "runner") {
    if (instance.zone.zone === "rig") return "installierte Runner-Karte";
    if (instance.zone.zone === "grip") return "Karte auf der Hand";
    if (instance.zone.zone === "stack") return "Karte im Stack";
    if (instance.zone.zone === "heap") return "Karte in der Ablage";
  }
  return "verdeckte Karte";
}

function corpIcePositionLabel(
  state: GameState,
  id: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
): string {
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const position = server ? server.ice.indexOf(id) + 1 : 0;
  const positionSuffix = position > 0 ? ` Position ${position}` : "";
  return `ICE auf ${serverChoiceDisplayLabel(state, serverId)}${positionSuffix}`;
}

function corpViewerCanSeeCorpCard(
  state: GameState,
  id: CardInstanceId,
  instance: CardInstance,
): boolean {
  if (state.corp.hq.includes(id)) return true;
  if (state.corp.archives.includes(id)) return true;
  if (state.corp.scoreArea.includes(id)) return true;
  if (instance.zone.side !== "corp") return false;
  return (
    instance.zone.zone === "serverIce" || instance.zone.zone === "serverRoot"
  );
}

function runnerAccessedInstalledRootDuringCurrentBreach(
  state: GameState,
  id: CardInstanceId,
  instance: CardInstance,
): boolean {
  if (instance.zone.side !== "corp" || instance.zone.zone !== "serverRoot")
    return false;
  return (
    state.run?.breach?.queue.some(
      (entry) => entry.cardInstanceId === id && entry.status !== "pending",
    ) ?? false
  );
}

export function visibleCorpCard(
  state: GameState,
  id: CardInstanceId,
  viewer: Side,
  area: "ice" | "root",
  includeRunnerRootObservations = false,
): VisibleCard {
  const instance = mustInstance(state.cardInstances, id);
  const accessed = state.run?.accessedCardId === id;
  const serverId =
    instance.zone.side === "corp" &&
    (instance.zone.zone === "serverIce" || instance.zone.zone === "serverRoot")
      ? instance.zone.serverId
      : undefined;
  const exposedBySpyCounter = serverId
    ? persistentFortCounterExposureActive(state, serverId)
    : false;
  const viewedApproachedIce =
    viewer === "runner" && state.run?.approachIceExposeViewingIceId === id;
  const viewedInstalledExposeCard =
    viewer === "runner" &&
    pendingInstalledCorpExposeReviewCardIds(state).has(id);
  const rememberedInstalledExposure =
    viewer === "runner" && runnerRemembersInstalledExposure(state, id, area);
  const accessedInstalledRootDuringBreach =
    viewer === "runner" &&
    runnerAccessedInstalledRootDuringCurrentBreach(state, id, instance);
  const rememberedInstalledRootAccess =
    includeRunnerRootObservations &&
    viewer === "runner" &&
    area === "root" &&
    !instance.faceup &&
    !accessedInstalledRootDuringBreach &&
    !rememberedInstalledExposure &&
    runnerRemembersInstalledRootAccess(state, id);
  const privateRunnerRdAccess =
    viewer === "corp" &&
    accessed &&
    state.run?.attackedServerId === "rd" &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "rd";
  const temporaryTurnRezLocked = area === "ice" && isTurnDerezLocked(state, id);
  const visible =
    (viewer === "corp" && corpViewerCanSeeCorpCard(state, id, instance)) ||
    (!privateRunnerRdAccess &&
      (instance.faceup ||
        instance.rezzed ||
        instance.publiclyKnownInstallation ||
        temporaryTurnRezLocked ||
        exposedBySpyCounter)) ||
    (viewer === "runner" && accessed) ||
    accessedInstalledRootDuringBreach ||
    viewedApproachedIce ||
    viewedInstalledExposeCard ||
    rememberedInstalledExposure ||
    rememberedInstalledRootAccess ||
    state.corp.scoreArea.includes(id) ||
    (state.corp.archives.includes(id) && instance.faceup);
  if (!visible) {
    return {
      instanceId: hiddenVisibleCardId(state, id),
      known: false,
      ...(instance.maintenance ? { maintenance: true as const } : {}),
      rezzed: false,
      advancementCounters: area === "root" ? instance.advancementCounters : 0,
      ...(area === "root"
        ? counterDisplaysField(counterDisplaysForHiddenCorpRootCard(instance))
        : area === "ice" && (instance.counters?.bug ?? 0) > 0
          ? {
              counters: { bug: instance.counters!.bug! },
              ...counterDisplaysField(bugCounterDisplays(instance)),
            }
          : {}),
    };
  }
  const visibleCard = visibleOwnCard(state, id);
  const definition = definitionFor(state, id);
  const publiclyExposedInRoot =
    area === "root" &&
    isRemoteServerId(serverId) &&
    !instance.rezzed &&
    (instance.faceup || exposedBySpyCounter);
  const licenseAgendaBonus =
    viewer === "runner" && definition.type === "agenda"
      ? runnerAgendaSubtypeBonus(state, definition)
      : undefined;
  const printedRequirement = definition.advancementRequirement;
  const effectiveRequirement = visibleCard.advancementRequirement;
  const agendaDifficultyModifier =
    area === "root" &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "serverRoot" &&
    isRemoteServerId(serverId) &&
    definition.type === "agenda" &&
    printedRequirement !== undefined &&
    effectiveRequirement !== undefined
      ? effectiveRequirement - printedRequirement
      : 0;
  return {
    ...visibleCard,
    ...(temporaryTurnRezLocked
      ? { temporaryTurnRezLocked: true as const }
      : {}),

    ...(() => {
      const q = viewer === "corp" ? corpStartIncomeQuote(state, id) : undefined;
      return q ? { corpStartIncomeQuote: q } : {};
    })(),
    ...(publiclyExposedInRoot ? { publiclyExposedInRoot } : {}),
    ...(licenseAgendaBonus
      ? { runnerAgendaSubtypeStealBonus: licenseAgendaBonus.amount }
      : {}),
    ...(agendaDifficultyModifier !== 0 ? { agendaDifficultyModifier } : {}),
    ...visibleAgendaStealCostQuote(state, id, definition, instance, viewer),
  };
}

function pendingInstalledCorpExposeReviewCardIds(
  state: GameState,
): Set<CardInstanceId> {
  const source = state.pendingChoice?.source ?? "";
  if (source.startsWith("p3_36.expose_installed_card_review:")) {
    const targetCardId = source.split(":")[1];
    return new Set(
      targetCardId && state.cardInstances[targetCardId]
        ? [targetCardId as CardInstanceId]
        : [],
    );
  }
  if (source.startsWith("p3_36.expose_installed_cards_review:")) {
    const targetCardIds = source.split(":")[1] ?? "";
    return new Set(
      targetCardIds
        .split("|")
        .filter((cardId) => state.cardInstances[cardId])
        .map((cardId) => cardId as CardInstanceId),
    );
  }
  return new Set();
}

export function visibleCorpArchives(
  state: GameState,
  viewer: Side,
): VisibleCard[] {
  return state.corp.archives
    .filter(
      (id) => viewer === "corp" || mustInstance(state.cardInstances, id).faceup,
    )
    .map((id) => visibleCorpCard(state, id, viewer, "root"));
}

export function visibleSpecialZones(
  state: GameState,
  viewer: Side,
): NonNullable<PlayerView["specialZones"]> {
  const zones = state.specialZones ?? { setAside: [], removedFromGame: [] };
  const setAside = zones.setAside.filter(
    (id) => !state.cardInstances[id]?.inactiveOrderedProgramHost,
  );
  return {
    setAside: setAside.map((id) => visibleSpecialZoneCard(state, id, viewer)),
    removedFromGame: zones.removedFromGame.map((id) =>
      visibleSpecialZoneCard(state, id, viewer),
    ),
    setAsideCount: setAside.length,
    removedFromGameCount: zones.removedFromGame.length,
  };
}

function visibleSpecialZoneCard(
  state: GameState,
  id: CardInstanceId,
  viewer: Side,
): VisibleCard {
  const instance = mustInstance(state.cardInstances, id);
  if (instance.zone.side !== "special") return visibleOwnCard(state, id);
  if (canSeeSpecialZoneCard(instance, viewer)) {
    if (instance.corpHostedArchivesIce && instance.hostedOn && viewer === "runner") {
      const shown = visibleOwnCardForViewer(state, id, viewer);
      const host = visibleCorpCard(state, instance.hostedOn, viewer, "ice");
      return { ...shown, hostedOn: host.instanceId };
    }
    return visibleOwnCard(state, id);
  }
  return {
    instanceId: hiddenVisibleCardId(state, id),
    known: false,
    // Association with a public scored agenda is already shown at storage;
    // it does not disclose the face-down Operation's instance or definition.
    ...(instance.scoredAgendaHostedOperation && instance.hostedOn
      ? { hostedOn: instance.hostedOn }
      : {}),
  };
}

function canSeeSpecialZoneCard(instance: CardInstance, viewer: Side): boolean {
  if (instance.zone.side !== "special") return true;
  if (instance.zone.visibility === "public") return true;
  if (instance.zone.visibility === "side_private")
    return viewer === (instance.zone.visibilitySide ?? instance.owner);
  return false;
}

export function agendaPoints(state: GameState, side: Side): number {
  const ids = side === "corp" ? state.corp.scoreArea : state.runner.scoreArea;
  const scoredPoints = ids.reduce(
    (sum, id) => sum + agendaPointsForScoredCard(state, id),
    0,
  );
  return side === "corp"
    ? scoredPoints + Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0))
    : scoredPoints +
        Math.max(0, Math.floor(state.runnerBonusAgendaPoints ?? 0));
}

function agendaPointsForScoredCard(
  state: GameState,
  cardId: CardInstanceId,
): number {
  const definition = definitionFor(state, cardId);
  const basePoints = definition.agendaPoints ?? 0;
  const bonusPoints = cardCounter(state, cardId, "agenda");
  const spentPoints = Math.max(
    0,
    Math.floor(state.cardInstances[cardId]?.agendaPointsSpent ?? 0),
  );
  return Math.max(0, basePoints + bonusPoints - spentPoints);
}

function cloneCounters(
  counters: Partial<Record<CounterType, number>>,
): Partial<Record<CounterType, number>> {
  return Object.fromEntries(
    Object.entries(counters).filter(
      ([, amount]) => typeof amount === "number" && amount > 0,
    ),
  ) as Partial<Record<CounterType, number>>;
}

function cardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
): number {
  return mustInstance(state.cardInstances, cardId).counters?.[counterType] ?? 0;
}

export { serverDifficultyIncreaseFromRunCounters } from "../../ability-engine/effective-values";

function hostedProgramStrengthModifier(
  state: GameState,
  cardId: CardInstanceId,
): number {
  const instance = state.cardInstances[cardId];
  if (!instance?.hostedOn) return 0;
  const definition = definitionFor(state, cardId);
  if (
    definition.type !== "program" ||
    !cardHasSubtype(definition, "icebreaker")
  )
    return 0;
  const hostDefinition = definitionFor(state, instance.hostedOn);
  const modifiers =
    cardImplementationForDefinitionId(hostDefinition.id)
      ?.hostedProgramModifiers ?? [];
  return modifiers.reduce((sum, modifier) => {
    if (
      modifier.appliesTo !== "hosted_icebreakers" ||
      modifier.kind !== "icebreaker_strength"
    )
      return sum;
    const amount = Math.max(0, Math.floor(modifier.amount));
    return sum + (modifier.operation === "reduce" ? -amount : amount);
  }, 0);
}

/** Current public modifiers evaluated for an encounter, without running lifecycle effects. */
export function visibleIceEncounterStrength(
  state: GameState,
  iceId: CardInstanceId,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  return iceStrengthFor(state, iceId, true, 0, prospectiveRunEffect);
}

/** A conditional encounter contribution uses the same pre-clamp strength sum.
 * It creates neither a run nor a persistent strength modifier. */
export function visibleConditionalEncounterIceStrength(
  state: GameState,
  iceId: CardInstanceId,
  additionalStrength: number,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  if (!Number.isSafeInteger(additionalStrength) || additionalStrength < 0)
    throw new Error("Invalid conditional encounter strength contribution.");
  return iceStrengthFor(
    state,
    iceId,
    true,
    additionalStrength,
    prospectiveRunEffect,
  );
}

function iceStrengthFor(
  state: GameState,
  iceId: CardInstanceId,
  assumeEncounter = false,
  additionalEncounterStrength = 0,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  if (!assumeEncounter && !additionalEncounterStrength && !prospectiveRunEffect)
    return currentEffectiveIceStrength(state, iceId);
  const definition = definitionFor(state, iceId);
  const instance = mustInstance(state.cardInstances, iceId);
  const runEncounterBonus =
    state.run &&
    (state.run.encounteredIceId === iceId ||
      (assumeEncounter &&
        state.run?.attackedServerId ===
          corpServerIdForInstalledCard(state, iceId)))
      ? Math.max(0, Math.floor(state.run.futureEncounterIceStrengthBonus ?? 0))
      : 0;
  const pattelsReduction = runnerIceStrengthReductionsIgnored(state, iceId)
    ? 0
    : cardCounter(state, iceId, "pattel");
  const baseStrength =
    instance.variableIceState?.family === "x_strength" &&
    typeof instance.variableIceState.strength === "number"
      ? instance.variableIceState.strength
      : definition.strengthModel.kind === "fixed"
        ? definition.strengthModel.value
        : 0;
  const total =
    baseStrength +
    filterIceStrengthIncrease(state, iceId, instance.strengthModifier) +
    iceStrengthBonusFor(state, iceId, assumeEncounter, prospectiveRunEffect) +
    filterIceStrengthIncrease(
      state,
      iceId,
      relativeIceStrengthBonusFor(state, iceId),
    ) +
    filterIceStrengthIncrease(state, iceId, additionalEncounterStrength) +
    filterIceStrengthIncrease(state, iceId, runEncounterBonus) -
    pattelsReduction;
  return applyIceCounterStrengthMinimum(state, iceId, total);
}

function visibleStrengthModifierForKnownCard(
  state: GameState,
  cardId: CardInstanceId,
  definition: ResolvedCardDefinition,
  visibleStrength: number,
): number | undefined {
  const instance = mustInstance(state.cardInstances, cardId);
  const baseStrength =
    definition.type === "ice" &&
    instance.variableIceState?.family === "x_strength" &&
    typeof instance.variableIceState.strength === "number"
      ? instance.variableIceState.strength
      : definition.strengthModel.kind === "fixed"
        ? definition.strengthModel.value
        : undefined;
  if (baseStrength === undefined) return undefined;
  const modifier = Math.floor(visibleStrength - baseStrength);
  return modifier > 0 ? modifier : undefined;
}

function iceStrengthBonusFor(
  state: GameState,
  iceId: CardInstanceId,
  assumeEncounter = false,
  prospectiveRunEffect?: RunEncounterStrengthEffect,
): number {
  const iceServerId = corpServerIdForInstalledCard(state, iceId);
  let bonus = filterIceStrengthIncrease(
    state,
    iceId,
    scoredFortIceStrengthBonus(state, iceServerId),
  );
  bonus += iceStrengthModifierBonusFor(
    state,
    iceId,
    assumeEncounter ? iceId : state.run?.encounteredIceId,
    prospectiveRunEffect,
  );
  bonus += filterIceStrengthIncrease(
    state,
    iceId,
    cardCounter(state, iceId, "mark"),
  );
  return bonus;
}

function poxCountersForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): number {
  return Math.max(0, Math.floor(state.poxCountersByServer?.[serverId] ?? 0));
}

function spyCountersForServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): number {
  return Math.max(0, Math.floor(state.spyCountersByServer?.[serverId] ?? 0));
}

function cardHasSubtype(definition: CardDefinition, subtype: string): boolean {
  return definition.subtypes?.includes(subtype) ?? false;
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function stableSubtypeList(subtypes: readonly string[]): string[] {
  return [
    ...new Set(subtypes.map((subtype) => normalizeSubtypeLabel(subtype))),
  ].sort();
}

function icebreakerSubtypeLabel(subtype: string): string {
  switch (normalizeSubtypeLabel(subtype)) {
    case "code_gate":
      return "Code Gate";
    case "sentry":
      return "Sentry";
    case "wall":
      return "Wall";
    case "black_ops":
      return "Black Ops";
    case "gray_ops":
      return "Gray Ops";
    case "research":
      return "Research";
    default:
      return subtype;
  }
}

function effectiveSubtypesForCard(
  state: GameState,
  cardId: CardInstanceId,
  definition = definitionFor(state, cardId),
): string[] {
  const copied = copiedEncounterIceSubtypes(state, cardId);
  if (copied) return copied;
  return stableSubtypeList(
    projectedIceSubtypeSet(definition, state.cardInstances[cardId]),
  );
}

function alternateIceSubtypeIsActive(instance: CardInstance): boolean {
  return (
    instance.rezzed &&
    instance.variableIceState?.family === "alternate_subtype" &&
    instance.variableIceState.value === 1
  );
}

export function definitionFor(
  state: GameState,
  id: CardInstanceId,
): ResolvedCardDefinition {
  const instance = mustInstance(state.cardInstances, id);
  const definition = effectiveDefinitionFor(state, id);
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}

function mustInstance(
  source: Record<CardInstanceId, CardInstance>,
  id: CardInstanceId,
): CardInstance {
  const instance = source[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  return instance;
}
