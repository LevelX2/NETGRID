import { actionCreditCost } from "../mechanics/action-cost";
import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";

import { discloseConcealedRunnerResource } from "../mechanics/concealed-runner-resource-exposure";
import {
  activatedRunnerIcebreakerCounterEffect,
  bindRunnerIcebreakerCounterTarget,
  resolveRunnerIcebreakerCounterTarget,
} from "./activated-runner-icebreaker-counter";
import {
  bindSingleVirusCounterRemoval,
  executeSingleVirusCounterRemoval,
} from "../mechanics/single-virus-counter-removal";
import { selectedTagRemovalAmount } from "./card-implementation-tag-selection";
import { HAND_DISCARD_SOURCE, startCardEffectDiscard } from "./hand-discard";
import type {
  CardCreditGainContinuation,
  CardInstanceId,
  CorpDrawContinuation,
  GameState,
  LegalAction,
  ServerId,
  SubroutineDefinition,
} from "@netgrid/shared";
import { executeCardImplementationEffects } from "./effect-interpreter";
import {
  preparedIceEncounterEffect,
  readIceMeasurementChanges,
  boundInstalledIceTarget,
} from "./prepared-ice-encounters";
import { bindCardEffectDrawContinuation } from "./card-effect-draw-continuation";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { payActivatedCardImplementationCosts } from "./card-implementation-runtime-activated-costs";
import {
  sameFortSubroutineTargetForLegalAction,
  currentEncounterIceStrengthEffect,
  exposeInstalledCardEffect,
  boundExposeIceTarget,
} from "./card-implementation-runtime-activated-targets";
import { validateEncounterIceStrengthAction } from "./encounter-ice-strength";
import {
  activatedAbilityForLegalAction,
  validateActivatedCardImplementationAbility,
} from "./card-implementation-runtime-activated-validation";
import { activatedAbilityBindingForPersistedIdentity } from "./card-capability-binding";
import { markCardImplementationAbilityLimitUsed } from "./card-implementation-ability-limits";
import { requireSubroutineProvenance } from "./subroutine-provenance";
import { cardImplementationConditionMet } from "./card-implementation-runtime-shared";
import {
  maintenanceRepairAbilityWithPayment,
  maintenanceRepairEffect,
  maintenanceRepairSelectionForAction,
} from "./activated-maintenance-repair";
import { resolveMaintenanceRepairSelection } from "../mechanics/maintenance-repair";
import {
  iceCounterRemovalEffect,
  validateIceCounterRemoval,
} from "./installed-ice-counters";

/**
 * Revalidates and resolves one activated CardImplementation ability.
 *
 * Costs are paid only after source status, timing, conditions, and ability
 * limits have been checked against the current state, which rejects stale
 * actions without partial effect execution.
 */
export function resolveActivatedCardImplementationAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation?: ActivatedCardEffectContinuation,
  output?: ChronicleOutputContext,
): boolean {
  if (legalAction.runnerPrepaidRunQuote?.stage === "run_payment_continuation") {
    if (!deps.resumePrepaidRunPayment)
      throw Error("prepaid_run_payment_owner_missing");
    return deps.resumePrepaidRunPayment(state, legalAction);
  }
  const initialMatch = continuation
    ? undefined
    : activatedAbilityForLegalAction(deps, state, legalAction);
  if (!continuation && !initialMatch) return false;
  if (initialMatch) {
    const effect = initialMatch.ability.effects[0];
    if (
      effect?.kind === "make_run" &&
      (effect.encounterIceStrengthDelta !== undefined ||
        effect.setEncounterIceBaseStrengthToZeroForChosenSubtype)
    ) {
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      const target = state.corp.servers.find(
        (server) => server.id === legalAction.payload?.serverId,
      );
      if (
        !target ||
        legalAction.runEncounterProjectionQuote?.targetServerId !== target.id ||
        legalAction.runEncounterProjectionQuote.encounterIceStrengthDelta !==
          effect.encounterIceStrengthDelta ||
        (effect.setEncounterIceBaseStrengthToZeroForChosenSubtype &&
          legalAction.runEncounterProjectionQuote
            .encounterIceBaseStrengthZeroSubtype !==
            legalAction.payload?.selectedSubtype)
      )
        throw Error("activated_signed_run_target_unbound");
      if (!deps.fundSignedActivatedRun)
        throw Error("activated_signed_run_payment_owner_missing");
      if (deps.fundSignedActivatedRun(state, legalAction) === "waiting")
        return true;
    }
    const breakerCounter = activatedRunnerIcebreakerCounterEffect(
      initialMatch.ability,
    );
    if (breakerCounter) {
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      const target = bindRunnerIcebreakerCounterTarget(
        state,
        legalAction,
        breakerCounter,
      );
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        initialMatch.cardId,
        initialMatch.ability,
      );
      resolveRunnerIcebreakerCounterTarget(
        state,
        legalAction,
        breakerCounter,
        target,
        initialMatch.definition.id,
      );
      legalAction.payload = {
        ...legalAction.payload,
        ...payment,
        sourceDefinitionId: initialMatch.definition.id,
      };
      return true;
    }
    if (
      initialMatch.ability.effects.some(
        (effect) => effect.kind === "remove_one_public_virus_counter",
      )
    ) {
      if (
        legalAction.side !== "corp" ||
        initialMatch.ability.effects.length !== 1
      )
        throw Error("single_virus_counter_effect_contract_invalid");
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      const target = bindSingleVirusCounterRemoval(state, legalAction);
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        initialMatch.cardId,
        initialMatch.ability,
      );
      executeSingleVirusCounterRemoval(
        state,
        legalAction,
        target,
        initialMatch.definition.id,
        initialMatch.definition.title,
      );
      legalAction.payload = {
        ...legalAction.payload,
        ...payment,
        sourceDefinitionId: initialMatch.definition.id,
        singleVirusCounterRemoved: 1,
        singleVirusCounterCreditsPaid: legalAction.costs[0]?.credits ?? 0,
      };
      return true;
    }
    if (
      effect?.kind === "runner_choose_public_virus_counter" ||
      effect?.kind === "corp_install_hq_in_sequence"
    ) {
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      if (
        legalAction.side !== "corp" ||
        initialMatch.ability.effects.length !== 1
      )
        throw Error("damage_control_activation_unbound");
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        "corp",
        initialMatch.cardId,
        initialMatch.ability,
      );
      legalAction.payload = {
        ...legalAction.payload,
        ...payment,
        sourceDefinitionId: initialMatch.definition.id,
      };
      if (effect.kind === "runner_choose_public_virus_counter") {
        if (!deps.startDamageControlVirusChoice)
          throw Error("damage_control_virus_choice_owner_missing");
        deps.startDamageControlVirusChoice(
          state,
          legalAction,
          initialMatch.cardId,
        );
      } else {
        if (!deps.startCorpHqInstallSequence)
          throw Error("corp_hq_install_sequence_owner_missing");
        deps.startCorpHqInstallSequence(
          state,
          legalAction,
          initialMatch.cardId,
          effect.count,
          effect.sameFortThenRoll,
        );
      }
      return true;
    }
    const heap = initialMatch.ability.effects.find(
      (x) => x.kind === "install_faceup_heap_program",
    );
    if (heap) {
      if (
        !deps.heapProgramOffers ||
        !deps.installHeapProgram ||
        initialMatch.ability.effects.length !== 1
      )
        throw Error("heap_install_owner_missing");
      if(legalAction.side!=="runner"||legalAction.expiresAtStateVersion!==state.stateVersion)throw Error("heap_install_source_drift");
      const install = deps
        .heapProgramOffers(state, initialMatch.cardId, heap.installDiscount)
        .find(
          (x) =>
            x.actionId === legalAction.payload?.heapInstallActionId &&
            x.source === legalAction.payload?.targetCardId,
        );
      if (
        !install ||
        install.source===initialMatch.cardId||state.cardInstances[install.source]?.definitionId!==legalAction.payload?.targetDefinitionId||
        legalAction.payload?.installCostPaid!==actionCreditCost(install)||
        JSON.stringify(legalAction.costs.slice(1)) !==
          JSON.stringify(install.costs)
      )
        throw Error("heap_install_target_drift");
      const paymentAction = {
        ...legalAction,
        costs: legalAction.costs.slice(0, 1),
      };
      validateActivatedCardImplementationAbility(
        deps,
        state,
        paymentAction,
        initialMatch,
      );
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        paymentAction,
        legalAction.side,
        initialMatch.cardId,
        initialMatch.ability,
      );
      const installed=deps.installHeapProgram(state, install, heap.installDiscount,{action:legalAction,sourceDefinitionId:initialMatch.definition.id,paid:payment},output);
      if(!installed)throw Error("heap_install_actual_result_missing");
      legalAction.payload = {
        ...paymentAction.payload,
        ...payment,
        ...installed.paymentPublicPayload,
        sourceDefinitionId: initialMatch.definition.id,
        installedCardDefinitionId: installed.definitionId,
        installedProgramDefinitionId: installed.definitionId,
        installedFromZone: "runner_heap",
      };
      // The cost action began as a shallow copy. It owns any source OnLeave
      // effects (including an array newly assigned by the lifecycle); the
      // internal installation owns its distinct effects. Keep both in order.
      const effects=[...(paymentAction.resolvedEffects??[]),...(install.resolvedEffects??[])];
      if(effects.length)legalAction.resolvedEffects=effects;
      const visibility=[...(paymentAction.publicVisibilityTransitions??[]),...(install.publicVisibilityTransitions??[])];
      if(visibility.length)legalAction.publicVisibilityTransitions=visibility;
      return true;
    }
    const installEffect = initialMatch.ability.effects.find(
      (e) => e.kind === "install_hq_upgrades_same_fort_then_draw",
    );
    if (installEffect) {
      if (
        initialMatch.ability.effects.length !== 1 ||
        initialMatch.ability.limit ||
        !deps.startHqUpgradeInstall
      )
        throw Error("hq_upgrade_install_activation_contract_invalid");
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        initialMatch.cardId,
        initialMatch.ability,
      );
      deps.startHqUpgradeInstall(
        state,
        legalAction,
        initialMatch.cardId,
        installEffect,
      );
      legalAction.payload = { ...legalAction.payload, ...payment };
      return true;
    }
    const archiveEffect = initialMatch.ability.effects.find(
      (e) =>
        e.kind === "corp_draw_then_discard" ||
        e.kind === "corp_discard_then_gain_draw" ||
        e.kind === "corp_rd_top_reorder_then_draw" ||
        e.kind === "corp_faceup_archives_card_to_rd_bottom",
    );
    if (archiveEffect) {
      if (
        initialMatch.ability.effects.length !== 1 ||
        (initialMatch.ability.limit &&
          archiveEffect.kind !== "corp_discard_then_gain_draw") ||
        !deps.startCorpHandArchiveAbility
      )
        throw Error("corp_hand_archive_activation_contract_invalid");
      validateActivatedCardImplementationAbility(
        deps,
        state,
        legalAction,
        initialMatch,
      );
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        initialMatch.cardId,
        initialMatch.ability,
      );
      deps.startCorpHandArchiveAbility(
        state,
        legalAction,
        initialMatch.cardId,
        archiveEffect,
      );
      if (initialMatch.ability.limit)
        markCardImplementationAbilityLimitUsed(
          deps.abilityLimits,
          state,
          initialMatch.cardId,
          initialMatch.ability.limit,
        );
      legalAction.payload = { ...(legalAction.payload ?? {}), ...payment };
      return true;
    }
    const selection = maintenanceRepairSelectionForAction(
      state,
      initialMatch.ability,
      legalAction,
    );
    if (selection) {
      const ability = maintenanceRepairAbilityWithPayment(
        initialMatch.ability,
        selection,
      );
      validateActivatedCardImplementationAbility(deps, state, legalAction, {
        ...initialMatch,
        ability,
      });
      const payment = payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        initialMatch.cardId,
        ability,
      );
      resolveMaintenanceRepairSelection(
        state,
        maintenanceRepairEffect(ability)!,
        selection,
      );
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...payment,
        repairedCardCount: selection.targets.length,
        paidRepairCredits: selection.creditCost,
      };
      return true;
    }
  }
  const match = continuation
    ? activatedMatchForCorpDrawContinuation(deps, state, continuation)
    : initialMatch!;
  const effectPayload = continuation
    ? continuation.originalActionPayload
    : { ...(legalAction.payload ?? {}) };
  const sourceBeforeCosts = deps.mustInstance(
    state.cardInstances,
    match.cardId,
  );
  const sourceServerId =
    continuation &&
    "sourceServerId" in continuation &&
    continuation.sourceServerId
      ? continuation.sourceServerId
      : sourceBeforeCosts.zone.side === "corp" &&
          (sourceBeforeCosts.zone.zone === "serverRoot" ||
            sourceBeforeCosts.zone.zone === "serverIce")
        ? sourceBeforeCosts.zone.serverId
        : undefined;
  const sourceAdvancementCountersBeforeCosts = Math.max(
    0,
    Math.floor(sourceBeforeCosts.advancementCounters),
  );
  const costPublicPayload: Record<string, string | number | boolean> = {};
  const encounterIceStrengthBinding = currentEncounterIceStrengthEffect(
    match.ability,
  )
    ? validateEncounterIceStrengthAction(
        state,
        legalAction,
        match.cardId,
        currentEncounterIceStrengthEffect(match.ability)!.target,
      )
    : undefined;
  const counterRemoval = iceCounterRemovalEffect(match.ability);
  const iceCounterRemovalTargets = counterRemoval
    ? validateIceCounterRemoval(
        state,
        match.cardId,
        legalAction,
        counterRemoval,
      )
    : undefined;
  if (!continuation) {
    validateActivatedCardImplementationAbility(deps, state, legalAction, match);
    Object.assign(
      costPublicPayload,
      payActivatedCardImplementationCosts(
        deps,
        state,
        legalAction,
        legalAction.side,
        match.cardId,
        match.ability,
      ),
    );
  }
  if (
    !continuation &&
    state.pendingChoice?.continuation?.family === "corp_fort_capacity_cleanup"
  ) {
    const allowed = legalAction.corpInstalledCardCostQuote?.cleanupOptionIds;
    if (!allowed?.length)
      throw Error("installed_card_cost_cleanup_binding_missing");
    state.pendingChoice.options = state.pendingChoice.options.filter((o) =>
      allowed.includes(o.id),
    );
    state.pendingChoice.continuation.paidActivatedAbility = {
      kind: "card_effect_activated",
      sourceCardId: match.cardId,
      sourceDefinitionId: match.definition.id,
      sourceAbilityId: match.binding.sourceAbilityId,
      nextEffectIndex: 0,
      creditGainOrdinal: 0,
      originalActionPayload: effectPayload,
      ...(sourceServerId ? { sourceServerId } : {}),
    };
    if (match.ability.limit)
      markCardImplementationAbilityLimitUsed(
        deps.abilityLimits,
        state,
        match.cardId,
        match.ability.limit,
      );
    legalAction.payload = {
      ...legalAction.payload,
      ...costPublicPayload,
      sourceDefinitionId: match.definition.id,
    };
    return true;
  }
  const startEffectIndex = continuation?.nextEffectIndex ?? 0;
  let runnerDrawSuspended = false;
  let tagsSuspended = false;
  const result = executeCardImplementationEffects(
    state,
    {
      sourceCardId: match.cardId,
      sourceDefinitionId: match.definition.id,
      sourceTitle: match.definition.title,
      sourceCapabilityKey: match.binding.capabilityKey,
      ...(iceCounterRemovalTargets ? { iceCounterRemovalTargets } : {}),
      ...(encounterIceStrengthBinding ? { encounterIceStrengthBinding } : {}),
      ...(sourceServerId ? { sourceServerId } : {}),
      sourceAdvancementCountersBeforeCosts,
      ...(typeof effectPayload.targetCardId === "string"
        ? { targetCardId: effectPayload.targetCardId as CardInstanceId }
        : {}),
      ...(preparedIceEncounterEffect(match.ability)
        ? { targetCardId: boundInstalledIceTarget(state, legalAction) }
        : {}),
      xValue: Math.floor(Number(effectPayload.xValue ?? 0)),
      ...(!continuation &&
      effectPayload.hostedCreditTransferDirection === "controller_to_source"
        ? { depositActivationFee: legalAction.costs[0]?.credits ?? 0 }
        : {}),
      ...(typeof effectPayload.hostedCreditTakeAmount === "number"
        ? { selectedHostedCreditAmount: effectPayload.hostedCreditTakeAmount }
        : {}),
      targetRezCost: Math.floor(Number(effectPayload.targetRezCost ?? 0)),
      controller: deps.mustInstance(state.cardInstances, match.cardId)
        .controller,
      installCorpRootFromFaceupArchives: () =>
        deps.installCorpRootFromFaceupArchives(state, legalAction),
      effectIndexOffset: startEffectIndex,
      creditGainOrdinalOffset: continuation?.creditGainOrdinal ?? 0,
      isEffectSuspended: () =>
        runnerDrawSuspended ||
        tagsSuspended ||
        state.pendingChoice?.source === HAND_DISCARD_SOURCE ||
        Boolean(state.pendingCorpDraw) ||
        Boolean(state.pendingCorpCreditGainReplacement),
      exposeConcealedRunnerResource: () => ({
        publicPayload: discloseConcealedRunnerResource(state, legalAction),
      }),
      addRunnerTagsWithPrevention: (amount) => {
        if (match.ability.effects.length !== 1)
          throw Error("activated_tag_prevention_continuation_not_supported");
        tagsSuspended = deps.addRunnerTagsWithPrevention(
          state,
          legalAction,
          amount,
          match.definition.id,
        );
        return tagsSuspended;
      },
      gainCredits: (side, amount, gainOrdinal, kind) =>
        deps.gainCredits(state, {
          side,
          amount,
          sourceCardId: match.cardId,
          sourceDefinitionId: match.definition.id,
          gainOrdinal,
          kind,
          reason: "card_resolver",
        }),
      grantSourceBoundActions: (side, amount) =>
        deps.grantSourceBoundActions(state, {
          side,
          sourceCardInstanceId: match.cardId,
          sourceDefinitionId: match.definition.id,
          amount,
        }),
      startRunnerProgramInstallActionBundle: (count, reserve) =>
        deps.startRunnerProgramInstallActionBundle(
          state,
          legalAction,
          count,
          reserve,
        ),
      discardFromGrip: (amount) =>
        startCardEffectDiscard(state, legalAction, match.cardId, amount),
      drawCards: (side, amount, deckEnd) => {
        const drawn = deps.drawCards(state, side, amount, deckEnd);
        if (
          side === "runner" &&
          (state.runnerDrawSequence || state.pendingChoice)
        )
          runnerDrawSuspended = true;
        return drawn;
      },
      damageRunner: (damageType, amount) =>
        deps.damageRunner(
          state,
          legalAction,
          match.definition.id,
          damageType,
          amount,
          sourceBeforeCosts.controller,
        ),
      unpreventableDamageRunner: (damageType, amount) =>
        deps.unpreventableDamageRunner(
          state,
          legalAction,
          match.definition.id,
          damageType,
          amount,
        ),
      startTrace: (sourceCardId, traceLimit, successEffect, initiation) => {
        if (
          initiation?.condition &&
          !cardImplementationConditionMet(
            deps,
            state,
            initiation.condition,
            sourceCardId,
          )
        )
          return {};
        return {
          publicPayload: deps.startTrace(
            state,
            legalAction,
            sourceCardId,
            match.definition.id,
            traceLimit,
            successEffect,
            initiation,
          ),
        };
      },
      startRun: (serverId, options) =>
        deps.startRun(state, legalAction, serverId, options),
      endRun: (successful) => deps.finishRun(state, legalAction, successful),
      chosenRunIceStrengthSubtype: () =>
        effectPayload.selectedSubtype === "code_gate" ||
        effectPayload.selectedSubtype === "wall"
          ? effectPayload.selectedSubtype
          : undefined,
      chosenRunServerId: () =>
        String(effectPayload.serverId ?? "") as Exclude<ServerId, "new_remote">,
      shuffleRunnerPile: (pile) =>
        deps.shuffleRunnerPile(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          pile,
        ),
      startPrivateLook: (zone, count, insteadOfAccess) => {
        // The continuation needs the actual cost owner's receipt now, before
        // final event publication, rather than a declaration of a trash cost.
        legalAction.payload = { ...legalAction.payload, ...costPublicPayload };
        return deps.startPrivateLook(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          zone,
          count,
          insteadOfAccess,
        );
      },
      exposeInstalledCard: (scope) => {
        const targetId = preparedIceEncounterEffect(match.ability)
          ? boundInstalledIceTarget(state, legalAction)
          : exposeInstalledCardEffect(match.ability)?.cardType === "ice"
            ? boundExposeIceTarget(state, legalAction)
            : String(effectPayload.cardImplementationExposeTargetId ?? "");
        return targetId
          ? deps.exposeInstalledCorpCard(
              state,
              legalAction,
              match.cardId,
              match.definition.id,
              targetId,
              scope,
            )
          : deps.startExposeInstalledCorpCardsChoice(
              state,
              legalAction,
              match.cardId,
              match.definition.id,
              1,
              1,
              scope,
            );
      },
      startExposeInstalledCards: (min, max, scope) =>
        deps.startExposeInstalledCorpCardsChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          min,
          max,
          scope,
        ),
      exposeOutermostIceEachFort: () =>
        deps.exposeOutermostIceEachDataFort(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
        ),
      startSearchTrashToGrip: (filter) =>
        deps.startSearchTrashToGripChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          filter,
        ),
      startSearchStackToGrip: (
        filter,
        revealToCorp,
        shuffleAfterwards,
        optional,
        installFoundCard,
        ...count
      ) =>
        deps.startSearchStackToGripChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          filter,
          revealToCorp,
          shuffleAfterwards,
          optional,
          installFoundCard,
          ...count,
        ),
      moveTopTrashToGrip: () =>
        deps.moveTopTrashToGrip(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
        ),
      moveTopHostedProgramToGrip: () =>
        deps.moveTopHostedProgramToGrip(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
        ),
      startSearchStackInstall: (filter, installCost, shuffleAfterwards) => {
        legalAction.payload={...legalAction.payload,...costPublicPayload};
        return deps.startSearchStackInstallChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          filter,
          installCost,
          shuffleAfterwards,
        );
      },
      startChooseStackOrTrashProgramInstall: (
        installCost,
        shuffleStackAfterwards,
        returnInstalledCardToGripAtEndOfTurn,
      ) =>
        deps.startStackOrTrashProgramInstallChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          installCost,
          shuffleStackAfterwards,
          returnInstalledCardToGripAtEndOfTurn,
        ),
      startLookTopStackShowToCorpThenInstallMatching: (
        count,
        allowedTypes,
        installCost,
        trashSourceIfInstalled,
        shuffleAfterwards,
      ) =>
        deps.startLookTopStackShowToCorpThenInstallMatchingChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          count,
          allowedTypes,
          installCost,
          trashSourceIfInstalled,
          shuffleAfterwards,
          output,
        ),
      startLookTopStackTakeMatching: (
        count,
        allowedTypes,
        costPerTaken,
        revealTakenToCorp,
        shuffleRemainder,
        maxTaken,
        effectIndex,
      ) =>
        deps.startLookTopStackTakeMatchingChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          count,
          allowedTypes,
          costPerTaken,
          revealTakenToCorp,
          shuffleRemainder,
          maxTaken,
          { kind: "activated", sourceAbilityId: match.binding.sourceAbilityId, effectIndex },
          output,
        ),
      startLookTopStackTakeOneArrangeRest: (count) =>
        deps.startLookTopStackTakeOneArrangeRestChoice(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          count,
        ),
      addHostedCredits: (sourceCardId, amount) =>
        deps.addHostedCredits(state, sourceCardId, amount),
      addCountersToSource: (sourceCardId, counterType, amount) =>
        deps.addCountersToSource(state, sourceCardId, counterType, amount),
      addCorpPurgeableRunnerVirusCounter: (counterType, amount) =>
        deps.addCorpPurgeableRunnerVirusCounter(
          state,
          legalAction,
          counterType,
          amount,
          match.definition.id,
        ),
      removeRunnerTags: (mode, amount) =>
        mode === "up_to_amount"
          ? deps.removeRunnerTags(
              state,
              "amount",
              selectedTagRemovalAmount(state, effectPayload, amount),
            )
          : deps.removeRunnerTags(state, mode, amount),
      avoidNextTag: (amount, source) => deps.avoidNextTag(state, amount, source),
      returnSourceToGripIfPaid: (sourceCardId, amount) =>
        deps.returnSourceToGripIfPaid(state, legalAction, sourceCardId, amount),
      takeHostedCredits: (sourceCardId, side, amount) =>
        deps.takeHostedCredits(state, sourceCardId, side, amount),
      trashSourceWhenEmpty: (sourceCardId) =>
        deps.trashSourceWhenEmpty(state, sourceCardId),
      trashSource: (sourceCardId) =>
        deps.trashSource(state, sourceCardId, legalAction),
      trashCorpInstalledCardToArchives: (targetCardId) =>
        deps.trashCorpInstalledCardToArchives(state, legalAction, targetCardId),
      startDistributeAdvancementCounters: (effect) =>
        deps.startDistributeAdvancementCounters(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          effect,
          match.binding.sourceAbilityId,
          match.ability.effects.indexOf(effect),
          sourceServerId,
        ),
      startMoveAdvancementCounters: (source, maxAmount, minimumAmount) =>
        deps.startMoveAdvancementCounters(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          source,
          maxAmount,
          minimumAmount,
        ),
      addCurrentEncounterAdditionalSubroutine: (input) =>
        deps.addCurrentEncounterAdditionalSubroutine(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          match.definition.title,
          input,
        ),
      copySameFortIceSubroutineForRun: () => {
        const target = sameFortSubroutineTargetForLegalAction(
          deps,
          state,
          match.cardId,
          legalAction,
        );
        if (!target)
          throw new Error("Die Ziel-Subroutine ist nicht mehr gueltig.");
        if (!state.run)
          throw new Error("Subroutine-Copy braucht einen laufenden Run.");
        state.run.encounterAdditionalSubroutines = [
          ...(state.run.encounterAdditionalSubroutines ?? []),
          {
            sourceCardInstanceId: match.cardId,
            sourceDefinitionId: match.definition.id,
            sourceTitle: match.definition.title,
            targetIceId: target.iceId,
            originalSubroutineProvenance: requireSubroutineProvenance(
              target.subroutine,
            ),
            subroutineKind: target.subroutine.type,
            copiedSubroutine: copiedSubroutineSnapshot(target.subroutine),
          },
        ];
        return {
          publicPayload: {
            copiedSubroutine: true,
            targetCardDefinitionId: target.iceDefinition.id,
            subroutineIndex: target.subroutineIndex,
            subroutineId: target.subroutineId,
          },
        };
      },
      addCurrentRunAccessCount: (server, amount) =>
        deps.addCurrentRunAccessCount(state, server, amount),
      scoreSourceAsAgenda: () =>
        deps.scoreSourceAsAgenda(state, legalAction, match.cardId),
      passCurrentEncounteredIce: (subtypeRequired) =>
        deps.passCurrentEncounteredIce(state, legalAction, subtypeRequired),
      rezInstalledIceWithLifecycleCounters: (input) =>
        deps.rezInstalledIceWithLifecycleCounters(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          input,
        ),
      replaceFortCardsFromHq: () =>
        deps.replaceFortCardsFromHq(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
        ),
      doubleChosenIceStrengthUntilEndOfTurn: (targetIceId, maxStrength) =>
        deps.doubleChosenIceStrengthUntilEndOfTurn(
          state,
          legalAction,
          match.cardId,
          match.definition.id,
          targetIceId,
          maxStrength,
        ),
    },
    match.ability.effects.slice(startEffectIndex),
  );
  if (!continuation && match.ability.limit)
    markCardImplementationAbilityLimitUsed(
      deps.abilityLimits,
      state,
      match.cardId,
      match.ability.limit,
    );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: match.definition.id,
    ...(match.ability.limit
      ? {
          cardImplementationAbilityLimit: match.ability.limit.kind,
          cardImplementationSourceAbilityUsedThisTurn: true,
        }
      : {}),
    ...costPublicPayload,
    ...result.publicPayload,
    // The bank's first effect pays out the credits. The public builder
    // numbers appended effects after those already collected on this action.
    ...(!continuation && match.ability.timing === "runner_cost_penalty_support"
      ? { supportGainEffectId: legalAction.resolvedEffects?.length ?? 0 }
      : {}),
  };
  if (legalAction.exposureChronicle && preparedIceEncounterEffect(match.ability)) {
    const changes = readIceMeasurementChanges(result.publicPayload.iceMeasurementChangesJson);
    const indexes = changes.flatMap((change, index) => change.sourceCardInstanceId === match.cardId &&
      (change.status === "prepared" || change.status === "replaced") ? [index] : []);
    if (indexes.length !== 1) throw Error("exposure_measurement_receipt_invalid");
    legalAction.exposureChronicle.measurementIndex = indexes[0]!;
  }
  deps.appendResolvedEffectsToPayload(legalAction, result.resolvedEffects);
  if (state.pendingChoice?.source === HAND_DISCARD_SOURCE) {
    if (result.suspendedAtEffectIndex === undefined)
      throw Error("hand_discard_continuation_not_suspended");
    state.pendingCardEffectDiscardContinuation = {
      kind: "card_effect_activated",
      sourceCardId: match.cardId,
      sourceDefinitionId: match.definition.id,
      sourceAbilityId: match.binding.sourceAbilityId,
      discardEffectIndex: result.suspendedAtEffectIndex,
      nextEffectIndex: result.suspendedAtEffectIndex + 1,
      creditGainOrdinal: result.creditGainOrdinal,
      originalActionPayload: structuredClone(effectPayload ?? {}),
    };
  }
  if (
    result.suspendedAtEffectIndex !== undefined &&
    (state.pendingCorpDraw || runnerDrawSuspended) &&
    result.suspendedAtEffectIndex + 1 < match.ability.effects.length
  )
    bindCardEffectDrawContinuation(
      state,
      {
        kind: "card_effect_activated",
        sourceCardId: match.cardId,
        sourceDefinitionId: match.definition.id,
        sourceAbilityId: match.binding.sourceAbilityId,
        drawEffectIndex: result.suspendedAtEffectIndex,
        nextEffectIndex: result.suspendedAtEffectIndex + 1,
        creditGainOrdinal: result.creditGainOrdinal,
        originalActionPayload: effectPayload,
      },
      runnerDrawSuspended,
    );
  if (
    result.suspendedAtEffectIndex !== undefined &&
    state.pendingCorpCreditGainReplacement &&
    result.suspendedAtEffectIndex + 1 < match.ability.effects.length
  )
    state.pendingCorpCreditGainReplacement.continuation = {
      kind: "card_effect_activated",
      sourceCardId: match.cardId,
      sourceDefinitionId: match.definition.id,
      sourceAbilityId: match.binding.sourceAbilityId,
      nextEffectIndex: result.suspendedAtEffectIndex + 1,
      creditGainOrdinal: result.creditGainOrdinal,
      originalActionPayload: effectPayload,
    };
  return true;
}

