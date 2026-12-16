import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  thorns,
  thornsRoute,
  thornsViaDreff,
} from "../../../../tests/cards/maze-of-thorns/fixture";

it("damages exactly once for each resolving unbroken subroutine, not its own activation", () => {
  const f = thornsRoute();
  expect(f.outerPassed.runner.grip).toEqual(f.encounter.runner.grip);
  expect(
    f.outerPassed.run?.runUnbrokenSubroutineDamageSources?.map(
      (x) => x.sourceDefinitionId,
    ),
  ).toEqual([thorns]);
  const damage = (s: typeof f.inner) =>
    apply(s, "runner", (a) => a.type === "continue_run");
  for (const side of ["corp", "runner"] as const) {
    const quote = getPlayerView(f.inner, side).legalActions.find(
      (a) => a.type === "continue_run",
    );
    if (side === "runner")
      expect(quote?.payload?.encounterFullBreakDamage).toBe(2);
  }
  const unbroken = damage(f.inner);
  expect(unbroken.runner.grip.length).toBe(f.inner.runner.grip.length - 2);
  expect(unbroken.runner.credits).toBe(6);
  let broken = f.inner;
  for (let i = 0; i < 4; i++)
    broken = apply(
      broken,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  broken = apply(
    broken,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  const partial = damage(broken);
  expect(partial.runner.grip.length).toBe(f.inner.runner.grip.length - 1);
  broken = apply(
    broken,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  expect(broken.runner.credits).toBe(0);
  const all = damage(broken);
  expect(all.runner.grip).toEqual(f.inner.runner.grip);
  for (const state of [unbroken, partial, all]) {
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  }
});

it("resumes after Force Shield without applying the same packet twice", () => {
  const f = thornsRoute({ shield: true });
  const first = apply(f.inner, "runner", (a) => a.type === "continue_run");
  const prevention = first.pendingChoice?.options.find(
    (o) => o.metadata?.optionKind === "prevent_damage",
  );
  expect(prevention).toBeDefined();
  const prevented = applyChoice(first, "runner", prevention!.id);
  expect(prevented.runner.grip).toEqual(f.inner.runner.grip);
  expect(
    getLegalActions(prevented, "runner").every(
      (a) => a.type === "continue_run",
    ),
  ).toBe(true);
  let next = apply(prevented, "runner", (a) => a.type === "continue_run");
  if (next.pendingChoice) next = applyChoice(next, "runner", "pass");
  expect(next.runner.grip.length).toBe(f.inner.runner.grip.length - 1);
  expect(
    replayEvents(f.before, next.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("activates without a rez in Dreff's temporary encounter and does not reveal a second copy", () => {
  const f = thornsViaDreff();
  expect(f.encounter.cardInstances[f.ice]?.rezzed).toBe(false);
  const after = apply(f.encounter, "runner", (a) => a.type === "continue_run");
  expect(after.runner.grip).toEqual(f.encounter.runner.grip);
  expect(
    after.run?.runUnbrokenSubroutineDamageSources?.[0]?.sourceDefinitionId,
  ).toBe(thorns);
  expect(JSON.stringify(getPlayerView(after, "runner"))).not.toContain(
    f.secondCopy,
  );
});

it("cannot bypass the last packet with one credit less than the complete break route", () => {
  const f = thornsRoute({ emptyGrip: true, credits: 5 });
  let state = f.inner;
  for (let i = 0; i < 4; i++)
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  state = apply(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  expect(state.runner.credits).toBe(0);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  expect(apply(state, "runner", (a) => a.type === "continue_run").winner).toBe(
    "corp",
  );
});
