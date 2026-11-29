import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { createAiHintsByCard } from "../ai-hints";
import type { RunnerRunTargetEvaluation } from "../runner-run-target-evaluation";
import { actionClickCost } from "./action-cost";
import {
  mergedPublicHistory,
  serverIdFromEvent,
} from "../public-event-history";
import { runnerRezzedIceTrashPathQuotes } from "./runner-targeted-ice-trash-plan";

const AI_HINTS_BY_CARD = createAiHintsByCard();

export type RunnerHqSuccessWindowSetup = {
  sourceDefinitionId: number;
  minimumIceTrashCost: number;
  evidence: string[];
};

export function runnerHqSuccessWindowSetupAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  route: RunnerRunTargetEvaluation,
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerHqSuccessWindowSetup | undefined {
  if (
    action.type !== "start_run" ||
    route.actionId !== action.actionId ||
    route.targetServerId !== "hq" ||
    input.playerView.run ||
    input.playerView.own.clicks < actionClickCost(action) + 1 ||
    route.pathPassability !== "reachable" ||
    route.routeQuote?.reachability !== "guaranteed_access" ||
    route.visibleTraceTagHazardUnavoidable ||
    (route.unavoidableVisibleIceHazardCount ?? 0) > 0 ||
    mergedPublicHistory(input).some(
      (event) =>
        event.turnSerial === input.playerView.turnSerial &&
        event.publicPayload.actor === "runner" &&
        (event.publicPayload.actionType ?? event.type) === "access_card" &&
        serverIdFromEvent(event) === "hq",
    )
  ) {
    return undefined;
  }
  const sources = input.playerView.own.gripOrHq.filter((card) => {
    if (!card.definitionId) return false;
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    return (
      (hint?.conditions ?? []).some(
        (condition) => condition.kind === "requires_successful_hq_run",
      ) &&
      (hint?.effects ?? []).some(
        (effect) =>
          effect.kind === "ice_trash" &&
          "target" in effect &&
          effect.target === "pay_rez_cost_to_trash_rezzed_ice",
      )
    );
  });
  for (const source of sources) {
    // Engine legality is also a direct witness that the prerequisite is
    // already fulfilled, including success with a replaced or empty access.
    if (
      input.legalActions.some(
        (a) => a.type === "play_event" && a.source === source.instanceId,
      )
    )
      continue;
    if (!source.definitionId || source.playCost?.kind !== "fixed") continue;
    const credits = route.creditsAfterRun - source.playCost.credits;
    if (credits < 0) continue;
    const afterHq: AiDecisionInput = {
      ...input,
      playerView: {
        ...input.playerView,
        own: { ...input.playerView.own, credits },
      },
    };
    const usefulTargets = runTargets.filter(
      (target) =>
        target.knownAccessState !== "known_no_current_payoff" &&
        target.score > 0,
    );
    const priced = usefulTargets
      .flatMap((target) =>
        runnerRezzedIceTrashPathQuotes(afterHq, target.targetServerId).filter(
          (quote) =>
            target.score -
              (quote.targetRezCost + quote.remainingPathCost) * 10 >
            0,
        ),
      )
      .sort((a, b) => a.targetRezCost - b.targetRezCost);
    const followup = priced[0];
    if (!followup) continue;
    return {
      sourceDefinitionId: source.definitionId,
      minimumIceTrashCost: followup.targetRezCost,
      evidence: [
        `success_window_source:${source.definitionId}`,
        `success_window_useful_ice:${followup.targetIceInstanceId}`,
        `visible_affordable_rezzed_ice_cost:${followup.targetRezCost}`,
        `credits_after_hq_path:${route.creditsAfterRun}`,
        `runner_clicks:${input.playerView.own.clicks}`,
      ],
    };
  }
  return undefined;
}
