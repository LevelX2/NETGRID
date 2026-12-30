import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import { executeOnPlayCardImplementationAbility } from "../../ability-engine/card-implementation-runtime-onplay";
import { resolveActivatedCardImplementationAbility } from "../../ability-engine/card-implementation-runtime-activated-resolve";
import { definitionFor } from "../state/card-server-lookup";
import { resumeOnPlayCardImplementationAfterDraw } from "../../ability-engine/card-implementation-runtime-onplay";
import { resumeActivatedCardImplementationAfterDraw } from "../../ability-engine/card-implementation-runtime-activated-resolve";

/** An ordinary post-action continuation, after all nested draw choices finish. */
export function resumePendingCardEffectDraw(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  output?: ChronicleOutputContext,
): void {
  const continuation = state.pendingCardEffectDrawContinuation;
  if (continuation && state.pendingCardEffectDiscardContinuation)
    throw Error("card_effect_draw_discard_conflict");
  if (
    (!continuation && !state.pendingCardEffectDiscardContinuation) ||
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.pendingCorpDraw ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.imminentEvent ||
    state.tagAvoidanceDrawFrames?.length
  )
    return;
  const discard = state.pendingCardEffectDiscardContinuation;
  if (discard) {
    delete state.pendingCardEffectDiscardContinuation;
    if (state.winner) return;
    if (discard.kind === "card_effect_activated") {
      resolveActivatedCardImplementationAbility(deps, state, action, {
        ...discard,
        kind: "card_effect_activated",
      }, output);
    } else {
      executeOnPlayCardImplementationAbility(
        deps,
        state,
        action,
        definitionFor(state, discard.sourceCardId),
        discard.sourceCardId,
        {
          startEffectIndex: discard.nextEffectIndex,
          creditGainOrdinal: discard.creditGainOrdinal,
          skipLegalityCheck: true,
          originalActionPayload: discard.originalActionPayload,
        },
        output,
      );
    }
    return;
  }
  if (!continuation) throw Error("card_effect_continuation_missing");
  delete state.pendingCardEffectDrawContinuation;
  if (state.winner) return;
  if (continuation.kind === "card_effect_on_play")
    resumeOnPlayCardImplementationAfterDraw(deps, state, action, continuation, output);
  else
    resumeActivatedCardImplementationAfterDraw(
      deps,
      state,
      action,
      continuation,
      output,
    );
}
