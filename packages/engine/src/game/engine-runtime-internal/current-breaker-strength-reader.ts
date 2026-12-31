import type { CardInstanceId, GameState } from "@netgrid/shared";
import {
  runnerCurrentEncounterBreakerStrength,
  type RunnerEncounterActionHost,
} from "../run/encounter-actions";
import { visibleOwnCard } from "../view/card-view";

/** Read current strength at the caller's state boundary. Only an actual
 * encounter needs the live encounter-action host; never retain it. */
export function readCurrentBreakerStrength(
  state: GameState,
  id: CardInstanceId,
  encounterHostForState: (state: GameState) => RunnerEncounterActionHost,
): number | undefined {
  const run = state.run;
  return run?.encounteredIceId && run.phase === "encounter_ice"
    ? runnerCurrentEncounterBreakerStrength(
        encounterHostForState(state),
        id,
        run.encounteredIceId,
      )
    : visibleOwnCard(state, id).strength;
}
