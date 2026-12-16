import { isRemoteServerId } from "@netgrid/shared";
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
  const delta = q.encounterIceStrengthDelta;
  const zero = q.encounterIceBaseStrengthZeroSubtype;
  const card =
    q && Number.isSafeInteger(q.sourceDefinitionId)
      ? planningCardByDefinitionId(q.sourceDefinitionId)
      : undefined;
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind ===
        (action.type === "activated_card_ability" ? "activated" : "on_play") &&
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
    (action.type !== "play_event" &&
      action.type !== "activated_card_ability") ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    q.sourceCardInstanceId !== action.abilityRef?.sourceCardInstanceId ||
    q.sourceAbilityId !== action.abilityRef?.sourceAbilityId ||
    q.targetServerId !== action.payload?.serverId ||
    (zero === undefined
      ? typeof delta !== "number" ||
        !Number.isSafeInteger(delta) ||
        delta === 0 ||
        (action.type === "play_event" && delta > 0)
      : (zero !== "code_gate" && zero !== "wall") ||
        delta !== undefined ||
        action.type !== "activated_card_ability" ||
        action.payload?.selectedSubtype !== zero) ||
    zero !== action.payload?.cardImplementationRunBaseStrengthZeroSubtype ||
    q.encounterIceStrengthDelta !==
      action.payload?.cardImplementationRunEncounterIceStrengthDelta ||
    !ability ||
    (ability.kind !== "on_play" && ability.kind !== "activated") ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "make_run" ||
    ability.effects[0].encounterIceStrengthDelta !==
      q.encounterIceStrengthDelta ||
    (ability.effects[0].setEncounterIceBaseStrengthToZeroForChosenSubtype ===
      true) !==
      (zero !== undefined) ||
    ability.effects[0].ignoreApSubroutinesAndNetCoreDamage !==
      q.ignoreApSubroutinesAndNetCoreDamage ||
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

export function validateProtectedRunInstallationQuote(action: LegalAction) {
  const q = action.runnerProtectedRunInstallationQuote;
  if (!q) return;
  const card = planningCardByDefinitionId(q.sourceDefinitionId);
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "make_run" &&
      (a.effects[0].ignoreApSubroutinesAndNetCoreDamage === true ||
        (a.effects[0].encounterIceStrengthDelta ?? 0) < 0 ||
        a.effects[0].setEncounterIceBaseStrengthToZeroForChosenSubtype ===
          true) &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        q.activationAbilityId,
  );
  if (
    q.schemaVersion !== 1 ||
    action.type !== "install_card" ||
    action.side !== "runner" ||
    action.actionId !== q.installActionId ||
    action.source !== q.sourceCardInstanceId ||
    action.expiresAtStateVersion !== q.stateVersion ||
    !ability ||
    !isRemoteServerId(q.targetServerId) ||
    planningCardByDefinitionId(q.agendaDefinitionId)?.cardType !== "agenda" ||
    !Number.isSafeInteger(q.installCredits) ||
    q.installCredits < 0 ||
    !Number.isSafeInteger(q.creditsAfterVictory) ||
    q.creditsAfterVictory < 0
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the private protected-run setup to the current install, its canonical activation, public scoring fort and exact costs.",
    });
  return {
    schemaVersion: q.schemaVersion,
    stateVersion: q.stateVersion,
    installActionId: q.installActionId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    activationAbilityId: q.activationAbilityId,
    targetServerId: q.targetServerId,
    agendaDefinitionId: q.agendaDefinitionId,
    installCredits: q.installCredits,
    creditsAfterVictory: q.creditsAfterVictory,
  };
}
