import { sameOrder } from "../../../mechanics/same-order";
import { requireInstallRezPlayerAction } from "./scored-agenda-sequence-host";
import {
  isChoiceSourceOf,
  bindChoiceSource,
  readCompleteChoiceBindings,
  CHRONICLE_START_SLOTS,
  isCardDefinitionId,
  readAgendaPurgePayment,
} from "@netgrid/shared";
import type {
  AgendaPurgeOrigin, AgendaPurgeReceipt, AgendaPurgeResult, ChronicleFlowCursor,
  CardInstanceId,
  ChoiceRequest,
  CorpServer,
  ServerId,
} from "@netgrid/shared";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../../mechanics/chronicle-flow-cursor";
import { makeActionId } from "../../turn/action-builders";
import { selectedChoiceIds } from "../../choices/choice-validation";
import { hiddenZoneChoicePayload } from "../../choices/hidden-zone-choice";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";
import {
  applySequencePayloadPatch,
  applySequenceResolution,
  corpSequenceContextPayload,
} from "./scored-agenda-sequence-types";

/**
 * @contract Security Purge owns the scored-agenda reveal, target-choice and
 * install/trash sequence for the top three R&D cards.
 * @authority Resolver callbacks revalidate score area, revealed order and
 * selected target servers before any R&D, server or Archives mutation.
 * @visibility Revealed definitions, target labels and counts may be public;
 * unrevealed R&D identity and private choice metadata must not leak.
 */

type SequencePayload = Record<string, string | number | boolean>;
type AgendaPurgeInstallTarget = {
  serverId: ServerId;
  variantId: string;
};
const SECURITY_PURGE_INSTALL_TARGET_CHOICE_SOURCE =
  "card_implementation.agenda_purge_install_targets";
const SECURITY_PURGE_RUNNER_REVIEW_CHOICE_SOURCE =
  "card_implementation.agenda_purge_runner_review";

export type AgendaPurgeStep =
  | "reveal_top_rd"
  | "choose_install_targets"
  | "install_and_rez_ice"
  | "trash_non_ice"
  | "complete";

const SECURITY_PURGE_STEPS = {
  revealTopRd: "reveal_top_rd",
  chooseInstallTargets: "choose_install_targets",
  installAndRezIce: "install_and_rez_ice",
  trashNonIce: "trash_non_ice",
  complete: "complete",
} satisfies Record<string, AgendaPurgeStep>;

export function isAgendaPurgeInstallTargetChoiceSource(
  source: string,
): boolean {
  return isChoiceSourceOf(source, SECURITY_PURGE_INSTALL_TARGET_CHOICE_SOURCE);
}

export function isAgendaPurgeRunnerReviewChoiceSource(source: string): boolean {
  return isChoiceSourceOf(source, SECURITY_PURGE_RUNNER_REVIEW_CHOICE_SOURCE);
}

