import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { CardInstanceId, GameState } from "@netgrid/shared";

export type RunnerDepartureReaction = NonNullable<
  GameState["pendingRunnerDepartureReactions"]
>[number];
const journals = new WeakMap<GameState, RunnerDepartureReaction[]>();

export function beginRunnerDepartureJournal(state: GameState) {
  journals.set(state, []);
}

export function endRunnerDepartureJournal(state: GameState) {
  journals.delete(state);
}

export function takeRunnerDepartureJournal(
  state: GameState,
): RunnerDepartureReaction[] {
  return journals.get(state)?.splice(0) ?? [];
}

export function runnerInstallationType(
  state: GameState,
  id: CardInstanceId,
): "program" | "hardware" | undefined {
  return state.runner.rig.programs.includes(id)
    ? "program"
    : state.runner.rig.hardware.includes(id)
      ? "hardware"
      : undefined;
}

export function noteRunnerInstallationDeparture(
  state: GameState,
  id: CardInstanceId,
) {
  const journal = journals.get(state);
  if (!journal || !state.runner.rig.hardware.length) return;
  const departedType = runnerInstallationType(state, id);
  const departed = state.cardInstances[id];
  if (!departedType || departed?.controller !== "runner" || !departed.faceup)
    return;
  for (const watcherId of state.runner.rig.hardware) {
    const watcher = state.cardInstances[watcherId];
    if (
      watcherId === id ||
      !watcher ||
      !watcher.faceup ||
      watcher.maintenance ||
      watcher.controller !== "runner"
    )
      continue;
    const reaction = cardImplementationForDefinitionId(watcher.definitionId)
      ?.lifecycle?.on_other_runner_installation_leaves;
    if (!reaction?.watchedTypes.includes(departedType)) continue;
    journal.push({
      watcherId,
      watcherDefinitionId: watcher.definitionId,
      departedId: id,
      departedDefinitionId: departed.definitionId,
      departedType,
    });
  }
}
