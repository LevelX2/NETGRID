import type { GameState } from "@netgrid/shared";
import { strategicPlanningGroupDrawReplacementProjection } from "../choices/strategic-planning-group-draw-choice";
import { corpMandatoryBaseDrawQuote } from "../corp/score-mandatory-draw-horizon";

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
  const mandatoryReplacement = strategicPlanningGroupDrawReplacementProjection(
    stateBeforeDraw,
    mandatory.baseCount,
  );
  return {
    replacement,
    mandatory,
    grossDrawCount: baseDrawCount + replacement.extraDrawCount,
    mandatoryGrossDrawCount:
      mandatory.baseCount + mandatoryReplacement.extraDrawCount,
  };
}
