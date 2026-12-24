import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import { applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  CITY,
  fixture,
  play,
} from "../../../../../tests/maintenance-window/one-step-ahead/fixture";

function replay(initial: GameState, final: GameState) {
  expect(validateGameState(final)).toMatchObject({ ok: true });
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(final));
}
describe("One Step Ahead", () => {
  it.each([0, 1, 2, 3])(
    "draws the available %i cards without requiring tags",
    (stackSize) => {
      const { state, sources } = fixture({ stackSize, clicks: 1 });
      const final = play(state, sources[0]!);
      expect([
        final.runner.credits,
        final.runner.clicks,
        final.runner.tags,
      ]).toEqual([0, 0, 0]);
      expect(final.runner.grip.length).toBe(
        state.runner.grip.length - 1 + stackSize,
      );
      expect(final.runner.grip).toEqual([
        ...state.runner.grip.filter((id) => id !== sources[0]),
        ...state.runner.stack,
      ]);
      expect(final.runner.stack).toEqual([]);
      expect(final.runner.heap).toContain(sources[0]);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.pendingRunnerOnPlay).toBeUndefined();
      expect(
        getPlayerView(final, "runner").publicEvents.at(-1)!.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          kind: "draw_cards",
          amount: stackSize,
          sourceDefinitionId: CARD,
        }),
      );
      replay(state, final);
    },
  );

  it.each([1, 3])(
    "offers removal or decline after drawing with %i tags, with no second payment",
    (tags) => {
      const { state, sources } = fixture({ tags, clicks: 1 });
      const opened = play(state, sources[0]!);
      expect(opened.runner.grip.length).toBe(state.runner.grip.length + 2);
      expect(opened.runner.tags).toBe(tags);
      expect(opened.pendingChoice).toMatchObject({
        source: "runner.on_play_remove_tags",
        presentationKey: "on_play_remove_tags",
        options: [
          { id: "remove_1", value: 1 },
          { id: "remove_0", value: 0 },
        ],
      });
      for (const amount of [0, 1]) {
        const restored = JSON.parse(JSON.stringify(opened)) as GameState;
        expect(hashState(restored)).toBe(hashState(opened));
        const final = applyChoice(restored, "runner", `remove_${amount}`);
        expect(final.runner.tags).toBe(tags - amount);
        expect([final.runner.credits, final.runner.clicks]).toEqual([0, 0]);
        expect(final.runner.grip).toEqual(opened.runner.grip);
        expect(final.pendingChoice).toBeUndefined();
        expect(final.pendingRunnerOnPlay).toBeUndefined();
        for (const side of ["corp", "runner"] as const) {
          const view = getPlayerView(final, side);
          expect(JSON.stringify(view)).not.toContain("pendingRunnerOnPlay");
          const events = view.publicEvents.slice(state.eventLog.length);
          expect(
            events
              .at(-1)!
              .publicPayload.resolvedEffects?.some(
                (e) => e.kind === "draw_cards",
              ),
          ).toBe(false);
          if (side === "corp")
            for (const id of state.runner.stack.slice(0, 3))
              expect(JSON.stringify(view)).not.toContain(id);
          expect(events.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
            expect.objectContaining({
              kind: "remove_tags",
              amount,
              runnerTagsAfter: tags - amount,
              sourceDefinitionId: CARD,
            }),
          );
          for (const id of state.runner.stack.slice(0, 3))
            expect(JSON.stringify(events)).not.toContain(id);
        }
        replay(state, final);
      }
    },
  );

  it("waits for all draw-tax choices, including newly acquired tags, before offering removal", () => {
    const { state, sources } = fixture({ drawTax: true, clicks: 1 });
    let current = play(state, sources[0]!);
    expect(current.pendingRunnerOnPlay?.stage).toBe("effects");
    for (let i = 0; i < 3; i++) {
      expect(current.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      current = applyChoice(current, "runner", "take_tag");
      expect(current.runner.tags).toBe(i + 1);
    }
    expect(current.runnerDrawSequence).toBeUndefined();
    expect(current.pendingChoice?.presentationKey).toBe("on_play_remove_tags");
    expect(current.runner.grip.length).toBe(state.runner.grip.length + 2);
    current = applyChoice(current, "runner", "remove_1");
    expect(current.runner.tags).toBe(2);
    expect([current.runner.credits, current.runner.clicks]).toEqual([0, 0]);
    replay(state, current);
  });

  it.each(["pass", "rez"])(
    "preserves the paid continuation through Corp pre-draw %s decisions",
    (decision) => {
      const { state, sources } = fixture({ drawTax: true, tags: 1, clicks: 1 });
      const city = Object.values(state.cardInstances).find(
        (card) => card.definitionId === CITY,
      )!;
      city.rezzed = false;
      city.faceup = false;
      state.corp.credits = 1;
      let current = play(state, sources[0]!);
      expect(current.pendingRunnerOnPlay?.stage).toBe("effects");
      expect(current.runner.grip).toHaveLength(state.runner.grip.length - 1);
      if (decision === "rez") {
        current = applyChoice(current, "corp", `rez_${city.instanceId}`);
        for (let i = 0; i < 3; i++) {
          expect(current.pendingChoice?.presentationKey).toBe(
            "runner_draw_tax",
          );
          current = applyChoice(current, "runner", "take_tag");
        }
      } else {
        for (let i = 0; i < 3; i++) {
          expect(current.pendingChoice?.presentationKey).toBe(
            "runner_draw_tax_rez",
          );
          expect(current.runner.tags).toBe(1);
          current = applyChoice(current, "corp", "pass");
        }
      }
      expect(current.pendingChoice?.presentationKey).toBe(
        "on_play_remove_tags",
      );
      expect(current.activeSide).toBe("runner");
      expect(current.runner.grip).toHaveLength(state.runner.grip.length + 2);
      const restored = JSON.parse(JSON.stringify(current)) as GameState;
      const final = applyChoice(restored, "runner", "remove_1");
      expect(final.runner.tags).toBe(decision === "rez" ? 3 : 0);
      expect([final.runner.credits, final.runner.clicks]).toEqual([0, 0]);
      expect(final.pendingRunnerOnPlay).toBeUndefined();
      replay(state, final);
    },
  );

  it.each(["top_", "trash_"])(
    "waits for the private draw replacement (%s) before tag removal",
    (prefix) => {
      const { state, sources } = fixture({
        replacement: true,
        tags: 1,
        clicks: 1,
      });
      const drawn = play(state, sources[0]!);
      expect(drawn.runnerDrawSequence).toBeUndefined();
      expect(drawn.pendingChoice?.source).toContain("p3_61.crash_draw");
      expect(drawn.pendingRunnerOnPlay?.stage).toBe("effects");
      expect(getPlayerView(drawn, "corp").pendingChoice).toBeUndefined();
      const option = drawn.pendingChoice!.options.find((o) =>
        o.id.startsWith(prefix),
      )!;
      const afterReplacement = applyChoice(drawn, "runner", option.id);
      expect(afterReplacement.pendingChoice?.presentationKey).toBe(
        "on_play_remove_tags",
      );
      const final = applyChoice(afterReplacement, "runner", "remove_1");
      expect(final.runner.tags).toBe(0);
      expect(final.runner.grip.length).toBe(state.runner.grip.length + 2);
      replay(state, final);
    },
  );

  it("preserves tag removal with an empty Stack and supports another copy in the same turn", () => {
    const { state, sources } = fixture({ tags: 3, stackSize: 0, clicks: 2 });
    state.runner.credits = 2;
    let current = state;
    for (const source of sources) {
      current = applyChoice(play(current, source), "runner", "remove_1");
    }
    expect([
      current.runner.tags,
      current.runner.credits,
      current.runner.clicks,
    ]).toEqual([1, 0, 0]);
    replay(state, current);
  });

  it("revalidates play and choice side, version, costs, timing and options without partial mutations", () => {
    const { state, sources } = fixture({ tags: 1 });
    const playAction = getLegalActions(state, "runner").find(
      (a) => a.type === "play_event" && a.source === sources[0],
    )!;
    for (const mode of [
      "wrong-side",
      "stale",
      "no-credits",
      "no-clicks",
      "corp-turn",
    ]) {
      const candidate = structuredClone(state);
      if (mode === "no-credits") candidate.runner.credits = 0;
      if (mode === "no-clicks") candidate.runner.clicks = 0;
      if (mode === "corp-turn") {
        candidate.activeSide = "corp";
        candidate.timingPoint = "corp_action.main";
      }
      const before = hashState(candidate);
      expect(
        applyAction(candidate, {
          matchId: candidate.matchId,
          side: mode === "wrong-side" ? "corp" : "runner",
          actionId: playAction.actionId,
          clientKnownStateVersion:
            candidate.stateVersion - (mode === "stale" ? 1 : 0),
        }).ok,
      ).toBe(false);
      expect(hashState(candidate)).toBe(before);
    }
    const opened = play(state, sources[0]!);
    const action = getLegalActions(opened, "runner")[0]!;
    const submission = {
      matchId: opened.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownStateVersion: opened.stateVersion,
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["remove_1"],
      },
    };
    for (const invalid of [
      { ...submission, side: "corp" as const },
      { ...submission, clientKnownStateVersion: opened.stateVersion - 1 },
      {
        ...submission,
        selectedChoices: {
          ...submission.selectedChoices,
          selectedOptionIds: ["remove_2"],
        },
      },
      {
        ...submission,
        selectedChoices: {
          ...submission.selectedChoices,
          selectedOptionIds: [],
        },
      },
    ]) {
      const before = hashState(opened);
      expect(applyAction(opened, invalid).ok).toBe(false);
      expect(hashState(opened)).toBe(before);
    }
    const final = applyChoice(opened, "runner", "remove_1");
    expect(applyAction(final, submission).ok).toBe(false);
  });
});
