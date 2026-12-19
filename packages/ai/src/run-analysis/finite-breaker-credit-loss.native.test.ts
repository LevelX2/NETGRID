import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  moveRunnerCardCopyToGrip,
  putCorpIceCopyOnServer,
  scoreCorpAgendaForTest,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import decks from "../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "./trace-rules-profile-planning";
import { runnerTerminalContestThreat } from "../runtime/runner-terminal-contest-threat";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function nativeStep(state: GameState, action: LegalAction) {
  const before = structuredClone(state);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${action.actionId}:${result.error.message}`);
  const replay = replayEvents(before, [result.event]);
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

/** A new native scenario with G75's public deadline/rig/ICE geometry. The
 * exact historical SV256/hash and counterfactual live separately in the JOB
 * evidence; this fixture does not pretend to replay that captured match. */
function fixture(
  options: {
    credits?: number;
    maintained?: boolean;
    secondIce?: boolean;
    secondBreaker?: boolean;
    badPublicity?: number;
    publiclyScoredRemote?: boolean;
    clicks?: number;
  } = {},
) {
  const runnerDeck: DeckDefinition = {
    ...decks.decks.runner,
    side: "runner",
    cards: decks.decks.runner.cards.map((c) =>
      c.id === 660 && options.secondBreaker ? { ...c, quantity: 2 } : c,
    ),
  };
  let state = createGameAfterSetup({
    seed: "finite-breaker-credit-loss",
    matchId: `finite-breaker-credit-loss-${matches.size}-${options.credits ?? 17}-${!!options.secondIce}-${!!options.secondBreaker}`,
    runnerDeck,
    corpDeck: {
      ...decks.decks.corp,
      side: "corp",
      cards: decks.decks.corp.cards.map((c) =>
        c.id === 646 ? { ...c, quantity: 3 } : c,
      ),
    },
  });
  if (options.publiclyScoredRemote) {
    state = nativeStep(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
    );
    RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
      "r2",
      646,
      CARD_DEFINITIONS_BY_ID[646]!.advancementRequirement!,
    );
    const agendaId = state.corp.servers.find((s) => s.id === "r2")!.root[0]!;
    state = nativeStep(
      state,
      getLegalActions(state, "corp").find(
        (a) => a.type === "score_agenda" && a.source === agendaId,
      )!,
    );
    state = toRunnerTurnFromCorpMain(state);
  } else {
    state = toRunnerTurn(state);
  }
  matches.add(state.matchId);
  const setup = RealEngineFixtureBuilder.forState(state);
  setup
    .withRunnerCredits(30)
    .withCorpCredits(3)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(660)
    .withCorpRemoteRoot("r2", 667, 2)
    .withRezzedCorpIceOnServer("r2", 654);
  for (let n = options.publiclyScoredRemote ? 1 : 0; n < 3; n++)
    scoreCorpAgendaForTest(state, 646);
  state.corp.badPublicity = options.badPublicity ?? 0;
  if (options.secondIce) {
    const id = putCorpIceCopyOnServer(state, "r2", 654);
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  const nightjar = state.runner.rig.programs[0]!;
  if (options.secondBreaker) {
    const id = moveRunnerCardCopyToGrip(state, 660);
    const install = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === id,
    )!;
    state = nativeStep(state, install);
  }
  state.runner.credits = options.credits ?? 17;
  state.runner.clicks = options.clicks ?? 4;
  state.runner.memoryUsed = state.runner.rig.programs.length;
  if (options.maintained !== false)
    state.cardInstances[nightjar]!.maintenance = true;
  expect(validateGameState(state).ok).toBe(true);
  const ownDeckSnapshot = {
    deckSnapshotId: "finite-breaker-native",
    side: "runner" as const,
    cards: runnerDeck.cards.map((c) => ({
      cardId: c.id,
      quantity: c.quantity,
    })),
  };
  const input = (current = state) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot,
    });
  return { state, nightjar, input };
}

function pathFor(f: ReturnType<typeof fixture>, state = f.state) {
  const input = f.input(state),
    view = input.playerView;
  const remote = view.servers.find((s) => s.id === "r2")!;
  const runCredits = state.run?.badPublicityCredits ?? 0;
  return assessKnownRezzedIcePath(
    remote.ice,
    view.own.rig!,
    runnerRunPathCreditBudgetWithVisiblePools(
      view.own.credits + runCredits,
      view.own.rig!,
      { liquidCredits: view.own.credits },
    ),
    remote.root,
    view.opponent.credits,
    visibleRunnerPathTraceContext(input),
  );
}

function enter(state: GameState) {
  const run = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r2",
  )!;
  state = nativeStep(state, run);
  return passApproachWindow(state);
}

function passApproachWindow(state: GameState) {
  if (state.timingPoint === "run.approach_ice") {
    const pass = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez",
    );
    expect(pass).toBeDefined();
    state = nativeStep(state, pass!);
  }
  expect(state.timingPoint).toBe("run.encounter_ice");
  return state;
}

function passToInnerEncounter(state: GameState) {
  state = nativeStep(
    state,
    getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
  );
  for (let n = 0; n < 6 && state.timingPoint !== "run.encounter_ice"; n++) {
    const continuation = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ].filter((a) => a.type === "continue_run" || a.type === "decline_rez");
    expect(continuation).toHaveLength(1);
    state = nativeStep(state, continuation[0]!);
  }
  expect(state.timingPoint).toBe("run.encounter_ice");
  return state;
}

describe("finite breaker sources before optional credit losses (SP-961)", () => {
  it("repairs for the terminal remote through its Coverage child, then really runs, breaks both subroutines and steals", () => {
    const f = fixture({ publiclyScoredRemote: true });
    let state = f.state;
    const original = structuredClone(state);
    const before = f.input(state),
      remote = before.playerView.servers.find((s) => s.id === "r2")!;
    expect(remote.root[0]).toMatchObject({
      known: false,
      advancementCounters: 2,
    });
    expect(remote.root[0]).not.toHaveProperty("definitionId");
    expect(before.playerView.opponent.agendaPoints).toBe(6);
    expect(before.playerView.publicEvents).toContainEqual(
      expect.objectContaining({
        type: "score_agenda",
        publicPayload: expect.objectContaining({
          actor: "corp",
          targets: expect.objectContaining({ scoredFromServerId: "r2" }),
        }),
      }),
    );
    expect(runnerTerminalContestThreat(before)).toMatchObject({
      kind: "opponent_matchpoint",
      remoteServerIds: ["r2"],
    });
    const repairDecision = chooseAiAction(before);
    const first = repairDecision.decisionDebug?.planFirstDecision;
    const repair = before.legalActions.find(
      (a) => a.actionId === repairDecision.actionId,
    )!;
    expect(repair).toMatchObject({
      type: "repair_card",
      source: f.nightjar,
      costs: [{ clicks: 1, credits: 2 }],
    });
    expect(repairDecision).toMatchObject({
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(first?.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
    expect(
      first?.portfolio.find((p) => p.instanceId === first?.rootPlanInstanceId)
        ?.moduleId,
    ).toBe("runner.contest_remote");
    expect(first?.selectedPlan?.parentInstanceId).toBe(
      first?.rootPlanInstanceId,
    );
    expect(first?.priority?.effectiveClass).toBe("P2");
    expect(first?.route).toMatchObject({
      actionId: repair.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: first?.selectedStep?.planInstanceId,
    });
    state = nativeStep(state, repair);
    expect(state.runner).toMatchObject({ credits: 15, clicks: 3 });
    expect(pathFor(f, state)).toMatchObject({
      blocked: false,
      canReachAccess: true,
      visibleBreakCost: 1,
      maintenanceSourceIds: [f.nightjar],
    });
    const runDecision = chooseAiAction(f.input(state));
    const run = getLegalActions(state, "runner").find(
      (a) => a.actionId === runDecision.actionId,
    )!;
    expect(run).toMatchObject({
      type: "start_run",
      payload: { serverId: "r2" },
    });
    expect(
      runDecision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.contest_remote");
    state = nativeStep(state, run);
    state = passApproachWindow(state);
    const breakDecision = chooseAiAction(f.input(state));
    const broken = getLegalActions(state, "runner").find(
      (a) => a.actionId === breakDecision.actionId,
    )!;
    expect(broken).toMatchObject({
      type: "break_subroutine",
      source: f.nightjar,
      subroutineIndexes: [0, 1],
    });
    expect(
      breakDecision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    state = nativeStep(state, broken);
    const actions = [broken.type];
    for (let n = 0; n < 8 && state.run; n++) {
      const legal = [
        ...getLegalActions(state, "runner"),
        ...getLegalActions(state, "corp"),
      ];
      const offered = legal.filter((a) =>
        ["continue_run", "decline_rez", "access_card", "steal_agenda"].includes(
          a.type,
        ),
      );
      expect(offered).toHaveLength(1);
      actions.push(offered[0]!.type);
      state = nativeStep(state, offered[0]!);
    }
    expect(actions).toContain("steal_agenda");
    expect(state.runner).toMatchObject({
      credits: 14,
      clicks: 2,
    });
    expect(f.input(state).playerView.own.agendaPoints).toBe(2);
    expect(f.input(state).playerView.opponent.agendaPoints).toBe(6);
    expect(state.corp.servers.find((s) => s.id === "r2")!.root).toEqual([]);
    const replay = replayEvents(
      original,
      state.eventLog.slice(original.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("does not infer this terminal remote solely from Corp score totals", () => {
    const f = fixture();
    const input = f.input();
    expect(input.playerView.opponent.agendaPoints).toBe(6);
    expect(
      input.playerView.servers.find((s) => s.id === "r2")!.root[0],
    ).toMatchObject({
      known: false,
      advancementCounters: 2,
    });
    expect(runnerTerminalContestThreat(input)).toMatchObject({
      kind: "opponent_matchpoint",
      remoteServerIds: [],
    });
  });

  it("runs directly with the active installed answer instead of creating another coverage preparation", () => {
    const f = fixture({ publiclyScoredRemote: true, maintained: false });
    const input = f.input();
    expect(pathFor(f)).toMatchObject({ blocked: false, canReachAccess: true });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toMatchObject({
      type: "start_run",
      payload: { serverId: "r2" },
    });
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan?.moduleId).toBe("runner.contest_remote");
    expect(pf.rootPlanInstanceId).toBe(pf.leafExecutorInstanceId);
    expect(nativeStep(f.state, action).run?.attackedServerId).toBe("r2");
  });

  it("does not repair for an immediate terminal run when the legal repair leaves no payable ETR break", () => {
    const f = fixture({ publiclyScoredRemote: true, credits: 2, clicks: 2 });
    const input = f.input();
    const repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.nightjar,
    )!;
    expect(repair).toBeDefined();
    expect(repair.costs).toEqual([{ clicks: 1, credits: 2 }]);
    expect(runnerTerminalContestThreat(input)).toMatchObject({
      remoteServerIds: ["r2"],
    });
    const repaired = nativeStep(f.state, repair);
    expect(repaired.runner).toMatchObject({ credits: 0, clicks: 1 });
    expect(pathFor(f, repaired)).toMatchObject({
      blocked: true,
      canReachAccess: false,
    });
    expect(chooseAiAction(input).actionId).not.toBe(repair.actionId);
  });

  it("pays the ETR break before clamping a loss to the remaining actual money", () => {
    const f = fixture({ credits: 1, maintained: false });
    expect(pathFor(f)).toMatchObject({
      blocked: false,
      visibleBreakCost: 1,
      creditsAfterPath: 0,
    });
    let state = enter(f.state);
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find(
        (a) =>
          a.type === "break_subroutine" && a.subroutineIndexes?.includes(1),
      )!,
    );
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
    );
    expect(state.runner.credits).toBe(0);
    expect(state.run).toMatchObject({
      attackedServerId: "r2",
      position: { kind: "server" },
    });
  });

  it("does not claim a break with no usable money", () => {
    const f = fixture({ credits: 0, maintained: false });
    expect(pathFor(f)).toMatchObject({ blocked: true, canReachAccess: false });
    const state = enter(f.state);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
  });

  it("fails closed when the current Engine loss quote lacks its amount", () => {
    const f = fixture({ maintained: false });
    const input = f.input(),
      remote = input.playerView.servers.find((s) => s.id === "r2")!;
    Reflect.deleteProperty(
      remote.ice[0]!.effectiveRunQuote!.subroutines[0]!,
      "amount",
    );
    expect(() =>
      assessKnownRezzedIcePath(
        remote.ice,
        input.playerView.own.rig!,
        17,
        remote.root,
      ),
    ).toThrow("Current Engine credit-loss amount is unavailable.");
  });

  it("retains the ordinary source-preserving break for an outer ICE instead of reusing one overload twice", () => {
    const f = fixture({ credits: 4, maintained: false, secondIce: true });
    expect(pathFor(f)).toMatchObject({
      blocked: false,
      visibleBreakCost: 3,
      creditsAfterPath: 1,
      maintenanceSourceIds: [f.nightjar],
    });
    const short = fixture({ credits: 2, maintained: false, secondIce: true });
    expect(pathFor(short)).toMatchObject({
      blocked: true,
      canReachAccess: false,
    });
    let state = enter(f.state);
    const preserving = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        a.payload?.subroutineIndex === 1 &&
        !a.costs.some((c) => c.maintenanceSourceCardId),
    )!;
    expect(preserving.costs).toEqual([{ credits: 1 }]);
    state = nativeStep(state, preserving);
    state = passToInnerEncounter(
      nativeStep(
        state,
        getLegalActions(state, "runner").find(
          (a) =>
            a.type === "break_subroutine" &&
            a.payload?.subroutineIndex === 0 &&
            !a.costs.some((c) => c.maintenanceSourceCardId),
        )!,
      ),
    );
    expect(state.cardInstances[f.nightjar]!.maintenance).toBeUndefined();
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find(
        (a) =>
          a.type === "break_subroutine" &&
          a.subroutineIndexes?.length === 2 &&
          a.costs.some((c) => c.maintenanceSourceCardId),
      )!,
    );
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
    );
    expect(state.runner.credits).toBe(1);
    expect(state.cardInstances[f.nightjar]!.maintenance).toBe(true);
  });

  it("can spend two distinct sources once each when a second actual breaker exists", () => {
    const f = fixture({
      credits: 4,
      maintained: false,
      secondIce: true,
      secondBreaker: true,
    });
    const path = pathFor(f);
    expect(path).toMatchObject({
      blocked: false,
      visibleBreakCost: 2,
      creditsAfterPath: 2,
    });
    expect(new Set(path.maintenanceSourceIds)).toEqual(
      new Set(f.state.runner.rig.programs),
    );
    let state = enter(f.state);
    const first = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.nightjar &&
        a.subroutineIndexes?.length === 2 &&
        a.costs.some((c) => c.maintenanceSourceCardId),
    )!;
    state = passToInnerEncounter(nativeStep(state, first));
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.nightjar,
      ),
    ).toBe(false);
    const second = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source !== first.source &&
        a.subroutineIndexes?.length === 2 &&
        a.costs.some((c) => c.maintenanceSourceCardId),
    )!;
    state = nativeStep(state, second);
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
    );
    expect(state.runner.credits).toBe(2);
    expect(
      state.runner.rig.programs.every(
        (id) => state.cardInstances[id]!.maintenance,
      ),
    ).toBe(true);
  });

  it("keeps run-only credits available after a loss of zero general credits", () => {
    const f = fixture({ credits: 0, maintained: false, badPublicity: 3 });
    let state = enter(f.state);
    expect(pathFor(f, state)).toMatchObject({
      blocked: false,
      visibleBreakCost: 1,
      creditBudgetAfterPath: { credits: 2, traceEligibleCredits: 0 },
    });
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find(
        (a) =>
          a.type === "break_subroutine" && a.subroutineIndexes?.includes(1),
      )!,
    );
    state = nativeStep(
      state,
      getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
    );
    expect(state.runner.credits).toBe(0);
    expect(state.run?.badPublicityCredits).toBe(2);
  });
});