type ActivatedCardEffectContinuation =
  | (import("@netgrid/shared").CardEffectDiscardContinuation & {
      kind: "card_effect_activated";
    })
  | NonNullable<
      Extract<
        import("@netgrid/shared").ChoiceContinuation,
        { family: "corp_fort_capacity_cleanup" }
      >["paidActivatedAbility"]
    >
  | Extract<CorpDrawContinuation, { kind: "card_effect_activated" }>
  | Extract<CardCreditGainContinuation, { kind: "card_effect_activated" }>;

function copiedSubroutineSnapshot(
  subroutine: SubroutineDefinition,
): SubroutineDefinition {
  const copy = structuredClone(subroutine) as SubroutineDefinition & {
    dynamicSubroutine?: unknown;
  };
  delete copy.dynamicSubroutine;
  return copy;
}

function activatedMatchForCorpDrawContinuation(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  continuation: ActivatedCardEffectContinuation,
) {
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  if (definition.id !== continuation.sourceDefinitionId)
    throw new Error("Die aktivierte Draw-Quelle ist veraltet.");
  const binding = activatedAbilityBindingForPersistedIdentity(
    definition,
    continuation,
  );
  const { ability } = binding;
  if (
    "drawEffectIndex" in continuation &&
    ability.effects[continuation.drawEffectIndex]?.kind !== "draw_cards"
  )
    throw new Error("Die aktivierte Draw-Fortsetzung hat keinen Draw-Effekt.");
  return {
    cardId: continuation.sourceCardId,
    definition,
    ability,
    binding,
  };
}

