import { runRemainderStrengthBonusForBreaker } from "../state/temporary-breaker-strength";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { type CardInstanceId, type GameState } from "@netgrid/shared";
import { definitionFor, mustRun } from "../state/card-server-lookup";
import { quoteBreakSubroutineCostModifiers } from "../../ability-engine/break-subroutine-cost-modifiers";
import { installedRunnerApHardwareSource } from "../run/trode-set";
import type { BreakSubroutineCostBreakdown } from "./runtime-shared";

export function createCardStrengthCostRuntimeServices(): import("./card-strength-cost-runtime-port").CardStrengthCostRuntimePort {
  function iceStrengthFor(state: GameState, iceId: CardInstanceId): number {
    return currentEffectiveIceStrength(state, iceId);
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
    const hardwareSource = installedRunnerApHardwareSource(state);
    const runnerHardwareAdditionalCost = hardwareSource ? subroutineCount : 0;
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
    iceStrengthFor,
    runRemainderStrengthBonusForBreaker,
    breakSubroutineCostBreakdown,
  };
}
