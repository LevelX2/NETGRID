import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { isRunnerTerritory } from "../turn/runner-territory";

/** A restriction, not a prevention payment. It is rechecked against current
 * installed resources and never imports the active-turn side to guess the actor. */
export function runnerCorpTrashProhibition(
  state: GameState,
  target: CardInstanceId,
  actor: Side | "system",
): CardInstanceId | undefined {
  if (actor !== "corp") return;
  const card = state.cardInstances[target];
  if (
    !card ||
    card.controller !== "runner" ||
    card.zone.side !== "runner" ||
    card.zone.zone !== "rig"
  )
    return;
  const hardware = state.runner.rig.hardware.includes(target);
  const resource = state.runner.rig.resources.includes(target);
  if (!hardware && !resource) return;
  if (resource && isRunnerTerritory(state, target)) return target;
  return state.runner.rig.resources.find((id) => {
    const source = state.cardInstances[id];
    if (!source?.faceup || source.maintenance || source.controller !== "runner")
      return false;
    const rule = engineCardByDefinitionId(source.definitionId)?.engine
      .runnerInstalledCorpTrashProhibition;
    return (
      (hardware && rule?.kind === "protect_installed_runner_hardware") ||
      (resource &&
        rule?.kind === "protect_other_installed_runner_resources" &&
        card.definitionId !== source.definitionId)
    );
  });
}

export function corpTrashableInstalledRunnerResourceIds(
  state: GameState,
): CardInstanceId[] {
  return state.runner.rig.resources.filter(
    (id) =>
      state.cardInstances[id]?.controller === "runner" &&
      definitionFor(state, id).type === "resource" &&
      !runnerCorpTrashProhibition(state, id, "corp"),
  );
}

export function recordRunnerCorpTrashProhibition(
  state: GameState,
  action: LegalAction | undefined,
  source: CardInstanceId,
  target: CardInstanceId,
): void {
  if (!action) return;
  const shield = definitionFor(state, source);
  const retained = state.cardInstances[target];
  const effects = (action.resolvedEffects ??= []);
  effects.push({
    effectId: `runner_trash_restricted:${state.stateVersion + 1}:${effects.length}`,
    kind: "prohibit_installed_runner_trash",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: shield.id,
    sourceTitle: shield.title,
    ...(retained?.faceup
      ? { targetCardDefinitionId: retained.definitionId }
      : {}),
    amount: 1,
  });
}
