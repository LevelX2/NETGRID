import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

function facts(input: AiDecisionInput) {
  const { trace, pendingChoice: choice } = input.playerView;
  if (input.side !== "corp" || !choice?.source.startsWith("trace_start_boost:"))
    return;
  const q = trace?.startBoostQuote,
    action = exactCurrentChoiceAction(input, choice);
  const source = input.playerView.servers
    .flatMap((s) => [...s.root, ...s.ice])
    .find((c) => c.instanceId === q?.sourceCardInstanceId);
  const option = choice.options.find((o) => o.id === "boost");
  if (
    !trace ||
    !q ||
    !action ||
    trace.phase !== "corp_start_reaction" ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.actionId !== action.actionId ||
    q.choiceId !== choice.choiceId ||
    q.traceId !== trace.traceId ||
    choice.source !== `trace_start_boost:${trace.traceId}` ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !choice.options.some((o) => o.id === "pass" && o.value === "pass") ||
    option?.value !== q.sourceCardInstanceId ||
    option.metadata?.amount !== q.amount ||
    option.card?.known !== true ||
    option.card.definitionId !== q.sourceDefinitionId ||
    option.card.instanceId !== q.sourceCardInstanceId ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    ![q.amount, q.baseBefore, q.baseAfter].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    q.amount <= 0 ||
    q.baseAfter !== q.baseBefore + q.amount ||
    (q.maximumVisibleRunnerStrength !== undefined &&
      (!Number.isSafeInteger(q.maximumVisibleRunnerStrength) ||
        q.maximumVisibleRunnerStrength < 0))
  )
    throw Error("trace_boost_engine_quote_invalid");
  return { trace, choice, q, action };
}

/** Defense owns the optional support payment, even for an operation's trace.
 * Pay only for a material current contest; preserve income for already won or
 * unconvertible traces. These are bounded public facts, not future strategy. */
export function corpTraceStartBoostSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("trace_boost_semantic_action_missing");
  const { q, trace } = f;
  const target = q.maximumVisibleRunnerStrength;
  const margin = trace.profile === "classic_blind_corp_ties" ? 0 : 1;
  const winsBefore = target !== undefined && q.baseBefore >= target + margin;
  const winsAfter = target !== undefined && q.baseAfter >= target + margin;
  const meaningful = q.successEffect.type !== "none";
  const use = meaningful && !q.automaticSuccess && !winsBefore && winsAfter;
  return {
    kind: "generic",
    defenseId: `trace-boost:${f.choice.choiceId}`,
    serverId: input.playerView.run?.attackedServerId ?? "hq",
    phase: "resolve_trace_boost",
    sourceDefinitionIds: [q.sourceDefinitionId],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: use
      ? "trace_boost_converts_current_public_contest"
      : "trace_boost_preserves_active_income",
    choiceResolution: {
      kind: "trace_boost",
      choiceId: f.choice.choiceId,
      choiceSource: f.choice.source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: q.sourceCardInstanceId,
      traceId: trace.traceId,
      selectedOptionId: use ? "boost" : "pass",
    },
  };
}

export function selectedDefenseTraceBoost(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (s) =>
      s.phase === "resolve_trace_boost" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const r = signal?.choiceResolution;
  if (
    !f ||
    state?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    r?.kind !== "trace_boost" ||
    f.action.actionId !== action.actionId ||
    r.choiceId !== f.choice.choiceId ||
    r.choiceSource !== f.choice.source ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.traceId !== f.trace.traceId ||
    r.sourceCardId !== f.q.sourceCardInstanceId ||
    !action.choiceRequirements?.some(
      (c) =>
        c.choiceId === r.choiceId && c.optionIds.includes(r.selectedOptionId),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Require the selected Defense step and its exact current trace-strength choice.",
    );
  return [r.selectedOptionId];
}
