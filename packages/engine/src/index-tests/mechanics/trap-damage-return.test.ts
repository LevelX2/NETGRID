import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  putCorpRootInRemote,
  putCorpCardOnTopOfRd,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  firstDamageRewardFixture,
  setGripCount,
} from "../../test-fixtures/first-damage-reward-fixture";

import { passRootRezWindowBeforeAccessIfOpen } from "../../test-fixtures/index-test-helpers";

function access(grip: number, box: boolean, tagAnswers = false) {
  const { state: initial } = firstDamageRewardFixture(1, {
    box,
    rdInterface: true,
    tagAnswers,
  });
  installRunnerHardwareForTest(initial, 351);
  if (tagAnswers) {
    installRunnerResourceForTest(initial, 373);
    installRunnerResourceForTest(initial, 678);
  }
  const second = putCorpCardOnTopOfRd(initial, 470);
  const trap = putCorpCardOnTopOfRd(initial, 557);
  setGripCount(initial, grip);
  const run = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  expect(run.run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    trap,
    second,
  ]);
  const payment = apply(run, "runner", (a) => a.type === "access_card");
  const paid = applyChoice(payment, "corp", "pay");
  expect(paid.corp.credits).toBe(initial.corp.credits - 4);
  return { initial, payment, paid, trap, second };
}

function checkReplay(initial: GameState, state: GameState) {
  expect(validateGameState(state).errors).toEqual([]);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
}

function checkEffects(initial: GameState, state: GameState, lethal: boolean) {
  for (const side of ["corp", "runner"] as const) {
    const effects = getPlayerView(state, side)
      .publicEvents.slice(initial.eventLog.length)
      .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.sourceDefinitionId === 557);
    expect(effects.map((e) => [e.kind, e.amount])).toEqual(
      lethal
        ? [["damage", 3]]
        : [
            ["damage", 3],
            ["add_tags", 1],
          ],
    );
    expect(effects[0]).toMatchObject({ cardsTrashed: lethal ? 2 : 3 });
  }
}

it.each([false, true])(
  "closes a lethal TRAP once, without a reward, tag or second access (prevention %s)",
  (box) => {
    const { initial, paid } = access(2, box);
    const state = box ? applyChoice(paid, "runner", "pass") : paid;
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
    expect(state.run).toBeUndefined();
    expect(state.runner.tags).toBe(0);
    expect(state.executionStack).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingFirstDamageRewards).toBeUndefined();
    checkEffects(initial, state, true);
    checkReplay(initial, state);
    if (box) checkReplay(paid, state);
  },
);

