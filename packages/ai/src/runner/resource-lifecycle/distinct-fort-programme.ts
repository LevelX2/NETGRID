import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import type { RunnerResourceLifecycleSignal } from "./resource-lifecycle-types";

export function distinctFortProgrammeSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction | undefined,
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerResourceLifecycleSignal | undefined {
  const sourceCardInstanceId = candidate.sourceCardInstanceId;
  const definitionId = candidate.sourceDefinitionId;
  if (
    !sourceCardInstanceId ||
    definitionId === undefined ||
    candidate.planOwnerBinding?.owner !== "runner.resource_lifecycle" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.payload?.runnerAbility !== "runner_distinct_fort_run_programme"
  )
    return;
  const rule =
    planningCardByDefinitionId(definitionId)?.engine
      .runnerConnectionRunProgramme;
  const visible = input.playerView.own.rig?.find(
    (c) =>
      c.instanceId === sourceCardInstanceId &&
      c.known &&
      c.definitionId === definitionId,
  );
  if (
    !rule ||
    !visible ||
    action.type !== "trigger_ability" ||
    action.source !== sourceCardInstanceId ||
    action.payload.cardImplementationAbilityKey !== rule.capabilityKey ||
    action.payload.distinctFortRunGrant !== rule.runActions ||
    typeof action.payload.distinctFortRunEligibleCount !== "number" ||
    action.payload.distinctFortRunEligibleCount < rule.runActions ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== rule.playClicks ||
    action.costs[0]?.credits !== rule.playCredits
  )
    throw Error("runner_distinct_fort_programme_native_binding_invalid");
  // Only actual basic-run quotations as a side-safe proxy. The engine owns
  // eligibility and rechecks every new route after every run.
  const safe = new Map<string, RunnerRunTargetEvaluation>();
  for (const route of runTargets) {
    if (
      route.runActionProjection.sourceKind !== "basic_action" ||
      route.pathPassability !== "reachable" ||
      route.routeQuote?.reachability !== "guaranteed_access" ||
      route.pathCost > 0 ||
      (route.unknownUnrezzedIceCount ?? 0) > 0 ||
      route.prerunReserveQuote?.status === "blocked" ||
      (route.visibleIceHazardPenalty ?? 0) > 0
    )
      continue;
    const id = route.targetServerId;
    if ((safe.get(id)?.score ?? Number.NEGATIVE_INFINITY) < route.score)
      safe.set(id, route);
  }
  const meaningful = [...safe.values()].filter(
    (route) =>
      route.knownAccessState !== "known_no_current_payoff" &&
      (route.accessPayoff === "agenda" ||
        route.targetServerId === "hq" ||
        route.targetServerId === "rd" ||
        route.score > 0),
  );
  const select =
    safe.size >= rule.runActions &&
    meaningful.length >= 2 &&
    input.playerView.own.gripOrHq.length >= 3 &&
    input.playerView.own.credits >= rule.playCredits + 3;
  return {
    lifecycleId: `distinct-fort-programme:${sourceCardInstanceId}`,
    sourceCardInstanceId,
    definitionId,
    phase: select ? "programme" : "retain",
    actionIds: select ? [action.actionId] : [],
    ...(!select ? { rejectedActionIds: [action.actionId] } : {}),
    priorityClass: "P3",
    value: select ? 390 + meaningful.length * 30 : 0,
    evidenceCodes: [
      select
        ? "runner_bound_three_safe_distinct_forts"
        : "runner_no_three_safe_distinct_forts_or_productive_access",
      `distinct_fort_programme_safe_forts:${safe.size}`,
      `distinct_fort_programme_value_forts:${meaningful.length}`,
    ],
  };
}
