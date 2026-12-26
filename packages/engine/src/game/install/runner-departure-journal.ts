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
): "program" | "hardware" | "resource" | undefined {
  return state.runner.rig.programs.includes(id)
    ? "program"
    : state.runner.rig.hardware.includes(id)
      ? "hardware"
      : state.runner.rig.resources.includes(id)
        ? "resource"
        : undefined;
}

export function noteRunnerInstallationDeparture(
  state: GameState,
  id: CardInstanceId,
) {
  const journal = journals.get(state);
  if (
    !journal ||
    !(state.runner.rig.hardware.length || state.runner.rig.resources.length)
  )
    return;
  const departedType = runnerInstallationType(state, id);
  const departed = state.cardInstances[id];
  if (
    !departedType ||
    departed?.controller !== "runner" ||
    (!departed.faceup && departedType !== "resource")
  )
    return;
  if (
    departed.faceup &&
    !departed.maintenance &&
    cardImplementationForDefinitionId(departed.definitionId)
      ?.lifecycle?.on_own_runner_installation_departure_damage
  ) {
    const rows = (state.pendingRunnerOwnDepartureDamage ??= []);
    if (!rows.some((row) => row.sourceCardId === id))
      rows.push({ sourceCardId: id, sourceDefinitionId: departed.definitionId, nextPacket: 0 });
  }
  for (const watcherId of [
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]) {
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
      ...(!departed.faceup ? { departedWasHidden: true } : {}),
    });
  }
}

/** The effect controller chooses heap order. Only interchangeable Runner
 * packets may be linearized here, using the pre-departure rig for RNG identity. */
export function orderBatchDepartureDamage(
  state: GameState,
  previousCount: number,
  resources: readonly CardInstanceId[],
) {
  const rows = state.pendingRunnerOwnDepartureDamage;
  if (!rows || rows.length <= previousCount + 1) return;
  const batch = rows.slice(previousCount);
  const definition = batch[0]!.sourceDefinitionId;
  const rule = cardImplementationForDefinitionId(definition)
    ?.lifecycle?.on_own_runner_installation_departure_damage;
  if (rule?.simultaneousResolution.kind !== "order_independent_between_copies" ||
      batch.some(row => row.sourceDefinitionId !== definition ||
        !resources.includes(row.sourceCardId)))
    throw Error("runner_departure_order_choice_required");
  batch.sort((a, b) => resources.indexOf(a.sourceCardId) - resources.indexOf(b.sourceCardId));
  rows.splice(previousCount, batch.length, ...batch);
}
