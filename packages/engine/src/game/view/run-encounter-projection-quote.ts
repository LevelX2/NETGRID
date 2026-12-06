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
      a.kind === "on_play" &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  const server = state.corp.servers.find(
    (s) => s.id === action.payload?.serverId,
  );
  if (
    action.side !== "runner" ||
    action.type !== "play_event" ||
    state.run ||
    action.expiresAtStateVersion !== state.stateVersion ||
    !source ||
    source.controller !== "runner" ||
    source.owner !== "runner" ||
    action.payload?.cardId !== source.instanceId ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    !ability ||
    ability.kind !== "on_play" ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "make_run" ||
    ability.effects[0].encounterIceStrengthDelta !== delta ||
    !Number.isSafeInteger(delta) ||
    typeof delta !== "number" ||
    delta >= 0 ||
    !server
  )
    throw Error("run_encounter_projection_capability_unbound");
  const effect = {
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
