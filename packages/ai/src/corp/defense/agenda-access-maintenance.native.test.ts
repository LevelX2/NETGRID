import { expect, it } from "vitest";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import {
  installRunnerProgramCopyForTest,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";

function repairCost(
  costs: ReturnType<typeof getLegalActions>[number]["costs"],
) {
  return {
    clicks: costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    credits: costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    otherCosts: costs.flatMap(({ clicks, credits, ...other }) =>
      Object.values(other).filter((value) => value !== undefined),
    ),
  };
}

function windowWithRepair(options: {
  cash: number;
  firstRun?: boolean;
  discount?: boolean;
  wall?: boolean;
  blink?: boolean;
  recovery?: boolean;
  modal?: number;
  clicks?: number;
}) {
  const { cash, firstRun, discount, wall, clicks = firstRun ? 3 : 2 } = options;
  let before!: GameState;
  let source!: string;
  let blink!: string;
  const game = agendaRiskFixture({
    name: "visible-normal-repair",
    runnerDeckCards: [
      701,
      ...(discount ? [677] : []),
      ...(wall ? [233] : []),
      ...(options.blink ? [219] : []),
      ...(options.recovery ? [377, 233] : []),
    ].map((id) => ({ id, quantity: 40 })),
    handIceCount: 0,
    agendaCount: firstRun ? 6 : 3,
    agendasInHq: 3,
    ...(wall || options.modal ? { iceDefinitionId: options.modal ?? 457 } : {}),
    initializeRunner(state) {
      source = installRunnerProgramCopyForTest(state, 701);
      if (!firstRun) state.cardInstances[source]!.maintenance = true;
      if (discount) installRunnerResourceForTest(state, 677);
      if (wall) installRunnerProgramCopyForTest(state, 233);
      if (options.blink) blink = installRunnerProgramCopyForTest(state, 219);
      if (options.recovery) {
        installRunnerResourceForTest(state, 377);
        const card = moveRunnerCardToGrip(state, 233);
        state.runner.grip = state.runner.grip.filter((id) => id !== card);
        state.runner.heap.push(card);
        Object.assign(state.cardInstances[card]!, {
          zone: { side: "runner", zone: "heap" },
          faceup: true,
        });
      }
      state.runner.credits = cash;
      before = structuredClone(state);
    },
  });
  game.installIce(wall || options.modal ? "hq" : "archives");
  game.perform("end_turn");
  const any = () => true;
  while (game.state.runner.clicks > clicks)
    game.perform("draw_card", any, "runner");
  const risk = () => assessCorpAgendaWindowRisk(game.input());
  const repair = () =>
    game.perform("repair_card", (a) => a.source === source, "runner");
  function activate(id: string) {
    game.perform(
      "activated_card_ability",
      (a) => a.source === source && a.payload?.serverId === id,
      "runner",
    );
    expect(game.state.cardInstances[source]!.maintenance).toBe(true);
    expect(game.state.run?.accessCount).toBe(3);
  }
  function finish() {
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
  }
  function takeHq() {
    for (let i = 0; i < 3; i++) {
      game.perform("access_card", any, "runner");
      game.perform("steal_agenda", any, "runner");
    }
    expect(game.state.runner.scoreArea.length).toBe(3);
    finish();
  }
  return { game, source, blink, risk, repair, activate, finish, takeHq };
}

it("restores a public run only after paying both normal maintenance costs", () => {
  const { game, risk, repair, activate, takeHq } = windowWithRepair({
    cash: 2,
  });
  expect(risk()).toMatchObject({
    knowledge: "known",
    runnerCredits: 2,
    runnerClicks: 2,
    maximumAccessiblePoints: 6,
    conditionalPointExposure: 6,
    servers: [expect.objectContaining({ serverId: "hq", maximumPoints: 6 })],
  });
  expect(repairCost(repair().costs)).toEqual({
    clicks: 1,
    credits: 2,
    otherCosts: [],
  });
  expect(game.state.runner.credits).toBe(0);
  expect(game.state.runner.clicks).toBe(1);
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 6,
  });
  activate("hq");
  takeHq();
});
it("cannot spend an income click twice when the printed price is one credit short", () => {
  const { game, risk, source, finish } = windowWithRepair({ cash: 1 });
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
    conditionalPointExposure: 4,
  });
  expect(
    getLegalActions(game.state, "runner").some(
      (a) => a.type === "repair_card" && a.source === source,
    ),
  ).toBe(false);
  game.perform("gain_credit", () => true, "runner");
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 2,
  });
  finish();
});
it("can prepare the missing credit when a third click is still available", () => {
  const { game, risk, repair, activate, takeHq } = windowWithRepair({
    cash: 1,
    clicks: 3,
  });
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 6,
    servers: [expect.objectContaining({ serverId: "hq", maximumPoints: 6 })],
  });
  game.perform("gain_credit", () => true, "runner");
  repair();
  activate("hq");
  takeHq();
});
it("charges a single repair between the chosen R&D and HQ activations", () => {
  const { game, risk, repair, activate, takeHq } = windowWithRepair({
    cash: 2,
    firstRun: true,
  });
  // R&D order is hidden. The inventory permits three agendas there.
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 12,
    runnerClicks: 3,
  });
  activate("rd");
  for (let i = 0; i < 3; i++) game.perform("access_card", () => true, "runner");
  expect(game.state.runner.scoreArea.length).toBe(0);
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 6,
    runnerClicks: 2,
  });
  repair();
  activate("hq");
  takeHq();
});

