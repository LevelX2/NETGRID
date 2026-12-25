import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  validateGameState,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { quoteBreakSubroutineCostModifiers } from "../../ability-engine/break-subroutine-cost-modifiers";
import {
  apply,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  approachVariableCode,
  dreffVariableAccessFixture,
  pumpVariableDecoder,
  variableAccessFixture,
} from "../../../../../tests/cards/variable-access-code/fixture";

const breakOffers = (
  state: ReturnType<typeof variableAccessFixture>["encounter"],
  source: string,
) =>
  getLegalActions(state, "runner").filter(
    (a) => a.type === "break_subroutine" && a.source === source,
  );

it.each([
  [0, 0, 1],
  [1, 0, 2],
  [2, 1, 4],
] as const)(
  "quotes and pays for exactly the current Icebreaker markers (%d + %d → %d credits)",
  (first, second, cost) => {
    const f = variableAccessFixture({
      marks: [first, second],
      nonBreakerMarks: 2,
    });
    expect(f.encounter.corp.credits).toBe(0);
    expect(breakOffers(f.encounter, f.primary)).toHaveLength(0);
    for (const side of ["runner", "corp"] as const) {
      const before = getPlayerView(f.approach, side).servers.find(
        (s) => s.id === "rd",
      )?.ice[0];
      if (side === "runner") expect(before?.definitionId).toBeUndefined();
      const quote = getPlayerView(f.encounter, side).run?.encounteredIce
        ?.effectiveRunQuote;
      expect(quote?.subroutines).toMatchObject([{ type: "end_the_run" }]);
      expect(quote?.encounterStrength).toBe(2);
      expect(quote?.breakSubroutineAdditionalCostPerSubroutine ?? 0).toBe(
        cost - 1,
      );
    }
    const pumped = pumpVariableDecoder(f.encounter, f.primary);
    expect(pumped.runner.credits).toBe(4);
    const [offer] = breakOffers(pumped, f.primary);
    expect(offer?.costs).toEqual([{ credits: cost }]);
    expect(offer?.payload?.breakSubroutineBaseCost).toBe(1);
    const paid = apply(pumped, "runner", (a) => a.actionId === offer?.actionId);
    expect(pumped.runner.credits - paid.runner.credits).toBe(cost);
    expect(cardCounterAmount(paid, f.primary, "rip")).toBe(first);
    expect(cardCounterAmount(paid, f.secondary, "rip")).toBe(second);
    expect(breakOffers(paid, f.primary)).toHaveLength(0);
    const passed = apply(paid, "runner", (a) => a.type === "continue_run");
    expect(passed.run).toBeDefined();
    expect(cardCounterAmount(passed, f.primary, "rip")).toBe(first + 1);
    expect(cardCounterAmount(passed, f.secondary, "rip")).toBe(second);
    expect(
      replayEvents(f.before, passed.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(passed));
  },
);

it("does not offer or accept the four-credit break with only three credits", () => {
  const f = variableAccessFixture();
  const funded = pumpVariableDecoder(f.encounter, f.primary);
  const [quoted] = breakOffers(funded, f.primary);
  expect(quoted).toBeDefined();
  const short = pumpVariableDecoder(
    variableAccessFixture({ credits: 5 }).encounter,
    f.primary,
  );
  expect(short.runner.credits).toBe(3);
  expect(short.run?.badPublicityCredits ?? 0).toBe(0);
  expect(breakOffers(short, f.primary)).toHaveLength(0);
  const denied = applyAction(short, {
    matchId: short.matchId,
    side: "runner",
    actionId: quoted!.actionId,
    clientKnownStateVersion: short.stateVersion,
    idempotencyKey: "rip-underfunded",
  });
  expect(denied.ok).toBe(false);
  expect(
    apply(short, "runner", (a) => a.type === "continue_run").run,
  ).toBeUndefined();
});

it("re-quotes from the new board after use and removal; old offers cannot be replayed", () => {
  const f = variableAccessFixture({ marks: [0, 0], credits: 20 });
  let state = pumpVariableDecoder(f.encounter, f.primary);
  const [first] = breakOffers(state, f.primary);
  expect(first?.costs).toEqual([{ credits: 1 }]);
  state = apply(state, "runner", (a) => a.actionId === first!.actionId);
  expect(cardCounterAmount(state, f.primary, "rip")).toBe(0);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(state, f.primary, "rip")).toBe(1);
  state = apply(state, "runner", (a) => a.type === "jack_out");
  const next = approachVariableCode(state);
  const second = pumpVariableDecoder(next, f.primary);
  expect(breakOffers(second, f.primary)[0]?.costs).toEqual([{ credits: 2 }]);
  const stale = applyAction(second, {
    matchId: second.matchId,
    side: "runner",
    actionId: first!.actionId,
    clientKnownStateVersion: first!.expiresAtStateVersion,
    idempotencyKey: "rip-stale",
  });
  expect(stale.ok).toBe(false);
  state = apply(
    state,
    "runner",
    (a) =>
      a.source === f.primary &&
      a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
  );
  expect(cardCounterAmount(state, f.primary, "rip")).toBe(0);
  const after = pumpVariableDecoder(approachVariableCode(state), f.primary);
  expect(breakOffers(after, f.primary)[0]?.costs).toEqual([{ credits: 1 }]);
});

