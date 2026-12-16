import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Project the contribution through the same strength/minimum/protection owner as an actual encounter. */
export function bindRunEncounterProjectionQuote(
  state: GameState,
  action: LegalAction,
): void {
  const delta = action.payload?.cardImplementationRunEncounterIceStrengthDelta;
  if (delta === undefined) return;
  const source = state.cardInstances[action.source];
  const card = source && engineCardByDefinitionId(source.definitionId);
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind ===
        (action.type === "activated_card_ability" ? "activated" : "on_play") &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  const server = state.corp.servers.find(
    (s) => s.id === action.payload?.serverId,
  );
  if (
    action.side !== "runner" ||
    (action.type !== "play_event" &&
      action.type !== "activated_card_ability") ||
    state.run ||
    action.expiresAtStateVersion !== state.stateVersion ||
    !source ||
    source.controller !== "runner" ||
    source.owner !== "runner" ||
    action.payload?.cardId !== source.instanceId ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    !ability ||
    (ability.kind !== "on_play" && ability.kind !== "activated") ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "make_run" ||
    ability.effects[0].encounterIceStrengthDelta !== delta ||
    !Number.isSafeInteger(delta) ||
    typeof delta !== "number" ||
    delta === 0 ||
    (action.type === "play_event" && delta > 0) ||
    !server
  )
    throw Error("run_encounter_projection_capability_unbound");
  const protection = ability.effects[0].ignoreApSubroutinesAndNetCoreDamage;
  if (protection)
    action.payload = {
      ...action.payload,
      protectedRunEncounterStrengthIncrease: delta,
    };
  const effect = {
    ...(protection
      ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
      : {}),
    encounterIceStrengthDelta: delta,
    successfulRunSourceCardId: source.instanceId,
    successfulRunSourceDefinitionId: source.definitionId,
  };
  action.runEncounterProjectionQuote = {
    schemaVersion: 1,
    context: "current_board_before_run_start_effects",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceAbilityId: action.abilityRef!.sourceAbilityId,
    targetServerId: server.id,
    ...(protection
      ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
      : {}),
    encounterIceStrengthDelta: delta,
    ice: server.ice.flatMap((id) => {
      const visible = visibleCorpCard(state, id, "runner", "ice");
      if (!visible.known || !visible.rezzed) return [];
      const quote = visibleEffectiveIceRunQuote(
        state,
        id,
        visible,
        undefined,
        effect,
      );
      if (!quote) throw Error("run_encounter_projection_ice_quote_missing");
      return [{ ...visible, effectiveRunQuote: quote }];
    }),
  };
}
