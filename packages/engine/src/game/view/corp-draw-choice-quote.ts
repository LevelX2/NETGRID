import { isChoiceSourceOf, bindChoiceSource } from "@netgrid/shared";
import { boundPrintedDrawAmount } from "../run/printed-die-reward";
import type {
  ChoiceOption,
  ChoiceRequest,
  CorpDrawChoiceQuote,
  GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { corpDrawCountFacts } from "./corp-draw-count-facts";

export function corpDrawChoiceQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
): CorpDrawChoiceQuote | undefined {
  if (isChoiceSourceOf(choice.source, "printed_subroutine.optional_draw")) {
    const maximum = boundPrintedDrawAmount(state);
    const amount = option.value;
    if (
      choice !== state.pendingChoice ||
      choice.side !== "corp" ||
      (amount !== 0 && amount !== maximum) ||
      option.id !== `draw_${amount}` ||
      option.metadata?.amount !== amount
    )
      throw Error("printed_draw_quote_binding_invalid");
    return {
      schemaVersion: 1,
      choiceId: choice.choiceId,
      optionId: option.id,
      stateVersion: state.stateVersion,
      sourceCardInstanceId: choice.sourceCardInstanceId!,
      sourceDefinitionId: choice.sourceCardDefinitionId!,
      ...corpDrawCountFacts(state, amount),
    };
  }
  const optional = isChoiceSourceOf(choice.source, "scored_agenda.score_draw");
  const build = isChoiceSourceOf(
    choice.source,
    "scored_agenda.draw_or_install",
  );
  if (
    choice.side !== "corp" ||
    (!optional && !build) ||
    (build && option.id !== "draw")
  )
    return;
  const id = choice.sourceCardInstanceId;
  if (!id) throw Error("corp_draw_choice_source_unbound");
  const source = state.cardInstances[id],
    profile = source
      ? cardImplementationForDefinitionId(source.definitionId)?.scoredAgenda
      : undefined;
  const amount = optional
    ? option.value
    : profile?.kind === "score_draw_or_install_hq_non_agenda"
      ? profile.drawCount
      : undefined;
  const bound = optional
    ? profile?.kind === "optional_draw_on_score" &&
      typeof amount === "number" &&
      Number.isSafeInteger(amount) &&
      amount >= 0 &&
      amount <= profile.maximum &&
      choice.source ===
        bindChoiceSource("scored_agenda.score_draw", {
          sourceCardId: id,
          stateVersion: choice.stateVersion,
        }) &&
      option.id === `draw_${amount}`
    : profile?.kind === "score_draw_or_install_hq_non_agenda" &&
      choice.source ===
        bindChoiceSource("scored_agenda.draw_or_install", {
          sourceCardId: id,
        }) &&
      option.value === "draw";
  if (
    !source ||
    !state.corp.scoreArea.includes(id) ||
    choice.sourceCardDefinitionId !== source.definitionId ||
    !bound ||
    typeof amount !== "number" ||
    option.metadata?.amount !== amount
  )
    throw Error("corp_draw_choice_source_unbound");
  return {
    schemaVersion: 1,
    choiceId: choice.choiceId,
    optionId: option.id,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: id,
    sourceDefinitionId: source.definitionId,
    ...corpDrawCountFacts(state, amount),
  };
}
