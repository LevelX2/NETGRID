import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  cardCounterAmount,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  ninjaEncounter,
  ninjaTrash,
  ninja,
} from "../../../../tests/cards/ninja/fixture";

it.each([
  { temporary: false, second: false },
  { temporary: true, second: false },
  { temporary: false, second: true },
])(
  "binds one public cost card and the current exact ICE, not a pass: %o",
  (mode) => {
    const f = ninjaEncounter(mode);
    let s = f.encounter;
    const actions = () =>
      getLegalActions(s, "runner").filter(
        (a) => a.payload?.runnerAbility === ninjaTrash,
      );
    expect(actions()).toEqual([]);
    for (let i = 0; i < 2; i++) {
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
      expect(s.runner.credits).toBe(11);
      expect(s.run?.badPublicityCredits).toBe(2);
    }
    const offers = actions();
    const cost = f.stealthSources[1]!;
    const offer = offers.find((a) => a.payload?.targetCardId === cost)!;
    expect(offers.length).toBeGreaterThanOrEqual(2);
    expect(offer.costs).toEqual([
      { credits: 0 },
      { trashInstalledCardId: cost },
    ]);
    const target = f.outerIce ?? f.ice;
    expect(offer.payload?.iceId).toBe(target);
    const before = s;
    s = apply(s, "runner", (a) => a.actionId === offer.actionId);
    expect(s.runner.heap).toContain(cost);
    expect(s.runner.credits).toBe(before.runner.credits);
    expect(s.run?.badPublicityCredits).toBe(before.run?.badPublicityCredits);
    expect(s.runner.rig.programs).toContain(f.stealthSources[0]);
    expect(s.runner.rig.programs).toContain(f.breaker);
    expect(s.corp.archives).toContain(target);
    expect(s.corp.hq).toContain(f.secondCopy);
    if (mode.second) expect(s.run?.approachedIceId).toBe(f.ice);
    expect(s.run?.lastIcePassage).toBeUndefined();
    expect(s.run?.hasPassedIce).not.toBe(true);
    expect(s.run?.fullyBrokenIceIds ?? []).not.toContain(target);
    expect(s.cardInstances[f.breaker]?.strengthModifier).toBe(0);
    const event = getPlayerView(s, "runner")
      .publicEvents.at(-1)
      ?.publicPayload.resolvedEffects?.find(
        (e) => e.kind === "runner_strength_bound_ice_trash",
      );
    expect(event).toMatchObject({
      sourceDefinitionId: ninja,
      cardDefinitionId: 491,
      paidCardDefinitionId: 247,
      paidCredits: 0,
    });
    for (const side of ["corp", "runner"] as const)
      expect(
        JSON.stringify(getPlayerView(s, side).publicEvents.slice(-1)),
      ).not.toContain(f.secondCopy);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    const stale = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: before.stateVersion,
      idempotencyKey: "ninja-stale",
    });
    expect(stale.ok).toBe(false);
  },
);

it("cannot substitute normal credits for the missing fourth Tarncredit", () => {
  const f = ninjaEncounter({ bits: 3 });
  const s = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  expect(cardCounterAmount(s, f.stealthSources[0]!, "bit")).toBe(1);
  expect(s.runner.credits).toBe(11);
  expect(
    getLegalActions(s, "runner").filter((a) => a.source === f.breaker),
  ).toEqual([]);
  const failed = apply(s, "runner", (a) => a.type === "continue_run");
  expect(failed.run).toBeUndefined();
  expect(failed.corp.archives).not.toContain(f.ice);
});
