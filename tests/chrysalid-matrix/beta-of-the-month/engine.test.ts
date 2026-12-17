import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  buy,
  club,
  end,
  offer,
  returnProgram,
  rolledOne,
} from "./fixture";

it("pays two actions and installs three consecutive programs with normal prices, no spare hardware action", () => {
  const f = club();
  let s = buy(f.runner, f.source);
  expect(s.runner.clicks).toBe(f.runner.runner.clicks - 2 + 3);
  for (let i = 0; i < 3; i++) {
    const actions = getLegalActions(s, "runner");
    expect(
      actions.some((a) =>
        ["gain_credit", "draw_card", "start_run", "end_turn"].includes(a.type),
      ),
    ).toBe(false);
    expect(actions.some((a) => a.source === f.hardware)).toBe(false);
    expect(actions.some((a) => a.source === f.source)).toBe(false);
    const install = offer(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === f.sample[i],
    );
    expect(install.payload?.restrictedActionGrantRemainingActions).toBe(3 - i);
    expect(
      install.payload?.runnerConsecutiveProgramInstallGrantSourceDefinitionId,
    ).toBe(1057);
    const previous = s.runner.credits;
    s = apply(s, install);
    expect(s.runner.credits).toBe(previous - 1);
  }
  expect(s.runner.clicks).toBe(f.runner.runner.clicks - 2);
  expect(s.runner.rig.programs).toEqual(
    expect.arrayContaining(f.sample.slice(0, 3)),
  );
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.source === f.hardware && a.type === "install_card",
    ),
  ).toBe(true);
  assertReplay(f.before, s);
});

it("forfeits only the unspent restricted actions when stopping", () => {
  const f = club();
  const s = buy(f.runner, f.source);
  const stopped = apply(
    s,
    offer(s, "runner", (a) => a.type === "stop_restricted_action_sequence"),
  );
  expect(stopped.runner.clicks).toBe(f.runner.runner.clicks - 2);
  expect(stopped.runner.credits).toBe(f.runner.runner.credits);
  assertReplay(f.before, stopped);
});

it("rolls at end even when unused, returns the exact installed program on 1, and rejects a stale target", () => {
  const f = rolledOne();
  expect(f.rolled.randomCounter).toBe(f.runner.randomCounter + 1);
  expect(f.rolled.pendingChoice?.options.map((o) => o.id)).toEqual([
    f.sample[0],
  ]);
  expect(() => returnProgram(f.rolled, f.sample[1]!)).toThrow();
  expect(f.after.runner.rig.programs).not.toContain(f.sample[0]);
  expect(f.after.runner.grip).toContain(f.sample[0]);
  expect(f.after.runner.memoryUsed).toBeLessThan(f.runner.runner.memoryUsed);
  assertReplay(f.before, f.after);
});

it("rolls once per active copy even without an installed program; never opens an empty return choice", () => {
  const f = club({ copies: 2 });
  const after = end(f.runner);
  expect(after.randomCounter).toBe(f.runner.randomCounter + 2);
  expect(after.pendingChoice?.source).not.toBe(
    "runner_end.program_return_roll",
  );
  const receipts = getPlayerView(after, "corp").publicEvents.at(-1)
    ?.publicPayload.runnerEndProgramRollReceiptsJson;
  expect(JSON.parse(String(receipts))).toHaveLength(2);
  assertReplay(f.before, after);
});
