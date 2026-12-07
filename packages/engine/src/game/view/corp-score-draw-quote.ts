import type { GameState, LegalAction } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { maxHandSize } from "../../ability-engine/effective-values";
import {
  projectLegalActionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { corpDrawCountFacts } from "./corp-draw-count-facts";

/** Share the real score/checkpoint transition and the ordinary draw-count owner. */
export function visibleCorpScoreDrawQuote(
  state: GameState,
  action: LegalAction,
): LegalAction["corpScoreDrawQuote"] {
  if (action.side !== "corp" || action.type !== "score_agenda") return;
  const source = state.cardInstances[action.source];
  if (!source) throw Error("corp_score_draw_source_unbound");
  const profile = engineCardByDefinitionId(source.definitionId)?.engine
    .scoredAgenda;
  if (profile?.kind !== "optional_draw_on_score") return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    assumption: "after_current_score_before_draw" as const,
  };
  const after = projectLegalActionForQuote(state, action);
  if (after.winner)
    return { ...binding, complete: false, reason: "terminal_score" };
  if (installationQuotePrivateBoundaryCrossed(state, after, source.instanceId))
    return { ...binding, complete: false, reason: "information_boundary" };
  const choice = after.pendingChoice;
  if (
    !choice ||
    choice.sourceCardInstanceId !== source.instanceId ||
    !choice.source.startsWith(
      `scored_agenda.score_draw:${source.instanceId}:`,
    ) ||
    choice.options.length !== profile.maximum + 1 ||
    after.pendingCorpCreditGainReplacement ||
    after.eventModificationWindow
  )
    return { ...binding, complete: false, reason: "score_response_required" };
  return {
    ...binding,
    complete: true,
    maximum: profile.maximum,
    handCount: after.corp.hq.length,
    handLimit: maxHandSize(after, "corp"),
    rdCount: after.corp.rd.length,
    options: choice.options.map((option, amount) => {
      if (
        option.value !== amount ||
        option.id !== `draw_${amount}` ||
        option.metadata?.amount !== amount
      )
        throw Error("corp_score_draw_options_unbound");
      return corpDrawCountFacts(after, amount);
    }),
  };
}
