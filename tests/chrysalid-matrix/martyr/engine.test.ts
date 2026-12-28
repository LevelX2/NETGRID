import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  choose,
  offer,
  prevent,
} from "../../maintenance-window/repair-reactive-group/fixture";
import { approach, finish, fixture } from "./fixture";

it("can break the actual Sentry subroutine and boost at the printed costs", () => {
  const f = fixture(),
    before = approach(f.s, f.ice);
  const a = offer(
    before,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.martyr,
  );
  let s = apply(before, a);
  expect([
    a.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    before.runner.credits - s.runner.credits,
  ]).toEqual([1, 1]);
  const b = offer(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.martyr,
  );
  const beforeBreak = s;
  s = apply(s, b);
  expect([
    b.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    beforeBreak.runner.credits - s.runner.credits,
  ]).toEqual([2, 2]);
  expect(s.run?.brokenSubroutineIndexes).toEqual([b.payload?.subroutineIndex]);
  assertReplay(before, s);
});

it("prevents two separate Yank packets for one credit each, with one persistent strength penalty only when the run ends", () => {
  const f = fixture();
  const identity = f.s.cardInstances[f.s.runner.identity]!;
  // Controlled interaction; C004's native access award is covered separately.
  identity.counters = { ...identity.counters, yank: 2 };
  let s = f.s;
  for (let run = 0; run < 2; run++) {
    s = apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    );
    const afterStart = s.runner.credits;
    for (let i = 0; i < 2; i++) {
      s = prevent(s, f.martyr, 0, 1);
      expect(s.runner.coreDamage).toBe(0);
      if (i === 0) expect(s.run).toBeDefined();
      // An empty Archives may finish inside the last prevention transition.
      expect(
        s.cardInstances[f.martyr]!.counters?.breaker_strength_penalty ?? 0,
      ).toBe(s.run ? run : run + 1);
    }
    expect(s.runner.credits).toBe(afterStart - 2);
    s = finish(s);
    expect(s.cardInstances[f.martyr]!.counters?.breaker_strength_penalty).toBe(
      run + 1,
    );
  }
  assertReplay(f.s, s);
});

it("trashes itself to save another installed breaker and does not offer protection for itself", () => {
  const f = fixture(),
    before = approach(f.s, f.ice);
  let s = apply(
    before,
    offer(
      before,
      "runner",
      (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
    ),
  );
  expect(s.pendingChoice?.side).toBe("corp");
  const victim = s.pendingChoice!.options.find(
    (o) => o.value === f.other || o.id === f.other,
  )!;
  s = choose(s, victim.id);
  const protective = s.eventModificationWindow!.candidates.find(
    (c) => c.sourceRef.instanceId === f.martyr,
  )!;
  expect(protective?.preventedTrashTargetIds).toEqual([f.other]);
  let protectedState = choose(s, protective.candidateId);
  if (protectedState.pendingChoice?.options.some((o) => o.id === f.other))
    protectedState = choose(protectedState, f.other);
  expect(protectedState.runner.rig.programs).toContain(f.other);
  expect(protectedState.runner.heap).toContain(f.martyr);
  assertReplay(before, protectedState);
  expect(
    getLegalActions(protectedState, "runner").some(
      (a) => a.source === f.martyr,
    ),
  ).toBe(false);
});

it("can prevent C004 Hirnschaden but not the C005 Netzschaden in the same run", () => {
  const f = fixture();
  const identity = f.s.cardInstances[f.s.runner.identity]!;
  identity.counters = { ...identity.counters, yank: 1, tangle: 1 };
  const grip = f.s.runner.grip.length;
  let s = apply(
    f.s,
    offer(
      f.s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  expect(s.pendingChoice?.side).toBe("corp");
  s = choose(s, "marker_yank");
  s = prevent(s, f.martyr, 0, 1);
  expect(s.runner.coreDamage).toBe(0);
  expect(s.runner.grip.length).toBe(grip - 3);
  expect(
    s.eventModificationWindow?.candidates.some(
      (c) => c.sourceRef.instanceId === f.martyr,
    ) ?? false,
  ).toBe(false);
  s = finish(s);
  expect(s.cardInstances[f.martyr]!.counters?.breaker_strength_penalty).toBe(1);
  assertReplay(f.s, s);
});
