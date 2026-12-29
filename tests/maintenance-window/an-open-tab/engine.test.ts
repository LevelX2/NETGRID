import { grantRunnerTagAvoidanceForTest } from "../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture";
import { afterEach, describe, it, expect, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { useAvoidanceDrawFixture } from "../repair-reactive-group/avoidance-draw-fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  fixture,
  install,
  start,
  advance,
  finish,
  choose,
  apply,
  offer,
  assertReplay,
} from "./fixture";
import {
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { resumeSuccessfulRunTagCredits } from "../../../packages/engine/src/game/run/successful-run-tag-credits";
import { recordPendingTagReceipt } from "../../../packages/engine/src/game/damage/damage-event-resolution";

afterEach(() => vi.restoreAllMocks());

describe("An Open Tab native first-success exchange", () => {
  it.each([
    [2, 7, "pass", 2, 7],
    [2, 7, "prevent", 1, 0],
    [1, 3, "prevent", 0, 0],
  ] as const)(
    "carries independent amounts %i/%i through native %s and snapshot replay",
    (tags, gain, prevention, received, expectedGain) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const value = original(id);
        if (id !== 734 || !value) return value;
        return {
          ...value,
          successfulRunFollowups: value.successfulRunFollowups!.map((rule) =>
            rule.kind === "optional_tags_for_credits"
              ? { ...rule, tagAmount: tags, creditAmount: gain }
              : rule,
          ),
        };
      });
      const before = fixture(1, true);
      let state = advance(start(before));
      expect(state.pendingChoice!.options[0]!.metadata).toMatchObject({
        tagAmount: tags,
        creditAmount: gain,
      });
      state = choose(state, "take_tags");
      const suspended = structuredClone(state);
      const option =
        prevention === "pass"
          ? "pass"
          : state.pendingChoice!.options.find(
              (o) => o.metadata?.optionKind === "prevent_tag",
            )!.id;
      state = choose(state, option);
      expect(state.runner.tags).toBe(before.runner.tags + received);
      expect(state.runner.credits).toBe(before.runner.credits + expectedGain);
      expect(state.pendingAddTagContinuation).toBeUndefined();
      expect(state.run?.breach).toBeDefined();
      assertReplay(suspended, state);
      assertReplay(before, state);
    },
  );
  it.each([
    [2, 7, 2, 7],
    [2, 7, 1, 0],
    [1, 3, 0, 0],
  ])(
    "keeps independent generic amounts and a receipt despite later removal: %i/%i/%i",
    (tags, gain, received, expectedGain) => {
      const state = advance(start(fixture()));
      const source = state.pendingChoice!.sourceCardInstanceId!;
      delete state.pendingChoice;
      state.run!.successfulRunTagCreditSources = [];
      state.pendingAddTagContinuation = {
        kind: "successful_run_tag_credit",
        tagSource: "bound_tag_event",
        runId: state.run!.runId,
        turnSerial: state.turnSerial!,
        sourceCardId: source,
        sourceDefinitionId: 734,
        tagAmount: tags,
        creditAmount: gain,
      };
      recordPendingTagReceipt(state, "foreign_event", tags);
      expect(state.pendingAddTagContinuation.receivedTags).toBeUndefined();
      recordPendingTagReceipt(state, "bound_tag_event", received);
      const action = { ...getLegalActions(fixture(), "runner")[0]! };
      const beforeCredits = state.runner.credits;
      // The exact receipt is authoritative even when tags were subsequently removed.
      state.runner.tags = 0;
      let resumed = false;
      resumeSuccessfulRunTagCredits(state, action, () => {
        resumed = true;
      });
      expect(state.runner.credits).toBe(beforeCredits + expectedGain);
      expect(action.payload).toMatchObject({
        tagCreditReceivedTags: received,
        tagCreditGainedCredits: expectedGain,
      });
      expect(resumed).toBe(true);
    },
  );
  it.each(["take_tags", "decline"])(
    "resolves %s and preserves access and replay",
    (option) => {
      const before = fixture();
      let state = advance(start(before));
      expect(state.pendingChoice?.source).toBe(
        "successful_run.tags_for_credits",
      );
      expect(state.run?.breach).toBeUndefined();
      const offered = state;
      const action = offer(state, "runner", (a) => a.type === "resolve_choice");
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion - 1,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: [option],
          },
        }).ok,
      ).toBe(false);
      state = choose(state, option);
      expect(state.runner.tags).toBe(option === "take_tags" ? 1 : 0);
      expect(state.runner.credits).toBe(
        before.runner.credits + (option === "take_tags" ? 4 : 0),
      );
      expect(state.run?.breach).toBeDefined();
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        expect(events.at(-1)?.publicPayload).toMatchObject({
          tagCreditSourceDefinitionId: 734,
          tagCreditStatus: option === "decline" ? "declined" : "received",
        });
      }
      assertReplay(offered, state);
      state = finish(state);
      state = advance(start(state));
      expect(state.pendingChoice).toBeUndefined();
      assertReplay(before, state);
    },
  );
  it("binds two copies separately across Fall Guy avoidance and an existing tag", () => {
    const before = fixture(2, true);
    before.runner.tags = 1;
    let state = choose(advance(start(before)), "take_tags");
    expect(state.eventModificationWindow?.eventType).toBe("add_tag");
    const prevent = state.pendingChoice!.options.find(
      (o) => o.metadata?.optionKind === "prevent_tag",
    )!;
    expect(prevent).toBeDefined();
    state = choose(state, prevent.id);
    expect(state.runner.tags).toBe(1);
    expect(state.runner.credits).toBe(before.runner.credits);
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    state = choose(state, "take_tags");
    expect(state.runner.tags).toBe(2);
    expect(state.runner.credits).toBe(before.runner.credits + 4);
    expect(state.run?.breach).toBeDefined();
    assertReplay(before, state);
    state = finish(state);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "remove_tag"),
    );
    expect(state.runner.tags).toBe(1);
    expect(state.runner.credits).toBe(before.runner.credits + 2);
    assertReplay(before, state);
  });
  it("keeps the payout for an accepted tag even when that tag is subsequently removed", () => {
    const before = install(fixture(1), 678);
    const tagged = choose(advance(start(before)), "take_tags");
    expect(tagged.runner.tags).toBe(1);
    expect(tagged.pendingChoice?.source).toBe(
      "runner.post_tag_receipt_remove_one",
    );
    const after = choose(tagged, "remove_1");
    expect(after.runner.tags).toBe(0);
    expect(after.runner.credits).toBe(before.runner.credits + 4);
    expect(after.runner.grip).toEqual(before.runner.grip);
    expect(after.run?.breach).toBeDefined();
    assertReplay(before, after);
  });
  it("keeps a foreign draw-tax tag separate from the avoided source across nested draw and replay", () => {
    useAvoidanceDrawFixture();
    const before = fixture(2, true);
    addRezzedCorpRootForTest(before, 525, "r1", "draw_tax");
    const grip = before.runner.grip.length;
    let state = choose(advance(start(before)), "take_tags");
    const avoid = state.pendingChoice!.options.find(
      (o) => o.metadata?.tagAvoidanceDrawAmount === 2,
    )!;
    state = choose(state, avoid.id);
    expect(state.pendingChoice?.source).toContain("runner_draw.draw_tax:");
    const suspended = structuredClone(state);
    state = choose(state, "take_tag");
    state = choose(state, "pay_credit");
    expect(state.runner.tags).toBe(1);
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    expect(state.runner.grip).toHaveLength(grip + 2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      tagCreditStatus: "avoided",
      tagCreditReceivedTags: 0,
      tagCreditGainedCredits: 0,
    });
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    state = choose(state, "take_tags");
    expect(state.runner.tags).toBe(2);
    expect(state.runner.credits).toBe(before.runner.credits + 3);
    expect(state.pendingAddTagContinuation).toBeUndefined();
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    expect(state.run?.breach).toBeDefined();
    assertReplay(suspended, state);
    assertReplay(before, state);
  });
  it("pays every accepted copy its own four credits", () => {
    const before = fixture(2);
    const state = choose(
      choose(advance(start(before)), "take_tags"),
      "take_tags",
    );
    expect(state.runner.tags).toBe(2);
    expect(state.runner.credits).toBe(before.runner.credits + 8);
    assertReplay(before, state);
  });
  it("does not trigger after late installation or reinstallation, nor outside the Runner turn", () => {
    const before = fixture(0);
    const lateCard = moveRunnerCardCopyToGrip(before, 734);
    let state = finish(advance(start(before)));
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === lateCard,
      ),
    );
    state = advance(start(state));
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.tags).toBe(0);
    assertReplay(before, state);
    state = finish(state);
    const id = moveRunnerCardToGrip(state, 734);
    const reinstallBefore = structuredClone(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    state = advance(start(state));
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(reinstallBefore, state);
    state = finish(state);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    if (state.pendingChoice?.source === "discard_phase") {
      const action = offer(state, "runner", (a) => a.type === "resolve_choice");
      state = apply(state, action, {
        choiceId: state.pendingChoice.choiceId,
        selectedOptionIds: state.pendingChoice.options
          .slice(0, state.pendingChoice.minSelections)
          .map((o) => o.id),
      });
    }
    state = toRunnerTurn(state);
    state = advance(start(state));
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    const foreign = fixture();
    foreign.runnerTurnRunHistory.current = null;
    expect(advance(start(foreign)).pendingChoice).toBeUndefined();
  });
  it("does not consume success on an aborted run and respects one-shot tag avoidance", () => {
    const prepared = fixture();
    putCorpIceOnServer(prepared, "hq", 588);
    let state = start(prepared);
    for (
      let i = 0;
      i < 10 &&
      !getLegalActions(state, "runner").some((a) => a.type === "jack_out");
      i++
    )
      state = apply(
        state,
        offer(
          state,
          state.activeSide,
          (a) => a.type === "continue_run" || a.type === "decline_rez",
        ),
      );
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "jack_out"),
    );
    expect(state.runnerTurnRunHistory.current).toEqual([]);
    grantRunnerTagAvoidanceForTest(state);
    const before = structuredClone(state);
    // The following successful run attacks the unprotected R&D.
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      ),
    );
    state = choose(advance(state), "take_tags");
    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(before.runner.credits);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      tagCreditStatus: "avoided",
    });
    assertReplay(before, state);
  });
});
