import { assertRunnerGripReturnTarget, runnerGripReturnZone } from "../mechanics/runner-grip-return";
import { restrictedInstallPaidWindow } from "../mechanics/restricted-install-paid-window";
import { concealedRunnerResourceExposureTarget } from "../mechanics/concealed-runner-resource-exposure";
import {
  activatedTagRemovalMaximum,
  selectedTagRemovalAmount,
} from "./card-implementation-tag-selection";
import {
  selectedHostedCreditEffect,
  selectedHostedCreditAmount,
} from "@netgrid/cards/engine";
import {
  advancementSourceContext,
  quoteAdvancementDistribution,
} from "../mechanics/advancement-distribution";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import {
  preparedIceEncounterEffect,
  boundInstalledIceTarget,
} from "./prepared-ice-encounters";
import {
  canPayActivatedCardImplementationCosts,
  validateActivatedAbilityCosts,
} from "./card-implementation-runtime-activated-costs";
import {
  copySameFortIceSubroutineEffect,
  doubleChosenIceStrengthEffect,
  currentEncounterIceStrengthEffect,
  exposeInstalledCardEffect,
  boundExposeIceTarget,
  ownRezzedIceTargetIds,
  rezzedInstalledIceTargetIds,
  sameFortSubroutineTargetForLegalAction,
  transferHostedCreditsEffect,
  transferHostedCreditsMaximum,
  trashOwnRezzedIceForCreditsEffect,
} from "./card-implementation-runtime-activated-targets";
import { assertActivatedCardImplementationAbilityCanResolve } from "./card-implementation-runtime-legality";
import { cardImplementationConditionMet } from "./card-implementation-runtime-shared";
import {
  activatedAbilityAtTiming,
  additionalTimingCondition,
  type ActivatedCardAbilityImplementation,
} from "./definition-types";
import {
  activatedAbilityBindingForLegalAction,
  assertAbilityRefMatchesActivatedBinding,
  type ActivatedAbilityBinding,
} from "./card-capability-binding";
import { validateEncounterIceStrengthAction } from "./encounter-ice-strength";
import {
  iceCounterRemovalEffect,
  validateIceCounterRemoval,
} from "./installed-ice-counters";
import {
  bindPrepaidRunQuote,
  currentPrepaidRunRoutes,
} from "./prepaid-run-profile";

import { quoteInstalledCardActivationCost } from "./activated-installed-card-cost";

export type ActivatedAbilityLegalActionMatch = {
  cardId: CardInstanceId;
  definition: CardDefinition;
  binding: ActivatedAbilityBinding;
  ability: ActivatedCardAbilityImplementation;
};

export function corpActivatedCardImplementationSourceIsAvailable(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): boolean {
  if (definition.type === "agenda")
    return state.corp.scoreArea.includes(cardId);
  return deps.rezzedCorpRootCardIds(state).includes(cardId);
}

export function activatedAbilityForLegalAction(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
): ActivatedAbilityLegalActionMatch | undefined {
  if (legalAction.payload?.cardImplementationAbility !== "activated")
    return undefined;
  const cardId = legalAction.payload.cardId;
  if (typeof cardId !== "string" || !state.cardInstances[cardId])
    throw new Error(
      "Die aktivierte Kartenfaehigkeit hat keine gueltige Quelle.",
    );
  if (legalAction.source !== cardId)
    throw new Error(
      "Die aktivierte Kartenfaehigkeit widerspricht ihrer Action-Quelle.",
    );
  const definition = deps.definitionFor(state, cardId);
  const binding = activatedAbilityBindingForLegalAction(
    definition,
    legalAction,
  );
  assertAbilityRefMatchesActivatedBinding(legalAction, cardId, binding);
  return { cardId, definition, ability: binding.ability, binding };
}

export function validateActivatedCardImplementationAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  match: ActivatedAbilityLegalActionMatch,
): void {
  const { cardId } = match;
  if (state.cardInstances[cardId]?.maintenance)
    throw new Error("Die Karte ist in Wartung.");
  const requestedTiming = legalAction.payload?.cardImplementationAbilityTiming;
  if (typeof requestedTiming !== "string")
    throw new Error("Der aktivierten Kartenfähigkeit fehlt ihr Timing.");
  const ability = activatedAbilityAtTiming(
    match.ability,
    requestedTiming as ActivatedCardAbilityImplementation["timing"],
  );
  if (!ability)
    throw new Error("Die aktivierte Kartenfähigkeit passt nicht zum Profil.");
  const timingCondition = additionalTimingCondition(
    match.ability,
    requestedTiming as ActivatedCardAbilityImplementation["timing"],
  );
  const validateChosenIceStrengthTarget = (): void => {
    const doubleIceStrengthEffect = doubleChosenIceStrengthEffect(ability);
    if (!doubleIceStrengthEffect) return;
    const targetCardId = String(legalAction.payload?.targetCardId ?? "");
    if (
      !rezzedInstalledIceTargetIds(state).includes(
        targetCardId as CardInstanceId,
      )
    )
      throw new Error("Das ICE-Staerkeziel ist nicht mehr gueltig.");
  };
  if (
    deps.mustInstance(state.cardInstances, cardId).controller !==
    legalAction.side
  )
    throw new Error(
      "Diese aktivierte Kartenfaehigkeit gehoert der anderen Seite.",
    );
  const distribution = ability.effects.find(
    (effect) => effect.kind === "distribute_advancement_counters",
  );
  if (distribution?.kind === "distribute_advancement_counters") {
    const paid = quoteInstalledCardActivationCost(
      deps,
      state,
      cardId,
      ability,
      legalAction,
    );
    if (
      JSON.stringify(paid) !==
      JSON.stringify(legalAction.corpInstalledCardCostQuote)
    )
      throw Error("installed_card_sacrifice_quote_binding_invalid");
    const quote = paid
      ? {
          targetIds: paid.targets.map((t) => t.cardId),
          placements: paid.targets,
        }
      : quoteAdvancementDistribution(
          state,
          distribution,
          advancementSourceContext(state, cardId),
        );
    if (
      !quote.placements.length ||
      legalAction.payload?.advancementCounterEligibleTargetIds !==
        quote.targetIds.join(",")
    )
      throw Error("advancement_distribution_target_binding_invalid");
  }

  validateActivatedAbilityCosts(ability, legalAction);
  const counterRemoval = iceCounterRemovalEffect(ability);
  if (counterRemoval)
    validateIceCounterRemoval(state, cardId, legalAction, counterRemoval);
  if (
    ability.effects.some(
      (effect) => effect.kind === "install_corp_root_from_faceup_archives",
    )
  )
    deps.validateCorpArchivesRootInstall(state, legalAction);
  if (
    timingCondition !== undefined &&
    !cardImplementationConditionMet(deps, state, timingCondition, cardId)
  )
    throw new Error(
      "Die zusätzliche Timing-Bedingung der Kartenfähigkeit ist nicht erfüllt.",
    );
  const tagLimit = activatedTagRemovalMaximum(ability);
  if (tagLimit !== undefined) {
    const amount = selectedTagRemovalAmount(
      state,
      legalAction.payload,
      tagLimit,
    );
    if (legalAction.executionParameters?.removeTagAmount !== amount)
      throw Object.assign(
        new Error("Ungültige Mengenbindung der Tag-Entfernung."),
        {
          code: "TAG_SELECTION_INVALID",
          owner: "validateActivatedCardImplementationAbility",
        },
      );
  }
  const selectedTake = selectedHostedCreditEffect(ability);
  if (selectedTake) {
    const amount = selectedHostedCreditAmount(
      selectedTake,
      deps.cardCounter(state, cardId, "bit"),
      legalAction.payload?.hostedCreditTakeAmount,
    );
    if (
      legalAction.payload?.hostedCreditTakeAmount !== amount ||
      legalAction.payload?.gainCreditsAmount !== amount ||
      legalAction.payload?.hostedCreditTakeMode !== selectedTake.mode
    )
      throw Error("selected_hosted_credit_action_binding_invalid");
  }
  const transferEffect = transferHostedCreditsEffect(ability);
  if (transferEffect) {
    const amount = Number(legalAction.payload?.xValue);
    const maximum = transferHostedCreditsMaximum(deps, state, cardId, ability);
    if (
      !Number.isInteger(amount) ||
      amount < transferEffect.amount.min ||
      amount > maximum ||
      legalAction.payload?.hostedCreditTransferDirection !==
        transferEffect.direction ||
      legalAction.payload?.hostedCreditTransferAmount !== amount
    )
      throw new Error(
        "Die Anzahl der zu transferierenden Bits ist nicht mehr gültig.",
      );
  }
  if (
    !canPayActivatedCardImplementationCosts(
      state,
      legalAction.side,
      cardId,
      ability,
    )
  )
    throw new Error(
      "Die aktivierte Kartenfaehigkeit kann nicht bezahlt werden.",
    );
  if (ability.timing === "runner_main") {
    if (legalAction.side !== "runner")
      throw new Error(
        "Nur der Runner darf diese aktivierte Kartenfaehigkeit nutzen.",
      );
    if (state.phase !== "runner_action_phase" || state.activeSide !== "runner")
      throw new Error(
        "Diese aktivierte Kartenfaehigkeit ist nur in der Runner-Aktionsphase nutzbar.",
      );
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error(
        "Die aktivierte Runner-Kartenfaehigkeit ist nicht installiert.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    const gripReturnZone = runnerGripReturnZone(ability.effects.length === 1 ? ability.effects[0]?.kind : undefined);
    if (gripReturnZone) assertRunnerGripReturnTarget(state, legalAction, cardId, match.definition.id, gripReturnZone,
      gripReturnZone === "heap" ? deps.topTrashToGripTargetId(state) : deps.topHostedProgramToGripTargetId(state, cardId));
    const routes = currentPrepaidRunRoutes(deps, state, cardId, ability);
    if (routes !== undefined) {
      const route = routes.find(
        (r) => r.targetServerId === legalAction.payload?.serverId,
      );
      if (
        !route ||
        JSON.stringify(legalAction.runnerPrepaidRunQuote) !==
          JSON.stringify(bindPrepaidRunQuote(legalAction, route))
      )
        throw Error("prepaid_run_route_binding_invalid");
    }
    const preparation = preparedIceEncounterEffect(ability);
    if (preparation) {
      boundInstalledIceTarget(state, legalAction);
      if (
        legalAction.payload?.preparedIceEncounterAmount !==
          preparation.amount ||
        legalAction.payload?.preparedIceEncounterExpose !==
          preparation.exposeUnrezzed
      )
        throw Error("prepared_ice_effect_parameter_binding_invalid");
    }
    const exposeEffect = exposeInstalledCardEffect(ability);
    if (exposeEffect) {
      if (exposeEffect.cardType === "ice")
        boundExposeIceTarget(state, legalAction);
      const targetCardId = String(
        legalAction.payload?.cardImplementationExposeTargetId ?? "",
      );
      if (
        targetCardId &&
        !deps
          .exposeInstalledCorpCardTargets(state, exposeEffect.scope)
          .includes(targetCardId)
      )
        throw new Error("Die zu exposende Korp-Karte ist nicht mehr gueltig.");
    }
    return;
  }
  if (ability.timing === "runner_paid") {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf diese Paid-Faehigkeit nutzen.");
    if (
      state.activeSide !== "runner" ||
      (state.phase !== "runner_action_phase" && state.phase !== "run" &&
       restrictedInstallPaidWindow(state)?.priority !== "runner")
    )
      throw new Error(
        "Diese Paid-Faehigkeit ist in diesem Fenster nicht nutzbar.",
      );
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error(
        "Die aktivierte Runner-Kartenfaehigkeit ist nicht installiert.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    return;
  }
  if (ability.timing === "during_run") {
    if (legalAction.side !== "runner")
      throw new Error(
        "Nur der Runner darf diese aktivierte Kartenfaehigkeit nutzen.",
      );
    if (!state.run)
      throw new Error(
        "Diese aktivierte Kartenfaehigkeit ist nur waehrend eines Runs nutzbar.",
      );
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error(
        "Die aktivierte Runner-Kartenfaehigkeit ist nicht installiert.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    validateChosenIceStrengthTarget();
    return;
  }
  if (ability.timing === "runner_cost_penalty_support") {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf Kosten-/Penalty-Support nutzen.");
    if (!state.runnerCostPenaltySupportWindow)
      throw new Error("Es ist kein Kosten-/Penalty-Support-Fenster offen.");
    if (
      legalAction.payload?.costPenaltySupportWindowId !==
        state.runnerCostPenaltySupportWindow.windowId ||
      legalAction.payload?.costPenaltySupportOriginalActionId !==
        state.runnerCostPenaltySupportWindow.originalActionId ||
      legalAction.payload?.costPenaltySupportAmountDue !==
        state.runnerCostPenaltySupportWindow.amountDue ||
      legalAction.payload?.costPenaltySupportKind !==
        state.runnerCostPenaltySupportWindow.kind
    )
      throw new Error("Das Kosten-/Penalty-Support-Fenster passt nicht mehr.");
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error(
        "Die aktivierte Runner-Kartenfaehigkeit ist nicht installiert.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    validateChosenIceStrengthTarget();
    return;
  }
  if (ability.timing === "access_start") {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf Access-Start-Faehigkeiten nutzen.");
    if (!state.run?.hiddenRunnerResourceAccessStartServerId || state.run.breach)
      throw new Error("Es ist kein Access-Start-Fenster offen.");
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error(
        "Die aktivierte Runner-Kartenfaehigkeit ist nicht installiert.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    return;
  }
  if (ability.timing === "corp_encounter") {
    if (legalAction.side !== "corp")
      throw new Error(
        "Nur die Korp darf diese Encounter-Kartenfaehigkeit nutzen.",
      );
    if (
      state.timingPoint !== "run.encounter_ice" ||
      state.run?.phase !== "encounter_ice" ||
      !state.run.encounteredIceId
    )
      throw new Error(
        "Diese Kartenfaehigkeit ist nur beim Encounter mit dieser ICE nutzbar.",
      );
    const instance = deps.mustInstance(state.cardInstances, cardId);
    if (
      !instance.rezzed ||
      (match.definition.type === "ice"
        ? state.run.encounteredIceId !== cardId
        : !deps.rezzedCorpRootCardIds(state).includes(cardId))
    )
      throw new Error(
        "Die Encounter-Kartenfähigkeit braucht die aktuelle gerezzte ICE oder eine aktive Korp-Rootquelle.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    if (currentEncounterIceStrengthEffect(ability))
      validateEncounterIceStrengthAction(
        state,
        legalAction,
        cardId,
        currentEncounterIceStrengthEffect(ability)!.target,
      );
    return;
  }
  if (ability.timing === "corp_during_run") {
    if (legalAction.side !== "corp")
      throw new Error("Nur die Korp darf diese Run-Kartenfaehigkeit nutzen.");
    if (!state.run)
      throw new Error(
        "Diese Kartenfaehigkeit ist nur waehrend eines Runs nutzbar.",
      );
    if (
      !corpActivatedCardImplementationSourceIsAvailable(
        deps,
        state,
        cardId,
        match.definition,
      )
    )
      throw new Error(
        "Die aktivierte Korp-Kartenfaehigkeit ist nicht verfuegbar.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    validateChosenIceStrengthTarget();
    return;
  }
  if (ability.timing === "corp_trace_window") {
    if (legalAction.side !== "corp")
      throw new Error("Nur die Korp darf diese Trace-Kartenfaehigkeit nutzen.");
    if (!state.trace)
      throw new Error(
        "Diese Kartenfaehigkeit ist nur waehrend eines Trace nutzbar.",
      );
    if (
      !corpActivatedCardImplementationSourceIsAvailable(
        deps,
        state,
        cardId,
        match.definition,
      )
    )
      throw new Error(
        "Die aktivierte Korp-Kartenfaehigkeit ist nicht verfuegbar.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    return;
  }
  if (ability.timing === "corp_paid") {
    if (legalAction.side !== "corp")
      throw new Error("Nur die Korp darf diese Paid-Faehigkeit nutzen.");
    if (
      state.phase !== "corp_action_phase" &&
      state.phase !== "runner_action_phase" &&
      !state.run
    )
      throw new Error(
        "Diese Paid-Faehigkeit ist in diesem Fenster nicht nutzbar.",
      );
    if (
      !corpActivatedCardImplementationSourceIsAvailable(
        deps,
        state,
        cardId,
        match.definition,
      )
    )
      throw new Error(
        "Die aktivierte Korp-Kartenfaehigkeit ist nicht verfuegbar.",
      );
    assertActivatedCardImplementationAbilityCanResolve(
      deps,
      state,
      ability,
      cardId,
    );
    return;
  }
  if (legalAction.side !== "corp")
    throw new Error(
      "Nur die Korp darf diese aktivierte Kartenfaehigkeit nutzen.",
    );
  if (state.phase !== "corp_action_phase" || state.activeSide !== "corp")
    throw new Error(
      "Diese aktivierte Kartenfaehigkeit ist nur in der Korp-Aktionsphase nutzbar.",
    );
  if (
    !(match.definition.type === "ice" &&
      ability.timing === "corp_main" &&
      iceCounterRemovalEffect(ability)?.kind === "remove_all_counters_from_source_ice" &&
      state.cardInstances[cardId]?.rezzed &&
      state.corp.servers.some(({ ice }) => ice.includes(cardId))) &&
    !corpActivatedCardImplementationSourceIsAvailable(
      deps,
      state,
      cardId,
      match.definition,
    )
  )
    throw new Error(
      "Die aktivierte Korp-Kartenfaehigkeit ist nicht verfuegbar.",
    );
  assertActivatedCardImplementationAbilityCanResolve(
    deps,
    state,
    ability,
    cardId,
  );
  validateChosenIceStrengthTarget();
  if (
    ability.effects.some(
      (effect) => effect.kind === "expose_concealed_runner_resource",
    )
  )
    concealedRunnerResourceExposureTarget(state, legalAction);
  const trashRezzedIceEffect = trashOwnRezzedIceForCreditsEffect(ability);
  if (trashRezzedIceEffect) {
    const targetCardId = String(legalAction.payload?.targetCardId ?? "");
    if (!ownRezzedIceTargetIds(state).includes(targetCardId as CardInstanceId))
      throw new Error("Das zu trashende ICE ist nicht mehr gueltig.");
  }
  const copySubroutineEffect = copySameFortIceSubroutineEffect(ability);
  if (copySubroutineEffect) {
    const target = sameFortSubroutineTargetForLegalAction(
      deps,
      state,
      cardId,
      legalAction,
    );
    if (!target) throw new Error("Die Ziel-Subroutine ist nicht mehr gueltig.");
  }
}
