import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  tokyoChibaFixture,
  tokyoChibaId,
  tokyoDrawOffer,
} from "../../../../../tests/cards/tokyo-chiba/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `${state.matchId}:tokyo:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: "tokyo-native-cards",
      side: "runner",
      cards: [tokyoChibaId, 309, 351, 227, 386].map((cardId) => ({
        cardId,
        quantity: 1,
      })),
    },
  });
  const picked = chooseAiAction(input);
  expect(picked).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === picked.actionId,
  )!;
  expect(action).toBeDefined();
  return {
    action,
    options: picked.selectedChoices,
    ranked: picked.decisionDebug?.actionAlternatives,
  };
}
function play(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const out = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `tokyo:${s.stateVersion}:${a.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function replay(s: GameState, out: GameState) {
  expect(
    replayEvents(s, out.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(out));
}
it("takes the native three-card draw from an empty Grip and compares the strongest ranked alternative", () => {
  const f = tokyoChibaFixture({ seed: "tokyo-native", stackSize: 4 });
  f.state.runner.tags = 0;
  for (const id of f.state.runner.grip.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  const winner = decide(f.state);
  expect(tokyoDrawOffer(f.source)(winner.action)).toBe(true);
  const actual = play(f.state, winner.action, winner.options);
  expect(actual.runner.grip).toHaveLength(3);
  expect(actual.runner.stack).toHaveLength(1);
  expect(actual.pendingChoice).toBeUndefined();
  const bestOther = winner.ranked?.find(
    (row) => !row.selected && !row.excluded,
  );
  expect(bestOther).toBeDefined();
  const other = getLegalActions(f.state, "runner").find(
    (o) => o.actionId === bestOther?.actionId,
  )!;
  expect(other.type).toBe("gain_credit");
  const alternative = play(f.state, other);
  expect(alternative.runner.credits).toBe(f.state.runner.credits + 1);
  expect(alternative.runner.grip).toHaveLength(0);
  replay(f.state, actual);
  replay(f.state, alternative);
});
it("avoids the ineffective activation when the Stack has no cards", () => {
  const f = tokyoChibaFixture({ seed: "tokyo-native-no-stack", stackSize: 0 });
  f.state.runner.tags = 0;
  const pick = decide(f.state);
  expect(tokyoDrawOffer(f.source)(pick.action)).toBe(false);
  const after = play(f.state, pick.action, pick.options);
  expect(after.runner.stack).toHaveLength(0);
  replay(f.state, after);
});

it("natively installs the draw engine from Grip when a longer Stack makes setup worthwhile", () => {
  const f = tokyoChibaFixture({
    seed: "tokyo-native-install-2",
    stackSize: 4,
    installed: false,
    credits: 9,
  });
  const initial = f.state;
  initial.runner.tags = 0;
  removeFromAllZones(initial, f.earlier);
  initial.runner.heap.push(f.earlier);
  Object.assign(initial.cardInstances[f.earlier]!, {
    faceup: true,
    zone: { side: "runner", zone: "heap" },
  });
  for (let j = 0; j < 20; j++) {
    const id = `extra-${j}`;
    addRunnerHandCard(initial, id, j % 2 ? 309 : 351);
    removeFromAllZones(initial, id);
    initial.runner.stack.push(id);
    Object.assign(initial.cardInstances[id]!, {
      faceup: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  for (const id of initial.corp.servers
    .filter((s) => s.id === "r1")
    .flatMap((s) => s.root)) {
    removeFromAllZones(initial, id);
    initial.corp.archives.push(id);
    Object.assign(initial.cardInstances[id]!, {
      faceup: true,
      zone: { side: "corp", zone: "archives" },
    });
  }
  for (const id of initial.runner.grip
    .filter((id) => id !== f.source)
    .slice(2)) {
    removeFromAllZones(initial, id);
    initial.runner.heap.push(id);
    Object.assign(initial.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  let state = initial;
  for (
    let step = 0;
    step < 4 && !state.runner.rig.resources.includes(f.source);
    step++
  ) {
    const decision = decide(state);
    const install =
      decision.action.type === "install_card" &&
      decision.action.source === f.source;
    const before = state;
    state = play(before, decision.action, decision.options);
    if (install) {
      expect(state.runner.credits).toBe(before.runner.credits - 4);
      expect(
        getLegalActions(state, "runner").some(tokyoDrawOffer(f.source)),
      ).toBe(true);
    }
  }
  expect(state.runner.rig.resources).toContain(f.source);
  expect(state.runner.grip).not.toContain(f.source);
  replay(initial, state);
});
