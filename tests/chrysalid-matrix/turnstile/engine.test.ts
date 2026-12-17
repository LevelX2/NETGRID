import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { currentEffectiveIceStrength } from "../../../packages/engine/src/game/state/current-effective-ice-strength";
import {
  apply,
  assertReplay,
  brokenPass,
  enter,
  finishRun,
  offer,
  turnstile,
} from "./fixture";

it("ignores positive counters and fort strength while preserving the negative counter and the printed Code Gate", () => {
  const { s, ice, breakers } = turnstile();
  s.cardInstances[ice]!.counters = { mark: 5, pattel: 1 };
  s.cardInstances[ice]!.strengthModifier = 4;
  s.paidScoredFortIceStrength = [
    {
      serverId: "hq",
      sourceDefinitionId: 1001,
      amount: 7,
      turnSerial: s.turnSerial ?? 0,
    },
  ];
  expect(currentEffectiveIceStrength(s, ice)).toBe(-1);
  const view = getPlayerView(s, "runner").servers.find((k) => k.id === "hq")!
    .ice[0]!;
  expect(view.effectiveRunQuote?.encounterStrength).toBe(-1);
  expect(view.subtypes).toEqual(["code_gate", "sentry", "wall"]);
  const encounter = enter(s, ice);
  const sources = getLegalActions(encounter, "runner")
    .filter((a) => a.type === "break_subroutine")
    .map((a) => a.source);
  expect([...new Set(sources)].sort()).toEqual(Object.values(breakers).sort());
});

it("gives Corp exactly one credit once after the runner actually broke and passed it", () => {
  const { s, encounter, broken, passed } = brokenPass();
  expect(broken.corp.credits).toBe(encounter.corp.credits);
  expect(passed.corp.credits).toBe(broken.corp.credits + 1);
  expect(finishRun(passed).corp.credits).toBe(passed.corp.credits);
  assertReplay(s, passed);
});

it("does not grant credit if the subroutine ended the run", () => {
  const f = turnstile();
  const encounter = enter(f.s, f.ice);
  const ended = apply(
    encounter,
    offer(encounter, "runner", (a) => a.type === "continue_run"),
  );
  expect(ended.run).toBeUndefined();
  expect(ended.corp.credits).toBe(encounter.corp.credits);
  assertReplay(f.s, ended);
});

it("does not grant credit when an unrezzed Turnstile was passed without a real break", () => {
  const { s } = turnstile(false);
  const run = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const ended = finishRun(run);
  expect(ended.corp.credits).toBe(s.corp.credits);
  assertReplay(s, ended);
});
