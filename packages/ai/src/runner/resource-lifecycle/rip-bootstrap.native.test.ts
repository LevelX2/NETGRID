import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  bootstrapFixture,
  bootstrapId,
  corticalScrub,
  equivalentChuckLie,
} from "../../../../../tests/cards/bootstrap/fixture";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

it("pays the least printed discard value that removes the visible dangerous Black ICE", () => {
  const f = bootstrapFixture("bootstrap-native-ranked");
  for (const id of f.state.runner.grip.slice()) {
    if (id === f.hand.equal || id === f.hand.above) continue;
    removeFromAllZones(f.state, id);
    f.state.runner.stack.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  const seven = 227;
  const ten = 218;
  f.state.cardInstances[f.hand.equal]!.definitionId = seven;
  f.state.cardInstances[f.hand.above]!.definitionId = ten;
  addRunnerHandCard(
    f.state,
    "bootstrap-nonessential-copy-a",
    equivalentChuckLie,
  );
  addRunnerHandCard(
    f.state,
    "bootstrap-nonessential-copy-b",
    equivalentChuckLie,
  );
  f.state.cardInstances[f.ice.rezzed]!.definitionId = corticalScrub;
  f.state.cardInstances[f.ice.high]!.definitionId = 466;
  f.state.runner.clicks = 2;
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "bootstrap-native-deck",
      side: "runner",
      cards: [bootstrapId, equivalentChuckLie, seven, ten].map((cardId) => ({
        cardId,
        quantity: 1,
      })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const targetRef = f.state.cardInstances[f.ice.rezzed]!.publicInstallation;
  expect(targetRef).toBeDefined();
  expect(targetRef).not.toBe(f.ice.rezzed);
  const legal = input.legalActions;
  const chosen = legal.find((a) => a.actionId === decision.actionId)!;
  expect(chosen.payload).toMatchObject({
    targetCardId: targetRef,
    runnerRootTrashDiscardId: f.hand.equal,
    runnerRootTrashDiscardPrice: 7,
    runnerRootTrashThreshold: 7,
  });
  const native = getLegalActions(f.state, "runner").filter(
    (offer) => offer.actionId === chosen.actionId,
  );
  expect(native).toHaveLength(1);
  expect(native[0]).toMatchObject({
    source: chosen.source,
    costs: chosen.costs,
    payload: {
      targetCardId: f.ice.rezzed,
      runnerRootTrashDiscardId: chosen.payload?.runnerRootTrashDiscardId,
    },
  });
  const before = hashState(f.state);
  const oldId = chosen.actionId.slice(0, -targetRef!.length) + f.ice.rezzed;
  expect(oldId).not.toBe(chosen.actionId);
  const rejected = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: oldId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(f.state)).toBe(before);
  const compare = legal.find(
    (a) =>
      a.payload?.targetCardId === targetRef &&
      a.payload?.runnerRootTrashDiscardId === f.hand.above,
  )!;
  const alternative = legal.find(
    (a) =>
      a.actionId ===
      decision.decisionDebug?.actionAlternatives?.find(
        (a) => !a.selected && !a.excluded,
      )?.actionId,
  );
  expect(compare).toBeDefined();
  expect(compare.actionId).not.toBe(chosen.actionId);
  expect(alternative).toBeDefined();
  for (const a of [chosen, compare, alternative].filter(
    (a) => a !== undefined,
  )) {
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    const next = result.state;
    if (a.payload?.runnerDiscardForBlackIce) {
      const current = getLegalActions(f.state, "runner").filter(
        (offer) => offer.actionId === a.actionId,
      );
      expect(current).toHaveLength(1);
      const target = String(current[0]!.payload!.targetCardId);
      expect(a.payload?.targetCardId).toBe(f.state.cardInstances[target]!.publicInstallation);
      expect(next.corp.archives).toContain(target);
      expect(next.runner.heap).toContain(a.payload?.runnerRootTrashDiscardId);
    }
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  }
  expect(
    input.legalActions.every((a) => a.payload?.targetCardId !== f.ice.hidden),
  ).toBe(true);
  expect(
    input.playerView.servers.find((s) => s.id === "archives")?.ice[0]?.known,
  ).toBe(false);
  expect(chosen.payload?.runnerRootTrashTargetDefinitionId).toBe(corticalScrub);
});

it("keeps the last useful hand cards instead of discarding for speculative removal", () => {
  const f = bootstrapFixture("bootstrap-preserve-grip");
  removeFromAllZones(f.state, f.hand.below);
  f.state.runner.stack.unshift(f.hand.below);
  Object.assign(f.state.cardInstances[f.hand.below]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "stack" },
  });
  f.state.runner.clicks = 1;
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "bootstrap-native-thin-hand",
      side: "runner",
      cards: [1267, 1262, 1200].map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const offered = getLegalActions(f.state, "runner");
  expect(offered.find((a) => a.actionId === result.actionId)?.type).toBe(
    "draw_card",
  );
  const keep = apply(f.state, "runner", (a) => a.actionId === result.actionId);
  expect(keep.runner.grip).toHaveLength(3);
  const alternative = offered.find(
    (a) =>
      a.payload?.targetCardId === f.ice.rezzed &&
      a.payload?.runnerRootTrashDiscardId === f.hand.equal,
  )!;
  const removal = apply(
    f.state,
    "runner",
    (a) => a.actionId === alternative.actionId,
  );
  expect(removal.runner.grip).toHaveLength(1);
  expect(removal.corp.archives).toContain(f.ice.rezzed);
  for (const next of [keep, removal])
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
});
