import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
const count = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
export function validatePrivateRdOrderQuote(action: LegalAction) {
  const q = action.runnerPrivateRdOrderQuote;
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
        "Bind complete native known-access outcomes to this exact private prefix, source, run, choice and version.",
    });
  };
  if (
    !closed(q, [
      "schemaVersion",
      "visibility",
      "condition",
      "actionId",
      "choiceId",
      "stateVersion",
      "runId",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "optionIds",
      "creditsBefore",
      "gripCountBefore",
      "agendaPointsBefore",
      "complete",
      ...(q.complete ? ["knownAccessCount", "outcomes"] : ["reason"]),
    ]) ||
    q.schemaVersion !== "runner-private-rd-order-v1" ||
    q.visibility !== "runner_private" ||
    q.condition !==
      "ordinary_known_accesses_until_new_information_or_response" ||
    action.side !== "runner" ||
    action.type !== "resolve_choice" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    action.choiceRequirements?.length !== 1 ||
    q.choiceId !== action.choiceRequirements[0]?.choiceId ||
    !count(q.stateVersion) ||
    !count(q.runId) ||
    !count(q.sourceDefinitionId) ||
    !q.sourceCardInstanceId ||
    !count(q.creditsBefore) ||
    !count(q.gripCountBefore) ||
    !count(q.agendaPointsBefore) ||
    !Array.isArray(q.optionIds) ||
    !q.optionIds.length ||
    q.optionIds.some((id) => typeof id !== "string" || !id) ||
    new Set(q.optionIds).size !== q.optionIds.length ||
    JSON.stringify(q.optionIds) !==
      JSON.stringify(action.choiceRequirements[0]?.optionIds)
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      ![
        "projection_budget",
        "response_before_known_access",
        "not_required_single_order",
      ].includes(q.reason) ||
      (q.reason === "not_required_single_order" && q.optionIds.length !== 1)
    )
      return fail();
  } else if (
    !count(q.knownAccessCount) ||
    q.knownAccessCount > q.optionIds.length ||
    !Array.isArray(q.outcomes) ||
    !q.outcomes.length ||
    q.outcomes.some(
      (o) =>
        !o ||
        !closed(o, ["order", "result"]) ||
        !Array.isArray(o.order) ||
        o.order.length !== q.optionIds.length ||
        new Set(o.order).size !== o.order.length ||
        o.order.some((id) => !q.optionIds.includes(id)) ||
        !validTree(o.result, q.knownAccessCount),
    )
  )
    return fail();
  return structuredClone(q);
}
function validTree(
  root: import("@netgrid/shared").RunnerKnownAccessTree,
  limit: number,
) {
  const pending = [{ node: root, depth: 0 }],
    seen = new Set<object>();
  while (pending.length) {
    const { node, depth } = pending.pop()!;
    if (
      !node ||
      typeof node !== "object" ||
      seen.has(node) ||
      seen.size >= 16384 ||
      depth > 256
    )
      return false;
    seen.add(node);
    if (node.kind === "unknown") {
      if (
        !closed(node, ["kind", "reason"]) ||
        !["new_information", "response_window", "unknown_access"].includes(
          node.reason,
        )
      )
        return false;
    } else if (node.kind === "outcome") {
      if (
        !closed(node, [
          "kind",
          "agendaPointsAfter",
          "creditsAfter",
          "gripCountAfter",
          "winner",
          "accessesResolved",
          "trashedCards",
          "pointsByAccess",
        ]) ||
        !count(node.agendaPointsAfter) ||
        !count(node.creditsAfter) ||
        !count(node.gripCountAfter) ||
        !count(node.trashedCards) ||
        !count(node.accessesResolved) ||
        node.accessesResolved > limit ||
        ![null, "runner", "corp", "draw"].includes(node.winner) ||
        !Array.isArray(node.pointsByAccess) ||
        node.pointsByAccess.length !== node.accessesResolved ||
        node.pointsByAccess.some((v) => !count(v))
      )
        return false;
    } else if (node.kind === "runner_choice" || node.kind === "chance") {
      if (
        !closed(node, ["kind", "children"]) ||
        !Array.isArray(node.children) ||
        !node.children.length
      )
        return false;
      for (const child of node.children)
        pending.push({ node: child, depth: depth + 1 });
    } else return false;
  }
  return true;
}

export function currentPrivateRdOrderQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validatePrivateRdOrderQuote(action),
    c = input.playerView.pendingChoice,
    run = input.playerView.run;
  if (
    !q ||
    !c ||
    !run ||
    input.side !== "runner" ||
    !input.legalActions.includes(action) ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.choiceId !== c.choiceId ||
    q.runId !== run.runId ||
    q.sourceCardInstanceId !== c.sourceCardInstanceId ||
    q.sourceDefinitionId !== c.sourceCardDefinitionId ||
    q.creditsBefore !== input.playerView.own.credits ||
    q.gripCountBefore !== input.playerView.own.gripOrHq.length ||
    q.agendaPointsBefore !== input.playerView.own.agendaPoints ||
    JSON.stringify(q.optionIds) !== JSON.stringify(c.options.map((o) => o.id))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "plan_module",
      removalCondition:
        "Supply the current private R&D access quote; never use an old prefix or invented access values.",
    });
  return q;
}
