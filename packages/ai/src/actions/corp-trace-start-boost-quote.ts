import { isBoundChoiceSource } from "@netgrid/shared";
import type {
  AiPlayerView,
  LegalAction,
  TraceSuccessEffect,
  VisibleTraceState,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
type Quote = NonNullable<VisibleTraceState["startBoostQuote"]>;
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
function boostProfile(id: number, amount: number) {
  return planningCardByDefinitionId(id)?.engine.abilities?.some(
    (a) =>
      a.kind === "activated" &&
      a.timing === "trace_start_window" &&
      a.costs.length === 1 &&
      a.costs[0]?.kind === "enter_maintenance" &&
      a.costs[0].amount === 1 &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "increase_trace_base_strength" &&
      a.effects[0].amount === amount,
  );
}
function copyEffect(e: TraceSuccessEffect): TraceSuccessEffect | undefined {
  if (!e || typeof e !== "object") return;
  switch (e.type) {
    case "none":
    case "add_tags_by_trace_margin_over_runner_link":
      return { type: e.type };
    case "add_tag":
    case "net_damage":
    case "end_run_and_run_lock":
    case "end_run_trash_program_and_run_lock":
    case "end_run_trash_hardware_and_unpreventable_meat_damage":
      return count(e.amount) ? { type: e.type, amount: e.amount } : undefined;
    case "add_counter":
      return count(e.amount)
        ? { type: e.type, counterType: e.counterType, amount: e.amount }
        : undefined;
    case "add_tag_and_counter":
      return count(e.amount) && count(e.tagAmount)
        ? {
            type: e.type,
            tagAmount: e.tagAmount,
            counterType: e.counterType,
            amount: e.amount,
          }
        : undefined;
    case "add_tags_and_lose_credits":
      return count(e.tagAmount) && count(e.creditAmount)
        ? { type: e.type, tagAmount: e.tagAmount, creditAmount: e.creditAmount }
        : undefined;
    case "trash_runner_resource_and_add_tag":
      return typeof e.targetCardInstanceId === "string" &&
        e.targetCardInstanceId
        ? { type: e.type, targetCardInstanceId: e.targetCardInstanceId }
        : undefined;
  }
}
/** One positive reader for the DTO and the current Defense choice. */
export function currentCorpTraceStartBoostQuote(
  view: AiPlayerView,
  actions: readonly LegalAction[],
): Quote | undefined {
  const trace = view.trace,
    choice = view.pendingChoice,
    q = trace?.startBoostQuote;
  if (
    q === undefined &&
    (view.side !== "corp" || trace?.phase !== "corp_start_reaction")
  )
    return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: view.side,
      stateVersion: view.stateVersion,
      timingPoint: view.timingPoint,
      legalActionTypes: actions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current trace-boost offer and the Engine's captured-source sequence projection.",
    });
  };
  const action = actions.find(
    (a) =>
      a.side === "corp" &&
      a.type === "resolve_choice" &&
      a.expiresAtStateVersion === view.stateVersion &&
      a.choiceRequirements?.some((r) => r.choiceId === choice?.choiceId),
  );
  const cards = view.servers.flatMap((s) => [...s.root, ...s.ice]);
  const operational = (id: string, definition: number, amount: number) => {
    const c = cards.find((c) => c.instanceId === id);
    return (
      c?.known &&
      c.owner === "corp" &&
      c.controller === "corp" &&
      c.rezzed &&
      !c.maintenance &&
      c.definitionId === definition &&
      count(amount) &&
      amount > 0 &&
      boostProfile(definition, amount)
    );
  };
  const option = choice?.options.find((o) => o.id === "boost");
  const effect = q?.successEffect && copyEffect(q.successEffect);
  if (
    !q ||
    !trace ||
    !choice ||
    !action ||
    view.side !== "corp" ||
    trace.phase !== "corp_start_reaction" ||
    q.stateVersion !== view.stateVersion ||
    q.actionId !== action.actionId ||
    q.choiceId !== choice.choiceId ||
    q.traceId !== trace.traceId ||
    !isBoundChoiceSource(choice.source, "trace_start_boost", {
      traceId: trace.traceId,
    }) ||
    choice.side !== "corp" ||
    choice.stateVersion !== view.stateVersion ||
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
    !operational(q.sourceCardInstanceId, q.sourceDefinitionId, q.amount) ||
    ![q.baseBefore, q.baseAfter].every(count) ||
    q.baseAfter !== q.baseBefore + q.amount ||
    typeof q.automaticSuccess !== "boolean" ||
    (q.maximumVisibleRunnerStrength !== undefined &&
      !count(q.maximumVisibleRunnerStrength)) ||
    !effect ||
    !q.sequence
  )
    return fail();
  const s = q.sequence;
  let sequence: Quote["sequence"];
  if (s.complete === false) {
    if (
      s.reason !== "source_cost_response_required" ||
      [
        "baseAfterAllBoosts",
        "baseAfterRemainingBoosts",
        "remainingSources",
      ].some((k) => k in s)
    )
      return fail();
    sequence = { complete: false, reason: s.reason };
  } else {
    if (
      s.complete !== true ||
      ![s.baseAfterAllBoosts, s.baseAfterRemainingBoosts].every(count) ||
      !Array.isArray(s.remainingSources) ||
      s.remainingSources.some(
        (b) =>
          !b ||
          !operational(b.sourceCardInstanceId, b.sourceDefinitionId, b.amount),
      ) ||
      new Set([
        q.sourceCardInstanceId,
        ...s.remainingSources.map((b) => b.sourceCardInstanceId),
      ]).size !==
        s.remainingSources.length + 1 ||
      s.baseAfterRemainingBoosts !==
        q.baseBefore + s.remainingSources.reduce((n, b) => n + b.amount, 0) ||
      s.baseAfterAllBoosts !== s.baseAfterRemainingBoosts + q.amount
    )
      return fail();
    sequence = {
      complete: true,
      baseAfterAllBoosts: s.baseAfterAllBoosts,
      baseAfterRemainingBoosts: s.baseAfterRemainingBoosts,
      remainingSources: s.remainingSources.map((b) => ({
        sourceCardInstanceId: b.sourceCardInstanceId,
        sourceDefinitionId: b.sourceDefinitionId,
        amount: b.amount,
      })),
    };
  }
  return {
    stateVersion: q.stateVersion,
    actionId: q.actionId,
    choiceId: q.choiceId,
    traceId: q.traceId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    amount: q.amount,
    baseBefore: q.baseBefore,
    baseAfter: q.baseAfter,
    sequence,
    automaticSuccess: q.automaticSuccess,
    successEffect: effect,
    ...(q.maximumVisibleRunnerStrength !== undefined
      ? { maximumVisibleRunnerStrength: q.maximumVisibleRunnerStrength }
      : {}),
  };
}
