import { scoredFortIceStrengthBonus } from "../../mechanics/scored-fort-ice-strength";
import { runRemainderStrengthBonusForBreaker } from "../state/temporary-breaker-strength";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { type CardInstanceId, type GameState } from "@netgrid/shared";
import { corpServerIdForInstalledCard } from "../payment";
import { definitionFor, mustRun } from "../state/card-server-lookup";
import { cardCounter } from "../state/turn-flags-counters";
import { quoteBreakSubroutineCostModifiers } from "../../ability-engine/break-subroutine-cost-modifiers";
import { iceStrengthModifierBonusFor } from "../../ability-engine/ice-strength-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type {
  BreakSubroutineCostBreakdown,
  RuntimeDeps,
} from "./runtime-shared";

export function createCardStrengthCostRuntimeServices(
  deps: RuntimeDeps,
  _runtime: Pick<
    import("./lookup-runtime-port").LookupRuntimePort,
    "relativeIceStrengthBonusFor"
  >,
): import("./card-strength-cost-runtime-port").CardStrengthCostRuntimePort {
  function iceStrengthBonusFor(
    state: GameState,
    iceId: CardInstanceId,
  ): number {
    const iceServerId = corpServerIdForInstalledCard(state, iceId);
    let bonus = scoredFortIceStrengthBonus(state, iceServerId);
    bonus += iceStrengthModifierBonusFor(state, iceId);
    bonus += cardCounter(state, iceId, "mark");
    return bonus;
  }

  function iceStrengthFor(state: GameState, iceId: CardInstanceId): number {
    return currentEffectiveIceStrength(state, iceId);
  }

  function runBreakSubroutineAdditionalCost(run: GameState["run"]): number {
    if (!run) return 0;
    return Math.max(0, Math.floor(run.breakSubroutineAdditionalCost ?? 0));
  }

  function runnerHardwareBreakSubroutineAdditionalCost(
    state: GameState,
  ): number {
    return state.runner.rig.hardware.some(
      (cardId) =>
        cardImplementationForDefinitionId(definitionFor(state, cardId).id)
          ?.runnerUtilityLongtail?.kind === "access_point_subroutine_modifier",
    )
      ? 1
      : 0;
  }

  function breakSubroutineCostBreakdown(
    state: GameState,
    baseCost: number,
    subroutineCount = 1,
    breakerId?: CardInstanceId,
    subroutineTypes?: readonly import("@netgrid/shared").SubroutineType[],
    subroutineIndexes?: readonly number[],
  ): BreakSubroutineCostBreakdown {
    const run = mustRun(state);
    const encounteredIceId = run.encounteredIceId;
    if (!encounteredIceId)
      throw new Error("Break-Subroutine-Kosten brauchen ein encountered ICE.");
    const legacyRunAdditionalCost =
      runBreakSubroutineAdditionalCost(run) * subroutineCount;
    const runnerHardwareAdditionalCost =
      runnerHardwareBreakSubroutineAdditionalCost(state) * subroutineCount;
    const cardImplementationQuote = quoteBreakSubroutineCostModifiers(
      state,
      encounteredIceId,
      subroutineCount,
      breakerId,
      subroutineTypes,
      subroutineIndexes,
    );
    const cardImplementationAdditionalCost =
      cardImplementationQuote.totalAdditionalCost;
    const additionalCost =
      legacyRunAdditionalCost +
      runnerHardwareAdditionalCost +
      cardImplementationAdditionalCost;
    const totalCost = baseCost + additionalCost;
    return {
      baseCost,
      legacyRunAdditionalCost,
      runnerHardwareAdditionalCost,
      cardImplementationAdditionalCost,
      additionalCost,
      totalCost,
      publicPayload: {
        breakSubroutineBaseCost: baseCost,
        ...(additionalCost > 0
          ? {
              breakSubroutineAdditionalCost: additionalCost,
              breakSubroutineTotalCost: totalCost,
              ...(legacyRunAdditionalCost > 0
                ? { v1922CorpIceAbility: "virizz_break_cost_modifier" }
                : {}),
              ...(runnerHardwareAdditionalCost > 0
                ? {
                    runnerHardwareAbility:
                      "runner_hardware_break_cost_modifier",
                  }
                : {}),
              ...cardImplementationQuote.publicPayload,
            }
          : {}),
      },
    };
  }

  return {
    iceStrengthBonusFor,
    iceStrengthFor,
    runRemainderStrengthBonusForBreaker,
    runBreakSubroutineAdditionalCost,
    runnerHardwareBreakSubroutineAdditionalCost,
    breakSubroutineCostBreakdown,
  };
}
