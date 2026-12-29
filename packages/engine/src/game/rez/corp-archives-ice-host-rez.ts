import { bindChoiceSource, isChoiceSourceOf } from "@netgrid/shared";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { selectedChoiceIds } from "../choices/choice-validation";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";

export const CORP_ARCHIVES_ICE_HOST_REZ = "corp.archives_ice_host_rez";

export function exactArchivesIceHost(state: GameState, hostId: CardInstanceId) {
  const instance = state.cardInstances[hostId];
  const rule =
    instance &&
    cardImplementationForDefinitionId(instance.definitionId)
      ?.corpArchivesIceHost;
  if (
    !rule ||
    !instance ||
    !instance.rezzed ||
    instance.maintenance ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverIce"
  )
    return;
  const zone = instance.zone;
  if (
    !state.corp.servers
      .find(({ id }) => id === zone.serverId)
      ?.ice.includes(hostId)
  )
    return;
  return { instance, rule };
}

function candidates(state: GameState): CardInstanceId[] {
  return state.corp.archives.filter((id) => {
    const card = state.cardInstances[id];
    return (
      card?.owner === "corp" &&
      card.controller === "corp" &&
      CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "ice"
    );
  });
}

export function startCorpArchivesIceHostRez(
  state: GameState,
  hostId: CardInstanceId,
  action: LegalAction,
  resumeApproached: boolean,
): boolean {
  const source = exactArchivesIceHost(state, hostId);
  if (!source) return false;
  const options = candidates(state);
  const max = Math.min(source.rule.maximumPerRez, options.length);
  if (max <= 0) return false;
  if (state.pendingChoice) throw Error("archives_ice_host_existing_choice");
  const sourceId = resumeApproached
    ? bindChoiceSource(CORP_ARCHIVES_ICE_HOST_REZ, { atApproach: true })
    : CORP_ARCHIVES_ICE_HOST_REZ;
  state.pendingChoice = {
    choiceId: `${sourceId}:${hostId}:${state.stateVersion + 1}`,
    source: sourceId,
    sourceCardInstanceId: hostId,
    sourceCardDefinitionId: source.instance.definitionId,
    side: "corp",
    kind: "select_cards",
    presentationKey: "corp_archives_ice_host_rez",
    prompt: "Wähle bis zu vier ICE aus dem Archiv.",
    minSelections: 0,
    maxSelections: max,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    options: options.map((id) => ({
      id: `card_${id}`,
      value: id,
      label:
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.title,
    })),
  };
  state.activeSide = "corp";
  action.payload = { ...action.payload, archivesIceHostChoiceOpened: true };
  return true;
}

export function resolveCorpArchivesIceHostRez(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice;
  const hostId = choice?.sourceCardInstanceId;
  const binding = hostId && exactArchivesIceHost(state, hostId);
  const selected = selectedChoiceIds(player.selectedChoices);
  const allowed = candidates(state);
  if (
    !choice ||
    !hostId ||
    !binding ||
    !isChoiceSourceOf(choice.source, CORP_ARCHIVES_ICE_HOST_REZ) ||
    choice.kind !== "select_cards" ||
    choice.side !== "corp" ||
    player.side !== "corp" ||
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardDefinitionId !== binding.instance.definitionId ||
    new Set(selected).size !== selected.length ||
    selected.length > Math.min(allowed.length, binding.rule.maximumPerRez)
  )
    throw Error("archives_ice_host_rez_unbound");
  const continuation = choice.continuation;
  if (
    continuation &&
    (continuation.family !== "temporary_named_ice_rez" ||
      choice.source !== CORP_ARCHIVES_ICE_HOST_REZ ||
      continuation.createdAtStateVersion !== state.stateVersion ||
      continuation.sourceCardInstanceId !== hostId ||
      continuation.sourceCardDefinitionId !== binding.instance.definitionId ||
      state.run ||
      state.activeSide !== "corp" ||
      state.corp.servers.find((s) => s.id === continuation.targetServerId)?.ice[
        continuation.targetIcePosition
      ] !== hostId)
  )
    throw Error("archives_ice_host_rez_continuation_changed");
  const ids = selected.map(
    (optionId) => choice.options.find(({ id }) => optionId === id)?.value,
  );
  if (
    !ids.every(
      (id): id is CardInstanceId =>
        typeof id === "string" && allowed.includes(id),
    )
  )
    throw Error("archives_ice_host_rez_sources_changed");
  delete state.pendingChoice;
  for (const id of ids) {
    const card = state.cardInstances[id]!;
    removeFromAllZones(state, id);
    ensureSpecialZones(state).setAside.push(id);
    card.hostedOn = hostId;
    card.corpHostedArchivesIce = true;
    card.faceup = true;
    card.rezzed = false;
    card.zone = { side: "special", zone: "set_aside", visibility: "public" };
  }
  action.payload = {
    ...action.payload,
    sourceDefinitionId: binding.instance.definitionId,
    archivesIceHostedCount: ids.length,
  };
  return {
    hostId,
    resumeTemporaryNamedIceRez:
      continuation?.family === "temporary_named_ice_rez",
    resumeApproached:
      choice.source ===
      bindChoiceSource(CORP_ARCHIVES_ICE_HOST_REZ, { atApproach: true }),
  };
}
