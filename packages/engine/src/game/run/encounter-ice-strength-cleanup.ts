import type { GameState, LegalAction } from "@netgrid/shared";
import { clearEncounterIceStrengthBonuses } from "../../ability-engine/encounter-ice-strength";
import {
  appendPublicCounterMutation,
  installedCorpPosition,
  publicCounterMutation,
} from "../counters/public-counter-mutations";

/** Finish the rule effects first; expose only side-safe counter positions. */
export function cleanupEncounterIceStrength(
  state: GameState,
  action?: LegalAction,
): void {
  const changes = clearEncounterIceStrengthBonuses(state);
  if (!action) return;
  for (const change of changes) {
    const scope = installedCorpPosition(state, change.targetIceId);
    if (!scope) throw Error("ENCOUNTER_END_ICE_COUNTER_POSITION_MISSING");
    appendPublicCounterMutation(
      action,
      publicCounterMutation({
        operation: "add",
        counterType: change.counterType,
        scope,
        before: change.before,
        after: change.after,
      }),
    );
  }
}
