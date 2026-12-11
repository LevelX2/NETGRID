import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpVirusPressureSignal } from "./virus-pressure-types";
import { createCorpPurgeImpactEvaluator } from "./corp-purge-impact";

export function buildCorpVirusPressureSignals(
  input: AiDecisionInput,
): CorpVirusPressureSignal[] {
  if (input.side !== "corp") return [];
  const { stateVersion } = input.playerView;
  const assessPurge = createCorpPurgeImpactEvaluator(input);
  return input.legalActions.flatMap((action): CorpVirusPressureSignal[] => {
    const impact = assessPurge(action);
    if (!impact) return [];
    const {
      activeCounterTotal,
      recurringActionLoss,
      clickCost,
      value,
      removesMandatoryDrawShortfall,
    } = impact;
    return [
      {
        pressureId: `visible-virus-pressure:${action.actionId}`,
        actionId: action.actionId,
        stateVersion,
        actionCost: clickCost,
        virusCounters: activeCounterTotal,
        impactValue: value,
        critical:
          removesMandatoryDrawShortfall ||
          activeCounterTotal >= 3 ||
          recurringActionLoss > 0,
        purgeUseful: value > 0,
        ...(removesMandatoryDrawShortfall
          ? { removesMandatoryDrawShortfall: true }
          : {}),
        evidenceCode: removesMandatoryDrawShortfall
          ? "purge_removes_mandatory_draw_shortfall"
          : "visible_runner_virus_counters",
      },
    ];
  });
}
