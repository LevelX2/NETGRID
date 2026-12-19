import type { LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  validCorpDrawCountFacts,
  copyCorpDrawCountFacts,
} from "./corp-installed-draw-quote";
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
export function validateCorpScoreDrawQuote(action: LegalAction) {
  const q = action.corpScoreDrawQuote;
  if (q === undefined) return;
  const profile =
    q && planningCardByDefinitionId(q.sourceDefinitionId)?.engine.scoredAgenda;
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "corp" ||
    action.type !== "score_agenda" ||
    !count(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.actionId !== action.actionId ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    profile?.kind !== "optional_draw_on_score" ||
    (q.assumption !== "after_current_score_before_draw" &&
      q.assumption !== "after_runner_score_bonus_pass_before_draw") ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "score_response_required",
          "information_boundary",
          "terminal_score",
        ].includes(q.reason) ||
        ["maximum", "options", "rdCount", "handCount", "handLimit"].some(
          (k) => k in q,
        ))) ||
    (q.complete &&
      (!count(q.maximum) ||
        q.maximum !== profile.maximum ||
        ![q.handCount, q.handLimit, q.rdCount].every(count) ||
        !Array.isArray(q.options) ||
        q.options.length !== q.maximum + 1 ||
        q.options.some(
          (o, amount) =>
            !o || o.baseDrawCount !== amount || !validCorpDrawCountFacts(o),
        )))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the exact native score preparation and every optional draw amount with its full mandatory horizon.",
    });
  const binding = {
    schemaVersion: 1 as const,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    assumption: q.assumption,
  };
  return q.complete
    ? {
        ...binding,
        complete: true as const,
        maximum: q.maximum,
        handCount: q.handCount,
        handLimit: q.handLimit,
        rdCount: q.rdCount,
        options: q.options.map(copyCorpDrawCountFacts),
      }
    : { ...binding, complete: false as const, reason: q.reason };
}
