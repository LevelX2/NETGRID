import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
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
  const legal = getLegalActions(f.state, "runner");
  const chosen = legal.find((a) => a.actionId === decision.actionId)!;
  expect(chosen.payload).toMatchObject({
    targetCardId: f.ice.rezzed,
    runnerRootTrashDiscardId: f.hand.equal,
    runnerRootTrashDiscardPrice: 7,
    runnerRootTrashThreshold: 7,
  });
  const compare = legal.find(
    (a) =>
      a.payload?.targetCardId === f.ice.rezzed &&
      a.payload?.runnerRootTrashDiscardId === f.hand.above,
  )!;
  const alternative = legal.find(
    (a) =>
      a.actionId ===
      decision.decisionDebug?.actionAlternatives?.find(
        (a) => !a.selected && !a.excluded,
      )?.actionId,
  );
  expect(alternative).toBeDefined();
  for (const a of [chosen, compare, alternative].filter(
    (a) => a !== undefined,
  )) {
    const next = apply(
      f.state,
      "runner",
      (entry) => entry.actionId === a.actionId,
    );
    if (a.payload?.runnerDiscardForBlackIce) {
      expect(next.corp.archives).toContain(a.payload?.targetCardId);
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
