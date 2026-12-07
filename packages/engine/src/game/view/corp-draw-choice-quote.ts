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
  if (
    choice.side !== "corp" ||
    !choice.source.startsWith("scored_agenda.draw_or_install:") ||
    option.id !== "draw"
  )
    return;
  const id = choice.sourceCardInstanceId,
    source = id ? state.cardInstances[id] : undefined,
    profile = source
      ? cardImplementationForDefinitionId(source.definitionId)?.scoredAgenda
      : undefined;
  if (
    !id ||
    !source ||
    !state.corp.scoreArea.includes(id) ||
    choice.sourceCardDefinitionId !== source.definitionId ||
    choice.source !== `scored_agenda.draw_or_install:${id}` ||
    profile?.kind !== "score_draw_or_install_hq_non_agenda" ||
    option.value !== "draw" ||
    option.metadata?.amount !== profile.drawCount
  )
    throw Error("corp_draw_choice_source_unbound");
  return {
    schemaVersion: 1,
    choiceId: choice.choiceId,
    optionId: option.id,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: id,
    sourceDefinitionId: source.definitionId,
    ...corpDrawCountFacts(state, profile.drawCount),
  };
}
