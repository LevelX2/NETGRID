import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import { runnerRunTargetCanConvertNow } from "../../run-analysis/runner-plan-run-funding";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runPurposeForEvaluation } from "../../plans/runner-run-purpose";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";

/** Reuse the run plans' cost, risk and exposure analysis in the isolated
 * frame. Neither future identifiers nor a selected action escape this owner. */
export function reserveRunFacts(
  after: AiDecisionInput,
  kept?: AiDecisionInput,
) {
  const targets = runnerTerminalContestThreat(after)?.remoteServerIds;
  const central = centralRunFacts(after, !!targets?.length);
  const serverId = targets?.length === 1 ? targets[0] : undefined;
  if (kept && isRemoteServerId(serverId)) {
    const installed = contestBalance(after, serverId);
    const retained =
      installed !== undefined ? contestBalance(kept, serverId) : undefined;
    if (
      installed !== undefined &&
      retained !== undefined &&
      installed > retained
    )
      return [
        ...central,
        {
          kind: "remote_contest" as const,
          serverId,
          remainingAfterInstall: installed,
          remainingAfterKeep: retained,
          terminalRemote: true,
          reachable: true,
          funded: true,
          positiveValue: true,
        },
      ];
  }
  return central;
}

// Both branches must support the same direct contest. The native balances
// already include the installation and the route spends restricted pools
// only on eligible payments.
function contestBalance(input: AiDecisionInput, serverId: string) {
  const action = input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  if (!action) return undefined;
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
  });
  const params = { input, actionCandidates };
  const run = evaluateRunnerRunTargets(params).find(
    (t) => t.actionId === action.actionId,
  );
  if (
    !run ||
    run.targetServerId !== serverId ||
    run.accessServerId !== serverId ||
    run.pathPassability !== "reachable" ||
    run.runCommitment !== "full_path" ||
    run.routeQuote?.reachability !== "guaranteed_access" ||
    run.recommendation !== "run_now" ||
    run.score <= 0 ||
    run.knownAccessState === "known_no_current_payoff" ||
    run.stealOrTrashAffordable === false ||
    !runnerRunTargetCanConvertNow(
      input,
      buildRunnerEconomyPosture(params),
      run,
      actionCandidates,
    )
  )
    return undefined;
  return run.creditsAfterAvoidingVisibleIceHazards;
}

function centralRunFacts(after: AiDecisionInput, terminalRemote: boolean) {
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
          a.condition?.kind ===
            "runner_installed_program_or_hardware_this_turn",
      )
    );
  });
  if (!runs.length) return [];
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
        kind: "central_multiaccess" as const,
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

export function reserveRunFollowUp(input: AiDecisionInput, optionId: string) {
  for (const q of input.runnerReserveRunQuotes ?? []) {
    if (
      q.optionId !== optionId ||
      !q.positiveValue ||
      !q.reachable ||
      !q.funded
    )
      continue;
    if (q.kind === "remote_contest") {
      if (q.terminalRemote && q.remainingAfterInstall > q.remainingAfterKeep)
        return "reserve_trade_saves_remote_run_credits";
    } else if (!q.terminalRemote && q.accessDepth > 1 && q.multiaccess)
      return "reserve_trade_enables_central_multiaccess";
  }
  return undefined;
}
