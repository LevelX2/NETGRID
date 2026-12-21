import { expect, it } from "vitest";
import { cardSpec as underTheCounter } from "../../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  add,
  fixture,
  play,
  choose,
  installOption,
  assertReplay,
  apply,
  offer,
} from "./fixture";

it.each([0, 1])(
  "offers an old hand card after drawing only %s cards from a short stack",
  (count) => {
    const initial = fixture();
    for (const id of initial.runner.stack.splice(0)) {
      initial.runner.heap.push(id);
      initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    if (count)
      add(initial, underTheCounter.identity.title, "short_draw", "stack");
    add(initial, "Corrosion", "old_program");
    const drawn = play(initial);
    expect(drawn.pendingRunnerDrawInstall?.drawnCount).toBe(count);
    const resumed = JSON.parse(JSON.stringify(drawn));
    expect(hashState(resumed)).toBe(hashState(drawn));
    expect(getPlayerView(resumed, "runner")).toEqual(
      getPlayerView(drawn, "runner"),
    );
    const state = choose(resumed, [installOption(resumed, "old_program")]);
    expect(state.runner.rig.programs).toContain("old_program");
    expect(state.runner.clicks).toBe(0);
    assertReplay(initial, state);
  },
);

it("resolves normal MU trash on the last action without revealing the uninstalled target", () => {
  let initial = fixture();
  initial.runner.clicks = 5;
  initial.runner.credits = 40;
  for (let i = 0; i < 4; i++) {
    const id = add(initial, "Clown", `installed_${i}`);
    initial = apply(
      initial,
      offer(
        initial,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          !a.payload?.runnerProgramTrashBeforeInstall,
      ),
    );
  }
  expect(initial.runner.memoryUsed).toBe(4);
  add(initial, "Corrosion", "hidden_target", "stack");
  initial.runner.clicks = 1;
  let state = play(initial);
  state = choose(state, [installOption(state, "hidden_target", "memory")]);
  expect(state.pendingChoice?.continuation?.family).toBe(
    "runner_program_trash_before_install",
  );
  expect(state.runner.credits).toBe(initial.runner.credits);
  expect(state.runner.clicks).toBe(0);
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "hidden_target",
  );
  const cancelled = choose(state, []);
  expect(cancelled.runner.rig.programs).not.toContain("hidden_target");
  expect(cancelled.pendingRunnerDrawInstall).toBeUndefined();
  expect(cancelled.runner.credits).toBe(initial.runner.credits);
  expect(
    cancelled.eventLog.at(-1)?.publicPayload.sourceDefinitionId,
  ).toBeUndefined();
  expect(cancelled.eventLog.at(-1)?.publicPayload.title).not.toBe("Corrosion");
  assertReplay(initial, cancelled);
  state = choose(JSON.parse(JSON.stringify(state)), ["card_installed_0"]);
  expect(state.runner.rig.programs).toContain("hidden_target");
  expect(state.runner.heap).toContain("installed_0");
  expect(state.runner.memoryUsed).toBe(4);
  expect(state.runner.clicks).toBe(0);
  expect(state.runner.credits).toBe(initial.runner.credits - 3);
  expect(state.pendingRunnerDrawInstall).toBeUndefined();
  expect(state.eventLog.at(-1)?.publicPayload.drawInstallStatus).toBe(
    "installed",
  );
  assertReplay(initial, state);
});

it("uses ordinary cost-support payment and then resumes exactly one granted installation", () => {
  let initial = fixture();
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
  add(initial, "Corrosion", "supported_target", "stack");
  initial.runner.credits = 1;
  let state = play(initial);
  state = choose(state, [installOption(state, "supported_target")]);
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  expect(state.pendingRunnerDrawInstall?.stage).toBe("installing");
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "supported_target",
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.source === "swiss"),
  );
  const resume = offer(state, "runner", (a) => a.type === "install_card");
  state = apply(state, resume);
  expect(state.runner.rig.programs).toContain("supported_target");
  expect(state.runner.clicks).toBe(0);
  expect(state.pendingRunnerDrawInstall).toBeUndefined();
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "install_card"),
  ).toBe(false);
  assertReplay(initial, state);
});
