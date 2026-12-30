import { expect, it } from "vitest";
import { isOverload } from "../../../../../tests/maintenance-window/crowbar/fixture";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import {
  installRunnerProgramCopyForTest,
  installRunnerResourceForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";

function breachFixture(
  ice: 457 | 475 | 99 | 654,
  rig: number[],
  cash: number,
  clicks = 2,
  layers = 1,
) {
  let before!: GameState;
  const cards: string[] = [];
  const hq = rig.includes(701) ? 4 : 2;
  const game = agendaRiskFixture({
    name: "repeat-rent-" + rig.join("-") + "-" + cash + "-" + clicks,
    runnerDeckCards: [...new Set(rig)].map((id) => ({ id, quantity: 20 })),
    credits: ice === 99 || layers > 1 ? 20 : 12,
    handIceCount: layers - 1,
    agendaCount: hq,
    agendasInHq: hq,
    iceDefinitionId: ice,
    initializeRunner(s) {
      for (const id of rig) {
        if (id === 399) {
          installRunnerResourceForTest(s, id);
          continue;
        }
        cards.push(installRunnerProgramCopyForTest(s, id));
        // The helper books one unit. Rent-I-Con requires two.
        if (id === 35) s.runner.memoryUsed++;
      }
      s.runner.credits = cash;
      before = structuredClone(s);
    },
  });
  for (let n = 0; n < layers; n++) game.installIce("hq");
  game.perform("end_turn");
  const any = () => true;
  while (game.state.runner.clicks > clicks)
    game.perform("draw_card", any, "runner");
  const risk = () => assessCorpAgendaWindowRisk(game.input());
  const run = () =>
    game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
  function pass(id: string, pumps: number, breaks: number, overload = false) {
    for (let i = 0; i < pumps; i++)
      game.perform("pump_breaker", (a) => a.source === id, "runner");
    for (let i = 0; i < breaks; i++)
      game.perform(
        "break_subroutine",
        (a) =>
          a.source === id &&
          isOverload(a) === overload &&
          (!overload || (a.subroutineIndexes?.length ?? 0) >= 2),
        "runner",
      );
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
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(475, spare ? [701, 35, 31] : [701, 35], 12);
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
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(457, Array(copies).fill(35), cash);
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
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(457, copies === 1 ? [233, 666] : [233, 666, 666], cash);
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
  const { game, cards, risk, run, pass, take, finish } = breachFixture(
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

it.each([
  { cash: 6, maximum: 2, opening: "overload" },
  { cash: 7, maximum: 4, opening: "normal" },
  { cash: 8, maximum: 4, opening: "repair" },
])(
  "checks $opening use against two layers of stopping text with $cash credits",
  ({ cash, maximum, opening }) => {
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(475, [710], cash, opening === "repair" ? 3 : 2);
    const id = cards[0]!;
    const initial = risk();
    run();
    game.perform("rez_ice");
    const overload = opening !== "normal";
    pass(id, 1, overload ? 1 : 2, overload);
    take(1);
    expect(game.state.runner.credits).toBe(cash - (overload ? 3 : 4));
    expect(game.state.cardInstances[id]!.maintenance === true).toBe(overload);
    if (opening === "repair") {
      const prior = risk();
      const action = game.perform(
        "repair_card",
        (a) => a.source === id,
        "runner",
      );
      expect({
        clicks: action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
        credits: action.costs.reduce(
          (sum, cost) => sum + (cost.credits ?? 0),
          0,
        ),
        otherCosts: action.costs.flatMap(({ clicks, credits, ...other }) =>
          Object.values(other).filter((value) => value !== undefined),
        ),
      }).toEqual({ clicks: 1, credits: 2, otherCosts: [] });
      expect(game.state.runner.credits).toBe(3);
      expect(game.state.cardInstances[id]!.maintenance).not.toBe(true);
      expect(prior).toMatchObject({
        knowledge: "unknown",
        reason: "cross_run_breaker_repair",
      });
    }
    expect(risk()).toMatchObject({
      knowledge: "known",
      runnerClicks: 1,
      maximumAccessiblePoints: maximum - 2,
    });
    run();
    if (maximum === 4) {
      pass(id, 1, 1, true);
      take(1);
      expect(game.state.runner.credits).toBe(0);
    } else stopped();
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    finish();
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it.each([
  { cash: 15, maximum: 2 },
  { cash: 16, maximum: 4 },
])(
  "pays repair between two overloads when normal use is too costly with $cash credits",
  ({ cash, maximum }) => {
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(99, [710], cash, 3);
    const initial = risk();
    const id = cards[0]!;
    run();
    game.perform("rez_ice");
    pass(id, 3, 1, true);
    take(1);
    expect(game.state.runner.credits).toBe(cash - 7);
    game.perform("repair_card", (a) => a.source === id, "runner");
    expect(game.state.runner.credits).toBe(cash - 9);
    expect(risk()).toMatchObject({
      knowledge: "known",
      runnerClicks: 1,
      maximumAccessiblePoints: maximum - 2,
    });
    run();
    if (maximum === 4) {
      pass(id, 3, 1, true);
      take(1);
    } else {
      for (let i = 0; i < 3; i++)
        game.perform("pump_breaker", (a) => a.source === id, "runner");
      stopped();
    }
    expect(game.state.runner.credits).toBe(0);
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    finish();
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it.each([
  { copies: 1, cash: 4, clicks: 3 },
  { copies: 2, cash: 2, clicks: 2 },
])(
  "binds ignoring-strength overload to the correct copy with $copies Nightjar(s)",
  ({ copies, cash, clicks }) => {
    const { game, cards, risk, run, pass, take, finish } = breachFixture(
      654,
      copies === 1 ? [660] : [660, 660],
      cash,
      clicks,
    );
    const initial = risk();
    run();
    game.perform("rez_ice");
    pass(cards[0]!, 0, 1, true);
    take(1);
    expect(game.state.cardInstances[cards[0]!]!.maintenance).toBe(true);
    expect(game.state.runner.credits).toBe(cash - 1);
    if (copies === 1)
      game.perform("repair_card", (a) => a.source === cards[0], "runner");
    expect(game.state.runner.clicks).toBe(1);
    expect(game.state.runner.credits).toBe(1);
    run();
    pass(cards[copies - 1]!, 0, 1, true);
    take(1);
    expect(game.state.runner.credits).toBe(0);
    expect(game.state.runner.scoreArea.length).toBe(2);
    finish();
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: 4,
      conditionalPointExposure: 4,
    });
  },
);

it.each([
  { clicks: 2, cash: 6, maximum: 2 },
  { clicks: 1, cash: 7, maximum: 2 },
  { clicks: 1, cash: 6, maximum: 0 },
])(
  "preserves the same breaker across two active walls with $clicks action(s) and $cash credits",
  ({ clicks, cash, maximum }) => {
    const { game, cards, risk, run, pass, take, finish, stopped } =
      breachFixture(475, [710], cash + 4, 4, 2);
    const id = cards[0]!;
    run();
    game.perform("rez_ice");
    pass(id, 1, 2);
    game.perform("rez_ice");
    game.perform("continue_run", () => true, "runner");
    expect(game.state.run).toBeUndefined();
    while (game.state.runner.clicks > clicks)
      game.perform("draw_card", () => true, "runner");
    expect(game.state.runner.credits).toBe(cash);
    const initial = risk();
    if (clicks === 2) game.perform("gain_credit", () => true, "runner");
    const last = risk();
    run();
    pass(id, 1, 2);
    if (maximum) {
      pass(id, 1, 1, true);
      take(1);
    } else {
      game.perform("pump_breaker", (a) => a.source === id, "runner");
      stopped();
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(game.state.runner.credits).toBe(0);
    finish();
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
    });
    expect(last).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
    });
  },
);

it.each([1, 2, 3, 4])(
  "pays the quoted future actions after pumping with %i action(s) left at the start",
  (clicks) => {
    const { game, cards, risk, run, pass, take, finish } = breachFixture(
      457,
      [249],
      4,
      clicks,
    );
    const initial = risk();
    run();
    game.perform("rez_ice");
    pass(cards[0]!, 2, 1);
    take(1);
    expect(game.state.runner.clicks).toBe(Math.max(0, clicks - 3));
    expect(game.state.runnerTurnFlags?.forgoNextActionsPending).toBe(
      Math.max(0, 3 - clicks),
    );
    const maximum = clicks === 4 ? 4 : 2;
    if (clicks === 4) {
      expect(risk()).toMatchObject({
        knowledge: "known",
        maximumAccessiblePoints: 2,
      });
      run();
      pass(cards[0]!, 2, 1);
      take(1);
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    finish();
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it("leaves action debt open when a restricted action can pay it", () => {
  const { game, cards, risk, run, pass, take, finish } = breachFixture(
    457,
    [249, 399],
    4,
    3,
  );
  const initial = risk();
  run();
  game.perform("rez_ice");
  pass(cards[0]!, 2, 1);
  take(1);
  expect(game.state.runner.clicks).toBe(1);
  run();
  pass(cards[0]!, 2, 1);
  take(1);
  expect(game.state.runner.scoreArea.length).toBe(2);
  finish();
  expect(initial).toMatchObject({
    knowledge: "unknown",
    reason: "cross_run_restricted_action_payment",
  });
});
