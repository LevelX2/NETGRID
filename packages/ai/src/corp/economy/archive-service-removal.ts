import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";

/** The native rule denies future Runner income from Corp trash. A current
 * removal quote establishes its cost, not the amount of future income denied. */
export function corpArchiveServiceRemovalUnpriced(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const view = input.playerView;
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    view.run ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "trigger_ability" ||
    action.source !== "game_rule" ||
    action.payload?.corpAbility !== "remove_archive_service_counter" ||
    action.payload?.serverId !== "archives" ||
    candidate.actionId !== action.actionId ||
    candidate.actionType !== action.type ||
    candidate.actorSide !== "corp" ||
    candidate.sourceKind !== "game_rule" ||
    candidate.stateVersion !== view.stateVersion ||
    candidate.semanticActionType !== "card_ability.trigger"
  )
    return false;

  const markers = view.archiveServiceMarkers;
  const source = action.payload.sourceDefinitionId;
  if (
    typeof markers !== "number" ||
    !Number.isSafeInteger(markers) ||
    markers <= 0 ||
    action.payload.archiveServiceMarkersBefore !== markers ||
    typeof source !== "number" ||
    !Number.isSafeInteger(source) ||
    (candidate.sourceDefinitionId !== undefined &&
      candidate.sourceDefinitionId !== source)
  )
    return false;

  const card = planningCardByDefinitionId(source);
  const rules =
    card?.side === "runner"
      ? (card.engine.abilities ?? []).flatMap((ability) =>
          ability.kind === "activated"
            ? ability.effects.flatMap((effect) =>
                effect.kind === "make_run" &&
                effect.target.kind === "central_server" &&
                effect.target.server === "archives" &&
                effect.successfulRunArchiveService
                  ? [effect.successfulRunArchiveService]
                  : [],
              )
            : [],
        )
      : [];
  const rule = rules.length === 1 ? rules[0] : undefined;
  const cost = action.costs[0];
  return (
    !!rule &&
    rule.runnerCreditsPerCorpTrash > 0 &&
    rule.corpRemovalClicks > 0 &&
    rule.corpRemovalCredits > 0 &&
    action.costs.length === 1 &&
    !!cost &&
    cost.clicks === rule.corpRemovalClicks &&
    cost.credits === rule.corpRemovalCredits &&
    cost.trashInstalledCardId === undefined &&
    cost.derezCardId === undefined &&
    cost.maintenanceSourceCardId === undefined &&
    cost.returnProgramToGripCardId === undefined &&
    action.targetRequirements.length === 0 &&
    !action.choiceRequirements?.length &&
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.clickCost === cost.clicks &&
    candidate.costProfile.creditCost === cost.credits &&
    view.own.clicks >= cost.clicks &&
    corpGeneralCredits(view.own) >= cost.credits
  );
}
