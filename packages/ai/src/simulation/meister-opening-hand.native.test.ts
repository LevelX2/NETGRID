import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { winningPacketChance } from "./corp-hand-outlook";
import { placementTie } from "./corp-plan-ranking";
import { createCorpTurnForecast, getLegalActions, validateGameState } from "@netgrid/engine";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { compareFundedDefense } from "./corp-funded-window";
import { maestroPlanCompetition } from "../runtime/maestro";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  campaignOpening,
  breakRdLayer,
  lethalRdPair,
  diagnose,
  retainHandStock,
  chooseRunDefense,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function orderOpening() {
  const state = campaignOpening();
  state.matchId = "meister-E-orders";
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [502, 491, 582, 444, 536, 493]) board.withCorpCardInHq(id);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function checkOpeningOrders(start: GameState, reverse: boolean) {
  const { summary } = diagnose(start, "Maestro", corp, true, false, reverse);
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const obs = summary.observation!;
  expect(obs.searchLimit).toBe(80);
  const visits = obs.previews.filter((p) => typeof p.visit === "number");
  expect(visits.length).toBeLessThanOrEqual(obs.searchLimit!);
  expect(summary.owner).toBe("corp.defend_servers");
  const rowsByAction = (definition: number, target?: string) => {
    const action = summary.legal.find(
      (a) => a.definition === definition && a.target === target,
    )!;
    const slot = c.bindings.findIndex((b) => b.action === action.id);
    return { action, slot, row: rows!.find((r) => r.index === slot)! };
  };
  const wall = rowsByAction(491, "rd");
  const experts = rowsByAction(502);
  const collection = rowsByAction(493);
  expect(summary.choice).toBe(wall.action.id);
  const finalBoards = [];
  for (const [head, second, third] of [
    [wall, experts, collection],
    [collection, experts, wall],
    [experts, wall, collection],
  ] as const) {
    // Match exact copies and destinations, not just the three action types.
    const expected = [second, third].map(({ action }) => ({
      source: action.source,
      server: action.target ?? null,
    }));
    const found = visits.filter(
      (p) =>
        p.option === head.slot &&
        p.stop === "turn_complete" &&
        p.followUps.length === expected.length &&
        p.followUps.every(
          (f, i) =>
            f.source === expected[i]!.source &&
            f.server === expected[i]!.server,
        ),
    );
    expect(found).toHaveLength(1);
    const end = found[0]!;
    expect(head.row.endings?.find((e) => e.visit === end.visit)).toMatchObject({
      path: [head.action.type, second.action.type, third.action.type],
      free: 9,
      total: 2,
    });
    expect(head.row.total).toBe(2);
    expect(c.options[head.slot]!.outlook!.after.free).toBe(9);
    expect(end.position!.after).toMatchObject({
      cash: 12,
      free: 9,
      clicks: 0,
      ice: 1,
      overload: 0,
      window: "measured",
      attack: { rd: 0, rez: 3, terminal: false, maximum: 0, exposure: 0 },
    });
    expect(
      c.actionReviews!.find((r) => r.action === head.action.id),
    ).toMatchObject({
      reason: "priced",
      value: 2,
      valueScope: "best_measured",
    });
    finalBoards.push(end.position!.after);
    // Control the same sequence separately with freshly offered actions.
    let board = start;
    for (const { action } of [head, second, third]) {
      board = play(
        board,
        read(
          board,
          "corp",
          action.type,
          action.source,
          action.target as string | undefined,
        ),
      );
    }
    expect(board.corp.hq).toHaveLength(3);
    expect(board.corp.credits).toBe(12);
    expect(board.corp.servers.find((s) => s.id === "rd")!.ice).toEqual([
      wall.action.source,
    ]);
    expect(board.randomCounter).toBe(start.randomCounter);
    verifyReplay(start, board);
  }
  expect(finalBoards[1]).toEqual(finalBoards[0]);
  expect(finalBoards[2]).toEqual(finalBoards[0]);
  expect(wall.row.endings).toContainEqual(
    expect.objectContaining({ total: 2, free: 4 }),
  );
  // An HQ opening must still get a funded R&D continuation.
  for (const id of [444, 491])
    expect(rowsByAction(id, "hq").row.attack.rd).toBe(0);
  const draw = summary.legal.find((a) => a.type === "draw_card")!;
  expect(c.actionReviews!.find((r) => r.action === draw.id)).toMatchObject({
    reason: "conditional_value",
  });
}

