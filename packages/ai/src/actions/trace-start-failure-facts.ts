import {
  type AiPlayerView,
  isCardDefinitionId,
  isRunId,
  isTraceId,
  type LegalAction,
  type VisibleTraceStartReactionQuote,
  isBoundChoiceSource,
} from "@netgrid/shared";

function closed(
  value: unknown,
  keys: readonly string[],
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}
function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function integer(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/** Validate current Engine facts and their complete offer binding; never infer rules or value. */
export function currentTraceStartFailureQuote(
  view: AiPlayerView,
  legalActions: readonly LegalAction[],
): VisibleTraceStartReactionQuote | undefined {
  const trace = view.trace,
    q: unknown = trace?.startReactionQuote;
  const choice = view.pendingChoice,
    run = view.run;
  if (view.side !== "runner") {
    if (q !== undefined)
      throw new Error("trace_start_failure_quote_wrong_side");
    return undefined;
  }
  if (q === undefined && trace?.phase !== "start_reaction") return undefined;
  const fail = (): never => {
    throw new Error("trace_start_failure_quote_invalid_or_unbound");
  };
  if (
    !trace ||
    !closed(q, [
      "schemaVersion",
      "stateVersion",
      "runId",
      "traceId",
      "traceSourceCardInstanceId",
      "traceSourceDefinitionId",
      "sourceSubroutineIndex",
      "actionId",
      "choiceId",
      "beforeBothPayments",
      "successOutcome",
      "linkPayments",
      "paidLinkBonus",
      "automaticSuccess",
      "successExposure",
      "options",
    ]) ||
    view.side !== "runner" ||
    view.activeSide !== "runner" ||
    trace.phase !== "start_reaction" ||
    trace.corpBidCommitted ||
    trace.runnerBidCommitted ||
    trace.bidsRevealed ||
    trace.corpBid !== undefined ||
    trace.runnerBid !== undefined ||
    trace.ownCommittedPayment !== undefined ||
    q.schemaVersion !== "trace-start-reaction-v1" ||
    q.stateVersion !== view.stateVersion ||
    (q.runId !== null && !isRunId(q.runId)) ||
    q.runId !== (run?.runId ?? null) ||
    !isTraceId(q.traceId) ||
    q.traceId !== trace.traceId ||
    (trace.sourceRunId !== undefined && trace.sourceRunId !== q.runId) ||
    !text(q.traceSourceCardInstanceId) ||
    q.traceSourceCardInstanceId !== trace.sourceCardInstanceId ||
    !isCardDefinitionId(q.traceSourceDefinitionId) ||
    q.traceSourceDefinitionId !== trace.sourceDefinitionId ||
    (q.sourceSubroutineIndex !== null && !integer(q.sourceSubroutineIndex)) ||
    q.sourceSubroutineIndex !== (trace.sourceSubroutineIndex ?? null) ||
    !text(q.actionId) ||
    !text(q.choiceId) ||
    q.beforeBothPayments !== true ||
    !integer(q.paidLinkBonus) ||
    typeof q.automaticSuccess !== "boolean" ||
    !choice ||
    choice.choiceId !== q.choiceId ||
    !isBoundChoiceSource(choice.source, "trace_start_reaction", {
      traceId: q.traceId,
    }) ||
    choice.kind !== "select_option" ||
    choice.side !== "runner" ||
    choice.stateVersion !== view.stateVersion ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !Array.isArray(q.options) ||
    q.options.length === 0
  )
    return fail();
  const exposure = q.successExposure;
  if (
    !(closed(exposure, ["kind"]) && exposure.kind === "not_evaluated") &&
    !(
      closed(exposure, ["kind", "amount"]) &&
      ["net_damage", "tags"].includes(exposure.kind as string) &&
      integer(exposure.amount)
    )
  )
    return fail();
  if (
    (exposure as Record<string, unknown>).kind !== "not_evaluated" &&
    q.automaticSuccess !==
      (trace.bidEffect === "automatic_success_fixed_effect" ||
        trace.bidEffect === "automatic_success_bounded_credit_loss")
  )
    return fail();
  const actions = legalActions.filter((a) => a.type === "resolve_choice");
  const action = actions[0],
    requirement = action?.choiceRequirements?.[0];
  if (
    actions.length !== 1 ||
    action?.actionId !== q.actionId ||
    action.side !== "runner" ||
    action.source !== "game_rule" ||
    action.timingPoint !== view.timingPoint ||
    action.expiresAtStateVersion !== view.stateVersion ||
    action.costs.length !== 0 ||
    action.choiceRequirements?.length !== 1 ||
    requirement?.choiceId !== choice.choiceId ||
    requirement.minSelections !== 1 ||
    requirement.maxSelections !== 1 ||
    new Set(requirement.optionIds).size !== requirement.optionIds.length ||
    requirement.optionIds.length !== choice.options.length ||
    !choice.options.every((o) => requirement.optionIds.includes(o.id))
  )
    return fail();
  const ids = new Set<string>(),
    sources = new Set<string>();
  for (const option of q.options) {
    if (
      !option ||
      typeof option !== "object" ||
      !closed(option, [
        "optionId",
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "abilityIndex",
        "creditCost",
        ...(option.kind === "final_failure"
          ? ["kind", "trashSource"]
          : ["kind", "enterMaintenance", "amount"]),
      ]) ||
      !text(option.optionId) ||
      !text(option.sourceCardInstanceId) ||
      !isCardDefinitionId(option.sourceDefinitionId) ||
      !integer(option.abilityIndex) ||
      option.creditCost !== 0 ||
      !(option.kind === "final_failure"
        ? option.trashSource === true && run !== undefined
        : option.kind === "link_bonus" &&
          option.enterMaintenance === true &&
          integer(option.amount) &&
          (option.amount as number) > 0) ||
      option.optionId !==
        `trace_start_${option.kind === "final_failure" ? "failure" : "link"}_${option.sourceCardInstanceId}_${option.abilityIndex}` ||
      ids.has(option.optionId) ||
      sources.has(option.sourceCardInstanceId)
    )
      return fail();
    const offered = choice.options.find((o) => o.id === option.optionId);
    const source = view.own.rig?.find(
      (c) => c.instanceId === option.sourceCardInstanceId,
    );
    if (
      !offered ||
      offered.selectable === false ||
      offered.value !== option.sourceCardInstanceId ||
      !source?.known ||
      source.definitionId !== option.sourceDefinitionId ||
      source.controller !== "runner" ||
      source.owner !== "runner" ||
      source.maintenance === true
    )
      return fail();
    ids.add(option.optionId);
    sources.add(option.sourceCardInstanceId);
  }
  if (
    choice.options.length !== ids.size + 1 ||
    new Set(choice.options.map((o) => o.id)).size !== choice.options.length ||
    !choice.options.some((o) => o.id === "pass" && o.selectable !== false) ||
    !choice.options.every((o) => o.id === "pass" || ids.has(o.id))
  )
    return fail();
  const typed = q as unknown as VisibleTraceStartReactionQuote;
  const outcome = typed.successOutcome;
  if (
    !outcome ||
    (outcome.complete
      ? !closed(outcome, ["complete", "allOutcomesFlatline"]) ||
        typeof outcome.allOutcomesFlatline !== "boolean"
      : !closed(outcome, ["complete", "reason"]) ||
        outcome.reason !== "response_required")
  )
    return fail();
  const payments = typed.linkPayments;
  if (
    !payments ||
    (payments.complete === false
      ? !closed(payments, ["complete", "reason"]) ||
        !["projection_budget_exhausted", "source_response_required"].includes(
          payments.reason,
        )
      : !closed(payments, ["complete", "options"]) ||
        payments.complete !== true ||
        !Array.isArray(payments.options))
  )
    return fail();
  if (payments.complete)
    for (const payment of payments.options) {
      if (
        !closed(payment, ["optionIds", "linkBonus", "after"]) ||
        !Array.isArray(payment.optionIds) ||
        !payment.optionIds.length ||
        new Set(payment.optionIds).size !== payment.optionIds.length ||
        !payment.optionIds.every((id) =>
          typed.options.some(
            (o) => o.kind === "link_bonus" && o.optionId === id,
          ),
        ) ||
        !integer(payment.linkBonus) ||
        payment.linkBonus !==
          payment.optionIds.reduce(
            (n, id) =>
              n +
              (
                typed.options.find(
                  (o) => o.optionId === id && o.kind === "link_bonus",
                ) as Extract<
                  (typeof typed.options)[number],
                  { kind: "link_bonus" }
                >
              ).amount,
            0,
          ) ||
        !closed(payment.after, ["own", "servers", "corpCredits"]) ||
        !integer(payment.after.own?.credits) ||
        payment.after.own.credits !== view.own.credits ||
        payment.after.corpCredits !== view.opponent.credits ||
        !Array.isArray(payment.after.servers) ||
        payment.after.servers.length !== view.servers.length ||
        !Array.isArray(payment.after.own.rig) ||
        !payment.optionIds.every((id) =>
          payment.after.own.rig!.some(
            (c) =>
              c.instanceId ===
                typed.options.find((o) => o.optionId === id)!
                  .sourceCardInstanceId && c.maintenance === true,
          ),
        )
      )
        return fail();
    }
  return structuredClone(typed);
}
