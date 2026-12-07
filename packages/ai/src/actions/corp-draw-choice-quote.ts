import type { ChoiceOption, VisibleChoiceRequest } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { validCorpDrawCountFacts } from "./corp-installed-draw-quote";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function validateCorpDrawChoiceQuote(
  choice: Pick<
    VisibleChoiceRequest,
    | "choiceId"
    | "stateVersion"
    | "sourceCardInstanceId"
    | "sourceCardDefinitionId"
    | "side"
    | "source"
  >,
  option: Pick<ChoiceOption, "id" | "corpDrawChoiceQuote">,
) {
  const q = option.corpDrawChoiceQuote;
  if (q === undefined) return;
  const profile =
    q && planningCardByDefinitionId(q.sourceDefinitionId)?.engine.scoredAgenda;
  if (
    !q ||
    choice.side !== "corp" ||
    q.schemaVersion !== 1 ||
    typeof q.choiceId !== "string" ||
    !q.choiceId ||
    q.choiceId !== choice.choiceId ||
    q.optionId !== option.id ||
    option.id !== "draw" ||
    !Number.isSafeInteger(q.stateVersion) ||
    q.stateVersion < 0 ||
    typeof q.sourceCardInstanceId !== "string" ||
    !q.sourceCardInstanceId ||
    q.stateVersion !== choice.stateVersion ||
    q.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    q.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    choice.source !==
      `scored_agenda.draw_or_install:${q.sourceCardInstanceId}` ||
    profile?.kind !== "score_draw_or_install_hq_non_agenda" ||
    q.baseDrawCount !== profile.drawCount ||
    !validCorpDrawCountFacts(q)
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: choice.side,
      stateVersion: choice.stateVersion,
      timingPoint: "choice",
      legalActionTypes: ["resolve_choice"],
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current score-draw option, source, replacement counts and complete following mandatory horizon.",
    });
  return {
    schemaVersion: 1 as const,
    choiceId: q.choiceId,
    optionId: q.optionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    baseDrawCount: q.baseDrawCount,
    grossDrawCount: q.grossDrawCount,
    rdCardsReturnedAfterDrawCount: q.rdCardsReturnedAfterDrawCount,
    netRdConsumption: q.netRdConsumption,
    nextMandatoryBaseDrawCount: q.nextMandatoryBaseDrawCount,
    nextMandatoryGrossDrawCount: q.nextMandatoryGrossDrawCount,
    requiredRdCount: q.requiredRdCount,
  };
}
