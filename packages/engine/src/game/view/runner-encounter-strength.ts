import type { GameState, VisibleCard } from "@netgrid/shared";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import {
  activeInstalledRunnerCard,
  eligibleStrengthBoostTarget,
  runnerStrengthBoostForSource,
} from "../run/runner-strength-boost";

/** Only the guaranteed, cost-free outcome for one encounter. Execution
 * still requires the actual encounter and its current legal offer. */
export function runnerEncounterStrength(
  state: GameState,
  id: string,
): VisibleCard["runnerEncounterStrength"] {
  const rule = runnerStrengthBoostForSource(state, id);
  if (
    !rule ||
    rule.duration !== "current_encounter" ||
    rule.timing !== "during_ice_encounter" ||
    rule.target !== "installed_runner_icebreaker" ||
    rule.cost.tap ||
    rule.cost.trashSelf ||
    rule.amount <= 0 ||
    !activeInstalledRunnerCard(state, id) ||
    state.run?.runStrengthBoostUsedSourceIds?.includes(id)
  )
    return;
  const targetIds = runnerInstalledCardIds(state).filter((target) =>
    eligibleStrengthBoostTarget(state, target),
  );
  if (!targetIds.length) return;
  return {
    condition: "unused_safe_boost_on_current_rig",
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    sourceId: id,
    sourceDefinitionId: state.cardInstances[id]!.definitionId,
    targetIds,
    amount: rule.amount,
  };
}
