import { installRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { choose } from "../../maintenance-window/repair-reactive-group/fixture";
import {
  accessSource,
  apply,
  assertReplay,
  finishRun,
  fixture,
  offer,
} from "./fixture";

const count = (s: ReturnType<typeof fixture>["state"]) =>
  s.cardInstances[s.runner.identity]!.counters?.obsolescence ?? 0;
const memory = (s: ReturnType<typeof fixture>["state"]) =>
  getPlayerView(s, "runner").own.memoryLimit;

it.each([0, 1, 2] as const)(
  "enforces the actual %i-credit boundary for uninstalled HQ access",
  (credits) => {
    const f = fixture("hq", "hq");
    f.state.corp.credits = credits;
    const s = accessSource(f);
    expect(count(s)).toBe(0);
    if (credits < 2) {
      expect(s.pendingChoice).toBeUndefined();
      expect(s.corp.credits).toBe(credits);
      return;
    }
    expect(s.pendingChoice?.options.map(({ id }) => id)).toEqual(
      expect.arrayContaining(["pay", "decline"]),
    );
    const declined = choose(s, "decline"),
      paid = choose(s, "pay");
    expect(count(declined)).toBe(0);
    expect(declined.corp.credits).toBe(2);
    expect(count(paid)).toBe(1);
    expect(paid.corp.credits).toBe(0);
    expect(memory(paid)).toBe(4);
    assertReplay(f.state, paid);
    assertReplay(f.state, declined);
  },
);

it.each([0, 1, 2, 3])(
  "applies floor((%i+1)/2) lost MU, persists at turn end, and lets the runner pay only for one marker",
  (prior) => {
    const f = fixture("hq", "hq");
    const runner = f.state.cardInstances[f.state.runner.identity]!;
    if (prior) runner.counters = { ...runner.counters, obsolescence: prior };
    let s = accessSource(f);
    s = finishRun(choose(s, "pay"));
    expect(count(s)).toBe(prior + 1);
    expect(memory(s)).toBe(4 - Math.floor((prior + 1) / 2));
    const initialCredits = s.runner.credits;
    const initialClicks = s.runner.clicks;
    const remove = offer(
      s,
      "runner",
      (a) =>
        a.type === "trigger_ability" &&
        a.payload?.counterType === "obsolescence",
    );
    expect(remove.costs).toEqual([{ clicks: 1, credits: 4 }]);
    s = apply(s, remove);
    expect(count(s)).toBe(prior);
    expect(memory(s)).toBe(4 - Math.floor(prior / 2));
    expect(s.runner.credits).toBe(initialCredits - 4);
    expect(s.runner.clicks).toBe(initialClicks - 1);
    s = apply(
      s,
      offer(s, "runner", (a) => a.type === "end_turn"),
    );
    expect(count(s)).toBe(prior);
    assertReplay(f.state, s);
  },
);

it("does not offer payment on an actual Archives access", () => {
  const f = fixture("archives", "archives");
  const s = accessSource(f);
  expect(s.pendingChoice).toBeUndefined();
  expect(count(s)).toBe(0);
  expect(
    getLegalActions(s, "corp").some((a) => a.type === "resolve_choice"),
  ).toBe(false);
  assertReplay(f.state, s);
});

it("opens the normal explicit Runner MU-cleanup choice after the second marker", () => {
  const f = fixture("hq", "hq");
  f.state.runner.memoryLimit = 1;
  const runner = f.state.cardInstances[f.state.runner.identity]!;
  runner.counters = { ...runner.counters, obsolescence: 1 };
  const program = installRunnerProgramForTest(f.state, 278);
  expect(memory(f.state)).toBe(1);
  const paid = choose(accessSource(f), "pay");
  expect(count(paid)).toBe(2);
  expect(memory(paid)).toBe(0);
  expect(paid.pendingChoice).toMatchObject({
    side: "runner",
    options: [expect.objectContaining({ id: `card_${program}` })],
  });
  const clean = choose(paid, `card_${program}`);
  expect(clean.runner.heap).toContain(program);
  expect(clean.runner.memoryUsed).toBe(0);
  expect(count(clean)).toBe(2);
  assertReplay(f.state, clean);
});
