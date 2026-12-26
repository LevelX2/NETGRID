import { accessSourceActive } from "../access/access-source-activation";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { ExecutionFrame, GameState } from "@netgrid/shared";

/** A paid damage step can own one suspended first-damage draw. A second
 * return for that same result would repeat an already paid effect. */
function validDamageReturnOrder(stack: ExecutionFrame[]): boolean {
  if (!Array.isArray(stack)) return false;
  const [caller, draw] = stack;
  if (caller?.kind === "first_damage_draw") return stack.length === 1;
  if (caller?.kind !== "on_play_damage" && caller?.kind !== "access_damage")
    return false;
  if (caller.step === "finish_damage") return stack.length === 1;
  return (
    caller.step === "continue_effects" &&
    (stack.length === 1 ||
      (stack.length === 2 &&
        draw?.kind === "first_damage_draw" &&
        draw.damageId === caller.damageId))
  );
}

/** Check the specific answered window before it is consumed, or at import. */
export function damageExecutionBindingError(
  state: GameState,
): string | undefined {
  const stack = state.executionStack;
  if (stack === undefined) return;
  if (!validDamageReturnOrder(stack)) return "execution_return_order_invalid";
  const caller = stack[0]!;
  if (caller.kind === "access_damage") {
    const run = state.run;
    const source = state.cardInstances[caller.sourceCardId];
    if (
      !run ||
      run.phase !== "access" ||
      run.runId !== caller.runId ||
      run.accessedCardId !== caller.sourceCardId ||
      source?.definitionId !== caller.sourceDefinitionId ||
      source.zone.side !== "corp" ||
      (source.zone.zone === "serverRoot" ? "installed" : source.zone.zone) !==
        caller.accessZone ||
      !Number.isSafeInteger(caller.effectIndex) ||
      caller.effectIndex < 0 ||
      !Number.isSafeInteger(caller.damageStepIndex) ||
      caller.damageStepIndex < 0 ||
      caller.nextStepIndex !== caller.damageStepIndex + 1 ||
      !Number.isSafeInteger(caller.paidCredits) ||
      caller.paidCredits < 0
    )
      return "access_damage_binding_invalid";
    const effect = cardImplementationForDefinitionId(caller.sourceDefinitionId)
      ?.accessEffects?.[caller.effectIndex];
    const step = effect?.effects[caller.damageStepIndex];
    const cost = effect?.cost;
    const definition = CARD_DEFINITIONS_BY_ID[caller.sourceDefinitionId];
    if (
      !effect ||
      !definition ||
      !accessSourceActive(source, definition, effect, caller.accessZone) ||
      !effect.sourceZones.includes(caller.accessZone) ||
      effect.ignoreIfAccessedFrom?.includes(caller.accessZone) ||
      (step?.kind !== "damage" &&
        step?.kind !== "damage_with_runner_prevention_surcharge" &&
        step?.kind !== "damage_from_source_advancement_counters") ||
      (caller.step === "finish_damage" &&
        state.imminentEvent?.payload.damageType !== step.damageType) ||
      (caller.step === "continue_effects" &&
        caller.nextStepIndex >= effect.effects.length)
    )
      return "access_damage_step_invalid";
    if (
      cost?.kind === "corp_may_pay_credits" &&
      cost.repeat === "per_damage_increment"
    ) {
      const units = caller.paidCredits / cost.amount;
      if (
        !Number.isSafeInteger(units) ||
        units < 1 ||
        step.kind !== "damage" ||
        typeof step.amount !== "number" ||
        state.imminentEvent?.payload.ambushPaidDamage !== units * step.amount
      )
        return "access_damage_package_mismatch";
    } else if (
      caller.paidCredits !==
      (cost?.kind === "corp_may_pay_credits" ? cost.amount : 0)
    )
      return "access_damage_payment_mismatch";
  }
  if (caller.kind !== "first_damage_draw" && caller.step === "finish_damage") {
    const event = state.imminentEvent;
    if (
      event?.eventType !== "damage" ||
      event.payload.damageId !== caller.damageId ||
      event.source.definitionId !== caller.sourceDefinitionId ||
      event.source.instanceId !== caller.sourceCardId
    )
      return "execution_damage_window_mismatch";
    return;
  }
  if (
    !caller.damageId ||
    caller.damageId !== state.pendingFirstDamageRewards?.damageId ||
    caller.damageId !== state.firstRunnerDamageThisTurn?.damageId
  )
    return "execution_damage_reward_mismatch";
  const frame = stack.at(-1)!;
  if (frame.kind !== "first_damage_draw") return;
  // A child draw can park the original draw until tag avoidance ends.
  const sequence =
    state.tagAvoidanceDrawFrames?.find((f) => f.parentDrawSequence)
      ?.parentDrawSequence ?? state.runnerDrawSequence;
  if (
    sequence?.sequenceId !== frame.drawSequenceId ||
    (sequence && frame.drawnCount !== sequence.drawnCardIds.length)
  )
    return "first_damage_draw_sequence_mismatch";
}
