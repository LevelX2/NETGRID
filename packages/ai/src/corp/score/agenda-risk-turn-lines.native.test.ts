import { getLegalActions } from "@netgrid/engine";
import { beginCorpObservation } from "../../plans/corp-decision-observation";
import { summarizeAgendaWindows } from "../../simulation/corp-agenda-exposure";
import { afterEach, expect, it } from "vitest";
import { sanitizeAiDecisionDebug } from "@netgrid/shared";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { allocateCorpCentralDefenseFromAiFacts } from "../defense/corp-central-defense-facts-adapter";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { assessCorpAgendaWindowRisk } from "../defense/corp-agenda-window-risk";
import {
  compareCorpAgendaInstallWindow,
  type CorpAgendaWindowObserver,
} from "./score-agenda-window-comparison";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it("records both unknown defense quotes even when the HQ wait ends the comparison", () => {
  const iceDefinitionId = 93;
  const game = agendaRiskFixture({
    name: "risk-lines-random-central",
    credits: 20,
    iceDefinitionId,
    handIceCount: 1,
  });
  RealEngineFixtureBuilder.forState(game.state).withRezzedCorpIceOnServer(
    "rd",
    iceDefinitionId,
  );
  game.installIce();
  const input = game.input();
  const trace: CorpAgendaWindowObserver = {
    pairs: [],
    checks: [],
    notes: new WeakMap(),
  };
  const expected = "unknown_protection:rd:subset_assessment_unknown";
  for (const site of ["r1", "new_remote"]) {
    const install = input.legalActions.find(
      (a) => a.payload?.placement === "root" && a.payload.serverId === site,
    )!;
    const recorded = compareCorpAgendaInstallWindow(
      input,
      install,
      0,
      "score",
      {
        ...trace,
        origins: [trace.checks.length],
        project: site,
      },
    );
    const unobserved = compareCorpAgendaInstallWindow(game.input(), install, 0);
    expect(recorded).toEqual(unobserved);
    expect(recorded).toMatchObject({
      knowledge: "unknown",
      reason: "hq_wait:" + expected,
    });
  }
  expect(trace.pairs.map((p) => p.project)).toEqual(["r1", "new_remote"]);
  for (const pair of trace.pairs) {
    for (const side of [pair.wait, pair.install]) {
      expect(side).not.toHaveProperty("maximum");
      expect(side).toMatchObject({
        knowledge: "unknown",
        reason: expected,
        obstacle: {
          server: "rd",
          inRunInstallers: [],
          evidence: expect.arrayContaining([
            "protectionUnknownReason:unsupported_access_relevant_ice_effect",
          ]),
          effects: [
            { active: true, kind: "random_strength_or_derez_auto_pass" },
          ],
        },
      });
    }
  }
});

it("uses the protected remote instead of retaining the only HQ agenda for more central buildup", () => {
  const game = agendaRiskFixture({ name: "risk-lines-open-hq", credits: 20 });
  game.installIce("rd");
  game.installIce();
  const input = game.input();
  const install = input.legalActions.find(
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  )!;
  const observation = beginCorpObservation(input);
  const comparison = compareCorpAgendaInstallWindow(input, install, 0, "score", {
    project: install.source!,
    origins: [0],
    notes: new WeakMap(),
    pairs: observation.windowPairs,
    checks: observation.windowChecks,
  });
  expect(comparison).toMatchObject({
    knowledge: "known",
    disposition: "improves_access_exposure",
    before: { maximumAccessiblePoints: 2 },
    after: { maximumAccessiblePoints: 0 },
  });
  expect(observation.windowPairs[0]!.install).toMatchObject({
    source: install.source,
    site: "r1",
    maximum: 0,
  });
  expect(summarizeAgendaWindows(observation)).toMatchObject({
    actions: 1,
    identifiedPoints: 2,
    open: false,
  });
  const chosen = game.decide();
  expect(chosen.action, JSON.stringify(chosen.trace)).toMatchObject({
    type: "install_card",
    source: install.source,
    payload: { placement: "root", serverId: "r1" },
  });
  expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(
    sanitizeAiDecisionDebug(chosen.decision.decisionDebug)?.planFirstDecision
      ?.turnPlanning?.agendaComparison,
  ).toEqual(chosen.trace.turnPlanning?.agendaComparison);
  game.apply(chosen.action, chosen.decision.selectedChoices);
  expect(game.view().own.gripOrHq.some((card) => card.type === "agenda")).toBe(
    false,
  );
});

