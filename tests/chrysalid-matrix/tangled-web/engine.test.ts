import { choose } from "../../maintenance-window/repair-reactive-group/fixture";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  accessSource,
  apply,
  assertReplay,
  finishRun,
  fixture,
  offer,
} from "./fixture";

const counter = (state: ReturnType<typeof fixture>["state"]) =>
  state.cardInstances[state.runner.identity]!.counters?.tangle ?? 0;

it.each([
  ["hq", "hq", false],
  ["rd", "rd", false],
  ["archives", "archives", false],
  ["installed", "r1", false],
  ["installed", "r1", true],
] as const)(
  "awards a Tangle counter only on the correct access (%s, %s, %s)",
  (zone, fort, rezzed) => {
    const f = fixture(zone, fort, rezzed);
    expect(counter(f.state)).toBe(0);
    expect(f.state.runner.coreDamage ?? 0).toBe(0);
    const state = accessSource(f);
    expect(counter(state)).toBe(zone === "archives" ? 0 : 1);
    expect(state.runner.coreDamage ?? 0).toBe(0);
    const events = getPlayerView(state, "runner").publicEvents;
    if (zone === "rd")
      expect(
        events.some((e) => e.publicPayload.publicRevealDefinitionId === 1005),
      ).toBe(true);
    assertReplay(f.state, state);
  },
);

it("resolves distinct NET and core packages from a single run start and keeps each independent", () => {
  const f = fixture("hq", "hq");
  let s = finishRun(accessSource(f));
  expect(counter(s)).toBe(1);
  // Controlled interaction fixture: the Tangle marker above is earned by
  // native access. Seed the independent Yank marker to target the shared
  // start-of-run path without another distinct access choice.
  const runner = s.cardInstances[s.runner.identity]!;
  runner.counters = { ...runner.counters, yank: 1 };
  const before = structuredClone(s);
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  expect(s.pendingChoice?.side).toBe("corp");
  s = choose(s, "marker_tangle");
  expect(s.runner.coreDamage).toBe(1);
  expect(s.runner.heap.length - before.runner.heap.length).toBe(4);
  expect(counter(s)).toBe(1);
  expect(s.cardInstances[s.runner.identity]!.counters?.yank).toBe(1);
  s = finishRun(s);
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  expect(counter(s)).toBe(0);
  expect(s.cardInstances[s.runner.identity]!.counters?.yank ?? 0).toBe(0);
  assertReplay(before, s);
});
