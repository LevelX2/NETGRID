import { getPlayerView } from "../../packages/engine/src/index";
import type { GameState, Side } from "../../packages/shared/src/index";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "../../apps/server/src/event-projection";

export function chroniclePerspectives(
  state: GameState,
  start: number,
  side: Side,
) {
  const records = state.eventLog
    .slice(start)
    .map((event) =>
      projectEngineEventToServerRecord(state.matchId, event, false, 0),
    );
  return [
    getPlayerView(state, side).publicEvents.slice(start),
    projectReplayEventsForPerspective(records, side),
  ];
}
