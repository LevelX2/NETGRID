import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor, mustInstance } from "../state/card-server-lookup";

/** Same printed-ICE trace limit authority for runtime and public projections. */
export function rabbitTraceLimitReductionForIceTrace(state: GameState): number {
  return Math.max(
    0,
    ...state.runner.rig.programs.map((id) => {
      const implementation = cardImplementationForDefinitionId(
        definitionFor(state, id).id,
      )?.runnerUtilityLongtail;
      return implementation?.kind === "rabbit_ice_trace_limit_reduction" &&
        mustInstance(state.cardInstances, id).rezzed
        ? implementation.amount
        : 0;
    }),
  );
}
