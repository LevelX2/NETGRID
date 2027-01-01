import { assertRunnerGripReturnTarget, reportRunnerGripReturn, requireRunnerGripReturnPayment } from "../../mechanics/runner-grip-return";
import { bindStackInspectionOrigin } from "../hidden-zone/stack-inspection-origin";
import {
  RandomPurposeCode,
  type LegalAction,
  type RandomPurpose,
} from "@netgrid/shared";
import { shuffleStateIds } from "../state/draw-random";
import { shuffleRunnerStackAndRefreshZones } from "../hidden-zone/runner-stack-shuffle";
import { microtechHostedProgramIds } from "../state/microtech-backup";
import {
  moveTopHostedProgramToGripForCardImplementation,
  moveTopTrashToGripForCardImplementation,
  startCardImplementationLookTopStackTakeOneArrangeRestChoice,
} from "../hidden-zone/arrange-choice-handlers";
import { startShowHqAgendasForCreditsChoice as startShowHqAgendasForCreditsChoiceInHiddenZone } from "../hidden-zone/corp-zone-choice-handlers";
import {
  startCardImplementationTrashCardsFromGripForCreditsChoice,
  startCardImplementationTrashOwnInstalledCardsForCreditsChoice,
} from "../hidden-zone/nonsearch-choice-handlers";
import {
  lookTopStackShowToCorpThenInstallMatchingTargets,
  lookTopStackTakeMatchingTargets,
  searchStackInstallTargets,
  searchStackToGripTargets,
  searchTrashToGripTargets,
  stackOrTrashProgramInstallTargets,
  startLookTopStackShowToCorpThenInstallMatchingActivation,
  startLookTopStackTakeMatchingActivation,
  startSearchStackInstallActivation,
  startSearchStackToGripActivation,
  startSearchTrashToGripActivation,
  startStackOrTrashProgramInstallActivation,
} from "../hidden-zone/search-choice-activations";
import type {
  HiddenZoneCardImplementationRuntimeDeps,
  HiddenZoneRuntimeDepsHost,
} from "./hidden-zone-runtime-types";

export type {
  HiddenZoneCardImplementationRuntimeDeps,
  HiddenZoneRuntimeDepsHost,
  HiddenZoneRuntimeDepsKey,
} from "./hidden-zone-runtime-types";

