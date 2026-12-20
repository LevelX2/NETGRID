import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { createCorpTurnForecast, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { RUNTIME_CARDS } from "../ai-hints";
import { simulateAiGame, type CorpStrategyBatch } from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { prepareIceDestinationTrial } from "./corp-ice-destination";
import { createIceDestinationTrace } from "./corp-ice-destination-trace";
import { setup } from "./corp-draw-income.test-support";
import { requireCorpDomain } from "./corp-ice-competition";
import { simulationEngineRuntimeOptions } from "./engine-selection";

function position(open: "hq" | "rd", credits = 6, reachable = true) {
  const { state } = setup(
    reachable ? 411 : 507,
    2,
    credits,
    2,
    [450, 491, 473],
  );
  RealEngineFixtureBuilder.forState(state)
    .withRezzedCorpIceOnServer(open === "hq" ? "archives" : "hq", 491)
    .withRezzedCorpIceOnServer(open === "rd" ? "archives" : "rd", 473);
  return state;
}

function play(
  initial: GameState,
  mode: "linear" | "standard" | "unknown" | "stale" | "diverge",
) {
  let state = initial;
  const trace = createIceDestinationTrace();
  const starts: string[] = [];
  function step(first: boolean) {
    expect(validateGameState(state).ok).toBe(true);
    const input = nativeInput(state, "corp");
    const probe: CorpAgendaProbe = { strategy: {} };
    const forecast = createCorpTurnForecast(state, true);
    const trial =
      first && mode !== "standard"
        ? prepareIceDestinationTrial(
            input,
            {
              ...forecast,
              version: forecast.version - Number(mode === "stale"),
              start(id) {
                starts.push(id);
                const a = input.legalActions.find((a) => a.actionId === id)!;
                if (mode === "unknown" && a.payload?.serverId === "new_remote")
                  return { known: false, reason: "information_boundary" };
                return forecast.start(id);
              },
            },
            (preview) =>
              chooseAiAction(input, {
                ...simulationEngineRuntimeOptions(state),
                persistTacticalPlanMemory: false,
                corpAgendaProbe: preview,
              }),
          )
        : undefined;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(state),
      corpAgendaProbe: probe,
      ...(trial ? { corpProtectionOrder: trial } : {}),
    });
    const domain = requireCorpDomain(probe.strategy!);
    const head = domain.search.heads.find(
      (h) => h.candidate === domain.search.selected,
    )!;
    expect(decision.selectionKind).toBe("direct");
    expect(probe.resolution).toMatchObject({
      kind: "plan",
      candidateId: head.candidate,
      planId: head.plan,
      stepId: head.step,
      actionId: decision.actionId,
    });
    // Deliberate off-plan control only for verifying the private receipt.
    const action = offered(state, "corp", (a) =>
      !first && mode === "diverge"
        ? a.type === "gain_credit"
        : a.actionId === decision.actionId,
    );
    state = apply(state, action);
    const band = domain.band.decision;
    trace.applied(input, action, true, trial, band?.iceDestination);
    return { action, head, band };
  }
  releaseAiMatchRuntime(initial.matchId);
  try {
    const first = step(true),
      second = step(false);
    expect(validateGameState(state).ok).toBe(true);
    expect(state.corp.clicks).toBe(0);
    assertReplay(initial, state);
    return { first, second, starts, rows: trace.rows, state };
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
}

it.each(["hq", "rd"] as const)(
  "chooses between the two uses of one ICE with %s open",
  (open) => {
    const initial = position(open),
      [agenda, ice] = initial.corp.hq;
    const regular = play(initial, "standard");
    expect(regular.first.band?.reason).toBe("priority");
    expect(regular.first.action.payload?.serverId).toBe(open);
    const { first, second, rows, state, starts } = play(initial, "linear");
    const remote = open === "hq";
    expect(first.band?.reason).toBe("ice_destination");
    expect(first.head.module).toBe("corp.defend_servers");
    expect(first.action.source).toBe(ice);
    expect(first.action.payload?.serverId).toBe(remote ? "new_remote" : open);
    expect(starts).toHaveLength(2);
    expect(new Set(starts).size).toBe(2);
    expect(rows).toMatchObject([
      {
        execution: "confirmed",
        result: {
          status: "decided",
          target: open,
          choice: remote ? "fort" : "central",
          margin: remote ? 7 : -32,
          centralFollowUp: "gain_credit",
          central: {
            total: 1,
            reserve: 4,
            balance: 1,
            attack: { maximum: 0, rez: 2 },
          },
          fort: {
            total: remote ? 8 : -31,
            reserve: 4,
            balance: 0,
            attack: { maximum: remote ? 0 : 6, rez: 2 },
          },
        },
      },
    ]);
    const site = state.corp.servers.find((s) => s.ice.includes(ice!))!;
    if (remote) {
      expect(first.head.root).toBe("corp.score_agenda");
      expect(first.head.need).toBe(first.band!.need);
      expect(second.head.module).toBe("corp.score_agenda");
      expect(second.action.source).toBe(agenda);
      expect(second.action.payload?.serverId).toBe(site.id);
      expect(site.root).toEqual([agenda]);
      expect(state.corp.credits).toBe(6);
    } else {
      expect(site.id).toBe("rd");
      expect(second.action.type).toBe("gain_credit");
      expect(state.corp.hq).toContain(agenda);
      expect(state.corp.credits).toBe(7);
    }
    const reversed = structuredClone(initial);
    reversed.corp.rd.reverse();
    expect(play(reversed, "linear").rows).toEqual(rows);
  },
);