it.each([false, true])(
  "keeps R&D access order after a paid TRAP (prevention %s)",
  (box) => {
    const { initial, payment, paid, trap, second } = access(5, box);
    const waiting = box ? applyChoice(paid, "runner", "pass") : paid;
    expect(waiting.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(waiting.runner.tags).toBe(0);
    const after = applyChoice(waiting, "runner", "draw");
    expect(after.corp.credits).toBe(payment.corp.credits - 4);
    expect(after.runner.tags).toBe(1);
    expect(after.executionStack).toBeUndefined();
    expect(after.run?.accessedCardId).toBe(trap);
    checkEffects(initial, after, false);
    const next = apply(after, "runner", (a) => a.type === "decline_trash");
    expect(next.run?.breach?.currentIndex).toBe(1);
    expect(next.run?.breach?.queue[1]?.cardInstanceId).toBe(second);
    const last = apply(next, "runner", (a) => a.type === "access_card");
    expect(last.eventLog.at(-1)?.publicPayload.cardDefinitionId).toBe(470);
    expect(last.runner.tags).toBe(1);
    checkReplay(initial, last);
    checkReplay(waiting, last);
  },
);

it("declining TRAP leaves neither caller nor payment", () => {
  const { payment } = access(5, true);
  const declined = applyChoice(payment, "corp", "decline");
  expect(declined.executionStack).toBeUndefined();
  expect(declined.runner.grip).toEqual(payment.runner.grip);
  expect(declined.runner.tags).toBe(0);
  expect(declined.corp.credits).toBe(payment.corp.credits);
  expect(declined.randomDrawRecords).toEqual(payment.randomDrawRecords);
  checkReplay(payment, declined);
});

it.each(["run", "card", "position", "price", "event", "zone"])(
  "rejects a changed %s binding before a lethal answer",
  (part) => {
    const { paid, second } = access(2, true);
    const answer = getLegalActions(paid, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const frame = paid.executionStack![0]!;
    if (frame.kind !== "access_damage") throw Error("missing_caller");
    if (part === "run") frame.runId += 1;
    if (part === "card") frame.sourceCardId = second;
    if (part === "position") frame.nextStepIndex++;
    if (part === "price") frame.paidCredits++;
    if (part === "event") frame.damageId += ".stale";
    if (part === "zone") frame.accessZone = "installed";
    expect(validateGameState(paid).ok).toBe(false);
    const before = structuredClone(paid);
    const result = applyAction(paid, {
      matchId: paid.matchId,
      side: "runner",
      actionId: answer.actionId,
      clientKnownStateVersion: paid.stateVersion,
      selectedChoices: {
        choiceId: paid.pendingChoice!.choiceId,
        selectedOptionIds: ["pass"],
      },
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_TARGET" },
    });
    expect(paid).toEqual(before);
  },
);

it("keeps the TRAP source at tag avoidance after a declined draw", () => {
  const { paid } = access(5, false, true);
  const tags = applyChoice(paid, "runner", "decline");
  expect(tags.imminentEvent).toMatchObject({
    eventType: "add_tag",
    payload: { accessEffectSourceDefinitionId: 557, accessedFromZone: "rd" },
  });
  const fallGuy = tags.runner.rig.resources.find(
    (id) => tags.cardInstances[id]?.definitionId === 373,
  );
  expect(fallGuy).toBeDefined();
  const candidate = tags.eventModificationWindow?.candidates.find(
    (c) =>
      c.kind === "avoid" &&
      c.controller === "runner" &&
      c.sourceRef.kind === "card" &&
      c.sourceRef.instanceId === fallGuy,
  );
  expect(candidate).toBeDefined();
  const avoid = tags.pendingChoice!.options.find(
    (o) => o.id === candidate?.candidateId,
  );
  expect(avoid).toBeDefined();
  const avoided = applyChoice(tags, "runner", avoid!.id);
  expect(avoided.runner.tags).toBe(0);
  expect(avoided.pendingChoice).toBeUndefined();
  checkReplay(paid, avoided);
});

it("distinguishes receiving the TRAP tag and removing it from avoiding it", () => {
  const { initial, paid } = access(5, true, true);
  const reaction = applyChoice(paid, "runner", "pass");
  const tags = applyChoice(reaction, "runner", "draw");
  const removal = applyChoice(tags, "runner", "pass");
  expect(removal.runner.tags).toBe(1);
  const end = applyChoice(removal, "runner", "remove_1");
  expect(end.runner.tags).toBe(0);
  expect(end.eventLog.at(-1)?.publicPayload.runTagReceiptRemovalAccepted).toBe(
    true,
  );
  checkEffects(initial, end, false);
  checkReplay(initial, end);
});

it("rejects a swapped rezzed-only Virus Test Site packet before prevention", () => {
  const { state: initial } = firstDamageRewardFixture(1, {
    box: true,
    virus: true,
  });
  const card = putCorpRootInRemote(initial, 560);
  initial.cardInstances[card]!.advancementCounters = 3;
  const run = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  const pre = passRootRezWindowBeforeAccessIfOpen(run);
  const state = apply(pre, "runner", (a) => a.type === "access_card");
  const frame = state.executionStack?.[0];
  if (frame?.kind !== "access_damage") throw Error("missing_damage_packet");
  expect(frame.effectIndex).toBe(0);
  const answer = getLegalActions(state, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  frame.effectIndex = 1;
  expect(validateGameState(state).errors).toContain(
    "access_damage_step_invalid",
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: answer.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["pass"],
    },
  });
  expect(result.ok).toBe(false);
});

it("refuses an imported access frame without an answerable window", () => {
  const { paid } = access(5, false);
  delete paid.pendingChoice;
  expect(validateGameState(paid).errors).toContain(
    "Access damage requires a pending choice.",
  );
});
