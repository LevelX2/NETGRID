import { CHRONICLE_START_SLOTS } from "@netgrid/shared";
import type { ChoiceRequest, GameState, LegalAction, PublicChroniclePart, PublicEventPayload } from "@netgrid/shared";

function replacementPart(
  choice: ChoiceRequest | undefined,
  version: number,
  step: 0 | 1,
  source: unknown,
): PublicChroniclePart {
  const bound = choice?.continuation;
  if (!choice || choice.side !== "runner" ||
      bound?.family !== "runner_hidden_draw_keep_or_top_replacement" ||
      bound.createdAtStateVersion !== choice.stateVersion ||
      bound.createdAtStateVersion !== version ||
      bound.sourceCardDefinitionId !== source)
    throw Error("public_draw_replacement_binding_invalid");
  return {
    originStateVersion: bound.createdAtStateVersion,
    startId: CHRONICLE_START_SLOTS.choice, step, owner: "runner", sourceDefinitionId: bound.sourceCardDefinitionId,
    status: step ? "completed" : "open",
    receipt: { kind: step ? "drawReplacementResolved" : "drawReplacementOpened" },
  };
}

/** Bind public choice facts without inspecting its private card candidates. */
export function publicRunnerDrawReplacementContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "chronicleParts"> {
  const result = action.payload, chronicleParts: PublicChroniclePart[] = [];
  if (result?.crashEverettDisposition !== undefined) {
    if (action.type !== "resolve_choice" || action.side !== "runner" ||
        (result.crashEverettDisposition !== "top" && result.crashEverettDisposition !== "trash"))
      throw Error("public_draw_replacement_result_invalid");
    if (result.crashEverettDisposition === "trash") {
      const id = result.drawReplacementTrashEffectId;
      const effect = typeof id === "number" && Number.isSafeInteger(id) && id >= 0
        ? action.resolvedEffects?.[id] : undefined;
      if (effect?.kind !== "trash_card" || effect.side !== "runner" ||
          effect.visibility !== "public" || effect.reason !== "runner_draw_replacement" ||
          effect.sourceDefinitionId !== result.drawReplacementSourceDefinitionId ||
          effect.cardDefinitionId === undefined)
        throw Error("public_draw_replacement_trash_effect_invalid");
    } else if (result.drawReplacementTrashEffectId !== undefined) {
      throw Error("public_draw_replacement_private_return_has_trash");
    }
    chronicleParts.push(replacementPart(before.pendingChoice, before.stateVersion, 1, result.drawReplacementSourceDefinitionId));
  }
  if (result?.crashEverettChoiceOpened === true) {
    if (state.pendingChoice?.choiceId === before.pendingChoice?.choiceId)
      throw Error("public_draw_replacement_not_opened");
    chronicleParts.push(replacementPart(state.pendingChoice, state.stateVersion, 0, result.drawReplacementSourceDefinitionId));
  }
  return chronicleParts.length ? { chronicleParts } : {};
}