it("charges the actual remaining HQ exposure after a credit preparation", () => {
  const game = agendaRiskFixture({
    name: "risk-lines-funding-wait",
    credits: 20,
    agendasInHq: 2,
  });
  game.installIce("rd");
  const input = game.input();
  const credit = input.legalActions.find(
    (action) => action.type === "gain_credit",
  )!;
  const quote = readCorpActionRiskProjection(input, credit);
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw new Error(quote.reason);
  if (!quote.runnerWindow.complete) throw new Error(quote.runnerWindow.reason);
  const risk = assessCorpAgendaWindowRisk({
    ...input,
    playerView: {
      ...quote.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
    legalActions: [],
  });
  expect(risk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
  });
  game.apply(credit);
  expect(quote.projectedView.own.credits).toBe(game.view().own.credits);
  expect(
    risk.knowledge === "known" && risk.conditionalPointExposure,
  ).toBeGreaterThan(0);
});

it("keeps a safe HQ agenda when the affordable remote is reachable by the public breaker", () => {
  const game = agendaRiskFixture({
    name: "risk-lines-safe-hq",
    credits: 40,
    iceDefinitionId: 457,
    runnerProgramId: 233,
    agendaCount: 4,
    corpScoreAgendas: 3,
  });
  game.installIce("hq");
  game.installIce("hq");
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  game.installIce();
  const input = game.input();
  const install = input.legalActions.find(
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  )!;
  expect(compareCorpAgendaInstallWindow(input, install, 0)).toMatchObject({
    knowledge: "known",
    disposition: "increases_access_exposure",
    before: { maximumAccessiblePoints: 0 },
    after: { maximumAccessiblePoints: 2 },
  });
  const chosen = game.decision();
  expect(chosen.decision.actionId).not.toBe(install.actionId);
  expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
});

it("does not give two paid runs separate copies of the Runner's money or preparation clicks", () => {
  const game = agendaRiskFixture({
    name: "risk-lines-shared-runner-budget",
    credits: 40,
    agendasInHq: 2,
    agendaCount: 2,
    iceDefinitionId: 457,
    runnerProgramId: 233,
  });
  game.installIce();
  game.installIce();
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  game.perform(
    "install_card",
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  );
  game.perform(
    "install_card",
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r2",
  );
  expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 2,
    runnerCredits: 0,
    runnerClicks: 4,
  });
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  game.perform("gain_credit", () => true, "runner");
  game.perform("gain_credit", () => true, "runner");
  game.perform("gain_credit", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
    runnerCredits: 4,
  });
});

it.each([0, 3])(
  "keeps a funded contested score attempt available when holding the only HQ agenda is already exposed at %i scored Runner agendas",
  (runnerScoreAgendas) => {
    const game = agendaRiskFixture({
      name: `risk-lines-contested-attempt-${runnerScoreAgendas}`,
      credits: 20,
      agendaCount: 4 + runnerScoreAgendas,
      runnerScoreAgendas,
      corpScoreAgendas: 3,
      handIceCount: 0,
      iceDefinitionId: 491,
      runnerProgramId: 233,
    });
    game.installIce();
    game.perform("end_turn");
    game.perform("gain_credit", () => true, "runner");
    game.perform("install_card", () => true, "runner");
    game.perform("end_turn", () => true, "runner");
    game.perform("mandatory_draw");
    game.installIce();
    const input = game.input();
    const install = input.legalActions.find(
      (action) =>
        action.payload?.placement === "root" &&
        action.payload.serverId === "r1",
    )!;
    expect(compareCorpAgendaInstallWindow(input, install, 0)).toMatchObject({
      knowledge: "known",
      disposition: "comparable_contested_window",
      before: {
        maximumAccessiblePoints: 2,
        terminalAccessPossible: runnerScoreAgendas === 3,
      },
      after: {
        maximumAccessiblePoints: 2,
        terminalAccessPossible: runnerScoreAgendas === 3,
      },
    });
    const chosen = game.decide();
    expect(chosen.action, JSON.stringify(chosen.trace)).toMatchObject({
      type: "install_card",
      source: install.source,
      payload: { placement: "root" },
    });
    expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  },
);

