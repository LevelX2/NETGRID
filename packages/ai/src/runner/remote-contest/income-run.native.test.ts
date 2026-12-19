import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  apply as act,
  offer,
  endTurn,
} from "../../../../../tests/maintenance-window/incident-log/fixture";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { persistentIncomeInstallRecovery } from "../hand-development/runner-persistent-install-evaluation";
import { buildAiDecisionInputDto } from "../../input-dto";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

import {
  runnerDeck,
  corpDeck,
  observeTopOperation,
  inputFor,
  decide,
} from "./runner-maintenance.test-support";
afterEach(resetResidentPlanPortfolioMemory);

function position(breaker: boolean, clicks = 4, credits = 4) {
  const state = createGameAfterSetup({
    seed: "runner-income-contest",
    agendaPointsToWin: 7,
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(credits)
    .withRunnerClicks(clicks)
    .withCorpCredits(9)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(712)
    .withRunnerCardInGrip(711)
    .withRunnerCardInGrip(733)
    .withRunnerProgramInstalled(710)
    .withRunnerProgramInstalled(712)
    .withRunnerProgramInstalled(711)
    .withRunnerResourceInstalled(651)
    .withCorpRemoteRoot("r1", 638)
    .withCorpIceOnServer("r1", 729);
  if (!breaker) {
    // Public, worn inner wall and a live toll. The two outer ICE remain hidden.
    const remote = state.corp.servers.find((s) => s.id === "r1")!;
    RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer("r1", 1218)
      .withCorpIceOnServer("r1", 703)
      .withCorpRemoteRoot("r1", 725, 0, { rezzed: true, faceup: true });
    const wall = remote.ice.splice(1, 1)[0]!;
    remote.ice.unshift(wall);
    state.cardInstances[wall]!.counters = { strain: 2 };
  }
  for (const id of [
    ...state.runner.rig.resources,
    ...state.runner.rig.programs,
  ]) {
    const c = state.cardInstances[id]!;
    if (c.definitionId === 651 || (breaker && c.definitionId === 710))
      c.maintenance = true;
  }
  for (const def of [724, 638]) {
    const id = [...state.corp.hq, ...state.corp.rd].find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    state.corp.hq = state.corp.hq.filter((i) => i !== id);
    state.corp.rd = state.corp.rd.filter((i) => i !== id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "scoreArea" },
    });
  }
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  return state;
}
function apply(
  state: GameState,
  decision: ReturnType<typeof decide>,
): GameState {
  if (!decision.actionId) throw new Error("Missing current legal action");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    actionId: decision.actionId,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  return applied.state;
}
it.each([false, true])(
  "reaches the same threatened fort after restoring the rig (%s)",
  (breaker) => {
    let state = position(breaker, 4, breaker ? 5 : 4);
    const initial = state;
    for (const side of ["runner", "corp"] as const)
      expect(
        JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, side))),
      ).not.toContain("runnerIncomeRunPreparation");
    const expected = breaker ? [3, 0, 2, 6] : [1, 3, 5, 9];
    for (let i = 0; i < 4; i++) {
      const input = inputFor(state);
      const chosen = decide(state);
      const plan = chosen.decisionDebug!.planFirstDecision!;
      const action = input.legalActions.find(
        (a) => a.actionId === chosen.actionId,
      )!;
      if (!breaker && i === 0) {
        const target = evaluateRunnerRunTargets({ input }).find(
          (t) =>
            t.targetServerId === "r1" &&
            t.runActionProjection.sourceKind === "basic_action",
        );
        expect(target).toMatchObject({
          pathPassability: "blocked_unpayable",
          recommendation: "gain_credits_first",
          creditsAfterRun: 0,
          routeQuote: {
            reachability: "conditional_access",
            guaranteedKnownCost: 5,
            fundingGap: 1,
            unknownIceCount: 2,
          },
        });
      }
      expect(action.type).toBe(
        i === 0 || (i === 1 && breaker)
          ? "repair_card"
          : "activated_card_ability",
      );
      expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
        stepId: plan.selectedStep!.stepId,
        planInstanceId: plan.leafExecutorInstanceId,
      });
      if (i < 3)
        expect(
          action.runnerIncomeRunPreparation?.routes.find(
            (r) => r.targetServerId === "r1",
          )?.remainingCredits,
        ).toBe(expected[3]);
      else expect(action.runnerPrepaidRunQuote?.targetServerId).toBe("r1");
      state = apply(state, chosen);
      expect(state.runner.credits).toBe(expected[i]);
      expect(state.runner.clicks).toBe(3 - i);
    }
    expect(state.run?.attackedServerId).toBe("r1");
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it.each([4, 5])(
  "prices the toll separately from a grouped overload with %i credits",
  (credits) => {
    const input = inputFor(position(false, 4, credits));
    const route = evaluateRunnerRunTargets({ input }).find(
      (t) =>
        t.targetServerId === "r1" &&
        t.runActionProjection.sourceKind === "basic_action",
    )!;
    // The two unknown outer layers are still conditional. The visible wall
    // needs one pump and one overload. The tag toll then costs two more.
    expect(route.routeQuote).toMatchObject({
      reachability: "conditional_access",
      unknownIceCount: 2,
      guaranteedKnownCost: 5,
      fundingGap: 5 - credits,
    });
    expect(route.creditsAfterRun).toBe(0); // Missing funds are recorded separately.
    expect(route.pathPassability).toBe(
      credits < 5 ? "blocked_unpayable" : "reachable",
    );
    expect(
      route.routeQuote!.evidence.some((e) =>
        e.startsWith(
          credits < 5
            ? "successful_run_toll_funding_after_source_cost:"
            : "successful_run_toll_pay:",
        ),
      ),
    ).toBe(true);
  },
);
it("keeps the legal repair out of a two-action contest with no cash advantage", () => {
  const state = position(false, 2, 4);
  const input = inputFor(state);
  const repair = input.legalActions.find((a) => a.type === "repair_card")!;
  expect(
    repair.runnerIncomeRunPreparation?.routes.find(
      (r) => r.targetServerId === "r1",
    )?.remainingCredits,
  ).toBe(5);
  expect(decide(state).actionId).not.toBe(repair.actionId);
});
it("rejects stale budgets and extra private route fields at the DTO boundary", () => {
  const input = inputFor(position(false));
  const action = input.legalActions.find((a) => a.runnerIncomeRunPreparation)!;
  const q = action.runnerIncomeRunPreparation!;
  q.stateVersion++;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_preparation",
  );
  q.stateVersion--;
  const route = q.routes[0]!;
  route.remainingCredits++;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_route",
  );
  route.remainingCredits--;
  Object.assign(route, { futureActionId: "forbidden" });
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_route",
  );
});

