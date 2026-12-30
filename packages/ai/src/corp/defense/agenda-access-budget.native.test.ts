import { expect, it } from "vitest";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { installRunnerProgramCopyForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";
import {
  readCorpCentralAgendaExposure,
  readCorpPublicOffServerAccessThreat,
  readCorpTerminalEntrances,
} from "./corp-central-defense-facts-adapter";

function prepare(options: {
  rig: number[];
  hq: number;
  rd?: number;
  scored?: number;
  clicks: number;
  block?: "hq" | "archives";
  maintenance?: boolean;
  cash?: number;
  wall?: boolean;
  extra?: number;
}) {
  const {
    rig,
    hq,
    rd = 0,
    scored = 0,
    clicks,
    block,
    maintenance,
    cash,
    wall,
    extra,
  } = options;
  let before!: GameState;
  const cards: string[] = [];
  const game = agendaRiskFixture({
    name: "visible-activation-budget-" + rig.join("-") + "-" + clicks,
    credits: 20,
    agendasInHq: hq,
    agendaCount: hq + rd + scored,
    runnerScoreAgendas: scored,
    handIceCount: 0,
    ...(wall ? { iceDefinitionId: 457 } : {}),
    ...(extra
      ? { additionalCorpCards: [{ definitionId: extra, zone: "hq" }] }
      : {}),
    runnerDeckCards: [...new Set(rig)].map((id) => ({ id, quantity: 20 })),
    initializeRunner(state) {
      for (const id of rig) {
        const source = installRunnerProgramCopyForTest(state, id);
        cards.push(source);
        if (id === 274) state.runner.memoryUsed++;
        if (maintenance && id === 701)
          state.cardInstances[source]!.maintenance = true;
      }
      if (cash !== undefined) state.runner.credits = cash;
      before = structuredClone(state);
    },
  });
  if (block) game.installIce(block);
  const start = game.input();
  game.perform("end_turn");
  for (let i = game.state.runner.clicks; i > clicks; i--)
    game.perform("gain_credit", () => true, "runner");
  expect(game.state.runner.clicks).toBe(clicks);
  expect(validateGameState(before).ok).toBe(true);
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(before, game.state);
  const window = game.input();
  const risk = assessCorpAgendaWindowRisk(window);
  return { start, window, risk, game, before, cards };
}

it("keeps a direct activation off the Archives route and pays the ICE on entry", () => {
  const { start, game, before, risk, cards } = prepare({
    rig: [274, 701],
    hq: 2,
    scored: 2,
    block: "hq",
    clicks: 1,
  });
  expect(readCorpCentralAgendaExposure(start, "hq")?.maximumPoints).toBe(4);
  expect(readCorpPublicOffServerAccessThreat(start, "archives")).toEqual({
    threat: "material",
    accessServerIds: ["hq"],
  });
  expect(risk).toMatchObject({
    knowledge: "known",
    runnerClicks: 1,
    maximumAccessiblePoints: 2,
    conditionalPointExposure: 2,
    terminalAccessPossible: false,
    jointRezCredits: 2,
  });
  game.perform(
    "activated_card_ability",
    (a) => a.source === cards[0] && a.payload?.accessServerId === "hq",
    "runner",
  );
  expect(game.state.run?.accessCount).toBe(1);
  game.perform("access_card", () => true, "runner");
  game.perform("steal_agenda", () => true, "runner");
  expect(game.state.runner.clicks).toBe(0);
  expect(game.state.winner).toBeNull();
  expect(game.state.cardInstances[cards[1]!]!.maintenance).not.toBe(true);
  verifyReplay(before, game.state);
});
it("defends the entry even with an empty Archive and a distinct ordinary attack", () => {
  const { game, risk, cards, before } = prepare({
    rig: [274, 701],
    hq: 2,
    scored: 2,
    block: "archives",
    clicks: 1,
  });
  expect(risk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
    terminalAccessPossible: true,
    jointRezCredits: 2,
  });
  game.perform(
    "activated_card_ability",
    (a) => a.source === cards[0] && a.payload?.accessServerId === "hq",
    "runner",
  );
  game.perform("rez_ice");
  game.perform("continue_run", () => true, "runner");
  expect(game.state.run).toBeUndefined();
  expect(game.state.runner.scoreArea.length).toBe(2);
  verifyReplay(before, game.state);
});

it.each([
  { rig: [701], maintenance: false, maximum: 8 },
  { rig: [701, 701], maintenance: false, maximum: 12 },
  { rig: [701], maintenance: true, maximum: 2 },
])(
  "shares an overload across HQ and R&D for $rig, maintenance $maintenance",
  ({ rig, maintenance, maximum }) => {
    const { game, risk, cards, before } = prepare({
      rig,
      hq: 3,
      rd: 3,
      maintenance,
      clicks: maintenance ? 1 : 2,
    });
    expect(risk).toMatchObject({
      knowledge: "known",
      runnerClicks: maintenance ? 1 : 2,
      maximumAccessiblePoints: maximum,
    });
    const offered = () =>
      getLegalActions(game.state, "runner").filter(
        (a) =>
          a.type === "activated_card_ability" && a.payload?.serverId === "rd",
      );
    expect(
      offered()
        .map((a) => a.source)
        .sort(),
    ).toEqual(maintenance ? [] : [...cards].sort());
    if (maintenance) return;
    game.perform(
      "activated_card_ability",
      (a) => a.source === cards[0] && a.payload?.serverId === "rd",
      "runner",
    );
    expect(game.state.cardInstances[cards[0]!]!.maintenance).toBe(true);
    expect(game.state.run?.accessCount).toBe(3);
    for (let i = 0; i < 3; i++)
      game.perform("access_card", () => true, "runner");
    expect(game.state.run).toBeUndefined();
    expect(
      offered()
        .map((a) => a.source)
        .sort(),
    ).toEqual(cards.slice(1).sort());
    verifyReplay(before, game.state);
  },
);

