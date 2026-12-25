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
  applyChoice,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
  breakCurrentSubroutine,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { maintenanceEntryFacts } from "../../game/view/maintenance-entry-facts";
import { publicInstallationOf } from "../../game/state/public-installation";
import { patienceCorpDeck } from "../../test-fixtures/patience-fixture";
import type { GameState } from "@netgrid/shared";

const prometheus = 1322;
function fixture(iceDefinitionId: number, mixed = false) {
  let state = createGameAfterSetup({
    seed: "mw-prometheus-native",
    corpDeck: {
      ...patienceCorpDeck,
      cards: [...patienceCorpDeck.cards, { id: 669, quantity: 1 }],
    },
    runnerDeck: {
      id: "mw-prometheus-native-runner",
      name: "MW Prometheus native",
      side: "runner",
      identity: 587,
      cards: [
        { id: prometheus, quantity: 2 },
        { id: 306, quantity: 1 },
        { id: 149, quantity: 1 },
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
  it("charges each full break once and retains wear over movement, run and turn boundaries", () => {
    const f = fixture(491);
    // The closed static-pump quote cannot certify a route with dynamic wear.
    expect(maintenanceEntryFacts(f.state, "hq")).toEqual({
      complete: false,
      reason: "unsupported_breaker_effect",
    });
    const outer = putCorpIceOnServer(f.state, "hq", 449);
    const overhaul = moveCorpCardToHq(f.state, 669);
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 449);
    s = breakCurrentSubroutine(s, prometheus, 0);
    expect(
      getPlayerView(s, "runner").run?.brokenSubroutineBreakerByIndex,
    ).toEqual({ 0: f.primary });
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(strain(s, outer)).toBe(1);
    expect(strain(s, f.primary)).toBe(1);
    expect(
      getPlayerView(s, "runner").run?.brokenSubroutineBreakerByIndex,
    ).toBeUndefined();
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = apply(s, "corp", (a) => a.type === "rez_ice");
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.primary,
      )?.strength,
    ).toBe(4);
    s = breakCurrentSubroutine(s, prometheus, 0);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(strain(s, f.ice)).toBe(1);
    expect(strain(s, f.primary)).toBe(2);
    s = apply(s, "runner", (a) => a.type === "jack_out");
    s = toCorpTurnFromRunnerMain(s);
    const repairs = getLegalActions(s, "corp").filter(
      (a) =>
        a.source === overhaul &&
        a.payload?.cardImplementationEffectKind === "repair_ice_counters",
    );
    expect(repairs.map((a) => a.payload?.targetCardId).sort()).toEqual(
      [outer, f.ice].sort(),
    );
    s = apply(
      s,
      "corp",
      (a) => a.source === overhaul && a.payload?.targetCardId === outer,
    );
    expect(strain(s, outer)).toBe(0);
    expect(strain(s, f.primary)).toBe(2);
    s = toRunnerTurnFromCorpMain(s);
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.primary,
      ),
    ).toMatchObject({ strength: 3, counters: { strain: 2 } });
    assertReplay(before, s);
  });

  it("requires pumps for all excess wear, resets only the pump and isolates installed copies", () => {
    const f = fixture(491);
    const copy = moveRunnerCardCopyToGrip(f.state, prometheus);
    f.state.runner.memoryLimit = 6;
    f.state.cardInstances[f.primary]!.counters = { strain: 6 };
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === copy,
    );
    s = encounterIce(s, "hq", 491);
    const card = (id: string) =>
      getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === id);
    const canBreak = (id: string) =>
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.payload?.breakerId === id,
      );
    const pump = () =>
      apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.primary,
      );
    expect(card(f.primary)).toMatchObject({ strength: 0, strengthDebt: 1 });
    expect(canBreak(f.primary)).toBe(false);
    expect(canBreak(copy)).toBe(true);
    s = pump();
    expect(card(f.primary)).toMatchObject({
      strength: 1,
      strengthAfterEncounter: 0,
      strengthDebtAfterEncounter: 1,
    });
    expect(s.eventLog.at(-1)?.publicPayload.breakerStrengthAfter).toBe(1);
    expect(canBreak(f.primary)).toBe(false);
    s = pump();
    expect(card(f.primary)?.strength).toBe(3);
    expect(canBreak(f.primary)).toBe(true);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "break_subroutine" && a.payload?.breakerId === f.primary,
    );
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(card(f.primary)).toMatchObject({
      strength: 0,
      strengthDebt: 2,
      counters: { strain: 7 },
    });
    expect(card(copy)?.strength).toBe(5);
    expect(strain(s, copy)).toBe(0);
    assertReplay(before, s);
  });

  it("publishes the actual pump strength with wear and a run-long Lockjaw bonus", () => {
    const f = fixture(491);
    const lockjaw = moveRunnerCardToGrip(f.state, 149);
    f.state.cardInstances[f.primary]!.counters = { strain: 6 };
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === lockjaw,
    );
    s = encounterIce(s, "hq", 491);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "trigger_ability" &&
        a.payload?.cardId === lockjaw &&
        a.payload?.targetCardId === f.primary,
    );
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.primary,
    );
    expect(s.runner.rig.programs).toContain(f.primary);
    const publicRef = publicInstallationOf(s, f.primary);
    expect(publicRef).not.toBe(f.primary);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(s, side);
      expect(view.publicEvents.at(-1)?.publicPayload.breakerStrengthAfter).toBe(
        3,
      );
      const rig = side === "runner" ? view.own.rig : view.opponent.rig;
      const reference = side === "runner" ? f.primary : publicRef;
      expect(rig?.find((c) => c.instanceId === reference)).toMatchObject({
        definitionId: prometheus,
        strength: 3,
        strengthAfterEncounter: 1,
      });
    }
    s = breakCurrentSubroutine(s, prometheus, 0);
    assertReplay(before, s);
  });

  it("preserves independent negative strength and clears wear on leaving play", () => {
    const f = fixture(435);
    f.state.cardInstances[f.primary]!.counters = {
      strain: 2,
      breaker_strength_penalty: 6,
    };
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 435);
    expect(
      getPlayerView(s, "runner").own.rig!.find(
        (c) => c.instanceId === f.primary,
      ),
    ).toMatchObject({ strength: -1, strengthDebt: 2 });
    expect(
      getLegalActions(s, "runner").some((a) => a.type === "break_subroutine"),
    ).toBe(false);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    if (s.pendingChoice)
      s = applyChoice(
        s,
        s.pendingChoice.side,
        s.pendingChoice.options.find((o) => o.value === f.primary)!.id,
      );
    expect(s.runner.heap).toContain(f.primary);
    expect(strain(s, f.primary)).toBe(0);
    assertReplay(before, s);
  });

  it("adds no wear when Inside Job bypasses the encounter", () => {
    const f = fixture(449);
    const event = moveRunnerCardToGrip(f.state, 306);
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === event &&
        a.payload?.serverId === "hq",
    );
    s = apply(s, "corp", (a) => a.type === "rez_ice");
    expect(s.eventLog.at(-1)?.publicPayload.runStartBypassAutoPassedIce).toBe(
      true,
    );
    expect(strain(s, f.ice)).toBe(0);
    expect(strain(s, f.primary)).toBe(0);
    assertReplay(before, s);
  });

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
      expect(strain(s, f.primary)).toBe(0);
      s = apply(s, "runner", (a) => a.type === "continue_run");
      expect(strain(s, f.ice)).toBe(1);
      expect(strain(s, f.primary)).toBe(1);
      expect(s.runner.rig.programs).toContain(f.primary);
      const publicRef = publicInstallationOf(s, f.primary);
      expect(publicRef).not.toBe(f.primary);
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(s, side);
        const rig = side === "runner" ? view.own.rig : view.opponent.rig;
        const reference = side === "runner" ? f.primary : publicRef;
        expect(rig?.find((c) => c.instanceId === reference)).toMatchObject({
          definitionId: prometheus,
          strength: 4,
          counters: { strain: 1 },
        });
        expect(
          view.publicEvents.at(-1)?.publicPayload.counterMutations,
        ).toContainEqual(
          expect.objectContaining({
            counterType: "strain",
            amount: 1,
            before: 0,
            after: 1,
            scope: {
              kind: "public_card",
              side: "runner",
              cardInstanceId: reference,
            },
          }),
        );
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
    expect(strain(s, f.primary)).toBe(0);
    assertReplay(f.before, s);
  });

  it("does not award strain when a subroutine was not broken", () => {
    const f = fixture(435);
    let s = encounterIce(f.state, "hq", 435);
    s = breakCurrentSubroutine(s, prometheus, 0);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    expect(strain(s, f.ice)).toBe(0);
    expect(strain(s, f.primary)).toBe(0);
    assertReplay(f.before, s);
  });
});
