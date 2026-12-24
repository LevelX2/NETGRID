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
  redirectorCases,
  redirectorEncounter,
} from "../../../../tests/cards/redirector/fixture";

it.each([
  ["gate", false],
  ["wall", false],
  ["sentry", false],
  ["wall", true],
] as const)(
  "quotes and spends the correct all-Stealth price for %s, temporary %s",
  (family, temporary) => {
    const c = redirectorCases[family];
    const f = redirectorEncounter(family, c.strength + c.breakPrice, temporary);
    let s = f.encounter;
    expect(s.run?.encounteredIceId).toBe(f.ice);
    expect(s.cardInstances[f.ice]?.definitionId).toBe(c.definitionId);
    const stealthBalance = () => f.stealthSources.reduce((sum, id) => sum + cardCounterAmount(s, id, "bit"), 0);
    expect(stealthBalance()).toBe(c.strength + c.breakPrice);
    const matchingBreaks = () =>
      getLegalActions(s, "runner").filter(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      );
    if (c.strength > 0) expect(matchingBreaks()).toEqual([]);
    for (let i = 0; i < c.strength; i++) {
      const pump = getLegalActions(s, "runner").find(
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      )!;
      expect(pump.costs).toEqual([{ credits: 1 }]);
      s = apply(s, "runner", (a) => a.actionId === pump.actionId);
      expect(stealthBalance()).toBe(c.strength + c.breakPrice - i - 1);
      expect(s.runner.credits).toBe(12);
      expect(s.run?.badPublicityCredits).toBe(2);
    }
    const [offer, ...other] = matchingBreaks();
    expect(other).toEqual([]);
    expect(offer!.costs).toEqual([{ credits: c.breakPrice }]);
    expect(offer!.payload?.cardImplementationAbilityKey).toBe(
      family === "sentry"
        ? "stealth_break_sentry"
        : "stealth_break_code_gate_or_wall",
    );
    expect(stealthBalance()).toBe(c.breakPrice);
    expect(s.run?.brokenSubroutineIndexes ?? []).toEqual([]);
    const before = s;
    s = apply(s, "runner", (a) => a.actionId === offer!.actionId);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(s.runner.credits).toBe(12);
    expect(s.run?.badPublicityCredits).toBe(2);
    expect(
      f.stealthSources.map((id) => cardCounterAmount(s, id, "bit")),
    ).toEqual([0, 0]);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-1);
      expect(
        events[0]?.publicPayload.resolvedEffects?.some(
          (e) => e.reason === "icebreaker_payment",
        ),
      ).toBe(true);
      expect(JSON.stringify(events)).not.toContain(f.secondCopy);
    }
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run?.fullyBrokenIceIds).toContain(f.ice);
    expect(s.cardInstances[f.breaker]?.strengthModifier).toBe(0);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    const stale = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: offer!.actionId,
      clientKnownStateVersion: before.stateVersion,
      idempotencyKey: "redirector-stale",
    });
    expect(stale.ok).toBe(false);
  },
);

it.each(["gate", "wall", "sentry"] as const)(
  "cannot substitute regular credits for the final missing Stealth credit against %s",
  (family) => {
    const c = redirectorCases[family];
    const f = redirectorEncounter(family, c.strength + c.breakPrice - 1);
    let s = f.encounter;
    for (let i = 0; i < c.strength; i++)
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    expect(s.runner.credits).toBe(12);
    expect(s.run?.badPublicityCredits).toBe(2);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    ).toBe(false);
    const ended = apply(s, "runner", (a) => a.type === "continue_run");
    expect(ended.run).toBeUndefined();
    expect(ended.winner).toBeNull();
  },
);
