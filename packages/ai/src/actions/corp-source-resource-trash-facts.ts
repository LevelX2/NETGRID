import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  isCardDefinitionId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

function fail(action: LegalAction): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition:
      "Bind the current Corp source-trash capability, its installed public Runner resource, and the actual offered payment.",
  });
}

/** A canonical source ability, not a bypass of the ordinary tagged-trash rule. */
export function corpSourceResourceTrashProfile(action: LegalAction) {
  const definitionId = action.payload?.sourceDefinitionId;
  if (!isCardDefinitionId(definitionId)) return;
  const card = planningCardByDefinitionId(definitionId);
  const rule = card?.engine.corpTrashInstalledRunnerSource;
  if (!rule) return;
  const capabilityId = canonicalCapabilityId(definitionId, rule.capabilityKey);
  if (
    action.abilityRef?.sourceAbilityId !== capabilityId &&
    action.payload?.cardImplementationAbilityId !== capabilityId
  )
    return;
  if (
    card?.side !== "runner" ||
    card.cardType !== "resource" ||
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    action.timingPoint !== "corp_action.main" ||
    rule.kind !== "corp_trash_installed_runner_resource" ||
    rule.timing !== "corp_main" ||
    rule.target !== "source" ||
    rule.visibility !== "public" ||
    typeof rule.trashCannotBePrevented !== "boolean" ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceAbilityId !== capabilityId ||
    action.payload?.cardId !== action.source ||
    action.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload?.cardImplementationAbilityKey !== rule.capabilityKey ||
    action.payload?.cardImplementationAbilityId !== capabilityId ||
    action.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "clicks" && key !== "credits"),
    ) ||
    action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) !==
      rule.cost.clicks ||
    action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0) !==
      rule.cost.credits
  )
    return fail(action);
  return { definitionId, rule };
}

export function currentCorpSourceResourceTrash(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const profile = corpSourceResourceTrashProfile(action);
  if (!profile) return;
  const target = input.playerView.opponent.rig?.find(
    (card) => card.instanceId === action.source,
  );
  if (
    !actionMatchesCurrentDecision(input, action) ||
    input.side !== "corp" ||
    !target?.known ||
    target.definitionId !== profile.definitionId ||
    target.type !== "resource" ||
    target.controller !== "runner"
  )
    return fail(action);
  return { ...profile, target };
}
