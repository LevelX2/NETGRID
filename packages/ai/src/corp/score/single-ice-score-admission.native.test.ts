import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { assessCorpAgendaInstallProtection } from "../defense/agenda-install-risk-projection";

afterEach(resetResidentPlanPortfolioMemory);

it("uses a funded single-ICE scoring window near Runner matchpoint and completes it", () => {
  const game = agendaRiskFixture({
    name: "single-ice-score-admission",
    runnerScoreAgendas: 2,
    credits: 20,
  });
  // Isolate admission from competing central setup. The open-HQ allocation
  // and whole-turn comparison have their own native regression cases.
  game.installIce("hq");
  game.installIce("rd");
  game.perform("gain_credit");
  game.nextCorpTurn();
  game.installIce();
  expect(game.view().opponent.agendaPoints).toBe(4);
  let scoreParent: string | undefined;
  let agendaId: string | undefined;
  for (let count = 0; count < 2; count += 1) {
    const chosen = game.decide();
    if (
      chosen.action.type === "install_card" &&
      chosen.action.payload?.placement === "root"
    ) {
      expect(chosen.action.payload.serverId).toBe("r1");
      expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
      scoreParent = chosen.trace.rootPlanInstanceId;
      agendaId = chosen.action.source;
      game.apply(chosen.action);
      break;
    }
    expect(chosen.action.payload?.serverId).not.toBe("r1");
    game.apply(chosen.action);
  }
  expect(agendaId).toBeDefined();
  expect(
    game.view().servers.find((server) => server.id === "r1")!.ice,
  ).toHaveLength(1);
  game.perform("end_turn");
  game.perform(
    "start_run",
    (action) => action.payload?.serverId === "r1",
    "runner",
  );
  for (let count = 0; game.state.run && count < 20; count += 1) {
    if (getLegalActions(game.state, "corp").length > 0) {
      const chosen = game.decide();
      expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
      game.apply(chosen.action, chosen.decision.selectedChoices);
    } else {
      game.perform("continue_run", () => true, "runner");
    }
  }
  expect(game.state.run).toBeUndefined();
  expect(getPlayerView(game.state, "runner").own.agendaPoints).toBe(4);
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  for (
    let count = 0;
    game.view().own.agendaPoints === 0 && count < 4;
    count += 1
  ) {
    const chosen = game.decide();
    expect(chosen.action.source).toBe(agendaId);
    expect(chosen.trace.rootPlanInstanceId).toBe(scoreParent);
    expect(["advance_card", "score_agenda"]).toContain(chosen.action.type);
    game.apply(chosen.action, chosen.decision.selectedChoices);
  }
  expect(game.view().own.agendaPoints).toBe(2);
});

it("keeps installation, rez and advancement on one funded budget", () => {
  const game = agendaRiskFixture({ name: "single-ice-unfunded", credits: 1 });
  game.installIce();
  const input = game.input();
  const action = input.legalActions.find(
    (offered) =>
      offered.type === "install_card" &&
      offered.payload?.placement === "root" &&
      offered.payload.serverId === "r1",
  )!;
  const assessment = assessCorpAgendaInstallProtection(
    input,
    action,
    {
      creditBreakdown: [
        { reserveId: `remaining_advancement:${action.source}`, credits: 3 },
      ],
      hardClickReserve: 0,
    },
    { numerator: 0, denominator: 1 },
  ).assessment;
  expect(assessment).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
    availableCorpCredits: 1,
    totalScoreReserveCredits: 3,
  });
  const chosen = game.decide();
  expect(chosen.action.actionId).not.toBe(action.actionId);
});

it.each([1, 2])(
  "does not certify %i affordable walls as protection against a reachable real breaker",
  (layers) => {
    const game = agendaRiskFixture({
      name: `single-ice-breaker-${layers}`,
      iceDefinitionId: 491,
      runnerProgramId: 233,
      credits: 20,
    });
    game.installIce();
    if (layers === 2) game.installIce("r1");
    game.perform("end_turn");
    game.perform("gain_credit", () => true, "runner");
    game.perform(
      "install_card",
      (action) => game.state.cardInstances[action.source]?.definitionId === 233,
      "runner",
    );
    game.perform("end_turn", () => true, "runner");
    game.perform("mandatory_draw");
    const input = game.input();
    const action = input.legalActions.find(
      (offered) =>
        offered.type === "install_card" &&
        offered.payload?.placement === "root" &&
        offered.payload.serverId === "r1",
    )!;
    const assessment = assessCorpAgendaInstallProtection(
      input,
      action,
      {
        creditBreakdown: [
          { reserveId: `remaining_advancement:${action.source}`, credits: 3 },
        ],
        hardClickReserve: 0,
      },
      { numerator: 0, denominator: 1 },
    ).assessment;
    expect(assessment.knowledge).toBe("known");
    if (assessment.knowledge !== "known")
      throw new Error(assessment.unknownReason);
    expect(assessment.protection.runnerAccessSuccessProbability).toEqual({
      numerator: 1,
      denominator: 1,
    });
    expect(assessment.protection.protectsScore).toBe(false);
    const chosen = game.decision().decision;
    expect(chosen.actionId).not.toBe(action.actionId);
    if (chosen.actionId === undefined)
      expect(chosen.selectionKind).toBe(
        "engine_randomized_ice_install_selection",
      );
  },
);
