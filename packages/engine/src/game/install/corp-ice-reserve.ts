import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction } from "../turn/action-builders";
import { findRebuiltOffer } from "../turn/source-bound-action";

export function corpIceReserveRule(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  return (
    source &&
    cardImplementationForDefinitionId(source.definitionId)?.corpIceReserve
  );
}
export function corpIceReserveSourcePresent(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId],
    rule = corpIceReserveRule(state, sourceId);
  if (
    !source ||
    !rule ||
    source.controller !== "corp" ||
    source.zone.side !== "corp"
  )
    return false;
  return rule.availability === "corp_score_area"
    ? source.zone.zone === "scoreArea" &&
        state.corp.scoreArea.includes(sourceId)
    : source.zone.zone === "serverRoot" &&
        state.corp.servers.some((s) => s.root.includes(sourceId));
}
export function activeCorpIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId],
    rule = corpIceReserveRule(state, sourceId);
  if (
    !rule ||
    !corpIceReserveSourcePresent(state, sourceId) ||
    (rule.availability === "installed" &&
      (!source!.rezzed || source!.maintenance))
  )
    return;
  return rule;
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
  const card = state.cardInstances[targetId],
    sourceId = card?.iceReserve?.sourceCardId;
  if (!sourceId) return;
  const source = state.cardInstances[sourceId],
    rule = corpIceReserveRule(state, sourceId);
  const server = state.corp.servers.find((s) => s.root.includes(sourceId));
  if (
    !source ||
    !rule ||
    !corpIceReserveSourcePresent(state, sourceId) ||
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
    reservedIceIds(state, sourceId).length > rule.capacity
  )
    throw Error("corp_ice_reserve_binding_invalid");
  return {
    sourceCardId: sourceId,
    sourceDefinitionId: source.definitionId,
    serverId: server?.id,
    installDiscount: rule.installDiscount,
  };
}
type IceReserveSourceRule = NonNullable<
  ReturnType<typeof corpIceReserveRule>
>["fromZone"];

/** Current physical source, never an inference from the card name or option ID. */
export function corpIceReserveTargetZone(
  state: GameState,
  id: CardInstanceId,
  source: IceReserveSourceRule,
): "hq" | "archives" | undefined {
  const card = state.cardInstances[id];
  if (
    !card ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.zone.side !== "corp"
  )
    return;
  const zone = card.zone.zone;
  if (
    (zone !== "hq" && zone !== "archives") ||
    (source !== "hq_or_archives" && source !== zone) ||
    !state.corp[zone].includes(id) ||
    definitionFor(state, id).type !== "ice"
  )
    return;
  return zone;
}

export function corpIceReserveTargets(
  state: GameState,
  source: IceReserveSourceRule,
): CardInstanceId[] {
  const candidates =
    source === "hq_or_archives"
      ? [...state.corp.hq, ...state.corp.archives]
      : state.corp[source];
  return candidates
    .filter((id) => corpIceReserveTargetZone(state, id, source) !== undefined)
    .sort();
}
/** Shared movement for action preparation, score preparation and conditional quotes. */
export function prepareCorpIceReserve(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
) {
  const rule = activeCorpIceReserve(state, sourceId);
  if (
    !rule ||
    reservedIceIds(state, sourceId).length >= rule.capacity ||
    !corpIceReserveTargetZone(state, targetId, rule.fromZone)
  )
    throw Error("corp_ice_reserve_prepare_invalid");
  if (rule.fromZone === "hq" && state.turnSerial === undefined)
    throw Error("ice_reserve_turn_missing");
  removeFromAllZones(state, targetId);
  const card = state.cardInstances[targetId]!;
  delete card.hostedOn;
  delete card.counters;
  delete card.maintenance;
  delete card.tapped;
  card.faceup = true;
  card.rezzed = false;
  card.zone = { side: "special", zone: "set_aside", visibility: "public" };
  card.iceReserve = {
    sourceCardId: sourceId,
    ...(rule.fromZone === "hq"
      ? { preparedTurnSerial: state.turnSerial! }
      : {}),
  };
  ensureSpecialZones(state).setAside.push(targetId);
}
export function corpIceReservePrepareActions(state: GameState): LegalAction[] {
  if (
    state.phase !== "corp_action_phase" ||
    state.activeSide !== "corp" ||
    state.run ||
    state.pendingChoice
  )
    return [];
  return [
    ...state.corp.servers.flatMap((s) => s.root),
    ...state.corp.scoreArea,
  ].flatMap((sourceId) => {
    const rule = activeCorpIceReserve(state, sourceId);
    if (
      !rule ||
      rule.preparation !== "action" ||
      state.corp.clicks < rule.prepareActions ||
      reservedIceIds(state, sourceId).length >= rule.capacity
    )
      return [];
    const definition = definitionFor(state, sourceId);
    const canonical = engineCardByDefinitionId(definition.id)?.engine
      .corpIceReserve;
    if (!canonical) throw Error("corp_ice_reserve_capability_missing");
    const id = canonicalCapabilityId(definition.id, canonical.capabilityKey);
    const server = state.corp.servers.find((s) => s.root.includes(sourceId));
    return corpIceReserveTargets(state, rule.fromZone).map((targetId) =>
      buildLegalAction(
        state,
        "corp",
        "trigger_ability",
        "ICE als Ersatzteil bereitstellen",
        sourceId,
        [{ clicks: rule.prepareActions }],
        {
          corpIceReserveAction: "prepare",
          ...(rule.fromZone === "hq" ? { iceReserveFromHq: true } : {}),
          cardId: sourceId,
          targetCardId: targetId,
          targetDefinitionId: definitionFor(state, targetId).id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: canonical.capabilityKey,
          cardImplementationAbilityId: id,
          sourceDefinitionId: definition.id,
          ...(server ? { serverId: server.id } : {}),
          installDiscount: rule.installDiscount,
        },
        {
          abilityRef: { sourceCardInstanceId: sourceId, sourceAbilityId: id },
          effectRef: `effect.${id}`,
        },
      ),
    );
  });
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
    !findRebuiltOffer(corpIceReservePrepareActions(state), action)
  )
    throw Error("corp_ice_reserve_action_invalid");
  const rule = activeCorpIceReserve(state, sourceId)!;
  for (let i = 0; i < rule.prepareActions; i++) spendClick(state, "corp");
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
