import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  taxedFixture,
  play,
  choose,
  installOption,
  assertReplay,
} from "./fixture";

it.each(["trash", "top"] as const)(
  "finishes tax, pre-draw rez and Crash Everett's %s before offering the actual hand",
  (disposition) => {
    const initial = taxedFixture(true, disposition === "trash");
    let state = play(initial);
    if (disposition === "top") {
      expect(state.pendingChoice?.side).toBe("corp");
      expect(state.pendingRunnerDrawInstall?.drawnCount).toBe(0);
      state = choose(state, ["rez_city"]);
    }
    for (let i = 0; i < 3; i++) {
      expect(state.pendingChoice?.source).toContain("runner_draw.draw_tax:");
      expect(state.pendingRunnerDrawInstall?.stage).toBe("drawing");
      expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
        "drawn_program",
      );
      state = choose(state, [i === 1 ? "take_tag" : "pay_credit"]);
    }
    expect(state.pendingRunnerDrawInstall?.stage).toBe("drawing");
    expect(state.pendingRunnerDrawInstall?.drawnCount).toBe(3);
    const remove = state.pendingChoice!.options.find(
      (o) =>
        o.id.startsWith(disposition + "_") &&
        o.id !== disposition + "_drawn_program",
    );
    expect(remove).toBeDefined();
    state = choose(state, [remove!.id]);
    expect(state.pendingRunnerDrawInstall?.stage).toBe("choosing");
    expect(
      state.pendingChoice?.options.some(
        (o) => o.value === remove!.id.slice(disposition.length + 1),
      ),
    ).toBe(false);
    expect(state.runner.tags).toBe(initial.runner.tags + 1);
    expect(state.runner.credits).toBe(initial.runner.credits - 2);
    state = choose(state, [installOption(state, "drawn_program")]);
    expect(state.runner.credits).toBe(initial.runner.credits - 5);
    expect(state.runner.rig.programs).toContain("drawn_program");
    expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
    assertReplay(initial, state);
  },
);

it("recomputes affordability after the actual draw taxes", () => {
  const initial = taxedFixture();
  initial.runner.credits = 3;
  let state = play(initial);
  state = choose(state, ["pay_credit"]);
  state = choose(state, ["pay_credit"]);
  expect(state.runner.credits).toBe(1);
  expect(state.pendingChoice?.options).toEqual([]);
  state = choose(state, []);
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    drawInstallStatus: "declined",
    drawInstallDrawnCount: 2,
  });
  assertReplay(initial, state);
});
