import {
  type CardInstanceId,
  type ChoiceOption,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { addInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_START_ICE_CONVOY = "corp.start_ice_convoy";

function convoy(state: GameState, sourceId: CardInstanceId) {
  const ice = state.cardInstances[sourceId];
  const rule =
    ice &&
    cardImplementationForDefinitionId(ice.definitionId)?.corpStartIceConvoy;
  if (
    !rule ||
    !ice.rezzed ||
    ice.maintenance ||
    ice.controller !== "corp" ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce"
  )
    return;
  const zone = ice.zone;
  const from = state.corp.servers.find(({ id }) => id === zone.serverId);
  const position = from?.ice.indexOf(sourceId) ?? -1;
  if (
    !from ||
    position < 0 ||
    !state.corp.servers.some(({ id }) => id !== from.id)
  )
    return;
  const adjacentId = from.ice[position - 1];
  const adjacent = adjacentId ? state.cardInstances[adjacentId] : undefined;
  return {
    ice,
    from,
    position,
    rule,
    inner: adjacent?.controller === "corp" ? adjacent : undefined,
  };
}

export function dueCorpStartIceConvoy(
  state: GameState,
  sourceId: CardInstanceId,
) {
  return convoy(state, sourceId) !== undefined;
}

function convoyOptions(
  state: GameState,
  sourceId: CardInstanceId,
): ChoiceOption[] {
  const move = convoy(state, sourceId);
  if (!move) return [];
  return [
    { id: "decline", label: "ICE nicht verschieben", value: "decline" },
    ...state.corp.servers
      .filter(({ id }) => id !== move.from.id)
      .flatMap((dest) =>
        (move.inner ? [false, true] : [false]).map((together) => ({
          id: `convoy_${dest.id}_${together ? "pair" : "solo"}`,
          value: dest.id,
          label: together
            ? `${dest.label}: mit innerem ICE`
            : `${dest.label}: nur dieses ICE`,
          metadata: {
            sourceServerId: move.from.id,
            targetServerId: dest.id,
            sourceIcePosition: move.position,
            targetIcePosition: dest.ice.length + Number(together),
            amount: move.rule.strainPerMovedIce * (together ? 2 : 1),
            ...(together && move.inner
              ? { targetCardInstanceId: move.inner.instanceId }
              : {}),
          },
        })),
      ),
  ];
}

export function startCorpIceConvoy(state: GameState, sourceId: CardInstanceId) {
  const options = convoyOptions(state, sourceId);
  if (options.length < 2 || state.pendingChoice)
    throw Error("corp_start_convoy_unavailable");
  state.pendingChoice = {
    choiceId: `${CORP_START_ICE_CONVOY}:${state.stateVersion + 1}`,
    source: CORP_START_ICE_CONVOY,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definitionFor(state, sourceId).id,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_start_ice_convoy",
    prompt:
      "Wähle ein anderes Fort und ob das unmittelbar innere ICE mitzieht.",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

export function resolveCorpStartIceConvoy(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice;
  const ids = selectedChoiceIds(player.selectedChoices);
  const id = choice?.sourceCardInstanceId;
  if (
    choice?.source !== CORP_START_ICE_CONVOY ||
    !id ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    ids.length !== 1 ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    state.phase !== "corp_draw_phase" ||
    state.activeSide !== "corp" ||
    !state.corpTurnFlags?.corpStartOfTurnResolvedSourceIds?.includes(id)
  )
    throw Error("corp_start_convoy_choice_invalid");
  const selected = choice.options.find(({ id }) => id === ids[0]);
  const option = convoyOptions(state, id).find(({ id }) => id === ids[0]);
  const move = convoy(state, id);
  if (
    !move ||
    !selected ||
    !option ||
    JSON.stringify(selected.metadata) !== JSON.stringify(option.metadata) ||
    move.ice.definitionId !== choice.sourceCardDefinitionId
  )
    throw Error("corp_start_convoy_revalidation_failed");
  delete state.pendingChoice;
  if (option.id === "decline") return;
  const dest = state.corp.servers.find(({ id }) => id === option.value)!;
  const together = option.metadata?.targetCardInstanceId;
  const moved = move.from.ice.splice(
    move.position - Number(Boolean(together)),
    together ? 2 : 1,
  );
  dest.ice.push(...moved);
  for (const id of moved)
    state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: dest.id,
    };
  const mutation = addInstalledIceCounters(
    state,
    id,
    "strain",
    move.rule.strainPerMovedIce * moved.length,
  );
  const definition = definitionFor(state, id);
  (action.resolvedEffects ??= []).push({
    effectId: `corp-start-ice-convoy:${state.stateVersion}:${id}`,
    kind: "counter_change",
    visibility: "public",
    side: "corp",
    reason: "card_resolver",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    cardDefinitionId: definition.id,
    cardTitle: definition.title,
    counterType: "strain",
    addedCounterAmount: mutation.after - mutation.before,
    remainingCounters: mutation.after,
    counterMutation: mutation,
  });
}
