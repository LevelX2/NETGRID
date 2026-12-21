import { filterIceStrengthIncrease } from "../../ability-engine/encounter-rolled-ice-subtype";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { scoredFortIceStrengthBonus } from "../../mechanics/scored-fort-ice-strength";
import { relativeIceStrengthBonusFor } from "../../mechanics/relative-ice-strength";
import { definitionFor, mustInstance } from "./card-server-lookup";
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
  const scored = scoredFortIceStrengthBonus(state, serverId);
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
      filterIceStrengthIncrease(state, iceId, ice.strengthModifier) +
      filterIceStrengthIncrease(state, iceId, scored) +
      filterIceStrengthIncrease(
        state,
        iceId,
        cardCounter(state, iceId, "mark"),
      ) +
      iceStrengthModifierBonusFor(state, iceId) +
      filterIceStrengthIncrease(
        state,
        iceId,
        relativeIceStrengthBonusFor(state, iceId),
      ) +
      filterIceStrengthIncrease(state, iceId, runBonus) -
      pattel,
  );
}