export function resolveAgendaPurgeInstallTargets(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
): CorpInstallRezSequenceHandlerResult {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (
    !host.state.corp.scoreArea.includes(agendaId) ||
    host.cards.scoredAgendaKind(agendaId) !==
      "reveal_top_rd_install_and_rez_ice_trash_rest"
  )
    throw new Error("Security Purge ist nicht mehr in der Korp-ScoreArea.");
  const profile=host.cards.scoredAgendaForCard(agendaId);
  if (profile?.kind!=="reveal_top_rd_install_and_rez_ice_trash_rest" || !Number.isSafeInteger(profile.count) || profile.count<0) throw Error("agenda_purge_profile_invalid");
  const revealedIds = host.state.corp.rd.slice(0, profile.count);
  const scoreStateVersion=host.cards.mustInstance(agendaId).scoredAtStateVersion;
  if (host.legalAction.type!=="score_agenda" || host.legalAction.side!=="corp" || host.legalAction.payload?.cardId!==agendaId ||
    scoreStateVersion===undefined || scoreStateVersion!==host.legalAction.expiresAtStateVersion+1 || !Number.isSafeInteger(host.state.turnSerial)) throw Error("agenda_purge_score_origin_invalid");
  const origin:AgendaPurgeOrigin={sourceCardId:agendaId,sourceDefinitionId:host.cards.definitionFor(agendaId).id,scoreStateVersion,turnSerial:host.state.turnSerial!,scoreActionId:host.legalAction.actionId,revealedIds:[...revealedIds]};
  const cursor=createChronicleFlowCursor(host.state,CHRONICLE_START_SLOTS.agendaPurge);
  const revealedIceIds = agendaPurgeIceIds(host, revealedIds);
  const pendingTrashIds = revealedIds.filter(
    (cardId) => !revealedIceIds.includes(cardId),
  );
  const basePayload = agendaPurgeBasePayload(host, agendaId, revealedIds);
  if (revealedIds.length > 0) {
    host.state.pendingChoice = agendaPurgeRunnerReviewChoice(
      host,
      agendaId,
      revealedIds,
    );
    reportAgendaPurge(host,origin,cursor,{phase:"reviewOpened"});
    applySequencePayloadPatch(host.legalAction, {
      ...basePayload,
      ...hiddenZoneChoicePayload("agenda_purge_runner_review"),
      ...corpSequenceContextPayload({
        step: SECURITY_PURGE_STEPS.revealTopRd,
        revealedIceCount: revealedIceIds.length,
        pendingTrashCount: pendingTrashIds.length,
        installedIceCount: 0,
        trashedCount: 0,
        agendaPurgeRunnerReviewOpened: true,
        agendaPurgeTargetChoiceOpened: false,
        agendaPurgeTargetChoiceCount: revealedIceIds.length,
      }),
    });
    return {
      handled: true,
      stateChanged: true,
      shownCardDefinitionIds: revealedIds.map(
        (id) => host.cards.definitionFor(id).id,
      ),
      shownCount: revealedIds.length,
      resolvedPayload: host.legalAction.payload ?? {},
    };
  }
  reportAgendaPurge(host,origin,cursor,{phase:"resolved",results:[]});
  const trashedIds: CardInstanceId[] = [];
  for (const cardId of revealedIds) {
    host.zones.removeFromAllZones(cardId);
    host.zones.moveCardToArchivesFaceup(cardId);
    trashedIds.push(cardId);
  }
  return applySequenceResolution(host.legalAction, {
    result: {
      handled: true,
      installedCardIds: [],
      trashedCardIds: trashedIds,
      shownCardDefinitionIds: revealedIds.map(
        (id) => host.cards.definitionFor(id).id,
      ),
      shownCount: revealedIds.length,
    },
    stateChanged: true,
    payloadPatch: {
      ...basePayload,
      ...hiddenZoneChoicePayload("agenda_purge_rd_top3"),
      ...corpSequenceContextPayload({
        step: SECURITY_PURGE_STEPS.trashNonIce,
        revealedIceCount: 0,
        pendingTrashCount: 0,
        installedIceCount: 0,
        trashedCount: trashedIds.length,
        agendaPurgeTargetChoiceOpened: false,
        trashedDefinitionIds: trashedIds
          .map((id) => host.cards.definitionFor(id).id)
          .join(","),
      }),
    },
  });
}

export function resolveAgendaPurgeRunnerReviewChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = requireChoice(
    host,
    "Security-Purge-Runner-Anzeige ist nicht offen.",
  );
  if (host.legalAction.side !== "runner")
    throw new Error("Nur der Runner darf die Security-Purge-Anzeige beenden.");
  const { sourceCardId: agendaId, revealedCardIds: revealedIds = [], stateVersion: boundVersion } =
    readCompleteChoiceBindings(
      choice.source,
      SECURITY_PURGE_RUNNER_REVIEW_CHOICE_SOURCE,
    ) ?? {};
  if (
    !agendaId ||
    !host.state.corp.scoreArea.includes(agendaId) ||
    host.cards.scoredAgendaKind(agendaId) !==
      "reveal_top_rd_install_and_rez_ice_trash_rest"
  )
    throw new Error("Security Purge ist nicht mehr in der Korp-ScoreArea.");

  if (boundVersion!==host.state.stateVersion) throw Error("agenda_purge_choice_version_invalid");
  const {origin,cursor}=requireAgendaPurgeOrigin(host,choice,agendaId,revealedIds,"runner");
  validateAgendaPurgeRevealedCards(host, revealedIds);
  if (choice.kind!=="select_cards" || choice.visibility!=="public" || choice.minSelections!==1 || choice.maxSelections!==1 ||
    choice.options.length!==revealedIds.length+1 || agendaPurgeRevealedCardOptions(host,revealedIds).some((o,i)=>!samePurgeOption(o,choice.options[i])) ||
    !samePurgeOption({id:"done",label:"",value:"done"},choice.options.at(-1))) throw Error("agenda_purge_review_options_invalid");
  validateAgendaPurgeRunnerReviewSelection(host, choice);
  const revealedIceIds = agendaPurgeIceIds(host, revealedIds);
  const installableIceIds = agendaPurgeInstallableIceIds(
    host,
    revealedIds,
    revealedIceIds,
  );
  const pendingTrashIds = revealedIds.filter(
    (cardId) => !installableIceIds.includes(cardId),
  );

  if (installableIceIds.length > 0) {
    host.state.pendingChoice = agendaPurgeInstallTargetChoice(
      host,
      agendaId,
      revealedIds,
      installableIceIds,
    );
    reportAgendaPurge(host,origin,cursor,{phase:"targetsOpened",installableCount:installableIceIds.length});
    return applySequenceResolution(host.legalAction, {
      result: {
        handled: true,
        shownCardDefinitionIds: revealedIds.map(
          (id) => host.cards.definitionFor(id).id,
        ),
        shownCount: revealedIds.length,
      },
      stateChanged: true,
      payloadPatch: {
        ...agendaPurgeBasePayload(host, agendaId, revealedIds),
        ...hiddenZoneChoicePayload("agenda_purge_runner_review_completed"),
        ...corpSequenceContextPayload({
          step: SECURITY_PURGE_STEPS.chooseInstallTargets,
          revealedIceCount: revealedIceIds.length,
          pendingTrashCount: pendingTrashIds.length,
          installedIceCount: 0,
          trashedCount: 0,
          agendaPurgeRunnerReviewOpened: false,
          agendaPurgeRunnerReviewResolved: true,
          agendaPurgeTargetChoiceOpened: true,
          agendaPurgeTargetChoiceCount: installableIceIds.length,
          agendaPurgeUninstallableIceCount:
            revealedIceIds.length - installableIceIds.length,
        }),
      },
    });
  }

  const trashedIds: CardInstanceId[] = [];
  for (const cardId of pendingTrashIds) {
    host.zones.removeFromAllZones(cardId);
    host.zones.moveCardToArchivesFaceup(cardId);
    trashedIds.push(cardId);
  }
  delete host.state.pendingChoice;
  reportAgendaPurge(host,origin,cursor,{phase:"resolved",results:revealedIds.map((id,revealIndex)=>({kind:"trashed",revealIndex,definitionId:host.cards.definitionFor(id).id}))});
  return applySequenceResolution(host.legalAction, {
    result: {
      handled: true,
      deletePendingChoice: true,
      installedCardIds: [],
      trashedCardIds: trashedIds,
      shownCardDefinitionIds: revealedIds.map(
        (id) => host.cards.definitionFor(id).id,
      ),
      shownCount: revealedIds.length,
    },
    stateChanged: true,
    payloadPatch: {
      ...agendaPurgeBasePayload(host, agendaId, revealedIds),
      ...hiddenZoneChoicePayload("agenda_purge_runner_review_completed"),
      ...corpSequenceContextPayload({
        step: SECURITY_PURGE_STEPS.trashNonIce,
        revealedIceCount: revealedIceIds.length,
        agendaPurgeUninstallableIceCount: revealedIceIds.length,
        pendingTrashCount: 0,
        installedIceCount: 0,
        trashedCount: trashedIds.length,
        agendaPurgeRunnerReviewOpened: false,
        agendaPurgeRunnerReviewResolved: true,
        agendaPurgeTargetChoiceOpened: false,
        agendaPurgeTargetChoiceResolved: true,
        trashedDefinitionIds: trashedIds
          .map((id) => host.cards.definitionFor(id).id)
          .join(","),
      }),
    },
  });
}

