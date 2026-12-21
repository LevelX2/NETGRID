import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  hardwiredFixture,
  hardwiredId,
  mramId,
  rdInterfaceId,
  stimulatorId,
  sunburstId,
  zeroCyberneticsId,
} from "../../../../../tests/cards/hardwired/fixture";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function prepare(s: GameState, ids: string[]) {
  for (const id of s.runner.grip.slice()) {
    if (ids.includes(id)) continue;
    removeFromAllZones(s, id);
    s.runner.stack.push(id);
    Object.assign(s.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
}
function choose(s: GameState) {
  const ai = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "hardwired-native",
      side: "runner",
      cards: [
        hardwiredId,
        mramId,
        rdInterfaceId,
        stimulatorId,
        sunburstId,
        zeroCyberneticsId,
        227,
        218,
      ].map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const d = chooseAiAction(ai);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { d, legal: getLegalActions(s, "runner") };
}
function replay(initial: GameState, after: GameState) {
  expect(
    replayEvents(initial, after.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("chooses paid repair with an acutely restricted hand and compares the strongest exact alternative", () => {
  const f = hardwiredFixture("hardwired-native-heal", { grip: false, core: 4 });
  const grip = [
    "hardwired-retain-a",
    "hardwired-retain-b",
    "hardwired-retain-c",
  ];
  for (const [i, id] of grip.entries())
    addRunnerHandCard(f.state, id, [227, 218, 1189][i]!);
  prepare(f.state, grip);
  f.state.runner.clicks = 1;
  const { d, legal } = choose(f.state);
  const offered = legal.find((a) => a.actionId === d.actionId)!;
  expect(offered.payload?.runnerCoreDamageRepair).toBe(true);
  const after = apply(f.state, "runner", (a) => a.actionId === d.actionId);
  expect(after.runner.coreDamage).toBe(3);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.grip).toEqual(f.state.runner.grip);
  expect(getPlayerView(after, "runner").own.maxHandSize).toBe(2);
  const ranked = d.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  expect(ranked).toBeDefined();
  const alternative = apply(
    f.state,
    "runner",
    (a) => a.actionId === ranked?.actionId,
  );
  expect(alternative.runner.coreDamage).toBe(4);
  expect(alternative.runner.credits).toBeGreaterThan(0);
  replay(f.state, after);
  replay(f.state, alternative);
});

it("takes an exact free Cybernetics install when it adds more hand capacity without consuming the credit reserve", () => {
  const f = hardwiredFixture("hardwired-native-install", {
    grip: false,
    core: 3,
  });
  prepare(f.state, [f.hand.mram]);
  f.state.runner.clicks = 1;
  const { d, legal } = choose(f.state);
  const first = legal.find((a) => a.actionId === d.actionId)!;
  expect(first).toMatchObject({ type: "install_card", source: f.hand.mram });
  const after = apply(f.state, "runner", (a) => a.actionId === first.actionId);
  expect(after.runner.credits).toBe(6);
  expect(after.runner.rig.hardware).toContain(f.hand.mram);
  expect(getPlayerView(after, "runner").own.maxHandSize).toBe(5);
  const heal = apply(
    f.state,
    "runner",
    (a) => a.payload?.runnerCoreDamageRepair === true,
  );
  expect(getPlayerView(heal, "runner").own.maxHandSize).toBe(3);
  expect(heal.runner.credits).toBe(0);
  replay(f.state, after);
  replay(f.state, heal);
});
