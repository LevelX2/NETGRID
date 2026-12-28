import { expect, it } from "vitest";
import { cardSpec as underTheCounter } from "../../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  fixture,
  add,
  play,
  choose,
  installOption,
  apply,
  offer,
  assertReplay,
} from "./fixture";

it.each([0, 1])(
  "finishes an empty search with %i non-hardware cards and no draw",
  (count) => {
    const initial = fixture();
    for (const id of initial.runner.stack.splice(0)) {
      initial.runner.heap.push(id);
      initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    if (count)
      add(initial, underTheCounter.identity.title, "not-hardware", "stack");
    const started = play(initial);
    const final = started.pendingChoice ? choose(started, []) : started;
    expect(final.pendingChoice).toBeUndefined();
    expect(final.pendingRunnerDrawInstall).toBeUndefined();
    expect(final.runner.grip).toEqual([]);
    expect(final.runner.stack).toEqual(count ? ["not-hardware"] : []);
    expect(final.runner.credits).toBe(4);
    expect(
      final.eventLog.some(
        (e) => e.publicPayload.drawnCount || e.publicPayload.runnerDrawCount,
      ),
    ).toBe(false);
    assertReplay(initial, final);
  },
);

it("resumes the exact searched hardware after ordinary support payment", () => {
  let initial = fixture(20);
  initial.runner.clicks = 2;
  add(initial, 210, "swiss");
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "swiss",
    ),
  );
  initial.runner.credits = 3;
  let state = play(initial);
  if (state.runnerCostPenaltySupportWindow)
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "play_event"),
    );
  state = choose(state, ["card_found"]);
  const foundOption = installOption(state, "found");
  expect(
    state.pendingChoice!.options.find((o) => o.id === foundOption)!.metadata
      ?.installPoolCreditCost,
  ).toBe(0);
  state = choose(state, [foundOption]);
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  expect(state.pendingRunnerDrawInstall?.searchResult?.targetCardIds).toEqual([
    "found",
  ]);
  expect(state.runner.credits).toBe(2);
  state = apply(
    state,
    offer(state, "runner", (a) => a.source === "swiss"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "install_card"),
  );
  expect(state.runner.rig.hardware).toContain("found");
  expect(state.runner.clicks).toBe(0);
  expect(state.pendingRunnerDrawInstall).toBeUndefined();
  expect(
    getPlayerView(state, "corp").publicEvents.at(-1)!.publicPayload,
  ).toMatchObject({
    drawInstallFromSearch: true,
    drawInstallStatus: "installed",
    drawInstallCredits: 4,
  });
  assertReplay(initial, state);
});
