import { expect, it } from "vitest";
import { validateGameState } from "@netgrid/engine";
import { installRunnerProgramCopyForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";

function actionLossFixture(cash: number, clicks: number, remote = false) {
  let before!: GameState;
  const game = agendaRiskFixture({
    name: "repeat-hourglass-" + cash + "-" + clicks,
    runnerProgramId: 591,
    handIceCount: 0,
    agendaCount: 2,
    agendasInHq: 2,
    iceDefinitionId: 705,
    initializeRunner(s) {
      installRunnerProgramCopyForTest(s, 591);
      s.runner.credits = cash;
      before = structuredClone(s);
    },
  });
  game.installIce("hq");
  if (remote)
    game.perform(
      "install_card",
      (a) =>
        a.payload?.placement === "root" && a.payload.serverId === "new_remote",
    );
  game.perform("end_turn");
  const any = () => true;
  while (game.state.runner.clicks > clicks)
    game.perform("draw_card", any, "runner");
  const risk = () => assessCorpAgendaWindowRisk(game.input());
  const run = (server: string) =>
    game.perform("start_run", (a) => a.payload?.serverId === server, "runner");
  const take = () => {
    game.perform("access_card", any, "runner");
    game.perform("steal_agenda", any, "runner");
  };
  function breach(first: boolean, prevent: boolean) {
    const actions = game.state.runner.clicks;
    const credits = game.state.runner.credits;
    run("hq");
    if (first) game.perform("rez_ice");
    for (let i = 0; i < 2; i++) game.perform("pump_breaker", any, "runner");
    if (prevent)
      game.perform(
        "break_subroutine",
        (a) => a.payload?.subroutineIndex === 0,
        "runner",
      );
    game.perform(
      "break_subroutine",
      (a) => a.payload?.subroutineIndex === 1,
      "runner",
    );
    game.perform("continue_run", any, "runner");
    game.perform("continue_run", any, "runner");
    take();
    expect(game.state.runner.credits).toBe(credits - (prevent ? 4 : 3));
    expect(game.state.runner.clicks).toBe(
      Math.max(0, actions - (prevent ? 1 : 2)),
    );
  }
  function finish(maximum: number) {
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
  }
  return { game, risk, run, take, breach, finish };
}
it.each([
  { cash: 3, clicks: 1, prevent: false, maximum: 2 },
  { cash: 6, clicks: 2, prevent: false, maximum: 2 },
  { cash: 7, clicks: 2, prevent: true, maximum: 4 },
  { cash: 6, clicks: 3, prevent: false, maximum: 4 },
])(
  "counts remaining actions after Hourglass with $cash credits and $clicks action(s)",
  ({ cash, clicks, prevent, maximum }) => {
    const { game, risk, breach, finish } = actionLossFixture(cash, clicks);
    const initial = risk();
    breach(true, prevent);
    if (game.state.runner.clicks > 0)
      expect(risk()).toMatchObject({
        knowledge: "known",
        maximumAccessiblePoints: maximum - 2,
      });
    if (maximum === 4) breach(false, false);
    finish(maximum);
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it("can leave the slow attack for the final action", () => {
  const { game, risk, run, take, breach, finish } = actionLossFixture(
    3,
    2,
    true,
  );
  const initial = risk();
  run("r1");
  take();
  expect(game.state.runner.clicks).toBe(1);
  breach(true, false);
  finish(4);
  expect(initial).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
    conditionalPointExposure: 4,
  });
});

it.each([
  { cash: 5, clicks: 3, prevent: true },
  { cash: 0, clicks: 4, prevent: false },
])(
  "leaves a possible forced shutdown open at $cash credits",
  ({ cash, clicks, prevent }) => {
    const { game, risk, run, take, finish } = actionLossFixture(cash, clicks);
    const initial = risk();
    const any = () => true;
    run("hq");
    game.perform("rez_ice");
    if (prevent) {
      for (let n = 0; n < 2; n++) game.perform("pump_breaker", any, "runner");
      game.perform(
        "break_subroutine",
        (a) => a.payload?.subroutineIndex === 0,
        "runner",
      );
    }
    game.perform("continue_run", any, "runner");
    if (!game.state.pendingChoice) game.perform("continue_run", any, "runner");
    const { action, decision } = game.decide();
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      "maintenance",
    ]);
    game.apply(action, decision.selectedChoices);
    expect(game.state.run).toBeUndefined();
    expect(game.state.runner.clicks).toBe(2);
    expect(
      game.input().playerView.servers.find((s) => s.id === "hq")!.ice[0]!
        .maintenance,
    ).toBe(true);
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: 4,
    });
    for (let n = 0; n < 2; n++) {
      run("hq");
      game.perform("continue_run", any, "runner");
      game.perform("continue_run", any, "runner");
      take();
    }
    finish(4);
    expect(initial).toMatchObject({
      knowledge: "unknown",
      reason: "cross_run_defender_overload",
    });
  },
);

it("distinguishes an immediate paid breach from provoking an overload on the same board", () => {
  const { risk, breach, finish } = actionLossFixture(5, 3);
  expect(risk()).toMatchObject({
    knowledge: "unknown",
    reason: "cross_run_defender_overload",
  });
  breach(true, false);
  expect(risk()).toMatchObject({
    knowledge: "known",
    runnerClicks: 1,
    runnerCredits: 2,
    maximumAccessiblePoints: 0,
  });
  finish(2);
});