export function resolveAgendaPurgeInstallTargetChoice(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = requireChoice(
    host,
    "Security-Purge-Zielserver-Choice ist nicht offen.",
  );
  if (host.legalAction.side !== "corp")
    throw new Error("Nur die Korp darf Security Purge resolven.");
  const { sourceCardId: agendaId, revealedCardIds: revealedIds = [], stateVersion: boundVersion } =
    readCompleteChoiceBindings(
      choice.source,
      SECURITY_PURGE_INSTALL_TARGET_CHOICE_SOURCE,
    ) ?? {};
  if (
    !agendaId ||
    !host.state.corp.scoreArea.includes(agendaId) ||
    host.cards.scoredAgendaKind(agendaId) !==
      "reveal_top_rd_install_and_rez_ice_trash_rest"
  )
    throw new Error("Security Purge ist nicht mehr in der Korp-ScoreArea.");

  if (boundVersion!==host.state.stateVersion) throw Error("agenda_purge_choice_version_invalid");
  const {origin,cursor}=requireAgendaPurgeOrigin(host,choice,agendaId,revealedIds,"corp");
  validateAgendaPurgeRevealedCards(host, revealedIds);
  const revealedIceIds = agendaPurgeIceIds(host, revealedIds);
  const installableIceIds = agendaPurgeInstallableIceIds(
    host,
    revealedIds,
    revealedIceIds,
  );
  if (installableIceIds.length === 0)
    throw new Error("Security Purge hat keine ICE-Zielwahl offen.");
  if (choice.kind!=="select_option" || choice.visibility!=="hidden_info_barrier" || choice.minSelections!==installableIceIds.length || choice.maxSelections!==installableIceIds.length) throw Error("agenda_purge_target_choice_invalid");
  const targetByCardId = selectedAgendaPurgeTargets(
    host,
    choice,
    installableIceIds,
  );
  const selectedEntries = installableIceIds.map((cardId) => {
    const target = targetByCardId.get(cardId);
    if (!target)
      throw new Error("Fuer ein Security-Purge-ICE fehlt der Zielserver.");
    return { cardId, ...target };
  });
  host.callbacks.preflightInstallAndRezIceWaivingBaseCosts(selectedEntries);
  const installedIce: Array<{
    cardId: CardInstanceId;
    server: CorpServer;
  }> = [];
  const trashedIds: CardInstanceId[] = [];
  let installCreditsPaid = 0;
  let rezAdditionalCreditsPaid = 0;
  let rezAgendaPointsPaid = 0;
  const results:AgendaPurgeResult[]=[];
  for (const [revealIndex,cardId] of revealedIds.entries()) {
    const definition = host.cards.definitionFor(cardId);
    if (definition.type === "ice") {
      const selectedTarget = targetByCardId.get(cardId);
      if (!selectedTarget) {
        host.zones.removeFromAllZones(cardId);
        host.zones.moveCardToArchivesFaceup(cardId);
        trashedIds.push(cardId);
        results.push({kind:"trashed",revealIndex,definitionId:definition.id});
        continue;
      }
      const server =
        selectedTarget.serverId === "new_remote"
          ? host.servers.createRemote()
          : host.servers.mustServer(selectedTarget.serverId);
      const receipt = host.callbacks.installAndRezIceWaivingBaseCosts(
        cardId,
        server,
        selectedTarget.variantId,
      );
      installCreditsPaid += receipt.installCreditsPaid;
      rezAdditionalCreditsPaid += receipt.rezAdditionalCreditsPaid;
      rezAgendaPointsPaid += receipt.rezAgendaPointsPaid;
      const {installCreditsPaid:install,rezAdditionalCreditsPaid:rez,rezAgendaPointsPaid:points}=receipt;
      const payment={installCreditsPaid:install,rezAdditionalCreditsPaid:rez,rezAgendaPointsPaid:points};
      if (receipt.installed && receipt.rezzed) {
        installedIce.push({ cardId, server });
        results.push({kind:"installed",revealIndex,definitionId:definition.id,serverId:server.id,position:server.ice.indexOf(cardId),...payment});
      } else results.push({kind:"installInterrupted",revealIndex,definitionId:definition.id,serverId:server.id,...payment});
      continue;
    }
    host.zones.removeFromAllZones(cardId);
    host.zones.moveCardToArchivesFaceup(cardId);
    trashedIds.push(cardId);
    results.push({kind:"trashed",revealIndex,definitionId:definition.id});
  }
  delete host.state.pendingChoice;
  reportAgendaPurge(host,origin,cursor,{phase:"resolved",results});
  return applySequenceResolution(host.legalAction, {
    result: {
      handled: true,
      deletePendingChoice: true,
      installedCardIds: installedIce.map((entry) => entry.cardId),
      rezzedCardIds: installedIce.map((entry) => entry.cardId),
      trashedCardIds: trashedIds,
      shownCardDefinitionIds: revealedIds.map(
        (id) => host.cards.definitionFor(id).id,
      ),
      shownCount: revealedIds.length,
    },
    stateChanged: true,
    payloadPatch: {
      ...agendaPurgeBasePayload(host, agendaId, revealedIds),
      ...hiddenZoneChoicePayload("agenda_purge_install_targets"),
      ...corpSequenceContextPayload({
        step: SECURITY_PURGE_STEPS.installAndRezIce,
        revealedIceCount: installedIce.length,
        agendaPurgeUninstallableIceCount:
          revealedIceIds.length - installableIceIds.length,
        pendingTrashCount: 0,
        installedIceCount: installedIce.length,
        trashedCount: trashedIds.length,
        effectDrivenAdditionalInstallCreditsPaid: installCreditsPaid,
        effectDrivenAdditionalRezCreditsPaid: rezAdditionalCreditsPaid,
        effectDrivenRezAgendaPointsPaid: rezAgendaPointsPaid,
        agendaPurgeRunnerReviewOpened: false,
        agendaPurgeRunnerReviewResolved: true,
        agendaPurgeTargetChoiceOpened: false,
        agendaPurgeTargetChoiceResolved: true,
        installedIceDefinitionIds: installedIce
          .map((entry) => host.cards.definitionFor(entry.cardId).id)
          .join(","),
        installedIceServerLabels: installedIce
          .map((entry) => entry.server.label)
          .join(","),
        trashedDefinitionIds: trashedIds
          .map((id) => host.cards.definitionFor(id).id)
          .join(","),
      }),
    },
  });
}

