import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  type AiDecisionInput,
  type PlayerView,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

export function isRunnerRunStartExposureChoice(input: AiDecisionInput) {
  return (
    input.side === "runner" &&
    input.playerView.pendingChoice?.source === RUNNER_RUN_START_EXPOSURE_SOURCE
  );
}
/** Price and capability are bound before a plan compares paying with declining. */
export function validateRunnerRunStartExposureQuote(
  choice: VisibleChoiceRequest,
  run: PlayerView["run"],
) {
  const q = choice.runnerRunStartExposure;
  if (!q) {
    if (choice.source === RUNNER_RUN_START_EXPOSURE_SOURCE)
      throw Error("run_start_exposure_quote_missing");
    return;
  }
  const card = planningCardByDefinitionId(q.sourceDefinitionId);
  const rule = card?.engine.fortRunWindows?.find(
    (r) =>
      r.kind === "expose_unrezzed_ice_at_run_start" &&
      canonicalCapabilityId(card.cardDefinitionId, r.capabilityKey) ===
        q.sourceAbilityId,
  );
  if (
    q.schemaVersion !== 1 ||
    !Number.isSafeInteger(q.runId) ||
    !Number.isSafeInteger(q.stateVersion) ||
    choice.side !== "runner" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    q.stateVersion !== choice.stateVersion ||
    q.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    q.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    choice.source !== RUNNER_RUN_START_EXPOSURE_SOURCE ||
    !run ||
    run.runId !== q.runId ||
    run.attackedServerId !== q.serverId ||
    !rule ||
    rule.kind !== "expose_unrezzed_ice_at_run_start" ||
    rule.costs[0]?.amount !== q.creditCost ||
    rule.min !== q.minTargets ||
    !Number.isSafeInteger(q.creditCost) ||
    q.creditCost <= 0 ||
    q.maxTargets !== Math.min(rule.max, choice.options.length) ||
    q.maxTargets !== choice.maxSelections ||
    q.minTargets > q.maxTargets ||
    choice.options.some(
      (o) =>
        !o.metadata ||
        o.metadata.targetServerId !== q.serverId ||
        o.metadata.creditCost !== q.creditCost ||
        !Number.isSafeInteger(o.metadata.targetIcePosition) ||
        o.metadata.targetIcePosition! < 0 ||
        o.selectable === false,
    ) ||
    new Set(choice.options.map((o) => o.metadata?.targetIcePosition)).size !==
      choice.options.length
  )
    throw Error("run_start_exposure_quote_binding_invalid");
  return structuredClone(q);
}
export function currentRunnerRunStartExposureFacts(input: AiDecisionInput) {
  if (!isRunnerRunStartExposureChoice(input)) return;
  const choice = input.playerView.pendingChoice!,
    q = validateRunnerRunStartExposureQuote(choice, input.playerView.run),
    action = exactCurrentChoiceAction(input, choice),
    run = input.playerView.run;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === q?.sourceCardInstanceId,
  );
  const server = input.playerView.servers.find((s) => s.id === q?.serverId);
  if (
    !q ||
    !action ||
    run?.phase !== "approach_ice" ||
    q.stateVersion !== input.playerView.stateVersion ||
    !source?.known ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    source.controller !== "runner" ||
    source.owner !== "runner" ||
    !server ||
    input.playerView.own.credits < q.creditCost ||
    choice.options.some(
      (o) =>
        !server.ice[o.metadata!.targetIcePosition!] ||
        server.ice[o.metadata!.targetIcePosition!]!.rezzed,
    )
  ) {
    if (!action) throw Error("run_start_exposure_action_unbound");
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the optional exposure to its exact current run, operational source, price and distinct unrezzed ICE positions.",
    );
  }
  return { choice, quote: q, action, server };
}
