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
  if (!pending) return;
  const rewards = [
    ...pending.remaining,
    ...(pending.drawing ? [pending.drawing] : []),
  ];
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
    (pending.drawing &&
      (!Number.isSafeInteger(pending.drawing.drawnCount) ||
        pending.drawing.drawnCount < 0 ||
        (pending.drawing.drawSequenceId !== undefined &&
          (!Number.isSafeInteger(pending.drawing.drawSequenceId) ||
            pending.drawing.drawSequenceId < 0))))
  )
    errors.push("first_damage_reward_continuation_binding_invalid");
}
