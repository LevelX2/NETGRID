import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { maxHandSize } from "../../ability-engine/effective-values";
import { definitionFor } from "../state/card-server-lookup";
import type { buildLegalAction } from "./action-builders";

function currentRepair(state: GameState, id: CardInstanceId) {
  const source = state.cardInstances[id];
  if (
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.runner.coreDamage < 1 ||
    !source?.faceup ||
    source.controller !== "runner" ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  const repair = engineCardByDefinitionId(source.definitionId)?.engine
    .runnerCoreDamageRepair;
  if (
    !repair ||
    state.runner.clicks < repair.cost.clicks ||
    state.runner.credits < repair.cost.credits
  )
    return;
  return {
    repair,
    definition: definitionFor(state, id),
    ability: canonicalCapabilityId(source.definitionId, repair.capabilityKey),
  };
}

export function runnerCoreDamageRepairActions(
  state: GameState,
  build: typeof buildLegalAction,
) {
  if (state.runner.coreDamage < 1) return [];
  return state.runner.rig.resources.flatMap((id) => {
    const bound = currentRepair(state, id);
    if (!bound) return [];
    return [
      build(
        state,
        "runner",
        "trigger_ability",
        `${bound.definition.title}: 1 Kernschaden entfernen`,
        id,
        [{ ...bound.repair.cost }],
        {
          cardId: id,
          sourceDefinitionId: bound.definition.id,
          runnerCoreDamageRepair: true,
          coreRepairBefore: state.runner.coreDamage,
          coreRepairAfter: state.runner.coreDamage - 1,
          coreRepairHandLimitAfter: maxHandSize(state, "runner") + 1,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: bound.repair.capabilityKey,
          cardImplementationAbilityId: bound.ability,
        },
        {
          abilityRef: {
            sourceCardInstanceId: id,
            sourceAbilityId: bound.ability,
          },
        },
      ),
    ];
  });
}
export function resolveRunnerCoreDamageRepair(
  state: GameState,
  action: LegalAction,
  spendClick: (state: GameState, side: "runner") => void,
  spend: (state: GameState, side: "runner", credits: number) => void,
) {
  const bound = currentRepair(state, action.source);
  const p = action.payload;
  if (
    !bound ||
    !p ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== bound.ability ||
    p.cardId !== action.source ||
    p.sourceDefinitionId !== bound.definition.id ||
    p.coreRepairBefore !== state.runner.coreDamage ||
    p.coreRepairAfter !== state.runner.coreDamage - 1 ||
    p.coreRepairHandLimitAfter !== maxHandSize(state, "runner") + 1 ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== bound.repair.cost.clicks ||
    action.costs[0].credits !== bound.repair.cost.credits
  )
    throw Error("runner_core_damage_repair_offer_unbound");
  spendClick(state, "runner");
  if (bound.repair.cost.credits)
    spend(state, "runner", bound.repair.cost.credits);
  state.runner.coreDamage -= 1;
  action.payload = {
    ...p,
    coreRepairCreditsPaid: bound.repair.cost.credits,
    coreRepairResolved: true,
  };
}
