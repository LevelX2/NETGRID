import type { LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

const options = (p: LegalAction["payload"]) =>
  JSON.stringify(
    Object.entries(p ?? {}).sort(([a], [b]) => a.localeCompare(b)),
  );
export function validateInitialPoolInstallQuote(action: LegalAction) {
  const q = action.runnerInitialPoolInstallQuote;
  if (!q) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind native installation costs, options and the fresh complete board to the current source and version.",
    });
  };
  if (
    Object.keys(q).some(
      (k) =>
        ![
          "schemaVersion",
          "visibility",
          "assumption",
          "actionId",
          "stateVersion",
          "targetCardInstanceId",
          "targetDefinitionId",
          "costs",
          "options",
          "complete",
          ...(q.complete ? ["after"] : ["reason"]),
        ].includes(k),
    ) ||
    q.schemaVersion !== "runner-initial-pool-install-v1" ||
    q.visibility !== "runner_private" ||
    q.assumption !== "after_current_install_before_next_action" ||
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.timingPoint !== "runner_action.main" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !Number.isSafeInteger(q.stateVersion) ||
    q.stateVersion < 0 ||
    q.targetCardInstanceId !== action.source ||
    !planningCardByDefinitionId(q.targetDefinitionId)?.engine
      .restrictedHostedCreditSource ||
    JSON.stringify(q.costs) !== JSON.stringify(action.costs) ||
    options(q.options) !== options(action.payload)
  )
    return fail();
  if (q.complete) {
    if (
      !validRunnerRunContinuationBoard(q.after, q.stateVersion) ||
      !q.after.own.rig?.some(
        (c) =>
          c.instanceId === q.targetCardInstanceId &&
          c.definitionId === q.targetDefinitionId,
      )
    )
      return fail();
  } else if (
    q.complete !== false ||
    !["pending_installation", "unresolved_transition"].includes(q.reason)
  )
    return fail();
  return structuredClone(q);
}
