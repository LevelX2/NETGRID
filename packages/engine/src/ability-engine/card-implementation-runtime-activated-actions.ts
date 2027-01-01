import { restrictedInstallPaidWindow } from "../mechanics/restricted-install-paid-window";
import { concealedRunnerResourceExposureSlots } from "../mechanics/concealed-runner-resource-exposure";
import {
  activatedRunnerIcebreakerCounterEffect,
  runnerIcebreakerCounterTargets,
  runnerIcebreakerCounterPayload,
} from "./activated-runner-icebreaker-counter";
import {
  singleVirusCounterTargets,
  singleVirusCounterTargetPayload,
} from "../mechanics/single-virus-counter-removal";
import { bindActivatedDrawQuote } from "./activated-draw-quote";
import {
  activatedTagRemovalMaximum,
  tagRemovalSelections,
} from "./card-implementation-tag-selection";
import { preparedIceEncounterEffect } from "./prepared-ice-encounters";
import {
  selectedHostedCreditEffect,
  selectedHostedCreditMaximum,
} from "@netgrid/cards/engine";
import {
  advancementSourceContext,
  quoteAdvancementDistribution,
} from "../mechanics/advancement-distribution";
import { searchToGripCardMatches } from "../mechanics/search-to-grip-filter";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import {
  activatedAbilityLegalActionCosts,
  canPayActivatedCardImplementationCosts,
  creditCostForActivatedAbility,
} from "./card-implementation-runtime-activated-costs";
import {
  activatedAbilityPayload,
  copySameFortIceSubroutineEffect,
  doubleChosenIceStrengthEffect,
  currentEncounterIceStrengthEffect,
  distributeAdvancementCountersEffect,
  exposeInstalledCardEffect,
  moveTopTrashToGripEffect,
  moveTopHostedProgramToGripEffect,
  ownRezzedIceTargetIds,
  rezzedInstalledIceTargetIds,
  sameFortSubroutineTargets,
  transferHostedCreditsEffect,
  transferHostedCreditsMaximum,
  trashOwnRezzedIceForCreditsEffect,
} from "./card-implementation-runtime-activated-targets";
import { canResolveActivatedCardImplementationAbility } from "./card-implementation-runtime-legality";
import { cardImplementationConditionMet } from "./card-implementation-runtime-shared";
import {
  activatedAbilityAtTiming,
  additionalTimingCondition,
  type ActivatedCardAbilityImplementation,
} from "./definition-types";
import {
  abilityRefForActivatedBinding,
  activatedAbilityBindingsForDefinition,
  type ActivatedAbilityBinding,
} from "./card-capability-binding";
import { currentEncounterIceStrengthTarget } from "./encounter-ice-strength";
import {
  iceCounterRemovalEffect,
  iceCounterSelections,
  iceCounterTargetPayload,
} from "./installed-ice-counters";
import {
  bindPrepaidRunQuote,
  currentPrepaidRunRoutes,
} from "./prepaid-run-profile";
import { maintenanceRepairSelections } from "../mechanics/maintenance-repair";
import {
  maintenanceRepairAbilityWithPayment,
  maintenanceRepairEffect,
  maintenanceRepairPayload,
} from "./activated-maintenance-repair";

import {
  installedCardSacrificeCost,
  installedCardSacrificeTargets,
} from "../mechanics/installed-card-sacrifice";
import { quoteInstalledCardActivationCost } from "./activated-installed-card-cost";

export function activatedCardImplementationAbilitiesForTiming(
  definition: CardDefinition,
  timing: ActivatedCardAbilityImplementation["timing"],
): readonly ActivatedAbilityBinding[] {
  return activatedAbilityBindingsForDefinition(definition).filter(
    (binding) =>
      activatedAbilityAtTiming(binding.ability, timing) !== undefined,
  );
}

/**
 * Adds LegalActions for active declarative abilities on an already-valid source.
 *
 * This is action construction only. The same source, timing, condition, cost,
 * and limit rules are checked again by resolveActivatedCardImplementationAbility
 * before any click is spent or effect mutates state.
 */
