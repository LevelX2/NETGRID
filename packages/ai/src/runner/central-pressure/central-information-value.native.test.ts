import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  validateGameState,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { standardSnapshot } from "../../simulation/rd-express.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { GameState, LegalAction, AiDecision } from "@netgrid/shared";

import { afterEach, expect, it } from "vitest";
import {
  expectComparedRunnerActions,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
afterEach(resetResidentPlanPortfolioMemory);

const corp = standardSnapshot("standard_corp_chrome_rush_bureau");
const runner = standardSnapshot("standard_runner_rd_express");
function step(state: GameState, action: LegalAction, decision?: AiDecision) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision?.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function position({
  hq = 5,
  pool = true,
  cash = 11,
  concealed = true,
  recent = true,
  goal = 5,
  stolen = 2,
  hqIce = 491,
} = {}) {
  let state = createGameAfterSetup({
    seed: "runner-probe-price",
    agendaPointsToWin: goal,
    runnerDeck: {
      id: runner.sourceDeckId,
      side: "runner",
      name: runner.name,
      identity: runner.identityCardId,
      cards: runner.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
    corpDeck: {
      id: corp.sourceDeckId,
      side: "corp",
      name: corp.name,
      identity: corp.identityCardId,
      cards: corp.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
  });
  const act = (type: LegalAction["type"]) =>
    step(state, getLegalActions(state, "corp").find((a) => a.type === type)!);
  state = act("mandatory_draw");
  for (const def of [415, 426].slice(0, stolen)) {
    const c = Object.values(state.cardInstances).find(
      (x) => x.definitionId === def,
    )!;
    removeFromAllZones(state, c.instanceId);
    state.runner.scoreArea.push(c.instanceId);
    Object.assign(c, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  }
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 418, 3)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(182)
    .withRunnerCardInGrip(314)
    .withRunnerCardInGrip(161)
    .withRunnerCardInGrip(180)
    .withRunnerCardInGrip(252)
    .withRezzedCorpIceOnServer("hq", hqIce)
    .withRezzedCorpIceOnServer("rd", 482)
    .withRezzedCorpIceOnServer("rd", 450)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(226)
    .withRunnerCredits(cash)
    .withCorpCredits(10);
  if (pool) b.withRunnerProgramInstalled(283);
  state.runner.memoryUsed = pool ? 3 : 2;
  if (concealed)
    b.withCorpIceOnServer("hq", 464).withCorpIceOnServer("rd", 473);
  for (const id of [432, 517, 509, 524, 546].slice(0, hq))
    b.withCorpCardInHq(id);
  if (recent) state = act("score_agenda");
  else {
    const id = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    removeFromAllZones(state, id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
      advancementCounters: 0,
    });
  }
  state = act("end_turn");
  return state;
}
function runnerInput(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: runner,
  });
}

function choose(state: GameState, reverse = false) {
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const input = runnerInput(state);
  if (reverse) {
    input.legalActions = [...input.legalActions].reverse();
    input.playerView.legalActions = [
      ...input.playerView.legalActions,
    ].reverse();
  }
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const targets = evaluateRunnerRunTargets({ input });
  const actions = (server: string) =>
    input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    )!;
  const hq = actions("hq");
  const rd = actions("rd");
  expect(hq).toBeDefined();
  expect(rd).toBeDefined();
  const path = targets.find((t) => t.actionId === hq.actionId)!;
  return {
    input,
    decision,
    hq,
    rd,
    path,
    plan: decision.decisionDebug!.planFirstDecision!,
  };
}

