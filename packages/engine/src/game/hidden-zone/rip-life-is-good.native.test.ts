import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  lifeIsGoodAction,
  lifeIsGoodFixture,
} from "../../../../../tests/cards/life-is-good/fixture";

it("shuffles the real stack before a non-selectable private top view; does not draw or rearrange", () => {
  const f = lifeIsGoodFixture();
  expect(f.state.runner.credits).toBe(6);
  expect(f.state.runner.clicks).toBe(3);
  const offer = lifeIsGoodAction(f.state, f.source, "stack")!;
  expect(offer.payload).toMatchObject({
    runnerPileShuffleTarget: "stack",
    runnerPileShufflePrivateTop: true,
  });
  expect(offer.costs).toEqual([{ clicks: 1 }]);
  const looked = apply(f.state, "runner", (a) => a.actionId === offer.actionId);
  expect(looked.runner.clicks).toBe(2);
  expect(looked.runner.credits).toBe(6);
  expect(looked.runner.stack).not.toEqual(f.state.runner.stack);
  expect(looked.runner.stack.slice().sort()).toEqual(
    f.state.runner.stack.slice().sort(),
  );
  expect(looked.runner.grip).toEqual(f.state.runner.grip);
  expect(looked.runner.heap).toEqual(f.state.runner.heap);
  expect(looked.randomCounter - f.state.randomCounter).toBe(
    f.state.runner.stack.length - 1,
  );
  const top = looked.runner.stack[0]!;
  const owner = getPlayerView(looked, "runner");
  const other = getPlayerView(looked, "corp");
  expect(owner.pendingChoice?.options).toHaveLength(2);
  expect(owner.pendingChoice?.options[0]).toMatchObject({
    selectable: false,
    card: { definitionId: looked.cardInstances[top]!.definitionId },
  });
  expect(
    buildMatchPlayerOffer(owner).pendingChoice?.options[0]?.card?.definitionId,
  ).toBe(looked.cardInstances[top]!.definitionId);
  expect(other.pendingChoice).toBeUndefined();
  expect(JSON.stringify(other)).not.toContain(top);
  const choice = looked.pendingChoice;
  const resolve = getLegalActions(looked, "runner").find(action => action.type === "resolve_choice");
  const privateCard = choice?.options.find(option => option.selectable === false);
  const done = choice?.options.find(option => option.id === "done");
  if (!choice || !resolve || !privateCard || !done) throw new Error("Missing private top prompt options");
  const pending = structuredClone(looked);
  const invalid = applyAction(looked, {
    matchId: looked.matchId,
    side: resolve.side,
    actionId: resolve.actionId,
    clientKnownStateVersion: looked.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [privateCard.id] },
  });
  expect(invalid).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
  expect(invalid.state).toEqual(pending);
  expect(looked).toEqual(pending);
  const finished = applyChoice(looked, "runner", done.id);
  expect(finished.runner.stack).toEqual(looked.runner.stack);
  expect(finished.runner.grip).toEqual(looked.runner.grip);
  expect(finished.randomCounter).toBe(looked.randomCounter);
  expect(
    getPlayerView(finished, "runner").publicEvents.at(-1)?.publicPayload
      ?.knownRunnerStackTopDefinitionId,
  ).toBe(looked.cardInstances[top]!.definitionId);
  expect(
    JSON.stringify(getPlayerView(finished, "corp").publicEvents.at(-1)),
  ).not.toContain("knownRunnerStackTopDefinitionId");
  expect(lifeIsGoodAction(finished, f.source, "stack")).toBeDefined();
  expect(validateGameState(finished)).toMatchObject({ ok: true });
  expect(
    replayEvents(f.before, finished.eventLog.slice(f.before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(finished) });
});