it.each([false, true])(
  "measures equivalent opening orders with reversed offers %s",
  (reverse) => {
    checkOpeningOrders(orderOpening(), reverse);
  },
);

it("keeps the attack price when the affordable walls no longer stop the Runner", () => {
  const state = orderOpening();
  RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(141)
    .withRunnerCredits(20);
  state.runner.memoryUsed = 1;
  expect(validateGameState(state).errors).toEqual([]);
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const wall = summary.legal.find(
    (a) => a.definition === 491 && a.target === "rd",
  )!;
  const slot = c.bindings.findIndex((b) => b.action === wall.id);
  const price = rows!.find((r) => r.index === slot)!;
  expect(price.attack.rd).toBe(1);
  expect(price.attack.terminal).toBe(true);
  expect(price.total).toBeLessThan(0);
});

function secondTurn(credits: number) {
  let state = orderOpening();
  state = play(
    state,
    read(state, "corp", "install_card", openingCard(state, 491), "rd"),
  );
  for (const id of [493, 502])
    state = play(
      state,
      read(state, "corp", "play_operation", openingCard(state, id)),
    );
  state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
  const board = RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(141)
    .withRunnerCredits(credits)
    .withCorpHqSize(0);
  for (const id of [582, 444, 536, 450]) board.withCorpCardInHq(id);
  state.runner.memoryUsed = 1;
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it("keeps the second R&D layer that removes an immediate loss", () => {
  const state = secondTurn(7);
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const chosen = summary.legal.find((a) => a.id === summary.choice)!;
  expect(chosen).toMatchObject({ definition: 444, target: "rd" });
  expect(rows!.find((r) => r.index === c.selected)!.attack).toMatchObject({
    terminal: false,
    maximum: 4,
    rez: 7,
  });
  const credit = summary.legal.find((a) => a.type === "gain_credit")!;
  const slot = c.bindings.findIndex((b) => b.action === credit.id);
  expect(rows!.find((r) => r.index === slot)!.attack).toMatchObject({
    terminal: true,
    maximum: 11,
  });
});

it.each([
  { runner: 7, bank: 11, reverse: false },
  { runner: 7, bank: 11, reverse: true },
  { runner: 7, bank: 15, reverse: false },
  { runner: 2, bank: 11, reverse: false },
])(
  "prices the marginal R&D layer with Runner $runner, Corp $bank, reversed $reverse",
  ({ runner, bank, reverse }) => {
    const start = secondTurn(runner);
    const state = play(
      start,
      read(start, "corp", "install_card", openingCard(start, 444), "rd"),
    );
    RealEngineFixtureBuilder.forState(state).withCorpCredits(bank);
    expect(validateGameState(state).errors).toEqual([]);
    const { summary } = diagnose(state, "Maestro", corp, true, false, reverse);
    const c = summary.probe.search!.strategicChoice!;
    const { rows, reason } = validateCompetitionPriceReceipt(c);
    const slot = (action: string) =>
      c.bindings.findIndex((b) => b.action === action);
    const wall = slot(
      summary.legal.find((a) => a.definition === 450 && a.target === "rd")!.id,
    );
    const cash = slot(summary.legal.find((a) => a.type === "gain_credit")!.id);
    const price = (i: number) => rows!.find((r) => r.index === i)!;
    const end = (i: number) => c.options[i]!.outlook!.after;
    expect(end(cash)).toMatchObject({
      cash: bank + 2,
      free: bank - 5,
      attack: { maximum: 4, rd: 1, rez: 7 },
    });
    expect(end(wall)).toMatchObject({
      cash: bank - 1,
      free: bank - 10,
      attack: { rez: 9 },
    });
    expect(reason).toBe("change");
    if (runner === 2) {
      expect(end(wall).attack).toMatchObject({
        maximum: 0,
        exposure: 0,
        rd: 0,
      });
      expect(price(wall).total).toBeGreaterThan(price(cash).total);
      expect(c.selected).toBe(wall);
      return;
    }
    expect(c.reference).toBe(wall);
    expect(end(wall).attack).toMatchObject({
      maximum: 4,
      exposure: end(cash).attack!.exposure,
      rd: 1,
    });
    expect(price(wall).total).toBe(bank === 11 ? -7 : -6);
    expect(rows!.filter((r) => r.total === -6)).toHaveLength(
      bank === 11 ? 8 : 9,
    );
    expect(c.competition).toMatchObject({
      tieBreak: { method: "funded_turn", selected: cash },
    });
    expect(c.selected).toBe(cash);
    expect(c.options[cash]!.outlook!.steps.map((s) => s.type)).toEqual([
      "gain_credit",
      "gain_credit",
    ]);
    expect(price(cash).endings!.map((e) => e.free)).toContain(bank - 6);
    const next = play(state, read(state, "corp", "gain_credit"));
    const finish = play(next, read(next, "corp", "gain_credit"));
    expect(finish.corp.credits).toBe(end(cash).cash);
    verifyReplay(state, finish);
  },
);

it("rechecks the whole second turn with the retained plan", () => {
  const start = secondTurn(7);
  releaseAiMatchRuntime(start.matchId);
  try {
    let board = start;
    const actions = [];
    for (let click = 0; click < 3; click++) {
      const { state, summary } = diagnose(board, "Maestro", corp, true, true);
      const chosen = summary.legal.find((a) => a.id === summary.choice)!;
      actions.push(chosen.type);
      board = state;
    }
    expect(actions).toEqual(["install_card", "gain_credit", "gain_credit"]);
    const rd = board.corp.servers.find((s) => s.id === "rd")!;
    expect(rd.ice.map((id) => board.cardInstances[id]!.definitionId)).toEqual([
      491, 444,
    ]);
    expect(board.corp.credits).toBe(13);
    verifyReplay(start, board);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("bindet auch einen vollständig gestoppten Run an die eingeplante ICE-Aktivierung", () => {
  const start = secondTurn(2);
  const inner = openingCard(start, 444);
  const state = play(
    start,
    read(start, "corp", "install_card", inner, "rd"),
  );
  const source = openingCard(state, 450);
  const wall = read(state, "corp", "install_card", source, "rd");
  const step = createCorpTurnForecast(state, true).start(wall.actionId);
  if (!step.known || !step.runnerWindow.complete) throw Error("missing R&D quote");
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  const window = step.runnerWindow;
  const measure = (detail: boolean) => {
    const receipts = new WeakMap<object, import("../corp/defense/agenda-run-economy").RunEconomy>();
    const quote = compareFundedDefense(
      maestroPlanCompetition.developmentDiscount, receipts, detail,
    )(input, window);
    return { quote, receipt: receipts.get(window)! };
  };
  const plain = measure(false);
  const observed = measure(true);
  expect(observed.quote).toEqual(plain.quote);
  expect(plain.receipt.rezScenarios).toBeUndefined();
  expect(observed.receipt.direct.size).toBe(0);
  const rd = observed.receipt.rezScenarios!.filter(s => s.server === "rd");
  expect(rd.map(s => s.preparationClicks)).toEqual([0, 1, 2, 3]);
  expect(rd.every(s => s.stops)).toBe(true);
  // The added layer is only selected against a prepared attack.
  expect(rd[0]!.selected).toEqual([{ source: inner, credits: 4 }]);
  expect(rd.at(-1)!.selected).toContainEqual({ source, credits: 2 });
});

it.each([2, 5, 7, 8, 9, 10])(
  "compares the runner's cash, preparation and repeated access at %i credits",
  (cash) => {
    const start = secondTurn(cash);
    const state = play(
      start,
      read(start, "corp", "install_card", openingCard(start, 444), "rd"),
    );
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    const wall = summary.legal.find(
      (a) => a.definition === 450 && a.target === "rd",
    )!;
    const slot = c.bindings.findIndex((b) => b.action === wall.id);
    const row = rows!.find((r) => r.index === slot)!;
    const e = row.runEconomy!;
    expect(e.versusCredit?.rd).toMatchObject({
      corpCashCost: 3,
      extraReserve: 2,
      corpFreeCost: 5,
      effect:
        cash === 2
          ? "no_common_breach"
          : cash === 8 || cash === 9
            ? "risk_already_priced"
            : "less_runner_capacity",
    });
    const credit = rows!.find((r) => r.index === e.versusCredit!.index)!;
    expect(credit.runEconomy!.direct[0]).toMatchObject({
      preparationClicks: cash === 2 ? 3 : 0,
      creditsLeft: Math.max(cash - 5, 0),
      steps: [{ cashSpent: 5, entry: "rd", target: "rd" }],
    });
    expect(summary.choice === wall.id).toBe([2, 8, 9].includes(cash));
    if (cash === 2) {
      expect(e.direct).toEqual([]);
      expect(e.outerRez).toMatchObject({ status: "single_window" });
      return;
    }
    expect(e.versusCredit?.rd).toMatchObject({
      runnerCreditsLost: cash === 5 ? 0 : 1,
      runnerClicksLost: cash === 5 ? 1 : 0,
    });
    expect(e.direct[0]).toMatchObject({
      steps: [{ cashSpent: 6, runOnlySpent: 0 }],
      preparationClicks: cash === 5 ? 1 : 0,
      clicksLeft: cash === 5 ? 2 : 3,
      creditsLeft: Math.max(cash - 6, 0),
    });
    expect(e.maximum!.maximum).toBe(row.attack.maximum);
    expect(e.exposure!.exposure).toBe(row.attack.exposure);
    expect(e.repeatedRd !== undefined).toBe(cash >= 10);
    expect(e.outerRez).toMatchObject({
      status: "fixed_prices",
      outerCredits: 2,
      now: 6,
      later: 5,
      available: cash + 2,
      secondIfImmediate: cash >= 10,
      secondIfDeferred: cash >= 9,
      effect: cash === 9 ? "immediate_blocks_repeat" : "same_repeat_access",
    });
  },
);

it.each([
  [7, false],
  [8, false],
  [9, false],
  [9, true],
  [10, true],
] as const)(
  "checks the economic timing quote against two real breaches at %i credits, immediate %s",
  (cash, immediate) => {
    const start = secondTurn(cash);
    lethalRdPair(start);
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (const id of [444, 450])
        state = play(
          state,
          read(state, "corp", "install_card", openingCard(state, id), "rd"),
        );
      state = play(state, read(state, "corp", "gain_credit"));
      state = play(state, read(state, "corp", "end_turn"));
      for (let i = 0; i < 2; i++)
        state = play(state, read(state, "runner", "gain_credit"));
      for (let run = 0; run < 2; run++) {
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "rd"),
        );
        if (!immediate && run === 0) {
          state = play(state, read(state, "corp", "decline_rez"));
          state = play(state, read(state, "runner", "continue_run"));
        } else {
          if (!immediate || !run) state = play(state, chooseRunDefense(state));
          state = breakRdLayer(state, 141, 1);
        }
        for (const pump of [3, 2]) {
          if (!state.run) break;
          if (!run) state = play(state, chooseRunDefense(state));
          state = breakRdLayer(state, 141, pump);
        }
        const access = getLegalActions(state, "runner").some(
          (a) => a.type === "access_card",
        );
        expect(access).toBe(run === 0 || cash >= (immediate ? 10 : 9));
        if (access) {
          state = play(state, read(state, "runner", "access_card"));
          state = play(state, read(state, "runner", "steal_agenda"));
        }
      }
      expect(state.winner === "runner").toBe(cash >= (immediate ? 10 : 9));
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("distinguishes exposed trash from a funded path and a later successful-run reward", () => {
  const start = supportPosition(false);
  RealEngineFixtureBuilder.forState(start)
    .withCorpCredits(18)
    .withRunnerResourceInstalled(378)
    .withRunnerCredits(14);
  const { summary } = diagnose(start, "Maestro");
  const { rows } = validateCompetitionPriceReceipt(
    summary.probe.search!.strategicChoice!,
  );
  const sites = rows!.flatMap((r) =>
    r.placement?.effort.trashCredits === 1 ? [r.placement] : [],
  );
  expect(sites).toHaveLength(2);
  expect(sites.find((p) => p.server === "r1")?.removal.funded).toMatchObject({
    rez: 3,
    cashSpent: 2,
    netCostIfTrashed: 2,
  });
  expect(
    sites.find((p) => p.server === "r1")?.removal.afterActivation,
  ).toMatchObject({
    rez: 1,
    cashSpent: 3,
    netCostIfTrashed: 3,
  });
  expect(sites.find((p) => p.server === "r2")?.removal).toMatchObject({
    successfulRunEndIncome: 1,
    withoutRez: { payable: true, netCostIfTrashed: 0 },
  });
  const asset = sites.find((p) => p.server === "r2")!.source;
  let state = play(
    start,
    read(start, "corp", "install_card", asset, "new_remote"),
  );
  state = play(state, read(state, "corp", "rez_card", asset));
  state = play(state, read(state, "corp", "end_turn"));
  state = play(state, read(state, "runner", "start_run", undefined, "r2"));
  releaseAiMatchRuntime(start.matchId);
  try {
    state = accessOpenSupport(state);
    const trash = read(state, "runner", "trash_accessed_card");
    expect(trash.costs).toEqual([{ credits: 1 }]);
    state = play(state, trash);
    expect(state.runner.credits).toBe(14);
    expect(state.corp.credits).toBe(17);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

function accessOpenSupport(state: ReturnType<typeof supportPosition>) {
  for (
    let i = 0;
    i < 5 &&
    !getLegalActions(state, "runner").some((a) => a.type === "access_card");
    i++
  ) {
    const next =
      getLegalActions(state, "runner").find((a) => a.type === "continue_run") ??
      chooseRunDefense(state);
    expect(next.type).not.toBe("rez_card");
    state = play(state, next);
  }
  return play(state, read(state, "runner", "access_card"));
}

function supportPosition(withPool = true) {
  const state = campaignOpening();
  state.matchId = "meister-wall-support";
  state.turnSerial = state.corpDevelopment.turnSerial = 4;
  state.corp.clicks = 1;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(8)
    .withRunnerCredits(3)
    .withCorpIceOnServer("hq", 449)
    .withCorpIceOnServer("rd", 477)
    .withCorpRemoteRoot("rd", 578)
    .withCorpIceOnServer("r1", 491)
    .withRunnerProgramInstalled(141);
  state.runner.memoryUsed = withPool ? 2 : 1;
  if (withPool) {
    board.withRunnerProgramInstalled(283);
    const pool = state.runner.rig.programs.find(
      (i) => state.cardInstances[i]!.definitionId === 283,
    )!;
    state.cardInstances[pool]!.counters = { bit: 2 };
  }
  for (const id of [424, 521, 529, 405, 509, 475]) board.withCorpCardInHq(id);
  const spent = state.corp.rd.find(
    (i) => state.cardInstances[i]!.definitionId === 502,
  )!;
  removeFromAllZones(state, spent);
  state.corp.archives.push(spent);
  Object.assign(state.cardInstances[spent]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
  });
  expect(state.corp.rd).toHaveLength(41);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it.each([false, true])(
  "ranks exposed wall support and a paid-trash income source from the same board (reverse %s)",
  (reverse) => {
    const start = supportPosition();
    const first = diagnose(start, "Maestro", corp, true, false, reverse);
    const c = first.summary.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    // Both HQ projects can now be priced. Neither can fund its
    // deadline here, so neither reserves the root against the BBS.
    const rejected = rows!.filter((r) => r.contested);
    expect(rejected).toHaveLength(2);
    expect(rejected.every((r) => !r.contested!.funded)).toBe(true);
    const open = rows!.filter((r) => r.placement?.server === "r2");
    const old = open.find((r) => r.placement!.effort.trashCredits === 1)!;
    const income = open.find((r) => r.placement!.effort.trashCredits === 4)!;
    // Isolate the original comparison on the open site.
    expect(placementTie(open, old)).toMatchObject({
      method: "trash_effort",
      selected: income.index,
    });
    const picked = rows!.find((row) => row.index === c.selected)!;
    const visits = rows!.reduce(
      (count, row) => count + (row.placement?.activationVisits ?? 0),
      0,
    );
    expect(visits).toBe(4);
    expect(old.total).toBe(-291);
    expect(old.demand?.price).toBe(3);
    expect(picked.total).toBe(old.total);
    expect(old.placement).toMatchObject({
      activation: 1,
      reserved: false,
      supportRisk: { maximum: 9, exposure: 4, terminal: true },
      effort: { trashCredits: 1, totalClicks: 1 },
    });
    expect(picked.placement).toMatchObject({
      activation: 0,
      reserved: false,
      effort: { trashCredits: 4, totalClicks: 2 },
      income: { payoutCreditsPerExecution: 2, payoutActionCost: 1 },
    });
    expect(
      rows!
        .filter((r) => r.placement?.server === "r1")
        .map((r) => r.placement!.reserved),
    ).toEqual([false, false]);
    expect(
      first.summary.legal.find((a) => a.id === first.summary.choice),
    ).toMatchObject({ definition: 521, target: "r1" });
    expect(first.state.cardInstances[picked.placement!.source]).toMatchObject({
      rezzed: false,
      zone: { serverId: "r1" },
    });
    verifyReplay(start, first.state);
    expect(first.state.corp.credits).toBe(8);
    if (!reverse) {
      // Prescribed open placement to check the original four-credit trash.
      const exposed = play(
        start,
        read(
          start,
          "corp",
          "install_card",
          income.placement!.source,
          "new_remote",
        ),
      );
      const close = diagnose(exposed, "Maestro");
      const chosen = close.summary.legal.find(
        (a) => a.id === close.summary.choice,
      )!;
      expect(chosen.type).toBe("end_turn");
      let reply = close.state;
      const nextAction = () =>
        getLegalActions(reply, "runner").find((a) => a.type === "continue_run");
      reply = play(reply, read(reply, "runner", "gain_credit"));
      reply = play(reply, read(reply, "runner", "start_run", undefined, "r2"));
      releaseAiMatchRuntime(start.matchId);
      try {
        for (
          let i = 0;
          i < 5 &&
          !getLegalActions(reply, "runner").some(
            (a) => a.type === "access_card",
          );
          i++
        ) {
          const next = nextAction() ?? chooseRunDefense(reply);
          reply = play(reply, next);
        }
        reply = play(reply, read(reply, "runner", "access_card"));
        const trash = read(reply, "runner", "trash_accessed_card");
        expect(trash.costs).toEqual([{ credits: 4 }]);
        reply = play(reply, trash);
        expect(reply.runner.credits).toBe(0);
        expect(reply.runner.clicks).toBe(2);
        verifyReplay(start, reply);
      } finally {
        releaseAiMatchRuntime(start.matchId);
      }
    }
    const damaged = structuredClone(open);
    const target = damaged.find((r) => r.index === income.index)!.placement!;
    const support = damaged.find((r) => r.index === old.index)!;
    target.reserved = true;
    expect(placementTie(damaged, support)).toBeUndefined();
    target.reserved = false;
    support.placement!.supportRisk!.terminal = false;
    expect(placementTie(damaged, support)).toBeUndefined();
  },
);

function laidSupport() {
  const start = supportPosition();
  const support = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    start,
    read(start, "corp", "install_card", support, "new_remote"),
  );
  return { support, laid, start };
}

it("checks closing wall support with a real turn exit and a later R&D approach", () => {
  const { support, laid, start } = laidSupport();
  const close = diagnose(laid, "Maestro");
  const c = close.summary.probe.search!.strategicChoice!;
  expect(close.summary.owner).toBe("corp.complete_turn");
  expect(c.closingRez!.exit).toBe(close.summary.choice);
  expect(c.closingRez!.wait).toMatchObject({
    cash: 8,
    reserve: 6,
    maximum: 9,
    exposure: 4,
  });
  const id = read(laid, "corp", "rez_card", support).actionId;
  const review = c.closingRez!.reviews.find((r) => r.action === id)!;
  expect(
    c.actionReviews!.find((r) => r.action === c.closingRez!.exit)?.reason,
  ).toBe("compared_wait");
  expect(c.actionReviews!.find((r) => r.action === id)?.reason).toBe(
    "wait_for_approach",
  );
  expect(review).toMatchObject({
    price: { cash: 7, reserve: 4, maximum: 9, exposure: 4 },
    reason: "wait_for_approach",
    cost: 1,
  });
  if (review.reason === "open") throw Error("missing price");
  expect(review.impact).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        site: "rd",
        before: expect.objectContaining({
          rez: 6,
          strength: 5,
          payment: { blocked: false, cash: 3 },
        }),
        after: expect.objectContaining({
          rez: 4,
          strength: 6,
          payment: { blocked: true },
        }),
      }),
      expect.objectContaining({
        site: "r1",
        after: expect.objectContaining({
          payment: { blocked: false, cash: 1 },
        }),
      }),
    ]),
  );
  expect(close.state.cardInstances[support]!.rezzed).toBe(false);
  const run = play(
    close.state,
    read(close.state, "runner", "start_run", undefined, "rd"),
  );
  releaseAiMatchRuntime(start.matchId);
  try {
    const prepare = chooseRunDefense(run);
    expect(prepare).toMatchObject({ source: support, type: "rez_card" });
    const active = play(run, prepare);
    const reply = chooseRunDefense(active);
    expect(reply).toMatchObject({ type: "rez_ice", costs: [{ credits: 4 }] });
    const stop = play(active, reply);
    expect(stop.corp.credits).toBe(3);
    verifyReplay(start, stop);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("checks closing wall support against a run on the support itself", () => {
  const { support, laid, start } = laidSupport();
  const wait = diagnose(laid, "Maestro").state;
  let state = play(wait, read(wait, "runner", "start_run", undefined, "r2"));
  releaseAiMatchRuntime(start.matchId);
  try {
    state = accessOpenSupport(state);
    state = play(state, read(state, "runner", "trash_accessed_card"));
    expect(state.corp.archives).toContain(support);
    expect(state.runner.credits).toBe(2);
    expect(state.corp.credits).toBe(8);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("checks closing wall support with no cash to pay for a trash on the first run", () => {
  const start = supportPosition();
  start.runner.credits = 0;
  const support = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    start,
    read(start, "corp", "install_card", support, "new_remote"),
  );
  const close = diagnose(laid, "Maestro");
  const id = read(laid, "corp", "rez_card", support).actionId;
  expect(
    close.summary.probe.search!.strategicChoice!.closingRez!.reviews.find(
      (r) => r.action === id,
    ),
  ).toMatchObject({ reason: "compare_now" });
  expect(close.summary.choice).toBe(id);
  verifyReplay(start, close.state);
});

it("checks closing wall support when both trashes are affordable", () => {
  const start = supportPosition();
  start.runner.credits = 4;
  const first = diagnose(start, "Maestro");
  const c = first.summary.probe.search!.strategicChoice!;
  validateCompetitionPriceReceipt(c);
  expect(
    first.summary.legal.find((a) => a.id === first.summary.choice),
  ).toMatchObject({ definition: 521, target: "r1" });
  const support = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const exposed = play(
    start,
    read(start, "corp", "install_card", support, "new_remote"),
  );
  const next = diagnose(exposed, "Maestro");
  expect(
    next.summary.legal.find((a) => a.id === next.summary.choice)?.type,
  ).toBe("end_turn");
  verifyReplay(start, next.state);
});

function handOpening(top = 502, draw = 494) {
  const state = campaignOpening();
  state.matchId = "meister-hq-capacity";
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [582, 509, 457, 529, 442, draw]) board.withCorpCardInHq(id);
  const i = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === top,
  );
  expect(i).toBeGreaterThanOrEqual(0);
  state.corp.rd.unshift(...state.corp.rd.splice(i, 1));
  expect(state.corp.rd).toHaveLength(46);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function openingCard(state: GameState, definition: number) {
  return state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === definition,
  )!;
}

it.each([
  { top: 502, reverse: false },
  { top: 432, reverse: true },
])(
  "checks hand capacity across the three free opening clicks without knowing $top",
  ({ top, reverse }) => {
    const start = handOpening(top);
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let click = 0; click < 3; click++) {
        const step = diagnose(state, "Maestro", corp, true, true, reverse);
        const comparison = step.summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(comparison);
        const chosen = step.summary.legal.find(
          (a) => a.id === step.summary.choice,
        )!;
        expect(chosen).toMatchObject(
          [
            { definition: 457, target: "rd" },
            { definition: 442, target: "hq" },
            { type: "gain_credit" },
          ][click]!,
        );
        const r = comparison.competition!;
        if (!("drawReview" in r) || !r.drawReview)
          throw Error("missing hand comparison");
        const selected = r.rows!.find(
          (row) => row.index === comparison.selected,
        )!;
        if (click === 0) {
          expect(r.projectionLimit).toBe(80);
          expect(
            r.searchCoverage!.reduce((sum, q) => sum + q.visits, 0),
          ).toBeLessThanOrEqual(80);
          expect(selected.endings!.map((e) => e.path.join("/"))).toEqual(
            expect.arrayContaining([
              "install_card/install_card/gain_credit",
              "install_card/gain_credit/gain_credit",
              "install_card/gain_credit/install_card",
            ]),
          );
          expect(selected.attack).toMatchObject({ rez: 5 });
          expect(selected.handTempo).toMatchObject({
            cash: 6,
            ice: openingCard(start, 442),
            rez: 7,
            stock: 46,
            payable: 6,
            draws: 4,
            afterPlays: 5,
            ifDeferred: 6,
            gap: 1,
            gapAfterDefense: 6,
          });
          expect(selected.components.handTempo).toBeCloseTo(1.31988234);
          const one = r.drawReview.draws.find((d) => d.count === 1)!;
          expect(one).toMatchObject({ stock: 46, agendas: 7, ice: 16 });
          expect(one.best!.estimate).toMatchObject({ hand: 5, discards: 0 });
          expect(
            one.trials.find((t) => t.terms.credits === 2)!.estimate.benefit,
          ).toBeGreaterThan(0);
          const three = r.drawReview.draws.find((d) => d.count === 3)!;
          expect(three.best!.estimate).toMatchObject({ hand: 6, discards: 1 });
          const measured = comparison.options[comparison.selected]!;
          expect(measured.handEffect?.before).toMatchObject({
            size: 6,
            limit: 5,
            discards: 1,
            stock: 46,
          });
          expect(measured.outlook?.after.hand).toMatchObject({
            size: 4,
            limit: 5,
            discards: 0,
            stock: 46,
          });
          const request = comparison.options[three.index]!;
          expect(request.handEffect?.draw).toMatchObject({
            status: "observation",
            size: 8,
            discards: 3,
            left: 43,
          });
          // A self-consistent price still belongs to this exact operation.
          const wrong = structuredClone(comparison);
          const draw = wrong.options[three.index]!.handEffect!.draw!;
          Object.assign(draw, { cost: 1 });
          expect(() => validateCompetitionPriceReceipt(wrong)).toThrow(
            "draw_review",
          );
          expect(three.best!.terms.winningPacket).toBeGreaterThan(0);
          expect(three.best!.terms.winningPacket).toBeLessThan(
            three.agendaChance,
          );
          for (const d of [one, three]) {
            expect(
              comparison.actionReviews!.find((a) => a.action === d.action),
            ).toMatchObject({
              reason: "conditional_value",
              conditionalValue: d.best!.estimate.value,
            });
            expect(d.best!.estimate.value).toBeLessThan(selected.total);
          }
          const altered = structuredClone(r.drawReview);
          altered.draws[0]!.trials[0]!.estimate.value += 10;
          expect(() =>
            validateCompetitionPriceReceipt({
              ...comparison,
              competition: { ...r, drawReview: altered },
            }),
          ).toThrow("draw_review");
        } else if (click === 1) {
          expect(r.tieBreak?.method).toBe("same_hq_preparation");
          expect(selected.components.handTempo).toBeCloseTo(1.31988234);
        }
        state = step.state;
      }
      expect(state.corp.hq).toHaveLength(4);
      expect(state.corp.credits).toBe(6);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([true, false])(
  "checks hand capacity in the actual next turn after early HQ installation %s",
  (early) => {
    const start = handOpening();
    let state = play(
      start,
      read(start, "corp", "install_card", openingCard(start, 457), "rd"),
    );
    state = play(state, read(state, "corp", "gain_credit"));
    const last = diagnose(state, "Maestro");
    expect(
      last.summary.legal.find((a) => a.id === last.summary.choice),
    ).toMatchObject({ definition: 442, target: "hq" });
    state = early
      ? last.state
      : play(state, read(state, "corp", "gain_credit"));
    state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
    for (const id of [494, 502])
      state = play(
        state,
        read(state, "corp", "play_operation", openingCard(state, id)),
      );
    state = play(
      state,
      read(
        state,
        "corp",
        "install_card",
        openingCard(state, 529),
        "new_remote",
      ),
    );
    expect(state.corp.hq).toHaveLength(early ? 5 : 6);
    expect(validateGameState(state).errors).toEqual([]);
    verifyReplay(start, state);
  },
);

it("denies hand tempo for an unfunded installation without a retained draw operation", () => {
  const start = handOpening(502, 578);
  const state = play(
    start,
    read(start, "corp", "install_card", openingCard(start, 457), "rd"),
  );
  const { summary } = diagnose(state, "Maestro");
  const competition = summary.probe.search!.strategicChoice!.competition!;
  expect(competition.rows!.some((row) => row.handTempo)).toBe(false);
  expect(
    competition.rows!.some((row) => row.endings?.some((end) => end.handTempo)),
  ).toBe(false);
});

it("distinguishes an agenda hit from a winning packet", () => {
  expect(winningPacketChance(5, [4, 3, 2], 2, 7)).toBeCloseTo(1 / 10);
  expect(winningPacketChance(5, [4, 3, 2], 3, 7)).toBeCloseTo(3 / 10);
});

it.each([true, false])(
  "prices the same usable stock with active HQ cover %s",
  (protectedHq) => {
    const state = campaignOpening();
    state.corp.credits = 4;
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(457)
      .withCorpCardInHq(529);
    if (protectedHq)
      RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
        "hq",
        442,
      );
    const keep = state.corp.rd.filter(
      (id) => state.cardInstances[id]!.definitionId === 502,
    );
    keep.push(
      state.corp.rd.find(
        (id) => state.cardInstances[id]!.definitionId === 432,
      )!,
    );
    retainHandStock(state, keep);
    expect(validateGameState(state).ok).toBe(true);
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    validateCompetitionPriceReceipt(c);
    const receipt = c.competition!;
    if (!("drawReview" in receipt) || !receipt.drawReview)
      throw Error("missing hand comparison");
    const estimate = receipt.drawReview.draws[0]!.best!.estimate;
    expect(estimate.incomeChance).toBeCloseTo(0.75);
    expect(estimate.exposed).toBe(protectedHq ? 0 : 1);
    expect(receipt.reason).toBe(protectedHq ? "conditional_draw" : "tie");
    expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
      protectedHq ? "draw_card" : "gain_credit",
    );
  },
);
