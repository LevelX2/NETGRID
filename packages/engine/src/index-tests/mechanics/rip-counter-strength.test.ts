import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { observedDoorwayFixture } from "../../../../../tests/cards/observed-doorway/fixture";

function encounterQuote(
  f: ReturnType<typeof observedDoorwayFixture>,
  side: "corp" | "runner",
  definitionId: number,
) {
  const installation = f.encounter.cardInstances[f.ice]!.publicInstallation;
  expect(installation).toMatch(/^installed-position-v2:\d+$/);
  const ref = side === "corp" ? f.ice : installation;
  const view = getPlayerView(f.encounter, side);
  const ice = view.servers
    .find((server) => server.id === "rd")!
    .ice.find((card) => card.instanceId === ref);
  expect(ice).toMatchObject({
    known: true,
    definitionId,
    effectiveRunQuote: { iceInstanceId: ref },
  });
  expect(view.run?.encounteredIce?.instanceId).toBe(ref);
  if (side === "runner")
    expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.ice));
  return ice?.effectiveRunQuote;
}

const scalingIce = [
  { id: 1116, cost: 2, breaker: 226, secondBreaker: 248 },
  { id: 1134, cost: 3, breaker: 248, secondBreaker: 226 },
  { id: 1118, cost: 4, breaker: 1180, secondBreaker: 226 },
] as const;

it.each(
  scalingIce.flatMap((ice) =>
    (
      [
        [0, 0],
        [1, 0],
        [2, 1],
      ] as const
    ).map(([first, second]) => ({ ...ice, first, second })),
  ),
)(
  "ICE $id uses each counter on both public breakers ($first + $second)",
  ({ id, cost, breaker, secondBreaker, first, second }) => {
    const f = observedDoorwayFixture(false, id, breaker, {
      first,
      second: { definitionId: secondBreaker, counters: second },
    });
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - cost);
    for (const side of ["runner", "corp"] as const) {
      const quote = encounterQuote(f, side, id);
      expect(quote?.encounterStrength).toBe(first + second);
      expect(quote?.subroutines[0]?.type).toBe("end_the_run");
    }
    let s = f.encounter;
    for (let pump = 0; pump < first + second; pump++) {
      expect(
        getLegalActions(s, "runner").some(
          (a) => a.type === "break_subroutine" && a.source === f.breaker,
        ),
      ).toBe(false);
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    }
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeDefined();
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(first + 1);
    expect(cardCounterAmount(s, f.second!, "rip")).toBe(second);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);

it.each(scalingIce)(
  "ICE $id ends the run unconditionally even with no marks",
  ({ id, breaker }) => {
    const f = observedDoorwayFixture(false, id, breaker);
    expect(
      apply(f.encounter, "runner", (a) => a.type === "continue_run").run,
    ).toBeUndefined();
  },
);

it("Palisade cannot be broken by a decoder even when its effective strength is 0", () => {
  const f = observedDoorwayFixture(false, 1134, 226);
  expect(
    getLegalActions(f.encounter, "runner").some(
      (action) =>
        action.type === "break_subroutine" && action.source === f.breaker,
    ),
  ).toBe(false);
});

