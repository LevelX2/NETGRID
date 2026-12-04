import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

/** Current side-safe Engine facts, not an investment or action recommendation. */
export function currentPostPassCounterFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const run = input.playerView.run,
    payload = action.payload;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const mechanic = source?.definitionId
    ? planningCardByDefinitionId(source.definitionId)?.engine
        .runnerUtilityLongtail
    : undefined;
  const target = input.playerView.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === payload?.targetIceId);
  if (
    input.side !== "runner" ||
    !input.legalActions.includes(action) ||
    !actionMatchesCurrentDecision(input, action) ||
    !payload ||
    action.type !== "trigger_ability" ||
    run?.phase !== "movement" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    !source?.known ||
    !source.definitionId ||
    source.controller !== "runner" ||
    source.rezzed !== true ||
    source.maintenance ||
    !target?.known ||
    target.definitionId !== payload?.targetIceDefinitionId ||
    mechanic?.kind !== "add_counters_to_fully_broken_passed_ice" ||
    payload?.runId !== run.runId ||
    payload.cardId !== source.instanceId ||
    payload.sourceDefinitionId !== source.definitionId ||
    payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    payload.cardImplementationAbilityKey !== mechanic.capabilityKey ||
    payload.cardImplementationAbilityId !==
      canonicalCapabilityId(source.definitionId, mechanic.capabilityKey) ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !== payload.cardImplementationAbilityId ||
    action.choiceRequirements?.length ||
    action.targetRequirements.length !== 0 ||
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).length !== 1 ||
    action.costs[0]!.credits !== mechanic.cost.amount ||
    payload.paymentAmount !== mechanic.cost.amount ||
    payload.addedCounterAmount !== mechanic.amount ||
    !Number.isSafeInteger(payload.iceStrengthBefore) ||
    !Number.isSafeInteger(payload.iceStrengthAfter)
  )
    return undefined;
  return {
    source,
    target,
    creditCost: mechanic.cost.amount,
    strengthReduction:
      Number(payload.iceStrengthBefore) - Number(payload.iceStrengthAfter),
  };
}
