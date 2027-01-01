import { expect, it, vi } from "vitest";
import * as engine from "@netgrid/engine";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
  validateDeckSnapshot,
} from "@netgrid/decks";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { createAiGameSimulator } from "./ai-game-simulator";
import { selectAiDecisionSideForState } from "../runtime/ai-decision-input";
import type { Side } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { explainIceInstallation } from "./corp-ice-installation";
import {
  explainIncome,
  explainIncomeChecks,
  explainInvestments,
} from "./corp-economy-routes";
import { explainPriorities } from "./corp-priority-explanation";
import { explainIceRoutes } from "./corp-ice-routes";

type Position = {
  name: string;
  hand: number[];
  credits: number;
  clicks: number;
  hq?: number[];
  rd?: number[];
  remote?: number;
  runnerAtFivePoints?: boolean;
  mature?: boolean;
  breaker?: boolean;
  balanced?: boolean;
  runnerCredits?: number;
  history?: boolean;
  rdInterfaces?: boolean;
  remoteIce?: number;
  draw?: number;
  wallBreaker?: boolean;
};

function controlled(position: Position, maestro: boolean) {
  const base = standardSnapshot("standard_corp_ivory_bastion");
  const profile = classicFormatProfile("unlimited");
  // Fixed fixture inventory: standard-deck edits must not move these one-step cases.
  const cards: Array<[number, number]> = [
    [405, 1],
    [424, 2],
    [427, 1],
    [431, 1],
    [432, 2],
    [442, 1],
    [444, 6],
    [449, 6],
    [450, 6],
    [451, 2],
    [457, 2],
    [475, 2],
    [477, 6],
    [490, 1],
    [491, 6],
    [493, 6],
    [494, 2],
    [502, 6],
    [509, 2],
    [521, 2],
    [523, 6],
    [529, 2],
    [536, 2],
    [541, 6],
    [562, 2],
    [567, 1],
    [572, 1],
    [578, 2],
    [582, 1],
    [65, 6],
    [402, 6],
    [415, 6],
    [473, 6],
  ];
  const corp = createDeckSnapshot(
    {
      ...base,
      deckId: "bt171-controlled",
      createdAt: "2027-01-01",
      updatedAt: "2027-01-01",
      cards: position.balanced
        ? [450, 402, 541, 502, 523].map((cardId) => ({ cardId, quantity: 9 }))
        : cards.map(([cardId, quantity]) => ({ cardId, quantity })),
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const checked = validateDeckSnapshot(corp, {
    profile,
    cardsById: RUNTIME_CARDS,
    requireAiSupported: true,
  });
  expect(checked, position.name).toMatchObject({ ok: true });
  const seed = "bt171-" + position.name;
  const batches: CorpStrategyBatch[] = [];
  const runnerBase = standardSnapshot("standard_runner_rd_express");
  const runner = position.wallBreaker
    ? createDeckSnapshot(
        {
          ...runnerBase,
          deckId: "bt171-wall-runner",
          createdAt: "2027-01-01",
          updatedAt: "2027-01-01",
          cards: [
            ...runnerBase.cards.filter((c) => c.cardId !== 252),
            { cardId: 248, quantity: 2 },
          ],
        },
        { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
        { rulesBaselineId: profile.rulesBaselineIds[0]! },
      )
    : runnerBase;
  const matchId = "fixture-" + position.name;
  const setup = () => {
    let state = engine.createGameAfterSetup({
      matchId,
      seed,
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(corp),
      runnerDeck: buildEngineDeck(runner),
    });
    const mandatory = engine
      .getLegalActions(state, "corp")
      .find((a) => a.type === "mandatory_draw")!;
    const result = engine.applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: mandatory.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    const fixture = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(position.credits)
      .withRunnerCredits(position.runnerCredits ?? 5);
    for (const id of position.hand) fixture.withCorpCardInHq(id);
    for (const [site, ids] of [
      ["hq", position.hq ?? []],
      ["rd", position.rd ?? []],
    ] as const)
      for (const id of ids) {
        const instance = state.corp.rd.find(
          (key) => state.cardInstances[key]!.definitionId === id,
        )!;
        expect(instance).toBeDefined();
        state.corp.rd.splice(state.corp.rd.indexOf(instance), 1);
        state.corp.servers.find((s) => s.id === site)!.ice.push(instance);
        Object.assign(state.cardInstances[instance]!, {
          zone: { side: "corp", zone: "serverIce", serverId: site },
          rezzed: true,
          faceup: true,
        });
      }
    if (position.wallBreaker) {
      fixture.withRunnerProgramInstalled(248).withRunnerCredits(20);
    }
    if (position.breaker) {
      fixture.withRunnerProgramInstalled(226).withRunnerCredits(20);
    }
    if (position.rdInterfaces)
      for (let copy = 0; copy < 2; copy++) {
        const id = [...state.runner.stack, ...state.runner.grip].find(
          (key) => state.cardInstances[key]!.definitionId === 351,
        )!;
        expect(id).toBeDefined();
        state.runner.stack = state.runner.stack.filter((key) => key !== id);
        state.runner.grip = state.runner.grip.filter((key) => key !== id);
        state.runner.rig.hardware.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "runner", zone: "rig" },
          faceup: true,
          rezzed: true,
        });
      }
    if (position.remote) fixture.withCorpRemoteRoot("r1", position.remote, 0);
    if (position.remoteIce)
      fixture.withRezzedCorpIceOnServer("r1", position.remoteIce);
    state.corp.clicks = position.clicks;
    if (position.runnerAtFivePoints && !position.balanced)
      for (const definition of [402, 415, 415]) {
        const id = state.corp.rd.find(
          (key) => state.cardInstances[key]!.definitionId === definition,
        )!;
        expect(id).toBeDefined();
        state.corp.rd.splice(state.corp.rd.indexOf(id), 1);
        state.runner.scoreArea.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "runner", zone: "scoreArea" },
          faceup: true,
          rezzed: false,
        });
      }
    if (position.mature) {
      state.turnSerial = 11;
      if (state.corpDevelopment) state.corpDevelopment.turnSerial = 11;
    }
    // The board is an authored fixture; the continuation below supplies native history.
    state.eventLog = [];
    if (position.history) {
      state.activeSide = "runner";
      state.phase = "runner_action_phase";
      state.timingPoint = "runner_action.main";
      state.runner.clicks = 1;
      state.runnerTurnRunHistory.current = [];
      const next = state.corp.rd.find(
        (id) =>
          state.cardInstances[id]!.definitionId === (position.draw ?? 402),
      )!;
      state.corp.rd.splice(state.corp.rd.indexOf(next), 1);
      state.corp.rd.unshift(next);
    }
    expect(engine.validateGameState(state).errors, position.name).toEqual([]);
    return state;
  };
  const initial = setup();
  const prefix: Array<{ side: Side; actionId: string }> = [];
  if (position.history) {
    let state = structuredClone(initial);
    for (
      let i = 0;
      i < 20 &&
      !(
        state.activeSide === "corp" && state.timingPoint === "corp_action.main"
      );
      i++
    ) {
      const side = selectAiDecisionSideForState(state).side!;
      const legal = engine.getLegalActions(state, side);
      const a =
        state.timingPoint === "runner_action.main" && prefix.length === 0
          ? legal.find(
              (a) => a.type === "start_run" && a.payload?.serverId === "hq",
            )
          : [
              "decline_rez",
              "continue_run",
              "access_card",
              "decline_trash",
              "end_turn",
              "mandatory_draw",
              "resolve_choice",
            ]
              .map((type) => legal.find((a) => a.type === type))
              .find(Boolean);
      if (!a)
        throw Error(
          "native-prefix:" +
            state.timingPoint +
            ":" +
            legal.map((a) => a.type).join(","),
        );
      expect(
        legal.filter(
          (candidate) =>
            candidate.type === a.type &&
            (a.type !== "start_run" || candidate.payload?.serverId === "hq"),
        ),
        "unique native prefix command",
      ).toHaveLength(1);
      const result = engine.applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!result.ok) throw Error(result.error.message);
      prefix.push({ side, actionId: a.actionId });
      state = result.state;
    }
    expect(state.timingPoint).toBe("corp_action.main");
  }
  let used = 0;
  const simulator = createAiGameSimulator({
    chooseDecisionForSimulation(side, input, settings) {
      const step = prefix[used];
      if (!step) {
        return chooseAiAction(input, settings.aiDecisionRuntimeOptions);
      }
      expect(side).toBe(step.side);
      expect(input.legalActions.some((a) => a.actionId === step.actionId)).toBe(
        true,
      );
      used++;
      return {
        actionId: step.actionId,
        reasonCode: "test.native_hq_prefix",
        explanation: "native setup",
        consideredActionIds: [step.actionId],
        fallbackUsed: false,
      };
    },
    simulationSideUsesSemanticRuntime: () => true,
    runnerHandUseDiagnosticsForSimulationAction: () => ({}),
    runnerReserveDiagnosticsForSimulationAction: () => ({}),
    runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
    runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
    runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
    tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
    corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
    qualityTagsForAction: () => [],
  });
  // Replace only the authored start; actions, planning, receipts and replay stay native.
  const initialize = vi
    .spyOn(engine, "createGame")
    .mockImplementation(() => structuredClone(initial));
  try {
    const game = simulator.simulateAiGame({
      seed,
      matchId,
      simulationRngSeed: seed + "-rng",
      replayPolicy: "always",
      maxActions: prefix.length + 1,
      agendaPointsToWin: 7,
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
      rulesFormatId: "unlimited",
      deckSnapshots: { corp, runner },
      corpDecisionDetails: true,
      corpStrategyCapture: (b) => batches.push(b),
      ...(maestro ? { corpOrderTrial: maestroPlanCompetition } : {}),
    });
    expect(used).toBe(prefix.length);
    expect(game.errors).toEqual([]);
    expect(game.replayOk, game.replayErrors.join(";")).toBe(true);
    expect(batches).toHaveLength(1);
    return batches[0]!;
  } finally {
    initialize.mockRestore();
  }
}

