import { CORP_MAINTENANCE_PAIR_STRAIN_REPAIR, resolveMaintenancePairStrainRepair } from "../play/corp-maintenance-pair-strain-repair";
import {
  CORP_START_OVERLOAD_ADVANCE,
  resolveCorpStartOverloadAdvance,
} from "../turn/corp-start-overload-advance";
import {
  resolveRunnerStartGripOverload,
  RUNNER_START_INSTALL_OVERLOAD,
} from "../install/runner-start-grip-install";
import { FORT_TRASH_DAMAGE_CHOICE, resolveFortTrashDamageChoice } from "../run/fort-trash-damage";
import { isRunnerRunCounterBypassChoice } from "../run/runner-run-counter-bypass";
import {
  resolveRunnerSelectedTrashChoice,
  RUNNER_SELECTED_TRASH_SOURCE,
} from "../run/runner-selected-trash-subroutine";
import {
  TRASHED_PROGRAM_RESERVE_CHOICE,
  resolveTrashedProgramReserveChoice,
} from "../install/trashed-program-reserve";
import { CORP_START_SUBTYPE_STRAIN_REPAIR, resolveCorpStartSubtypeStrainRepair } from "../turn/corp-start-subtype-strain-repair";
import { ACCESSED_ICE_INSTALLATION } from "../access/accessed-ice-installation";
import { SELECTIVE_VIRUS_REMOVAL_CHOICE } from "@netgrid/shared";
import { resolveSelectiveVirusRemoval } from "../play/corp-selective-virus-removal";
import {
  PAID_RD_MAINTENANCE_SEARCH,
  completePaidRdMaintenanceSearch,
} from "../corp/scored-agenda/paid-rd-maintenance-search";
import { isCounterSabotageChoice } from "../run/successful-run-counter-sabotage";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { DECK_HOST_SWITCH_CHOICE } from "@netgrid/shared";
import { RUNNER_BAD_PUBLICITY_RESPONSE } from "./runner-bad-publicity-prevention";
import { INSTALLED_ICE_TRASH_PROTECTION } from "../run/installed-ice-trash-protection";
import { PAID_BREAK_COUNTERTRACE } from "../run/paid-break-countertrace";
import { RESOURCE_CONTROL_DISCARD_SOURCE } from "../corp/resource-control-draw";
import {
  CORP_PROGRAM_INSTALL_MARKER,
  resolveCorpProgramInstallMarker,
} from "../install/corp-program-install-marker";
import { RUNNER_TEMPORARY_CONNECTION_CHOICE } from "./runner-stack-connection-choice";
import { RUNNER_UNINSTALL_FOR_STACK_INSTALL } from "./runner-uninstall-for-stack-install";
import {
  BAD_PUBLICITY_TRADE_SOURCE,
  resolveBadPublicityTrade,
} from "./bad-publicity-trade";
import { TEMPORARY_NAMED_ICE_REZ_CHOICE } from "../turn/temporary-named-ice-rez";
import { RUNNER_END_PROGRAM_ROLL_SOURCE } from "../turn/runner-end-program-roll";
import {
  RUNNER_HARDWARE_RESERVE_ROLL_SOURCE,
  resolveRunnerHardwareReserveRoll,
} from "../turn/runner-hardware-reserve-roll";
import {
  INSTALLED_ICE_SWAP_SOURCE,
  SWAPPED_ICE_OPTIONAL_REZ_SOURCE,
} from "../play/installed-ice-swap-then-rez";
import {
  CORP_PAID_RUN_CHOICE,
  RANDOM_FORT_OR_JACK_OUT_CHOICE,
} from "../run/corp-paid-run-subroutine";
import { MULTICOMPILE_CHOICE } from "../play/corp-operation-paid-multicompile";
import {
  CORP_ROOT_SUPPORT_INSTALL,
  CORP_ROOT_SUPPORT_REZ,
} from "../install/corp-sysop-root-support";
import { PRINTED_FORT_ADVANCE_CHOICE } from "../run/printed-fort-advance";
import {
  isLicenseArchivesShuffleChoice,
  resolveLicenseArchivesShuffle,
} from "../install/runner-rd-trash-license";
import {
  isRunnerLicenseTrashChoice,
  isRunnerLicenseHardwareInstallChoice,
  resolveRunnerLicenseTrashChoice,
} from "../install/runner-license-trash";
import { CORP_RUN_START_COUNTER_REZ } from "../run/corp-run-start-counter-rez";
import { SCORED_RUN_START_TAG_TOLL } from "../run/scored-run-start-tag-toll";
import {
  resolveTerritoryUpkeep,
  TERRITORY_UPKEEP,
} from "../turn/runner-territory";
import { resolveDiscardPriceHqInspection } from "../turn/runner-discard-price-hq-inspection";
import {
  DISCARD_PRICE_HQ_SELECT,
  DISCARD_PRICE_HQ_VIEW,
} from "@netgrid/shared";
import { SUCCESSFUL_RUN_HQ_OPERATION_REVIEW } from "@netgrid/shared";
import { isMatchedHandDiscardSource } from "../../ability-engine/matched-hand-discard-window";
import { resolveMatchedHandDiscard } from "./matched-hand-discard";
import {
  ENCOUNTER_STRENGTH_COPY_SOURCE,
  resolveEncounterStrengthCopy,
} from "../run/encounter-strength-copy";
import {
  isRunnerStartInspectionChoice,
  resolveRunnerStartInspection,
} from "../turn/runner-start-private-inspection";
import {
  HACK_COUNTER_DECAY_SOURCE,
  resolveHackCounterDecayChoice,
} from "../run/hack-counter-run-end";
import { resolveCorpMaintenanceReward } from "../turn/corp-maintenance-rewards";
import { HAND_DISCARD_SOURCE } from "../../ability-engine/hand-discard";
import { resolveCardEffectDiscard } from "./card-effect-discard";
import {
  CORP_ROOT_DEPARTURE_DISCARD,
  resolveCorpRootDepartureDiscard,
} from "../install/corp-root-departure";
import {
  PRINTED_DRAW_SOURCE,
  resolvePrintedDrawChoice,
} from "../run/printed-die-reward";
import { INSTALLED_BREAKER_COUNTER_SOURCE } from "@netgrid/shared";
import { resolveInstalledBreakerCounterChoice } from "../run/installed-breaker-strength-counters";
import { ON_PLAY_TAG_CHOICE } from "../../ability-engine/runner-onplay-continuation-state";
import { resolveOnPlayTagChoice } from "./on-play-tag-removal";
import { resolveGripHardwareReveal } from "./on-play-hardware-reveal";
import { resolveFreeMaintenanceChoice } from "./on-play-free-maintenance";
import {
  ON_PLAY_FREE_MAINTENANCE_CHOICE,
  ON_PLAY_HARDWARE_REVEAL_CHOICE,
} from "../../ability-engine/runner-onplay-continuation-state";
import {
  NORMAL_ADVANCE_REWARD_SOURCE,
  resolveNormalAdvanceReward,
} from "../turn/normal-advance-rewards";
import {
  isEncounterAugmentationSource,
  resolveEncounterAugmentation,
} from "../run/encounter-augmentation";
import { resolveRunnerRunStartExposureChoice } from "../run/run-start-exposure";
import {
  readCorpSuccessfulRunInterventionSource,
  RUNNER_RUN_START_EXPOSURE_SOURCE,
} from "@netgrid/shared";
import {
  UNIQUE_CLEANUP_SOURCE,
  resolveUniqueCheckpoint,
} from "../checkpoints/unique-checkpoint";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { resumeCorpArchivesRootRezAfterUnique } from "../install/corp-archives-root-install";
import type {
  CardCreditGainContinuation,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { resolveInvestmentFirmCreditGainChoice } from "../economy/credit-gain";

import {
  ORDERED_PROGRAM_UPKEEP,
  resolveOrderedProgramUpkeep,
} from "../turn/runner-ordered-program-host";
import type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";
import { MissingChoiceResolverError } from "./choice-validation";
import {
  resolveReplacementChoiceAndResume,
  tryResolveDamageChoice,
  resumeDamageContinuations,
} from "./pending-choice-damage";
import { resumeFirstDamageRewards } from "../damage/first-damage-rewards";
import { dispatchPendingChoiceToDomains } from "./pending-choice-domain-dispatch";
import { resumeTagAvoidanceDraws } from "../damage/prevention-window";
import {
  RUN_TAG_RECEIPT_REMOVAL_SOURCE,
  resolveRunTagReceiptRemoval,
} from "../damage/run-tag-receipt-removal";
import { MAINTENANCE_WEAR_SOURCE, resolveMaintenanceWearChoice } from "../turn/normal-maintenance-followup";
import { resumeTagDamageReactions } from "../damage/damage-core";
export type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";

export function resolvePendingChoice(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const resumeTurn = host.state.pendingFirstDamageRewards?.resumeTurn;
  const hadDamageRewards = !!host.state.pendingFirstDamageRewards;
  resolvePendingChoiceDomain(host, legalAction, playerAction);
  if (hadDamageRewards) {
    resumeFirstDamageRewards(host.state, legalAction);
    if (!host.state.pendingFirstDamageRewards) {
      resumeDamageContinuations(host, legalAction);
      if (!host.state.winner && !host.state.pendingChoice) {
        if (resumeTurn === "runner_start")
          host.turn.resumeRunnerStartOfTurnOrdering(host.state, legalAction);
        if (resumeTurn === "runner_end") {
          if (!host.turn.resumeRunnerEndTurnAfterDamage)
            throw new MissingChoiceResolverError(
              "runner.end.damage_continuation",
            );
          host.turn.resumeRunnerEndTurnAfterDamage(host.state, legalAction);
        }
      }
    }
  }
  while (
    !host.state.winner &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow
  ) {
    const frame = host.state.tagAvoidanceDrawFrames?.at(-1),
      tag = host.state.pendingAddTagContinuation;
    resumeTagAvoidanceDraws(host.state, legalAction);
    if (resumeTagDamageReactions(host.state, legalAction) || host.state.winner)
      break;
    if (
      !host.state.pendingChoice &&
      !host.state.eventModificationWindow &&
      host.state.pendingAddTagContinuation
    )
      host.replacement.resumeAddTagContinuation(host.state, legalAction);
    if (
      frame === host.state.tagAvoidanceDrawFrames?.at(-1) &&
      tag === host.state.pendingAddTagContinuation
    )
      break;
  }
  if (
    host.state.run?.runStartExposure?.stage === "optional_exposure" &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  )
    host.run.resumeRunStart(host.state, legalAction);
  if (
    host.state.pendingCorpMulticompile &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  ) {
    if (!host.corp.resumeMulticompileSubtype)
      throw new MissingChoiceResolverError(
        "corp.multicompile_subtype_continuation",
      );
    host.corp.resumeMulticompileSubtype(host.state, legalAction);
  }
  if (
    host.state.pendingSwappedIceRez &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  )
    host.corp.resumeInstalledIceSwapRez?.(host.state, legalAction);
  if (
    host.state.deferredRunnerDamage?.endingSide &&
    !host.state.pendingChoice
  ) {
    if (!host.turn.resumeTurnEndDeferredDamage)
      throw new MissingChoiceResolverError("turn.end.deferred_runner_damage");
    host.turn.resumeTurnEndDeferredDamage(host.state, legalAction);
  }
}

function resolvePendingChoiceDomain(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = host.state;
  if (state.pendingChoice?.source === SELECTIVE_VIRUS_REMOVAL_CHOICE) {
    resolveSelectiveVirusRemoval(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === ACCESSED_ICE_INSTALLATION) {
    if (!host.run.resolveAccessedIceInstallation)
      throw new MissingChoiceResolverError(ACCESSED_ICE_INSTALLATION);
    host.run.resolveAccessedIceInstallation(state, legalAction, playerAction);
    return;
  }
  if (isCounterSabotageChoice(state.pendingChoice?.source)) {
    if (!host.access.resolveSuccessfulRunCounterSabotage)
      throw new MissingChoiceResolverError(state.pendingChoice!.source);
    host.access.resolveSuccessfulRunCounterSabotage(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === DECK_HOST_SWITCH_CHOICE) {
    if (!host.runner.resolveRunnerDeckHostSwitch)
      throw new MissingChoiceResolverError(DECK_HOST_SWITCH_CHOICE);
    host.runner.resolveRunnerDeckHostSwitch(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === INSTALLED_ICE_TRASH_PROTECTION) {
    if (!host.lifecycle.resolveInstalledIceTrashAttempt)
      throw new MissingChoiceResolverError(INSTALLED_ICE_TRASH_PROTECTION);
    host.lifecycle.resolveInstalledIceTrashAttempt(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (isRunnerRunCounterBypassChoice(state.pendingChoice?.source)) {
    if (!host.run.resolveRunnerRunCounterBypassChoice)
      throw new MissingChoiceResolverError(state.pendingChoice!.source);
    host.run.resolveRunnerRunCounterBypassChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === PAID_BREAK_COUNTERTRACE) {
    if (!host.run.resolvePaidBreakerCountertraceChoice)
      throw new MissingChoiceResolverError(PAID_BREAK_COUNTERTRACE);
    host.run.resolvePaidBreakerCountertraceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === CORP_PROGRAM_INSTALL_MARKER) {
    resolveCorpProgramInstallMarker(state, legalAction, playerAction);
    return;
  }

  if (
    state.pendingChoice?.source === INSTALLED_ICE_SWAP_SOURCE ||
    state.pendingChoice?.source === SWAPPED_ICE_OPTIONAL_REZ_SOURCE
  ) {
    if (!host.corp.resolveInstalledIceSwapChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.corp.resolveInstalledIceSwapChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === ORDERED_PROGRAM_UPKEEP) {
    resolveOrderedProgramUpkeep(state, legalAction, playerAction);
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (state.pendingChoice?.source === RUNNER_HARDWARE_RESERVE_ROLL_SOURCE) {
    resolveRunnerHardwareReserveRoll(state, legalAction, playerAction);
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (state.pendingChoice?.source === TEMPORARY_NAMED_ICE_REZ_CHOICE) {
    if (!host.turn.resolveTemporaryNamedIceRez)
      throw new MissingChoiceResolverError(TEMPORARY_NAMED_ICE_REZ_CHOICE);
    host.turn.resolveTemporaryNamedIceRez(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === RUNNER_END_PROGRAM_ROLL_SOURCE) {
    host.runner.resolveRunnerEndProgramRoll(state, legalAction, playerAction);
    if (!host.turn.resumeRunnerEndTurnAfterDamage)
      throw new MissingChoiceResolverError(RUNNER_END_PROGRAM_ROLL_SOURCE);
    host.turn.resumeRunnerEndTurnAfterDamage(state, legalAction);
    return;
  }
  if (state.pendingChoice?.source === RUNNER_TEMPORARY_CONNECTION_CHOICE) {
    host.runner.resolveRunnerTemporaryConnectionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === RUNNER_UNINSTALL_FOR_STACK_INSTALL) {
    host.runner.resolveRunnerUninstallForStackInstall(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === RUNNER_BAD_PUBLICITY_RESPONSE) {
    if (!host.corp.resolveRunnerBadPublicityResponse)
      throw new MissingChoiceResolverError(RUNNER_BAD_PUBLICITY_RESPONSE);
    host.corp.resolveRunnerBadPublicityResponse(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice?.source === BAD_PUBLICITY_TRADE_SOURCE) {
    resolveBadPublicityTrade(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === TERRITORY_UPKEEP) {
    resolveTerritoryUpkeep(
      state,
      legalAction,
      playerAction,
      trashRunnerInstalledCardToHeap,
    );
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (isRunnerStartInspectionChoice(state.pendingChoice?.source)) {
    if (resolveRunnerStartInspection(state, legalAction, playerAction))
      host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (
    state.pendingChoice?.source === RUNNER_RUN_START_EXPOSURE_SOURCE ||
    state.pendingChoice?.runnerRunStartExposure !== undefined
  ) {
    resolveRunnerRunStartExposureChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice?.source === UNIQUE_CLEANUP_SOURCE) {
    resolveUniqueCheckpoint(
      state,
      legalAction,
      playerAction,
      (side, id, action) => {
        if (side === "runner")
          trashRunnerInstalledCardToHeap(state, id, action);
        else host.lifecycle.trashCorpInstalledCardToArchives(state, id, action);
      },
      (choice, originAction, trashedIds) => {
        if (choice.source === "corp.archives_root_install_rez") {
          resumeCorpArchivesRootRezAfterUnique(
            state,
            choice,
            originAction,
            trashedIds,
          );
          return;
        }
        state.pendingChoice = {
          ...choice,
          ...(choice.continuation
            ? {
                continuation: {
                  ...choice.continuation,
                  createdAtStateVersion: state.stateVersion + 1,
                },
              }
            : {}),
        };
      },
    );
    return;
  }
  if (state.pendingChoice?.source === "corp_start.hosted_credit_withdrawal") {
    if (!host.cardImplementation.resolveHostedCreditWithdrawal)
      throw Error("hosted_credit_withdrawal_owner_missing");
    host.cardImplementation.resolveHostedCreditWithdrawal(
      state,
      legalAction,
      playerAction,
    );
    if (!state.pendingChoice)
      host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return;
  }
  const choiceId = String(legalAction.payload?.choiceId ?? "");
  if (!state.pendingChoice || state.pendingChoice.choiceId !== choiceId)
    throw new Error("Diese Choice ist nicht offen.");
  if (state.pendingChoice.source === SUCCESSFUL_RUN_HQ_OPERATION_REVIEW) {
    if (!host.access.resolveSuccessfulRunHqOperationReview)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.access.resolveSuccessfulRunHqOperationReview(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source === DISCARD_PRICE_HQ_SELECT ||
    state.pendingChoice.source === DISCARD_PRICE_HQ_VIEW
  ) {
    resolveDiscardPriceHqInspection(state, legalAction, playerAction);
    return;
  }
  if (isMatchedHandDiscardSource(state.pendingChoice.source)) {
    resolveMatchedHandDiscard(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === HACK_COUNTER_DECAY_SOURCE) {
    resolveHackCounterDecayChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === ON_PLAY_HARDWARE_REVEAL_CHOICE) {
    resolveGripHardwareReveal(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === CORP_MAINTENANCE_PAIR_STRAIN_REPAIR) {
    resolveMaintenancePairStrainRepair(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === ON_PLAY_FREE_MAINTENANCE_CHOICE) {
    resolveFreeMaintenanceChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === ON_PLAY_TAG_CHOICE) {
    resolveOnPlayTagChoice(state, legalAction, playerAction);
    return;
  }
  if (
    ["corp.ice_reserve_score", "corp_start.ice_reserve"].includes(
      state.pendingChoice.source,
    )
  ) {
    const turnStart = state.pendingChoice.source === "corp_start.ice_reserve";
    if (!host.hiddenZone.resolveIceReserveLifecycle)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveIceReserveLifecycle(
      state,
      legalAction,
      playerAction,
    );
    if (turnStart && !state.pendingChoice)
      host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (state.pendingChoice.source === TRASHED_PROGRAM_RESERVE_CHOICE) {
    resolveTrashedProgramReserveChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === FORT_TRASH_DAMAGE_CHOICE) {
    resolveFortTrashDamageChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "runner_start.reserve_trade") {
    if (!host.hiddenZone.resolveReserveTrade)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveReserveTrade(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === RUNNER_START_INSTALL_OVERLOAD) {
    resolveRunnerStartGripOverload(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "runner.install_then_central_run") {
    if (!host.hiddenZone.resolveInstallThenCentralRun)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveInstallThenCentralRun(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === "runner.draw_then_optional_grip_install") {
    if (!host.hiddenZone.resolveRunnerDrawInstall)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveRunnerDrawInstall(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === NORMAL_ADVANCE_REWARD_SOURCE) {
    resolveNormalAdvanceReward(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === MAINTENANCE_WEAR_SOURCE) {
    resolveMaintenanceWearChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === RUN_TAG_RECEIPT_REMOVAL_SOURCE) {
    resolveRunTagReceiptRemoval(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "damage.first_suffered_draw") {
    if (!host.hiddenZone.resolveFirstDamageDrawChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveFirstDamageDrawChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source === "maintenance.normal_completion_draw" ||
    state.pendingChoice.source === "installation.first_reinstallation_draw"
  ) {
    if (!host.hiddenZone.resolveNormalMaintenanceDrawChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveNormalMaintenanceDrawChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === ENCOUNTER_STRENGTH_COPY_SOURCE) {
    resolveEncounterStrengthCopy(state, legalAction, playerAction);
    return;
  }
  if (isEncounterAugmentationSource(state.pendingChoice.source)) {
    resolveEncounterAugmentation(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "maintenance.corp_completion") {
    resolveCorpMaintenanceReward(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "corp.rez_ice_subtype") {
    if (!host.corp.resolveRezSubtypeChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.corp.resolveRezSubtypeChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === CORP_RUN_START_COUNTER_REZ) {
    if (!host.run.resolveCorpRunStartCounterRez)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolveCorpRunStartCounterRez(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === SCORED_RUN_START_TAG_TOLL) {
    if (!host.run.resolveScoredRunStartTagToll)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolveScoredRunStartTagToll(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "successful_run.tag_toll") {
    if (!host.run.resolveSuccessfulRunTagToll)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolveSuccessfulRunTagToll(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source === "successful_run.search_stack_hardware" ||
    state.pendingChoice.source === "successful_run.install_stack_hardware"
  ) {
    if (!host.access.resolveRunHardwareSearch)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.access.resolveRunHardwareSearch(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "successful_run.return_spare_part") {
    if (!host.access.resolveSuccessfulRunSparePart)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.access.resolveSuccessfulRunSparePart(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "successful_run.program_reserve") {
    if (!host.access.resolveProgramReserve)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.access.resolveProgramReserve(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "successful_run.tags_for_credits") {
    if (!host.access.resolveSuccessfulRunTagCredits)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.access.resolveSuccessfulRunTagCredits(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === "successful_run.corp_ice_strain") {
    if (!host.hiddenZone.resolveCorpSuccessfulRunIceStrain)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveCorpSuccessfulRunIceStrain(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === "successful_run.corp_root_to_hq") {
    if (!host.hiddenZone.resolveCorpRootToHq)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.hiddenZone.resolveCorpRootToHq(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "corp.exchange_rezzed_upgrade_from_rd") {
    if (!host.hiddenZone.resolveUpgradeExchange)
      throw Error("upgrade_exchange_owner_missing");
    host.hiddenZone.resolveUpgradeExchange(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "corp.install_hq_upgrades_same_fort") {
    if (!host.hiddenZone.resolveHqUpgradeInstall)
      throw Error("hq_upgrade_install_choice_owner_missing");
    host.hiddenZone.resolveHqUpgradeInstall(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("corp_hand_archive.")) {
    if (!host.hiddenZone.resolveCorpHandArchiveChoice)
      throw Error("corp_hand_archive_choice_owner_missing");
    host.hiddenZone.resolveCorpHandArchiveChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.continuation?.family === "corp_ice_rez_payment") {
    host.corp.resolveIceRezPaymentChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source === CORP_PAID_RUN_CHOICE ||
    state.pendingChoice.source === RANDOM_FORT_OR_JACK_OUT_CHOICE
  ) {
    if (!host.run.resolveCorpPaidRunSubroutineChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolveCorpPaidRunSubroutineChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === PAID_RD_MAINTENANCE_SEARCH) {
    completePaidRdMaintenanceSearch(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === MULTICOMPILE_CHOICE) {
    if (!host.corp.resolveMulticompile)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.corp.resolveMulticompile(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source === CORP_ROOT_SUPPORT_INSTALL ||
    state.pendingChoice.source === CORP_ROOT_SUPPORT_REZ
  ) {
    if (!host.run.resolveCorpRootSupportChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolveCorpRootSupportChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === PRINTED_FORT_ADVANCE_CHOICE) {
    if (!host.run.resolvePrintedFortAdvanceChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolvePrintedFortAdvanceChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source.startsWith(PRINTED_DRAW_SOURCE + ":")) {
    resolvePrintedDrawChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source === "printed_subroutine.mode" ||
    state.pendingChoice.source === "printed_subroutine.payment"
  ) {
    if (!host.run.resolvePrintedSubroutineChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.run.resolvePrintedSubroutineChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source === "card_implementation.fort_capacity_cleanup"
  ) {
    host.lifecycle.resolveFortCapacityCleanupChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === "setup.mulligan") {
    host.setup.resolveSetupMulliganChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === HAND_DISCARD_SOURCE) {
    resolveCardEffectDiscard(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === CORP_ROOT_DEPARTURE_DISCARD) {
    resolveCorpRootDepartureDiscard(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === "discard_phase") {
    host.setup.resolveDiscardChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("v121.replacement")) {
    resolveReplacementChoiceAndResume(host, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source === CORP_START_OVERLOAD_ADVANCE) {
    resolveCorpStartOverloadAdvance(state, legalAction, playerAction);
    host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (state.pendingChoice.source === CORP_START_SUBTYPE_STRAIN_REPAIR) {
    resolveCorpStartSubtypeStrainRepair(state, legalAction, playerAction);
    host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("corp_start.order:")) {
    host.turn.resolveCorpStartOfTurnOrderChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("corp_start.rez:")) {
    host.turn.resolveCorpStartOfTurnRezChoice(state, legalAction, playerAction);
    return;
  }
  if (
    tryResolveDamageChoice(host, state.pendingChoice, legalAction, playerAction)
  )
    return;
  if (
    state.pendingChoice.source.startsWith("hidden_resource.post_meat_damage")
  ) {
    host.run.resolvePostMeatDamageHiddenResourceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("corp.start_of_run_redirect") ||
    state.pendingChoice.source.startsWith("corp.start_of_run_self_ice_move:")
  ) {
    host.run.resolveStartOfRunFortUtilityChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("runner_run_start.order:")) {
    const suspended = host.run.resolveRunnerRunStartOrderChoice(
      state,
      legalAction,
      playerAction,
    );
    if (!suspended) {
      const damageSuspended = host.run.applyRunnerTraceCounterRunStartEffects(
        state,
        legalAction,
      );
      if (!damageSuspended && !state.winner && state.run)
        host.run.resumeRunStart(state, legalAction);
    }
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      INSTALLED_BREAKER_COUNTER_SOURCE + ":",
    )
  ) {
    resolveInstalledBreakerCounterChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.classic_deflector",
    )
  ) {
    host.run.resolveClassicDeflectorChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source.startsWith("trace_success.hardware_wrecker:")
  ) {
    host.run.resolveTraceHardwareWreckerTargetChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(RUNNER_SELECTED_TRASH_SOURCE + ":")
  ) {
    resolveRunnerSelectedTrashChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.trash_installed_program",
    )
  ) {
    host.run.resolveTrashProgramChoice(state, legalAction, playerAction);
    if (
      !state.pendingChoice &&
      !state.eventModificationWindow &&
      state.pendingTraceProgramTrashContinuation
    )
      host.run.resumeTraceProgramTrashContinuation(state, legalAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("investment_firm.credit_gain:")) {
    const continuation: CardCreditGainContinuation | undefined =
      state.pendingCorpCreditGainReplacement?.continuation;
    resolveInvestmentFirmCreditGainChoice(state, legalAction, playerAction);
    if (continuation)
      host.replacement.resumeCardCreditGainContinuation(
        state,
        legalAction,
        continuation,
      );
    return;
  }
  if (
    state.trace ||
    state.pendingChoice.source === "card_effect.optional_trace"
  ) {
    host.trace.resolveTraceChoice(state, legalAction, playerAction);
    return;
  }
  if (
    dispatchPendingChoiceToDomains(
      host,
      state.pendingChoice,
      legalAction,
      playerAction,
    )
  )
    return;
  if (
    state.pendingChoice.source.startsWith("runner_program_trash_before_install")
  ) {
    host.runner.resolveRunnerProgramTrashBeforeInstallChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("runner_start.order:")) {
    host.turn.resolveRunnerStartOfTurnOrderChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("runner.checkpoint_memory_cleanup:")
  ) {
    host.runner.resolveRunnerMemoryCheckpointChoice(
      state,
      legalAction,
      playerAction,
    );
    if (
      state.runnerTurnFlags?.orderedProgramStartMemoryPending &&
      state.runner.memoryUsed <= runnerMemoryLimit(state)
    ) {
      delete state.runnerTurnFlags.orderedProgramStartMemoryPending;
      host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    }
    return;
  }
  if (state.pendingChoice.source.startsWith("runner_start.delayed_install:")) {
    host.runner.resolveDelayedInstallStartTurnChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("v1912.delayed_install_memory:") ||
    state.pendingChoice.source.startsWith("runner.delayed_install_destination:")
  ) {
    host.runner.resolveDelayedInstallPlacementChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.multi_expose_installed_corp_cards",
    )
  ) {
    host.hiddenZone.resolveMultiExposeInstalledCorpCardsChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("corp.expose_prevention")) {
    host.hiddenZone.resolveExposePreventionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity",
    )
  ) {
    host.hiddenZone.resolveSenatorialFieldTripChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source === "scoped_exposure.choose_ice_fort" ||
    state.pendingChoice.source === "scoped_exposure.choose_one_per_fort" ||
    state.pendingChoice.source.startsWith(
      "p3_36.expose_installed_cards_review:",
    ) ||
    state.pendingChoice.source.startsWith(
      "p3_36.expose_installed_card_review:",
    ) ||
    state.pendingChoice.source.startsWith("p3_36.expose_installed_card:") ||
    state.pendingChoice.source.startsWith("p3_36.expose_installed_cards")
  ) {
    host.hiddenZone.resolveExposeInstalledCorpCardsChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("proteus.pavit_bharat_replacement") ||
    state.pendingChoice.source.startsWith(
      "card_implementation.fort_hq_replacement",
    )
  ) {
    host.hiddenZone.resolveFortHqReplacementChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "corp_installed_economy.credit_choice",
    )
  ) {
    host.hiddenZone.resolveCorpInstalledEconomyCreditChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.strategic_planning_group_draw:",
    )
  ) {
    const transaction = state.pendingCorpDraw;
    host.hiddenZone.resolveStrategicPlanningGroupDrawChoice(
      state,
      legalAction,
      playerAction,
    );
    if (transaction?.continuation)
      host.replacement.resumeCorpDrawContinuation(
        state,
        legalAction,
        transaction.continuation,
        {
          transactionId: transaction.transactionId,
          drawnCount: transaction.drawnCardIds.length,
        },
      );
    return;
  }
  if (state.pendingChoice.source.startsWith("p3_61.crash_draw")) {
    host.hiddenZone.resolveCrashEverettDrawChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source === "corp.start_turn_tag_roll") {
    host.turn.resolveSatelliteMonitorsStartChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(RESOURCE_CONTROL_DISCARD_SOURCE) ||
    state.pendingChoice.source.startsWith("runner_draw.draw_tax:") ||
    state.pendingChoice.source.startsWith("runner_draw.draw_tax_rez:")
  ) {
    host.hiddenZone.resolveRunnerDrawSequenceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source ===
    "card_implementation.runner_installed_multi_trash"
  ) {
    host.hiddenZone.resolveRunnerInstalledMultiTrashChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source ===
    "card_implementation.counter_prevention_replacement"
  ) {
    host.hiddenZone.resolveVirusCounterPreventionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.advancement_placement",
    )
  ) {
    host.hiddenZone.resolveAdvancementPlacementChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("card_implementation.hq_ice_swap")
  ) {
    host.run.resolveHqIceSwapChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.derez_rezzed_black_ice",
    )
  ) {
    host.hiddenZone.resolveDerezRezzedBlackIceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.pay_rez_cost_trash_rezzed_ice",
    )
  ) {
    host.hiddenZone.resolvePayRezCostToTrashRezzedIceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.corp_choice_rez_or_trash_ice_target",
    )
  ) {
    host.hiddenZone.resolveCorpChoiceRezOrTrashIceTargetChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.corp_choice_rez_or_trash_ice_decision",
    )
  ) {
    host.hiddenZone.resolveCorpChoiceRezOrTrashIceDecisionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.trash_unrezzed_ice",
    )
  ) {
    host.hiddenZone.resolveTrashUnrezzedIceChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.random_dice_split",
    )
  ) {
    host.hiddenZone.resolveRandomDiceSplitChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      `${host.constants.RUNNER_INSTALLED_CONNECTION_TRASH_BAD_PUBLICITY_CHOICE_SOURCE}:`,
    ) ||
    state.pendingChoice.source.startsWith(
      "card_implementation.runner_installed_connection_trash_bad_publicity:",
    )
  ) {
    host.hiddenZone.resolveRunnerInstalledConnectionTrashBadPublicityChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "runner.program_install_memory:access:",
    )
  ) {
    host.access.resolveAccessProgramInstallMemoryChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.current_access_free_trash:",
    )
  ) {
    host.access.resolveMercenaryCurrentAccessTrashChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "runner.program_install_memory:nonsearch:",
    )
  ) {
    host.hiddenZone.resolveNonSearchProgramInstallMemoryChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.pro018_grip_install_temporary_credits:",
    )
  ) {
    host.hiddenZone.resolveGripInstallTemporaryCreditChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.pro018_stack_install_run_cleanup:",
    )
  ) {
    host.hiddenZone.resolveStackInstallRunCleanupChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.secret_spend_compare",
    ) ||
    state.pendingChoice.source === "card_implementation.vacuum_link_rewind" ||
    state.pendingChoice.source === "subroutine.first_outermost_rewind"
  ) {
    host.run.resolveSecretSpendCompareChoiceInRunModule(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.paid_source_return_to_grip",
    )
  ) {
    host.hiddenZone.resolvePaidSourceReturnToGripChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("v1922.post_break_stealth_loss:")) {
    host.run.resolveHammerStealthLossChoice(state, legalAction, playerAction);
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "card_implementation.active_ice_program_trash",
    )
  ) {
    host.run.resolveActiveIceProgramTrashChoiceInRunModule(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("p3_56.pass_ice_program_trash")) {
    host.run.resolvePassRezzedIceProgramTrashChoiceInRunModule(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("rez_interrupt.jack_out")) {
    host.run.resolveRezInterruptJackOutChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("v191.incubator_transform")) {
    host.hiddenZone.resolveIncubatorTransformChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("broken_ice.virus_counter")) {
    host.run.resolveBrokenIceVirusCounterChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith(
      "runner_virus_counter_purge_replacement",
    )
  ) {
    host.hiddenZone.resolveVirusCounterPurgePreserveChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("v199.aardvark")) {
    host.run.resolveAardvarkInterceptionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    readCorpSuccessfulRunInterventionSource(state.pendingChoice.source) !==
      undefined ||
    state.pendingChoice.source.startsWith(
      "classic.indiscriminate_response_team:",
    )
  ) {
    host.run.resolveSuccessfulRunInterventionChoiceInRunModule(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("rip.access_mark:") ||
    state.pendingChoice.source.startsWith("murphy.access_mark:") ||
    state.pendingChoice.source.startsWith("proteus.return_runner_programs") ||
    state.pendingChoice.source.startsWith("classic.shock_treatment_programs")
  ) {
    host.hiddenZone.resolveRunnerProgramReturnChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("p3_35.access_payment") ||
    state.pendingChoice.source.startsWith("p3_35.access_activation")
  ) {
    host.cardImplementation.resolveCardImplementationAccessPaymentChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (
    state.pendingChoice.source.startsWith("successful_run.credit_loss_spend") ||
    state.pendingChoice.source.startsWith(
      "successful_run.credit_gain_replacement:",
    )
  ) {
    host.access.resolveSuccessfulRunCreditReplacementChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("successful_run.gypsy_rd_reveal")) {
    host.access.resolveRevealRdUntilAgendaStoreInHqChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (isLicenseArchivesShuffleChoice(state.pendingChoice.source)) {
    resolveLicenseArchivesShuffle(state, legalAction, playerAction);
    return;
  }
  if (isRunnerLicenseHardwareInstallChoice(state.pendingChoice.source)) {
    if (!host.runner.resolveRunnerLicenseHardwareInstallChoice)
      throw new MissingChoiceResolverError(state.pendingChoice.source);
    host.runner.resolveRunnerLicenseHardwareInstallChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (isRunnerLicenseTrashChoice(state.pendingChoice.source)) {
    resolveRunnerLicenseTrashChoice(state, legalAction, playerAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("p3_33.private_look")) {
    host.hiddenZone.resolveRunnerPrivateLookChoice(state, legalAction);
    return;
  }
  if (state.pendingChoice.source.startsWith("pre_access.top_rd_reorder")) {
    host.access.resolvePreAccessTopRdReorderChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("p3_34.distribute_advancement")) {
    host.cardImplementation.resolveCardImplementationAdvancementDistributionChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  if (state.pendingChoice.source.startsWith("p3_34.move_advancement")) {
    host.cardImplementation.resolveCardImplementationMoveAdvancementChoice(
      state,
      legalAction,
      playerAction,
    );
    return;
  }
  throw new MissingChoiceResolverError(state.pendingChoice.source);
}