type PhaseDetail=AgendaPurgeReceipt extends infer T ? T extends AgendaPurgeReceipt ? Omit<T,"kind"|"scoreStateVersion"|"revealedDefinitionIds"|"revealedIceCount"> : never : never;
function reportAgendaPurge(host:CorpInstallRezSequenceHandlerHost, origin:AgendaPurgeOrigin, cursor:ChronicleFlowCursor, detail:PhaseDetail) {
  const receipt:AgendaPurgeReceipt={kind:"agendaPurge",scoreStateVersion:origin.scoreStateVersion,revealedDefinitionIds:origin.revealedIds.map(id=>host.cards.definitionFor(id).id),revealedIceCount:agendaPurgeIceIds(host,origin.revealedIds).length,...detail};
  host.legalAction.agendaPurgeChronicle={cursor:reportChronicleFlowCursor(host.state,cursor),sourceDefinitionId:origin.sourceDefinitionId,receipt};
  if (host.state.pendingChoice) {
    host.state.pendingChoice.agendaPurgeOrigin=structuredClone(origin);
    host.state.pendingChoice.agendaPurgeChronicle={...cursor};
  }
}
function requireAgendaPurgeOrigin(host:CorpInstallRezSequenceHandlerHost, choice:ChoiceRequest, agendaId:CardInstanceId, revealedIds:readonly CardInstanceId[], side:"runner"|"corp") {
  const origin=choice.agendaPurgeOrigin, cursor=choice.agendaPurgeChronicle, action=host.legalAction, input=requireInstallRezPlayerAction(host);
  const profile=host.cards.scoredAgendaForCard(agendaId), card=host.cards.mustInstance(agendaId);
  const prefix=side==="runner"?"choice_agenda_purge_runner_review_":"choice_agenda_purge_install_targets_";
  if (!origin || !cursor || Object.keys(origin).length!==6 || Object.keys(cursor).length!==4 ||
      card.owner!=="corp" || card.controller!=="corp" || card.zone.side!=="corp" || card.zone.zone!=="scoreArea" || !card.faceup || origin.sourceCardId!==agendaId || origin.sourceDefinitionId!==card.definitionId || !isCardDefinitionId(origin.sourceDefinitionId) || origin.scoreStateVersion!==card.scoredAtStateVersion ||
      origin.turnSerial!==host.state.turnSerial || !Number.isSafeInteger(origin.turnSerial) || origin.turnSerial<0 || !Number.isSafeInteger(origin.scoreStateVersion) || origin.scoreStateVersion<1 ||
      origin.scoreActionId!==makeActionId("score_agenda","corp",{cardId:agendaId},agendaId) ||
      !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion<1 || cursor.startId!==CHRONICLE_START_SLOTS.agendaPurge || cursor.step!==(side==="runner"?0:1) || cursor.lastReportedStateVersion!==host.state.stateVersion || cursor.originStateVersion+cursor.step!==host.state.stateVersion || (cursor.originStateVersion-origin.scoreStateVersion!==0 && cursor.originStateVersion-origin.scoreStateVersion!==1) ||
      choice.choiceId!==`${prefix}${host.state.stateVersion}` || choice.side!==side || choice.stateVersion!==host.state.stateVersion || action.type!=="resolve_choice" || action.side!==side || action.expiresAtStateVersion!==host.state.stateVersion || action.choiceRequirements?.[0]?.choiceId!==choice.choiceId || input.selectedChoices?.choiceId!==choice.choiceId ||
      profile?.kind!=="reveal_top_rd_install_and_rez_ice_trash_rest" || !Array.isArray(origin.revealedIds) || !sameOrder(origin.revealedIds, revealedIds) || !sameOrder(host.state.corp.rd.slice(0,profile.count), revealedIds)) throw Error("agenda_purge_continuation_origin_invalid");
  return {origin,cursor};
}