it.each([
  [3, 2],
  [4, 6],
])(
  "leaves only unspent cash for Fire Wall from %i credits",
  (cash, maximum) => {
    const { game, risk, repair, activate, takeHq, finish } = windowWithRepair({
      cash,
      wall: true,
    });
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      servers: [
        expect.objectContaining({ serverId: "hq", maximumPoints: maximum }),
      ],
    });
    repair();
    expect(risk()).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: cash === 4 ? 6 : 0,
    });
    activate("hq");
    game.perform("rez_ice");
    if (cash === 4) {
      game.perform("pump_breaker", () => true, "runner");
      game.perform("break_subroutine", () => true, "runner");
      game.perform("continue_run", () => true, "runner");
      game.perform("continue_run", () => true, "runner");
      expect(game.state.runner.credits).toBe(0);
      takeHq();
    } else {
      game.perform("continue_run", () => true, "runner");
      expect(game.state.run).toBeUndefined();
      expect(game.state.runner.scoreArea.length).toBe(0);
      finish();
    }
  },
);
it("requires a fresh price when a visible modifier discounts the normal repair", () => {
  const { risk, repair, activate, takeHq } = windowWithRepair({
    cash: 1,
    discount: true,
  });
  expect(risk()).toMatchObject({
    knowledge: "unknown",
    reason: "run_source_repair_requires_quote",
  });
  expect(repairCost(repair().costs)).toEqual({
    clicks: 1,
    credits: 1,
    otherCosts: [],
  });
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 6,
  });
  activate("hq");
  takeHq();
});

it("re-quotes the remaining breaker after the secure payment is no longer available", () => {
  const { game, risk, repair, activate, takeHq, blink } = windowWithRepair({
    cash: 3,
    wall: true,
    blink: true,
  });
  // The ordinary run pays two with certainty. After repairing the
  // overload source only the free die roll can break this ICE.
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 6,
    conditionalPointExposure: 3,
    servers: [
      expect.objectContaining({
        serverId: "hq",
        maximumPoints: 2,
        accessProbability: { numerator: 1, denominator: 1 },
      }),
    ],
  });
  repair();
  expect(risk()).toMatchObject({
    knowledge: "known",
    runnerCredits: 1,
    maximumAccessiblePoints: 6,
    servers: [
      expect.objectContaining({
        serverId: "hq",
        maximumPoints: 6,
        accessProbability: { numerator: 1, denominator: 2 },
      }),
    ],
  });
  activate("hq");
  game.perform("rez_ice");
  game.perform("break_subroutine", (a) => a.source === blink, "runner");
  game.perform("continue_run", () => true, "runner");
  game.perform("continue_run", () => true, "runner");
  expect(game.state.runner.credits).toBe(1);
  takeHq();
});

it.each([
  { modal: 658, cash: 2, mode: "normal", maximum: 6 },
  { modal: 659, cash: 4, mode: "maintenance", maximum: 0 },
])(
  "re-evaluates $modal after paying the repair before the breach",
  ({ modal, cash, mode, maximum }) => {
    const { game, risk, repair, activate, takeHq, finish } = windowWithRepair({
      cash,
      modal,
    });
    const initial = risk();
    repair();
    expect(risk()).toMatchObject({
      knowledge: "known",
      runnerCredits: cash - 2,
      maximumAccessiblePoints: maximum,
    });
    activate("hq");
    game.perform("rez_ice");
    game.perform("continue_run", () => true, "runner");
    const { action, decision } = game.decide();
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([mode]);
    game.apply(action, decision.selectedChoices);
    if (mode === "normal") {
      expect(game.state.runner.credits).toBe(0);
      game.perform("continue_run", () => true, "runner");
      expect(game.state.timingPoint).toBe("run.jack_out_window");
      game.perform("continue_run", () => true, "runner");
      takeHq();
      expect(initial).toMatchObject({
        knowledge: "known",
        maximumAccessiblePoints: 6,
      });
    } else {
      expect(
        game.state.pendingChoice?.options.find((option) => option.id === "pay")
          ?.metadata?.creditCost,
      ).toBe(4);
      const choice = getLegalActions(game.state, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
      game.apply(choice, {
        choiceId: game.state.pendingChoice!.choiceId,
        selectedOptionIds: ["end_run"],
      });
      expect(game.state.run).toBeUndefined();
      finish();
      expect(initial.knowledge).toBe("known");
      if (initial.knowledge === "known")
        expect(initial.maximumAccessiblePoints).toBeLessThan(6);
    }
  },
);

it("drops a second activation if preparation left no room for first use and repair", () => {
  const { game, risk, finish } = windowWithRepair({
    firstRun: true,
    clicks: 4,
    cash: 10,
    recovery: true,
  });
  const input = game.input();
  expect(
    visibleRunnerHeapBreakerPreparations(input, 1, { atRunnerTurnStart: true }),
  ).toHaveLength(0);
  expect(
    visibleRunnerHeapBreakerPreparations(input, 2, { atRunnerTurnStart: true }),
  ).not.toHaveLength(0);
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 12,
  });
  const card = game.state.runner.heap.at(-1)!;
  game.perform(
    "activated_card_ability",
    (a) => game.state.cardInstances[a.source]?.definitionId === 377,
    "runner",
  );
  game.perform("install_card", (a) => a.source === card, "runner");
  expect(game.state.runner.clicks).toBe(2);
  expect(risk()).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 8,
  });
  finish();
});
