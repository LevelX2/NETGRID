import type { CorpDrawCountFacts, GameState } from "@netgrid/shared";
import { corpDrawCounts } from "../hidden-zone/corp-draw-counts";

/** Direct draw counts and the following mandatory horizon share execution derivation. */
export function corpDrawCountFacts(
  state: GameState,
  baseDrawCount: number,
): CorpDrawCountFacts {
  const { replacement, mandatory, grossDrawCount, mandatoryGrossDrawCount } =
    corpDrawCounts(state, baseDrawCount);
  const returned = replacement.postDrawDispositionCount,
    net = grossDrawCount - returned;
  const required = Math.max(grossDrawCount, net + mandatoryGrossDrawCount);
  if (
    ![mandatory.baseCount, mandatoryGrossDrawCount, required].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) ||
    ![baseDrawCount, grossDrawCount].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    (baseDrawCount === 0 && grossDrawCount !== 0) ||
    !Number.isSafeInteger(net) ||
    net < 0 ||
    !Number.isSafeInteger(returned) ||
    returned < 0 ||
    returned > grossDrawCount
  )
    throw Error("corp_draw_count_facts_invalid");
  return {
    baseDrawCount,
    grossDrawCount,
    rdCardsReturnedAfterDrawCount: returned,
    netRdConsumption: net,
    nextMandatoryBaseDrawCount: mandatory.baseCount,
    nextMandatoryGrossDrawCount: mandatoryGrossDrawCount,
    requiredRdCount: required,
  };
}
