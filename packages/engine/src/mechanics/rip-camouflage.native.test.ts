import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  applyAction,
} from "../index";
import {
  apply,
  cardCounterAmount,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  camouflage,
  camouflageEncounter,
  camoBoost,
  camoPass,
} from "../../../../tests/cards/camouflage/fixture";

it.each([false, true])(
  "passes without becoming a breaker using exactly five stealth bits, Dreff %s",
  (temporary) => {
    const f = camouflageEncounter(5, temporary);
    let s = f.encounter;
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.payload?.runnerAbility === camoPass,
      ),
    ).toBe(false);
    for (let i = 0; i < 2; i++)
      s = apply(
        s,
        "runner",
        (a) => a.payload?.runnerAbility === camoBoost && a.source === f.breaker,
      );
    expect(s.cardInstances[f.breaker]?.strengthModifier).toBe(2);
    expect(s.runner.credits).toBe(11);
    expect(s.run?.badPublicityCredits).toBe(2);
    expect(cardCounterAmount(s, f.stealthSources[0]!, "bit")).toBe(1);
    const before = s;
    const offer = getPlayerView(before, "runner").legalActions.find(
      (a) => a.payload?.runnerAbility === camoPass,
    )!;
    expect(offer.costs).toEqual([{ credits: 1 }]);
    expect(offer.payload?.sourceDefinitionId).toBe(camouflage);
    s = apply(before, "runner", (a) => a.actionId === offer.actionId);
    expect(s.runner.credits).toBe(11);
    expect(cardCounterAmount(s, f.stealthSources[0]!, "bit")).toBe(0);
    expect(s.cardInstances[f.breaker]?.strengthModifier).toBe(0);
    expect(s.run?.lastIcePassage?.kind).toBe("bypassed");
    expect(s.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
    expect(JSON.stringify(getPlayerView(s, "runner"))).not.toContain(
      f.secondCopy,
    );
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    const stale = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: before.stateVersion,
      idempotencyKey: "camo-stale",
    });
    expect(stale.ok).toBe(false);
  },
);

it.each([0, 4])(
  "does not buy a pass out of available normal credits when only %i stealth bits are available",
  (bits) => {
    const f = camouflageEncounter(bits);
    let s = f.encounter;
    for (let i = 0; i < Math.floor(bits / 2); i++)
      s = apply(
        s,
        "runner",
        (a) => a.payload?.runnerAbility === camoBoost && a.source === f.breaker,
      );
    expect(s.runner.credits).toBe(11);
    expect(s.run?.badPublicityCredits).toBe(2);
    const available = getLegalActions(s, "runner");
    expect(
      available.some(
        (a) =>
          a.payload?.runnerAbility === camoPass ||
          a.payload?.runnerAbility === camoBoost,
      ),
    ).toBe(false);
    const failed = apply(s, "runner", (a) => a.type === "continue_run");
    expect(failed.run).toBeUndefined();
    expect(failed.winner).toBeNull();
  },
);
