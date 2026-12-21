import type {
  CardInstanceId,
  ChoiceOption,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import { corpNewDataFortCreationLocked } from "../turn/corp-data-fort-lock";
import { canInstallCorpIceInServer } from "./corp-ice-install-restrictions";
import {
  finalizeCorpIceInstallAfterExternalPayment,
  type InstallCardHost,
} from "./install-card";
import {
  activeCorpIceReserve,
  corpIceReserveBinding,
  corpIceReserveTargetZone,
  corpIceReserveTargets,
  prepareCorpIceReserve,
  reservedIceIds,
} from "./corp-ice-reserve";

export const ICE_RESERVE_SCORE = "corp.ice_reserve_score";
export const ICE_RESERVE_TURN = "corp_start.ice_reserve";
export type IceReserveInstallHost = {
  install: InstallCardHost;
  iceInstallCost: (id: CardInstanceId, server: CorpServer) => number;
};

export function startScoredIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
): void {
  const rule = activeCorpIceReserve(state, sourceId);
  if (!rule || rule.preparation !== "on_score") return;
  if (state.pendingChoice) throw Error("ice_reserve_score_window_occupied");
  const targets = corpIceReserveTargets(state, rule.fromZone);
  const mixed = rule.fromZone === "hq_or_archives";
  const remaining = rule.capacity - reservedIceIds(state, sourceId).length;
  if (remaining < 0) throw Error("ice_reserve_score_capacity_invalid");
  // Opening the mixed request must not tell the Runner whether HQ held ICE.
  // With no eligible targets the Corp still confirms the empty selection.
  if (!mixed && (!targets.length || !remaining)) return;
  state.pendingChoice = {
    choiceId: `${ICE_RESERVE_SCORE}:${sourceId}:${state.stateVersion + 1}`,
    source: ICE_RESERVE_SCORE,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definitionFor(state, sourceId).id,
    side: "corp",
    kind: "select_cards",
    presentationKey: mixed
      ? "ice_reserve_prepare_hq_or_archives"
      : "ice_reserve_prepare",
    prompt: mixed
      ? "ICE aus HQ und/oder dem Archiv als Ersatzteile einlagern"
      : "ICE aus dem Archiv als Ersatzteile einlagern",
    minSelections: 0,
    maxSelections: Math.min(remaining, targets.length),
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    options: targets.map((id) => {
      const zone = corpIceReserveTargetZone(state, id, rule.fromZone);
      if (!zone) throw Error("ice_reserve_score_offer_source_invalid");
      const cardTitle = definitionFor(state, id).title;
      return {
        id,
        value: id,
        label: cardTitle,
        publicLabel: "ICE als Ersatzteil einlagern",
        metadata: { cardTitle, iceReserveSourceZone: zone },
      };
    }),
  };
}
function eligibleTurnParts(state: GameState, sourceId: CardInstanceId) {
  const rule = activeCorpIceReserve(state, sourceId);
  return reservedIceIds(state, sourceId).filter((id) => {
    if (rule?.fromZone !== "hq") return true;
    const turn = state.cardInstances[id]?.iceReserve?.preparedTurnSerial;
    if (
      state.turnSerial === undefined ||
      turn === undefined ||
      !Number.isSafeInteger(turn) ||
      turn > state.turnSerial
    )
      throw Error("ice_reserve_preparation_turn_invalid");
    return turn < state.turnSerial;
  });
}
export function dueTurnIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  return (
    activeCorpIceReserve(state, sourceId)?.installWindow ===
      "start_of_owner_turn" && eligibleTurnParts(state, sourceId).length > 0
  );
}
export function iceReserveInstallDestinations(
  state: GameState,
  existingOnly = false,
): Array<{ serverId: ServerId; server: CorpServer }> {
  const destinations = state.corp.servers
    .filter((s) => s.kind !== "remote" || s.ice.length > 0 || s.root.length > 0)
    .map((server) => ({ serverId: server.id as ServerId, server }));
  if (!existingOnly && !corpNewDataFortCreationLocked(state))
    destinations.push({
      serverId: "new_remote",
      server: {
        id: "r0",
        kind: "remote",
        label: "Neues Datenfort",
        root: [],
        ice: [],
      },
    });
  return destinations;
}
export function turnIceReserveOffers(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
): ChoiceOption[] {
  return reserveInstallOffers(
    host,
    sourceId,
    eligibleTurnParts(host.install.state, sourceId),
  );
}
function reserveInstallOffers(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
  parts: CardInstanceId[],
): ChoiceOption[] {
  const state = host.install.state,
    rule = activeCorpIceReserve(state, sourceId);
  if (!rule || rule.installWindow !== "start_of_owner_turn")
    throw Error("ice_reserve_turn_source_invalid");
  return parts.flatMap((id) => {
    corpIceReserveBinding(state, id);
    const definition = definitionFor(state, id);
    return iceReserveInstallDestinations(state, rule.fromZone === "hq").flatMap(
      ({ serverId, server }) => {
        if (!canInstallCorpIceInServer(definition, server)) return [];
        const credits = Math.max(
          0,
          host.iceInstallCost(id, server) - rule.installDiscount,
        );
        if (!Number.isSafeInteger(credits))
          throw Error("ice_reserve_install_price_invalid");
        if (credits > state.corp.credits) return [];
        return [
          {
            id: `install:${id}:${serverId}`,
            value: id,
            label: definition.title,
            publicLabel: "Ersatzteil installieren",
            metadata: {
              cardTitle: definition.title,
              targetServerId: serverId,
              creditCost: credits,
              iceInstallIndex: server.ice.length,
              installDiscount: rule.installDiscount,
            },
          },
        ];
      },
    );
  });
}
export function startTurnIceReserve(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
): void {
  const state = host.install.state;
  if (!dueTurnIceReserve(state, sourceId)) return;
  if (
    state.pendingChoice ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_draw_phase"
  )
    throw Error("ice_reserve_turn_window_invalid");
  state.pendingChoice = {
    choiceId: `${ICE_RESERVE_TURN}:${sourceId}:${state.stateVersion + 1}`,
    source: ICE_RESERVE_TURN,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definitionFor(state, sourceId).id,
    side: "corp",
    kind: "select_option",
    presentationKey: "ice_reserve_turn",
    prompt: "Ein Ersatzteil installieren?",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
    options: [
      { id: "decline", value: "decline", label: "Nicht installieren" },
      ...turnIceReserveOffers(host, sourceId),
    ],
  };
}
/** Same payment/placement/lifecycle transition for execution and conditional preparation. */
export function installTurnIceReserve(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  serverId: ServerId,
  action: LegalAction,
): void {
  if (!eligibleTurnParts(host.install.state, sourceId).includes(targetId))
    throw Error("ice_reserve_not_due");
  installPreparedIceReserve(host, sourceId, targetId, serverId, action);
}
/** Same-board preview after the waiting period. The current turn's legal offers
 * and the execution path both check the actual preparation turn separately. */
