import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  hashState,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  deckMetrics,
  createPerformanceObserver,
  type PerformanceGame,
  type PerformanceTurn,
} from "./deck-performance";
import { performanceEnabled, storePerformance } from "./deck-performance-local";
import { simulateAiGame } from "./product-simulation";
import { observeEconomy } from "./deck-performance-economy";
import type { GameEvent, LegalAction } from "@netgrid/shared";

function turn(side: "runner" | "corp", serial: number): PerformanceTurn {
  return {
    side,
    serial,
    complete: true,
    plays: 0,
    installs: 0,
    accesses: 0,
    advances: 0,
    progress: false,
    agenda: false,
    economy: {
      runner: { net: 0, clicks: 0, unassigned: 0 },
      corp: { net: 0, clicks: 0, unassigned: 0 },
    },
  };
}
function example(): PerformanceGame {
  const player = {
    controller: "ai" as const,
    profile: null,
    difficulty: "hard",
    deckVersion: "1",
    deckId: "test",
    snapshot: "snapshot",
  };
  return {
    version: 1,
    matchId: "m",
    seed: "test",
    format: "test",
    rules: "test",
    traceRules: null,
    engine: "test",
    ai: "test",
    target: 7,
    status: "finished",
    reason: "flatline",
    winner: "corp",
    points: { runner: 2, corp: 1 },
    finalHash: "hash",
    replayOk: true,
    players: {
      runner: { ...player, hash: "r", name: "R", listHash: "runner-list" },
      corp: { ...player, hash: "c", name: "C", listHash: "corp-list" },
    },
    turns: [
      turn("corp", 0),
      turn("runner", 1),
      turn("corp", 2),
      turn("runner", 3),
      turn("corp", 4),
      turn("runner", 5),
    ],
  };
}

it("uses started turns for throughput and effectiveness, completed turns for flow and real milestones for tempo", () => {
  const game = example();
  const t = game.turns;
  Object.assign(t[1]!, { progress: true, plays: 1, installs: 1, accesses: 2 });
  t[1]!.economy.runner = { net: -2, clicks: 1, unassigned: 0 };
  t[2]!.economy.runner.net = 4;
  Object.assign(t[5]!, {
    progress: true,
    plays: 1,
    installs: 1,
    complete: false,
  });
  t[2]!.agenda = true;
  expect(deckMetrics(game, "runner")).toMatchObject({
    economy: 2,
    throughput: 2 / 3,
    flow: 50,
    tempo: 3,
    effectiveness: 20 / 3,
  });
  expect(deckMetrics(game, "corp")).toMatchObject({
    tempo: 2,
    economy: null,
    effectiveness: 70 / 3,
  });
  t[1]!.economy.runner.unassigned = 1;
  t[1]!.accesses = 0;
  expect(deckMetrics(game, "runner")).toMatchObject({
    economy: null,
    tempo: null,
  });
  game.turns = [turn("corp", 0)];
  expect(deckMetrics(game, "runner")).toMatchObject({
    throughput: null,
    flow: null,
    effectiveness: null,
  });
});

it("recognizes net income from Accounts Receivable outside the original comparison decks", () => {
  const observer = createPerformanceObserver();
  let state = createGame({
    setupMode: "completed",
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [{ id: 493, quantity: 12 }],
    },
  });
  for (const type of ["mandatory_draw", "play_operation"]) {
    const action = getLegalActions(state, "corp").find((a) => a.type === type)!;
    const before = state;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: type,
    });
    if (!result.ok) throw Error(result.error.code);
    observer.observe(before, result.state, result.event);
    state = result.state;
  }
  const g = observer.finish(state, example().players, {
    status: "interrupted",
    reason: "action_limit",
    points: { runner: 0, corp: 0 },
    finalHash: hashState(state),
    replayOk: null,
    winner: null,
  });
  expect(deckMetrics(g, "corp")).toMatchObject({
    economy: 4,
    net: 4,
    clicks: 1,
    throughput: 1,
  });
});

