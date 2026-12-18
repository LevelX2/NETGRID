import { afterEach, expect, it, vi } from "vitest";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  iceReserveFixture,
  prepareIceReserve,
  deployIceReserve,
} from "../../test-fixtures/ice-reserve-fixture";
import { scoreReserve } from "../../test-fixtures/scored-ice-reserve-fixture";
import { moveCorpCardToArchivesFaceup } from "../../game/state/zone-mutation";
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
  applyChoices,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  sparePartReturnFixture,
  playSparePartRun,
  reachSparePartReturn,
  removeSparePartForTest,
  addSparePartRunEvent,
} from "../../test-fixtures/spare-part-return-fixture";

import { mockOnPlayEffects } from "../../test-fixtures/mock-on-play-effects";

afterEach(() => vi.restoreAllMocks());

// The printed shipment no longer locks or limits reserves to the attacked fort.
// Keep the independent generic Engine protocol covered under its exact old shape.
function bindHistoricalLock() {
  mockOnPlayEffects(1248, (effects) =>
    effects.map((effect) => {
      if (effect.kind !== "make_run") return effect;
      const { successfulRunReturnSparePart: _salvage, ...legacy } = effect;
      return {
        ...legacy,
        lockSparePartOnRun: true,
        successfulRunMustMatchChosenTarget: true,
      };
    }),
  );
}

it.each(["take", "decline", "derezzed"] as const)(
  "synthetic historical lock selects before deployment (%s) and pays on success, preserves host and normal access, and replays",
  (mode) => {
    bindHistoricalLock();
    const f = sparePartReturnFixture();
    if (mode === "derezzed") f.state.cardInstances[f.source]!.rezzed = false;
    const before = structuredClone(f.state);
    let state = reachSparePartReturn(playSparePartRun(f.state, f.event));
    expect(state.runner.credits).toBe(10);
    expect(state.pendingChoice?.presentationKey).toBe("spare_part_lock");
    expect(state.runner.heap).toContain(f.event);
    expect(state.pendingChoice?.options.map((o) => o.id)).toEqual([
      f.target,
      "decline",
    ]);
    expect(state.run?.breach).toBeUndefined();
    const stale = getLegalActions(state, "runner")[0]!;
    const oldVersion = state.stateVersion;
    state = applyChoice(
      state,
      "runner",
      mode === "decline" ? "decline" : f.target,
    );
    if (mode === "take") {
      for (let n = 0; n < 40 && state.run?.phase !== "access"; n++) {
        expect(state.pendingChoice?.presentationKey).not.toBe("ice_reserve");
        const next = getLegalActions(state, state.activeSide).find((a) =>
          ["continue_run", "decline_rez"].includes(a.type),
        )!;
        state = apply(
          state,
          state.activeSide,
          (a) => a.actionId === next.actionId,
        );
      }
    }
    state = reachSparePartReturn(state);
    expect(state.runner.credits).toBe(12);
    expect(state.corp.servers.find((s) => s.id === "hq")!.root).toContain(
      f.source,
    );
    expect(state.cardInstances[f.target]!.iceReserve !== undefined).toBe(
      mode === "decline",
    );
    expect(state.corp.archives.includes(f.target)).toBe(mode !== "decline");
    expect(state.run?.breach).toBeDefined();
    expect(state.run?.successful).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      const changes = getPlayerView(state, side)
        .publicEvents.slice(before.eventLog.length)
        .flatMap((e) => e.publicPayload.iceReserveChanges ?? []);
      expect(changes.map((c) => c.status)).toContain("success_reward");
      expect(changes.map((c) => c.status)).toContain(
        mode === "decline" ? "lock_declined" : "sabotaged",
      );
      expect(changes.filter((c) => c.status === "success_reward")).toHaveLength(
        1,
      );
      expect(changes.map((c) => c.status)).not.toContain("returned");
    }
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: stale.actionId,
        clientKnownStateVersion: oldVersion,
        selectedChoices: { selectedOptionIds: [f.target] },
      }).ok,
    ).toBe(false);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);

it("retains the reward without a spare part and never replaces normal access", () => {
  const f = sparePartReturnFixture();
  removeSparePartForTest(f.state, f.target);
  const state = reachSparePartReturn(playSparePartRun(f.state, f.event));
  expect(state.runner.credits).toBe(12);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run?.breach).toBeDefined();
  expect(state.run?.successful).toBe(true);
});