it.each([226, 248])(
  "Disassembler is not compatible with breaker %i even at strength zero",
  (decoder) => {
    const f = observedDoorwayFixture(false, 1118, decoder);
    expect(
      getLegalActions(f.encounter, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    ).toBe(false);
  },
);

it.each([0, 1, 3])(
  "Maze scales and stops a run only on a prior RIP mark (%i)",
  (first) => {
    const f = observedDoorwayFixture(false, 1129, 226, { first });
    const quote = encounterQuote(f, "runner", 1129);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 3);
    expect(quote?.encounterStrength).toBe(first);
    expect(quote?.subroutines[0]?.runnerIcebreakerCounterConditionMet).toBe(
      first > 0,
    );
    const next = apply(
      f.encounter,
      "runner",
      (action) => action.type === "continue_run",
    );
    expect(next.run === undefined).toBe(first > 0);
    expect(
      replayEvents(f.before, next.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("removing a RIP marker costs one click and one credit and rejects stale or unaffordable offers", () => {
  const f = observedDoorwayFixture(false, 1129, 226, {
    first: 2,
    second: { definitionId: 248, counters: 1 },
  });
  const state = f.before;
  const isRemoval = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.payload?.runnerAbility === "remove_icebreaker_rip_counter";
  const offer = getLegalActions(state, "runner").find(
    (a) => isRemoval(a) && a.source === f.breaker,
  )!;
  expect(offer.costs).toEqual([{ clicks: 1, credits: 1 }]);
  for (const resource of ["clicks", "credits"] as const) {
    const insufficient = structuredClone(state);
    insufficient.runner[resource] = 0;
    expect(getLegalActions(insufficient, "runner").some(isRemoval)).toBe(false);
  }
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "rip-stale-removal",
    }).ok,
  ).toBe(false);
  const paid = apply(state, "runner", (a) => a.actionId === offer.actionId);
  expect(cardCounterAmount(paid, f.breaker, "rip")).toBe(1);
  expect(cardCounterAmount(paid, f.second!, "rip")).toBe(1);
  expect(paid.runner.credits).toBe(state.runner.credits - 1);
  expect(paid.runner.clicks).toBe(state.runner.clicks - 1);
  expect(
    replayEvents(state, paid.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(paid));
});

it.each(
  [
    { id: 1114, cost: 4, breaker: 248 },
    { id: 1120, cost: 5, breaker: 1180 },
  ].flatMap((card) => [0, 1].map((index) => ({ ...card, index }))),
)(
  "ICE $id breaks each subroutine independently (break $index)",
  ({ id, cost, breaker, index }) => {
    const f = observedDoorwayFixture(false, id, breaker, { first: 2 });
    const quote = encounterQuote(f, "runner", id);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - cost);
    expect(quote?.encounterStrength).toBe(2);
    expect(quote?.subroutines).toMatchObject([
      { type: "do_damage", damageType: "net", amount: 1, preventable: true },
      { type: "end_the_run" },
    ]);
    let state = f.encounter;
    for (let pump = 0; pump < 2; pump++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.breaker &&
        a.payload?.subroutineIndex === index,
    );
    expect(cardCounterAmount(state, f.breaker, "rip")).toBe(2);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run !== undefined).toBe(index === 1);
    expect(state.runner.grip.length).toBe(
      f.before.runner.grip.length - (index === 1 ? 1 : 0),
    );
    expect(cardCounterAmount(state, f.breaker, "rip")).toBe(3);
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

it.each([false, true])(
  "Sparticus binds brain damage and run end to the same third subroutine (break=%s)",
  (breakThird) => {
    const f = observedDoorwayFixture(false, 1141, 1180, { first: 2 });
    const quote = encounterQuote(f, "runner", 1141);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 9);
    expect(quote?.encounterStrength).toBe(2);
    expect(quote?.subroutines).toMatchObject([
      { type: "do_damage", damageType: "core", amount: 1 },
      { type: "do_damage", damageType: "core", amount: 1 },
      {
        type: "do_damage",
        damageType: "core",
        amount: 1,
        endRunAfterDamage: true,
      },
    ]);
    let state = f.encounter;
    if (breakThird) {
      for (let pump = 0; pump < 2; pump++)
        state = apply(
          state,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        );
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === 2,
      );
    }
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run !== undefined).toBe(breakThird);
    expect(state.runner.coreDamage).toBe(breakThird ? 2 : 3);
    expect(cardCounterAmount(state, f.breaker, "rip")).toBe(breakThird ? 3 : 2);
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

it("Sparticus ends the run even after the third damage packet is fully prevented", () => {
  const f = observedDoorwayFixture(false, 1141, 1180, {
    first: 0,
    second: { definitionId: 144, counters: 0 },
  });
  let state = f.encounter;
  for (let index = 0; index < 3; index++) {
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.imminentEvent?.eventType).toBe("damage");
    const shield = state.pendingChoice?.options.find((o) =>
      o.label.includes("Enterprise"),
    );
    expect(shield).toBeDefined();
    state = applyChoice(state, "runner", shield!.id);
    expect(state.runner.coreDamage).toBe(0);
  }
  if (state.run?.phase === "encounter_ice") {
    const offer = getLegalActions(state, "runner").find(
      (a) => a.type === "continue_run",
    );
    expect(offer?.payload?.encounterWillEndRun).toBe(true);
    state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.coreDamage).toBe(0);
  expect(state.runner.credits).toBe(f.before.runner.credits - 3);
  const receipts = getPlayerView(state, "runner").publicEvents.flatMap(
    (event) => event.publicPayload.resolvedEffects ?? [],
  );
  expect(
    receipts.filter(
      (effect) => effect.sourceDefinitionId === 1141 && effect.endedRun,
    ),
  ).toMatchObject([{ subroutineIndex: 2, endedRun: true }]);
  expect(
    replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