function scene(position: Position, maestro: boolean) {
  const batch = controlled(position, maestro);
  expect(batch.windows, position.name + ": one Corp decision").toHaveLength(1);
  const frame = batch.windows[0]!;
  const applied = batch.study.agendaWindows.filter(
    (w) => w.actionIndex === frame.index,
  );
  expect(applied, position.name + ": one executed command").toHaveLength(1);
  const explanations = explainCorpDecisions(batch);
  expect(explanations, position.name + ": one explanation").toHaveLength(1);
  return { batch, frame, applied: applied[0]!, explained: explanations[0]! };
}

function checkDraw(batch: CorpStrategyBatch) {
  expect(batch.windows).toHaveLength(1);
  const opening = batch.windows[0]!;
  const applied = batch.study.agendaWindows.find(
    (w) => w.actionIndex === opening.index,
  )!;
  const { iceInstall: saved, ...without } = opening;
  const receipt = saved!;
  const read = (iceInstall: typeof receipt) =>
    explainIceInstallation({ ...without, iceInstall }, applied);
  expect(read(receipt)).toMatchObject({
    recommendation: { card: "Data Wall 2.0", site: "hq" },
    command: {
      card: "Data Wall 2.0",
      site: "rd",
      cost: { credits: 0, clicks: 1 },
    },
    draw: {
      action: applied.actionId,
      target: "rd",
      version: applied.stateVersion,
    },
    installed: "rd",
  });
  expect(() => explainIceInstallation(without, applied)).toThrow("ice_receipt");
  expect(() => read({ ...receipt, source: "other" })).toThrow("ice_receipt");
  expect(() => read({ ...receipt, installed: "hq" })).toThrow("ice_location");
  // A command alone cannot certify the card's presence on the board.
  expect(read({ ...receipt, installed: null })?.installed).toBeNull();
  const draw = receipt.draw!;
  for (const swap of [
    null,
    { ...draw, target: "hq" },
    { ...draw, action: opening.comparison!.winner.actionId },
    { ...draw, version: applied.stateVersion + 1 },
    { ...draw, step: "other" },
  ])
    expect(() => read({ ...receipt, draw: swap })).toThrow("ice_draw");
  const frame = structuredClone(opening);
  frame.domain!.resources.steps.find((s) => s.actionId === draw.action)!.fort =
    "hq";
  expect(() => explainIceInstallation(frame, applied)).toThrow("ice_target");
  const missing = structuredClone(opening);
  missing.domain!.search.heads = missing.domain!.search.heads.filter(
    (h) => h.candidate !== missing.comparison!.winner.candidate,
  );
  expect(() => explainIceRoutes(missing, applied)).toThrow("ice_head");
  const swapped = structuredClone(opening);
  const pair = swapped.domain!.band.placement!.ranked;
  pair[1]!.exact!.service = pair[0]!.exact!.service;
  expect(() => explainIceRoutes(swapped, applied)).toThrow("ice_ranking");
  const incomplete = structuredClone(opening);
  const ranked = incomplete.domain!.band.placement!.ranked;
  ranked.pop();
  expect(() => explainIceRoutes(incomplete, applied)).toThrow("ice_ranking");
  ranked.push(ranked[0]!);
  expect(() => explainIceRoutes(incomplete, applied)).toThrow("ice_ranking");
}

