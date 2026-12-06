import { canonicalCapabilityId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { continuingPostBreakDerezProfile } from "../run-analysis/post-break-derez-profile";
import { currentPostPassDerezQuote } from "./post-pass-derez-quote";
import { actionMatchesCurrentDecision } from "./current-legal-action";

/** Exact current Engine offer and price, without a strategic recommendation. */
export function currentContinuingPostPassDerezFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const run = input.playerView.run;
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source,
  );
  const mechanic = continuingPostBreakDerezProfile(source?.definitionId);
  const target = input.playerView.servers
    .find((server) => server.id === run?.attackedServerId)
    ?.ice.find((card) => card.instanceId === action.payload?.targetIceId);
  if (
    input.side !== "runner" ||
    !input.legalActions.includes(action) ||
    !actionMatchesCurrentDecision(input, action) ||
    !action.payload ||
    action.type !== "trigger_ability" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    run?.phase !== "movement" ||
    !source?.known ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.rezzed !== true ||
    source.maintenance ||
    !source.definitionId ||
    !mechanic ||
    !target?.known ||
    !target.rezzed ||
    target.definitionId !== action.payload?.targetIceDefinitionId ||
    action.payload.sourceDefinitionId !== source.definitionId ||
    action.payload.cardId !== source.instanceId ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload.cardImplementationAbilityKey !== mechanic.capabilityKey ||
    action.payload.cardImplementationAbilityId !==
      canonicalCapabilityId(source.definitionId, mechanic.capabilityKey) ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      action.payload.cardImplementationAbilityId ||
    action.targetRequirements.length !== 0 ||
    action.choiceRequirements?.length ||
    (mechanic.cost.kind === "credit"
      ? action.costs.length !== 2 ||
        Object.keys(action.costs[0]!).some((key) => key !== "credits") ||
        action.costs[0]!.credits !== mechanic.cost.amount ||
        Object.keys(action.costs[1]!).length !== 1 ||
        action.costs[1]!.maintenanceSourceCardId !== source.instanceId ||
        action.payload.paymentAmount !== mechanic.cost.amount
      : action.costs.length !== 0 ||
        action.payload.cardImplementationTrashSourceCost !== true)
  )
    return undefined;
  const quote = currentPostPassDerezQuote(input, action);
  if (!quote || quote.context !== "current_post_pass") return;
  return {
    source,
    target,
    quote,
    creditCost: mechanic.cost.kind === "credit" ? mechanic.cost.amount : 0,
    sourceTrashed: mechanic.cost.kind === "trash_source",
  };
}
