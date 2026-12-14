import { maintenanceAllowsPostPassCounter } from "../run/fully-broken-pass-counters";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type {
  GameState,
  PlayerView,
  RunnerPostPassCounterPreparation,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { addInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

export function visibleRunnerPostPassCounterPreparations(
  state: GameState,
  servers: PlayerView["servers"],
): RunnerPostPassCounterPreparation[] {
  return state.runner.grip.flatMap((id): RunnerPostPassCounterPreparation[] => {
    const source = state.cardInstances[id]!;
    if (source.owner !== "runner" || source.controller !== "runner") return [];
    const rule = cardImplementationForDefinitionId(
      source.definitionId,
    )?.runnerUtilityLongtail;
    if (rule?.kind !== "add_counters_to_fully_broken_passed_ice") return [];
    if (
      !Number.isSafeInteger(rule.cost.amount) ||
      rule.cost.amount < 0 ||
      !Number.isSafeInteger(rule.amount) ||
      rule.amount <= 0
    )
      throw new Error("post_pass_counter_preparation_parameters_invalid");
    const ready =
      rule.limit !== "once_per_turn_per_definition_after_normal_maintenance" ||
      maintenanceAllowsPostPassCounter(state, source.definitionId);
    return [
      {
        sourceCardInstanceId: id,
        sourceDefinitionId: source.definitionId,
        capabilityKey: rule.capabilityKey,
        capabilityId: canonicalCapabilityId(
          source.definitionId,
          rule.capabilityKey,
        ),
        stateVersion: state.stateVersion,
        condition: "counter_placement_on_current_known_ice",
        price: rule.cost.amount,
        counterType: rule.counterType,
        amount: rule.amount,
        targets: !ready
          ? []
          : servers.flatMap((server) =>
              server.ice.flatMap((ice) => {
                if (
                  !ice.known ||
                  !ice.rezzed ||
                  !ice.effectiveRunQuote?.subroutines.length
                )
                  return [];
                const projected = cloneGameStateForAction(state);
                addInstalledIceCounters(
                  projected,
                  ice.instanceId,
                  rule.counterType,
                  rule.amount,
                );
                const after = visibleCorpCard(
                  projected,
                  ice.instanceId,
                  "runner",
                  "ice",
                );
                const effectiveRunQuote = visibleEffectiveIceRunQuote(
                  projected,
                  ice.instanceId,
                  after,
                );
                if (!effectiveRunQuote)
                  throw new Error(
                    "post_pass_counter_preparation_ice_quote_missing",
                  );
                return [
                  {
                    serverId: server.id,
                    targetIceId: ice.instanceId,
                    after: { ...after, effectiveRunQuote },
                  },
                ];
              }),
            ),
      },
    ];
  });
}
