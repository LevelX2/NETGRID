import type { GameState, LegalAction } from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import { resumeOnPlayCardImplementationAfterDraw } from "../../ability-engine/card-implementation-runtime-onplay";
import { resumeActivatedCardImplementationAfterDraw } from "../../ability-engine/card-implementation-runtime-activated-resolve";

/** An ordinary post-action continuation, after all nested draw choices finish. */
export function resumePendingCardEffectDraw(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
): void {
  const continuation = state.pendingCardEffectDrawContinuation;
  if (
    !continuation ||
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.pendingCorpDraw ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.imminentEvent ||
    state.tagAvoidanceDrawFrames?.length
  )
    return;
  delete state.pendingCardEffectDrawContinuation;
  if (state.winner) return;
  if (continuation.kind === "card_effect_on_play")
    resumeOnPlayCardImplementationAfterDraw(deps, state, action, continuation);
  else
    resumeActivatedCardImplementationAfterDraw(
      deps,
      state,
      action,
      continuation,
    );
}
