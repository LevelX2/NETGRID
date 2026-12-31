import { createCorpTurnForecast, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { deck } from "./corp-strategy-choice.test-support";
import { developmentStart, iceOpening } from "./corp-competition.test-support";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { beginCorpObservation } from "../plans/corp-decision-observation";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { prepareIceDestinationTrial } from "./corp-ice-destination";
import { createIceDestinationTrace } from "./corp-ice-destination-trace";
import {
  compareFinalAgendaPlans,
  rankCorpPlans,
} from "./corp-plan-competition";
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
                ...simulationEngineRuntimeOptions(state, "corp"),
                persistTacticalPlanMemory: false,
                corpAgendaProbe: preview,
              }),
          )
        : undefined;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(state, "corp"),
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
    if (trial && band?.iceDestination) {
      // A comparison with an open outcome also has a receipt.
      for (const observation of [undefined, beginCorpObservation(input)]) {
        expect(() =>
          createIceDestinationTrace().applied(input, action, true, trial, undefined, observation),
        ).toThrow("corp_ice_destination:missing_result");
        // Even an equal price copied from a diagnostic frame has no
        // authority to certify the current trial.
        expect(() =>
          createIceDestinationTrace().applied(input, action, true, trial, band, observation),
        ).toThrow("corp_ice_destination:result_binding");
      }
    }
    trace.applied(input, action, true, trial, probe.iceRecommendation);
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

// Two opening clicks. Defense recommends HQ in both deals. Only the
// first comparison switches to a separate frame for the same ICE at R&D.
it.each([
  { seed: "ice-competition-1057", target: "rd", execution: "other_plan" },
  { seed: "ice-competition-980", target: "hq", execution: "first_only" },
] as const)(
  "keeps the original ICE recommendation separate from Maestro's $target installation",
  ({ seed, target, execution }) => {
    const batches: CorpStrategyBatch[] = [];
    const game = simulateAiGame({
      matchId: seed,
      seed,
      simulationRngSeed: seed + ":rng",
      maxActions: 5,
      rulesFormatId: "unlimited",
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
      corpProfileId: "corp-maestro-v0.1-hard",
      deckSnapshots: {
        corp: deck("standard_corp_shadoe_tag_bag"),
        runner: deck("standard_runner_ice_destruction_runner"),
      },
      replayPolicy: "always",
      corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "uniform" },
      corpDecisionDetails: true,
      corpStrategyCapture: (b) => batches.push(b),
      diagnosticAppliedActionCapture({ legalAction, stateAfter }) {
        if (legalAction.payload?.placement !== "ice") return;
        expect(legalAction.payload.serverId).toBe(target);
        expect(stateAfter.corp.servers.find((s) => s.id === target)?.ice)
          .toContain(legalAction.source);
      },
    });
    expect(game.errors).toEqual([]);
    expect(game.replayOk).toBe(true);
    const batch = batches[0]!;
    expect(batch.iceDestinations).toHaveLength(1);
    const row = batch.iceDestinations![0]!;
    const w = batch.windows.find((entry) => entry.index === row.index)!;
    const choice = w.domain!.search.strategicChoice!;
    const selected = choice.bindings[choice.selected]!;
    const recommendation = w.observation!.iceRecommendation!;
    expect(recommendation.decision.iceDestination).toEqual(row.result);
    expect(w.observation!.procedure).toBe("plan_competition");
    expect(choice.bindings[choice.reference]!.site).toBe("hq");
    expect(selected.site).toBe(target);
    expect(w.comparison!.winner).toMatchObject({
      module: "corp.defend_servers",
      plan: selected.plan,
      candidate: selected.candidate,
      stepFingerprint: selected.step,
      actionId: selected.action,
    });
    // Alternative frames can admit the actual ICE through a different
    // service. Bind its exact native command, source and destination.
    expect(w.domain!.legalIce).toContainEqual({
      actionId: selected.action,
      ice: recommendation.decision.scoreInstall!.ice,
      fort: target,
    });
    if (target === "rd")
      expect(w.domain!.band.decision?.iceDestination).toBeUndefined();
    const explained = explainCorpDecisions(batch).find((d) => d.index === w.index)!;
    expect(explained.execution.action).toBe(selected.action);
    expect(explained.iceDestination).toMatchObject({
      execution,
      target: "hq",
      appliedTarget: target,
      result: { status: "decided", choice: "central" },
    });
    // Keep the new binding intact but remove the original comparison.
    delete w.observation!.iceRecommendation;
    expect(() => explainCorpDecisions(batch)).toThrow("ice_procedure");
  },
  30000,
);