it("compares a direct contested install with a bound ICE-and-agenda preparation and completes the safer line", () => {
  const game = agendaRiskFixture({
    name: "risk-lines-optional-preparation",
    credits: 40,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
    iceDefinitionId: 475,
    runnerProgramId: 233,
  });
  game.installIce();
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  const prepared = game.decide();
  const planning = prepared.trace.turnPlanning!;
  expect(
    planning.heads.some(
      (head) =>
        head.moduleId === "corp.score_agenda" &&
        head.semanticActionType === "install.card",
    ),
  ).toBe(true);
  expect(
    planning.heads.some(
      (head) =>
        head.moduleId === "corp.defend_servers" &&
        prepared.input.legalActions.some(
          (action) =>
            action.actionId === head.actionId &&
            action.payload?.placement === "ice",
        ),
    ),
    JSON.stringify({
      heads: planning.heads,
      portfolio: prepared.trace.portfolio,
      agenda: planning.agendaComparison,
      defense: planning.defenseComparison,
    }),
  ).toBe(true);
  expect(
    planning.heads.some((head) =>
      head.assessment?.resourceGaps.some(
        (gap) => gap.requirement === "optional",
      ),
    ),
  ).toBe(true);
  expect(
    prepared.action,
    JSON.stringify(planning.agendaComparison),
  ).toMatchObject({
    type: "install_card",
    payload: { placement: "ice", serverId: "r1" },
  });
  expect(prepared.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
  const maximumGoalValue = Math.max(
    ...planning.agendaComparison!.lines.map((line) => line.agendaProgress),
  );
  expect(
    planning.consideredLines?.every(
      (line) =>
        (line.evaluationValues?.agenda_progress ?? 0) <= maximumGoalValue,
    ),
  ).toBe(true);
  expect(
    planning.consideredLines
      ?.filter(
        (line) => line.rootPlanInstanceId === prepared.trace.rootPlanInstanceId,
      )
      .every((line) => line.stepCount === 1),
  ).toBe(true);
  const parent = prepared.trace.rootPlanInstanceId;
  game.apply(prepared.action, prepared.decision.selectedChoices);
  const install = game.decide();
  expect(install.action).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  expect(install.trace.rootPlanInstanceId).toBe(parent);
  game.apply(install.action, install.decision.selectedChoices);
  const agendaId = install.action.source;
  game.nextCorpTurn();
  for (
    let count = 0;
    count < 4 && game.view().own.agendaPoints === 6;
    count += 1
  ) {
    const step = game.decide();
    expect(step.trace.rootPlanInstanceId).toBe(parent);
    expect(step.action.source).toBe(agendaId);
    game.apply(step.action, step.decision.selectedChoices);
  }
  expect(game.view().own.agendaPoints).toBe(8);
  expect(game.state.corp.scoreArea).toContain(agendaId);
});

function positionAfterHarmlessHqRuns(drawAgenda: boolean) {
  const agendaDefinitionId = 408;
  const iceDefinitionId = 449;
  const game = agendaRiskFixture({
    name: `risk-lines-hq-pressure-${drawAgenda}`,
    credits: 20,
    agendaDefinitionId,
    iceDefinitionId,
    handIceCount: 1,
  });
  RealEngineFixtureBuilder.forState(game.state)
    .withRezzedCorpIceOnServer("rd", iceDefinitionId)
    .withRunnerCredits(0);
  if (drawAgenda) {
    // The following mandatory draw changes what a new HQ run can hit.
    const rd = game.state.corp.rd;
    const agendaIndex = rd.findIndex(
      (id) => game.state.cardInstances[id]!.definitionId === agendaDefinitionId,
    );
    expect(agendaIndex).toBeGreaterThan(0);
    rd.unshift(...rd.splice(agendaIndex, 1));
  }
  game.perform(
    "install_card",
    (action) =>
      action.payload?.placement === "root" &&
      action.payload.serverId === "new_remote",
  );
  expect(game.view().own.gripOrHq.every((card) => card.type === "ice")).toBe(
    true,
  );
  game.perform("end_turn");
  for (let run = 0; run < 2; run++) {
    game.perform(
      "start_run",
      (action) => action.payload?.serverId === "hq",
      "runner",
    );
    for (let step = 0; game.state.run && step < 12; step++) {
      const side = game.state.activeSide;
      const next = getLegalActions(game.state, side).find(
        (action) =>
          action.type === "decline_rez" ||
          action.type === "continue_run" ||
          action.type === "access_card",
      );
      if (!next)
        throw new Error(`No HQ run continuation at ${game.state.timingPoint}`);
      game.apply(next);
    }
    expect(game.state.run).toBeUndefined();
  }
  expect(
    game
      .view()
      .publicEvents.filter(
        (event) =>
          event.type === "access_card" && event.publicPayload.serverId === "hq",
      ),
  ).toHaveLength(2);
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  game.perform("gain_credit");
  game.perform("gain_credit");
  return game;
}

it("spends the last click protecting the scoring remote after harmless HQ runs", () => {
  const game = positionAfterHarmlessHqRuns(false);
  const input = game.input();
  expect(input.playerView.own.clicks).toBe(1);
  expect(
    input.playerView.own.gripOrHq.every((card) => card.type === "ice"),
  ).toBe(true);
  expect(
    input.playerView.servers.find((server) => server.id === "hq")!.ice,
  ).toEqual([]);

  const chosen = game.decide();
  expect(chosen.action.type).toBe("install_card");
  expect(chosen.action.payload?.serverId).toBe("r1");
  expect(chosen.action.expiresAtStateVersion).toBe(
    input.playerView.stateVersion,
  );
  expect(input.legalActions).toContainEqual(
    expect.objectContaining({
      type: "install_card",
      source: chosen.action.source,
      payload: expect.objectContaining({
        placement: "ice",
        serverId: "hq",
        postInstallRezQuoteComplete: true,
        postInstallRezQuoteFinalCredits: 1,
      }),
    }),
  );
  expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
  const parent = chosen.trace.portfolio.find(
    (plan) => plan.instanceId === chosen.trace.selectedPlan?.parentInstanceId,
  );
  expect(parent?.moduleId).toBe("corp.score_agenda");
  expect(chosen.trace.selectedPlan?.parentNeedId).toBe(
    chosen.trace.selectedStep?.needId,
  );

  game.apply(chosen.action, chosen.decision.selectedChoices);
  expect(game.view().servers.find((server) => server.id === "hq")!.ice).toEqual(
    [],
  );
  expect(
    game.view().servers.find((server) => server.id === "r1")!.ice
      .map((card) => card.instanceId),
  ).toEqual([chosen.action.source]);
  expect(game.view().own.clicks).toBe(0);
});

it("restores HQ urgency when the mandatory draw exposes an agenda after harmless runs", () => {
  const game = positionAfterHarmlessHqRuns(true);
  const { input, action, decision } = game.decide();
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(allocation.status).toBe("known");
  if (allocation.status !== "known") throw new Error(allocation.reason);
  expect(allocation.evidence.hq).toMatchObject({
    threat: "acute",
    recentSuccessfulAccessRunnerTurns: 1,
  });
  expect(allocation.evidence.hq.expectedAgendaLoss.numerator).toBeGreaterThan(
    0,
  );
  game.apply(action, decision.selectedChoices);
});
