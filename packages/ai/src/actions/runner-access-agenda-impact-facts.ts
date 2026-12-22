import type {
  AiPlayerView,
  RunnerAccessAgendaImpactQuote,
} from "@netgrid/shared";

const nonnegative = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export function sanitizeRunnerAccessAgendaImpactQuote(
  view: AiPlayerView,
): RunnerAccessAgendaImpactQuote | undefined {
  const run = view.run;
  const quote = run?.agendaImpactQuote;
  if (!quote) return;
  const {
    schemaVersion,
    runId,
    serverId,
    stateVersion,
    sourceCardInstanceId,
    trashActionId,
  } = quote;
  const root = view.servers.find((s) => s.id === serverId)?.root;
  const knownRoot = new Set(
    root?.filter((card) => card.known).map((card) => card.instanceId),
  );
  if (
    schemaVersion !== "runner-access-agenda-impact-v1" ||
    view.side !== "runner" ||
    view.timingPoint !== "access.resolve_card" ||
    stateVersion !== view.stateVersion ||
    runId !== run?.runId ||
    serverId !== run?.breach?.serverId ||
    run.accessedCard?.known !== true ||
    sourceCardInstanceId !== run.accessedCard.instanceId ||
    !knownRoot.has(sourceCardInstanceId) ||
    !view.legalActions.some(
      (a) =>
        a.actionId === trashActionId &&
        a.type === "trash_accessed_card" &&
        a.source === sourceCardInstanceId &&
        a.expiresAtStateVersion === stateVersion,
    )
  )
    throw Error("runner_access_agenda_impact_quote_binding_invalid");
  const { currentRun, futureRunCostReduction } = quote.steal;
  if (
    !nonnegative(futureRunCostReduction) ||
    (currentRun !== null &&
      (!["known_agenda", "possible_agenda"].includes(currentRun.target) ||
        !nonnegative(currentRun.before) ||
        !nonnegative(currentRun.after) ||
        currentRun.after > currentRun.before))
  )
    throw Error("runner_access_agenda_impact_steal_cost_invalid");
  const frame = {
    schemaVersion,
    stateVersion,
    runId,
    serverId,
    sourceCardInstanceId,
    trashActionId,
    steal: {
      futureRunCostReduction,
      currentRun:
        currentRun === null
          ? null
          : {
              target: currentRun.target,
              before: currentRun.before,
              after: currentRun.after,
            },
    },
  };
  const score = quote.score;
  if (!score) {
    if (futureRunCostReduction === 0)
      throw Error("runner_access_agenda_impact_quote_empty");
    return frame;
  }
  if (score.status === "unavailable" && score.reason === "search_bound")
    return { ...frame, score: { status: score.status, reason: score.reason } };
  if (score.status !== "available" || !Array.isArray(score.alternatives))
    throw Error("runner_access_agenda_impact_quote_alternatives_missing");
  const alternatives = score.alternatives.map((line) => {
    const { removedSourceIds, runnerCreditCost, maxAdvancement } = line;
    if (
      !Array.isArray(removedSourceIds) ||
      new Set(removedSourceIds).size !== removedSourceIds.length ||
      removedSourceIds.some((id) => !knownRoot.has(id)) ||
      !nonnegative(runnerCreditCost) ||
      runnerCreditCost > view.own.credits ||
      !nonnegative(maxAdvancement)
    )
      throw Error("runner_access_agenda_impact_quote_alternative_invalid");
    return {
      removedSourceIds: [...removedSourceIds],
      runnerCreditCost,
      maxAdvancement,
    };
  });
  if (
    alternatives.filter(
      (line) =>
        line.removedSourceIds.length === 0 && line.runnerCreditCost === 0,
    ).length !== 1
  )
    throw Error("runner_access_agenda_impact_quote_baseline_invalid");
  return { ...frame, score: { status: "available", alternatives } };
}
