import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";

const exact = (x: object, fields: string) =>
  Object.keys(x).sort().join(" ") === fields;
const amount = (v: number) => Number.isSafeInteger(v) && v >= 0;
export function incomeRunPreparation(
  action: LegalAction,
  input?: AiDecisionInput,
) {
  const q = action.runnerIncomeRunPreparation;
  if (q === undefined) return;
  const repair = action.type === "repair_card";
  const clicks = actionClickCost(action);
  const credits =
    runnerMaintenancePayment(action)?.poolCredits ??
    actionCreditCost(action);
  if (
    !q ||
    !exact(
      q,
      "actionId clicksBefore creditsBefore routes sourceCardInstanceId stateVersion",
    ) ||
    action.side !== "runner" ||
    action.timingPoint !== "runner_action.main" ||
    (!repair && action.type !== "activated_card_ability") ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    !amount(q.stateVersion) ||
    !amount(q.clicksBefore) ||
    q.clicksBefore < 2 ||
    q.clicksBefore > 5 ||
    !amount(q.creditsBefore) ||
    !Array.isArray(q.routes) ||
    !q.routes.length ||
    (input &&
      (input.side !== "runner" ||
        input.playerView.activeSide !== "runner" ||
        input.playerView.timingPoint !== "runner_action.main" ||
        input.playerView.run ||
        input.playerView.pendingChoice ||
        input.playerView.stateVersion !== q.stateVersion ||
        input.playerView.own.credits !== q.creditsBefore ||
        input.playerView.own.clicks !== q.clicksBefore))
  )
    throw Error("invalid_income_run_preparation");
  if (
    input &&
    !input.playerView.own.rig?.some(
      (c) =>
        c.instanceId === action.source &&
        c.known &&
        c.rezzed &&
        !!c.maintenance === repair,
    )
  )
    throw Error("income_run_source_unbound");
  for (const r of q.routes) {
    if (
      !r ||
      !exact(
        r,
        "activationCredits creditedGain entryCost incomeClicks incomeCredits incomeSourceId remainingCredits repairClicks repairCredits targetServerId",
      ) ||
      typeof r.incomeSourceId !== "string" ||
      !r.incomeSourceId ||
      typeof r.targetServerId !== "string" ||
      !/^(hq|archives|rd|r[1-9][0-9]*)$/.test(r.targetServerId) ||
      ![
        r.repairClicks,
        r.repairCredits,
        r.incomeClicks,
        r.incomeCredits,
        r.activationCredits,
        r.creditedGain,
        r.entryCost,
        r.remainingCredits,
      ].every(amount) ||
      (repair &&
        (r.repairClicks < clicks ||
          r.repairCredits < credits ||
          (r.incomeSourceId === action.source
            ? r.repairClicks !== clicks || r.repairCredits !== credits
            : r.repairClicks === clicks))) ||
      (!repair && (clicks !== 1 || credits !== 0)) ||
      r.repairClicks + r.incomeClicks + 1 !== q.clicksBefore ||
      (r.incomeClicks === 0 && r.incomeCredits !== 0) ||
      r.repairCredits > q.creditsBefore ||
      r.creditedGain === 0 ||
      (repair
        ? r.repairClicks < 1
        : r.repairClicks !== 0 ||
          r.repairCredits !== 0 ||
          r.incomeClicks < 1 ||
          action.source !== r.incomeSourceId) ||
      q.creditsBefore - r.repairCredits + r.incomeCredits <
        r.activationCredits ||
      r.remainingCredits !==
        Math.max(
          0,
          q.creditsBefore -
            r.repairCredits +
            r.incomeCredits -
            r.activationCredits +
            r.creditedGain -
            r.entryCost,
        ) ||
      (input &&
        (!input.playerView.servers.some((s) => s.id === r.targetServerId) ||
          !input.playerView.own.rig?.some(
            (c) =>
              c.instanceId === r.incomeSourceId &&
              c.known &&
              c.rezzed &&
              !!c.maintenance === repair,
          )))
    )
      throw Error("invalid_income_run_route");
  }
  return structuredClone(q);
}
