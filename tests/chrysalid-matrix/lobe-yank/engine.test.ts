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
  state.cardInstances[state.runner.identity]!.counters?.yank ?? 0;

it.each([
  ["hq", "hq", false],
  ["rd", "rd", false],
  ["archives", "archives", false],
  ["installed", "r1", false],
  ["installed", "r1", true],
] as const)(
  "awards a Yank counter only on the correct access (%s, %s, %s)",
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
        events.some((e) => e.publicPayload.publicRevealDefinitionId === 1004),
      ).toBe(true);
    assertReplay(f.state, state);
  },
);

it("retains a marker across successive run starts, then removes it at the true end of the turn", () => {
  const f = fixture("hq", "hq");
  let s = finishRun(accessSource(f));
  expect(counter(s)).toBe(1);
  for (let i = 1; i <= 2; i++) {
    s = apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    );
    expect(s.runner.coreDamage).toBe(i);
    expect(counter(s)).toBe(1);
    s = finishRun(s);
  }
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  expect(counter(s)).toBe(0);
  expect(s.runner.coreDamage).toBe(2);
  assertReplay(f.state, s);
});