it.each([
  { hq: 5, recent: true, server: "hq" },
  { hq: 1, recent: true, server: "rd" },
  { hq: 5, recent: false, server: "rd" },
  { hq: 5, recent: true, server: "rd", goal: 7, stolen: 1 },
])(
  "weighs a $hq-card HQ against R&D (just scored $recent), then accesses $server",
  ({ server, ...setup }) => {
    const state = position(setup);
    const result = choose(state);
    const { action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision,
      { root: "runner.pressure_central", executor: "runner.pressure_central" },
    );
    expect(result.path).toMatchObject({
      pathCost: 2,
      creditsAfterRun: 11,
      routeQuote: { restrictedCreditsSpent: 2, fundingGap: 0 },
      prerunReserveQuote: { status: "satisfied" },
    });
    expectComparedRunnerActions(result.decision, "runner.pressure_central", [
      result.hq,
      result.rd,
    ]);
    expect(action).toMatchObject({
      type: "start_run",
      payload: { serverId: server },
    });
    let current = step(state, action, result.decision);
    let accessed = false;
    const poolId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 283,
    )!;
    const pool = (s: GameState) => s.cardInstances[poolId]!.counters?.bit ?? 0;
    const startingPool = pool(state);
    // The Corp declines the hidden layer. The Runner chooses every break and access.
    for (let n = 0; n < 36 && current.run && !accessed; n++) {
      if (current.activeSide === "corp") {
        const decline = getLegalActions(current, "corp").find(
          (a) => a.type === "decline_rez",
        )!;
        current = step(current, decline);
        continue;
      }
      const input = runnerInput(current);
      const d = chooseAiAction(input);
      expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const selected = input.legalActions.find(
        (a) => a.actionId === d.actionId,
      )!;
      expect(d.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: plan.rootPlanInstanceId,
        selectedPlan: { moduleId: "runner.convert_run_window" },
        route: {
          actionId: selected.actionId,
          stateVersion: current.stateVersion,
        },
      });
      accessed = selected.type === "access_card";
      const next = step(current, selected, d);
      if (server === "hq" && selected.type === "pump_breaker") {
        // Both boosts are necessary. The same action ID is offered in a new state.
        const canBreak = (s: GameState) =>
          getLegalActions(s, "runner").some(
            (a) =>
              a.type === "break_subroutine" && a.source === selected.source,
          );
        expect(canBreak(current)).toBe(false);
        expect(pool(next)).toBe(pool(current) - 1);
        expect(canBreak(next)).toBe(pool(next) === 0);
      }
      current = next;
    }
    expect(accessed).toBe(true);
    if (server === "hq") expect(startingPool - pool(current)).toBe(2);
    expect(current.runner.credits).toBe(state.runner.credits);
    const replay = replayEvents(
      state,
      current.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(current));
  },
);

it("keeps the same costly HQ probe out when two liquid credits are needed", () => {
  const { hq, path, plan } = choose(position({ pool: false }));
  expect(path).toMatchObject({
    pathCost: 2,
    creditsAfterRun: 9,
    prerunReserveQuote: { status: "satisfied" },
  });
  expect(plan.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: hq.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.pressure_central",
    }),
  );
});

it("respects a blocked hidden ICE reserve despite matching restricted credits", () => {
  const { hq, path, plan } = choose(position({ cash: 1 }));
  expect(path).toMatchObject({
    pathCost: 2,
    routeQuote: { restrictedCreditsSpent: 2 },
    prerunReserveQuote: { status: "blocked" },
  });
  expect(plan.turnPlanning!.heads.some((h) => h.actionId === hq.actionId)).toBe(
    false,
  );
});

it.each([false, true])(
  "compares both direct runs with the multiaccess event and pays only for the chosen R&D event (reverse %s)",
  (reverse) => {
    const state = position({ concealed: false });
    const { input, decision, hq, rd } = choose(state, reverse);
    const { action } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
    });
    expect(action).toMatchObject({
      type: "play_event",
      payload: { serverId: "rd" },
    });
    expectComparedRunnerActions(decision, "runner.pressure_central", [
      hq,
      rd,
      action,
    ]);
    const next = applyNativeAuditAction(
      state,
      action,
      decision.selectedChoices,
    );
    expect(next.run?.attackedServerId).toBe("rd");
    expect(next.runner.clicks).toBe(state.runner.clicks - 1);
    expect(next.runner.grip).toEqual(
      state.runner.grip.filter((id) => id !== action.source),
    );
    expect(next.runner.credits).toBe(
      state.runner.credits -
        action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    );
  },
);

it("admits a mixed payment up to the liquid budget", () => {
  const { hq, path, plan } = choose(position({ hqIce: 444 }));
  expect(path).toMatchObject({
    pathCost: 3,
    creditsAfterRun: 10,
    routeQuote: { restrictedCreditsSpent: 2, fundingGap: 0 },
    prerunReserveQuote: { status: "satisfied" },
  });
  expect(plan.turnPlanning!.heads.some((h) => h.actionId === hq.actionId)).toBe(
    true,
  );
});
