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
import { jackEncounter } from "../../../../../tests/cards/jack-the-ripper/fixture";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 2].map((amount) => ({ temporary, amount })),
  ),
)(
  "resolves two independent packets ($amount each, temporary $temporary)",
  ({ temporary, amount }) => {
    const { before, encounter, ice, breaker, secondBreaker, secondCopy } =
      jackEncounter({ amount, temporary });
    expect(encounter.corp.credits).toBe(0);
    expect(encounter.run?.encounteredIceId).toBe(ice);
    for (const side of ["corp", "runner"] as const) {
      const shown = getPlayerView(encounter, side);
      if (side === "runner")
        expect(JSON.stringify(shown)).not.toContain(secondCopy);
      expect(
        shown.run?.encounteredIce?.effectiveRunQuote?.subroutines,
      ).toMatchObject([
        { type: "do_damage", amount, damageType: "net" },
        { type: "do_damage", amount, damageType: "core" },
        { type: "end_the_run" },
      ]);
    }
    const after = apply(encounter, "runner", (a) => a.type === "continue_run");
    expect(after.runner.grip).toHaveLength(
      encounter.runner.grip.length - 2 * amount,
    );
    const lostCards = encounter.runner.grip.filter((id) => !after.runner.grip.includes(id));
    expect(lostCards).toHaveLength(2 * amount);
    expect(after.runner.heap.filter((id) => !encounter.runner.heap.includes(id)).sort()).toEqual([...lostCards].sort());
    for (const id of lostCards) expect(after.cardInstances[id]?.zone).toEqual({ side: "runner", zone: "heap" });
    expect(after.randomCounter).toBe(encounter.randomCounter + 2 * amount);
    expect(after.runner.coreDamage).toBe(encounter.runner.coreDamage + amount);
    expect(after.run).toBeUndefined();
    expect(cardCounterAmount(after, breaker, "rip")).toBe(
      amount ? amount - 1 : 0,
    );
    expect(cardCounterAmount(after, secondBreaker, "rip")).toBe(amount ? 1 : 0);
    if (temporary) expect(after.corp.archives).toContain(ice);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);

it.each([false, true])(
  "charges a numbered break of the core packet only and delays marking (Dreff %s)",
  (temporary) => {
    const { encounter, breaker } = jackEncounter({
      amount: 2,
      temporary,
      credits: 6,
    });
    let state = encounter;
    for (let i = 0; i < 4; i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const actions = buildMatchPlayerOffer(
      getPlayerView(state, "runner"),
    ).legalActions.filter((a) => a.type === "break_subroutine");
    expect(actions).toHaveLength(3);
    const core = actions[1]!;
    expect(core.costs).toEqual([{ credits: 2 }]);
    const binding = bindMatchActionOffer(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: core.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "jack-break-core-packet",
    });
    if (!("action" in binding)) throw Error(binding.errorCode);
    const result = applyAction(state, binding.action);
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.credits).toBe(0);
    expect(cardCounterAmount(result.state, breaker, "rip")).toBe(1);
    expect(
      applyAction(result.state, {
        ...binding.action,
        idempotencyKey: "jack-stale",
      }).ok,
    ).toBe(false);
    const after = apply(
      result.state,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(after.runner.grip).toHaveLength(state.runner.grip.length - 2);
    const lostCards = state.runner.grip.filter((id) => !after.runner.grip.includes(id));
    expect(lostCards).toHaveLength(2);
    expect(after.runner.heap.filter((id) => !state.runner.heap.includes(id)).sort()).toEqual([...lostCards].sort());
    expect(after.runner.coreDamage).toBe(state.runner.coreDamage);
    expect(cardCounterAmount(after, breaker, "rip")).toBe(2);
    expect(after.run).toBeUndefined();
  },
);

it("uses the counter awarded by passing Gladiator 2.0 on Jack's inner ICE", () => {
  const { before, encounter, outerIce, ice, breaker } = jackEncounter({
    credits: 5,
    outer: { definitionId: 1121, rezCost: 8 },
  });
  let state = encounter;
  expect(state.run?.encounteredIceId).toBe(outerIce);
  for (let i = 0; i < 3; i++)
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === breaker,
    );
  const etr = getPlayerView(state, "runner").legalActions.filter(
    (a) => a.type === "break_subroutine",
  )[1]!;
  state = apply(state, "runner", (a) => a.actionId === etr.actionId);
  expect(state.runner.credits).toBe(0);
  expect(cardCounterAmount(state, breaker, "rip")).toBe(0);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(state, breaker, "rip")).toBe(1);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  expect(state.corp.credits).toBe(0);
  const resolved = apply(state, "runner", (a) => a.type === "continue_run");
  expect(resolved.runner.grip).toHaveLength(state.runner.grip.length - 2);
  expect(resolved.runner.coreDamage).toBe(state.runner.coreDamage + 1);
  expect(resolved.run).toBeUndefined();
  expect(
    replayEvents(before, resolved.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(resolved));
});
