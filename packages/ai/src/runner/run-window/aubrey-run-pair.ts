import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";

function runnerEndControl(action: LegalAction) {
  return action.payload?.runnerEndRunPairAction;
}

function publicOpportunity(
  input: AiDecisionInput,
  fort: AiDecisionInput["playerView"]["servers"][number] | undefined,
) {
  const view = input.playerView;
  if (!fort) return 0;
  if (fort.id === "hq") return Math.min(view.opponent.handCount, 2);
  if (fort.id === "rd") return Math.min(view.opponent.deckCount, 2);
  return fort.root.some(
    (c) =>
      c.type === "agenda" ||
      (fort.id !== "archives" && !c.known && (c.advancementCounters ?? 0) >= 2),
  )
    ? 2
    : 0;
}

/** Never spend to end early or trade credits and future actions for empty/uncertain runs. */
export function aubreyRunPairIsWorthPaying(
  input: AiDecisionInput,
  a: LegalAction,
): boolean {
  const view = input.playerView;
  if (
    view.own.clicks !== 0 ||
    view.own.credits < 4 ||
    view.own.gripOrHq.length < 1
  )
    return false;
  if (
    a.type !== "end_turn" ||
    typeof a.payload?.runnerEndRunPairEligibleServers !== "string"
  )
    return false;
  const source = view.own.rig?.find(
    (c) =>
      c.known &&
      c.faceup &&
      !c.maintenance &&
      c.instanceId === a.source &&
      c.definitionId === a.payload?.runnerEndRunPairSourceDefinitionId,
  );
  const effect =
    source?.definitionId !== undefined
      ? planningCardByDefinitionId(source.definitionId)?.engine
          .runnerUtilityLongtail
      : undefined;
  if (
    effect?.kind !== "end_turn_consecutive_run_pair" ||
    a.costs[0]?.credits !== effect.price
  )
    return false;
  const tax = a.payload.runnerEndRunPairRunStartTax;
  if (
    typeof tax !== "number" ||
    !Number.isSafeInteger(tax) ||
    tax < 0 ||
    view.own.credits < effect.price + effect.runCount * tax
  )
    return false;
  const eligible = a.payload.runnerEndRunPairEligibleServers.split(",");
  const open = view.servers.filter(
    (s) => eligible.includes(s.id) && s.ice.length === 0,
  );
  return (
    open.reduce((sum, fort) => sum + publicOpportunity(input, fort), 0) >= 2
  );
}

/** Decide only from current Engine offers and the currently visible board. */
export function aubreyRunPairWindow(
  context: PlanSchedulerContext,
): EngineWindowResolution | undefined {
  const { input, domain } = context;
  const { playerView: view, legalActions } = input;
  if (
    input.side !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.run
  )
    return;
  const offered = legalActions.filter(
    (a) =>
      a.side === "runner" &&
      a.expiresAtStateVersion === view.stateVersion &&
      !!runnerEndControl(a),
  );
  if (!offered.length) return;
  const continuation = offered.filter((a) => runnerEndControl(a) !== "begin");
  let action: LegalAction | undefined;
  let reason: string;
  if (continuation.length) {
    const routes =
      (domain as RunnerPlanDomain | undefined)?.runTargetEvaluations ?? [];
    const scored = continuation
      .map((a) => ({
        action: a,
        route: routes.find(
          (r) =>
            r.actionId === a.actionId &&
            r.targetServerId === a.payload?.serverId,
        ),
        server: view.servers.find((s) => s.id === a.payload?.serverId),
      }))
      .sort((a, b) => {
        const safe = (row: typeof a) =>
          row.server?.ice.length === 0 &&
          !row.route?.pathPassability.startsWith("blocked_")
            ? 3
            : row.route?.pathPassability === "reachable"
              ? 2
              : 0;
        return (
          safe(b) - safe(a) ||
          publicOpportunity(input, b.server) -
            publicOpportunity(input, a.server) ||
          (b.route?.score ?? 0) - (a.route?.score ?? 0) ||
          a.action.actionId.localeCompare(b.action.actionId)
        );
      });
    action = scored[0]?.action;
    reason = "runner_end_run_pair_continuation";
  } else {
    action = offered.find((a) => aubreyRunPairIsWorthPaying(input, a));
    reason = "runner_end_run_pair_visible_payoff";
    if (
      !action &&
      view.own.clicks === 0 &&
      legalActions.every((a) => a.type === "end_turn")
    ) {
      action = legalActions.find(
        (a) => a.type === "end_turn" && !runnerEndControl(a),
      );
      reason = "runner_end_run_pair_decline_no_visible_payoff";
    }
  }
  if (!action) return;
  return {
    actionId: action.actionId,
    reasonCode: reason,
    origin: {
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: "runner",
      windowKind: action.type === "start_run" ? "run" : "automatic_resolution",
      windowId: `${view.timingPoint}:${view.stateVersion}`,
      stateVersion: view.stateVersion,
      timingPoint: view.timingPoint,
    },
  };
}
