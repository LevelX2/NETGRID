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
  const optional = choice.source.startsWith("scored_agenda.score_draw:");
  const build = choice.source.startsWith("scored_agenda.draw_or_install:");
  if (
    choice.side !== "corp" ||
    (!optional && !build) ||
    (build && option.id !== "draw")
  )
    return;
  const id = choice.sourceCardInstanceId,
    source = id ? state.cardInstances[id] : undefined,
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
        `scored_agenda.score_draw:${id}:${choice.stateVersion}` &&
      option.id === `draw_${amount}`
    : profile?.kind === "score_draw_or_install_hq_non_agenda" &&
      choice.source === `scored_agenda.draw_or_install:${id}` &&
      option.value === "draw";
  if (
    !id ||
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
