import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  breakCurrentSubroutine,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { patienceCorpDeck } from "../../test-fixtures/patience-fixture";
import type { GameState } from "@netgrid/shared";

const prometheus = 1322;
function fixture(iceDefinitionId: number, mixed = false) {
  let state = createGameAfterSetup({
    seed: "mw-prometheus-native",
    corpDeck: patienceCorpDeck,
    runnerDeck: {
      id: "mw-prometheus-native-runner",
      name: "MW Prometheus native",
      side: "runner",
      identity: 587,
      cards: [
        { id: prometheus, quantity: 1 },
        { id: 1046, quantity: 1 },
        { id: 595, quantity: 16 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  const primary = moveRunnerCardToGrip(state, prometheus);
  if (mixed) moveRunnerCardToGrip(state, 1046);
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === primary,
  );
  if (mixed)
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source!]?.definitionId === 1046,
    );
  return { before, state, ice, primary };
}

function strain(s: GameState, target: string) {
  return s.cardInstances[target]!.counters?.strain ?? 0;
}
function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
}

describe("MW-R78 Prometheus", () => {
  it.each([449, 456, 435])(
    "natively breaks different ICE classes using printed costs and adds strain only at completion (%s)",
    (iceDefinitionId) => {
      const f = fixture(iceDefinitionId);
      expect(f.state.runner.credits).toBe(f.before.runner.credits - 12);
      expect(
        getPlayerView(f.state, "runner").own.rig!.find(
          (c) => c.instanceId === f.primary,
        ),
      ).toMatchObject({
        strength: 5,
        memoryCost: 3,
        subtypes: ["icebreaker"],
      });
      let s = encounterIce(f.state, "hq", iceDefinitionId);
      const beforePump = s.runner.credits;
      const pump = getLegalActions(s, "runner").find(
        (a) => a.type === "pump_breaker" && a.source === f.primary,
      )!;
      expect(pump).toBeDefined();
      const wrongSide = applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        actionId: pump.actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: "prometheus-invalid-side",
      });
      expect(wrongSide.ok).toBe(false);
      s = apply(s, "runner", (a) => a.actionId === pump.actionId);
      expect(s.runner.credits).toBe(beforePump - 1);
      const initialCredits = s.runner.credits;
      const count = iceDefinitionId === 435 ? 2 : 1;
      for (let index = 0; index < count; index += 1)
        s = breakCurrentSubroutine(s, prometheus, index);
      expect(s.runner.credits).toBe(initialCredits - count);
      expect(strain(s, f.ice)).toBe(0);
      s = apply(s, "runner", (a) => a.type === "continue_run");
      expect(strain(s, f.ice)).toBe(1);
      for (const side of ["runner", "corp"] as const) {
        expect(
          getPlayerView(s, side).publicEvents.at(-1)?.publicPayload
            .counterMutations,
        ).toContainEqual(
          expect.objectContaining({
            counterType: "strain",
            amount: 1,
            before: 0,
            after: 1,
            scope: {
              kind: "installed_corp_card",
              serverId: "hq",
              area: "ice",
              positionKey: "ice:0",
            },
          }),
        );
      }
      assertReplay(f.before, s);
    },
  );

  it("does not award Prometheus strain for a complete but mixed-source break", () => {
    const f = fixture(435, true);
    let s = encounterIce(f.state, "hq", 435);
    s = breakCurrentSubroutine(s, 1046, 0);
    s = breakCurrentSubroutine(s, prometheus, 1);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    const actualSources = s.run?.breakerState?.brokenSubroutineBreakerByIndex;
    expect(actualSources?.[0]).not.toBe(f.primary);
    expect(actualSources?.[1]).toBe(f.primary);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(strain(s, f.ice)).toBe(0);
    assertReplay(f.before, s);
  });

  it("does not award strain when a subroutine was not broken", () => {
    const f = fixture(435);
    let s = encounterIce(f.state, "hq", 435);
    s = breakCurrentSubroutine(s, prometheus, 0);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    expect(strain(s, f.ice)).toBe(0);
    assertReplay(f.before, s);
  });
});
