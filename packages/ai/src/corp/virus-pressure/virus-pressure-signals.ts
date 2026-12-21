import { isBoundSingleVirusRemoval } from "../../actions/corp-virus-hand-mode-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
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
    if (
      action.payload?.cardImplementationEffectKind ===
        "remove_one_public_virus_counter" &&
      actionMatchesCurrentDecision(input, action)
    ) {
      const current = input.playerView.servers
        .flatMap((fort) => fort.root)
        .find(
          (card) =>
            card.instanceId === action.source && card.known && card.rezzed,
        );
      const reduction = action.payload.singleVirusCounterMandatoryDrawReduction;
      const count = action.payload.singleVirusCounterTargetCount;
      const draws = input.playerView.corpMandatoryBaseDrawQuote?.baseCount;
      const deck = input.playerView.own.stackOrRdCount;
      const cost = action.costs.reduce(
        (sum, item) => sum + (item.credits ?? 0),
        0,
      );
      if (
        !isBoundSingleVirusRemoval(action, current?.definitionId) ||
        typeof count !== "number" ||
        !Number.isSafeInteger(count) ||
        count <= 0 ||
        typeof reduction !== "number" ||
        !Number.isSafeInteger(reduction) ||
        reduction < 0 ||
        !Number.isSafeInteger(cost) ||
        cost <= 0
      )
        return [];
      const drawRescue = !!draws && draws > deck && draws - reduction <= deck;
      const value = drawRescue
        ? 16000
        : reduction && draws && draws > 1 && deck - draws <= 2
          ? 1100 - cost * 150
          : 0;
      return [
        {
          pressureId: `visible-single-virus-removal:${action.actionId}`,
          actionId: action.actionId,
          stateVersion,
          actionCost: 0,
          virusCounters: 1,
          impactValue: value,
          critical: drawRescue,
          purgeUseful: value > 0,
          ...(drawRescue ? { removesMandatoryDrawShortfall: true } : {}),
          evidenceCode: drawRescue
            ? "purge_removes_mandatory_draw_shortfall"
            : "one_public_virus_counter_removal",
        },
      ];
    }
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