it("reserves two real break credits in addition to the activation click", () => {
  const { risk, game, before } = prepare({
    rig: [233, 701],
    hq: 2,
    scored: 2,
    wall: true,
    block: "hq",
    cash: 0,
    clicks: 4,
  });
  expect(risk).toMatchObject({
    knowledge: "known",
    runnerClicks: 4,
    runnerCredits: 0,
    maximumAccessiblePoints: 4,
  });
  game.perform("draw_card", () => true, "runner");
  game.perform("draw_card", () => true, "runner");
  expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
    knowledge: "known",
    runnerClicks: 2,
    runnerCredits: 0,
    maximumAccessiblePoints: 0,
  });
  verifyReplay(before, game.state);
});

it("shares the actual point distribution between direct HQ and Archives", () => {
  const { risk, start } = prepare({ rig: [274], hq: 2, extra: 411, clicks: 2 });
  // HQ holds one three, two twos and the mandatory ICE draw. A six
  // would require taking the three-point agenda twice.
  expect(readCorpCentralAgendaExposure(start, "hq")).toEqual({
    maximumPoints: 3,
    expectedPoints: 1.75,
  });
  expect(risk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 5,
    conditionalPointExposure: 3.5,
    terminalAccessPossible: false,
  });
});

it.each([
  [0, 6],
  [2, 8],
])(
  "charges Fire Wall on both accesses with %i initial credits",
  (cash, maximum) => {
    const { risk, game, before, cards } = prepare({
      rig: [233, 701],
      hq: 4,
      clicks: 2,
      wall: true,
      block: "hq",
      cash,
    });
    expect(risk).toMatchObject({
      knowledge: "known",
      runnerCredits: cash + 2,
      maximumAccessiblePoints: maximum,
      jointRezCredits: 5,
    });
    game.perform(
      "activated_card_ability",
      (a) => a.source === cards[1] && a.payload?.serverId === "hq",
      "runner",
    );
    game.perform("rez_ice");
    game.perform("pump_breaker", () => true, "runner");
    game.perform("break_subroutine", () => true, "runner");
    expect(game.state.runner.credits).toBe(cash);
    game.perform("continue_run", () => true, "runner");
    game.perform("continue_run", () => true, "runner");
    for (let i = 0; i < 3; i++) {
      game.perform("access_card", () => true, "runner");
      game.perform("steal_agenda", () => true, "runner");
    }
    expect(game.state.runner.clicks).toBe(1);
    game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
    if (cash) {
      game.perform("pump_breaker", () => true, "runner");
      game.perform("break_subroutine", () => true, "runner");
      game.perform("continue_run", () => true, "runner");
    }
    game.perform("continue_run", () => true, "runner");
    if (cash) {
      game.perform("access_card", () => true, "runner");
      game.perform("steal_agenda", () => true, "runner");
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(game.state.winner).toBe(cash ? "runner" : null);
    verifyReplay(before, game.state);
  },
);

it("does not grant a fresh attack after the last click", () => {
  const { risk, game } = prepare({
    rig: [274, 701],
    hq: 2,
    scored: 2,
    block: "hq",
    clicks: 0,
  });
  expect(
    getLegalActions(game.state, "runner").some(
      (a) => a.type === "start_run" || a.type === "activated_card_ability",
    ),
  ).toBe(false);
  expect(risk).toMatchObject({
    knowledge: "known",
    runnerClicks: 0,
    maximumAccessiblePoints: 0,
    terminalAccessPossible: false,
  });
});

it.each([
  { scored: 2, panorama: true, direct: ["hq"], diverted: [] },
  { scored: 2, panorama: false, direct: [], diverted: [] },
  {
    scored: 3,
    panorama: true,
    direct: ["hq", "archives"],
    diverted: ["hq", "archives"],
  },
  {
    scored: 3,
    panorama: false,
    direct: ["hq", "archives"],
    diverted: ["hq", "archives"],
  },
])(
  "groups only independently terminal entrances with $scored scored agendas and Panorama=$panorama",
  ({ scored, panorama, direct, diverted }) => {
    const { start } = prepare({
      rig: panorama ? [274, 701] : [274],
      hq: 2,
      scored,
      clicks: 1,
    });
    const entrances = (primary: string) =>
      readCorpTerminalEntrances(start, primary).map((s) => s.id);
    expect(entrances("hq")).toEqual(direct);
    expect(entrances("archives")).toEqual(diverted);
  },
);
