import { CORP_ICE_REDISTRIBUTION } from "../play/corp-ice-redistribution";
import { CORP_BURN_HOSTED_ICE, resolveCorpHostedIceTrashSubroutine } from "../run/corp-hosted-ice-trash-subroutine";
import { CORP_ARCHIVES_ICE_HOST_REZ } from "../rez/corp-archives-ice-host-rez";
import { CORP_START_ICE_CONVOY, resolveCorpStartIceConvoy } from "../play/corp-start-ice-convoy";
import { RUNNER_CONNECTION_UPKEEP } from "../turn/runner-connection-programme";
import {
  LOCAL_INSTALL_DIE_ADVANCE,
  resolveCorpLocalInstallAdvance,
} from "../install/corp-local-install-die";
import {
  CORP_HQ_INSTALL_SEQUENCE,
  resolveCorpHqInstallSequence,
} from "../install/corp-hq-install-sequence";
import { resolveDamageControlReaction } from "../corp/damage-control-reactions";
import {
  resolveDamageControlVirusChoice,
  DAMAGE_CONTROL_VIRUS_CHOICE,
} from "../corp/damage-control-virus-choice";
import { resolveRunnerStackRecall } from "../play/corp-operation-stack-recall";
import { RUNNER_STACK_RECALL_CHOICE } from "../state/runner-stack-recall";
import {
  isNegotiatedExchangeSource,
  resolveNegotiatedExchange,
} from "./negotiated-exchange";
import type { ChoiceRequest, LegalAction, PlayerAction } from "@netgrid/shared";
import type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";

export function dispatchPendingChoiceToDomains(
  host: PendingChoiceResolutionHost,
  choice: ChoiceRequest,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): boolean {
  const state = host.state;
  if (choice.source.startsWith(CORP_ICE_REDISTRIBUTION)) {
    if (!host.corp.resolveCorpIceRedistribution) throw Error("corp_ice_redistribution_runtime_missing");
    host.corp.resolveCorpIceRedistribution(state, legalAction, playerAction);
    return true;
  }
  if (choice.source.startsWith(CORP_BURN_HOSTED_ICE)) {
    resolveCorpHostedIceTrashSubroutine(state, legalAction, playerAction);
    return true;
  }
  if (choice.source.startsWith(CORP_ARCHIVES_ICE_HOST_REZ)) {
    if (!host.corp.resolveCorpArchivesIceHostRez) throw Error("archives_ice_host_rez_runtime_missing");
    host.corp.resolveCorpArchivesIceHostRez(state, legalAction, playerAction);
    return true;
  }
  if (choice.source === CORP_START_ICE_CONVOY) {
    resolveCorpStartIceConvoy(state, legalAction, playerAction);
    host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return true;
  }
  if (choice.source === RUNNER_CONNECTION_UPKEEP) {
    host.turn.resolveRunnerConnectionUpkeep(state,legalAction,playerAction);
    if (!state.pendingChoice)
      host.turn.resumeRunnerStartOfTurnOrdering(state,legalAction);
    return true;
  }
  if (choice.source === LOCAL_INSTALL_DIE_ADVANCE) {
    resolveCorpLocalInstallAdvance(state, legalAction, playerAction);
    return true;
  }
  if (choice.source === CORP_HQ_INSTALL_SEQUENCE) {
    resolveCorpHqInstallSequence(state, legalAction, playerAction);
    return true;
  }
  if (
    resolveDamageControlReaction(
      state,
      legalAction,
      playerAction,
      host.lifecycle.trashCorpInstalledCardToArchives,
      host.lifecycle.resumeDamageControlEncounter,
      host.lifecycle.resumeGoldenMasterAfterDamageControl,
    )
  )
    return true;
  if (choice.source === DAMAGE_CONTROL_VIRUS_CHOICE) {
    resolveDamageControlVirusChoice(state, legalAction, playerAction);
    return true;
  }
  if (choice.source === RUNNER_STACK_RECALL_CHOICE) {
    resolveRunnerStackRecall(state, legalAction, playerAction);
    return true;
  }
  if (isNegotiatedExchangeSource(choice.source)) {
    resolveNegotiatedExchange(state, legalAction, playerAction);
    return true;
  }
  const hiddenZoneArrangeChoice = host.hiddenZone.handleHiddenZoneArrangeChoice(
    state,
    legalAction,
    playerAction,
  );
  if (hiddenZoneArrangeChoice.handled) return true;
  const resumesRunnerStartOrdering = choice.source.startsWith(
    "runner.installed_resource_trash_for_credits:",
  );
  const hiddenZoneNonSearchChoice =
    host.hiddenZone.handleHiddenZoneNonSearchChoice(
      state,
      legalAction,
      playerAction,
    );
  if (hiddenZoneNonSearchChoice.handled) {
    if (resumesRunnerStartOrdering && !state.pendingChoice)
      host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
    return true;
  }
  const resumesCorpStartOrderingAfterCorpZone = choice.source.startsWith(
    "p3_36.show_hq_agendas_for_credits:",
  );
  const corpZoneChoice = host.hiddenZone.handleCorpZoneChoice(
    state,
    legalAction,
    playerAction,
  );
  if (corpZoneChoice.handled) {
    if (resumesCorpStartOrderingAfterCorpZone && !state.pendingChoice)
      host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return true;
  }
  const corpInstallRezSequenceChoice =
    host.corp.handleCorpInstallRezSequenceChoice(
      state,
      legalAction,
      playerAction,
    );
  if (corpInstallRezSequenceChoice.handled) return true;
  const resumesCorpStartOrdering = choice.source.startsWith(
    "scored_agenda.start_draw_choice",
  );
  const scoredAgendaFlowChoice = host.corp.handleScoredAgendaFlowChoice(
    state,
    legalAction,
    playerAction,
  );
  if (scoredAgendaFlowChoice.handled) {
    if (resumesCorpStartOrdering && !state.pendingChoice)
      host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    return true;
  }
  if (host.hiddenZone.isHiddenZoneChoiceSource(choice.source)) {
    host.hiddenZone.resolveP358HiddenReplacementChoice(
      state,
      legalAction,
      playerAction,
    );
    return true;
  }
  const hiddenZoneSearchChoice = host.hiddenZone.handleHiddenZoneSearchChoice(
    state,
    legalAction,
    playerAction,
  );
  if (hiddenZoneSearchChoice.handled) {
    if (hiddenZoneSearchChoice.deletePendingChoice) delete state.pendingChoice;
    return true;
  }
  return false;
}