export function resumeActivatedCardImplementationAfterPaidCostCleanup(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  receipt: NonNullable<
    Extract<
      import("@netgrid/shared").ChoiceContinuation,
      { family: "corp_fort_capacity_cleanup" }
    >["paidActivatedAbility"]
  >,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice) throw Error("activated_cost_cleanup_still_pending");
  resolveActivatedCardImplementationAbility(deps, state, action, receipt, output);
}

export function resumeActivatedCardImplementationAfterCreditGain(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: Extract<
    CardCreditGainContinuation,
    { kind: "card_effect_activated" }
  >,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice || state.pendingCorpCreditGainReplacement)
    throw new Error("Der Credit-Gain ist noch nicht abgeschlossen.");
  resolveActivatedCardImplementationAbility(
    deps,
    state,
    legalAction,
    continuation,
    output,
  );
}

export function resumeActivatedCardImplementationAfterDraw(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: Extract<
    CorpDrawContinuation,
    { kind: "card_effect_activated" }
  >,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice || state.pendingCorpDraw || state.runnerDrawSequence)
    throw new Error("Der Karten-Draw ist noch nicht abgeschlossen.");
  resolveActivatedCardImplementationAbility(
    deps,
    state,
    legalAction,
    continuation,
    output,
  );
}
