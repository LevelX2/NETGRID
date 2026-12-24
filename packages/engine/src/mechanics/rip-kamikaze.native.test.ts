import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  cardCounterAmount,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  kamikaze,
  layeredWall,
  kamikazeEncounter,
} from "../../../../tests/cards/kamikaze/fixture";

it.each([
  { temporary: false, stealth: [2, 4] },
  { temporary: true, stealth: [1, 3] },
  { temporary: false, stealth: [0, 0] },
])(
  "trashes exactly the chosen copy and drains every stealth source once: %o",
  ({ temporary, stealth }) => {
    const f = kamikazeEncounter({ temporary, stealth, other: kamikaze });
    let s = f.encounter;
    expect(s.run?.encounteredIceId).toBe(f.ice);
    expect(s.runner.rig.programs).toContain(f.breaker);
    expect(s.runner.rig.programs).toContain(f.secondBreaker);
    const cardActions = (type: string) =>
      getLegalActions(s, "runner").filter(
        (a) => a.type === type && a.source === f.breaker,
      );
    expect(cardActions("break_subroutine")).toEqual([]);
    for (let i = 0; i < 2; i++) {
      const [pump] = cardActions("pump_breaker");
      expect(pump!.costs).toEqual([{ credits: 2 }]);
      s = apply(s, "runner", (a) => a.actionId === pump!.actionId);
      expect(
        f.stealthSources.map((id) => cardCounterAmount(s, id, "bit")),
      ).toEqual(stealth);
    }
    expect(s.runner.credits).toBe(0);
    const [offer, ...rest] = getPlayerView(s, "runner").legalActions.filter(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    expect(rest).toEqual([]);
    expect(offer!.subroutineIndexes).toEqual([0, 1]);
    expect(offer!.costs).toEqual([
      { credits: 0 },
      { trashInstalledCardId: f.breaker },
    ]);
    const before = s;
    s = apply(s, "runner", (a) => a.actionId === offer!.actionId);
    expect(s.runner.heap).toEqual([...before.runner.heap, f.breaker]);
    expect(s.cardInstances[f.breaker]?.zone).toEqual({ side: "runner", zone: "heap" });
    expect(s.runner.rig.programs).toEqual(before.runner.rig.programs.filter((id) => id !== f.breaker));
    expect(s.runner.rig.programs).toContain(f.secondBreaker);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(s.run?.usedNoisyIcebreakerThisRun).toBe(true);
    expect(
      f.stealthSources.map((id) => cardCounterAmount(s, id, "bit")),
    ).toEqual([0, 0]);
    expect(s.runner.credits).toBe(0);
    for (const side of ["corp", "runner"] as const) {
      const events = JSON.stringify(
        getPlayerView(s, side).publicEvents.slice(-1),
      );
      expect(events).toContain("runner_breaker_stealth_drain");
      expect(events).not.toContain(f.secondCopy);
    }
    expect(
      getPlayerView(s, "runner")
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.filter(
          (e) => e.kind === "runner_breaker_stealth_drain",
        ),
    ).toEqual([
      expect.objectContaining({
        sourceDefinitionId: kamikaze,
        cardDefinitionId: layeredWall,
        amount: stealth.reduce((a, b) => a + b, 0),
      }),
    ]);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    const stale = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: offer!.actionId,
      clientKnownStateVersion: before.stateVersion,
      idempotencyKey: "kamikaze-stale",
    });
    expect(stale.ok).toBe(false);
  },
);

it("does not pay a second pump with narrow Stealth credits", () => {
  const f = kamikazeEncounter({ credits: 3 });
  const s = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  expect(
    getLegalActions(s, "runner").filter((a) => a.source === f.breaker),
  ).toEqual([]);
  const failed = apply(s, "runner", (a) => a.type === "continue_run");
  expect(failed.run).toBeUndefined();
  expect(failed.runner.rig.programs).toContain(f.breaker);
  expect(failed.runner.heap).not.toContain(f.breaker);
  expect(
    f.stealthSources.map((id) => cardCounterAmount(failed, id, "bit")),
  ).toEqual([2, 4]);
});

it("removes Camouflage's funding from the same encounter after committing the alternative complete break", () => {
  const f = kamikazeEncounter({ other: 1181 });
  let s = f.encounter;
  for (let i = 0; i < 2; i++)
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  expect(
    getLegalActions(s, "runner").some(
      (a) =>
        a.source === f.secondBreaker &&
        a.payload?.runnerAbility === "paid_strength_bound_stealth_boost",
    ),
  ).toBe(true);
  const alt = apply(
    s,
    "runner",
    (a) =>
      a.source === f.secondBreaker &&
      a.payload?.runnerAbility === "paid_strength_bound_stealth_boost",
  );
  expect(cardCounterAmount(alt, f.stealthSources[0]!, "bit")).toBe(0);
  expect(cardCounterAmount(alt, f.stealthSources[1]!, "bit")).toBe(4);
  const chosen = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  expect(
    getLegalActions(chosen, "runner").some((a) => a.source === f.secondBreaker),
  ).toBe(false);
  expect(chosen.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(
    f.stealthSources.map((id) => cardCounterAmount(chosen, id, "bit")),
  ).toEqual([0, 0]);
});