export function pushActivatedCardImplementationActions(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  actions: LegalAction[],
  side: Side,
  sourceCardId: CardInstanceId,
  definition: CardDefinition,
  options: { canStartRun?: boolean } = {},
): void {
  const timings =
    side === "corp"
      ? (["corp_main", "corp_paid"] as const)
      : restrictedInstallPaidWindow(state)
        ? (["runner_paid"] as const)
        : (["runner_main", "runner_paid"] as const);
  pushActivatedCardImplementationActionsForTiming(
    deps,
    state,
    actions,
    side,
    sourceCardId,
    definition,
    timings,
    options,
  );
}

export function pushActivatedCardImplementationActionsForTiming(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  actions: LegalAction[],
  side: Side,
  sourceCardId: CardInstanceId,
  definition: CardDefinition,
  requestedTimings:
    | ActivatedCardAbilityImplementation["timing"]
    | readonly ActivatedCardAbilityImplementation["timing"][],
  options: { canStartRun?: boolean } = {},
): void {
  if (state.cardInstances[sourceCardId]?.maintenance) return;
  if (deps.mustInstance(state.cardInstances, sourceCardId).controller !== side)
    return;
  if (state.cardInstances[sourceCardId]?.maintenance) return;
  const timings =
    typeof requestedTimings === "string"
      ? [requestedTimings]
      : requestedTimings;
  // Several open timings can authorize the same printed capability. Construct
  // that capability once, through the first timing whose conditions hold.
  for (const binding of activatedAbilityBindingsForDefinition(definition)) {
    const ability = timings
      .map((timing) => activatedAbilityAtTiming(binding.ability, timing))
      .find((candidate) => {
        if (
          !candidate ||
          !canResolveActivatedCardImplementationAbility(
            deps,
            state,
            candidate,
            sourceCardId,
          )
        )
          return false;
        const condition = additionalTimingCondition(
          binding.ability,
          candidate.timing,
        );
        return (
          condition === undefined ||
          cardImplementationConditionMet(deps, state, condition, sourceCardId)
        );
      });
    if (!ability) continue;
    const createBoundAction = (
      label: string,
      payload: Record<string, string | number | boolean>,
    ): LegalAction => {
      const abilityRef = abilityRefForActivatedBinding(sourceCardId, binding);
      const action: LegalAction = {
        ...deps.createAction(
          state,
          side,
          "activated_card_ability",
          label,
          sourceCardId,
          activatedAbilityLegalActionCosts(ability, sourceCardId),
          payload,
        ),
        ...(abilityRef ? { abilityRef } : {}),
      };
      bindActivatedDrawQuote(deps, state, action, ability);
      return action;
    };
    if (
      side === "runner" &&
      ability.effects.some((effect) => {
        if (effect.kind !== "make_run") return false;
        if (options.canStartRun === false) return true;
        const { target } = effect;
        // A run-starting capability cannot offer a fort its execution rejects.
        // Match the declared physical target, not an access replacement.
        return !state.corp.servers.some((server) => {
          const matches =
            target.kind === "central_server"
              ? target.server === server.id
              : (!target.remoteOnly || server.kind === "remote") &&
                (!target.allowedServers ||
                  target.allowedServers.some((id) => id === server.id));
          return matches && deps.canStartRunOnServer(state, server.id);
        });
      })
    )
      continue;
    if (
      !canPayActivatedCardImplementationCosts(
        state,
        side,
        sourceCardId,
        ability,
      )
    )
      continue;
    if (
      ability.effects.some(
        (effect) => effect.kind === "remove_one_public_virus_counter",
      )
    ) {
      if (side !== "corp" || ability.effects.length !== 1)
        throw Error("single_virus_counter_effect_contract_invalid");
      for (const target of singleVirusCounterTargets(state))
        actions.push(
          createBoundAction(
            `${definition.title}: Virusmarker bei ${target.label} entfernen`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              cardImplementationEffectKind: "remove_one_public_virus_counter",
              ...singleVirusCounterTargetPayload(target),
            },
          ),
        );
      continue;
    }
    const damageControl = ability.effects.find(
      (effect) =>
        effect.kind === "runner_choose_public_virus_counter" ||
        effect.kind === "corp_install_hq_in_sequence",
    );
    if (damageControl) {
      if (side !== "corp" || ability.effects.length !== 1)
        throw Error("damage_control_activation_projection_invalid");
      const payload = activatedAbilityPayload(
        sourceCardId,
        ability,
        binding,
        state,
      );
      const option =
        damageControl.kind === "runner_choose_public_virus_counter"
          ? {
              damageControlMinCounterImpact: Math.min(
                ...singleVirusCounterTargets(state).map(
                  (target) =>
                    2 +
                    target.mandatoryDrawReduction * 3 +
                    (target.type === "pipe" ? 5 : 0),
                ),
              ),
            }
          : damageControl.sameFortThenRoll
            ? { localCorpInstallThenDie: true }
            : { damageControlInstallCount: damageControl.count };
      actions.push(
        createBoundAction(
          damageControl.kind === "runner_choose_public_virus_counter"
            ? "Runner einen Virusmarker wählen lassen"
            : damageControl.sameFortThenRoll
              ? "In diesem Fort installieren und würfeln"
              : "Drei Karten installieren",
          {
            ...payload,
            ...option,
            cardImplementationEffectKind: damageControl.kind,
          },
        ),
      );
      continue;
    }
    const breakerCounter = activatedRunnerIcebreakerCounterEffect(ability);
    if (breakerCounter) {
      if (side !== "runner")
        throw Error("activated_runner_icebreaker_counter_actor_invalid");
      for (const target of runnerIcebreakerCounterTargets(
        state,
        breakerCounter,
      ))
        actions.push(
          createBoundAction(
            `${definition.title}: ${target.definition.title} #${target.position}`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              ...runnerIcebreakerCounterPayload(target, breakerCounter),
            },
          ),
        );
      continue;
    }
    const tagLimit = activatedTagRemovalMaximum(ability);
    if (tagLimit !== undefined) {
      const payload = activatedAbilityPayload(
        sourceCardId,
        ability,
        binding,
        state,
      );
      for (const { amount } of tagRemovalSelections(state, tagLimit)) {
        actions.push(
          createBoundAction(
            `${amount} ${amount === 1 ? "Tag" : "Tags"} entfernen`,
            {
              ...payload,
              removeTagAmount: amount,
              cardImplementationTagAmount: amount,
            },
          ),
        );
      }
      continue;
    }
    const heap = ability.effects.find(
      (x) => x.kind === "install_faceup_heap_program",
    );
    if (heap) {
      if (
        !deps.heapProgramOffers ||
        ability.effects.length !== 1 ||
        side !== "runner" ||
        !ability.costs.some((x) => x.kind === "remove_source")
      )
        throw Error("heap_install_contract_invalid");
      for (const install of deps.heapProgramOffers(
        state,
        sourceCardId,
        heap.installDiscount,
      )) {
        const target = deps.definitionFor(state, install.source);
        const bound = createBoundAction(install.label, {
          ...activatedAbilityPayload(sourceCardId, ability, binding, state),
          cardImplementationEffectKind: heap.kind,
          targetCardId: install.source,
          targetDefinitionId: target.id,
          heapInstallActionId: install.actionId,
          installCostPaid: install.costs.reduce(
            (n, c) => n + (c.credits ?? 0),
            0,
          ),
        });
        bound.costs.push(...install.costs);
        bound.targetRequirements = install.targetRequirements;
        actions.push(bound);
      }
      continue;
    }
    const sacrifice = installedCardSacrificeCost(ability);
    if (sacrifice) {
      for (const sacrificeCardId of installedCardSacrificeTargets(
        state,
        sourceCardId,
        sacrifice.scope,
      )) {
        if (sacrifice.scope === "runner_rig_resource") {
          const pass = ability.effects.some(
            (effect) => effect.kind === "pass_current_encountered_ice",
          );
          const targetIceId = pass ? state.run?.encounteredIceId : undefined;
          if (pass && !targetIceId)
            throw Error("resource_sacrifice_pass_ice_missing");
          const resource = deps.definitionFor(state, sacrificeCardId);
          const position =
            state.runner.rig.resources.indexOf(sacrificeCardId) + 1;
          const action = createBoundAction(
            `${definition.title}: ${resource.title} #${position} trashen`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              sacrificeCardId,
              targetCardId: sacrificeCardId,
              targetDefinitionId: resource.id,
              targetResourcePosition: position,
              sourceDefinitionId: definition.id,
              ...(targetIceId
                ? {
                    cardImplementationEffectKind:
                      "pass_current_encountered_ice",
                    targetIceId,
                    targetIceDefinitionId: deps.definitionFor(
                      state,
                      targetIceId,
                    ).id,
                  }
                : {}),
            },
          );
          action.costs = activatedAbilityLegalActionCosts(
            ability,
            sourceCardId,
            sacrificeCardId,
          );
          actions.push(action);
          continue;
        }
        const card = state.cardInstances[sacrificeCardId]!;
        const zone = card.zone;
        const server = state.corp.servers.find(
          (s) =>
            s.root.includes(sacrificeCardId) || s.ice.includes(sacrificeCardId),
        )!;
        const action = createBoundAction(
          ability.label ?? "Karte opfern: Entwicklungsmarker legen",
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding, state),
            sacrificeCardId,
            targetCardId: sacrificeCardId,
            targetDefinitionId: deps.definitionFor(state, sacrificeCardId).id,
            targetServerId: server.id,
            ...(zone.zone === "serverIce"
              ? { targetIceIndex: server.ice.indexOf(sacrificeCardId) }
              : {}),
          },
        );
        action.costs = activatedAbilityLegalActionCosts(
          ability,
          sourceCardId,
          sacrificeCardId,
        );
        const quote = quoteInstalledCardActivationCost(
          deps,
          state,
          sourceCardId,
          ability,
          action,
        )!;
        if (!quote.targets.length) continue;
        action.corpInstalledCardCostQuote = quote;
        action.payload!.advancementCounterEligibleTargetIds = quote.targets
          .map((t) => t.cardId)
          .join(",");
        actions.push(action);
      }
      continue;
    }
    const counterRemoval = iceCounterRemovalEffect(ability);
    if (counterRemoval) {
      for (const targets of iceCounterSelections(
        state,
        sourceCardId,
        counterRemoval,
      )) {
        actions.push(
          createBoundAction(
            ability.label ?? `${definition.title}: ICE-Marker entfernen`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              ...iceCounterTargetPayload(state, targets),
              cardImplementationEffectKind: counterRemoval.kind,
            },
          ),
        );
      }
      continue;
    }
    const repairEffect = maintenanceRepairEffect(ability);
    if (repairEffect) {
      for (const selection of maintenanceRepairSelections(
        state,
        side,
        sourceCardId,
        repairEffect,
      )) {
        const withPayment = maintenanceRepairAbilityWithPayment(
          ability,
          selection,
        );
        if (
          !canPayActivatedCardImplementationCosts(
            state,
            side,
            sourceCardId,
            withPayment,
          )
        )
          continue;
        const action = createBoundAction(
          `${definition.title}: reparieren (${selection.creditCost} Credits)`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding, state),
            ...maintenanceRepairPayload(selection),
          },
        );
        action.costs = activatedAbilityLegalActionCosts(
          withPayment,
          sourceCardId,
        );
        actions.push(action);
      }
      continue;
    }
    const signedRun = ability.effects[0];
    if (
      signedRun?.kind === "make_run" &&
      (signedRun.encounterIceStrengthDelta !== undefined ||
        signedRun.setEncounterIceBaseStrengthToZeroForChosenSubtype)
    ) {
      if (
        ability.effects.length !== 1 ||
        side !== "runner" ||
        ability.timing !== "runner_main"
      )
        throw Error("activated_signed_run_contract_invalid");
      if (!deps.signedActivatedRunRoutes)
        throw Error("activated_signed_run_route_owner_missing");
      for (const route of deps.signedActivatedRunRoutes(
        state,
        creditCostForActivatedAbility(ability),
      )) {
        if (
          signedRun.target.kind === "central_server" &&
          signedRun.target.server !== route.serverId
        )
          continue;
        if (
          signedRun.target.kind === "chosen_server" &&
          ((signedRun.target.remoteOnly && route.serverKind !== "remote") ||
            (signedRun.target.allowedServers &&
              !signedRun.target.allowedServers.some(
                (id) => id === route.serverId,
              )))
        )
          continue;
        const choices =
          signedRun.setEncounterIceBaseStrengthToZeroForChosenSubtype
            ? (["code_gate", "wall"] as const)
            : [undefined];
        for (const subtype of choices) {
          const action = createBoundAction(
            `${definition.title}: Run auf ${route.serverLabel}${subtype ? ` (${subtype})` : ""}`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              serverId: route.serverId,
              runServerId: route.serverId,
              runTargetChoiceRequired: false,
              runStartTaxCredits: route.taxCredits,
              runStartLossCredits: route.lossCredits,
              ...(subtype
                ? {
                    selectedSubtype: subtype,
                    cardImplementationRunBaseStrengthZeroSubtype: subtype,
                  }
                : {}),
            },
          );
          if (route.taxCredits)
            action.costs.push({ credits: route.taxCredits });
          actions.push(action);
        }
      }
      continue;
    }
    const prepaidRoutes = currentPrepaidRunRoutes(
      deps,
      state,
      sourceCardId,
      ability,
    );
    if (prepaidRoutes !== undefined) {
      for (const route of prepaidRoutes) {
        const server = state.corp.servers.find(
          (s) => s.id === route.targetServerId,
        )!;
        if (route.baseCreditGain === 0 && !ability.label)
          throw Error("prepaid_run_action_label_missing");
        const action = createBoundAction(
          route.baseCreditGain > 0
            ? `${definition.title}: ${route.creditedGain} Credits und Run auf ${server.label}`
            : `${ability.label} (${server.label})`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding, state),
            gainCreditsAmount: route.creditedGain,
            serverId: server.id,
            runStartTaxCredits: route.runStartCreditCost,
            runStartLossCredits: route.runStartCreditLoss,
          },
        );
        action.runnerPrepaidRunQuote = bindPrepaidRunQuote(action, route);
        actions.push(action);
      }
      continue;
    }
    const preparation = preparedIceEncounterEffect(ability);
    if (preparation) {
      for (const server of state.corp.servers) {
        for (const [iceIndex, targetId] of server.ice.entries()) {
          const target = state.cardInstances[targetId];
          if (
            !target ||
            target.owner !== "corp" ||
            target.controller !== "corp"
          )
            continue;
          actions.push(
            createBoundAction("ICE vermessen", {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              targetServerId: server.id,
              targetIceIndex: iceIndex,
              preparedIceEncounterAmount: preparation.amount,
              preparedIceEncounterExpose: preparation.exposeUnrezzed,
            }),
          );
        }
      }
      continue;
    }
    if (
      ability.effects.some(
        (effect) => effect.kind === "expose_concealed_runner_resource",
      )
    ) {
      if (side !== "corp" || ability.timing !== "corp_main")
        throw Error("concealed_runner_resource_expose_timing_invalid");
      for (const { slot, position } of concealedRunnerResourceExposureSlots(
        state,
      )) {
        actions.push(
          createBoundAction(
            `${definition.title}: Verborgene Ressource ${position + 1} exponieren`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              cardImplementationEffectKind: "expose_concealed_runner_resource",
              hiddenRunnerResource: true,
              hiddenResourceSlotId: slot,
            },
          ),
        );
      }
      continue;
    }
    const exposeEffect = exposeInstalledCardEffect(ability);
    if (
      ability.effects.some(
        (effect) => effect.kind === "install_corp_root_from_faceup_archives",
      )
    ) {
      if (side !== "corp")
        throw new Error("Die Archives-Installation gehört der Korp.");
      for (const option of deps.corpArchivesRootInstallOptions(state)) {
        const action = createBoundAction(
          `${definition.title}: Karte aus Archives installieren`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding, state),
            targetCardId: option.targetCardInstanceId,
            serverId: option.targetServerId,
            cardImplementationEffectKind:
              "install_corp_root_from_faceup_archives",
          },
        );
        if (!binding.capabilityKey)
          throw new Error(
            "Die Archives-Installation braucht eine kanonische Fähigkeit.",
          );
        action.corpArchivesRootInstallQuote = {
          schemaVersion: "corp-archives-root-install-v1",
          sourceCardInstanceId: sourceCardId,
          sourceCapabilityKey: binding.capabilityKey,
          actionId: action.actionId,
          expiresAtStateVersion: state.stateVersion,
          ...option,
        };
        actions.push(action);
      }
      continue;
    }
    if (exposeEffect?.cardType === "ice") {
      for (const targetId of deps.exposeInstalledCorpCardTargets(
        state,
        exposeEffect.scope,
      )) {
        const target = state.cardInstances[targetId];
        if (
          !target ||
          target.rezzed ||
          target.zone.side !== "corp" ||
          target.zone.zone !== "serverIce"
        )
          continue;
        const serverId = target.zone.serverId;
        const server = state.corp.servers.find((s) => s.id === serverId);
        if (!server || !server.ice.includes(targetId)) continue;
        actions.push(
          createBoundAction(
            `${definition.title}: ${server.label} ICE ${server.ice.indexOf(targetId) + 1} exposen`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding),
              targetServerId: server.id,
              targetIceIndex: server.ice.indexOf(targetId),
            },
          ),
        );
      }
      continue;
    }
    if (exposeEffect) {
      if (
        deps.exposeInstalledCorpCardTargets(state, exposeEffect.scope)
          .length === 0
      )
        continue;
      actions.push(
        createBoundAction(
          ability.label ??
            `${definition.title}: installierte Korp-Karte exposen`,
          activatedAbilityPayload(sourceCardId, ability, binding),
        ),
      );
      continue;
    }
    const moveTopTrashEffect = moveTopTrashToGripEffect(ability);
    if (moveTopTrashEffect) {
      const targetCardId = deps.topTrashToGripTargetId(state);
      if (!targetCardId) continue;
      const targetDefinition = deps.definitionFor(state, targetCardId);
      actions.push(
        createBoundAction(
          ability.label ?? `${definition.title}: Fähigkeit nutzen`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding),
            cardImplementationTopTrashTargetId: targetCardId,
            targetCardId,
            targetDefinitionId: targetDefinition.id,
          },
        ),
      );
      continue;
    }
    const moveTopHostedProgramEffect =
      moveTopHostedProgramToGripEffect(ability);
    if (moveTopHostedProgramEffect) {
      const targetCardId = deps.topHostedProgramToGripTargetId(
        state,
        sourceCardId,
      );
      if (!targetCardId) continue;
      actions.push(
        createBoundAction(
          ability.label ??
            `${definition.title}: oberstes gesichertes Programm auf die Hand nehmen`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding),
            cardImplementationEffectKind: "move_top_hosted_program_to_grip",
            targetCardId,
            targetDefinitionId: deps.definitionFor(state, targetCardId).id,
          },
        ),
      );
      continue;
    }
    const trashRezzedIceEffect = trashOwnRezzedIceForCreditsEffect(ability);
    if (trashRezzedIceEffect) {
      for (const targetCardId of ownRezzedIceTargetIds(state)) {
        const targetDefinition = deps.definitionFor(state, targetCardId);
        actions.push(
          createBoundAction(
            `${definition.title}: ${targetDefinition.title} trashen`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding),
              targetCardId,
              targetDefinitionId: targetDefinition.id,
              gainedCredits: trashRezzedIceEffect.gainCredits,
            },
          ),
        );
      }
      continue;
    }
    const copySubroutineEffect = copySameFortIceSubroutineEffect(ability);
    if (copySubroutineEffect) {
      for (const target of sameFortSubroutineTargets(
        deps,
        state,
        sourceCardId,
      )) {
        actions.push(
          createBoundAction(
            `${definition.title}: ${target.iceDefinition.title} Subroutine kopieren`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding),
              targetCardId: target.iceId,
              targetDefinitionId: target.iceDefinition.id,
              subroutineIndex: target.subroutineIndex,
              subroutineId: target.subroutineId,
            },
          ),
        );
      }
      continue;
    }
    if (currentEncounterIceStrengthEffect(ability)) {
      const target = currentEncounterIceStrengthTarget(
        state,
        sourceCardId,
        currentEncounterIceStrengthEffect(ability)!.target,
      );
      if (!target) continue;
      actions.push(
        createBoundAction(
          ability.label ??
            `${definition.title}: aktuelles ICE für diese Begegnung stärken`,
          {
            ...activatedAbilityPayload(sourceCardId, ability, binding, state),
            targetCardId: target.targetIceId,
            targetDefinitionId: target.targetDefinitionId,
            encounterStrengthRunId: target.runId,
            encounterStrengthStateVersion: target.stateVersion,
            encounterStrengthSourceServerId: target.sourceServerId,
          },
        ),
      );
      continue;
    }
    const doubleIceStrengthEffect = doubleChosenIceStrengthEffect(ability);
    if (doubleIceStrengthEffect) {
      for (const targetCardId of rezzedInstalledIceTargetIds(state)) {
        const targetDefinition = deps.definitionFor(state, targetCardId);
        actions.push(
          createBoundAction(
            `${definition.title}: ${targetDefinition.title} stärken`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding),
              targetCardId,
              targetDefinitionId: targetDefinition.id,
            },
          ),
        );
      }
      continue;
    }
    const distributeAdvancementEffect =
      distributeAdvancementCountersEffect(ability);
    if (
      distributeAdvancementEffect?.target === "installed_advanceable_cards" &&
      quoteAdvancementDistribution(
        state,
        distributeAdvancementEffect,
        advancementSourceContext(state, sourceCardId),
      ).placements.length === 0
    )
      continue;
    const moveAdvancementEffect = ability.effects.find(
      (effect) => effect.kind === "move_advancement_counters",
    );
    if (
      moveAdvancementEffect?.kind === "move_advancement_counters" &&
      deps.moveAdvancementCounterOptionCount(
        state,
        sourceCardId,
        moveAdvancementEffect.source,
        moveAdvancementEffect.maxAmount,
        moveAdvancementEffect.minimumAmount ?? 1,
      ) === 0
    )
      continue;
    const selectedTake = selectedHostedCreditEffect(ability);
    if (selectedTake) {
      const available = deps.cardCounter(state, sourceCardId, "bit");
      const maximum = selectedHostedCreditMaximum(selectedTake, available);
      const { cardImplementationHostedCreditCashOutMaxUses: _uses, ...base } =
        activatedAbilityPayload(sourceCardId, ability, binding, state);
      for (let amount = 0; amount <= maximum; amount++) {
        actions.push(
          createBoundAction(
            `${definition.title}: Take ${amount} hosted credits`,
            {
              ...base,
              gainCreditsAmount: amount,
              hostedCreditTakeAmount: amount,
              ...(amount > 0
                ? {
                    cardImplementationHostedCreditCashOutMaxUses: ability.limit
                      ? 1
                      : Math.floor(available / amount),
                  }
                : {}),
            },
          ),
        );
      }
      continue;
    }
    const transferEffect = transferHostedCreditsEffect(ability);
    if (transferEffect) {
      const maximum = transferHostedCreditsMaximum(
        deps,
        state,
        sourceCardId,
        ability,
      );
      for (
        let amount = transferEffect.amount.min;
        amount <= maximum;
        amount += 1
      ) {
        actions.push(
          createBoundAction(
            `${definition.title}: ${amount} Bit${amount === 1 ? "" : "s"} ${
              transferEffect.direction === "controller_to_source"
                ? "einlagern"
                : "entnehmen"
            }`,
            {
              ...activatedAbilityPayload(sourceCardId, ability, binding, state),
              cardImplementationEffectKind: "transfer_hosted_credits",
              hostedCreditTransferDirection: transferEffect.direction,
              hostedCreditTransferAmount: amount,
              xValue: amount,
            },
          ),
        );
      }
      continue;
    }
    actions.push(
      createBoundAction(
        ability.label ?? `${definition.title}: Fähigkeit nutzen`,
        {
          ...activatedAbilityPayload(sourceCardId, ability, binding, state),
          ...heapSearchTargetPayload(deps, state, ability),
        },
      ),
    );
  }
}

function heapSearchTargetPayload(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  ability: ActivatedCardAbilityImplementation,
): Record<string, string> {
  const search = ability.effects.find(
    (effect) => effect.kind === "search_trash_to_grip",
  );
  if (
    search?.kind !== "search_trash_to_grip" ||
    search.filter !== "faceup_program"
  )
    return {};
  return {
    cardImplementationSearchTargetIds: state.runner.heap
      .filter((id) =>
        searchToGripCardMatches(
          search.filter,
          deps.definitionFor(state, id),
          state.cardInstances[id],
        ),
      )
      .sort()
      .join(","),
  };
}