it("offers a part on a different fort only after the actual run succeeds", () => {
  const f = sparePartReturnFixture();
  const agenda = addCorpCardToHqForTest(
    f.state,
    7,
    "cross_fort_archives_agenda",
  );
  moveCorpCardToArchivesFaceup(f.state, agenda);
  const blockingIce = addRezzedCorpIceForTest(
    f.state,
    491,
    "archives",
    "shipment_probe_ice",
  );
  Object.assign(f.state.cardInstances[blockingIce]!, {
    rezzed: false,
    faceup: false,
  });
  const started = playSparePartRun(f.state, f.event, "archives");
  expect(started.run?.lockedSparePart).toBeUndefined();
  expect(started.pendingChoice).toBeUndefined();
  expect(started.runner.credits).toBe(10);
  const state = reachSparePartReturn(started);
  expect(state.runner.credits).toBe(12);
  expect(state.pendingChoice?.presentationKey).toBe("spare_part_salvage");
  expect(state.pendingChoice?.options.some((o) => o.id === f.target)).toBe(
    true,
  );
  expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(
    f.source,
  );
  const after = applyChoice(state, "runner", f.target);
  expect(after.runner.credits).toBe(13);
  expect(after.corp.archives).toContain(f.target);
  expect(
    after.run?.breach?.queue.map((entry) => entry.cardInstanceId),
  ).toContain(agenda);
});

it("builds the Archives breach after the spare part is returned", () => {
  const f = sparePartReturnFixture("archives");
  const agenda = addCorpCardToHqForTest(f.state, 7, "archives_agenda");
  moveCorpCardToArchivesFaceup(f.state, agenda);
  let state = reachSparePartReturn(
    playSparePartRun(f.state, f.event, "archives"),
  );
  state = applyChoice(state, "runner", f.target);
  expect(state.corp.archives).toContain(f.target);
  expect(state.run?.breach?.queue.map((e) => e.cardInstanceId)).toContain(
    f.target,
  );
  expect(state.run?.breach?.queue.map((e) => e.cardInstanceId)).toContain(
    agenda,
  );
  expect(state.cardInstances[f.target]!.faceup).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

it("synthetic historical lock offers only current face-up parts on this fort and rejects foreign and duplicate choices", () => {
  bindHistoricalLock();
  const f = iceReserveFixture();
  let state = prepareIceReserve(f.state, f.source, f.target);
  const localHost = addCorpCardToHqForTest(state, 1229, "local_reserve");
  const localPart = addCorpCardToHqForTest(state, 491, "local_part");
  moveCorpCardToArchivesFaceup(state, localPart);
  state = prepareIceReserve(state, localHost, localPart);
  const otherHost = addCorpCardToHqForTest(state, 1229, "other_reserve");
  const otherPart = addCorpCardToHqForTest(state, 491, "other_part");
  moveCorpCardToArchivesFaceup(state, otherPart);
  state = prepareIceReserve(state, otherHost, otherPart, "rd");
  const scoredHost = addCorpCardToHqForTest(state, 1243, "score_reserve");
  const scoredPart = addCorpCardToHqForTest(state, 491, "score_part");
  moveCorpCardToArchivesFaceup(state, scoredPart);
  state = applyChoices(scoreReserve(state, scoredHost), "corp", [scoredPart]);
  const installed = addRezzedCorpIceForTest(state, 491, "hq", "ordinary_ice");
  Object.assign(state.cardInstances[installed]!, {
    faceup: false,
    rezzed: false,
  });
  const ready = addSparePartRunEvent(toRunnerTurnFromCorpMain(state));
  const before = structuredClone(ready.state);
  state = reachSparePartReturn(playSparePartRun(ready.state, ready.event));
  expect(state.pendingChoice?.options.map((o) => o.id).sort()).toEqual(
    [f.target, localPart, "decline"].sort(),
  );
  const a = getLegalActions(state, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  for (const ids of [
    [otherPart],
    [scoredPart],
    [installed],
    [f.target, localPart],
    [f.target, f.target],
  ]) {
    const hash = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ids,
        },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  state = reachSparePartReturn(applyChoice(state, "runner", localPart));
  expect(state.corp.archives).toContain(localPart);
  for (const id of [f.target, otherPart, scoredPart])
    expect(state.cardInstances[id]!.iceReserve).toBeDefined();
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toContain(
    installed,
  );
  expect(state.corp.scoreArea).toContain(scoredHost);
  expect(validateGameState(state).errors).toEqual([]);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});

it("does not return a part deployed by the Corp before success", () => {
  const f = sparePartReturnFixture(),
    before = structuredClone(f.state);
  let state = playSparePartRun(f.state, f.event);
  expect(state.run?.lockedSparePart).toBeUndefined();
  for (let n = 0; n < 40 && !state.pendingChoice; n++) {
    state = apply(state, state.activeSide, (a) =>
      ["continue_run", "decline_rez"].includes(a.type),
    );
  }
  expect(state.pendingChoice?.presentationKey).toBe("ice_reserve");
  state = deployIceReserve(state, f.target);
  state = reachSparePartReturn(state);
  expect(state.runner.credits).toBe(12);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[f.target]!.iceReserve).toBeUndefined();
  expect(state.corp.archives).not.toContain(f.target);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toContain(
    f.target,
  );
  expect(state.run?.breach).toBeDefined();
  expect(validateGameState(state).errors).toEqual([]);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