it("attributes only the bound successful-run payout to income, without adding an economy click", () => {
  const before = createGame({ setupMode: "completed" });
  const action = {
    type: "decline_trash",
    side: "runner",
    costs: [],
  } as unknown as LegalAction;
  const receipt = {
    effectId: "run-end-income-test",
    kind: "gain_credits",
    visibility: "public",
    side: "runner",
    reason: "successful_run_end_credit_resource",
    sourceDefinitionId: 378,
    amount: 1,
  } as const;
  const measure = (delta: number, withReceipt: boolean) => {
    const after = structuredClone(before);
    after.runner.credits += delta;
    const event = {
      publicPayload: withReceipt ? { resolvedEffects: [receipt] } : {},
    } as unknown as GameEvent;
    const row = {
      runner: { net: 0, clicks: 0, unassigned: 0 },
      corp: { net: 0, clicks: 0, unassigned: 0 },
    };
    observeEconomy(before, after, event, action, row, row);
    return row.runner;
  };
  expect(measure(1, true)).toEqual({ net: 1, clicks: 0, unassigned: 0 });
  expect(measure(2, true)).toEqual({ net: 1, clicks: 0, unassigned: 1 });
  expect(measure(1, false)).toEqual({ net: 0, clicks: 0, unassigned: 1 });
  expect(measure(-2, true)).toEqual({ net: 1, clicks: 0, unassigned: 0 });
});

it("keeps games idempotent and repeated seeds separate from independent samples", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const origin = {
      source: "simulation",
      purpose: "selfplay",
      revision: "one",
    } as const;
    const game = example();
    expect(storePerformance(db, game, origin)).toBe(true);
    expect(storePerformance(db, game, origin)).toBe(false);
    expect(() => storePerformance(db, { ...game, turns: [] }, origin)).toThrow(
      "performance_duplicate_conflict",
    );
    storePerformance(db, { ...game, matchId: "retry" }, origin);
    storePerformance(db, game, { ...origin, revision: "two" });
    storePerformance(
      db,
      { ...game, seed: "debug" },
      { ...origin, purpose: "diagnostic" },
    );
    storePerformance(
      db,
      { ...game, status: "interrupted", winner: null, seed: "limit" },
      origin,
    );
    storePerformance(
      db,
      { ...game, seed: "pilot" },
      { ...origin, purpose: "training" },
    );
    const human = example();
    human.players.runner.controller = "human";
    storePerformance(db, human, {
      ...origin,
      purpose: "play",
      source: "match",
    });
    expect(() =>
      storePerformance(db, human, {
        ...origin,
        purpose: "play",
        source: "match",
        revision: "two",
      }),
    ).toThrow("performance_duplicate_conflict");
    expect(
      db.prepare("select * from deck_performance_sides").all(),
    ).toHaveLength(14);
    const rows = db.prepare("select * from deck_performance_samples").all();
    expect(rows).toHaveLength(6);
    expect(rows.filter((r) => r.controller === "human")).toHaveLength(1);
    expect(
      rows.every((r) => r.status === "finished" && r.seed === "test"),
    ).toBe(true);
  } finally {
    db.close();
  }
});

it("keeps private collection out of automated tests and internet deployments", () => {
  for (const env of [
    { VITEST: "true" },
    { CI: "true" },
    { NODE_ENV: "test" },
    { NETGRID_DEPLOYMENT_PROFILE: "private_internet" },
    { NETGRID_DECK_PERFORMANCE: "off" },
  ])
    expect(performanceEnabled(env)).toBe(false);
  expect(performanceEnabled({ NETGRID_DEPLOYMENT_PROFILE: "local" })).toBe(
    true,
  );
  expect(
    performanceEnabled({ CI: "true", NETGRID_DECK_PERFORMANCE: "reference" }),
  ).toBe(false);
  expect(
    performanceEnabled({
      CI: "true",
      NETGRID_DECK_PERFORMANCE: "reference",
      NETGRID_SELFPLAY_EVIDENCE_DB: "isolated.sqlite",
    }),
  ).toBe(true);
});

it("observes only accepted actions and leaves simulation output and replay unchanged", () => {
  const games: PerformanceGame[] = [];
  const config = { seed: "measurement-observer", maxActions: 8 };
  const reference = simulateAiGame({ replayPolicy: "always", ...config, deckPerformance: false });
  const result = simulateAiGame({
    replayPolicy: "always",
    ...config,
    deckPerformance: (game) => games.push(game),
  });
  expect(result).toEqual(reference);
  expect(result.replayOk).toBe(true);
  expect(games).toHaveLength(1);
  expect(games[0]).toMatchObject({
    status: "interrupted",
    reason: "action_limit",
    finalHash: result.finalStateHash,
  });
  expect(games[0]!.turns.length).toBeGreaterThan(0);
  expect(JSON.stringify(games)).not.toMatch(
    /cardInstances|definitionId|privatePayload|selectedChoices/,
  );
  expect(result).not.toHaveProperty("deckPerformance");
}, 60000);