function agendaPurgeBasePayload(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  revealedIds: readonly CardInstanceId[],
): SequencePayload {
  return {
    ...hiddenZoneChoicePayload("agenda_purge"),
    ...corpSequenceContextPayload({
      step: SECURITY_PURGE_STEPS.revealTopRd,
      agendaAbility: "agenda_purge",
      sourceDefinitionId: host.cards.definitionFor(agendaId).id,
      publicRevealKind: "reveal",
      revealedCount: revealedIds.length,
      agendaPurgeInstallContract: "corp_server_choice_per_ice",
      agendaPurgeWaivesBaseInstallAndRezCredits: true,
      publicRevealDefinitionIds: revealedIds
        .map((id) => host.cards.definitionFor(id).id)
        .join(","),
    }),
  };
}

function agendaPurgeRunnerReviewChoice(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  revealedIds: readonly CardInstanceId[],
): ChoiceRequest {
  const nextStateVersion = host.state.stateVersion + 1;
  return {
    choiceId: `choice_agenda_purge_runner_review_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource(SECURITY_PURGE_RUNNER_REVIEW_CHOICE_SOURCE, {
      sourceCardId: agendaId,
      revealedCardIds: revealedIds,
      stateVersion: nextStateVersion,
    }),
    prompt: "Aufgedeckte R&D-Karten ansehen.",
    kind: "select_cards",
    options: [
      ...agendaPurgeRevealedCardOptions(host, revealedIds),
      { id: "done", label: "Ansehen beenden", value: "done" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "public",
  };
}

function agendaPurgeInstallTargetChoice(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  revealedIds: readonly CardInstanceId[],
  revealedIceIds: readonly CardInstanceId[],
): ChoiceRequest {
  const nextStateVersion = host.state.stateVersion + 1;
  return {
    choiceId: `choice_agenda_purge_install_targets_${nextStateVersion}`,
    side: "corp",
    source: bindChoiceSource(SECURITY_PURGE_INSTALL_TARGET_CHOICE_SOURCE, {
      sourceCardId: agendaId,
      revealedCardIds: revealedIds,
      stateVersion: nextStateVersion,
    }),
    prompt: "Security Purge: Zielserver für aufgedeckte ICE wählen.",
    presentationKey: "security_purge_targets",
    kind: "select_option",
    options: agendaPurgeInstallTargetOptions(host, revealedIds, revealedIceIds),
    minSelections: revealedIceIds.length,
    maxSelections: revealedIceIds.length,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
  };
}

function agendaPurgeRevealedCardOptions(
  host: CorpInstallRezSequenceHandlerHost,
  revealedIds: readonly CardInstanceId[],
): ChoiceRequest["options"] {
  return revealedIds.map((cardId) => ({
    id: `agenda_purge_revealed_${cardId}`,
    label: host.cards.definitionFor(cardId).title,
    publicLabel: "Security-Purge-R&D-Karte",
    value: cardId,
    selectable: false,
  }));
}

function agendaPurgeIceIds(
  host: CorpInstallRezSequenceHandlerHost,
  revealedIds: readonly CardInstanceId[],
): CardInstanceId[] {
  return revealedIds.filter((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    return definition.type === "ice";
  });
}

function agendaPurgeInstallTargetOptions(
  host: CorpInstallRezSequenceHandlerHost,
  revealedIds: readonly CardInstanceId[],
  iceIds: readonly CardInstanceId[],
): ChoiceRequest["options"] {
  const serverTargets: Array<{
    serverId: ServerId;
    label: string;
  }> = [
    ...host.state.corp.servers.map((server) => ({
      serverId: server.id,
      label: server.label,
    })),
    { serverId: "new_remote", label: "neues Remote" },
  ];
  const revealedCardOptions = agendaPurgeRevealedCardOptions(host, revealedIds);
  const targetOptions = iceIds.flatMap((cardId) => {
    return serverTargets.flatMap((target) =>
      host.callbacks
        .effectDrivenRezVariants(cardId)
        .flatMap((variant) => {
          const quote=host.callbacks.quoteInstallAndRezIceWaivingBaseCosts(cardId,target.serverId,variant.variantId);
          if (!quote) return [];
          return [{agendaPurgeInstallQuote:quote,
          id: `agenda_purge_${cardId}_${target.serverId}_${variant.variantId}`,
          label: `${agendaPurgeTargetLabel(target)}: ${variant.label}`,
          publicLabel: "Security-Purge-Zielserver",
          value: `${cardId}|${target.serverId}|${variant.variantId}`,
          metadata: {
            cardTitle: host.cards.definitionFor(cardId).title,
            targetServerId: target.serverId,
            optionKind: variant.variantId,
            creditCost: variant.additionalCreditCost,
            ...(typeof variant.payload.selectedSubtypesAfterRez === "string"
              ? { targetTitle: variant.payload.selectedSubtypesAfterRez }
              : {}),
          },
        }];}),
    );
  });
  return [...revealedCardOptions, ...targetOptions];
}

function agendaPurgeInstallableIceIds(
  host: CorpInstallRezSequenceHandlerHost,
  revealedIds: readonly CardInstanceId[],
  iceIds: readonly CardInstanceId[],
): CardInstanceId[] {
  const availableCardIds = new Set(
    agendaPurgeInstallTargetOptions(host, revealedIds, iceIds)
      .filter((option) => option.selectable !== false)
      .flatMap((option) => {
        if (typeof option.value !== "string") return [];
        const [cardId] = option.value.split("|");
        return cardId ? [cardId as CardInstanceId] : [];
      }),
  );
  return iceIds.filter((cardId) => availableCardIds.has(cardId));
}

function agendaPurgeTargetLabel(target: {
  serverId: ServerId;
  label: string;
}): string {
  return target.serverId === "new_remote"
    ? "in neues Remote installieren"
    : `vor ${target.label} installieren`;
}

function validateAgendaPurgeRevealedCards(
  host: CorpInstallRezSequenceHandlerHost,
  revealedIds: readonly CardInstanceId[],
): void {
  for (const [index, cardId] of revealedIds.entries()) {
    if (host.state.corp.rd[index] !== cardId)
      throw new Error("Die Security-Purge-R&D-Karten sind nicht mehr gueltig.");
  }
}

function validateAgendaPurgeRunnerReviewSelection(
  host: CorpInstallRezSequenceHandlerHost,
  choice: ChoiceRequest,
): void {
  const selectedOptionIds = selectedChoiceIds(
    requireInstallRezPlayerAction(host).selectedChoices,
  );
  if (
    selectedOptionIds.length !== 1 ||
    selectedOptionIds[0] !== "done" ||
    !choice.options.some(
      (option) =>
        option.id === "done" &&
        option.value === "done" &&
        option.selectable !== false,
    )
  )
    throw new Error(
      "Die Security-Purge-Anzeige muss mit „Ansehen beenden“ bestätigt werden.",
    );
}

function samePurgeOption(a: ChoiceRequest["options"][number], b:ChoiceRequest["options"][number]|undefined):boolean {
  return !!b && a.id===b.id && a.value===b.value && a.selectable===b.selectable && a.metadata?.targetServerId===b.metadata?.targetServerId && a.metadata?.optionKind===b.metadata?.optionKind && a.metadata?.creditCost===b.metadata?.creditCost && a.metadata?.targetTitle===b.metadata?.targetTitle &&
    (a.agendaPurgeInstallQuote===undefined ? b.agendaPurgeInstallQuote===undefined : JSON.stringify(a.agendaPurgeInstallQuote)===JSON.stringify(readAgendaPurgePayment(b.agendaPurgeInstallQuote)));
}
function selectedAgendaPurgeTargets(
  host: CorpInstallRezSequenceHandlerHost,
  choice: ChoiceRequest,
  iceIds: readonly CardInstanceId[],
): Map<CardInstanceId, AgendaPurgeInstallTarget> {
  const iceIdSet = new Set<CardInstanceId>(iceIds);
  const selectedOptionIds = selectedChoiceIds(
    requireInstallRezPlayerAction(host).selectedChoices,
  );
  if (selectedOptionIds.length !== iceIds.length)
    throw new Error("Security Purge braucht fuer jedes ICE genau ein Ziel.");
  const optionById = new Map(choice.options.map((option) => [option.id, option]));
  const freshOptions=agendaPurgeInstallTargetOptions(host,host.state.corp.rd.slice(0,choice.agendaPurgeOrigin!.revealedIds.length),iceIds);
  if (freshOptions.length!==choice.options.length || freshOptions.some((o,i)=>!samePurgeOption(o,choice.options[i]))) throw Error("agenda_purge_target_quote_invalid");
  const targetByCardId = new Map<CardInstanceId, AgendaPurgeInstallTarget>();
  for (const optionId of selectedOptionIds) {
    const option = optionById.get(optionId);
    if (typeof option?.value !== "string" || option.selectable === false)
      throw new Error("Die gewaehlte Security-Purge-Option ist ungueltig.");
    const [cardIdText, serverIdText, variantId] = option.value.split("|");
    const cardId = cardIdText as CardInstanceId | undefined;
    const serverId = serverIdText as ServerId | undefined;
    if (!cardId || !serverId || !variantId || !iceIdSet.has(cardId))
      throw new Error("Die gewaehlte Security-Purge-Option ist ungueltig.");
    if (targetByCardId.has(cardId))
      throw new Error("Ein Security-Purge-ICE hat mehrere Zielserver.");
    if (serverId !== "new_remote") host.servers.mustServer(serverId);
    if (
      !host.callbacks.quoteInstallAndRezIceWaivingBaseCosts(
        cardId,
        serverId,
        variantId,
      )
    )
      throw new Error(
        "Die gewaehlte Security-Purge-Install-/Rez-Option ist nicht mehr legal.",
      );
    targetByCardId.set(cardId, { serverId, variantId });
  }
  for (const cardId of iceIds) {
    if (!targetByCardId.has(cardId))
      throw new Error("Fuer ein Security-Purge-ICE fehlt der Zielserver.");
  }
  return targetByCardId;
}

function requireChoice(
  host: CorpInstallRezSequenceHandlerHost,
  message: string,
): ChoiceRequest {
  const choice = host.state.pendingChoice;
  if (!choice) throw new Error(message);
  return choice;
}
