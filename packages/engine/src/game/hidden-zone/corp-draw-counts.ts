import type { GameState } from "@netgrid/shared";
import { strategicPlanningGroupDrawReplacementProjection } from "../choices/strategic-planning-group-draw-choice";
import { corpMandatoryBaseDrawQuote } from "../corp/score-mandatory-draw-horizon";

export function corpMandatoryDrawCounts(state: GameState) {
  const base = corpMandatoryBaseDrawQuote(state);
  const replacement = strategicPlanningGroupDrawReplacementProjection(
    state,
    base.baseCount,
  );
  const gross = base.baseCount + replacement.extraDrawCount;
  return {
    base,
    gross,
    net: gross - replacement.postDrawDispositionCount,
  };
}

/** Count derivation shared by ordered zone transitions and compound preparation. */
export function corpDrawCounts(
  stateBeforeDraw: GameState,
  baseDrawCount: number,
) {
  const replacement = strategicPlanningGroupDrawReplacementProjection(
    stateBeforeDraw,
    baseDrawCount,
  );
  const mandatory = corpMandatoryBaseDrawQuote(stateBeforeDraw);
  const mandatoryReplacement =
    baseDrawCount === 0
      ? strategicPlanningGroupDrawReplacementProjection(
          stateBeforeDraw,
          mandatory.baseCount,
        )
      : replacement;
  return {
    replacement,
    mandatory,
    grossDrawCount: baseDrawCount + replacement.extraDrawCount,
    mandatoryGrossDrawCount:
      mandatory.baseCount + mandatoryReplacement.extraDrawCount,
  };
}
