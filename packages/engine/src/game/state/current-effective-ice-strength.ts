import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { relativeIceStrengthBonusFor } from "../../mechanics/relative-ice-strength";
import {
  definitionFor,
  mustInstance,
  scoredCorpAgendaIds,
} from "./card-server-lookup";
import { cardCounter } from "./turn-flags-counters";
import { applyIceCounterStrengthMinimum } from "../../ability-engine/installed-ice-counters";
import { runnerIceStrengthReductionsIgnored } from "../../ability-engine/encounter-ice-strength";
import { iceStrengthModifierBonusFor } from "../../ability-engine/ice-strength-modifiers";

export function currentEffectiveIceStrength(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const ice = mustInstance(state.cardInstances, iceId);
  const definition = definitionFor(state, iceId);
  if (definition.type !== "ice") throw Error("current_strength_target_not_ice");
  const serverId =
    ice.zone.side === "corp" && ice.zone.zone === "serverIce"
      ? ice.zone.serverId
      : undefined;
  let scored = 0;
  for (const id of scoredCorpAgendaIds(state)) {
    const agenda = cardImplementationForDefinitionId(
      definitionFor(state, id).id,
    )?.scoredAgenda;
    if (
      agenda?.kind === "choose_fort_ice_strength_bonus" &&
      serverId &&
      state.cardInstances[id]?.selectedServerId === serverId
    )
      scored += agenda.amount;
  }
  const base =
    ice.variableIceState?.family === "x_strength" &&
    typeof ice.variableIceState.strength === "number"
      ? ice.variableIceState.strength
      : (definition.strength ?? 0);
  const runBonus =
    state.run?.encounteredIceId === iceId
      ? Math.max(0, Math.floor(state.run.futureEncounterIceStrengthBonus ?? 0))
      : 0;
  const pattel = runnerIceStrengthReductionsIgnored(state, iceId)
    ? 0
    : cardCounter(state, iceId, "pattel");
  return applyIceCounterStrengthMinimum(
    state,
    iceId,
    base +
      ice.strengthModifier +
      scored +
      cardCounter(state, iceId, "mark") +
      iceStrengthModifierBonusFor(state, iceId) +
      relativeIceStrengthBonusFor(state, iceId) +
      runBonus -
      pattel,
  );
}