export function projectPreparedIceReserve(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  serverId: ServerId,
  action: LegalAction,
) {
  installPreparedIceReserve(host, sourceId, targetId, serverId, action);
}
function installPreparedIceReserve(
  host: IceReserveInstallHost,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  serverId: ServerId,
  action: LegalAction,
) {
  const option = reserveInstallOffers(
    host,
    sourceId,
    reservedIceIds(host.install.state, sourceId),
  ).find(
    (o) => o.value === targetId && o.metadata?.targetServerId === serverId,
  );
  if (!option) throw Error("ice_reserve_install_offer_missing");
  const paid = option.metadata!.creditCost!;
  spendCorpInstallRezCredits(host.install.state, paid);
  if (serverId === "new_remote")
    host.install.servers.assertCorpCanCreateNewDataFort();
  const server =
    serverId === "new_remote"
      ? host.install.servers.createRemote()
      : host.install.servers.mustServer(serverId);
  finalizeCorpIceInstallAfterExternalPayment(
    host.install,
    targetId,
    server,
    action,
  );
  action.payload = {
    ...action.payload,
    iceReserveStatus: "turn_installed",
    iceReserveSourceId: sourceId,
    iceReserveTargetId: targetId,
    iceReserveServerId: server.id,
    installCostPaid: paid,
  };
}
export function resolveIceReserveLifecycle(
  host: IceReserveInstallHost,
  action: LegalAction,
  player: PlayerAction,
): void {
  const state = host.install.state,
    c = state.pendingChoice,
    sourceId = c?.sourceCardInstanceId;
  if (
    !c ||
    !sourceId ||
    ![ICE_RESERVE_SCORE, ICE_RESERVE_TURN].includes(c.source) ||
    c.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    c.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.payload?.choiceId !== c.choiceId ||
    definitionFor(state, sourceId).id !== c.sourceCardDefinitionId
  )
    throw Error("ice_reserve_choice_binding_invalid");
  const rule = activeCorpIceReserve(state, sourceId);
  if (!rule) throw Error("ice_reserve_choice_source_lost");
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    new Set(ids).size !== ids.length ||
    ids.length < c.minSelections ||
    ids.length > c.maxSelections ||
    ids.some((id) => !c.options.some((o) => o.id === id))
  )
    throw Error("ice_reserve_choice_selection_invalid");
  if (c.source === ICE_RESERVE_SCORE) {
    if (
      rule.preparation !== "on_score" ||
      ids.length + reservedIceIds(state, sourceId).length > rule.capacity ||
      ids.some((id) => {
        const option = c.options.find((o) => o.id === id);
        const origin = corpIceReserveTargetZone(state, id, rule.fromZone);
        return (
          !origin ||
          option?.value !== id ||
          option.metadata?.iceReserveSourceZone !== origin
        );
      })
    )
      throw Error("ice_reserve_score_selection_invalid");
    delete state.pendingChoice;
    for (const id of ids) prepareCorpIceReserve(state, sourceId, id);
    if (!ids.length)
      action.payload = {
        ...action.payload,
        iceReserveStatus: "preparation_declined",
        iceReserveSourceId: sourceId,
      };
    return;
  }
  if (
    !dueTurnIceReserve(state, sourceId) ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_draw_phase"
  )
    throw Error("ice_reserve_turn_timing_invalid");
  const selected = c.options.find((o) => o.id === ids[0])!;
  if (selected.id === "decline") {
    delete state.pendingChoice;
    action.payload = {
      ...action.payload,
      iceReserveStatus: "turn_declined",
      iceReserveSourceId: sourceId,
    };
    return;
  }
  const offer = turnIceReserveOffers(host, sourceId).find(
    (o) => o.id === selected.id,
  );
  if (!offer || JSON.stringify(offer) !== JSON.stringify(selected))
    throw Error("ice_reserve_turn_offer_drift");
  delete state.pendingChoice;
  installTurnIceReserve(
    host,
    sourceId,
    String(offer.value),
    offer.metadata!.targetServerId as ServerId,
    action,
  );
}
