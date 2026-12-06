import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { validatePreEncounterInstallQuote } from "./pre-encounter-install-quote";

/** Data binding only; the current run owner decides whether installing helps. */
export function currentPreEncounterInstallFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const run = input.playerView.run;
  if (
    input.side !== "runner" ||
    action.type !== "install_card" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.timingPoint !== "run.approach_ice" ||
    run?.phase !== "approach_ice" ||
    run.position?.kind !== "ice"
  )
    return undefined;
  const ice = input.playerView.servers.find(
    (s) => s.id === run.attackedServerId,
  )?.ice[run.position.iceIndex];
  if (
    !ice?.known ||
    ice.rezzed !== true ||
    action.payload?.iceId !== ice.instanceId
  )
    return undefined;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.instanceId === action.source &&
      c.instanceId === action.payload?.preEncounterInstallSourceId,
  );
  const target = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.payload?.cardId,
  );
  const sourceCard =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId);
  const rule = sourceCard?.engine.fortRunWindows?.find(
    (w) =>
      w.kind === "install_grip_program_before_encounter" &&
      canonicalCapabilityId(sourceCard.cardDefinitionId, w.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  if (
    !source?.known ||
    source.rezzed !== true ||
    source.maintenance ||
    !sourceCard?.engine.maintenance ||
    !rule ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      action.payload?.preEncounterInstallCapabilityId ||
    !target?.known ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    target.type !== "program" ||
    target.definitionId === undefined ||
    action.costs.filter((c) => c.maintenanceSourceCardId === source.instanceId)
      .length !== 1 ||
    action.costs.some((c) => c.clicks !== undefined && c.clicks !== 0)
  )
    return undefined;
  const quote = validatePreEncounterInstallQuote(action)!;
  if (
    quote.runId !== run.runId ||
    quote.serverId !== run.attackedServerId ||
    quote.iceIndex !== run.position.iceIndex ||
    quote.sourceDefinitionId !== source.definitionId ||
    quote.targetDefinitionId !== target.definitionId ||
    quote.iceId !== ice.instanceId
  )
    throw Error("pre_encounter_install_quote_current_frame_mismatch");
  return {
    source,
    sourceCard,
    target,
    targetDefinitionId: target.definitionId,
    rule,
    quote,
    handCapacityDelta: quote.complete
      ? quote.after.own.maxHandSize - input.playerView.own.maxHandSize
      : undefined,
  };
}