function checkOrigins(batch: CorpStrategyBatch, index: number) {
  const frame = batch.windows.find((w) => w.index === index)!;
  const applied = batch.study.agendaWindows.find(
    (w) => w.actionIndex === index,
  )!;
  const corrupt = (edit: (copy: typeof frame) => void, cause: string) => {
    const copy = structuredClone(frame);
    edit(copy);
    expect(() => explainIceRoutes(copy, applied)).toThrow("ice_" + cause);
  };
  const installed = (w: typeof frame) =>
    w.domain!.resources.installations.find(
      (a) => a.actionId === applied.actionId,
    )!;
  corrupt((w) => installed(w).version++, "assessment");
  corrupt((w) => {
    installed(w).source = "other";
  }, "assessment");
  corrupt((w) => {
    const step = installed(w);
    step.fort = step.fort === "hq" ? "rd" : "hq";
  }, "assessment");
  corrupt(
    (w) => w.domain!.resources.installations.push(installed(w)),
    "assessment",
  );
  corrupt((w) => {
    const x = w.domain!.exclusions.find(
      (a) => a.actionId === applied.actionId,
    )!;
    if (x.reason === "no_install_projection" && x.staging.status === "offered")
      x.staging.service = "other";
  }, "staging");
  corrupt((w) => {
    const x = w.domain!.exclusions.find(
      (a) => a.actionId === applied.actionId,
    )!;
    if (x.reason === "no_install_projection" && x.staging.status === "offered")
      x.staging.budget = { ...x.staging.budget, gap: 0 };
  }, "staging");
  corrupt((w) => {
    w.planOffers!.trace.find(
      (p, j) =>
        p.defenseService !== undefined &&
        w.planOffers!.bindings[j]!.actionId === applied.actionId,
    )!.defenseService = -1;
  }, "order");
  corrupt((w) => {
    w.planOffers!.trace.find(
      (p, j) =>
        p.defenseService !== undefined &&
        w.planOffers!.bindings[j]!.actionId === applied.actionId,
    )!.stage = "central_scan";
  }, "order");
  corrupt((w) => {
    w.domain!.band.actions = [];
  }, "admission");
  corrupt((w) => {
    w.domain!.search.heads.find((h) => h.actionId === applied.actionId)!.need =
      "other";
  }, "head");
}

