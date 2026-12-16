import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { shuffleRunnerStackAndRefreshZones } from "../hidden-zone/runner-stack-shuffle";
import { definitionFor } from "./card-server-lookup";
import { shuffleStateIds } from "./draw-random";
import { removeFromAllZones } from "./zone-mutation";

export const RUNNER_STACK_RECALL_CHOICE = "operation.runner_stack_recall";
export const RUNNER_STACK_RECALL_TRASH = "operation_runner_stack_recall_trash";

export function runnerStackRecallSource(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const instance = state.cardInstances[sourceId];
  const rule =
    instance &&
    engineCardByDefinitionId(instance.definitionId)?.engine.corpUtility;
  if (
    !instance ||
    !state.corp.archives.includes(sourceId) ||
    rule?.kind !== "recall_runner_stack_definition" ||
    rule.badPublicity !== 3
  )
    throw Error("stack_recall_source_unbound");
  return { instance, rule, definition: definitionFor(state, sourceId) };
}

/** Stack copies are placed in Heap, not treated as installed-card trash.
 * Protection/replacement of the installed batch has already settled here. */
export function finishRunnerStackRecall(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  chosenDefinitionId: CardDefinitionId | undefined,
  installedTargets: readonly CardInstanceId[],
) {
  const source = runnerStackRecallSource(state, sourceId);
  const stackCopies = state.runner.stack.filter(
    (id) => state.cardInstances[id]?.definitionId === chosenDefinitionId,
  );
  for (const id of stackCopies) {
    const card = state.cardInstances[id]!;
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    state.cardInstances[id] = {
      ...card,
      faceup: true,
      rezzed: true,
      controller: "runner",
      zone: { side: "runner", zone: "heap" },
    };
  }
  state.runner.stack = shuffleRunnerStackAndRefreshZones({
    stack: state.runner.stack,
    cardInstances: state.cardInstances,
    shuffle: (ids) =>
      shuffleStateIds(state, ids, [
        RandomPurposeCode.RunnerStackRecallShuffle,
        source.instance.definitionId,
        state.stateVersion,
      ]),
  }).shuffledStack;
  const installedTrashed = installedTargets.filter((id) =>
    state.runner.heap.includes(id),
  ).length;
  const target =
    chosenDefinitionId === undefined
      ? undefined
      : stackCopies[0]
        ? definitionFor(state, stackCopies[0])
        : undefined;
  (action.resolvedEffects ??= []).push({
    effectId: `${sourceId}:stack_recall:${state.stateVersion}`,
    kind: "runner_stack_recall",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: source.instance.definitionId,
    sourceTitle: source.definition.title,
    ...(target
      ? { targetCardDefinitionId: target.id, cardTitle: target.title }
      : {}),
    amount: stackCopies.length,
    runnerRecallInstalledTrashed: installedTrashed,
    runnerRecallInstalledNotTrashed: installedTargets.length - installedTrashed,
  });
}
