import { afterEach, expect, it } from "vitest";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { corpScorePriorityClass } from "./corp-score-priority";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

function protectedWinningAgenda() {
  const game = agendaRiskFixture({
    name: "protected-terminal-progress-native",
    credits: 20,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
  });
  game.installIce();
  game.perform(
    "install_card",
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  );
  game.perform("gain_credit");
  game.nextCorpTurn();
  return game;
}

afterEach(resetResidentPlanPortfolioMemory);

it("uses native Overtime and completes the same-turn winning install from HQ without demanding ICE", () => {
  const game = agendaRiskFixture({
    name: "agenda-risk-current-winning-install",
    credits: 20,
    agendaDefinitionId: 415,
    handIceCount: 0,
    additionalCorpCards: [
      { definitionId: 509, zone: "hq" },
      { definitionId: 406, zone: "scoreArea" },
      { definitionId: 406, zone: "scoreArea" },
      { definitionId: 406, zone: "scoreArea" },
    ],
  });
  expect(game.view().own.agendaPoints).toBe(6);
  const targetAgendaId = game.state.corp.hq.find(
    (id) => game.state.cardInstances[id]!.definitionId === 415,
  )!;
  const startingTurn = game.state.turnSerial;
  let parent: string | undefined;
  for (const type of [
    "play_operation",
    "install_card",
    "advance_card",
    "advance_card",
    "advance_card",
    "score_agenda",
  ]) {
    const chosen = game.decide();
    expect(chosen.action.type).toBe(type);
    if (type === "play_operation") {
      expect(game.state.cardInstances[chosen.action.source!]!.definitionId).toBe(509);
    } else {
      expect(chosen.action.source).toBe(targetAgendaId);
    }
    expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(chosen.trace.route).toMatchObject({
      actionId: chosen.action.actionId,
      stateVersion: game.state.stateVersion,
    });
    // Creating the fort resolves new_remote to its native identity. The
    // installed agenda then remains with one resident Score parent.
    if (type === "advance_card" || type === "score_agenda") {
      parent ??= chosen.trace.rootPlanInstanceId;
      expect(chosen.trace.rootPlanInstanceId, type).toBe(parent);
    }
    game.apply(chosen.action, chosen.decision.selectedChoices);
    if (type === "install_card") {
      expect(game.state.corp.scoreArea).not.toContain(targetAgendaId);
    }
  }
  expect(game.state.corp.scoreArea).toContain(targetAgendaId);
  expect(game.state.turnSerial).toBe(startingTurn);
  expect(game.view().own.agendaPoints).toBe(7);
  expect(game.state.winner).toBe("corp");
});

it("advances and scores the native protected winning agenda before staging another remote", () => {
  const game = protectedWinningAgenda();
  const first = game.decide();
  expect(first.action.type).toBe("advance_card");
  expect(first.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  const parent = first.trace.rootPlanInstanceId;
  expect(first.trace.leafExecutorInstanceId).toBe(parent);
  expect(first.trace.route).toMatchObject({
    actionId: first.action.actionId,
    stateVersion: game.state.stateVersion,
    planInstanceId: parent,
  });
  game.apply(first.action);
  for (const type of ["advance_card", "advance_card", "score_agenda"]) {
    const step = game.decide();
    expect(step.action).toMatchObject({ type, source: first.action.source });
    expect(step.trace.rootPlanInstanceId).toBe(parent);
    game.apply(step.action, step.decision.selectedChoices);
  }
  expect(game.state.corp.scoreArea).toContain(first.action.source);
  expect(game.view().own.agendaPoints).toBe(8);
});

it("keeps a current win above future progress and survival above ordinary development", () => {
  const game = protectedWinningAgenda();
  const chosen = game.decide();
  const signal = (
    residentPlanPortfolioSnapshot(chosen.input)!.instances.find(
      (instance) => instance.instanceId === chosen.trace.rootPlanInstanceId,
    )!.moduleState as { signal: CorpScoreProjectSignal }
  ).signal;
  expect(signal).toMatchObject({
    terminalScore: true,
    feasible: true,
    sameTurnCloseout: true,
  });
  expect(corpScorePriorityClass(signal)).toBe("P1");
  const progress = { ...signal, sameTurnCloseout: false };
  expect(corpScorePriorityClass(progress)).toBe("P3");
  expect(
    corpScorePriorityClass({ ...progress, preventsTerminalSteal: true }),
  ).toBe("P2");
  expect(
    corpScorePriorityClass({
      ...progress,
      terminalScore: false,
      deadlinePressure: false,
    }),
  ).toBe("P4");
});
