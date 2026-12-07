import type { ChoiceOption, VisibleChoiceRequest } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  validCorpDrawCountFacts,
  copyCorpDrawCountFacts,
} from "./corp-installed-draw-quote";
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
  const bound =
    q &&
    (profile?.kind === "score_draw_or_install_hq_non_agenda"
      ? choice.source ===
          `scored_agenda.draw_or_install:${q.sourceCardInstanceId}` &&
        option.id === "draw" &&
        q.baseDrawCount === profile.drawCount
      : profile?.kind === "optional_draw_on_score" &&
        choice.source ===
          `scored_agenda.score_draw:${q.sourceCardInstanceId}:${choice.stateVersion}` &&
        option.id === `draw_${q.baseDrawCount}` &&
        q.baseDrawCount <= profile.maximum);
  if (
    !q ||
    choice.side !== "corp" ||
    q.schemaVersion !== 1 ||
    typeof q.choiceId !== "string" ||
    !q.choiceId ||
    q.choiceId !== choice.choiceId ||
    q.optionId !== option.id ||
    !Number.isSafeInteger(q.stateVersion) ||
    q.stateVersion < 0 ||
    typeof q.sourceCardInstanceId !== "string" ||
    !q.sourceCardInstanceId ||
    q.stateVersion !== choice.stateVersion ||
    q.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    q.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    !bound ||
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
    ...copyCorpDrawCountFacts(q),
  };
}