it("charges exactly four credits for the funded break against Dreff's temporary ICE", () => {
  const f = dreffVariableAccessFixture();
  const funded = pumpVariableDecoder(f.encounter, f.primary);
  expect(funded.runner.credits).toBe(4);
  const [offer] = breakOffers(funded, f.primary);
  const paid =
    offer && apply(funded, "runner", (a) => a.actionId === offer.actionId);
  expect({ offer: offer?.costs, remaining: paid?.runner.credits }).toEqual({
    offer: [{ credits: 4 }],
    remaining: 0,
  });
});

it("does not offer or accept Dreff's four-credit break with only three credits", () => {
  const f = dreffVariableAccessFixture({ credits: 5 });
  const short = pumpVariableDecoder(f.encounter, f.primary);
  const funded = pumpVariableDecoder(
    dreffVariableAccessFixture().encounter,
    f.primary,
  );
  const [quoted] = breakOffers(funded, f.primary);
  if (!quoted) throw Error("funded break missing");
  expect(short.runner.credits).toBe(3);
  const attempted = applyAction(short, {
    matchId: short.matchId,
    side: "runner",
    actionId: quoted.actionId,
    clientKnownStateVersion: short.stateVersion,
    idempotencyKey: "dreff-rip-underfunded",
  });
  expect({
    offers: breakOffers(short, f.primary).map((a) => a.costs),
    accepted: attempted.ok,
  }).toEqual({ offers: [], accepted: false });
});

