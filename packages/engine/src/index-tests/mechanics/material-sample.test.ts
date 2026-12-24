import { expect, it } from "vitest";
import { cardSpec as freshlyRigged } from "../../../../cards/src/specs/maintenance-window/mw_r70_freshly-rigged.card-spec";
import {
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
} from "../../index";
import {
  materialSampleFixture,
  reachSampleOffer,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/material-sample-fixture";
import {
  installRunnerHardwareForTest,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { finishFreshlyRiggedRun } from "../../test-fixtures/freshly-rigged-fixture";

it("offers the same optional search on each fort without looking at the stack", () => {
  const f = materialSampleFixture();
  const targets = getLegalActions(f.state, "runner")
    .filter((a) => a.source === f.event && a.type === "play_event")
    .map((a) => a.payload?.serverId)
    .sort();
  expect(targets).toEqual(["archives", "hq", "r1", "rd"]);
  for (const server of targets) {
    const offer = reachSampleOffer(f, String(server));
    expect(offer.run?.attackedServerId).toBe(server);
    expect(offer.run?.breach).toBeUndefined();
    expect(offer.pendingChoice?.source).toBe("successful_run.search_stack_hardware");
    expect(offer.pendingChoice?.options.map((o) => o.id)).toEqual([
      "search",
      "decline",
    ]);
    const done = applyChoice(offer, "runner", "decline");
    // Accessing HQ itself samples the Corp hand.
    if (server !== "hq") expect(done.randomCounter).toBe(offer.randomCounter);
    expect(done.runner.stack).toEqual(offer.runner.stack);
    expect(done.run?.hardwareSearchStage).toBeUndefined();
    if (done.run?.breach) expect(done.run.breach.serverId).toBe(server);
  }
});

it("limits the private choice by printed cost, installs for free before access and replays", () => {
  const f = materialSampleFixture();
  const offer = reachSampleOffer(f);
  const select = applyChoice(offer, "runner", "search");
  expect(select.pendingChoice?.visibility).toBe("hidden_info_barrier");
  expect(
    select.pendingChoice?.options
      .filter((o) => o.id !== "decline")
      .map((o) => o.id),
  ).toEqual([...select.runner.stack].sort());
  expect(
    select.pendingChoice?.options
      .filter((o) => o.selectable !== false)
      .map((o) => o.id)
      .sort(),
  ).toEqual([f.aster, f.pico, "decline"].sort());
  expect(
    getPlayerView(select, "corp").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  expect(JSON.stringify(getPlayerView(select, "corp"))).not.toContain(f.pico);
  expect(() => applyChoice(select, "runner", f.costly)).toThrow();
  const done = applyChoice(select, "runner", f.aster);
  expect(done.runner.credits).toBe(0);
  expect(done.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(done.runner.rig.hardware).toContain(f.aster);
  expect(done.runner.stack).not.toContain(f.aster);
  expect(done.randomCounter).toBeGreaterThan(select.randomCounter);
  expect(done.run?.breach?.serverId).toBe("r1");
  expect(validateGameState(done)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    f.state,
    done.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(done));
  const later = finishFreshlyRiggedRun(done);
  later.runner.credits = freshlyRigged.engine.characteristics.playCost.credits;
  const freshOffered = () =>
    getLegalActions(later, "runner").some(
      (a) => a.type === "play_event" && a.source === f.fresh,
    );
  expect(freshOffered()).toBe(false);
  // A prior installation cannot replace the event's required Grip install.
  expect(moveRunnerCardToGrip(later, 1236)).toBe(f.pico);
  expect(freshOffered()).toBe(true);
});

it("installs Pico via Material Sample without attributing the free install to Adaptekt", () => {
  const adaptekt = 1214;
  const f = materialSampleFixture([adaptekt]);
  const deck = installRunnerHardwareForTest(f.state, adaptekt);
  const select = applyChoice(reachSampleOffer(f), "runner", "search");
  const done = applyChoice(select, "runner", f.pico);
  expect(done.runner.credits).toBe(0);
  expect(done.runner.rig.hardware).toEqual(
    expect.arrayContaining([deck, f.pico]),
  );
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(done, side).publicEvents;
    expect(
      events.some(
        (e) => e.publicPayload?.hardwareInstallDiscountAmount !== undefined,
      ),
    ).toBe(false);
  }
  expect(validateGameState(done).ok).toBe(true);
  const replay = replayEvents(
    f.state,
    done.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(done));
});

it.each([true, false])(
  "shuffles on a committed search without installing, with eligible cards %s",
  (available) => {
    const f = materialSampleFixture();
    if (!available)
      for (const id of [668, 1236]) moveRunnerCardToGrip(f.state, id);
    const select = applyChoice(reachSampleOffer(f), "runner", "search");
    expect(
      select.pendingChoice?.options.filter((o) => o.selectable !== false),
    ).toHaveLength(available ? 3 : 1);
    const done = applyChoice(select, "runner", "decline");
    expect(done.randomCounter).toBeGreaterThan(select.randomCounter);
    expect(done.runner.stack.slice().sort()).toEqual(
      f.state.runner.stack.slice().sort(),
    );
    expect(done.runner.rig.hardware).toEqual([]);
    expect(done.run?.breach?.serverId).toBe("r1");
  },
);

it("shuffles before Pico inspects, waits for all private decisions and resumes only one breach", () => {
  const f = materialSampleFixture();
  const select = applyChoice(reachSampleOffer(f), "runner", "search");
  let s = applyChoice(select, "runner", f.pico);
  expect(s.runner.rig.hardware).toContain(f.pico);
  expect(s.randomCounter).toBeGreaterThan(select.randomCounter);
  const counter = s.randomCounter;
  expect(s.pendingChoice?.visibility).toBe("hidden_info_barrier");
  for (let n = 0; s.pendingChoice && n < 10; n++) {
    expect(s.run?.breach).toBeUndefined();
    expect(getPlayerView(s, "corp").pendingChoice?.options ?? []).toHaveLength(
      0,
    );
    const c = s.pendingChoice;
    s = applyChoices(
      s,
      c.side,
      c.options
        .filter((o) => o.selectable !== false)
        .slice(0, c.minSelections)
        .map((o) => o.id),
    );
  }
  expect(s.pendingChoice).toBeUndefined();
  expect(s.run?.breach?.serverId).toBe("r1");
  expect(s.run?.hardwareSearchStage).toBeUndefined();
  expect(s.randomCounter).toBe(counter);
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
