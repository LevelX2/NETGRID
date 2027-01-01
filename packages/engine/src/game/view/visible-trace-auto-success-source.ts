import type { GameState } from "@netgrid/shared";
import { definitionFor, runnerInstalledCardIds } from "../state/card-server-lookup";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";

/** Only physically installed, face-up Runner sources certify a public trace. */
export function visibleTraceAutoSuccessSource(state: GameState) {
  return traceAutoSuccessSource({
    runnerInstalledCardIds: () =>
      runnerInstalledCardIds(state).filter(
        (id) => state.cardInstances[id]?.faceup === true,
      ),
    definitionFor: (id) => definitionFor(state, id),
  });
}
