import { damageExecutionBindingError } from "../damage/damage-execution-binding";
import type { GameState } from "@netgrid/shared";

export function validateFirstDamageRewards(
  errors: string[],
  state: GameState,
): void {
  const first = state.firstRunnerDamageThisTurn;
  if (
    first &&
    (!Number.isSafeInteger(first.turnSerial) ||
      first.turnSerial < 0 ||
      first.turnSerial > state.turnSerial! ||
      typeof first.damageId !== "string" ||
      !first.damageId)
  )
    errors.push("first_runner_damage_event_binding_invalid");
  const pending = state.pendingFirstDamageRewards;
  const bindingError = damageExecutionBindingError(state);
  if (bindingError) {
    errors.push(bindingError);
    return;
  }
  const drawing = state.executionStack?.find(
    (f) => f.kind === "first_damage_draw",
  );
  if (!pending) return;
  const rewards = [...pending.remaining, ...(drawing ? [drawing] : [])];
  if (
    pending.turnSerial !== state.turnSerial ||
    first?.turnSerial !== pending.turnSerial ||
    pending.damageId !== first?.damageId ||
    !["corp", "runner"].includes(pending.returnActiveSide) ||
    (pending.resumeTurn !== undefined &&
      !["runner_start", "runner_end"].includes(pending.resumeTurn)) ||
    new Set(rewards.map((r) => r.sourceCardId)).size !== rewards.length ||
    rewards.some(
      (r) =>
        state.cardInstances[r.sourceCardId]?.definitionId !==
          r.sourceDefinitionId ||
        !Number.isSafeInteger(r.amount) ||
        r.amount <= 0,
    ) ||
    (drawing &&
      (!Number.isSafeInteger(drawing.drawnCount) ||
        drawing.drawnCount < 0 ||
        (drawing.drawSequenceId !== undefined &&
          (!Number.isSafeInteger(drawing.drawSequenceId) ||
            drawing.drawSequenceId < 0))))
  )
    errors.push("first_damage_reward_continuation_binding_invalid");
}
