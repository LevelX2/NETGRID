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
    return (
      run.runBreakSubroutineCostModifiers?.reduce(
        (sum, source) => sum + source.amount,
        0,
      ) ?? 0
    );
  }

  function runnerHardwareBreakSubroutineAdditionalCost(
    state: GameState,
  ): number {
    return runnerHardwareBreakCostSource(state) ? 1 : 0;
  }

  function runnerHardwareBreakCostSource(state: GameState) {
    return state.runner.rig.hardware.find(
      (cardId) =>
        cardImplementationForDefinitionId(definitionFor(state, cardId).id)
          ?.runnerUtilityLongtail?.kind === "access_point_subroutine_modifier",
    );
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
    const legacyRunAdditionalCost = cardImplementationQuote.modifiers
      .filter((source) => source.runDuration)
      .reduce((sum, source) => sum + source.amount * subroutineCount, 0);
    const cardImplementationAdditionalCost =
      cardImplementationQuote.totalAdditionalCost - legacyRunAdditionalCost;
    const additionalCost =
      runnerHardwareAdditionalCost +
      cardImplementationQuote.totalAdditionalCost;
    const totalCost = baseCost + additionalCost;
    const hardwareSource = runnerHardwareBreakCostSource(state);
    const sources: import("@netgrid/shared").PublicBreakCostReceipt["sources"] =
      [
        ...cardImplementationQuote.modifiers.map((source) => ({
          sourceDefinitionId: source.sourceDefinitionId,
          scope: "perSubroutine" as const,
          credits: source.amount * subroutineCount,
        })),
        ...cardImplementationQuote.abilityUseModifiers.map((source) => ({
          sourceDefinitionId: source.sourceDefinitionId,
          scope: "perActivation" as const,
          credits: source.amount,
        })),
        ...cardImplementationQuote.selectedModifiers.map((source) => ({
          sourceDefinitionId: source.sourceDefinitionId,
          scope: "selected" as const,
          credits: source.amount,
        })),
        ...(hardwareSource
          ? [
              {
                sourceDefinitionId: definitionFor(state, hardwareSource).id,
                scope: "perSubroutine" as const,
                credits: runnerHardwareAdditionalCost,
              },
            ]
          : []),
      ];
    return {
      ...(additionalCost > 0
        ? {
            breakCostReceipt: {
              runId: run.runId,
              serverId: run.attackedServerId,
              iceDefinitionId: definitionFor(state, encounteredIceId).id,
              subroutineCount,
              baseCredits: baseCost,
              sources,
            },
          }
        : {}),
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
