import { expect, it } from "vitest";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { installRunnerProgramCopyForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";

function rentFixture(ice: 457 | 475, rig: number[], cash: number) {
  let before!: GameState;
  const cards: string[] = [];
  const hq = rig.includes(701) ? 4 : 2;
  const game = agendaRiskFixture({
    name: "repeat-rent-" + rig.join("-") + "-" + cash,
    runnerDeckCards: [...new Set(rig)].map((id) => ({ id, quantity: 20 })),
    handIceCount: 0,
    agendaCount: hq,
    agendasInHq: hq,
    iceDefinitionId: ice,
    initializeRunner(s) {
      for (const id of rig) {
        cards.push(installRunnerProgramCopyForTest(s, id));
        // The helper books one unit. Rent-I-Con requires two.
        if (id === 35) s.runner.memoryUsed++;
      }
      s.runner.credits = cash;
      before = structuredClone(s);
    },
  });
  game.installIce("hq");
  game.perform("end_turn");
  const any = () => true;
  game.perform("draw_card", any, "runner");
  game.perform("draw_card", any, "runner");
  const risk = () => assessCorpAgendaWindowRisk(game.input());
  const run = () =>
    game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
  function pass(id: string, pumps: number, breaks: number) {
    for (let i = 0; i < pumps; i++)
      game.perform("pump_breaker", (a) => a.source === id, "runner");
    for (let i = 0; i < breaks; i++)
      game.perform("break_subroutine", (a) => a.source === id, "runner");
    game.perform("continue_run", any, "runner");
    game.perform("continue_run", any, "runner");
  }
  function take(count: number) {
    for (let i = 0; i < count; i++) {
      game.perform("access_card", any, "runner");
      game.perform("steal_agenda", any, "runner");
    }
  }
  function finish() {
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
  }
  function stopped() {
    expect(
      getLegalActions(game.state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    game.perform("continue_run", any, "runner");
    expect(game.state.run).toBeUndefined();
  }
  return { game, cards, risk, run, pass, take, finish, stopped };
}

it.each([false, true])(
  "reaches the fourth HQ agenda only with a remaining breaker, spare=%s",
  (spare) => {
    const { game, cards, risk, run, pass, take, finish, stopped } = rentFixture(
      475,
      spare ? [701, 35, 31] : [701, 35],
      12,
    );
    const [panorama, rent, other] = cards;
    const quoted = risk();
    game.perform(
      "activated_card_ability",
      (a) => a.source === panorama && a.payload?.serverId === "hq",
      "runner",
    );
    game.perform("rez_ice");
    pass(rent!, 2, 2);
    take(3);
    expect(game.state.runner.heap).toContain(rent);
    expect(game.state.runner.credits).toBe(8);
    expect(game.state.runner.memoryUsed).toBe(spare ? 2 : 1);
    expect(game.state.runner.clicks).toBe(1);
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: spare ? 2 : 0,
    });
    run();
    if (other) {
      pass(other, 1, 2);
      take(1);
    } else stopped();
    expect(game.state.runner.scoreArea.length).toBe(spare ? 4 : 3);
    expect(game.state.winner).toBe(spare ? "runner" : null);
    finish();
    expect(quoted).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: spare ? 8 : 6,
      conditionalPointExposure: spare ? 8 : 6,
      terminalAccessPossible: spare,
    });
  },
);

it.each([
  { copies: 1, cash: 6, maximum: 2 },
  { copies: 2, cash: 6, maximum: 4 },
  { copies: 2, cash: 5, maximum: 2 },
])(
  "binds two identical single-run sources separately, copies=$copies, credits=$cash",
  ({ copies, cash, maximum }) => {
    const { game, cards, risk, run, pass, take, finish, stopped } = rentFixture(
      457,
      Array(copies).fill(35),
      cash,
    );
    const quoted = risk();
    run();
    game.perform("rez_ice");
    pass(cards[0]!, 2, 1);
    take(1);
    expect(game.state.runner.heap).toContain(cards[0]);
    expect(game.state.runner.credits).toBe(cash - 3);
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum - 2,
    });
    run();
    if (maximum === 4) {
      pass(cards[1]!, 2, 1);
      take(1);
      expect(game.state.runner.heap).toContain(cards[1]);
    } else stopped();
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    finish();
    expect(quoted).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it.each([
  { copies: 1, cash: 2, maximum: 2 },
  { copies: 1, cash: 3, maximum: 4 },
  { copies: 2, cash: 2, maximum: 4 },
])(
  "spends each voluntary strength reduction once with $copies copies and $cash credits",
  ({ copies, cash, maximum }) => {
    const { game, cards, risk, run, pass, take, finish, stopped } = rentFixture(
      457,
      copies === 1 ? [233, 666] : [233, 666, 666],
      cash,
    );
    const quoted = risk();
    function lower(index: number) {
      const card = cards[index]!;
      game.perform(
        "activated_card_ability",
        (a) => a.source === card,
        "runner",
      );
      expect(game.state.runner.heap).toContain(card);
    }
    run();
    game.perform("rez_ice");
    lower(1);
    pass(cards[0]!, 0, 1);
    take(1);
    expect(game.state.runner.credits).toBe(cash - 1);
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum - 2,
    });
    run();
    if (maximum === 4) {
      if (copies === 2) lower(2);
      pass(cards[0]!, copies === 2 ? 0 : 1, 1);
      take(1);
      expect(game.state.runner.credits).toBe(0);
    } else stopped();
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    finish();
    expect(quoted).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it("retains a free probabilistic second path when the reliable source is gone", () => {
  const { game, cards, risk, run, pass, take, finish } = rentFixture(
    457,
    [35, 219],
    3,
  );
  const quoted = risk();
  run();
  game.perform("rez_ice");
  pass(cards[0]!, 2, 1);
  take(1);
  expect(game.state.runner.heap).toContain(cards[0]);
  expect(game.state.runner.credits).toBe(0);
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 2,
    conditionalPointExposure: 1,
  });
  run();
  const roll = game.perform(
    "break_subroutine",
    (a) => a.source === cards[1],
    "runner",
  );
  expect(roll.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
  finish();
  expect(quoted).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
    conditionalPointExposure: 3,
  });
});
