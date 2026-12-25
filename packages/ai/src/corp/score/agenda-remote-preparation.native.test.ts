import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { sanitizeAiDecisionDebug, type PlayerView } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { expectScoreCheckpointReplay } from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps one score campaign through ICE preparation, real remote binding, installation, defense and score", () => {
  const game = agendaRiskFixture({
    name: "agenda-remote-preparation",
    credits: 20,
  });
  const initial = game.state;
  game.installIce("hq");
  game.installIce("rd");
  game.perform("gain_credit");
  game.nextCorpTurn();
  const hqIceId = game.state.corp.servers.find((server) => server.id === "hq")!
    .ice[0]!;
  const prepared = game.decide();
  expect(prepared.action).toMatchObject({
    type: "install_card",
    payload: { placement: "ice", serverId: "new_remote" },
  });
  expect(prepared.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(
    prepared.input.playerView.own.gripOrHq.some(
      (card) => card.instanceId === prepared.action.source,
    ),
  ).toBe(true);
  expect(
    prepared.input.legalActions.some(
      (action) =>
        action.type === "install_card" &&
        action.source === prepared.action.source &&
        action.payload?.serverId === "hq",
    ),
  ).toBe(true);
  expect(prepared.trace.route).toMatchObject({
    actionId: prepared.action.actionId,
    stateVersion: prepared.input.playerView.stateVersion,
    planInstanceId: prepared.trace.leafExecutorInstanceId,
  });
  const root = prepared.trace.portfolio.find(
    (plan) => plan.instanceId === prepared.trace.rootPlanInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.score_agenda");
  const scoreParent = prepared.trace.rootPlanInstanceId;
  expect(prepared.trace.leafExecutorInstanceId).not.toBe(scoreParent);
  game.apply(prepared.action, prepared.decision.selectedChoices);
  const remoteId = game.state.cardInstances[prepared.action.source]!.zone;
  expect(remoteId).toMatchObject({ zone: "serverIce", serverId: "r1" });
  expect(
    game.state.corp.servers.find((server) => server.id === "hq")!.ice,
  ).toContain(hqIceId);
  const installed = game.decide();
  expect(installed.action).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  expect(installed.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(installed.trace.rootPlanInstanceId).toBe(scoreParent);
  const agendaId = installed.action.source;
  const development =
    installed.trace.turnPlanning?.selectedLine.scoreDevelopment;
  expect(development).toMatchObject({
    complete: true,
    actionId: installed.action.actionId,
    stateVersion: game.state.stateVersion,
    agendaCardId: agendaId,
    serverId: "r1",
    before: { clicks: 2, agendaPoints: 0, advancement: 0 },
    after: { clicks: 0, agendaPoints: 0, advancement: 1 },
    steps: ["advance_agenda"],
    outcome: {
      kind: "conditional_next_corp_turn",
      flexibleClicks: 3,
      creditClicks: 0,
      mandatoryDrawCount: 1,
    },
  });
  expect(installed.trace.turnPlanning?.boundary).toMatchObject({
    kind: "opponent_response_window",
    optionalityMinimum: 0,
    optionalityMaximum: 0,
  });
  expect(
    sanitizeAiDecisionDebug(installed.decision.decisionDebug)?.planFirstDecision
      ?.turnPlanning?.selectedLine.scoreDevelopment,
  ).toEqual(development);
  expect(
    buildMatchPlayerOffer(installed.input.playerView as PlayerView).legalActions.every(
      (action) => !("corpScoreDevelopmentQuote" in action),
    ),
  ).toBe(true);
  expect(
    getPlayerView(game.state, "runner").legalActions.every(
      (action) => action.corpScoreDevelopmentQuote === undefined,
    ),
  ).toBe(true);
  game.apply(installed.action);
  expect(
    game.state.corp.servers.find((server) => server.id === "r1")!.ice,
  ).toHaveLength(1);
  while (game.state.corp.clicks > 0) {
    const advance = game.decide();
    expect(advance.action).toMatchObject({
      type: "advance_card",
      source: agendaId,
    });
    expect(advance.trace.rootPlanInstanceId).toBe(scoreParent);
    game.apply(advance.action, advance.decision.selectedChoices);
  }
  expect(game.state.corp.credits).toBe(development?.after.credits);
  expect(game.state.corp.clicks).toBe(development?.after.clicks);
  expect(game.state.cardInstances[agendaId]!.advancementCounters).toBe(
    development?.after.advancement,
  );
  game.perform("end_turn");
  game.perform(
    "start_run",
    (action) => action.payload?.serverId === "r1",
    "runner",
  );
  const attackedRunId = game.state.run!.runId;
  for (let count = 0; game.state.run && count < 20; count += 1) {
    if (getLegalActions(game.state, "corp").length > 0) {
      const defense = game.decide();
      expect(defense.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
      game.apply(defense.action, defense.decision.selectedChoices);
    } else game.perform("continue_run", () => true, "runner");
  }
  expect(game.state.run).toBeUndefined();
  expect(game.state.lastSuccessfulRunId).not.toBe(attackedRunId);
  game.perform("end_turn", () => true, "runner");
  const rdCount = game.state.corp.rd.length;
  game.perform("mandatory_draw");
  expect(game.state.corp.rd).toHaveLength(rdCount - 1);
  let sawCurrentTurnConversion = false;
  for (
    let count = 0;
    game.view().own.agendaPoints === 0 && count < 4;
    count += 1
  ) {
    const scored = game.decide();
    expect(scored.action.source).toBe(agendaId);
    expect(scored.trace.rootPlanInstanceId).toBe(scoreParent);
    expect(["advance_card", "score_agenda"]).toContain(scored.action.type);
    if (scored.action.type === "advance_card") {
      const current = scored.trace.turnPlanning?.selectedLine.scoreDevelopment;
      expect(current).toMatchObject({
        actionId: scored.action.actionId,
        stateVersion: game.state.stateVersion,
        outcome: { kind: "scored", wins: false },
        after: { agendaPoints: 2 },
      });
      expect(current?.steps.at(-1)).toBe("score_agenda");
      sawCurrentTurnConversion = true;
    }
    game.apply(scored.action, scored.decision.selectedChoices);
  }
  expect(sawCurrentTurnConversion).toBe(true);
  expect(game.view().own.agendaPoints).toBe(2);
  expect(game.state.corp.scoreArea).toContain(agendaId);
  expectScoreCheckpointReplay(initial, game.state);
});
