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
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  approachVariableCode,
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
