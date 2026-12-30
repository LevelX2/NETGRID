import { setCorpRunBudgetForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { assertReplay, perpetual, resolve, start } from "./fixture";
it("keeps install and rez credits out of the advancement offer", () => {
  const f = perpetual();
  setCorpRunBudgetForTest(f.s, "install_rez", 1);
  const after = start(f.s);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corpTemporaryInstallRezCredits?.remaining).toBe(1);
  expect(after.cardInstances[f.target]!.advancementCounters).toBe(0);
  assertReplay(f.s, after);
});

it("uses the current run balance when paying for advancement", () => {
  const f = perpetual();
  const opened = start(f.s);
  const restricted = structuredClone(opened);
  setCorpRunBudgetForTest(restricted, "install_rez", 1);
  expect(() => resolve(restricted, f.target)).toThrow("printed_fort_advance_target_stale");
  expect(restricted.cardInstances[f.target]!.advancementCounters).toBe(0);
  setCorpRunBudgetForTest(opened, "run", 1);
  const paid = resolve(opened, f.target);
  expect(paid.corp.credits).toBe(0);
  expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
  expect(paid.cardInstances[f.target]!.advancementCounters).toBe(1);
  assertReplay(opened, paid);
});

it("advances only an eligible same-Fort card after accepting payment, then resumes without an extra encounter click", () => {
  const f = perpetual();
  const opened = start(f.s);
  expect(opened.activeSide).toBe("corp");
  expect(opened.pendingChoice?.options.map((o) => o.value).sort()).toEqual(
    ["decline", f.target].sort(),
  );
  expect(opened.corp.credits).toBe(f.s.corp.credits);
  expect(
    getPlayerView(opened, "runner").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  const selected = opened.pendingChoice!.options.find(
    (o) => o.value === f.target,
  )!;
  const after = resolve(opened, selected.id);
  expect(after.corp.credits).toBe(opened.corp.credits - 1);
  expect(after.cardInstances[f.target]!.advancementCounters).toBe(1);
  expect(after.cardInstances[f.wrong]!.advancementCounters).toBe(0);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.timingPoint).toBe("run.jack_out_window");
  expect(
    getPlayerView(after, "runner").servers.find((s) => s.id === "r1")?.root[0]
      ?.known,
  ).toBe(false);
  assertReplay(f.s, after);
});
it("can decline without a credit, counter, or extra encounter action", () => {
  const f = perpetual();
  const opened = start(f.s);
  const after = resolve(opened, "decline");
  expect(after.corp.credits).toBe(f.s.corp.credits);
  expect(after.cardInstances[f.target]!.advancementCounters).toBe(0);
  expect(after.timingPoint).toBe("run.jack_out_window");
  assertReplay(f.s, after);
});
it("never opens an empty choice or a choice with no payment", () => {
  for (const f of [perpetual({ local: false }), perpetual({ credits: 0 })]) {
    const after = start(f.s);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.timingPoint).toBe("run.jack_out_window");
    expect(after.corp.credits).toBe(f.s.corp.credits);
    expect(after.cardInstances[f.target]!.advancementCounters).toBe(0);
    assertReplay(f.s, after);
  }
});