export function createHiddenZoneCardImplementationRuntimeDeps(
  host: HiddenZoneRuntimeDepsHost,
): HiddenZoneCardImplementationRuntimeDeps {
  return {
    shuffleRunnerPile: (state, action, sourceId, sourceDefinitionId, pile) => {
      if (
        action.side !== "runner" ||
        action.type !== "activated_card_ability" ||
        action.source !== sourceId ||
        state.cardInstances[sourceId]?.owner !== "runner" ||
        state.cardInstances[sourceId]?.definitionId !== sourceDefinitionId
      )
        throw Error("runner_pile_shuffle_source_unbound");
      const purpose: RandomPurpose = [
        RandomPurposeCode.RunnerPileShuffle,
        sourceDefinitionId,
        state.stateVersion,
        pile === "stack" ? 0 : 1,
      ];
      if (pile === "stack") {
        const source = state.runner.stack;
        state.runner.stack = shuffleRunnerStackAndRefreshZones({
          stack: source,
          cardInstances: state.cardInstances,
          shuffle: (cards) => shuffleStateIds(state, cards, purpose),
        }).shuffledStack;
      } else {
        state.runner.heap = shuffleStateIds(
          state,
          [...state.runner.heap],
          purpose,
        );
      }
      return {
        publicPayload: {
          runnerPileShuffled: pile,
          runnerPileShuffleCount: state.runner[pile].length,
          ...(pile === "stack" ? { hiddenZoneBarrier: true } : {}),
        },
      };
    },
    startPrivateLook: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      zone,
      count,
      insteadOfAccess,
    ) => {
      host.callbacks.startRunnerPrivateLookChoice(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        zone,
        count,
        insteadOfAccess,
      );
      return { publicPayload: legalAction.payload ?? {} };
    },
    exposeInstalledCorpCardTargets: (state, scope) =>
      host.callbacks.exposeInstalledCorpCardTargets(state, scope),
    exposeInstalledCorpCard: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      targetCardId,
      scope,
    ) =>
      host.callbacks.exposeInstalledCorpCard(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        targetCardId,
        scope,
      ),
    startExposeInstalledCorpCardsChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      min,
      max,
      scope,
    ) =>
      host.callbacks.startExposeInstalledCorpCardsChoice(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        min,
        max,
        scope,
      ),
    exposeOutermostIceEachDataFort: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
    ) =>
      host.callbacks.exposeOutermostIceOfEachDataFort(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
      ),
    outermostIceEachDataFortExposeCount: (state) =>
      host.callbacks.outermostIceExposures(state).length,
    startShowHqAgendasForCreditsChoice: (
      state,
      sourceCardId,
      sourceDefinitionId,
      creditPerAgenda,
    ) =>
      startShowHqAgendasForCreditsChoiceInHiddenZone(
        host.hiddenZone.corpZoneChoiceHandlerHost(state, {
          side: "corp",
          payload: {},
        } as LegalAction),
        { sourceCardId, sourceDefinitionId, creditPerAgenda },
      ),
    searchTrashToGripTargetCount: (state, filter) =>
      searchTrashToGripTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        filter,
      ).length,
    searchStackToGripTargetCount: (state, filter) =>
      searchStackToGripTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        filter,
      ).length,
    topTrashToGripTargetCount: (state) =>
      host.cards.topRunnerHeapCardId(state) ? 1 : 0,
    topTrashToGripTargetId: (state) => host.cards.topRunnerHeapCardId(state),
    topHostedProgramToGripTargetId: (state, sourceCardId) =>
      microtechHostedProgramIds(state, sourceCardId).at(-1),
    searchStackInstallTargetCount: (state, filter, installCost) =>
      searchStackInstallTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        filter,
        installCost,
      ).length,
    stackOrTrashProgramInstallTargetCount: (state, installCost) =>
      stackOrTrashProgramInstallTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        installCost,
      ).length,
    lookTopStackShowToCorpThenInstallMatchingTargetCount: (
      state,
      count,
      allowedTypes,
      installCost,
    ) =>
      lookTopStackShowToCorpThenInstallMatchingTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        count,
        allowedTypes,
        installCost,
      ).length,
    lookTopStackTakeMatchingTargetCount: (state, count, allowedTypes) =>
      lookTopStackTakeMatchingTargets(
        host.hiddenZone.searchActivationTargetHost(state),
        count,
        allowedTypes,
      ).length,
    startSearchTrashToGripChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      filter,
    ) =>
      startSearchTrashToGripActivation(
        host.hiddenZone.searchActivationHandlerHost(state, legalAction),
        {
          sourceCardId,
          sourceDefinitionId,
          filter,
        },
      ),
    startSearchStackToGripChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      filter,
      revealToCorp,
      shuffleAfterwards,
      optional,
      installFoundCard,
      selectionCount,
      distinctTitleLimit,
    ) =>
      startSearchStackToGripActivation(
        host.hiddenZone.searchActivationHandlerHost(state, legalAction),
        {
          sourceCardId,
          sourceDefinitionId,
          filter,
          revealToCorp,
          shuffleAfterwards,
          ...(optional ? { optional: true } : {}),
          ...(installFoundCard ? { installFoundCard: true } : {}),
          ...(selectionCount === undefined ? {} : { selectionCount }),
          ...(distinctTitleLimit === undefined ? {} : { distinctTitleLimit }),
        },
      ),
    moveTopTrashToGrip: (state, legalAction, sourceCardId, sourceDefinitionId) => {
      requireRunnerGripReturnPayment(legalAction);
      assertRunnerGripReturnTarget(state, legalAction, sourceCardId, sourceDefinitionId, "heap", host.cards.topRunnerHeapCardId(state));
      const result = moveTopTrashToGripForCardImplementation(host.hiddenZone.arrangeChoiceHandlerHost(state, legalAction), {sourceDefinitionId});
      reportRunnerGripReturn(state, legalAction, sourceDefinitionId, result.movement);
      return result;
    },
    moveTopHostedProgramToGrip: (state, legalAction, sourceCardId, sourceDefinitionId) => {
      requireRunnerGripReturnPayment(legalAction);
      assertRunnerGripReturnTarget(state, legalAction, sourceCardId, sourceDefinitionId, "hosted_on_source", microtechHostedProgramIds(state, sourceCardId).at(-1));
      const result = moveTopHostedProgramToGripForCardImplementation(host.hiddenZone.arrangeChoiceHandlerHost(state, legalAction), {sourceCardId, sourceDefinitionId});
      reportRunnerGripReturn(state, legalAction, sourceDefinitionId, result.movement);
      return result;
    },
    startSearchStackInstallChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      filter,
      installCost,
      shuffleAfterwards,
    ) =>
      startSearchStackInstallActivation(
        host.hiddenZone.searchActivationHandlerHost(state, legalAction),
        {
          sourceCardId,
          sourceDefinitionId,
          filter,
          installCost,
          shuffleAfterwards,
        },
      ),
    startStackOrTrashProgramInstallChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      installCost,
      shuffleStackAfterwards,
      returnInstalledCardToGripAtEndOfTurn,
    ) =>
      startStackOrTrashProgramInstallActivation(
        host.hiddenZone.searchActivationHandlerHost(state, legalAction),
        {
          sourceCardId,
          sourceDefinitionId,
          installCost,
          shuffleStackAfterwards,
          returnInstalledCardToGripAtEndOfTurn,
        },
      ),
    startLookTopStackShowToCorpThenInstallMatchingChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      count,
      allowedTypes,
      installCost,
      trashSourceIfInstalled,
      shuffleAfterwards,
      output,
    ) =>
      startLookTopStackShowToCorpThenInstallMatchingActivation(
        host.hiddenZone.searchActivationHandlerHost(state, legalAction),
        {
          sourceCardId,
          sourceDefinitionId,
          count,
          allowedTypes,
          installCost,
          trashSourceIfInstalled,
          shuffleAfterwards,
        },
        output,
      ),
    startLookTopStackTakeMatchingChoice: (
      state, legalAction, sourceCardId, sourceDefinitionId, count, allowedTypes,
      costPerTaken, revealTakenToCorp, shuffleRemainder, maxTaken, authority, output,
    ) => {
      if (!output || output.originStateVersion !== state.stateVersion + 1)
        throw Error("stack_inspection_current_output_missing");
      const profile = { count, allowedTypes, costPerTaken, shuffleRemainder,
        ...(maxTaken === undefined ? {} : { maxTaken }) };
      const origin = bindStackInspectionOrigin(state,
        host.hiddenZone.searchActivationTargetHost(state).cards.definitionFor(sourceCardId),
        sourceCardId, authority, profile);
      if (origin.sourceDefinitionId !== sourceDefinitionId)
        throw Error("stack_inspection_origin_invalid");
      const result = startLookTopStackTakeMatchingActivation(
        { ...host.hiddenZone.searchActivationTargetHost(state), ...(legalAction ? { legalAction } : {}) },
        { sourceCardId, sourceDefinitionId, ...profile, revealTakenToCorp },
      );
      // Every successful actual start reserves once, including an empty installation.
      const cursor = output.reserveStart();
      if (state.pendingChoice) {
        state.pendingChoice.stackInspectionOrigin = origin;
        state.pendingChoice.stackInspectionChronicle = cursor;
      }
      const openingEffect = {
        effectId: `stack_inspection:${cursor.originStateVersion}:${cursor.startId}`,
        kind: "look_top_stack_take_matching" as const,
        visibility: "public" as const,
        side: "runner" as const,
        amount: origin.lookedCount,
        sourceDefinitionId,
      };
      output.reportStackInspection({
        cursor, sourceDefinitionId, openingEffectRef: openingEffect.effectId,
        facts: { phase: origin.lookedCount === 0 ? "empty" : "opened", lookedCount: origin.lookedCount },
      });
      return { ...result, openingEffect };
    },
    startLookTopStackTakeOneArrangeRestChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      count,
    ) =>
      startCardImplementationLookTopStackTakeOneArrangeRestChoice(
        host.hiddenZone.arrangeChoiceHandlerHost(state, legalAction),
        { sourceCardId, sourceDefinitionId, count },
      ),
    trashOwnInstalledCardTargetCount: (state) =>
      host.cards.runnerInstalledCardIds(state).length,
    trashGripCardTargetCount: (state) => state.runner.grip.length,
    startTrashOwnInstalledCardsForCreditsChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      min,
      max,
      gainPerTrashed,
    ) =>
      startCardImplementationTrashOwnInstalledCardsForCreditsChoice(
        host.hiddenZone.nonSearchChoiceHandlerHost(state, legalAction),
        { sourceCardId, sourceDefinitionId, min, max, gainPerTrashed },
      ),
    startTrashCardsFromGripForCreditsChoice: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      max,
      gainPerTrashed,
    ) =>
      startCardImplementationTrashCardsFromGripForCreditsChoice(
        host.hiddenZone.nonSearchChoiceHandlerHost(state, legalAction),
        { sourceCardId, sourceDefinitionId, max, gainPerTrashed },
      ),
    shuffleGripTrashAndStackThenDraw: (
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      drawCount,
      removePlayedCardFromGame,
    ) =>
      host.callbacks.shuffleGripTrashAndStackThenDrawForCardImplementation(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        drawCount,
        removePlayedCardFromGame,
      ),
  };
}
