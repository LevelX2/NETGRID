import type {
  CardInstanceId,
  ChoiceOption,
  GameState,
  ServerId,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
const SOURCE = "card_effect.advancement_run_credits";
type Fort = Exclude<ServerId, "new_remote">;

export function advancementRunCounterOptions(
  state: GameState,
  serverId: Fort,
): ChoiceOption[] {
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("advancement_run_fort_missing");
  return [...server.root, ...server.ice].flatMap((id, index) => {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.zone.side !== "corp" ||
      (card.zone.zone !== "serverRoot" && card.zone.zone !== "serverIce") ||
      card.zone.serverId !== serverId ||
      !Number.isSafeInteger(card.advancementCounters) ||
      card.advancementCounters < 0
    )
      throw Error("advancement_run_target_invalid");
    const definition = CARD_DEFINITIONS_BY_ID[card.definitionId]!;
    return Array.from({ length: card.advancementCounters }, (_, n) => ({
      id: `counter_${index}_${n}`,
      value: id,
      label: `${definition.title} · ${n + 1}`,
      metadata: {
        targetDefinitionId: definition.id,
        targetServerId: serverId,
        ...(card.zone.zone === "serverIce"
          ? { targetIcePosition: server.ice.indexOf(id) + 1 }
          : {}),
        amount: n + 1,
        secondaryAmount: index + 1,
      },
    }));
  });
}

export function openAdvancementRunCredits(
  state: GameState,
  sourceId: CardInstanceId,
  serverId: Fort,
  capabilityKey: string | undefined,
) {
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    !state.run ||
    !capabilityKey ||
    state.pendingChoice ||
    !state.corp.archives.includes(sourceId)
  )
    throw Error("advancement_run_origin_invalid");
  const options = advancementRunCounterOptions(state, serverId);
  if (!options.length) throw Error("advancement_run_counters_missing");
  state.pendingChoice = {
    choiceId: `${SOURCE}:${state.stateVersion + 1}`,
    source: SOURCE,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: source.definitionId,
    side: "corp",
    kind: "select_cards",
    presentationKey: "advancement_run_credits",
    prompt: "Wähle die zu entfernenden Entwicklungsmarker.",
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
    minSelections: 0,
    maxSelections: options.length,
    options,
    advancementRunCredits: {
      serverId,
      runId: state.run.runId,
      capabilityKey,
      resumeSide: state.activeSide,
    },
  };
  state.activeSide = "corp";
}
