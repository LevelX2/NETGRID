import { expect, it } from "vitest";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  applyChoice,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addSparePartRunEvent,
  playSparePartRun,
  reachSparePartReturn,
  removeSparePartForTest,
  sparePartReturnFixture,
} from "../../test-fixtures/spare-part-return-fixture";
import {
  scoreReserve,
  scoredIceReserveFixture,
} from "../../test-fixtures/scored-ice-reserve-fixture";
import {
  installReserveSource,
  programReserveFixture,
  runToReserveChoice,
  finishReserveRun,
} from "../../test-fixtures/program-reserve-fixture";

it.each(["salvage", "decline"] as const)(
  "pays before access and permits optional %s of ICE at a different fort",
  (mode) => {
    const f = sparePartReturnFixture("rd");
    const ice = addRezzedCorpIceForTest(
      f.state,
      491,
      "hq",
      "salvage_approach_ice",
    );
    Object.assign(f.state.cardInstances[ice]!, {
      rezzed: false,
      faceup: false,
    });
    const before = structuredClone(f.state);
    const started = playSparePartRun(f.state, f.event, "hq");
    expect(started.runner.credits).toBe(10);
    expect(started.run?.lockedSparePart).toBeUndefined();
    expect(started.pendingChoice?.presentationKey).not.toBe("spare_part_lock");
    const offered = reachSparePartReturn(started);
    expect(offered.runner.credits).toBe(12);
    expect(offered.pendingChoice?.presentationKey).toBe("spare_part_salvage");
    expect(offered.run?.breach).toBeUndefined();
    const action = getLegalActions(offered, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const wrong = applyAction(offered, {
      matchId: offered.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: offered.stateVersion,
      selectedChoices: {
        choiceId: offered.pendingChoice!.choiceId,
        selectedOptionIds: [f.source],
      },
    });
    expect(wrong.ok).toBe(false);
    const after = applyChoice(
      offered,
      "runner",
      mode === "salvage" ? f.target : "decline",
    );
    expect(after.runner.credits).toBe(mode === "salvage" ? 13 : 12);
    expect(after.corp.archives.includes(f.target)).toBe(mode === "salvage");
    expect(after.corp.servers.find((s) => s.id === "rd")!.root).toContain(
      f.source,
    );
    expect(after.run?.breach).toBeDefined();
    for (const side of ["corp", "runner"] as const) {
      const effects = getPlayerView(after, side)
        .publicEvents.slice(before.eventLog.length)
        .flatMap((e) => e.publicPayload.iceReserveChanges ?? []);
      expect(effects.map((e) => e.status)).toContain("success_reward");
      expect(effects.map((e) => e.status)).toContain(
        mode === "salvage" ? "salvaged" : "salvage_declined",
      );
      if (mode === "salvage")
        expect(effects.find((e) => e.status === "salvaged")).toMatchObject({
          credits: 1,
        });
    }
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(before, after.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  },
);

it("pays just the independent reward when no part is available", () => {
  const f = sparePartReturnFixture();
  removeSparePartForTest(f.state, f.target);
  const after = reachSparePartReturn(playSparePartRun(f.state, f.event));
  expect(after.runner.credits).toBe(12);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.run?.breach).toBeDefined();
});

it("can salvage from a scored Reserve Hall without moving the agenda", () => {
  const f = scoredIceReserveFixture();
  const scored = scoreReserve(f.state, f.source);
  const reserve = scored.pendingChoice?.options.find(
    (o) => o.value === f.targets[0],
  );
  expect(reserve).toBeDefined();
  const prepared = applyChoice(scored, "corp", reserve!.id);
  const runner = addSparePartRunEvent(toRunnerTurnFromCorpMain(prepared));
  const open = reachSparePartReturn(
    playSparePartRun(runner.state, runner.event),
  );
  const after = applyChoice(open, "runner", f.targets[0]!);
  expect(after.corp.scoreArea).toContain(f.source);
  expect(after.corp.archives).toContain(f.targets[0]);
  expect(after.runner.credits).toBe(13);
});

it("can salvage a Runner part without trashing or removing its source", () => {
  const f = programReserveFixture();
  const installed = installReserveSource(f.state, f.source);
  const choice = runToReserveChoice(installed);
  const prepared = finishReserveRun(applyChoice(choice, "runner", f.target));
  const runner = addSparePartRunEvent(prepared);
  const open = reachSparePartReturn(
    playSparePartRun(runner.state, runner.event),
  );
  const after = applyChoice(open, "runner", f.target);
  expect(after.runner.heap.at(-1)).toBe(f.target);
  expect(after.runner.rig.programs).toContain(f.source);
  expect(after.cardInstances[f.target]!.programReserve).toBeUndefined();
  expect(after.runner.credits).toBe(13);
});
