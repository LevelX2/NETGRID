/** Declarative typed port implemented by card-strength-cost-runtime-services. */
import type { CardInstanceId, GameState } from "@netgrid/shared";
import type { BreakSubroutineCostBreakdown } from "./runtime-shared";

export type CardStrengthCostRuntimePort = {
  iceStrengthFor: (state: GameState, iceId: CardInstanceId) => number;
  runRemainderStrengthBonusForBreaker: (
    run: GameState["run"],
    breakerId: CardInstanceId,
  ) => number;
  breakSubroutineCostBreakdown: (
    state: GameState,
    baseCost: number,
    subroutineCount?: number,
    breakerId?: CardInstanceId,
    subroutineTypes?: readonly import("@netgrid/shared").SubroutineType[],
    subroutineIndexes?: readonly number[],
  ) => BreakSubroutineCostBreakdown;
};
