import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { icebreakerStrengthModifier } from "../../ability-engine/icebreaker-strength-modifiers";
import { conditionalRigProjectionFixture } from "../../test-fixtures/conditional-rig-projection-fixture";
import {
  apply,
  putCorpIceOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";

function ordinaryRig(copies: number, withBreaker: boolean, addTarget: boolean) {
  const { state: initial, targetId } = conditionalRigProjectionFixture(
    1,
    copies,
    withBreaker,
  );
  const state = addTarget
    ? apply(
        initial,
        "runner",
        (a) => a.type === "install_card" && a.source === targetId,
      )
    : initial;
  // Controlled ordinary rezzed outer barrier; do not enter Sheet Pile's choice.
  const iceId = putCorpIceOnServer(state, "hq", 589);
  Object.assign(state.cardInstances[iceId]!, {
    faceup: true,
    rezzed: true,
    counters: { strain: 1 },
  });
  return { state, iceId };
}
function offers(state: GameState) {
  const before = hashState(state),
    random = state.randomCounter;
  const actions = getLegalActions(state, "runner");
  expect(getLegalActions(state, "runner")).toEqual(actions);
  expect(hashState(state)).toBe(before);
  expect(state.randomCounter).toBe(random);
  return actions;
}

it.each([
  [0, false, false, 0],
  [0, true, false, 1],
  [1, true, true, 3],
  [2, true, true, 4],
] as const)(
  "keeps the ordinary encounter strength and native action contract with %i sources, breaker %s, target %s (rig %i)",
  (copies, withBreaker, addTarget, rigSize) => {
    const original = ordinaryRig(copies, withBreaker, addTarget);
    const anchored = structuredClone(original.state);
    expect(anchored.runner.rig.programs).toHaveLength(rigSize);
    offers(anchored);
    let state = apply(
      anchored,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    for (
      let n = 0;
      n < 4 &&
      (state.run?.phase !== "encounter_ice" || state.activeSide !== "runner");
      n++
    ) {
      const side = state.activeSide;
      state = apply(
        state,
        side,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    }
    expect(state.run?.phase).toBe("encounter_ice");
    expect(state.activeSide).toBe("runner");
    const actual = offers(state);
    const sibling = structuredClone(state);
    sibling.cardInstances[original.iceId]!.counters = { strain: 0 };
    expect(sibling.stateVersion).toBe(state.stateVersion);
    expect(hashState(sibling)).not.toBe(hashState(state));
    offers(sibling);
    const activeBreakers = state.runner.rig.programs.filter(
      (id) =>
        state.cardInstances[id]!.definitionId === 710 ||
        state.cardInstances[id]!.definitionId === 711,
    );
    for (const id of activeBreakers) {
      expect(icebreakerStrengthModifier(state, id)).toBe(2 * copies);
      expect(icebreakerStrengthModifier(sibling, id)).toBe(0);
    }
    if (copies) {
      const inactive = structuredClone(state);
      const source = inactive.runner.rig.programs.find(
        (id) => inactive.cardInstances[id]!.definitionId === 713,
      )!;
      inactive.cardInstances[source]!.maintenance = true;
      for (const id of activeBreakers)
        expect(icebreakerStrengthModifier(inactive, id)).toBe(2 * (copies - 1));
      offers(inactive);
    }
    const pump = actual.find((a) => a.type === "pump_breaker");
    if (withBreaker) {
      expect(pump).toBeDefined();
      const id = pump!.source!;
      const binding = state.cardInstances[id]!.publicInstallation;
      const before = getPlayerView(state, "runner").own.rig!.find(
        (c) => c.instanceId === id,
      )!.strength!;
      const cash = state.runner.credits;
      state = apply(state, "runner", (a) => a.actionId === pump!.actionId);
      const result = state.eventLog.at(-1)!.publicPayload;
      const after = getPlayerView(state, "runner").own.rig!.find(
        (c) => c.instanceId === id,
      )!.strength;
      expect(after).toBe(before + Number(result.pumpStrengthAmount));
      expect(after).toBe(result.breakerStrengthAfter);
      expect(
        getPlayerView(state, "corp").opponent.rig!.find(
          (c) => c.instanceId === binding,
        )!.strength,
      ).toBe(after);
      expect(cash - state.runner.credits).toBe(result.pumpBreakerCreditCost);
      offers(state);
    } else expect(pump).toBeUndefined();
    for (let n = 0; n < 5 && state.run?.phase === "encounter_ice"; n++) {
      const side = state.activeSide;
      const next =
        getLegalActions(state, side).find((a) => a.type === "jack_out") ??
        getLegalActions(state, side).find((a) => a.type === "continue_run");
      if (!next) break;
      state = apply(state, side, (a) => a.actionId === next.actionId);
    }
    expect(state.run?.phase).not.toBe("encounter_ice");
    for (const id of activeBreakers)
      expect(icebreakerStrengthModifier(state, id)).toBe(0);
    const replay = replayEvents(
      anchored,
      state.eventLog.slice(anchored.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(hashState(replay.state)).toBe(hashState(state));
      expect(replay.state.randomCounter).toBe(state.randomCounter);
    }
  },
);