it.each([0, 3])(
  "binds Dreff's public temporary quote, numbered offer, payment and cleanup (%i extra credits)",
  (extra) => {
    const first = extra ? 2 : 0;
    const second = extra ? 1 : 0;
    const f = dreffVariableAccessFixture({ marks: [first, second] });
    const checkReplay = (state: typeof f.before) => {
      expect(validateGameState(state).ok).toBe(true);
      const replay = replayEvents(
        f.before,
        state.eventLog.slice(f.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    };
    expect(f.encounter.cardInstances[f.ice]).toMatchObject({
      faceup: true,
      rezzed: false,
      zone: { side: "special", zone: "set_aside", visibility: "public" },
    });
    expect(f.encounter.corp.servers.find((s) => s.id === "r1")?.ice).toEqual(
      [],
    );
    expect(breakOffers(f.encounter, f.primary)).toHaveLength(0);
    for (const [state, id] of [
      [f.approach, f.ice],
      [f.encounter, f.otherCopy],
    ] as const) {
      expect(quoteBreakSubroutineCostModifiers(state, id).modifiers).toEqual(
        [],
      );
    }
    const pumped = pumpVariableDecoder(f.encounter, f.primary);
    const position = pumped.specialZones!.setAside.indexOf(f.ice);
    expect(position).toBeGreaterThanOrEqual(0);
    const tempRef = `hs${position.toString(36)}`;
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(pumped, side);
      const ice = view.run?.encounteredIce;
      const ref = side === "runner" ? tempRef : f.ice;
      expect(ice).toMatchObject({
        instanceId: ref,
        known: true,
        definitionId: 1142,
        rezzed: false,
        effectiveRunQuote: { iceInstanceId: ref },
      });
      expect(ice?.effectiveRunQuote?.subroutines).toMatchObject([
        { type: "end_the_run" },
      ]);
      expect(
        ice?.effectiveRunQuote?.breakSubroutineAdditionalCostPerSubroutine ?? 0,
      ).toBe(extra);
      expect(
        ice?.effectiveRunQuote?.breakSubroutineCostSourceDefinitionIds ?? [],
      ).toEqual(extra ? [1142] : []);
      if (side === "runner") {
        for (const data of [view, buildMatchPlayerOffer(view)]) {
          const wire = JSON.stringify(data);
          expect(wire).not.toContain(f.otherCopy);
          expect(wire).not.toContain(f.secret);
          expect(wire).not.toContain(JSON.stringify(f.ice));
        }
        expect(
          buildMatchPlayerOffer(view).legalActions.filter(
            (a) => a.type === "break_subroutine",
          ),
        ).toMatchObject([
          {
            costs: [{ credits: 1 + extra }],
            payload: {
              iceId: tempRef,
              breakerId: f.primary,
              subroutineIndex: 0,
            },
          },
        ]);
      }
    }
    const numbered = buildMatchPlayerOffer(
      getPlayerView(pumped, "runner"),
    ).legalActions.find((a) => a.type === "break_subroutine");
    if (!numbered) throw Error("missing numbered break");
    const binding = bindMatchActionOffer(pumped, {
      matchId: pumped.matchId,
      side: "runner",
      actionId: numbered.actionId,
      clientKnownStateVersion: pumped.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "dreff-numbered-break",
    });
    if (!("action" in binding)) throw Error(binding.errorCode);
    const [offer] = breakOffers(pumped, f.primary);
    expect(binding.action.actionId).toBe(offer?.actionId);
    expect(offer?.payload).toMatchObject({
      iceId: f.ice,
      breakerId: f.primary,
      subroutineIndex: 0,
    });
    expect(offer?.payload?.breakSubroutineBaseCost).toBe(1);
    expect(offer?.costs).toEqual([{ credits: 1 + extra }]);
    const result = applyAction(pumped, binding.action);
    if (!result.ok) throw Error(result.error.message);
    const paid = result.state;
    expect(paid.runner.credits).toBe(3 - extra);
    expect(cardCounterAmount(paid, f.primary, "rip")).toBe(first);
    expect(cardCounterAmount(paid, f.secondary, "rip")).toBe(second);
    expect(breakOffers(paid, f.primary)).toEqual([]);
    let passed = apply(paid, "runner", (a) => a.type === "continue_run");
    expect(cardCounterAmount(passed, f.primary, "rip")).toBe(first + 1);
    expect(cardCounterAmount(passed, f.secondary, "rip")).toBe(second);
    expect(passed.corp.archives.filter((id) => id === f.ice)).toHaveLength(1);
    expect(passed.specialZones?.setAside ?? []).not.toContain(f.ice);
    expect(passed.corp.hq).toEqual(
      expect.arrayContaining([f.otherCopy, f.secret]),
    );
    expect(quoteBreakSubroutineCostModifiers(passed, f.ice).modifiers).toEqual(
      [],
    );
    if (passed.run?.phase !== "access")
      passed = apply(passed, "runner", (a) => a.type === "continue_run");
    expect(passed.run).toMatchObject({ successful: true, phase: "access" });
    checkReplay(passed);

    const fail = apply(pumped, "runner", (a) => a.type === "continue_run");
    expect(fail.run).toBeUndefined();
    expect(fail.runner.credits).toBe(4);
    expect(fail.corp.archives).toContain(f.ice);
    expect(fail.specialZones?.setAside ?? []).not.toContain(f.ice);
    expect(cardCounterAmount(fail, f.primary, "rip")).toBe(first + 1);
    checkReplay(fail);
  },
);
