import { currentRepairDraw } from "../../actions/maintenance-reserve";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpEconomyIncomeRepairSignal } from "./economy-types";
import { currentIncomeRepairQuote } from "../../actions/maintenance-income-repair-facts";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";

/** Restore a concrete current income function, without crediting any future activation. */
export function corpMaintenanceIncomeRepairs(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
): CorpEconomyIncomeRepairSignal[] {
  if (input.side !== "corp") return [];
  return input.legalActions.flatMap((action) => {
    const q = currentIncomeRepairQuote(input, action),
      candidate = candidates.find((c) => c.actionId === action.actionId);
    if (
      !q ||
      !candidate ||
      candidate.semanticActionType !== "card_state.repair"
    )
      return [];
    const improvement =
      q.restoredIncome.creditedGain - q.currentIncomePerAction;
    const server = input.playerView.servers.find((s) =>
      s.root.some((c) => c.instanceId === q.targetCardInstanceId),
    );
    if (!server) throw Error("corp_income_repair_fort_binding_missing");
    const reason =
      improvement <= 0
        ? "no_current_income_improvement"
        : q.actionsAfterRepair < 1
          ? "no_current_usable_action_capacity"
          : q.creditsAfterRepair <
              Math.max(
                currentCorpCreditObligation(input) ?? 0,
                corpFundedCentralProtectionReserve(input),
              )
            ? "preserve_current_obligation_or_central_reserve"
            : !corpCardRoutePreservesScoreReserve(
                  input,
                  candidate,
                  server.id,
                  scoreProjects,
                ).preservesReserve
              ? "preserve_current_score_reserve"
              : undefined;
    return [
      {
        kind: "restore_income",
        needId:
          `income-repair:${q.targetCardInstanceId}:via:${action.source}` +
          (action.payload?.maintenanceReserveId
            ? ":reserve:" + action.payload.maintenanceReserveId
            : ""),
        ...(currentRepairDraw(input, action)
          ? { reserveDraw: true as const }
          : {}),
        urgentForScore: false,
        sourceInstanceId: q.sourceCardInstanceId,
        sourceDefinitionId: q.sourceDefinitionId,
        actionIds: [action.actionId],
        quote: q,
        status: reason ? "deferred" : "restore_income",
        improvement: Math.max(0, improvement),
        evidenceCode: reason
          ? `corp_income_repair_${reason}_future_unknown`
          : "corp_current_engine_bound_income_restoration_future_activation_unknown",
      },
    ];
  });
}
