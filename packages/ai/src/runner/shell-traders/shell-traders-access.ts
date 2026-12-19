import {
  preferredShellSubtype,
  shellInitialSubtypes,
} from "./shell-traders-initial-subtype";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerInstalledProgramTrashLoss } from "../../runtime/runner-installed-program";
import { nonNegativeActionCreditCost } from "../../runtime/action-cost";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";

export type ShellTradersAccessAssessment = {
  status: "funded" | "blocked" | "unknown";
  reason: string;
  stateVersion: number;
  targetServerId: string;
  targetRunActionId?: string;
  completionCardIds?: string[];
  completionCredits?: number;
  knownPathCost?: number;
  requiredCredits?: number;
  requiredClicks?: number;
};

type PathCache = Map<string, ReturnType<typeof assessKnownRezzedIcePath>>;

/** One decision frame owns this cache. Shared sources/targets reuse exact rig/path quotes. */
export function createShellTradersAccessAssessor(input: AiDecisionInput) {
  const cache: PathCache = new Map();
  return (
    source: string,
    target: string,
    server: string,
    replacements: readonly string[] = [],
  ) =>
    assessShellTradersAccess(
      input,
      source,
      target,
      server,
      replacements,
      cache,
    );
}

/** A current-use witness for paid acceleration, never a future action queue. */
export function assessShellTradersAccess(
  input: AiDecisionInput,
  sourceCardInstanceId: string,
  targetCardInstanceId: string,
  targetServerId: string,
  allowedReplacementIds: readonly string[] = [],
  pathCache: PathCache = new Map(),
): ShellTradersAccessAssessment {
  const base = { stateVersion: input.playerView.stateVersion, targetServerId };
  const server = input.playerView.servers.find(
    (entry) => entry.id === targetServerId,
  );
  const run = input.legalActions.find(
    (action) =>
      actionMatchesCurrentDecision(input, action) &&
      action.type === "start_run" &&
      action.payload?.serverId === targetServerId,
  );
  if (
    !server ||
    !run ||
    server.ice.some(
      (ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote,
    )
  )
    return {
      ...base,
      status: "unknown",
      reason: "current_known_run_quote_missing",
    };
  const runClicks = run.costs.reduce(
    (sum, cost) => sum + (cost.clicks ?? 0),
    0,
  );
  if (runClicks <= 0 || runClicks > input.playerView.own.clicks)
    return { ...base, status: "blocked", reason: "run_click_unavailable" };

  const rig = input.playerView.own.rig ?? [];
  const memoryUsed = input.playerView.own.memoryUsed;
  const memoryLimit = input.playerView.own.memoryLimit;
  if (memoryUsed === undefined || memoryLimit === undefined)
    return { ...base, status: "unknown", reason: "memory_quote_missing" };
  const prepared = (input.playerView.specialZones?.setAside ?? []).flatMap(
    (card) => {
      if (
        !card.known ||
        card.type !== "program" ||
        !card.subtypes?.includes("icebreaker") ||
        card.memoryCost === undefined
      )
        return [];
      const action = input.legalActions.find(
        (entry) =>
          actionMatchesCurrentDecision(input, entry) &&
          entry.type === "trigger_ability" &&
          entry.source === sourceCardInstanceId &&
          entry.payload?.delayedInstallAbility === "remove_shell_counter" &&
          entry.payload.targetCardId === card.instanceId &&
          entry.payload.targetCardDefinitionId === card.definitionId &&
          entry.payload.removeCounterAmount === 1 &&
          entry.payload.remainingCountersBefore === card.counters?.shell,
      );
      const counters = card.counters?.shell;
      if (
        !action ||
        !Number.isSafeInteger(counters) ||
        (counters ?? 0) <= 0 ||
        action.costs.some((cost) => (cost.clicks ?? 0) !== 0)
      )
        return [];
      const credits =
        (counters as number) * nonNegativeActionCreditCost(action);
      const modes = shellInitialSubtypes(card);
      if (!modes) return [{ card, credits }];
      if (credits > input.playerView.own.credits) return [];
      const selectedSubtype = preferredShellSubtype(
        input,
        card,
        modes,
        input.playerView.own.credits - credits,
      );
      return selectedSubtype
        ? [{ card: { ...card, selectedSubtype }, credits }]
        : [];
    },
  );
  const target = prepared.find(
    (entry) => entry.card.instanceId === targetCardInstanceId,
  );
  if (!target)
    return {
      ...base,
      status: "unknown",
      reason: "prepared_target_quote_missing",
    };
  const optional = prepared.filter((entry) => entry !== target);
  optional.sort(
    (a, b) =>
      a.credits - b.credits ||
      a.card.instanceId.localeCompare(b.card.instanceId),
  );
  const frontier: { indices: number[]; credits: number }[] = [
    { indices: [], credits: target.credits },
  ];
  let explored = 0;
  // Bound work, not the number of visible cards. The head and inexpensive
  // completions remain eligible even in large pipelines.
  while (frontier.length && explored < 64) {
    const next = frontier.shift()!;
    explored++;
    const entries = [target, ...next.indices.map((index) => optional[index]!)];
    for (
      let index = (next.indices.at(-1) ?? -1) + 1;
      index < optional.length;
      index++
    ) {
      const credits = next.credits + optional[index]!.credits;
      if (
        credits <=
        input.playerView.own.credits - nonNegativeActionCreditCost(run)
      )
        frontier.push({ indices: [...next.indices, index], credits });
    }
    frontier.sort(
      (a, b) => a.credits - b.credits || a.indices.length - b.indices.length,
    );
    const cards: VisibleCard[] = entries
      .map((entry) => entry.card)
      .sort((a, b) => a.instanceId.localeCompare(b.instanceId));
    const neededMemory =
      memoryUsed +
      cards.reduce((sum, card) => sum + card.memoryCost!, 0) -
      memoryLimit;
    const replacements =
      neededMemory > 0
        ? rig.filter((card) => allowedReplacementIds.includes(card.instanceId))
        : [];
    const replacementLosses = replacements.map((card) =>
      runnerInstalledProgramTrashLoss(
        input,
        card,
        ({ memoryCost }) => memoryCost ?? NaN,
      ),
    );
    if (
      neededMemory >
      replacementLosses.reduce((sum, loss) => sum + loss.memoryCost, 0)
    )
      continue;
    const removedCardIds = new Set(
      replacementLosses.flatMap((loss) =>
        loss.cards.map((card) => card.instanceId),
      ),
    );
    const projectedRig = rig.filter(
      (card) => !removedCardIds.has(card.instanceId),
    );
    const completionCredits = entries.reduce(
      (sum, entry) => sum + entry.credits,
      0,
    );
    const available =
      input.playerView.own.credits -
      completionCredits -
      nonNegativeActionCreditCost(run);
    if (available < 0) continue;
    const key = JSON.stringify([
      targetServerId,
      projectedRig.map((c) => c.instanceId),
      cards.map((c) => [c.instanceId, c.selectedSubtype]),
      available,
    ]);
    let path = pathCache.get(key);
    if (!path) {
      path = assessKnownRezzedIcePath(
        server.ice,
        [...projectedRig, ...cards],
        available,
        visibleInstalledRoot(server),
        input.playerView.opponent.credits,
        {
          targetServerId,
          availableRunnerClicks: input.playerView.own.clicks,
          ...visibleRunnerPathTraceContext(input),
        },
      );
      pathCache.set(key, path);
    }
    if (
      !path.canReachAccess ||
      path.blocked ||
      path.visibleBreakCost === undefined ||
      (path.conditionalAccessReasons?.length ?? 0) > 0 ||
      (path.conditionalRiskReasons?.length ?? 0) > 0 ||
      path.preRunPreparation ||
      (path.futureClicksLost ?? 0) > 0
    )
      continue;
    const requiredCredits =
      completionCredits +
      nonNegativeActionCreditCost(run) +
      path.visibleBreakCost;
    if (requiredCredits > input.playerView.own.credits) continue;
    return {
      ...base,
      status: "funded",
      reason: "prepared_completion_and_known_access_funded",
      targetRunActionId: run.actionId,
      completionCardIds: cards.map((card) => card.instanceId),
      completionCredits,
      knownPathCost: path.visibleBreakCost,
      requiredCredits,
      requiredClicks: runClicks,
    };
  }
  return frontier.length
    ? {
        ...base,
        status: "unknown",
        reason: "prepared_combination_budget_exhausted",
      }
    : { ...base, status: "blocked", reason: "complete_access_not_funded" };
}
