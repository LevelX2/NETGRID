import type { GameState } from "@netgrid/shared";

/** Paid run-duration effects are independent of their source's current activity. */
export function runIceStrengthBonusFor(
  state: GameState,
  iceId: string,
): number {
  const run = state.run;
  if (!run) return 0;
  return (run.runIceStrengthBonuses ?? []).reduce((sum, record) => {
    if (
      record.runId !== run.runId ||
      !Number.isSafeInteger(record.amount) ||
      record.amount <= 0 ||
      !Number.isSafeInteger(record.activationStateVersion) ||
      record.activationStateVersion > state.stateVersion
    )
      throw Error("run_ice_strength_binding_invalid");
    const applies =
      record.targetFortId !== undefined
        ? iceId !== record.sourceCardInstanceId &&
          state.corp.servers
            .find((s) => s.id === record.targetFortId)
            ?.ice.includes(iceId)
        : record.targetIceId === iceId;
    return sum + (applies ? record.amount : 0);
  }, 0);
}
