import { finishRunStart } from "../run/run-start-damage";
import { finishDamageSourceTrash } from "../corp/damage-source-trash";
import type { ExecutionFrame, LegalAction } from "@netgrid/shared";
import { advanceExecutionStack } from "../../mechanics/execution-stack";
import {
  completeFirstDamageDraw,
  firstDamageDrawPending,
} from "../damage/first-damage-rewards";
import type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";

/** After a window or an automatic substep, give results only to the waiting caller. */
export function advanceExecution(
  host: PendingChoiceResolutionHost,
  action: LegalAction,
) {
  const state = host.state;
  if (!state.executionStack) return;

  function resume(frame: ExecutionFrame) {
    switch (frame.kind) {
      case "run_start_damage": {
        const suspended = host.run.resumeRunnerTraceCounterRunStartEffects(
          state,
          action,
          frame,
        );
        return finishRunStart(state, suspended, () =>
          host.run.resumeRunStart(state, action),
        );
      }
      case "first_damage_draw":
        return completeFirstDamageDraw(state, action, frame);
      case "on_play_damage":
        return host.cardImplementation.resumeOnPlayAfterDamage(
          state,
          action,
          frame,
        );
      case "trash_damage_source":
        return finishDamageSourceTrash(host, action, frame);
      case "access_damage":
        return host.access.resumeAccessEffectAfterDamage(state, action, frame);
      default:
        throw Error("execution_kind_invalid");
    }
  }

  advanceExecutionStack(state, {
    ready(frame) {
      if (frame.kind === "run_start_damage") {
        if (frame.step === "finish_damage") return !!frame.result;
        return (
          !state.pendingFirstDamageRewards &&
          !state.pendingTagDamageReactions &&
          !firstDamageDrawPending(state) &&
          !state.imminentEvent
        );
      }
      if (frame.kind === "first_damage_draw")
        return !firstDamageDrawPending(state);
      if (
        state.eventModificationWindow ||
        state.replacementWindow ||
        state.imminentEvent
      )
        return false;
      if (frame.kind === "trash_damage_source")
        return !state.pendingChoice && !state.pendingFirstDamageRewards;
      if (frame.step === "finish_damage") {
        // The last prevention answer can also open a reaction. Publish the
        // actual damage on that answer, then wait to run later effects.
        return !state.pendingChoice || action.payload?.damageResolved === true;
      }
      if (
        frame.step !== "continue_effects" ||
        state.firstRunnerDamageThisTurn?.damageId !== frame.damageId
      )
        throw Error("execution_damage_result_mismatch");
      return !state.pendingFirstDamageRewards && !state.pendingChoice;
    },
    resume,
    finishTerminal: resume,
  });
}
