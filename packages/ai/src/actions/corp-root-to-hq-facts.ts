import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { canonicalCapabilityId } from "@netgrid/cards/planning";
import {
  isRunId,
  type CorpRootToHqQuote,
  type LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const closed = (v: unknown, fields: string[]): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.keys(v).length === fields.length &&
  Object.keys(v).every((k) => fields.includes(k));
const ids = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(text) && new Set(v).size === v.length;

export function validateCorpRootToHqQuote(
  action: LegalAction,
): CorpRootToHqQuote | undefined {
  const q = action.corpRootToHqQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Error("corp_root_to_hq_quote_contract_invalid");
  };
  if (typeof q !== "object" || q === null) return fail();
  const fields = [
    "schemaVersion",
    "visibility",
    "scope",
    "context",
    "actionId",
    "actionType",
    "stateVersion",
    "runId",
    "choiceId",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "capabilityId",
    "targetServerId",
    "sourceRezzed",
    "sourceInMaintenance",
    "rootOrder",
    "iceOrder",
    "currentCost",
    "activationCredits",
    "complete",
  ];
  if (
    !closed(q, [
      ...fields,
      ...(q.complete === true
        ? ["remainingRezCredits", "activationFundedAfterPreparation", "targets"]
        : ["reason"]),
    ]) ||
    q.schemaVersion !== "corp-root-to-hq-quote-v1" ||
    q.visibility !== "corp_private" ||
    q.scope !== "current_board_and_runner_budget_before_access_effects" ||
    action.side !== "corp" ||
    q.actionId !== action.actionId ||
    q.actionType !== action.type ||
    !integer(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !(q.runId === null || isRunId(q.runId)) ||
    !text(q.sourceCardInstanceId) ||
    !integer(q.sourceDefinitionId) ||
    !integer(q.capabilityId) ||
    !text(q.targetServerId) ||
    !ids(q.rootOrder) ||
    !ids(q.iceOrder) ||
    typeof q.sourceRezzed !== "boolean" ||
    typeof q.sourceInMaintenance !== "boolean" ||
    !closed(q.currentCost, ["clicks", "credits"]) ||
    !integer(q.currentCost.clicks) ||
    !integer(q.currentCost.credits) ||
    !integer(q.activationCredits) ||
    q.currentCost.clicks !==
      actionClickCost(action) ||
    q.currentCost.credits !==
      actionCreditCost(action)
  )
    return fail();
  const rule = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.successfulRunFollowups?.find((f) => f.kind === "corp_root_to_hq");
  if (
    !rule ||
    q.capabilityId !==
      canonicalCapabilityId(q.sourceDefinitionId, rule.capabilityKey) ||
    q.activationCredits !==
      rule.costs.find((c) => c.kind === "credit")?.amount ||
    (q.context === "resolve"
      ? action.type !== "resolve_choice" ||
        !text(q.choiceId) ||
        q.runId === null ||
        q.choiceId !== action.choiceRequirements?.[0]?.choiceId ||
        !q.sourceRezzed ||
        q.sourceInMaintenance ||
        !q.rootOrder.includes(q.sourceCardInstanceId)
      : !["install", "rez", "repair"].includes(q.context) ||
        action.type !==
          (
            {
              install: "install_card",
              rez: "rez_card",
              repair: "repair_card",
            } as const
          )[q.context] ||
        action.source !== q.sourceCardInstanceId ||
        q.choiceId !== null ||
        (q.context === "install" &&
          action.payload?.serverId !== q.targetServerId))
  )
    return fail();
  if (q.complete === false) {
    if (
      ![
        "unproven_runner_visibility",
        "unsupported_preparation_costs",
        "preparation_continuation_required",
        "no_matching_preparation_window",
      ].includes(q.reason)
    )
      return fail();
  } else if (q.complete === true) {
    if (
      !integer(q.remainingRezCredits) ||
      typeof q.activationFundedAfterPreparation !== "boolean" ||
      !Array.isArray(q.targets) ||
      new Set(q.targets.map((t) => t.cardInstanceId)).size !==
        q.targets.length ||
      q.targets.some(
        (t) =>
          !closed(t, ["cardInstanceId", "definitionId", "removal"]) ||
          !text(t.cardInstanceId) ||
          !q.rootOrder.includes(t.cardInstanceId) ||
          t.cardInstanceId === q.sourceCardInstanceId ||
          !integer(t.definitionId) ||
          !t.removal ||
          typeof t.removal !== "object" ||
          !(t.removal.complete === false
            ? closed(t.removal, ["complete", "reason"]) &&
              t.removal.reason === "unresolved_access_effects"
            : closed(t.removal, [
                "complete",
                "creditCost",
                "affordable",
                "alternativeTrash",
              ]) &&
              t.removal.complete === true &&
              integer(t.removal.creditCost) &&
              typeof t.removal.affordable === "boolean" &&
              typeof t.removal.alternativeTrash === "boolean"),
      )
    )
      return fail();
  } else return fail();
  return structuredClone(q);
}

/** Current repair is exact; future rescue remains conditional and plan-owned. */
export function applyCorpRootToHqFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateCorpRootToHqQuote(action);
  if (!q || q.context !== "repair" || !q.complete) return candidate;
  return {
    ...candidate,
    primaryProjectionStatus: "projected",
    effectKind: "repair_card",
    projectionIssues: candidate.projectionIssues.filter(
      (i) => i !== "card_semantics_unavailable",
    ),
    evidence: [
      ...candidate.evidence,
      "Engine-bound root rescue source repair; later rescue conditional",
    ],
  };
}
