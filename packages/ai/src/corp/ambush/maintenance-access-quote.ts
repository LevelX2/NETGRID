import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { validateMaintenanceAccessQuote } from "../../actions/maintenance-access-facts";

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    typeof a !== "object" ||
    a === null ||
    typeof b !== "object" ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  const x = Object.keys(a),
    y = Object.keys(b);
  return (
    x.length === y.length &&
    x.every(
      (k) =>
        y.includes(k) &&
        sameValue(
          (a as Record<string, unknown>)[k],
          (b as Record<string, unknown>)[k],
        ),
    )
  );
}

export function readMaintenanceAccessQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const fail = (reason: string): never => {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "plan_module",
      removalCondition: `Bind the exact current maintenance access quote in corp.ambush_and_bluff: ${reason}`,
    });
  };
  const q = validateMaintenanceAccessQuote(action);
  if (
    !q ||
    !actionMatchesCurrentDecision(input, action) ||
    input.side !== "corp"
  )
    return fail("missing_or_stale_quote");
  const server = input.playerView.servers.find((s) => s.id === q.serverId),
    source = visibleInstalledRoot(server).find((c) => c.instanceId === q.sourceCardInstanceId),
    target = visibleInstalledRoot(server).find((c) => c.instanceId === q.targetCardInstanceId);
  if (
    !source?.known ||
    source.definitionId !== q.sourceDefinitionId ||
    source.rezzed !== true ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !target?.known ||
    target.definitionId !== q.targetDefinitionId ||
    (target.type !== "asset" && target.type !== "upgrade") ||
    input.playerView.run?.runId !== q.runId ||
    input.playerView.run?.accessedCard?.instanceId !== q.targetCardInstanceId ||
    input.playerView.run.breach?.serverId !== q.serverId ||
    input.playerView.run.breach.breachId !== action.payload?.breachId ||
    input.playerView.run.breach.currentIndex !== action.payload?.accessIndex
  )
    return fail("source_target_fort_or_access_drift");
  const enter = input.legalActions.find((a) => a.actionId === q.enterActionId),
    decline = input.legalActions.find((a) => a.actionId === q.declineActionId);
  if (
    !enter ||
    !decline ||
    enter.source !== q.sourceCardInstanceId ||
    decline.source !== q.sourceCardInstanceId ||
    enter.type !== "enter_maintenance" ||
    decline.type !== "decline_maintenance" ||
    !actionMatchesCurrentDecision(input, enter) ||
    !actionMatchesCurrentDecision(input, decline)
  )
    return fail("paired_action_missing_or_stale");
  const comparable = (a: LegalAction) => {
    const v = validateMaintenanceAccessQuote(a);
    if (!v) return fail("paired_quote_missing");
    const { actionId: _action, actionType: _type, ...facts } = v;
    return facts;
  };
  if (!sameValue(comparable(enter), comparable(decline)))
    return fail("paired_quote_drift");
  if (!q.complete) return fail(q.reason);
  if (
    q.before.baseCost !== target.trashCost ||
    q.after.baseCost !== target.trashCost
  )
    return fail("printed_trash_cost_drift");
  return q;
}
