import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  gladiator,
  gladiatorEncounter,
} from "../../../../../tests/cards/gladiator-2-0/fixture";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 3].map((amount) => ({ temporary, amount })),
  ),
)(
  "Gladiator 2.0 resolves exactly $amount damage (temporary $temporary)",
  ({ temporary, amount }) => {
    const { before, approach, encounter, ice, secondCopy, breaker, server } =
      gladiatorEncounter({ amount, temporary });
    const runnerApproach = getPlayerView(approach, "runner");
    expect(JSON.stringify(runnerApproach)).not.toContain(secondCopy);
    expect(
      runnerApproach.servers.find((f) => f.id === server)?.ice[0]?.definitionId,
    ).toBeUndefined();
    expect(encounter.corp.credits).toBe(0);
    expect(encounter.run?.encounteredIceId).toBe(ice);
    expect(encounter.cardInstances[ice]?.definitionId).toBe(gladiator);
    expect(encounter.cardInstances[ice]?.rezzed).toBe(!temporary);
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(encounter, side).run?.encounteredIce?.effectiveRunQuote
          ?.subroutines,
      ).toMatchObject([
        { type: "do_damage", amount, damageType: "net" },
        { type: "end_the_run" },
      ]);
    }
    const grip = encounter.runner.grip.length;
    expect(grip).toBeGreaterThanOrEqual(amount);
    const numbered = buildMatchPlayerOffer(
      getPlayerView(encounter, "runner"),
    ).legalActions.find((a) => a.type === "continue_run");
    if (!numbered) throw Error("missing numbered encounter continuation");
    expect(typeof numbered.actionId).toBe("number");
    const binding = bindMatchActionOffer(encounter, {
      matchId: encounter.matchId,
      side: "runner",
      actionId: numbered.actionId,
      clientKnownStateVersion: encounter.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "gladiator-2-0-numbered-resolve",
    });
    if (!("action" in binding)) throw Error(binding.errorCode);
    const result = applyAction(encounter, binding.action);
    if (!result.ok) throw Error(result.error.message);
    const finished = result.state;
    expect(finished.randomCounter).toBe(encounter.randomCounter + amount);
    expect(
      applyAction(finished, {
        ...binding.action,
        idempotencyKey: "stale-gladiator-2-0",
      }).ok,
    ).toBe(false);
    expect(finished.runner.grip.length).toBe(grip - amount);
    const lostCards = encounter.runner.grip.filter((id) => !finished.runner.grip.includes(id));
    expect(lostCards).toHaveLength(amount);
    expect(finished.runner.heap.filter((id) => !encounter.runner.heap.includes(id)).sort()).toEqual([...lostCards].sort());
    for (const id of lostCards) expect(finished.cardInstances[id]?.zone).toEqual({ side: "runner", zone: "heap" });
    expect(finished.runner.coreDamage).toBe(encounter.runner.coreDamage);
    expect(finished.run).toBeUndefined();
    expect(cardCounterAmount(finished, breaker, "rip")).toBe(
      amount ? amount - 1 : 0,
    );
    if (temporary) expect(finished.corp.archives).toContain(ice);
    const replay = replayEvents(
      before,
      finished.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
  },
);

it("uses the rules of the actual Gladiator printing, not its same-named predecessor", () => {
  for (const [definitionId, expected] of [
    [1120, 1],
    [gladiator, 3],
  ] as const) {
    const { encounter } = gladiatorEncounter({ amount: 3, definitionId });
    const finished = apply(
      encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(finished.runner.grip.length).toBe(
      encounter.runner.grip.length - expected,
    );
  }
});