it("keeps the existing priority on incomplete evidence and refuses stale projections", () => {
  const state = position("hq");
  const unknown = play(state, "unknown");
  expect(unknown.first.action.payload?.serverId).toBe("hq");
  expect(unknown.rows).toMatchObject([
    {
      execution: "abstained",
      result: { status: "open", reason: "information_boundary" },
    },
  ]);
  expect(() => play(state, "stale")).toThrow(
    "corp_ice_destination:trial_binding",
  );
  expect(play(position("hq", 5), "linear").rows).toEqual([]);
  expect(play(position("hq", 6, false), "linear").rows).toMatchObject([
    { execution: "abstained", result: { status: "open", reason: "scoreline" } },
  ]);
});

it("does not count a different second command as execution of the priced pair", () => {
  const { rows, second } = play(position("hq"), "diverge");
  expect(second.action.type).toBe("gain_credit");
  expect(rows).toMatchObject([
    { execution: "replanned", result: { choice: "fort" } },
  ]);
});

function opening(suffix: number, trial: boolean, threePoints = false) {
  const base = standardSnapshot("standard_corp_original_speed_v10");
  const profile = classicFormatProfile("unlimited");
  const corp = createDeckSnapshot(
    {
      ...base,
      deckId: "trial-fort",
      createdAt: "2026-12-19",
      updatedAt: "2026-12-19",
      cards: threePoints
        ? [
            { cardId: 402, quantity: 7 },
            { cardId: 449, quantity: 8 },
            { cardId: 502, quantity: 30 },
          ]
        : [
            { cardId: 65, quantity: 10 },
            { cardId: 449, quantity: 12 },
            { cardId: 502, quantity: 23 },
          ],
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const seed = "ice-target-449-" + suffix;
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    seed,
    matchId: seed,
    simulationRngSeed: seed + ":sim-rng",
    maxActions: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    deckSnapshots: {
      corp,
      runner: standardSnapshot("standard_runner_rd_express"),
    },
    ...(trial ? { corpOrderTrial: { mode: "ice_destination" as const } } : {}),
    corpStrategyCapture(batch) {
      batches.push(batch);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(game).not.toHaveProperty("iceDestinations");
  expect(batches).toHaveLength(1);
  return { game, batch: batches[0]! };
}

it("reopens the choice after regular replanning and prices the other central on the last click", () => {
  const ordinary = opening(4, false);
  const { game, batch } = opening(4, true);
  expect(ordinary.batch.iceDestinations).toBeUndefined();
  expect(game.finalStateHash).toBe(ordinary.game.finalStateHash);
  expect(game.actionSequence.map((s) => s.stateHashAfter)).toEqual(
    ordinary.game.actionSequence.map((s) => s.stateHashAfter),
  );
  expect(
    ordinary.batch.windows.find((w) => w.index === 4)?.domain?.band.decision
      ?.reason,
  ).toBe("priority");
  expect(
    batch.windows.find((w) => w.index === 4)?.domain?.band.decision?.reason,
  ).toBe("ice_destination");
  expect(batch.iceDestinations).toMatchObject([
    {
      index: 4,
      execution: "confirmed",
      result: {
        status: "decided",
        target: "hq",
        choice: "central",
        centralFollowUp: "rd",
        centralAlternatives: [
          { followUp: "gain_credit", total: expect.closeTo(-257.3333, 3) },
          { followUp: "rd", total: 2 },
          { followUp: "play_operation", total: expect.closeTo(-257.3333, 3) },
        ],
        central: { total: 2, attack: { maximum: 0, rez: 2, terminal: false } },
        fort: { attack: { maximum: 8, terminal: true } },
      },
    },
  ]);
}, 30000);

it("does not turn a randomized central selection into a private destination choice", () => {
  const { batch } = opening(1, true);
  expect(batch.windows.find((w) => w.index === 4)?.kind).toBe("randomized");
  expect(batch.iceDestinations).toEqual([]);
}, 30000);

it("keeps a funded agenda line against equal-priority income, with a new comparison on click two", () => {
  const ordinary = opening(1, false, true);
  const { game, batch } = opening(1, true, true);
  const hashes = (g: typeof game) =>
    g.actionSequence.map((s) => s.stateHashAfter);
  expect(hashes(game).slice(0, 4)).toEqual(hashes(ordinary.game).slice(0, 4));
  expect(hashes(game)[4]).not.toBe(hashes(ordinary.game)[4]);
  const first = batch.windows.find((w) => w.index === 4)?.domain;
  const last = batch.windows.find((w) => w.index === 5)?.domain;
  expect(
    first?.search.heads.find((h) => h.candidate === first.search.selected),
  ).toMatchObject({
    module: "corp.defend_servers",
    root: "corp.score_agenda",
    actionId: first?.band.decision?.scoreAction,
  });
  expect(
    last?.search.heads.find((h) => h.candidate === last.search.selected),
  ).toMatchObject({
    module: "corp.score_agenda",
    priority: "P4",
  });
  expect(batch.iceDestinations).toMatchObject([
    {
      index: 4,
      execution: "confirmed",
      result: {
        choice: "fort",
        target: "hq",
        margin: 9,
        central: { total: -260 },
        centralAlternatives: [
          { followUp: "gain_credit", total: -260 },
          ...Array.from({ length: 3 }, () => ({
            followUp: "play_operation",
            total: -260,
          })),
        ],
        fort: { total: -251 },
      },
      lastClick: {
        income: "play_operation",
        gain: 3,
        keep: -281,
        install: -251,
        margin: 30,
      },
    },
  ]);
}, 30000);
