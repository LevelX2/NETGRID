import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { assertReplay, paid, pick, ready, search } from "./fixture";

it("uses exactly two real program returns and spends at most two credits only on the chosen Stack install", () => {
  const f = paid();
  expect(() => pick(f.played, [f.programs[0]!, f.programs[0]!])).toThrow();
  for (const id of f.programs) expect(f.searched.runner.stack).toContain(id);
  expect(f.searched.runner.credits).toBe(3);
  expect(f.searched.runner.memoryUsed).toBe(0);
  expect(f.searched.randomCounter).toBeGreaterThan(f.played.randomCounter);
  expect(getPlayerView(f.searched, "corp").pendingChoice).toBeUndefined();
  expect(f.after.runner.rig.programs).toEqual([f.expensive]);
  expect(f.after.runner.credits).toBe(0);
  expect(f.after.runner.clicks).toBe(f.s.runner.clicks - 1);
  expect(f.after.runner.stack).not.toContain(f.expensive);
  expect(f.after.randomCounter).toBeGreaterThan(f.searched.randomCounter);
  expect(f.after.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedReserveSpent: 2,
    runnerRecombinedReserveReturned: 0,
  });
  assertReplay(f.s, f.after);
});

it("does not disclose or install an unaffordable selection and returns all unused credits on a cheap install", () => {
  const f = search(ready({ credits: 0 }));
  const fail = pick(f.searched, [f.expensive]);
  expect(fail.runner.stack).toContain(f.expensive);
  expect(fail.runner.rig.programs).toHaveLength(0);
  expect(fail.runner.credits).toBe(0);
  expect(
    fail.eventLog.at(-1)?.publicPayload.publicRevealDefinitionId,
  ).toBeUndefined();
  expect(fail.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedInstalled: false,
  });
  expect(fail.randomCounter).toBeGreaterThan(f.searched.randomCounter);
  const cheap = pick(f.searched, [f.programs[1]!]);
  expect(cheap.runner.rig.programs).toContain(f.programs[1]);
  expect(cheap.runner.credits).toBe(0);
  expect(cheap.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedReserveSpent: 1,
    runnerRecombinedReserveReturned: 1,
  });
  assertReplay(f.s, fail);
  assertReplay(f.s, cheap);
});

it("reuses the canonical mandatory MU choice without making the reserve liquid", () => {
  const f = search(ready({ installed: 3, memory: 2, hosted: true }));
  const openedMu = pick(f.searched, [f.expensive]);
  expect(openedMu.pendingChoice?.source).toContain(
    "runner.program_install_memory",
  );
  expect(openedMu.runner.credits).toBe(3);
  const after = pick(openedMu, [f.programs[2]!]);
  expect(after.runner.rig.programs.slice().sort()).toEqual(
    [f.host, f.expensive].sort(),
  );
  expect(after.runner.heap).toContain(f.programs[2]);
  expect(after.runner.credits).toBe(0);
  assertReplay(f.s, after);
});

it("offers no event with fewer than two eligible own programs", () => {
  const f = ready({ installed: 1 });
  expect(
    getLegalActions(f.s, "runner").some((a) => a.source === f.source),
  ).toBe(false);
});
