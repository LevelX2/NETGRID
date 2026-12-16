import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { startRunnerMemoryCheckpointChoice } from "../checkpoints/runner-memory-checkpoint";
import { definitionFor } from "../state/card-server-lookup";
import { runnerProgramUsesMemory } from "../state/runner-program-trash";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  createRunnerInstalledTrashImminentEvent,
  openEventModificationWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";
import {
  runnerInstallationType,
  takeRunnerDepartureJournal,
  type RunnerDepartureReaction,
} from "./runner-departure-journal";

function stillBound(state: GameState, row: RunnerDepartureReaction) {
  const watcher = state.cardInstances[row.watcherId];
  const departed = state.cardInstances[row.departedId];
  if (
    !watcher ||
    !departed ||
    row.watcherId === row.departedId ||
    departed.definitionId !== row.departedDefinitionId ||
    watcher.definitionId !== row.watcherDefinitionId ||
    watcher.controller !== "runner" ||
    watcher.maintenance ||
    !watcher.faceup ||
    runnerInstallationType(state, row.watcherId) !== "hardware" ||
    runnerInstallationType(state, row.departedId)
  )
    return false;
  const rule = cardImplementationForDefinitionId(watcher.definitionId)
    ?.lifecycle?.on_other_runner_installation_leaves;
  return (
    rule?.effect === "trash_source" &&
    rule.visibility === "public" &&
    rule.watchedTypes.includes(row.departedType)
  );
}

/** Move observations preserve physical installed membership and trigger owners.
 * At a normal window boundary resolve identical causes together, using the
 * same prevention and trash/memory processing as other printed trash effects. */
export function resolveRunnerDepartureReactions(
  state: GameState,
  action: LegalAction,
  options?: { deterministicInstallQuote: true },
) {
  const pending = [
    ...(state.pendingRunnerDepartureReactions ?? []),
    ...takeRunnerDepartureJournal(state),
  ];
  delete state.pendingRunnerDepartureReactions;
  let removedHardware = false;
  while (pending.length) {
    const row = pending.shift()!;
    if (!stillBound(state, row)) continue;
    if (state.winner) return;
    if (state.pendingChoice || state.eventModificationWindow) {
      state.pendingRunnerDepartureReactions = [row, ...pending].filter((r) =>
        stillBound(state, r),
      );
      return;
    }
    const group = [
      row,
      ...pending.filter(
        (r) => r.departedId === row.departedId && stillBound(state, r),
      ),
    ];
    const targets = [...new Set(group.map((r) => r.watcherId))];
    const members = new Set(targets);
    const remainder = pending.filter((r) => !members.has(r.watcherId));
    pending.splice(0, pending.length, ...remainder);
    const event = createRunnerInstalledTrashImminentEvent(
      state,
      targets,
      "runner_hardware_departure",
      "ordered_batch",
      row.departedId,
      row.departedDefinitionId,
    );
    event.controller = "runner";
    if (
      !options?.deterministicInstallQuote &&
      openEventModificationWindow(state, event, action)
    ) {
      if (pending.length) state.pendingRunnerDepartureReactions = pending;
      return;
    }
    const isolated = { ...action, payload: {} };
    const result = resolveRunnerInstalledTrashImminentEvent(
      state,
      event,
      isolated,
      [],
    );
    removedHardware ||= result.trashedCount > 0;
    if (isolated.resolvedEffects)
      action.resolvedEffects = isolated.resolvedEffects;
    pending.push(...takeRunnerDepartureJournal(state));
  }
  if (removedHardware && !options?.deterministicInstallQuote)
    startRunnerMemoryCheckpointChoice({
      state,
      runnerMemoryLimit: () => runnerMemoryLimit(state),
      runnerProgramUsesMemory: (id) => runnerProgramUsesMemory(state, id),
      definitionFor: (id) => definitionFor(state, id),
      trashRunnerInstalledCardToHeap: (id, origin) =>
        trashRunnerInstalledCardToHeap(state, id, origin),
    });
}
