import type { CorpMaintenanceAccessQuote, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

const frameKeys = [
  "schemaVersion",
  "visibility",
  "actionId",
  "actionType",
  "enterActionId",
  "declineActionId",
  "stateVersion",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "targetCardInstanceId",
  "targetDefinitionId",
  "serverId",
  "runId",
  "accessId",
  "maintenanceCostSourceId",
  "complete",
];
function closed(v: unknown, keys: string[]): v is Record<string, unknown> {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).length === keys.length &&
    Object.keys(v).every((k) => keys.includes(k))
  );
}
function integer(v: unknown): v is number {
  return Number.isSafeInteger(v) && Number(v) >= 0;
}
function text(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}
function price(v: unknown): boolean {
  return (
    closed(v, [
      "baseCost",
      "modifier",
      "totalCost",
      "sourceContribution",
      "canTrash",
    ]) &&
    integer(v.baseCost) &&
    integer(v.modifier) &&
    integer(v.totalCost) &&
    integer(v.sourceContribution) &&
    v.totalCost === v.baseCost + v.modifier &&
    typeof v.canTrash === "boolean"
  );
}

/** Shape and current-action binding only; never recalculates card rules. */
export function validateMaintenanceAccessQuote(
  action: LegalAction,
): CorpMaintenanceAccessQuote | undefined {
  const q = action.corpMaintenanceAccessQuote;
  if (q === undefined) return;
  const amount = action.payload?.amount;
  const fail = () => {
    throw Object.assign(new Error("invalid_corp_maintenance_access_quote"), {
      code: "invalid_corp_maintenance_access_quote",
      actionId: action.actionId,
    });
  };
  if (
    !closed(q, [
      ...frameKeys,
      ...(q?.complete === true
        ? ["repairCost", "before", "after"]
        : ["reason"]),
    ])
  )
    return fail();
  if (
    q.schemaVersion !== "corp-maintenance-access-quote-v1" ||
    q.visibility !== "corp_private" ||
    q.actionId !== action.actionId ||
    q.actionType !== action.type ||
    action.side !== "corp" ||
    action.timingPoint !== "access.resolve_card" ||
    !integer(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.runId) ||
    !text(q.accessId) ||
    !text(q.enterActionId) ||
    !text(q.declineActionId) ||
    q.enterActionId === q.declineActionId ||
    !text(q.sourceCardInstanceId) ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    !text(q.targetCardInstanceId) ||
    q.targetCardInstanceId === q.sourceCardInstanceId ||
    q.targetCardInstanceId !== action.payload?.targetCardId ||
    !integer(q.sourceDefinitionId) ||
    !integer(q.targetDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    q.targetDefinitionId === 0 ||
    !text(q.serverId) ||
    q.serverId !== action.payload?.serverId ||
    q.accessId !== action.payload?.accessProtectionId ||
    q.runId !== action.payload?.runId ||
    !integer(amount) ||
    amount === 0 ||
    q.maintenanceCostSourceId !== q.sourceCardInstanceId ||
    (action.type === "enter_maintenance"
      ? q.enterActionId !== action.actionId ||
        action.costs.length !== 1 ||
        !closed(action.costs[0], ["maintenanceSourceCardId"]) ||
        action.costs[0]!.maintenanceSourceCardId !== q.sourceCardInstanceId
      : action.type !== "decline_maintenance" ||
        q.declineActionId !== action.actionId ||
        action.costs.length !== 0)
  )
    return fail();
  if (q.complete === true) {
    if (
      !price(q.before) ||
      !price(q.after) ||
      q.after.sourceContribution !== amount ||
      !closed(q.repairCost, ["clicks", "credits"]) ||
      !integer(q.repairCost.clicks) ||
      !integer(q.repairCost.credits)
    )
      return fail();
  } else if (
    q.complete !== false ||
    (q.reason !== "unproven_runner_visibility" &&
      q.reason !== "unsupported_maintenance_contract")
  )
    return fail();
  return structuredClone(q);
}

export function applyMaintenanceAccessFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.type !== "enter_maintenance" &&
    action.type !== "decline_maintenance"
  )
    return candidate;
  const q = validateMaintenanceAccessQuote(action);
  if (!q) return candidate;
  return {
    ...candidate,
    primaryProjectionStatus: q.complete ? "projected" : "blocked",
    effectKind: "current_access_trash_contribution",
    projectionIssues: q.complete
      ? candidate.projectionIssues.filter(
          (issue) => issue !== "card_semantics_unavailable",
        )
      : candidate.projectionIssues,
    evidence: [
      ...candidate.evidence,
      "Exact current Engine maintenance access fact; no card-role inference",
    ],
  };
}
