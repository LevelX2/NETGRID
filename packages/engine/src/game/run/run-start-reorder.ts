import type {
  CardInstanceId, ChoiceOption, GameState, LegalAction, PublicEventPayload,
} from "@netgrid/shared";
import { mustServer } from "../state/card-server-lookup";

type ReorderAction = LegalAction & Pick<PublicEventPayload, "runStartReorder" | "runStartReorderWindow">;

function binding(state: GameState, cardId: CardInstanceId) {
  const run = state.run;
  const source = state.cardInstances[cardId];
  if (!run || !source?.rezzed) throw Error("run_start_reorder_source_missing");
  const server = mustServer(state, run.attackedServerId);
  const sourceRootPosition = server.root.indexOf(cardId);
  if (sourceRootPosition < 0) throw Error("run_start_reorder_wrong_fort");
  return {
    runId: run.runId, serverId: server.id, iceCount: server.ice.length,
    sourceDefinitionId: source.definitionId, sourceRootPosition,
  };
}

// Read the offered upgrade options, never the private list of ICE choices.
export function recordRunStartReorderWindow(
  state: GameState,
  action: ReorderAction | undefined,
  decision: "offered" | "declined",
  options: readonly ChoiceOption[],
): void {
  if (!action) return;
  const sources = options.flatMap(option => {
    if (!option.id.startsWith("herman_")) return [];
    if (typeof option.value !== "string") throw Error("run_start_reorder_option_unbound");
    return [binding(state, option.value as CardInstanceId)];
  }).sort((a, b) => a.sourceRootPosition - b.sourceRootPosition);
  const first = sources[0];
  if (!first) return;
  action.runStartReorderWindow = {
    decision, runId: first.runId, serverId: first.serverId, iceCount: first.iceCount,
    sources: sources.map(({ sourceDefinitionId, sourceRootPosition }) =>
      ({ sourceDefinitionId, sourceRootPosition })),
  };
}

export function recordRunStartReorder(
  state: GameState,
  action: ReorderAction,
  cardId: CardInstanceId,
  stage: "selecting" | "confirmed" | "insufficient",
): void {
  action.runStartReorder = { stage, ...binding(state, cardId) };
}
