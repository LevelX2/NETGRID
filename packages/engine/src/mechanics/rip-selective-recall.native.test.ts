import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  bufferCore,
  chooseRecallTarget,
  makeStackRecallFixture,
  playSelectiveRecall,
} from "../../../../tests/cards/negotiated-exchange/stack-recall-fixture";

it("requires a tag and charges eight, then searches privately, trashes both rig copies and shuffles the remaining stack", () => {
  const absent = makeStackRecallFixture({ tagged: false });
  expect(
    getLegalActions(absent.state, "corp").some(
      (a) => a.source === absent.source,
    ),
  ).toBe(false);
  const f = makeStackRecallFixture();
  const picked = playSelectiveRecall(f.state, f.source);
  expect(picked.corp.credits).toBe(8);
  expect(picked.corp.badPublicity).toBe(3);
  expect(
    picked.pendingChoice?.options.find((o) => o.value === bufferCore)?.metadata,
  ).toMatchObject({ amount: 2, secondaryAmount: 2 });
  expect(getPlayerView(picked, "runner").pendingChoice).toBeUndefined();
  const preview = getPlayerView(picked, "runner").publicEvents.at(-1)!;
  expect(JSON.stringify(preview)).not.toContain(f.stackCopies[0]!);
  for (const id of f.stackCopies) expect(JSON.stringify(preview)).not.toContain(id);
  expect(picked.runner.stack).toEqual(f.state.runner.stack);
  expect(
    JSON.stringify(getPlayerView(picked, "runner").publicEvents.at(-1)),
  ).not.toContain("recall:");
  const removed = chooseRecallTarget(picked, bufferCore);
  for (const id of [...f.installed, ...f.stackCopies]) {
    expect(removed.runner.heap).toContain(id);
    expect(removed.cardInstances[id]!.faceup).toBe(true);
  }
  expect(removed.runner.grip).toContain(f.grip);
  expect(removed.runner.stack.slice().sort()).toEqual(
    picked.runner.stack.filter((id) => !f.stackCopies.includes(id)).sort(),
  );
  expect(removed.randomCounter).toBeGreaterThan(picked.randomCounter);
  expect(removed.randomDrawRecords.at(-1)?.purpose[0]).toBe(70);
  expect(
    getPlayerView(removed, "runner").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "runner_stack_recall",
      amount: 2,
      runnerRecallInstalledTrashed: 2,
      runnerRecallInstalledNotTrashed: 0,
    }),
  );
  expect(validateGameState(removed).ok).toBe(true);
  expect(
    replayEvents(f.state, removed.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(removed));
});

it("settles real installed trash prevention before moving stack copies; saved hardware is not counted as trashed", () => {
  const f = makeStackRecallFixture({ protection: true });
  const search = playSelectiveRecall(f.state, f.source);
  const trash = chooseRecallTarget(search, bufferCore);
  expect(trash.pendingChoice?.side).toBe("runner");
  expect(trash.runner.stack).toEqual(search.runner.stack);
  const spendShield = trash.pendingChoice!.options.find((o) =>
    o.label.includes("Umbrella Policy"),
  )!;
  const target = applyChoice(trash, "runner", spendShield.id);
  const result = applyChoice(target, "runner", f.installed[0]!);
  expect(result.runner.rig.hardware).toContain(f.installed[0]);
  expect(result.runner.heap).toEqual(
    expect.arrayContaining([f.shield, f.installed[1], ...f.stackCopies]),
  );
  expect(result.runner.grip).toContain(f.grip);
  expect(
    getPlayerView(result, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "runner_stack_recall",
      amount: 2,
      runnerRecallInstalledTrashed: 1,
      runnerRecallInstalledNotTrashed: 1,
    }),
  );
  expect(
    replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
});

it("loses at seven bad publicity before disclosing or modifying any private stack data", () => {
  const f = makeStackRecallFixture({ publicity: 4 });
  const result = playSelectiveRecall(f.state, f.source);
  expect(result.corp.badPublicity).toBe(7);
  expect(result.winner).toBe("runner");
  expect(result.gameEndReason).toBe("bad_publicity_7");
  expect(result.pendingChoice).toBeUndefined();
  expect(result.runner.stack).toEqual(f.state.runner.stack);
  expect(result.runner.rig.hardware).toEqual(f.state.runner.rig.hardware);
});