// Native counterpart to D111. All draws and income after the installation
// are newly offered. The installed source must not count as present cash.
it("restores grip and cash after investing in the first income source", () => {
  let state = createGameAfterSetup({
    seed: "runner-invest-recover",
    runnerDeck,
    corpDeck,
    agendaPointsToWin: 7,
  });

  state = act(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = endTurn(state, "corp");
  const op = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 727,
  )!;
  removeEverywhere(state, op.instanceId);
  state.corp.rd.unshift(op.instanceId);
  op.zone = { side: "corp", zone: "rd" };
  state = observeTopOperation(state);
  state = endTurn(endTurn(state, "runner"), "corp");
  const log = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 728,
  )!;
  removeEverywhere(state, log.instanceId);
  state.corp.archives.push(log.instanceId);
  Object.assign(log, {
    faceup: true,
    zone: { side: "corp", zone: "archives" },
  });
  const builder = RealEngineFixtureBuilder.forState(state);
  builder
    .withRunnerCredits(4)
    .withCorpCredits(12)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(717)
    .withRunnerCardInGrip(731)
    .withRunnerProgramInstalled(711)
    .withRunnerProgramInstalled(710)
    .withRunnerProgramInstalled(712)
    .withCorpIceOnServer("hq", 729)
    .withRezzedCorpIceOnServer("rd", 658)
    .withCorpIceOnServer("rd", 703)
    .withRezzedCorpIceOnServer("r1", 704)
    .withRezzedCorpIceOnServer("r1", 1218)
    .withCorpRemoteRoot("r1", 725, 0, { rezzed: true, faceup: true })
    .withCorpRemoteRoot("r1", 1234, 0, { rezzed: true, faceup: true });
  for (const c of Object.values(state.cardInstances)) {
    if (c.definitionId === 651) {
      removeEverywhere(state, c.instanceId);
      state.runner.grip.push(c.instanceId);
      Object.assign(c, {
        zone: { side: "runner", zone: "grip" },
        faceup: false,
        rezzed: false,
      });
    }
    if (
      c.definitionId === 710 &&
      state.runner.rig.programs.includes(c.instanceId)
    )
      c.maintenance = true;
  }
  for (const def of [724, 1241]) {
    const c = Object.values(state.cardInstances).find(
      (x) => x.definitionId === def,
    )!;
    removeEverywhere(state, c.instanceId);
    state.corp.scoreArea.push(c.instanceId);
    Object.assign(c, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  // The hand-recovery draw is a duplicate of the installed Decoder. Its
  // identity is not known to the AI before drawing. Pin that neutral draw so
  // changes to the curated list cannot insert a new economy/hand-development
  // opportunity into this specific income-recovery continuation.
  const draw = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === 712,
  );
  expect(draw).toBeDefined();
  state.runner.stack = [
    draw!,
    ...state.runner.stack.filter((id) => id !== draw),
  ];
  expect(state.activeSide).toBe("runner");
  const short = structuredClone(state);
  short.runner.clicks = 3;
  const quote = (s: GameState) => {
    const input = inputFor(s);
    expect(runnerDamageThreatAssessment(input).flatlineRisk).toMatchObject({
      level: "confirmed",
      handCount: 4,
      recommendedHandFloor: 4,
    });
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 651,
    )!;
    const a = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === card.instanceId,
    )!;
    expect(a).toBeDefined();
    return persistentIncomeInstallRecovery(input, card, a, 4, 0);
  };
  expect(quote(short)).toBeUndefined();
  expect(quote(state)).toMatchObject({ incomePerClick: 2, recoveryClicks: 2 });
  const initial = state;
  for (let i = 0; i < 4; i++) {
    const d = decide(state);
    const a = inputFor(state).legalActions.find(
      (a) => a.actionId === d.actionId,
    )!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    if (i === 1) expect(a.type).toBe("draw_card");
    if (i >= 2) {
      expect(a).toMatchObject({
        type: "activated_card_ability",
        costs: [{ clicks: 1 }],
        payload: { gainCreditsAmount: 2 },
      });
      expect(state.cardInstances[a.source]!.definitionId).toBe(651);
    }
    if (i === 0) {
      expect(a.type).toBe("install_card");
      expect(state.cardInstances[a.source]!.definitionId).toBe(651);
    }
    state = apply(state, d);
    if (i === 0) expect(state.runner.credits).toBe(0);
  }
  expect(state.runner.grip.length).toBeGreaterThanOrEqual(4);
  expect(state.runner.credits).toBeGreaterThanOrEqual(4);
  expect(state.runner.clicks).toBe(0);
  expect(
    replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
