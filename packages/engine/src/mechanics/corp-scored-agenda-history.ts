import type { CardDefinition, GameState } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  isPublicRunnerInstalledModifier,
  type ActiveCardImplementationModifier,
} from "../ability-engine/card-implementation-modifiers";
import type { CardAgendaDifficultyModifierImplementation } from "../ability-engine/definition-types";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";

/**
 * Score-area membership is not score provenance. Only the canonical Corp score
 * transition sets the receipt; even if the scored card subsequently leaves play,
 * the physical instance retains it. No revealed, stolen or advanced cards count.
 */
export function corpHasScoredAgendaTitle(
  state: GameState,
  target: Pick<CardDefinition, "title">,
): boolean {
  return Object.values(state.cardInstances).some((instance) => {
    if (instance.scoredAtStateVersion === undefined) return false;
    const scored = CARD_DEFINITIONS_BY_ID[instance.definitionId];
    return scored?.type === "agenda" && scored.title === target.title;
  });
}

export function isCorpScoredTitleDifficultySource(
  state: GameState,
  {
    modifier,
    sourceCardInstanceId,
  }: ActiveCardImplementationModifier<CardAgendaDifficultyModifierImplementation>,
): boolean {
  const instance = state.cardInstances[sourceCardInstanceId];
  return (
    modifier.appliesTo.corpScoredSameTitle === true &&
    isPublicRunnerInstalledModifier(modifier) &&
    instance?.faceup === true &&
    instance.controller === "runner"
  );
}

/** Public sources only. A score can turn these on for this newly known title
 * without giving any information about cards still in HQ, R&D or forts. */
export function activeCorpScoredTitleDifficultySources(state: GameState) {
  return activeCardImplementationModifiersForRunnerInstalled(
    state,
    "agenda_difficulty",
  ).filter((source) => isCorpScoredTitleDifficultySource(state, source));
}