it.each([false, true])(
  "separates the actual ICE placement from both a recommendation and an earlier rejection (Maestro %s)",
  (maestro) => {
    // Each named board replaces one responsibility of the former long game.
    const draw = scene(
      {
        name: "draw",
        hand: [450, 402, 541, 502, 523],
        credits: 5,
        clicks: 3,
        balanced: true,
      },
      maestro,
    );
    const campaign = scene(
      {
        name: "campaign",
        hand: [523],
        credits: 5,
        clicks: 2,
        mature: true,
        runnerCredits: 0,
      },
      maestro,
    );
    const preparation = scene(
      maestro
        ? {
            name: "static",
            hand: [491, 402],
            credits: 2,
            clicks: 2,
            hq: [444, 473],
            rd: [449, 477],
            remote: 541,
            mature: true,
            runnerAtFivePoints: true,
            breaker: true,
          }
        : {
            name: "rock",
            hand: [477, 402],
            credits: 6,
            clicks: 2,
            hq: [491, 473],
            rd: [444, 449],
            mature: true,
            runnerAtFivePoints: true,
            breaker: true,
            rdInterfaces: true,
          },
      maestro,
    );
    const fundingRd = scene(
      {
        name: "funding-rd",
        hand: [491, 402, 65, 541],
        credits: 2,
        clicks: 2,
        hq: [473, 473],
        rd: [473, 473],
        mature: true,
        runnerAtFivePoints: true,
        breaker: true,
        rdInterfaces: true,
      },
      maestro,
    );
    const fundingHq = maestro
      ? scene(
          {
            name: "funding",
            hand: [491, 402],
            credits: 2,
            clicks: 2,
            hq: [473, 473],
            rd: [473, 473],
            mature: true,
            runnerAtFivePoints: true,
            breaker: true,
          },
          maestro,
        )
      : null;
    const score = maestro
      ? scene(
          {
            name: "hq-history",
            hand: [523],
            credits: 1,
            clicks: 3,
            mature: true,
            runnerCredits: 0,
            history: true,
            remote: 541,
            remoteIce: 449,
            draw: 415,
          },
          maestro,
        )
      : null;
    const remote = scene(
      maestro
        ? {
            name: "remote-liquidity",
            hand: [449, 502],
            credits: 6,
            clicks: 2,
            mature: true,
          }
        : {
            name: "remote-rejected",
            hand: [449],
            credits: 6,
            clicks: 2,
            mature: true,
            wallBreaker: true,
          },
      maestro,
    );
    const newFort = !maestro
      ? scene(
          {
            name: "remote",
            hand: [449, 402],
            credits: 6,
            clicks: 2,
            hq: [491],
            rd: [477],
            mature: true,
          },
          maestro,
        )
      : null;
    const income = score ?? fundingRd;
    checkDraw(draw.batch);
    const original = campaign.frame;
    const receiptWindow = campaign.applied;
    for (const change of ["price", "missing", "net", "gap"]) {
      const copy = structuredClone(original);
      const check = copy.domain!.resources.campaigns.find(
        (c) => c.deferredStart && c.installation?.status === "unpayable",
      )!;
      expect(check.deferredStart).toMatchObject({
        futureRezCredits: 6,
        conditionalNetCredits: 1,
      });
      if (change === "price") check.deferredStart!.futureRezCredits++;
      if (change === "missing") delete check.deferredStart;
      if (change === "net") check.deferredStart!.conditionalNetCredits++;
      if (change === "gap") check.deferredStart!.futureRezFundingGap = 0;
      expect(() => explainInvestments(copy, receiptWindow)).toThrow(
        "investment_binding",
      );
    }
    expect(draw.explained.priorities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          priority: "P3",
          cause: expect.objectContaining({
            category: "urgency",
            reason: "material",
          }),
        }),
      ]),
    );
    if (maestro) {
      const row = structuredClone(score!.frame);
      const applied = score!.applied;
      const read = () => explainPriorities(row, applied);
      expect(read()).toMatchObject([
        {
          beneficiary: "corp.score_agenda",
          executor: "corp.economy",
          executed: true,
          cause: { category: "urgency", reason: "hq_exposure", fort: "r1" },
        },
      ]);
      const h = row.observation!.heads.find(
        (h) => h.stage === "submitted" && h.priority === "P3",
      )!;
      const source = row.domain!.search.heads.find(
        (s) => s.candidate === h.candidate,
      )!;
      const funding = row.domain!.admission.plans.find(
        (p) => p.plan === h.plan,
      )!;
      source.parent = "other";
      expect(read).toThrow("root_binding");
      source.parent = h.root;
      const key = funding.key;
      funding.key = "other";
      expect(read).toThrow("root_binding");
      funding.key = key;
      h.need = "other";
      expect(read).toThrow("head_binding");
      expect(fundingHq!.explained.priorities).toMatchObject([
        {
          beneficiary: "corp.defend_servers",
          executor: "corp.economy",
          priority: "P2",
          cause: { category: "loss", reason: "terminal_central", fort: "hq" },
        },
      ]);
    }
    const opening = structuredClone(draw.frame);
    const step = opening.domain!.resources.steps.find(
      (s) => s.type === "play_operation" && s.conversion,
    )!;
    const receipt = draw.applied;
    const checks = opening.domain!.resources;
    checks.refusals.push({
      action: step.actionId,
      kind: "play_operation",
      source: step.source,
      version: receipt.stateVersion,
      reason: "low_yield",
    });
    // The operation has an actual offer. A rejected standalone route is inconsistent.
    expect(() => explainIncomeChecks(opening, receipt)).toThrow(
      "conversion_binding",
    );
    checks.refusals.pop();
    checks.payment = {
      free: 0,
      restricted: 3,
      due: 1,
      version: receipt.stateVersion,
    };
    expect(() => explainIncomeChecks(opening, receipt)).toThrow(
      "payment_balance",
    );
    const observed = remote.frame;
    const verified = remote.applied;
    for (const change of [
      "source",
      "site",
      "version",
      "need",
      "missing",
      "parent",
    ]) {
      const bad = structuredClone(observed);
      const x = bad.domain!.exclusions.find(
        (e) => e.reason === "no_install_projection" && e.remote,
      );
      if (x?.reason !== "no_install_projection" || !x.remote)
        throw Error("missing_remote");
      const need = x.remote.need;
      if (change === "source") x.remote.source = "other";
      if (change === "site") x.remote.need = { ...need, targetServerId: "rd" };
      if (change === "version")
        x.remote.need = {
          ...need,
          observedAtStateVersion: verified.stateVersion + 1,
        };
      if (change === "need") x.remote.need = { ...need, needId: "other" };
      if (change === "missing") delete x.remote;
      else if (change === "parent")
        x.remote.parent = maestro ? "remote" : "liquidity";
      expect(() => explainIceRoutes(bad, verified)).toThrow("ice_remote_need");
    }
    const shared = income.explained;
    const row = shared.income.find(
      (v) => v.action === shared.execution.action,
    )!;
    expect(row.otherOrder).toBe(true);
    expect(row.order.heads).toMatchObject([{ executed: false }]);
    const frame = income.frame;
    const applied = income.applied;
    if (!maestro) {
      // No preparation for this request. A real offer from a different
      // window must not be presented as a service for the fort.
      const bad = structuredClone(observed);
      const x = bad.domain!.exclusions.find(
        (a) => a.reason === "no_install_projection" && a.remote,
      );
      expect(x?.reason === "no_install_projection" && x.staging.status).toBe(
        "declined",
      );
      const offer = (preparation.frame.domain?.exclusions ?? []).find(
        (a) =>
          a.reason === "no_install_projection" &&
          a.staging.status === "offered",
      );
      if (
        x?.reason !== "no_install_projection" ||
        x.remote?.parent !== "remote" ||
        offer?.reason !== "no_install_projection"
      )
        throw Error("missing_fixture");
      x.staging = offer.staging;
      expect(() => explainIceRoutes(bad, verified)).toThrow("ice_remote_need");
    }
    for (const corrupt of [
      "funding",
      "balance",
      "source",
      "proposal",
      "stage",
      "kind",
      "target",
      "remaining",
    ]) {
      const copy = structuredClone(frame);
      const head = copy.domain!.search.heads.find(
        (h) => h.candidate === row.order.heads[0]!.candidate,
      )!;
      if (corrupt === "funding")
        head.fundingOrder = { ...head.fundingOrder!, funding: "wrong" };
      if (corrupt === "balance")
        head.fundingOrder = { ...head.fundingOrder!, balance: 0 };
      if (
        corrupt === "kind" ||
        corrupt === "target" ||
        corrupt === "remaining"
      ) {
        const f = head.fundingOrder!;
        if (f.kind === "remaining_capacity") {
          if (corrupt !== "kind") continue;
          head.fundingOrder = {
            ...f,
            kind: "liquidity",
            target: 9,
            remaining: 9 - f.balance,
          };
        } else if (f.kind === "liquidity") {
          head.fundingOrder =
            corrupt === "kind"
              ? {
                  kind: "remaining_capacity",
                  funding: f.funding,
                  gain: f.gain,
                  balance: f.balance,
                }
              : { ...f, [corrupt]: f[corrupt] + 1 };
        } else throw Error("expected a basic funding receipt");
      }
      if (corrupt === "source")
        copy.observation!.legal.find((a) => a.action === row.action)!.source =
          "other";
      if (corrupt === "proposal")
        copy.planOffers!.bindings[row.order.proposal]!.project = "wrong";
      if (corrupt === "stage")
        copy.planOffers!.trace[row.order.proposal]!.stage = "central_scan";
      expect(() => explainIncome(copy, applied)).toThrow(
        corrupt === "source" || corrupt === "proposal" || corrupt === "stage"
          ? "income_binding"
          : "economy_receipt",
      );
    }
    const central = maestro ? "hq" : "rd";
    const other = maestro ? "rd" : "hq";
    const prep = preparation.explained;
    const ice = prep.defense!.installation!;
    expect(prep.execution.selection).toBe("direct");
    expect(ice.command).toMatchObject({
      action: prep.execution.action,
      site: central,
      card: maestro ? "Wall of Static" : "Rock Is Strong",
      cost: { credits: 2, clicks: 1 },
    });
    expect(ice.recommendation).toEqual(ice.command);
    expect(ice.installed).toBe(central);
    expect(ice.draw).toBeNull();
    checkOrigins(preparation.batch, preparation.frame.index);
    const d = prep.defense!;
    const place = (site: string) =>
      d.routes.find(
        (r) =>
          r.command.source === ice.command.source && r.command.site === site,
      )!;
    const issue = (site: string) =>
      d.excluded.find((e) => e.actionId === place(site).command.action);
    expect(place(central)).toMatchObject({
      initial: { status: "effect_missing" },
      assessment: { status: "effect_missing" },
      orders: [
        {
          eligible: true,
          retained: true,
          materialized: true,
          heads: [{ recommended: true, searched: true, priority: "P2" }],
        },
      ],
    });
    expect(issue(central)).toMatchObject({
      reason: "no_install_projection",
      staging: {
        status: "offered",
        pressure: "terminal",
        budget: {
          install: 2,
          remaining: maestro ? 0 : 4,
          rez: maestro ? 3 : 6,
          gap: maestro ? 3 : 2,
          clicksLeft: 1,
        },
      },
    });
    expect(place(other).assessment?.status).toBe("effect_missing");
    if (maestro) {
      expect(place("rd").orders).toMatchObject([
        { eligible: true, retained: false, materialized: false, heads: [] },
      ]);
      expect(d.band.placement).toEqual({
        basis: "support",
        ranked: [
          { action: place("hq").command.action, value: 18 },
          { action: place("rd").command.action, value: 18 },
        ],
        selected: [ice.command.action],
      });
      expect(issue("rd")).toMatchObject({
        staging: { status: "offered", budget: { gap: 3 } },
      });
    } else {
      expect(issue("hq")).toMatchObject({
        staging: {
          status: "offered",
          pressure: "terminal",
          budget: { gap: 2, rez: 6 },
        },
      });
      expect(place("hq").orders).toMatchObject([
        { eligible: false, retained: false, materialized: false, heads: [] },
      ]);
      expect(d.band.placement?.selected).toEqual([ice.command.action]);
    }
    const rows = prep.proposals.filter(
      (p) =>
        p.purpose.module === "corp.defend_servers" &&
        p.binding.actionId === ice.command.action,
    );
    expect(rows.map((p) => [p.stage, p.outcome, p.reason])).toEqual([
      [
        "central_scan",
        "removed",
        "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
      ],
      ["defense_service", "retained", "generic"],
    ]);
    if (maestro) {
      const ordered = preparation.frame;
      const swapped = structuredClone(ordered);
      swapped.domain!.band.placement!.ranked.reverse();
      expect(() => explainIceRoutes(swapped, preparation.applied)).toThrow(
        "ice_ranking",
      );
      const foreign = structuredClone(ordered);
      foreign.domain!.band.placement!.ranked[1]!.action =
        place("r1").command.action;
      expect(() => explainIceRoutes(foreign, preparation.applied)).toThrow(
        "ice_ranking",
      );
      const funding = fundingRd.explained.defense!;
      const route = funding.routes.find(
        (r) =>
          r.command.site === "rd" && r.assessment?.status === "funding_only",
      )!;
      expect(route).toMatchObject({
        command: { site: "rd" },
        assessment: { rezGap: 3 },
        orders: [{ retained: true, materialized: false, heads: [] }],
      });
      expect(funding.installation).toBeNull();
      const frame = structuredClone(fundingRd.frame);
      const applied = fundingRd.applied;
      frame.domain!.resources.services.find(
        (s) => s.id === route.orders[0]!.id,
      )!.actions = [];
      expect(() => explainIceRoutes(frame, applied)).toThrow("ice_order");
    } else {
      expect(newFort!.explained.defense!.installation).toMatchObject({
        command: { site: "new_remote", card: "Data Wall" },
        installed: "r1",
      });
      const order = newFort!.explained.defense!.routes.find(
        (r) =>
          r.command.site === "new_remote" && r.command.card === "Data Wall",
      )!.orders;
      expect(order).toHaveLength(1);
      expect(order[0]!.heads).toHaveLength(2);
      expect(order[0]!.heads.filter((h) => h.recommended)).toHaveLength(1);
      const frame = newFort!.frame;
      const applied = newFort!.applied;
      expect(() =>
        explainIceInstallation(
          {
            ...frame,
            iceInstall: { ...frame.iceInstall!, installed: "r2" },
          },
          applied,
        ),
      ).toThrow("ice_location");
      const duplicate = structuredClone(frame);
      duplicate.domain!.search.heads.push(duplicate.comparison!.winner);
      expect(() => explainIceRoutes(duplicate, applied)).toThrow("ice_head");
    }
  },
  120_000,
);
