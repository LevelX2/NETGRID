import {
  type AiPlayerView,
  runnerTagReceiptRigBinding,
  type RunnerTagReceiptDamageQuote,
  type RunnerTagActionQuote,
  type LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
const count = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
export function sanitizeRunnerTagActionQuote(
  action: LegalAction,
): RunnerTagActionQuote | undefined {
  const q = action.runnerTagActionQuote;
  if (!q) return;
  if (
    action.side !== "runner" ||
    q.schemaVersion !== 1 ||
    q.context !== "after_current_source_costs_and_tag_prefix" ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.actionId !== action.actionId ||
    q.sourceCardInstanceId !== action.source ||
    !count(q.sourceDefinitionId) ||
    !q.sourceDefinitionId
  )
    throw Error("runner_tag_action_quote_binding_invalid");
  const binding = {
    schemaVersion: 1 as const,
    context: q.context,
    stateVersion: q.stateVersion,
    actionId: q.actionId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
  };
  if (!q.complete) {
    if (
      q.complete !== false ||
      ![
        "tag_source_effects_unsupported",
        "tag_response_required",
        "damage_response_required",
        "damage_quote_budget_exhausted",
      ].includes(q.reason)
    )
      throw Error("runner_tag_action_quote_unknown_invalid");
    return { ...binding, complete: false, reason: q.reason };
  }
  if (
    q.complete !== true ||
    !count(q.minimumDamage) ||
    !count(q.maximumDamage) ||
    q.minimumDamage > q.maximumDamage ||
    typeof q.allOutcomesFlatline !== "boolean"
  )
    throw Error("runner_tag_action_quote_result_invalid");
  return {
    ...binding,
    complete: true,
    minimumDamage: q.minimumDamage,
    maximumDamage: q.maximumDamage,
    allOutcomesFlatline: q.allOutcomesFlatline,
  };
}
export function sanitizeRunnerTagReceiptDamageQuote(
  view: AiPlayerView,
): RunnerTagReceiptDamageQuote | undefined {
  const q = view.runnerTagReceiptDamageQuote;
  if (q === undefined) return;
  if (
    view.side !== "runner" ||
    q.schemaVersion !== 1 ||
    q.stateVersion !== view.stateVersion ||
    q.turnSerial !== view.turnSerial ||
    q.context !== "first_positive_receipt_current_rig_before_new_information" ||
    q.rigBinding !== runnerTagReceiptRigBinding(view.own.rig ?? []) ||
    !Array.isArray(q.packets) ||
    !Array.isArray(q.budgets) ||
    new Set(q.packets.map((p) => p.sourceCardInstanceId)).size !==
      q.packets.length ||
    new Set(q.budgets.map((b) => b.credits)).size !== q.budgets.length
  )
    throw Error("runner_tag_receipt_quote_binding_invalid");
  const packets = q.packets.map((p) => {
    const source = view.opponent.scoreArea.find(
      (c) =>
        c.known &&
        c.instanceId === p.sourceCardInstanceId &&
        c.definitionId === p.sourceDefinitionId,
    );
    const rule =
      source?.definitionId &&
      planningCardByDefinitionId(source.definitionId)?.engine.scoredAgenda;
    if (
      !source ||
      !rule ||
      rule.kind !== "first_runner_tag_each_turn_damage" ||
      rule.damageType !== p.damageType ||
      rule.amount !== p.amount
    )
      throw Error("runner_tag_receipt_quote_source_invalid");
    return {
      sourceCardInstanceId: p.sourceCardInstanceId,
      sourceDefinitionId: p.sourceDefinitionId,
      damageType: p.damageType,
      amount: p.amount,
    };
  });
  const budgets = q.budgets.map((b) => {
    if (!count(b.credits) || b.credits > view.own.credits)
      throw Error("runner_tag_receipt_quote_budget_invalid");
    if (!b.complete) {
      if (
        b.complete !== false ||
        !["damage_response_required", "damage_quote_budget_exhausted"].includes(
          b.reason,
        )
      )
        throw Error("runner_tag_receipt_quote_unknown_invalid");
      return { credits: b.credits, complete: false as const, reason: b.reason };
    }
    if (
      b.complete !== true ||
      !count(b.minimumDamage) ||
      !count(b.maximumDamage) ||
      b.minimumDamage > b.maximumDamage ||
      typeof b.hasTagAvoidanceResponse !== "boolean"
    )
      throw Error("runner_tag_receipt_quote_envelope_invalid");
    return {
      credits: b.credits,
      complete: true as const,
      minimumDamage: b.minimumDamage,
      maximumDamage: b.maximumDamage,
      hasTagAvoidanceResponse: b.hasTagAvoidanceResponse,
    };
  });
  return {
    schemaVersion: 1,
    stateVersion: q.stateVersion,
    turnSerial: q.turnSerial,
    context: q.context,
    rigBinding: q.rigBinding,
    packets,
    budgets,
  };
}
