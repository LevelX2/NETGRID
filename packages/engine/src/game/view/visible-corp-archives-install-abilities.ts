import type { CardInstanceId, GameState, VisibleCard } from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { activatedAbilityLegalActionCosts } from "../../ability-engine/card-implementation-runtime-activated-costs";
import { definitionFor } from "../state/card-server-lookup";
import { visibleOwnCard } from "./card-view";

export function visibleOwnCorpScoredAgenda(
  state: GameState,
  id: CardInstanceId,
): VisibleCard {
  const card = visibleOwnCard(state, id);
  const definition = definitionFor(state, id);
  const instance = state.cardInstances[id];
  if (
    instance?.owner !== "corp" ||
    instance.controller !== "corp" ||
    definition.type !== "agenda" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "scoreArea" ||
    !state.corp.scoreArea.includes(id)
  )
    return card;
  const abilities = activatedAbilityBindingsForDefinition(definition).flatMap(
    ({ ability, sourceAbilityId }) =>
      ability.timing === "corp_main" &&
      ability.effects.some(
        (effect) => effect.kind === "install_corp_root_from_faceup_archives",
      )
        ? [
            {
              sourceAbilityId,
              costs: activatedAbilityLegalActionCosts(ability, id),
            },
          ]
        : [],
  );
  return abilities.length > 0
    ? { ...card, corpArchivesRootInstallAbilities: abilities }
    : card;
}
