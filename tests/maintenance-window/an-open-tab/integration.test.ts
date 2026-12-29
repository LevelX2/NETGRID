import { expect, it } from "vitest";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { scoreCorpAgendaForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, start, advance, choose, assertReplay } from "./fixture";

function withTagReaction(copies = 1) {
  const state = fixture(copies);
  addRezzedCorpRootForTest(state, 724, "r1", "tag_reaction");
  scoreCorpAgendaForTest(state, 724);
  return state;
}

it.each(["pay", "take_tag"])(
  "preserves the captured local toll after the credit exchange: %s",
  (option) => {
    const before = fixture();
    addRezzedCorpRootForTest(before, 725, "hq", "tag_toll");
    before.runner.credits = 0;
    let state = advance(start(before));
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    state = choose(state, "take_tags");
    expect(state.runner.tags).toBe(before.runner.tags + 1);
    expect(state.runner.credits).toBe(4);
    expect(state.pendingChoice?.source).toBe("successful_run.tag_toll");
    expect(
      state.pendingChoice!.options.map((entry) => entry.id).sort(),
    ).toEqual(["pay", "take_tag"]);
    const suspended = structuredClone(state);
    state = choose(state, option);
    expect(state.runner.tags).toBe(
      suspended.runner.tags + (option === "pay" ? 0 : 1),
    );
    expect(state.runner.credits).toBe(option === "pay" ? 2 : 4);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingAddTagContinuation).toBeUndefined();
    expect(state.run?.breach).toBeDefined();
    assertReplay(suspended, state);
    assertReplay(before, state);
  },
);

it("resolves first-tag damage before credit gain and does not repeat it for another copy", () => {
  const before = withTagReaction(2);
  const grip = before.runner.grip.length;
  expect(grip).toBeGreaterThanOrEqual(2);
  let state = choose(advance(start(before)), "take_tags");
  expect(state.runner.grip).toHaveLength(grip - 2);
  expect(state.runner.credits).toBe(before.runner.credits + 4);
  expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
  expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        sourceDefinitionId: 724,
        reason: "first_runner_tag_damage",
        amount: 2,
      }),
    ]),
  );
  state = choose(state, "take_tags");
  expect(state.runner.tags).toBe(2);
  expect(state.runner.grip).toHaveLength(grip - 2);
  expect(state.runner.credits).toBe(before.runner.credits + 8);
  expect(state.pendingTagDamageReactions).toBeUndefined();
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.run?.breach).toBeDefined();
  assertReplay(before, state);
});

it("retains the exact receipt across a damage replacement that adds a different tag", () => {
  const before = withTagReaction();
  before.eventModificationHarness = {
    damageReplacement: {
      side: "runner",
      tagAmount: 1,
      sourceLabel: "tag_replacement",
    },
  };
  let state = choose(advance(start(before)), "take_tags");
  expect(state.replacementWindow).toBeDefined();
  expect(state.pendingAddTagContinuation).toMatchObject({
    kind: "successful_run_tag_credit",
    receivedTags: 1,
  });
  expect(state.runner.credits).toBe(before.runner.credits);
  const suspended = structuredClone(state);
  state = choose(
    state,
    state.pendingChoice!.options.find((entry) => entry.id !== "pass")!.id,
  );
  expect(state.runner.tags).toBe(2);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length);
  expect(state.runner.credits).toBe(before.runner.credits + 4);
  expect(state.pendingTagDamageReactions).toBeUndefined();
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.run?.breach).toBeDefined();
  assertReplay(suspended, state);
  assertReplay(before, state);
});

it("keeps a lethal first-tag reaction terminal without paying or resuming access", () => {
  const before = withTagReaction();
  for (const id of before.runner.grip.splice(1)) {
    before.runner.stack.push(id);
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  expect(before.runner.grip).toHaveLength(1);
  const state = choose(advance(start(before)), "take_tags");
  expect(state.winner).toBe("corp");
  expect(state.runner.credits).toBe(before.runner.credits);
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.run?.breach).toBeUndefined();
  assertReplay(before, state);
});
