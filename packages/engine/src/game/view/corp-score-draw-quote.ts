import {
  readChoiceBindings,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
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
  runnerOffers: (state: GameState) => readonly LegalAction[],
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
    assumption: "after_current_score_before_draw" as NonNullable<
      LegalAction["corpScoreDrawQuote"]
    >["assumption"],
  };
  let after = projectLegalActionForQuote(state, action);
  const response = after.pendingChoice;
  if (
    response?.source === "scored_agenda.runner_bonus_response" &&
    response.side === "runner" &&
    response.sourceCardInstanceId === source.instanceId &&
    response.scoredAgendaRunnerResponse?.agendaBefore.instanceId ===
      source.instanceId
  ) {
    // Passing is always public. Never quote whether the Runner has an
    // interrupt, and never predict which option the Runner will submit.
    const passAction = runnerOffers(after).find(
      (offer) =>
        offer.type === "resolve_choice" &&
        offer.choiceRequirements?.[0]?.choiceId === response.choiceId &&
        offer.choiceRequirements[0].optionIds.includes("pass"),
    );
    if (!passAction)
      return { ...binding, complete: false, reason: "score_response_required" };
    after = projectLegalActionForQuote(after, passAction, {
      choiceId: response.choiceId,
      selectedOptionIds: ["pass"],
    });
    binding.assumption = "after_runner_score_bonus_pass_before_draw";
  }
  if (after.winner)
    return { ...binding, complete: false, reason: "terminal_score" };
  if (installationQuotePrivateBoundaryCrossed(state, after, source.instanceId))
    return { ...binding, complete: false, reason: "information_boundary" };
  const choice = after.pendingChoice;
  if (
    !choice ||
    choice.sourceCardInstanceId !== source.instanceId ||
    readChoiceBindings(choice.source, "scored_agenda.score_draw")
      ?.sourceCardId !== source.instanceId ||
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
