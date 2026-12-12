import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import { runnerRunTargetCanConvertNow } from "../../run-analysis/runner-plan-run-funding";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runPurposeForEvaluation } from "../../plans/runner-run-purpose";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";

/** Reuse the central plan's cost, risk and exposure analysis in the isolated
 * frame. Neither future identifiers nor a selected action escape this owner. */
export function reserveRunFacts(after: AiDecisionInput) {
  const runs = after.legalActions.filter((run) => {
    if (run.type !== "play_event" || run.payload?.runnerEventRun !== true)
      return false;
    const card = after.playerView.own.gripOrHq.find(
      (c) => c.instanceId === run.source,
    );
    return (
      card?.definitionId &&
      planningCardByDefinitionId(card.definitionId)?.engine.abilities?.some(
        (a) =>
          a.kind === "on_play" &&
          a.capabilityKey === run.payload?.cardImplementationAbilityKey &&
          a.condition?.kind === "runner_reinstalled_card_this_turn",
      )
    );
  });
  if (!runs.length) return [];
  const terminalRemote =
    !!runnerTerminalContestThreat(after)?.remoteServerIds.length;
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: after.legalActions,
    observerSide: "runner",
    stateVersion: after.playerView.stateVersion,
  });
  const params = { input: after, actionCandidates },
    economy = buildRunnerEconomyPosture(params);
  return evaluateRunnerRunTargets(params).flatMap((target) => {
    const eventId = runs.find((r) => r.actionId === target.actionId)?.source;
    const serverId = target.targetServerId,
      accessDepth = target.runActionProjection.baseAccessDepth;
    if (
      !eventId ||
      (serverId !== "hq" && serverId !== "rd") ||
      accessDepth === undefined
    )
      return [];
    return [
      {
        eventId,
        serverId: serverId as "hq" | "rd",
        accessDepth,
        terminalRemote,
        multiaccess:
          target.multiaccessAvailable &&
          runPurposeForEvaluation(target) === "multiaccess",
        reachable:
          target.targetServerId === target.accessServerId &&
          target.pathPassability === "reachable" &&
          (target.runCommitment === "full_path" ||
            (target.prerunReserveQuote?.status === "satisfied" &&
              target.recommendation === "run_now")),
        funded: runnerRunTargetCanConvertNow(
          after,
          economy,
          target,
          actionCandidates,
        ),
        positiveValue:
          target.score > 0 &&
          target.knownAccessState !== "known_no_current_payoff",
      },
    ];
  });
}

export function hasReserveRunFollowUp(
  input: AiDecisionInput,
  optionId: string,
) {
  return (
    input.runnerReserveRunQuotes?.some(
      (q) =>
        q.optionId === optionId &&
        !q.terminalRemote &&
        q.accessDepth > 1 &&
        q.multiaccess &&
        q.positiveValue &&
        q.reachable &&
        q.funded,
    ) === true
  );
}