function opening(
  suffix: number,
  trial:
    | boolean
    | { mode: "plan_competition"; actionIndex?: number; centralDefense?: true },
  threePoints: Parameters<typeof iceOpening>[1] = false,
) {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...iceOpening(suffix, threePoints),
    ...(trial
      ? {
          corpOrderTrial:
            trial === true ? { mode: "ice_destination" as const } : trial,
        }
      : {}),
    corpStrategyCapture(batch) {
      batches.push(batch);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(game).not.toHaveProperty("iceDestinations");
  expect(game).not.toHaveProperty("planExecutions");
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

it("ranks all executable starts, prices all visited endings and verifies the new binding", () => {
  const ordinary = opening(1, false, true);
  const { game, batch } = opening(1, { mode: "plan_competition" }, true);
  expect(ordinary.batch.planExecutions).toBeUndefined();
  expect(game.actionSequence.slice(0, 3)).toEqual(
    ordinary.game.actionSequence.slice(0, 3),
  );
  expect(game.actionSequence[3]!.stateHashAfter).not.toBe(
    ordinary.game.actionSequence[3]!.stateHashAfter,
  );
  const choice = (index: number) =>
    batch.windows.find((w) => w.index === index)!.domain!.search
      .strategicChoice!;
  const first = choice(3);
  expect(first.options).toHaveLength(3);
  expect(first.paths?.scores).toHaveLength(9);
  expect(first.options[first.reference]?.role).toBe("economy");
  expect(first.options[first.selected]).toMatchObject({
    role: "score",
    provider: "defense",
  });
  expect(first.paths!.selected[first.selected]).toBeGreaterThanOrEqual(
    first.options.length,
  );
  expect(first.competition).toMatchObject({
    reason: "change",
    leaders: [first.selected],
  });
  expect(
    first.competition?.rows?.find((r) => r.index === first.selected)?.total,
  ).toBe(-237);
  for (const window of batch.windows) {
    const c = window.domain?.search.strategicChoice;
    if (!c?.competition || c.competition.reason !== "change") continue;
    const link = c.bindings[c.selected]!;
    expect(window.comparison?.winner).toMatchObject({
      candidate: link.candidate,
      plan: link.plan,
      rootPlan: link.root,
      actionId: link.action,
    });
    expect(
      batch.study.agendaWindows.find((w) => w.actionIndex === window.index),
    ).toMatchObject({
      actionId: link.action,
      selection: "direct",
      stateVersion: c.version,
    });
  }
  const second = choice(4);
  expect(second.options.map((o) => o.forecast.steps[0]!.use)).toEqual([
    "draw_card",
    "play_operation",
    "gain_credit",
    "install_card",
  ]);
  expect(second.values).toBeNull();
  expect(second.competition).toMatchObject({
    reason: "change",
    hidden: [0],
    leaders: [3],
  });
  expect(second.competition?.rows?.map((r) => r.index)).toEqual([1, 2, 3]);
  expect(second.reference).toBe(1);
  expect(second.selected).toBe(3);
  expect(choice(5).competition?.reason).toBe("reference");
  expect(game.actionSequence.slice(3, 6).map((s) => s.actionType)).toEqual([
    "install_card",
    "install_card",
    "advance_card",
  ]);
  expect(batch.planExecutions).toEqual(
    [3, 2, 1].map((steps, i) => ({
      index: 3 + i,
      expectedSteps: steps,
      confirmedSteps: steps,
      status: "confirmed",
    })),
  );
  expect(JSON.stringify(batch.planExecutions)).not.toMatch(
    /actionId|instanceId|candidateId/,
  );
}, 60000);

function developmentTrial(
  developmentDiscount?: number,
  actionIndex?: number,
  hqHold = false,
  contestedInstall = false,
  scoreHorizon = false,
) {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...developmentStart(),
    maxActions: developmentDiscount === undefined ? 24 : 7,
    corpOrderTrial: {
      mode: "plan_competition",
      ...(developmentDiscount !== undefined ? { developmentDiscount } : {}),
      ...(hqHold ? { hqHold: true as const } : {}),
      ...(contestedInstall ? { contestedInstall: true as const } : {}),
      ...(scoreHorizon ? { scoreHorizon: true as const } : {}),
      ...(actionIndex !== undefined ? { actionIndex } : {}),
    },
    corpStrategyCapture: (b) => batches.push(b),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  const batch = batches[0]!;
  const choice = (index: number) =>
    batch.windows.find((w) => w.index === index)!.domain!.search
      .strategicChoice!;
  return { game, batch, choice };
}

it("finds the last-click agenda newly offered after an operation without pricing the draw", () => {
  const { game, batch, choice } = developmentTrial();
  const before = choice(4),
    last = choice(5);
  expect(before.options.map((o) => o.role)).not.toContain("score");
  expect(before.options[before.selected]!.forecast.steps[0]!.use).toBe(
    "play_operation",
  );
  expect(
    before.competition?.rows?.find((r) => r.index === before.selected)?.endings,
  ).toEqual(
    expect.arrayContaining([
      {
        path: ["play_operation", "install_card"],
        free: 8,
        total: expect.closeTo(0.6, 6),
      },
      {
        path: ["play_operation", "gain_credit"],
        free: 9,
        total: expect.closeTo(-16.4, 6),
      },
    ]),
  );
  expect(batch.planExecutions?.find((r) => r.index === 4)).toMatchObject({
    confirmedSteps: 2,
    status: "confirmed",
  });
  expect(last.options[last.selected]?.role).toBe("score");
  expect(last.competition).toMatchObject({
    basis: "agenda",
    reserve: 3,
    reason: "reference",
  });
  expect(
    last.competition?.rows?.find((r) => r.index === last.selected)?.protected,
  ).toBe(false);
  expect(game.actionSequence.slice(4, 6).map((a) => a.actionType)).toEqual([
    "play_operation",
    "install_card",
  ]);
  expect(choice(21).competition?.reason).toBe("open_reference");
  expect(choice(21).selected).toBe(choice(21).reference);
  expect(choice(22).competition?.reason).toBe("tie");
  expect(choice(22).selected).toBe(choice(22).reference);
}, 60000);

it("discounts the actual agenda after income before ranking starts, with a different last-click tie", () => {
  const { game, batch, choice } = developmentTrial(0.5);
  const c = choice(4);
  expect(c.competition).toMatchObject({ reason: "change", hidden: [0] });
  expect(
    c.competition?.rows?.find((r) => r.index === c.reference),
  ).toMatchObject({
    total: expect.closeTo(-7.9, 6),
    development: { kind: "next", access: 1, base: 17, credited: 8.5 },
    components: {
      timing: 7,
      potential: 1.5,
      exposure: expect.closeTo(-10.4, 6),
      clicks: -6,
    },
  });
  expect(c.competition?.rows?.find((r) => r.index === c.selected)?.total).toBe(
    -6,
  );
  expect(game.actionSequence.slice(4, 6).map((a) => a.actionType)).toEqual([
    "gain_credit",
    "gain_credit",
  ]);
  expect(batch.planExecutions?.find((r) => r.index === 4)).toMatchObject({
    confirmedSteps: 2,
    status: "confirmed",
  });

  // Keep the original operation and vary the last click in isolation.
  const final = developmentTrial(1, 5);
  const last = final.choice(5);
  expect(last.competition).toMatchObject({ reason: "tie", reserve: 3 });
  expect(last.competition?.rows?.map((r) => r.total)).toEqual([-288, -288]);
  expect(last.selected).toBe(last.reference);
  expect(final.game.actionSequence[5]!.actionType).toBe("install_card");
}, 60000);

it("prices the same held agenda at the origin and after each continuation before ranking", () => {
  const { choice, batch } = developmentTrial(0.5, undefined, true);
  const c = choice(4);
  expect(c.competition).toMatchObject({
    reason: "change",
    originHold: {
      cards: 5,
      access: 0.2,
      advance: 3,
      required: 4,
      nextClicks: 3,
      window: "second",
      credited: 3.6,
    },
  });
  const rows = c.competition!.rows!;
  expect(rows.find((r) => r.index === c.reference)).toMatchObject({
    total: expect.closeTo(-11.5, 6),
    development: { credited: 8.5 },
    endings: expect.arrayContaining([
      expect.objectContaining({
        path: ["play_operation", "gain_credit"],
        hold: expect.objectContaining({
          cards: 4,
          access: 0.25,
          credited: 3.5,
        }),
      }),
    ]),
  });
  expect(rows.find((r) => r.index === c.selected)).toMatchObject({
    total: -6,
    hold: { cards: 5, credited: 3.6, counted: true },
  });
  expect(batch.planExecutions?.find((r) => r.index === 4)).toMatchObject({
    confirmedSteps: 2,
    status: "confirmed",
  });
  expect(choice(5).bindings.some((b) => b.additionalScore)).toBe(false);
  expect(choice(5).options[choice(5).selected]?.forecast.steps[0]?.use).toBe(
    "gain_credit",
  );
  expect(JSON.stringify(c.competition)).not.toMatch(
    /actionId|instanceId|candidateId/,
  );
}, 60000);

it("previews the contested install after income, then binds it again on the final click", () => {
  const { choice, batch, game } = developmentTrial(0.5, undefined, true, true);
  expect(game.actionSequence.slice(4, 6).map((a) => a.actionType)).toEqual([
    "gain_credit",
    "install_card",
  ]);
  expect(choice(4).bindings.some((b) => b.additionalScore)).toBe(false);
  const preview = choice(4);
  expect(
    preview.options[preview.selected]!.outlook!.steps.map((s) => s.type),
  ).toEqual(["gain_credit", "install_card"]);
  const c = choice(5);
  const link = c.bindings[c.selected]!;
  expect(c.bindings.filter((b) => b.additionalScore)).toEqual([link]);
  expect(link.additionalDefense).toBeUndefined();
  expect(c.options[c.selected]).toMatchObject({
    role: "score",
    provider: "score",
  });
  expect(
    batch.windows.find((w) => w.index === 5)?.comparison?.winner,
  ).toMatchObject({
    plan: link.plan,
    candidate: link.candidate,
    rootPlan: link.root,
    actionId: link.action,
  });
  expect(
    batch.study.agendaWindows.find((w) => w.actionIndex === 5),
  ).toMatchObject({
    actionId: link.action,
    selection: "direct",
    stateVersion: c.version,
  });
  expect(batch.planExecutions?.find((r) => r.index === 4)).toMatchObject({
    expectedSteps: 2,
    confirmedSteps: 2,
    status: "confirmed",
  });
  expect(batch.planExecutions?.find((r) => r.index === 5)).toMatchObject({
    confirmedSteps: 1,
    status: "confirmed",
  });
  expect(c.competition).toMatchObject({
    basis: "agenda",
    reason: "change",
    leaders: [c.selected],
    risk: {
      allowed: true,
      reason: "earlier_score",
      against: 1,
      extra: expect.closeTo(0.05, 6),
      gain: expect.closeTo(4.9, 6),
      cost: expect.closeTo(0.65, 6),
    },
  });
  // Four single accesses share one inventory. R&D has just two four-point
  // agendas. The next two accesses can contribute at most three points each.
  const maximum = 4 + 4 + 3 + 3;
  expect(c.competition?.rows).toMatchObject([
    { total: -284.5, attack: { maximum, exposure: 4 } },
    {
      total: -274,
      hold: { window: "second" },
      attack: { maximum, exposure: 3.2 },
    },
    {
      total: -269.75,
      protected: false,
      attack: { maximum, exposure: 3.25 },
      contested: { next: true, funded: true, theftWins: false },
    },
  ]);
  expect(JSON.stringify(c.competition)).not.toMatch(
    /actionId|instanceId|candidateId/,
  );
}, 60000);

it("retains the additional offer even when the discount makes HQ win", () => {
  const { game, choice, batch } = developmentTrial(0.77, undefined, true, true);
  const preview = choice(4);
  expect(
    preview.options[preview.selected]!.outlook!.steps.map((s) => s.type),
  ).toEqual(["gain_credit", "gain_credit"]);
  const c = choice(5);
  const extra = c.bindings.findIndex((b) => b.additionalScore);
  expect(extra).toBeGreaterThanOrEqual(0);
  expect(
    c.competition?.rows?.find((r) => r.index === extra)?.total,
  ).toBeCloseTo(-274.34, 6);
  expect(
    c.competition?.rows?.find((r) => r.index === c.selected)?.total,
  ).toBeCloseTo(-274.216, 6);
  expect(game.actionSequence.slice(4, 6).map((a) => a.actionType)).toEqual([
    "gain_credit",
    "gain_credit",
  ]);
  expect(batch.planExecutions?.find((r) => r.index === 4)).toMatchObject({
    confirmedSteps: 2,
    status: "confirmed",
  });
}, 60000);

it("lets HQ break a last-click tie only at the tested discount and replays the chosen action", () => {
  const half = developmentTrial(0.5, 5, true);
  expect(half.choice(5).competition?.reason).toBe("reference");
  expect(half.game.actionSequence[5]!.actionType).toBe("install_card");
  const full = developmentTrial(1, 5, true);
  expect(full.choice(5).competition).toMatchObject({
    reason: "change",
    basis: "agenda",
    reserve: 3,
  });
  expect(full.choice(5).competition?.rows?.map((r) => r.total)).toEqual([
    -285, -288,
  ]);
  expect(full.game.actionSequence[5]!.actionType).toBe("gain_credit");
}, 60000);

it("requires an explicit development discount for the private HQ trial", () => {
  expect(() => developmentTrial(undefined, undefined, true)).toThrow(
    "corp_order:config",
  );
  expect(() => developmentTrial(0.5, undefined, false, true)).toThrow(
    "corp_order:config",
  );
  expect(() => developmentTrial(0.5, undefined, false, false, true)).toThrow(
    "corp_order:config",
  );
});

it("releases the forecast when only the initial choice is enabled", () => {
  const { batch, game } = opening(
    1,
    { mode: "plan_competition", actionIndex: 3 },
    true,
  );
  expect(batch.planExecutions).toEqual([
    { index: 3, expectedSteps: 3, confirmedSteps: 1, status: "replanned" },
  ]);
  expect(game.actionSequence[4]!.actionType).toBe("play_operation");
  expect(
    batch.windows
      .filter((w) => w.domain?.search.strategicChoice)
      .map((w) => w.index),
  ).toEqual([3]);
}, 30000);

it("keeps the original line when the first competition runs out of projections", () => {
  // Two income routes leave real continuations pending at the shared cap.
  // Limit the experiment to this click so a later valid switch cannot mask it.
  const ordinary = opening(2, false, "two_incomes");
  const { game, batch } = opening(
    2,
    { mode: "plan_competition", actionIndex: 3 },
    "two_incomes",
  );
  const first = batch.windows.find((w) => w.index === 3)!.domain!.search
    .strategicChoice!;
  expect(first.options.reduce((n, o) => n + (o.outlook?.nodes ?? 0), 0)).toBe(
    24,
  );
  expect(first.options.some((o) => o.outlook?.limited)).toBe(true);
  expect(first.competition).toMatchObject({ reason: "limited", rows: null });
  expect(first.selected).toBe(first.reference);
  expect(batch.planExecutions).toEqual([]);
  expect(game.actionSequence).toEqual(ordinary.game.actionSequence);
}, 60000);

it("preserves the protected ICE draw and the following priority on the original prefix", () => {
  const ordinary = opening(2, false);
  for (const index of [4, 5]) {
    const { game, batch } = opening(2, {
      mode: "plan_competition",
      actionIndex: index,
      ...(index === 4 ? { centralDefense: true as const } : {}),
    });
    const window = batch.windows.find((w) => w.index === index)!;
    if (index === 4) expect(window.kind).toBe("randomized");
    expect(window.domain!.search.strategicChoice?.block).toBe("priority");
    expect(batch.planExecutions).toEqual([]);
    expect(game.actionSequence).toEqual(ordinary.game.actionSequence);
  }
}, 60000);

it("retains the ICE draw after a complete opening comparison changes the first action", () => {
  const { game, batch } = opening(2, { mode: "plan_competition" });
  const guarded = opening(2, {
    mode: "plan_competition",
    centralDefense: true,
  });
  expect(guarded.game.actionSequence).toEqual(game.actionSequence);
  for (const run of [batch, guarded.batch]) {
    const choice = (index: number) =>
      run.windows.find((w) => w.index === index)!;
    const first = choice(3).domain!.search.strategicChoice!;
    expect(first.options.every((o) => !o.outlook?.limited)).toBe(true);
    expect(first.competition?.reason).toBe("change");
    expect(first.options[first.selected]).toMatchObject({
      provider: "defense",
      site: "new",
    });
    expect(choice(4).kind).toBe("randomized");
    expect(choice(4).domain!.search.strategicChoice?.block).toBe("priority");
    expect(run.planExecutions).toEqual([
      { index: 3, expectedSteps: 3, confirmedSteps: 1, status: "replanned" },
    ]);
  }
}, 60000);

it.each([5, 6])(
  "prices the same last-click project with %i credits before rez",
  (credits) => {
    const { state } = setup(502, 2, credits, 1, [450, 449, 491]);
    RealEngineFixtureBuilder.forState(state)
      .withCorpCardInHq(502)
      .withCorpIceOnServer("r1", 450)
      .withRezzedCorpIceOnServer("hq", 449)
      .withRezzedCorpIceOnServer("rd", 491);
    expect(validateGameState(state).ok).toBe(true);
    const input = nativeInput(state, "corp"),
      engine = createCorpTurnForecast(state, true);
    const agenda = input.playerView.own.gripOrHq.find(
      (c) => c.type === "agenda",
    )!.instanceId;
    const project = {
      input,
      agenda,
      target: "r1" as const,
      maximum: { numerator: 0, denominator: 1 },
    };
    const actions = [
      offered(state, "corp", (a) => a.type === "gain_credit"),
      offered(state, "corp", (a) => a.type === "play_operation"),
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "r1",
      ),
    ];
    const ends = actions.map((a, index) => ({
      index,
      end: engine.start(a.actionId),
      project: index === 2 ? project : undefined,
    }));
    const comparison = compareFinalAgendaPlans(project, ends, 1);
    expect(comparison.rows).toHaveLength(3);
    expect(comparison).toMatchObject({ reserve: 4 });
    expect(comparison.rows?.[2]).toMatchObject({
      protected: credits === 6,
      attack: { maximum: credits === 6 ? 0 : 2 },
    });
    expect(comparison.leaders).toEqual(credits === 6 ? [2] : [0, 1]);
    expect(comparison.reason).toBe(credits === 6 ? "change" : "tie");
    for (const discount of [0, 0.5, 1]) {
      const priced = compareFinalAgendaPlans(project, ends, 1, discount);
      const agenda = priced.rows![2]!;
      const access = credits === 6 ? 0 : 1;
      expect(agenda.development).toEqual({
        kind: "second",
        base: 8,
        access,
        credited: 8 * (1 - access * discount),
      });
      expect(agenda.total).toBe(
        comparison.rows![2]!.total - 8 * access * discount,
      );
      expect(agenda.attack).toEqual(comparison.rows![2]!.attack);
      expect(priced.leaders).toEqual(comparison.leaders);
    }
    expect(
      compareFinalAgendaPlans(
        project,
        [{ ...ends[0]!, end: undefined }, ...ends.slice(1)],
        1,
      ).reason,
    ).toBe("incomplete");
  },
);

it("never substitutes a tied, unsafe or underfunded plan and preserves original slots", () => {
  const price = (index: number, total: number) => ({
    index,
    total,
    attack: { maximum: 0, exposure: 0, terminal: false },
    components: {
      scored: 0,
      timing: 0,
      potential: 0,
      exposure: 0,
      threat: 0,
      liquidity: total,
      clicks: 0,
      overload: 0,
    },
  });
  const a = price(1, 1),
    b = price(2, 2);
  expect(rankCorpPlans([a, b, price(4, 2)], 1)).toMatchObject({
    reason: "tie",
    leaders: [2, 4],
  });
  expect(rankCorpPlans([a, { ...b, protected: false }], 1).reason).toBe(
    "unfunded",
  );
  for (const attack of [
    { maximum: 1 },
    { exposure: 0.1 },
    { terminal: true },
  ]) {
    expect(
      rankCorpPlans([a, { ...b, attack: { ...b.attack, ...attack } }], 1)
        .reason,
    ).toBe("increased_risk");
  }
  expect(rankCorpPlans([a, b], 1)).toMatchObject({
    reason: "change",
    leaders: [2],
  });
  expect(() => rankCorpPlans([a, b], 0)).toThrow(
    "corp_competition:invalid_prices",
  );
  expect(() => rankCorpPlans([a, price(1, 2)], 1)).toThrow(
    "corp_competition:invalid_prices",
  );
  expect(() => rankCorpPlans([a, price(2, Number.NaN)], 1)).toThrow(
    "corp_competition:invalid_prices",
  );
});

it("only discounts excess maximum for two differently secured, already terminal centrals", () => {
  const components = {
    scored: 0,
    timing: 0,
    potential: 0,
    exposure: 0,
    threat: 0,
    liquidity: 0,
    clicks: 0,
    overload: 0,
  };
  const old = {
    index: 0,
    total: 1,
    components,
    centralTarget: "rd" as const,
    attack: { hq: 1, rd: 0, exposure: 8, maximum: 10, terminal: true },
  };
  const next = {
    index: 1,
    total: 2,
    components,
    centralTarget: "hq" as const,
    attack: { hq: 0, rd: 1, exposure: 2, maximum: 12, terminal: true },
  };
  expect(rankCorpPlans([old, next], 0, 7).reason).toBe("change");
  expect(rankCorpPlans([old, next], 0).reason).toBe("increased_risk");
  expect(rankCorpPlans([old, next], 0, 11).reason).toBe("increased_risk");
  expect(
    rankCorpPlans(
      [
        { ...old, attack: { ...old.attack, terminal: false, maximum: 6 } },
        next,
      ],
      0,
      7,
    ).reason,
  ).toBe("increased_risk");
  for (const change of [{ exposure: 8 }, { exposure: 9 }, { hq: 0.2 }]) {
    expect(
      rankCorpPlans(
        [old, { ...next, attack: { ...next.attack, ...change } }],
        0,
        7,
      ).reason,
    ).toBe("increased_risk");
  }
  expect(
    rankCorpPlans(
      [
        old,
        { ...next, centralTarget: "rd", attack: { ...next.attack, rd: 0 } },
      ],
      0,
      7,
    ).reason,
  ).toBe("increased_risk");
});
