import { getLegalActions } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps one score campaign through ICE preparation, real remote binding, installation, defense and score", () => {
  const game = agendaRiskFixture({
    name: "agenda-remote-preparation",
    credits: 20,
  });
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
  game.perform("end_turn");
  game.perform(
    "start_run",
    (action) => action.payload?.serverId === "r1",
    "runner",
  );
  for (let count = 0; game.state.run && count < 20; count += 1) {
    if (getLegalActions(game.state, "corp").length > 0) {
      const defense = game.decide();
      expect(defense.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
      game.apply(defense.action, defense.decision.selectedChoices);
    } else game.perform("continue_run", () => true, "runner");
  }
  expect(game.state.run).toBeUndefined();
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  for (
    let count = 0;
    game.view().own.agendaPoints === 0 && count < 4;
    count += 1
  ) {
    const scored = game.decide();
    expect(scored.action.source).toBe(agendaId);
    expect(scored.trace.rootPlanInstanceId).toBe(scoreParent);
    expect(["advance_card", "score_agenda"]).toContain(scored.action.type);
    game.apply(scored.action, scored.decision.selectedChoices);
  }
  expect(game.view().own.agendaPoints).toBe(2);
});
