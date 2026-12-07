import { expect, it } from "vitest";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  installRunnerResourceForTest,
  putCorpRootInRemote,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  offer,
  choice,
  replay,
  receiveTag,
  accessTag,
} from "../../../../../tests/maintenance-window/emergency-mandate/fixture";
import { getLegalActions, getPlayerView } from "../../index";

it("keeps an accessed agenda and its public damage source bound through prevention and stealing", () => {
  const before = fixture(1, true);
  const target = putCorpRootInRemote(before, 63);
  let state = accessTag(before);
  expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
  expect(state.pendingAddTagContinuation?.kind).toBe("access_effect");
  expect(state.run?.accessedCardId).toBe(target);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    expect(event.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({
        kind: "damage_pending",
        sourceDefinitionId: 724,
        amount: 2,
      }),
    );
  }
  state = choice(state, "pass");
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
  state = apply(
    state,
    offer(state, (a) => a.type === "steal_agenda"),
  );
  expect(state.runner.scoreArea).toContain(target);
  expect(state.run).toBeUndefined();
  replay(before, state);
});
it.each([499, 505])(
  "resolves native Corp tags from %s before the on-play continuation",
  (id) => {
    const before = fixture(1, true, false);
    before.runner.tags = 1;
    before.corp.credits = 10;
    moveCorpCardToHq(before, id);
    const state = apply(
      before,
      offer(
        before,
        (a) =>
          a.type === "play_operation" &&
          before.cardInstances[a.source]?.definitionId === id,
      ),
    );
    expect(state.runner.tags).toBe(id === 499 ? 3 : 2);
    expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
    expect(state.corp.credits).toBe(id === 499 ? 9 : 10);
    const after = choice(state, "pass");
    expect(after.corp.credits).toBe(id === 499 ? 9 : 11);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(after.runner.grip).toHaveLength(before.runner.grip.length - 2);
    replay(before, after);
  },
);
it.each([false, true])(
  "honors actual tag avoidance before damage (partially avoided: %s)",
  (partial) => {
    const before = fixture(1, true, !partial);
    installRunnerResourceForTest(before, 373);
    if (partial) {
      before.runner.tags = 1;
      moveCorpCardToHq(before, 499);
    }
    let state = partial
      ? apply(
          before,
          offer(
            before,
            (a) =>
              a.type === "play_operation" &&
              before.cardInstances[a.source]?.definitionId === 499,
          ),
        )
      : receiveTag(before);
    expect(state.pendingChoice?.source).toBe("v120.event_modification.avoid");
    state = choice(
      state,
      state.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
    );
    if (partial) {
      expect(state.runner.tags).toBe(2);
      expect(state.pendingChoice?.source).toBe(
        "v120.event_modification.prevent",
      );
      state = choice(state, "pass");
      expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
    } else {
      expect(state.runner.tags).toBe(0);
      expect(state.runnerTagReceiptTurnSerial).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.grip).toHaveLength(before.runner.grip.length - 1);
    }
    replay(before, state);
  },
);
it("resolves a successful run trace, damage prevention and the remaining credit loss once", () => {
  const before = fixture(1, true);
  before.traceRulesProfile = "modern_open";
  before.corp.credits = 20;
  const ice = putCorpIceOnServer(before, "rd", 658);
  before.cardInstances[ice]!.rezzed = true;
  before.cardInstances[ice]!.faceup = true;
  let state = apply(
    before,
    offer(
      before,
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  for (let n = 0; !state.pendingChoice && n < 8; n++)
    state = apply(
      state,
      offer(
        state,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  const modes = getPlayerView(state, "corp").pendingChoice!;
  const quote = modes.options.find(
    (o) => o.id === "maintenance",
  )!.subroutineModeQuote;
  expect(quote!.outcomeQuote!.trace!.publicResponseFrontier).toMatchObject({
    complete: false,
    bids: [],
  });
  state = choice(state, "maintenance");
  expect(state.trace).toBeDefined();
  state = choice(
    state,
    state.pendingChoice!.options.find((o) => o.value === 4)!.id,
  );
  state = choice(
    state,
    state.pendingChoice!.options.find((o) => o.value === 0)!.id,
  );
  expect(state.runner.tags).toBe(1);
  expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
  expect(state.runner.credits).toBe(before.runner.credits);
  const snapshot = structuredClone(state);
  state = choice(state, "pass");
  expect(state.runner.credits).toBe(before.runner.credits - 2);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
  expect(state.run).toBeDefined();
  expect(state.trace).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  replay(before, state);
  replay(snapshot, state);
});

it.each([false, true])(
  "stops a lethal tag packet before on-play income (prevention window: %s)",
  (shield) => {
    const before = fixture(2, shield, false);
    before.runner.tags = 1;
    before.corp.credits = 10;
    for (const id of before.runner.grip.slice(1)) {
      removeEverywhere(before, id);
      before.runner.stack.push(id);
      before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    moveCorpCardToHq(before, 505);
    let state = apply(
      before,
      offer(
        before,
        (a) =>
          a.type === "play_operation" &&
          before.cardInstances[a.source]?.definitionId === 505,
      ),
    );
    if (shield) state = choice(state, "pass");
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
    expect(state.corp.credits).toBe(10);
    expect(state.pendingAddTagContinuation).toBeUndefined();
    expect(state.pendingTagDamageReactions).toBeUndefined();
    expect(state.runner.grip).toHaveLength(0);
    replay(before, state);
  },
);
it("requires five advancements, scores natively after an earlier receipt, and waits until next turn", () => {
  const before = fixture(0, false, false);
  before.corp.clicks = 6;
  before.corp.credits = 10;
  before.runner.tags = 1;
  const agenda = putCorpRootInRemote(before, 724);
  before.cardInstances[agenda]!.advancementCounters = 4;
  moveCorpCardToHq(before, 499);
  moveCorpCardToHq(before, 505);
  expect(
    getLegalActions(before, "corp").some(
      (a) => a.type === "score_agenda" && a.source === agenda,
    ),
  ).toBe(false);
  const state0 = apply(
    before,
    offer(before, (a) => a.type === "advance_card" && a.source === agenda),
  );
  expect(state0.cardInstances[agenda]!.advancementCounters).toBe(5);
  const state1 = apply(
    state0,
    offer(
      state0,
      (a) =>
        a.type === "play_operation" &&
        state0.cardInstances[a.source]?.definitionId === 499,
    ),
  );
  const scored = apply(
    state1,
    offer(state1, (a) => a.type === "score_agenda" && a.source === agenda),
  );
  expect(scored.corp.scoreArea).toContain(agenda);
  expect(scored.runner.grip.length).toBe(before.runner.grip.length);
  const after = apply(
    scored,
    offer(
      scored,
      (a) =>
        a.type === "play_operation" &&
        scored.cardInstances[a.source]?.definitionId === 505,
    ),
  );
  expect(after.runner.grip.length).toBe(before.runner.grip.length);
  expect(after.runner.tags).toBe(4);
  replay(before, after);
});
