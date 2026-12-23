import type { AiDecisionInput } from "@netgrid/shared";
import type { RunActionProjection } from "./runner-run-target-types";
import {
  quoteRunnerRunTarget,
  type EvaluateRunnerRunTargetsParams,
} from "../runner-run-target-evaluation";
import { runnerRunTargetCanConvertNow } from "./runner-plan-run-funding";
import {
  runnerCentralPressureCadence,
  runnerCentralPressureHasMaterialMarginalValue,
} from "../runner/central-pressure/central-pressure-signals";
import type { RunnerDevelopmentRunAccessServices } from "../runner/hand-development/runner-hand-development-types";

/** Composition adapter: Development requests a fact, Central retains admission. */
export function runnerDevelopmentRunAccessServices(
  params: EvaluateRunnerRunTargetsParams,
  projections: readonly RunActionProjection[],
): RunnerDevelopmentRunAccessServices {
  const routes = projections.flatMap<
    RunnerDevelopmentRunAccessServices["routes"][number]
  >((route) =>
    route.projectionStatus === "concrete_target" &&
    (route.targetServerId === "hq" || route.targetServerId === "rd")
      ? [
          {
            actionId: route.actionId,
            targetServerId: route.targetServerId,
            crew: route.cyberpunkBreachProjection !== undefined,
          },
        ]
      : [],
  );
  return {
    routes,
    assess(input: AiDecisionInput, route) {
      if (
        input.playerView.stateVersion !==
          params.input.playerView.stateVersion ||
        !routes.some(
          (r) =>
            r.actionId === route.actionId &&
            r.targetServerId === route.targetServerId,
        )
      )
        return;
      const quote = quoteRunnerRunTarget({
        ...params,
        input,
        handDevelopmentEvaluations: [],
        runActionId: route.actionId,
        targetServerId: route.targetServerId,
      });
      if (!quote || !Number.isFinite(quote.target.score)) return;
      const target = quote.target;
      const admitted =
        target.pathPassability === "reachable" &&
        target.score > 0 &&
        (target.recommendation === "run_now" ||
          target.recommendation === "run_if_free") &&
        target.stealOrTrashAffordable !== false &&
        target.accessPayoffContestable !== false &&
        (target.prerunReserveQuote?.status === "satisfied" ||
          target.prerunReserveQuote?.status === "not_required") &&
        runnerCentralPressureCadence(input, route.targetServerId)
          .routeAvailable &&
        runnerCentralPressureHasMaterialMarginalValue(input, target) &&
        runnerRunTargetCanConvertNow(
          input,
          quote.economy,
          target,
          (params.actionCandidates ?? []).filter(
            (c) =>
              input.playerView.own.gripOrHq.some(
                (card) => card.instanceId === c.sourceCardInstanceId,
              ) || c.semanticActionType !== "install.card",
          ),
        );
      return {
        actionId: route.actionId,
        stateVersion: input.playerView.stateVersion,
        targetServerId: route.targetServerId,
        reachable: target.pathPassability === "reachable",
        admitted,
        score: target.score,
        ...(target.runActionProjection.cyberpunkBreachProjection
          ? { crew: target.runActionProjection.cyberpunkBreachProjection }
          : {}),
      };
    },
  };
}
