import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function validateRunEncounterProjectionQuote(action: LegalAction) {
  const q = action.runEncounterProjectionQuote;
  if (q === undefined) return;
  const card =
    q && Number.isSafeInteger(q.sourceDefinitionId)
      ? planningCardByDefinitionId(q.sourceDefinitionId)
      : undefined;
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "on_play" &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        q.sourceAbilityId,
  );
  if (
    !q ||
    q.schemaVersion !== 1 ||
    q.context !== "current_board_before_run_start_effects" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    action.side !== "runner" ||
    action.type !== "play_event" ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    q.sourceCardInstanceId !== action.abilityRef?.sourceCardInstanceId ||
    q.sourceAbilityId !== action.abilityRef?.sourceAbilityId ||
    q.targetServerId !== action.payload?.serverId ||
    !Number.isSafeInteger(q.encounterIceStrengthDelta) ||
    q.encounterIceStrengthDelta >= 0 ||
    q.encounterIceStrengthDelta !==
      action.payload?.cardImplementationRunEncounterIceStrengthDelta ||
    !ability ||
    ability.kind !== "on_play" ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "make_run" ||
    ability.effects[0].encounterIceStrengthDelta !==
      q.encounterIceStrengthDelta ||
    !Array.isArray(q.ice) ||
    new Set(q.ice.map((c) => c.instanceId)).size !== q.ice.length ||
    q.ice.some(
      (c) =>
        !c.known ||
        !c.definitionId ||
        c.type !== "ice" ||
        c.rezzed !== true ||
        !c.effectiveRunQuote ||
        (c.effectiveRunQuote &&
          (c.effectiveRunQuote.iceInstanceId !== c.instanceId ||
            c.effectiveRunQuote.iceDefinitionId !== c.definitionId)),
    )
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the conditional encounter quote to its current canonical event, target and visible ICE; preserve signed Engine strengths.",
    });
  return structuredClone(q);
}
export function projectRunEncounterIce(
  input: AiDecisionInput,
  action: LegalAction,
  ice: VisibleCard,
): VisibleCard {
  const q = validateRunEncounterProjectionQuote(action);
  const projected = q?.ice.find((c) => c.instanceId === ice.instanceId);
  if (
    !q ||
    q.stateVersion !== input.playerView.stateVersion ||
    input.playerView.run ||
    !input.playerView.servers
      .find((s) => s.id === q.targetServerId)
      ?.ice.some((c) => c.instanceId === ice.instanceId) ||
    (ice.known &&
      ice.rezzed === true &&
      (!projected ||
        ice.definitionId !== projected.definitionId ||
        ice.rezzed !== projected.rezzed))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Obtain the current conditional Engine ICE quote before evaluating this run event.",
    });
  return projected ?? ice;
}
