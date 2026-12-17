import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { endOfRunnerTurnAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";

/** A mandatory rule result of the actual Runner turn ending, not a tagged-Corp
 * resource-trash action or a paid end-of-turn option. Use ordinary departure
 * bookkeeping without the preventable Corp trash window. */
export function resolveTaggedRunnerEndSourceTrash(
  state: GameState,
  action: LegalAction,
  trash: (id: CardInstanceId) => void,
): void {
  if (state.activeSide !== "runner" || state.runner.tags < 1 || state.run)
    return;
  for (const id of [...state.runner.rig.resources].sort()) {
    const source = state.cardInstances[id];
    if (!source?.faceup || source.controller !== "runner" || source.maintenance)
      continue;
    const definition = definitionFor(state, id);
    for (const {
      ability,
      sourceAbilityId,
    } of endOfRunnerTurnAbilityBindingsForDefinition(definition)) {
      if (
        !ability.mandatory ||
        !ability.effects.some(
          (effect) =>
            effect.kind === "trash_source" && effect.preventable === false,
        )
      )
        continue;
      const [effect] = ability.effects;
      if (
        ability.condition?.kind !== "runner_is_tagged" ||
        ability.effects.length !== 1 ||
        effect?.kind !== "trash_source" ||
        effect.visibility !== "public"
      )
        throw Error(
          "tagged_end_turn_unpreventable_self_trash_contract_invalid",
        );
      trash(id);
      if (!state.runner.heap.includes(id))
        throw Error("tagged_end_turn_unpreventable_self_trash_not_resolved");
      (action.resolvedEffects ??= []).push({
        effectId: `${id}:${sourceAbilityId}:tagged-end-turn-trash`,
        kind: "trash_source",
        side: "runner",
        amount: 1,
        visibility: "public",
        sourceCardInstanceId: id,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        reason: "tagged_end_turn_unpreventable_self_trash",
      });
      break;
    }
  }
}
