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
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
  toCorpTurnFromRunnerMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  patienceCorpDeck,
  finishPatienceRun,
} from "../../test-fixtures/patience-fixture";
import {
  RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
  RUNNER_RUN_COUNTER_BYPASS_APPROACH,
} from "../../game/run/runner-run-counter-bypass";
import type { GameState } from "@netgrid/shared";

const ghostTown = 1323;
function setup(iceCount = 1) {
  let s = createGameAfterSetup({
    seed: "mw-ghost-town-native",
    corpDeck: patienceCorpDeck,
    runnerDeck: {
      id: "mw-ghost-town-native",
      name: "Ghost Town native",
      side: "runner",
      identity: 587,
      cards: [
        { id: ghostTown, quantity: 2 },
        { id: 595, quantity: 20 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 30;
  s.runner.credits = 30;
  const inner = putCorpIceOnServer(s, "hq", 449);
  const outer = iceCount > 1 ? putCorpIceOnServer(s, "hq", 456) : undefined;
  s = toRunnerTurnFromCorpMain(s);
  const source = moveRunnerCardToGrip(s, ghostTown);
  const before = structuredClone(s);
  s = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { s, before, source, inner, outer };
}
function start(s: GameState, serverId: "archives" | "hq") {
  return apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
}
function marker(s: GameState, source: string) {
  return s.cardInstances[source]!.counters?.virus ?? 0;
}
function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(after),
  });
}

describe("MW-R79 Geisterstadt", () => {
  it("earns only after successful Archives runs, pays two ordinary virus counters, and keeps unknown approached ICE private", () => {
    const f = setup();
    expect(f.s.runner.credits).toBe(f.before.runner.credits - 9);
    expect(f.s.runner.memoryUsed).toBe(2);
    let s = f.s;
    for (let count = 1; count <= 2; count += 1) {
      s = start(s, "archives");
      expect(s.pendingChoice?.source).not.toBe(
        RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
      );
      s = finishPatienceRun(s);
      expect(marker(s, f.source)).toBe(count);
    }
    s = start(s, "hq");
    expect(s.pendingChoice?.source).toBe(RUNNER_RUN_COUNTER_BYPASS_ALLOCATE);
    expect(getPlayerView(s, "runner").pendingChoice?.presentationKey).toBe(
      "run_counter_bypass_allocate",
    );
    expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
      "spend_0",
      "spend_1",
    ]);
    const choice = s.pendingChoice!;
    const legal = getLegalActions(s, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        clientKnownStateVersion: s.stateVersion,
        actionId: legal.actionId,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: ["spend_2"],
        },
      }).ok,
    ).toBe(false);
    s = applyChoice(s, "runner", "spend_1");
    expect(marker(s, f.source)).toBe(0);
    expect(s.pendingChoice?.source).toBe(RUNNER_RUN_COUNTER_BYPASS_APPROACH);
    const view = getPlayerView(s, "runner");
    expect(view.pendingChoice?.presentationKey).toBe(
      "run_counter_bypass_approach",
    );
    expect(JSON.stringify(view.pendingChoice)).not.toContain(f.inner);
    expect(
      view.pendingChoice?.options.find((o) => o.id === "bypass"),
    ).toMatchObject({
      metadata: { targetServerId: "hq", targetIcePosition: 0 },
    });
    s = applyChoice(s, "runner", "bypass");
    expect(s.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(0);
    expect(s.run?.fullyBrokenIceIds ?? []).not.toContain(f.inner);
    expect(s.cardInstances[f.inner]!.rezzed).toBe(false);
    expect(
      getPlayerView(s, "runner").publicEvents.at(-1)?.publicPayload
        .resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "bypass_ice",
        sourceDefinitionId: ghostTown,
        serverId: "hq",
        icePosition: 1,
      }),
    );
    expect(
      getPlayerView(s, "runner")
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.find((e) => e.kind === "bypass_ice"),
    ).not.toHaveProperty("targetCardDefinitionId");
    s = finishPatienceRun(s);
    expect(marker(s, f.source)).toBe(0);
    assertReplay(f.before, s);
  });

  it("preserves an unused bypass on decline, preserves the odd counter and never refunds unspent run scope", () => {
    const f = setup(2);
    f.s.cardInstances[f.source]!.counters = { virus: 5 };
    const before = structuredClone(f.s);
    let s = start(f.s, "hq");
    expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
      "spend_0",
      "spend_1",
      "spend_2",
    ]);
    s = applyChoice(s, "runner", "spend_2");
    expect(marker(s, f.source)).toBe(1);
    expect(s.pendingChoice?.runnerRunCounterBypass?.targetId).toBe(f.outer);
    s = applyChoice(s, "runner", "normal");
    expect(s.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(2);
    s = apply(s, "corp", (a) => a.type === "decline_rez");
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.pendingChoice?.runnerRunCounterBypass?.targetId).toBe(f.inner);
    s = applyChoice(s, "runner", "bypass");
    expect(s.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(1);
    s = finishPatienceRun(s);
    expect(s.run).toBeUndefined();
    expect(marker(s, f.source)).toBe(1);
    assertReplay(before, s);
  });

  it("uses the ordinary virus purge and offers no allocation from one marker", () => {
    const f = setup();
    f.s.cardInstances[f.source]!.counters = { virus: 1 };
    const before = structuredClone(f.s);
    let s = start(f.s, "hq");
    expect(s.pendingChoice?.source).not.toBe(
      RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
    );
    s = apply(s, "corp", (a) => a.type === "decline_rez");
    s = finishPatienceRun(s);
    s = toCorpTurnFromRunnerMain(s);
    s = apply(s, "corp", (a) => a.type === "purge_virus_counters");
    expect(marker(s, f.source)).toBe(0);
    assertReplay(before, s);
  });
});
