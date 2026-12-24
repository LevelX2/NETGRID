import { returnActingSide } from "../../mechanics/acting-side";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { trashRunnerInstalledCardToHeap } from "./damage-runtime-context";

export const RUN_TAG_RECEIPT_REMOVAL_SOURCE = "runner.post_tag_receipt_remove_one";

function eligible(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  return card && card.controller === "runner" && card.rezzed && card.faceup &&
    !card.maintenance && state.runner.rig.resources.includes(id) &&
    cardImplementationForDefinitionId(card.definitionId)?.lifecycle?.on_runner_run_tag_receipt
    ? card : undefined;
}

export function captureRunTagReceiptRemoval(state: GameState): void {
  if (!state.run || state.pendingRunTagReceiptRemoval) return;
  const remaining = state.runner.rig.resources.filter((id) => eligible(state, id));
  if (remaining.length)
    state.pendingRunTagReceiptRemoval = { runId: state.run.runId, remaining: remaining.sort() };
}

export function resumeRunTagReceiptRemoval(state: GameState): boolean {
  const frame = state.pendingRunTagReceiptRemoval;
  if (!frame) return false;
  if (state.pendingChoice || state.eventModificationWindow) return true;
  while (frame.remaining[0] && !eligible(state, frame.remaining[0]))
    frame.remaining.shift();
  const id = frame.remaining[0],
    source = id ? eligible(state, id) : undefined;
  if (
    !id ||
    !source ||
    state.winner ||
    frame.runId !== state.run?.runId ||
    state.runner.tags < 1
  ) {
    if (frame.returnActiveSide && !state.winner)
      returnActingSide(state, frame.returnActiveSide);
    delete state.pendingRunTagReceiptRemoval;
    return false;
  }
  frame.returnActiveSide ??= state.activeSide;
  state.activeSide = "runner";
  state.pendingChoice = {
    choiceId: `run_tag_receipt_removal_${frame.runId}_${id}_${state.stateVersion + 1}`,
    source: RUN_TAG_RECEIPT_REMOVAL_SOURCE,
    presentationKey: "run_tag_receipt_removal",
    sourceCardInstanceId: id,
    sourceCardDefinitionId: source.definitionId,
    side: "runner",
    prompt: "Diese Ressource trashen und genau 1 Tag entfernen?",
    kind: "select_option",
    options: [
      { id: "remove_1", value: 1, label: "Ressource trashen und 1 Tag entfernen", metadata: { amount: 1 } },
      { id: "remove_0", value: 0, label: "Nicht verwenden", metadata: { amount: 0 } },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  return true;
}

export function resolveRunTagReceiptRemoval(state: GameState, action: LegalAction, playerAction: PlayerAction): void {
  const frame = state.pendingRunTagReceiptRemoval;
  const choice = state.pendingChoice;
  const id = frame?.remaining[0];
  const source = id ? eligible(state, id) : undefined;
  const selections = selectedChoiceIds(playerAction.selectedChoices);
  if (!frame || !choice || choice.source !== RUN_TAG_RECEIPT_REMOVAL_SOURCE ||
      state.run?.runId !== frame.runId || !id || !source || state.runner.tags < 1 ||
      choice.sourceCardInstanceId !== id || choice.sourceCardDefinitionId !== source.definitionId ||
      choice.stateVersion !== state.stateVersion || action.payload?.choiceId !== choice.choiceId ||
      playerAction.side !== "runner" || action.side !== "runner" || selections.length !== 1 ||
      (selections[0] !== "remove_1" && selections[0] !== "remove_0")) {
    throw Error("run_tag_receipt_removal_binding_invalid");
  }
  delete state.pendingChoice;
  frame.remaining.shift();
  const accepted = selections[0] === "remove_1";
  if (accepted) {
    trashRunnerInstalledCardToHeap(state, id, action, "runner");
    state.runner.tags--;
  }
  action.payload = { ...action.payload, runTagReceiptRemovalSourceDefinitionId: source.definitionId,
    runTagReceiptRemovalAccepted: accepted, tagsRemoved: accepted ? 1 : 0, runnerTagsAfter: state.runner.tags };
}
