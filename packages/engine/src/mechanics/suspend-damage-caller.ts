import type { ExecutionFrame, GameState } from "@netgrid/shared";
import { suspendExecution } from "./execution-stack";

/** Damage may already have opened its first reward when a paid effect
 * suspends. Bind the return on the reward, outside the stack being checked. */
export function suspendDamageCaller(
  state: GameState,
  caller: Exclude<ExecutionFrame, { kind: "first_damage_draw" }>,
) {
  const pending = state.pendingFirstDamageRewards;
  if (pending && pending.damageId !== caller.damageId)
    throw Error("damage_caller_reward_mismatch");
  suspendExecution(state, caller);
  if (pending) pending.returnTo = caller.kind;
}
