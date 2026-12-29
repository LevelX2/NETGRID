import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState } from "@netgrid/shared";
import { grantRunnerTagAvoidance } from "../game/damage/runner-tag-avoidance";

export { runnerTagAvoidanceRemaining } from "../game/damage/runner-tag-avoidance";

/** Synthetic pre-existing stock for tests of other mechanics. This uses the
 * real grant owner with a public discarded source; it is not a played-card
 * proof and changes neither hand, tags, clicks nor credits. */
export function grantRunnerTagAvoidanceForTest(state: GameState): void {
  const definitionId = 328;
  const ability = engineCardByDefinitionId(definitionId)?.engine.abilities?.find(
    (candidate) => candidate.effects.some((effect) => effect.kind === "avoid_next_tag"),
  );
  const effectIndex = ability?.effects.findIndex(
    (effect) => effect.kind === "avoid_next_tag",
  );
  if (!ability || effectIndex === undefined || effectIndex < 0)
    throw Error("Test tag-avoidance capability is missing");
  const sourceCardInstanceId = `fixture-tag-avoidance-${(state.runnerTagAvoidance?.lastGrantOrdinal ?? 0) + 1}`;
  if (state.cardInstances[sourceCardInstanceId])
    throw Error("Test tag-avoidance source already exists");
  state.cardInstances[sourceCardInstanceId] = {
    instanceId: sourceCardInstanceId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "heap" },
    faceup: true,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.heap.push(sourceCardInstanceId);
  grantRunnerTagAvoidance(state, 1, {
    sourceCardInstanceId,
    sourceDefinitionId: definitionId,
    sourceCapabilityKey: ability.capabilityKey,
    controller: "runner",
    effectIndex,
  });
}
