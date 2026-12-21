import {
  isCardDefinitionId,
  type CardDefinition,
  type CardDefinitionId,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  createRunnerInstalledTrashImminentEvent,
  openEventModificationWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import {
  finishRunnerStackRecall,
  runnerStackRecallSource,
  RUNNER_STACK_RECALL_CHOICE,
  RUNNER_STACK_RECALL_TRASH,
} from "../state/runner-stack-recall";
import { BAD_PUBLICITY_LOSS_THRESHOLD } from "../win-conditions";

export function startRunnerStackRecall(
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
) {
  const source = runnerStackRecallSource(state, action.source);
  if (
    state.runner.tags < 1 ||
    action.side !== "corp" ||
    source.definition.id !== definition.id ||
    state.pendingChoice
  )
    throw Error("stack_recall_play_illegal");
  state.corp.badPublicity += source.rule.badPublicity;
  (action.resolvedEffects ??= []).push({
    effectId: `${source.instance.instanceId}:stack_recall_publicity:${state.stateVersion}`,
    kind: "add_bad_publicity",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: source.definition.id,
    sourceTitle: source.definition.title,
    amount: source.rule.badPublicity,
    corpBadPublicityAfter: state.corp.badPublicity,
  });
  // Bad Publicity 7 ends the game before either side sees any search data.
  if (state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD) return;
  if (!state.runner.stack.length) {
    finishRunnerStackRecall(
      state,
      action,
      source.instance.instanceId,
      undefined,
      [],
    );
    return;
  }

  const definitions = new Map<
    CardDefinitionId,
    { title: string; count: number }
  >();
  for (const id of state.runner.stack) {
    const card = definitionFor(state, id);
    const previous = definitions.get(card.id);
    definitions.set(card.id, {
      title: card.title,
      count: (previous?.count ?? 0) + 1,
    });
  }
  // Sorting by definition makes the private choices independent of actual pile order.
  const version = state.stateVersion + 1;
  const rig = runnerInstalledCardIds(state)
    .map((id) => state.cardInstances[id]!)
    .filter((card) => card.faceup && card.controller === "runner");
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    sourceDefinitionId: source.definition.id,
  };
  state.pendingChoice = {
    choiceId: `${RUNNER_STACK_RECALL_CHOICE}:${version}:${source.instance.instanceId}`,
    source: RUNNER_STACK_RECALL_CHOICE,
    sourceCardInstanceId: source.instance.instanceId,
    sourceCardDefinitionId: source.definition.id,
    side: "corp",
    kind: "select_option",
    presentationKey: "runner_stack_recall",
    prompt: "Wähle privat eine Karte aus dem Runner-Stack.",
    options: [...definitions]
      .sort(([a], [b]) => a - b)
      .map(([id, card]) => ({
        id: `recall:${id}`,
        label: card.title,
        value: id,
        metadata: {
          amount: card.count,
          secondaryAmount: rig.filter(
            (installed) => installed.definitionId === id,
          ).length,
        },
      })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    visibility: "hidden_info_barrier",
  };
}

export function resolveRunnerStackRecall(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  const option = choice?.options.find((o) => o.id === selected[0]);
  const chosen = option?.value;
  if (
    choice?.source !== RUNNER_STACK_RECALL_CHOICE ||
    action.side !== "corp" ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    selected.length !== 1 ||
    !choice.sourceCardInstanceId ||
    !isCardDefinitionId(chosen) ||
    option?.id !== `recall:${chosen}` ||
    !state.runner.stack.some(
      (id) => state.cardInstances[id]?.definitionId === chosen,
    )
  )
    throw Error("stack_recall_choice_stale");
  const source = runnerStackRecallSource(state, choice.sourceCardInstanceId);
  if (source.definition.id !== choice.sourceCardDefinitionId)
    throw Error("stack_recall_choice_source_mismatch");
  delete state.pendingChoice;
  const targets = runnerInstalledCardIds(state).filter((id) => {
    const card = state.cardInstances[id]!;
    return card.definitionId === chosen && card.controller === "runner";
  });
  if (!targets.length) {
    finishRunnerStackRecall(
      state,
      action,
      source.instance.instanceId,
      chosen,
      [],
    );
    return;
  }
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    targets,
    RUNNER_STACK_RECALL_TRASH,
    "ordered_batch",
    source.instance.instanceId,
    source.definition.id,
  );
  event.payload.stackRecallTargetDefinitionId = chosen;
  if (openEventModificationWindow(state, event, action)) return;
  resolveRunnerInstalledTrashImminentEvent(state, event, action, []);
}
