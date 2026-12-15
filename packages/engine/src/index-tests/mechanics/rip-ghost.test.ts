import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  ghost,
  ghostSetup,
  markFromVariableCode,
  reachGhost,
} from "../../../../../tests/cards/ghost/fixture";

it.each([false, true])(
  "uses only the active rezzed copy (%s) and keeps unrevealed identity off both runner projections",
  (rezzed) => {
    const f = ghostSetup({ rezzed });
    const raw = getPlayerView(f.before, "runner").servers.find(
      (s) => s.id === "r1",
    )?.root[0];
    expect(raw?.definitionId).toBe(rezzed ? ghost : undefined);
    const after = reachGhost(f.before);
    expect(after.pendingChoice?.sourceCardInstanceId).toBe(
      rezzed ? f.source : undefined,
    );
    expect(after.runner.heap).toHaveLength(0);
    expect(getPlayerView(after, "runner").pendingChoice).toBeUndefined();
    if (!rezzed)
      expect(
        getLegalActions(after, "runner").find(
          (a) => a.type === "trash_accessed_card",
        )?.costs,
      ).toEqual([{ credits: 1 }]);
  },
);

it.each([
  [0, 0, 0],
  [1, 0, 0],
  [0, 0, 1],
  [1, 2, 0],
] as const)(
  "offers exactly eligible programs with RIP markers (%i, %i, %i)",
  (first, second, utility) => {
    const f = ghostSetup({ marks: [first, second, utility] });
    const after = reachGhost(f.before);
    const targets = [
      first ? f.primary : "",
      second ? f.secondary : "",
      utility ? f.utility : "",
    ].filter(Boolean);
    if (!targets.length) {
      expect(after.pendingChoice).toBeUndefined();
      expect(after.runner.heap).toHaveLength(0);
      expect(
        getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload
          .trashedCount,
      ).toBe(0);
      return;
    }
    const choice = after.pendingChoice!;
    expect(choice).toMatchObject({
      side: "corp",
      minSelections: 1,
      maxSelections: 1,
      sourceCardInstanceId: f.source,
    });
    expect(choice.options.map((o) => o.value).sort()).toEqual(targets.sort());
    const selected = targets.at(-1)!;
    const finished = applyChoice(after, "corp", `target_${selected}`);
    expect(finished.runner.heap).toEqual([selected]);
    expect(cardCounterAmount(finished, selected, "rip")).toBe(0);
    for (const id of after.runner.rig.programs.filter((id) => id !== selected))
      expect(cardCounterAmount(finished, id, "rip")).toBe(
        cardCounterAmount(after, id, "rip"),
      );

    expect(finished.runner.rig.programs).toEqual(
      after.runner.rig.programs.filter((id) => id !== selected),
    );
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(finished, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        ambushDefinitionId: ghost,
        trashedCount: 1,
        trashedCardDefinitionId: after.cardInstances[selected]!.definitionId,
      });
    }
    const replay = replayEvents(
      f.before,
      finished.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
  },
);

it("does not accept an unmarked target, a target whose marker disappeared, or the choice of another Ghost copy", () => {
  const f = ghostSetup({ doubleSource: true, marks: [1, 1, 0] });
  const opened = reachGhost(f.before);
  const second = reachGhost(f.before, "r2");
  expect(opened.pendingChoice?.sourceCardInstanceId).toBe(f.source);
  expect(second.pendingChoice?.sourceCardInstanceId).toBe(f.another);
  const offer = getLegalActions(opened, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const wrong = applyAction(opened, {
    matchId: opened.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: opened.stateVersion,
    idempotencyKey: "rip-ghost-forged-unmarked",
    selectedChoices: {
      choiceId: opened.pendingChoice!.choiceId,
      selectedOptionIds: [`target_${f.utility}`],
    },
  });
  expect(wrong.ok).toBe(false);
  const stale = structuredClone(opened);
  setCardCounterForTest(stale, f.primary, "rip", 0);
  const guarded = applyAction(stale, {
    matchId: stale.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: stale.stateVersion,
    idempotencyKey: "rip-ghost-lost-marker",
    selectedChoices: {
      choiceId: stale.pendingChoice!.choiceId,
      selectedOptionIds: [`target_${f.primary}`],
    },
  });
  expect(guarded.ok).toBe(false);
  const wrongCopy = structuredClone(opened);
  if (!f.another) throw Error("missing second Ghost");
  wrongCopy.run!.accessedCardId = f.another;
  const refused = applyAction(wrongCopy, {
    matchId: wrongCopy.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: wrongCopy.stateVersion,
    idempotencyKey: "rip-ghost-other-copy",
    selectedChoices: {
      choiceId: opened.pendingChoice!.choiceId,
      selectedOptionIds: [`target_${f.primary}`],
    },
  });
  expect(refused.ok).toBe(false);
});

it.each([false, true])(
  "only Ghost's valid target survives the first run with marker removal: %s",
  (clear) => {
    const f = ghostSetup({ marks: [0, 0, 0], connectGate: true });
    let state = markFromVariableCode(f.before, f.primary);
    expect(cardCounterAmount(state, f.primary, "rip")).toBe(1);
    if (clear)
      state = apply(
        state,
        "runner",
        (a) =>
          a.source === f.primary &&
          a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
      );
    state = reachGhost(state);
    if (!clear) {
      expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
        f.primary,
      ]);
      state = applyChoice(state, "corp", `target_${f.primary}`);
    }
    expect(state.runner.heap.includes(f.primary)).toBe(!clear);
    expect(state.runner.rig.programs.includes(f.primary)).toBe(clear);
    expect(state.runner.heap).not.toContain(f.secondary);
    expect(state.runner.heap).not.toContain(f.utility);
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);
