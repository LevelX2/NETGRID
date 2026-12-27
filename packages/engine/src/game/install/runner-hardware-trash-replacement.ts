import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { noteHardwareReturn } from "../../mechanics/runner-deck-host-state";
import { definitionFor } from "../state/card-server-lookup";

export function runnerHardwareTrashReplacement(
  state: Pick<GameState, "runner" | "cardInstances">,
  id: CardInstanceId,
): CardInstanceId | undefined {
  if (
    !state.runner.rig.hardware.includes(id) ||
    state.cardInstances[id]?.controller !== "runner"
  )
    return;
  return state.runner.rig.resources.find((candidate) => {
    const source = state.cardInstances[candidate];
    return (
      source?.faceup &&
      !source.maintenance &&
      source.controller === "runner" &&
      engineCardByDefinitionId(source.definitionId)?.engine
        .runnerHardwareTrashReplacement?.kind === "return_hardware_to_grip"
    );
  });
}

export function recordRunnerHardwareTrashReplacement(
  state: GameState,
  action: LegalAction | undefined,
  source: CardInstanceId,
  target: CardInstanceId,
  previouslyVisible: boolean,
): void {
  if (!action) {
    if (previouslyVisible) noteHardwareReturn(state, target, definitionFor(state, source).id);
    return;
  }
  const license = definitionFor(state, source);
  const effects = (action.resolvedEffects ??= []);
  effects.push({
    effectId: `runner_hardware_return:${state.stateVersion + 1}:${effects.length}`,
    kind: "return_installed_hardware_instead_of_trash",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: license.id,
    sourceTitle: license.title,
    ...(previouslyVisible
      ? { targetCardDefinitionId: definitionFor(state, target).id }
      : {}),
    amount: 1,
  });
}
