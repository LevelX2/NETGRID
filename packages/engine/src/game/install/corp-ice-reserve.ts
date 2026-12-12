import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction } from "../turn/action-builders";

export function corpIceReserveRule(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  return (
    source &&
    cardImplementationForDefinitionId(source.definitionId)?.corpIceReserve
  );
}
export function activeCorpIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    source.controller !== "corp" ||
    !source.rezzed ||
    source.maintenance ||
    !state.corp.servers.some((s) => s.root.includes(sourceId))
  )
    return;
  return corpIceReserveRule(state, sourceId);
}
export function reservedIceIds(
  state: GameState,
  sourceId: CardInstanceId,
): CardInstanceId[] {
  return Object.values(state.cardInstances)
    .filter((c) => c.iceReserve?.sourceCardId === sourceId)
    .map((c) => c.instanceId)
    .sort();
}
export function corpIceReserveBinding(
  state: GameState,
  targetId: CardInstanceId,
) {
  const card = state.cardInstances[targetId];
  const sourceId = card?.iceReserve?.sourceCardId;
  if (!sourceId) return;
  const source = state.cardInstances[sourceId],
    rule = corpIceReserveRule(state, sourceId);
  const server = state.corp.servers.find((s) => s.root.includes(sourceId));
  if (
    !source ||
    !rule ||
    !server ||
    source.controller !== "corp" ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    !card.faceup ||
    card.rezzed ||
    card.hostedOn ||
    card.zone.side !== "special" ||
    card.zone.zone !== "set_aside" ||
    card.zone.visibility !== "public" ||
    !state.specialZones?.setAside.includes(targetId) ||
    definitionFor(state, targetId).type !== "ice" ||
    reservedIceIds(state, sourceId).length !== 1
  )
    throw Error("corp_ice_reserve_binding_invalid");
  return {
    sourceCardId: sourceId,
    sourceDefinitionId: source.definitionId,
    serverId: server.id,
    installDiscount: rule.installDiscount,
  };
}
export function corpIceReserveTargets(state: GameState) {
  return state.corp.archives
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.owner === "corp" &&
        card.controller === "corp" &&
        card.zone.side === "corp" &&
        card.zone.zone === "archives" &&
        definitionFor(state, id).type === "ice"
      );
    })
    .sort();
}
export function prepareCorpIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
) {
  if (
    !activeCorpIceReserve(state, sourceId) ||
    reservedIceIds(state, sourceId).length ||
    !corpIceReserveTargets(state).includes(targetId)
  )
    throw Error("corp_ice_reserve_prepare_invalid");
  removeFromAllZones(state, targetId);
  const card = state.cardInstances[targetId]!;
  delete card.hostedOn;
  delete card.counters;
  delete card.maintenance;
  card.faceup = true;
  card.rezzed = false;
  card.zone = { side: "special", zone: "set_aside", visibility: "public" };
  card.iceReserve = { sourceCardId: sourceId };
  ensureSpecialZones(state).setAside.push(targetId);
}
export function corpIceReservePrepareActions(state: GameState): LegalAction[] {
  if (
    state.phase !== "corp_action_phase" ||
    state.activeSide !== "corp" ||
    state.run ||
    state.pendingChoice ||
    state.corp.clicks < 1
  )
    return [];
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((sourceId) => {
      const rule = activeCorpIceReserve(state, sourceId);
      if (!rule || reservedIceIds(state, sourceId).length) return [];
      const definition = definitionFor(state, sourceId);
      const canonical = engineCardByDefinitionId(definition.id)?.engine
        .corpIceReserve;
      if (!canonical) throw Error("corp_ice_reserve_capability_missing");
      const id = canonicalCapabilityId(definition.id, canonical.capabilityKey);
      return corpIceReserveTargets(state).map((targetId) =>
        buildLegalAction(
          state,
          "corp",
          "trigger_ability",
          "ICE als Ersatzteil bereitstellen",
          sourceId,
          [{ clicks: rule.prepareActions }],
          {
            corpIceReserveAction: "prepare",
            cardId: sourceId,
            targetCardId: targetId,
            targetDefinitionId: definitionFor(state, targetId).id,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: canonical.capabilityKey,
            cardImplementationAbilityId: id,
            sourceDefinitionId: definition.id,
            serverId: server.id,
            installDiscount: rule.installDiscount,
          },
          {
            abilityRef: { sourceCardInstanceId: sourceId, sourceAbilityId: id },
            effectRef: `effect.${id}`,
          },
        ),
      );
    }),
  );
}
export function executeCorpIceReservePreparation(
  state: GameState,
  action: LegalAction,
  spendClick: (state: GameState, side: "corp") => void,
): void {
  const sourceId = action.payload?.cardId,
    targetId = action.payload?.targetCardId;
  if (
    action.side !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    typeof sourceId !== "string" ||
    typeof targetId !== "string" ||
    !corpIceReservePrepareActions(state).some(
      (a) => a.actionId === action.actionId,
    )
  )
    throw Error("corp_ice_reserve_action_invalid");
  spendClick(state, "corp");
  prepareCorpIceReserve(state, sourceId, targetId);
  action.payload = {
    ...action.payload,
    iceReserveStatus: "prepared",
    iceReserveSourceId: sourceId,
    iceReserveSourceDefinitionId: definitionFor(state, sourceId).id,
    iceReserveTargetId: targetId,
    iceReserveTargetDefinitionId: definitionFor(state, targetId).id,
  };
}