it("shuffles only the public discard order, rebinding Junkyard BBS to the actual new top", () => {
  const f = lifeIsGoodFixture();
  const installed = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.junkyard,
  );
  const oldRecovery = getLegalActions(installed, "runner").find(
    (a) => a.source === f.junkyard,
  )!;
  const old = oldRecovery.payload?.cardImplementationTopTrashTargetId;
  const shuffled = apply(
    installed,
    "runner",
    (a) =>
      a.actionId === lifeIsGoodAction(installed, f.source, "heap")?.actionId,
  );
  expect(shuffled.pendingChoice).toBeUndefined();
  expect(shuffled.runner.clicks).toBe(1);
  expect(shuffled.runner.stack).toEqual(installed.runner.stack);
  expect(shuffled.runner.grip).toEqual(installed.runner.grip);
  expect(shuffled.runner.heap.slice().sort()).toEqual(
    installed.runner.heap.slice().sort(),
  );
  expect(shuffled.randomCounter - installed.randomCounter).toBe(
    installed.runner.heap.length - 1,
  );
  for (const side of ["runner", "corp"] as const)
    expect(
      getPlayerView(shuffled, side).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({ runnerPileShuffled: "heap", runnerPileShuffleCount: 4 });
  const newRecovery = getLegalActions(shuffled, "runner").find(
    (a) => a.source === f.junkyard,
  )!;
  const current = newRecovery.payload?.cardImplementationTopTrashTargetId;
  expect(current).toBeDefined();
  expect(current).not.toBe(old);
  expect(
    applyAction(shuffled, {
      matchId: shuffled.matchId,
      side: "runner",
      actionId: oldRecovery.actionId,
      clientKnownStateVersion: installed.stateVersion,
      idempotencyKey: "stale-recovery",
    }).ok,
  ).toBe(false);
  const recovered = apply(
    shuffled,
    "runner",
    (a) => a.actionId === newRecovery.actionId,
  );
  expect(recovered.runner.grip).toContain(current);
  expect(recovered.runner.heap).not.toContain(current);
  expect(recovered.runner.credits).toBe(shuffled.runner.credits - 1);
  expect(
    replayEvents(
      installed,
      recovered.eventLog.slice(installed.eventLog.length),
    ),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(recovered) });
});

it.each([0, 1])(
  "spends exactly one click and does not consume RNG on a stack with %i card(s)",
  (length) => {
    const f = lifeIsGoodFixture();
    for (const cardId of f.state.runner.stack.splice(length)) {
      f.state.runner.heap.push(cardId);
      Object.assign(f.state.cardInstances[cardId]!, {
        zone: { side: "runner", zone: "heap" },
        faceup: true,
        rezzed: true,
      });
    }
    const before = f.state;
    const next = apply(
      before,
      "runner",
      (a) =>
        a.actionId === lifeIsGoodAction(before, f.source, "stack")?.actionId,
    );
    expect(next.runner.stack).toEqual(before.runner.stack);
    expect(next.runner.grip).toEqual(before.runner.grip);
    expect(next.runner.clicks).toBe(before.runner.clicks - 1);
    expect(next.randomCounter).toBe(before.randomCounter);
    if (length === 0) expect(next.pendingChoice).toBeUndefined();
    else expect(next.pendingChoice?.options).toHaveLength(2);
    const observed = next.eventLog.at(-1)?.publicPayload;
    expect(observed).toMatchObject({
      runnerPileShuffled: "stack",
      runnerPileShuffleCount: length,
      privateLookCount: length,
    });
    expect(
      replayEvents(before, next.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  },
);

it("an empty trash has no inspection prompt and consumes no random draw", () => {
  const f = lifeIsGoodFixture("life-is-good-empty-trash");
  for (const cardId of f.state.runner.heap.splice(0)) {
    f.state.runner.stack.push(cardId);
    Object.assign(f.state.cardInstances[cardId]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    });
  }
  const before = f.state;
  const next = apply(
    before,
    "runner",
    (a) => a.actionId === lifeIsGoodAction(before, f.source, "heap")?.actionId,
  );
  expect(next.runner.stack).toEqual(before.runner.stack);
  expect(next.runner.heap).toEqual([]);
  expect(next.runner.clicks).toBe(before.runner.clicks - 1);
  expect(next.randomCounter).toBe(before.randomCounter);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerPileShuffled: "heap",
    runnerPileShuffleCount: 0,
  });
  expect(
    replayEvents(before, next.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
});
