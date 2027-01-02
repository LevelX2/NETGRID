import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { assessCorpTerminalAgendaDefense } from "../corp/defense/corp-terminal-agenda-defense";
import {
  createCorpTurnForecast,
  getLegalActions,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { compareFundedDefense } from "./corp-funded-window";
import { holdSiteQuote } from "./corp-agenda-hq";
import { heldAgendaFacts } from "./corp-draw-runner-window";
import { forecastScoreWindows } from "./corp-score-windows";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  campaignOpening,
  chooseRunDefense,
  diagnose,
  corp,
} from "./meister-money-clicks.test-support";

// Different seed and independent history. Force the two observed actions
// between checkpoints so a changed first choice cannot erase a later case.
function secondTurn(top = 502, site: "hq" | "r1" = "hq") {
  const state = campaignOpening();
  state.matchId = "meister-joint-defense";
  state.turnSerial = state.corpDevelopment.turnSerial = 2;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(6)
    .withRunnerCredits(5)
    .withCorpIceOnServer(site, 442)
    .withCorpIceOnServer("rd", 457);
  for (const id of [582, 509, 529, 494, 424]) board.withCorpCardInHq(id);
  installRunnerHardwareForTest(state, 351);
  const i = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === top,
  );
  expect(i).toBeGreaterThanOrEqual(0);
  state.corp.rd.unshift(...state.corp.rd.splice(i, 1));
  expect(state.corp.rd).toHaveLength(45);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}
function stage(click: number) {
  const start = secondTurn();
  if (click === 1) return start;
  const next = play(start, read(start, "corp", "draw_card"));
  const id = next.corp.hq.find(
    (i) => next.cardInstances[i]!.definitionId === 502,
  )!;
  if (click === 2) return next;
  return play(next, read(next, "corp", "play_operation", id));
}
function inspect(state: GameState, reverse = false) {
  const step = diagnose(state, "Maestro", corp, true, false, reverse);
  const c = step.summary.probe.search!.strategicChoice!;
  validateCompetitionPriceReceipt(c);
  verifyReplay(state, step.state);
  const legal = step.summary.legal;
  const move = legal.find((a) => a.id === step.summary.choice)!;
  return { move, c, r: c.competition!, legal };
}
it.each([1, 2, 3])("examines both central stops on click %i", (click) => {
  const state = stage(click);
  expect(state.corp.clicks).toBe(4 - click);
  const { move, r, c } = inspect(state);
  expect(move.type).toBe(click === 2 ? "play_operation" : "gain_credit");
  if (click === 2) expect(move.definition).toBe(502);
  expect(r.reason).toBe(click === 2 ? "tie" : "change");
  expect(r.rows!.length).toBeGreaterThanOrEqual(5);
  const best = r.rows!.find((row) => row.index === c.selected)!;
  expect(best.attack).toMatchObject({
    rd: 0,
    hq: 1,
    maximum: 3,
    terminal: false,
    exposure: 2.4,
  });
  const draws = "drawReview" in r ? r.drawReview?.draws : undefined;
  expect(draws).toHaveLength(2);
  for (const count of [1, 3]) {
    const review = draws!.find((d) => d.count === count)!;
    if (click === 2) {
      expect(review).toMatchObject({
        stock: 44,
        agendas: 6,
        ice: 16,
        trials: [],
      });
      expect(review.best).toBeUndefined();
      expect(review.agendaChance).toBeGreaterThan(0);
      expect(best.endings).toMatchObject([
        { path: ["play_operation", "gain_credit"] },
      ]);
      expect(best.demand?.free).toBe(5);
      continue;
    }
    const draw = review.best!;
    expect(draw.terms.held?.points).toBe(3);
    expect(draw.terms.stock).toBe(click === 1 ? 45 : 44);
    expect(draw.terms.agendas).toBe(6);
    expect(draw.terms.winningPacket).toBeGreaterThan(0);
    expect(draw.estimate.discards).toBe(
      (click === 1 ? 0 : 1) + (count === 3 ? 1 : 0),
    );
    expect(draw.estimate.value).toBeLessThan(best.total);
    if (click === 1) {
      expect(draw.estimate.iceChance).toBeGreaterThan(
        draw.estimate.stopChance!,
      );
      expect(draw.estimate.stopChance).toBeGreaterThan(0);
      if (count === 3) expect(draw.estimate.expectedDiscards).toBeLessThan(1);
    } else expect(draw.estimate.installChance).toBeUndefined();
  }
  if (click === 1)
    expect(draws!.find((d) => d.index === c.reference)?.count).toBe(1);
  if (click === 3) {
    const old = r.rows!.find((row) => row.index === c.reference)!;
    expect(old.attack.exposure).toBe(3);
    expect(old.demand).toMatchObject({ free: 4, shortfall: 1, price: 3 });
    expect(best.demand).toMatchObject({ free: 5, shortfall: 0, price: 0 });
    expect(best.total - old.total).toBeCloseTo(7.8 + old.demand!.price);
  }
});
it.each([5, 6, 7, 9, 10, 11, 12])(
  "prices the last click with %i credits",
  (cash) => {
    const state = stage(3);
    state.corp.credits = cash;
    const { c, move, legal, r } = inspect(state);
    const tesseract = legal.find(
      (a) => a.definition === 582 && a.target === "rd",
    )!;
    const slot = c.bindings.findIndex((b) => b.action === tesseract.id);
    const end = c.options[slot]!.outlook!.after;
    expect(move.type).toBe("gain_credit");
    expect(r.rows!.some((row) => row.index === slot)).toBe(true);
    expect(end.attack?.rez).toBe(cash >= 12 ? 12 : 5);
    expect(end.free).toBe(cash - end.attack!.rez);
    expect(c.options[c.selected]!.outlook!.after.attack?.rez).toBe(
      cash >= 11 ? 12 : 5,
    );
    const q = end.defenseBudget!;
    expect(q.required).toBe(cash < 7 ? 5 : 12);
    expect(q.available).toBe(cash);
    expect(q.restricted).toBe(cash >= 7 && cash < 12);
    expect(q.alternatives).toHaveLength(cash < 7 ? 2 : cash < 12 ? 3 : 4);
    expect(q.alternatives[0]!.rez).toBe(end.attack!.rez);
    expect(q.alternatives.find((a) => a.rez === 5)).toMatchObject({
      maximum: 3,
      terminal: false,
      paid: [{ server: "rd", credits: 5 }],
    });
    if (cash >= 7)
      expect(q.alternatives.find((a) => a.rez === 7)).toMatchObject({
        maximum: 19,
        terminal: true,
      });
    for (const a of q.alternatives) {
      expect(a.paid.reduce((n, x) => n + x.credits, 0)).toBe(a.rez);
      expect(a.free).toBe(cash - a.rez);
      expect(a.free).toBeGreaterThanOrEqual(0);
      for (const server of ["hq", "rd"]) {
        const access = a.servers.find(
          (s) => s.serverId === server,
        )!.accessProbability;
        expect(access.numerator === 0).toBe(
          a.paid.some((p) => p.server === server),
        );
      }
    }
  },
);
it("joint comparison ignores the hidden top card and offer order", () => {
  const a = inspect(secondTurn());
  const b = inspect(secondTurn(432), true);
  expect(b.move.id).toBe(a.move.id);
  const prices = ({ r, c }: typeof a) =>
    r.rows!.map((row) => [c.bindings[row.index]!.action, row.total]).sort();
  expect(prices(b)).toEqual(prices(a));
});

it("joint comparison follows the newly funded turn without replaying the old draw", () => {
  const opening = secondTurn();
  let state = opening;
  releaseAiMatchRuntime(opening.matchId);
  try {
    for (let click = 0; click < 3; click++) {
      const result = diagnose(state, "Maestro", corp, true, true);
      const c = result.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const selected = rows!.find((r) => r.index === c.selected)!;
      expect(selected.attack).toMatchObject({ rd: 0, rez: 5, terminal: false });
      expect(c.options[c.selected]!.outlook!.steps[0]!.cashAfter).toBe(
        result.state.corp.credits,
      );
      state = result.state;
    }
    expect(state.corp.clicks).toBe(0);
    verifyReplay(opening, state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

it("keeps the affordable central selection when pricing the empty destination for HQ", () => {
  const root = secondTurn();
  root.corp.credits = 9;
  root.corp.clicks = 1;
  RealEngineFixtureBuilder.forState(root).withCorpIceOnServer("r1", 449);
  expect(validateGameState(root).ok).toBe(true);
  const agenda = root.corp.hq.find(
    (i) => root.cardInstances[i]!.definitionId === 424,
  )!;
  const layer = root.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  const input = buildAiDecisionInput(root, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
  });
  const exit = input.legalActions.find((a) => a.type === "end_turn")!;
  const q = readCorpActionRiskProjection(input, exit);
  if (!q.complete || !q.runnerWindow.complete)
    throw Error("missing runner window");
  const measured = compareFundedDefense(0.5)(input, q.runnerWindow);
  const bill = measured.comparison!;
  expect(bill.required).toBe(12);
  expect(bill.eligible).toContain(layer);
  const chosen = bill.alternatives[0]!;
  expect(chosen.paid).toMatchObject([{ server: "rd", credits: 5 }]);
  // The risk attached to a legal action proves payments, not a future
  // placement. The planner uses the separate native turn forecast for both.
  const riskOnly = heldAgendaFacts({ input, agenda }, q.runnerWindow);
  if (riskOnly.status !== "known") throw Error("missing risk-only HQ facts");
  expect(
    holdSiteQuote(input, riskOnly.current, agenda, chosen.rez, bill.eligible)!(),
  ).toEqual({ status: "unproved" });
  const window = createCorpTurnForecast(root, true).wait();
  if (!window.complete) throw Error(window.reason);
  const target = window.projectedView.servers.find((s) => s.id === "r1")!;
  expect(target.corpAgendaRootPlacement).toEqual({
    serverId: target.id,
    stateVersion: window.projectedView.stateVersion,
    canReceiveAgenda: true,
    replacesAssets: false,
  });
  expect(compareFundedDefense(0.5)(input, window).comparison).toEqual(bill);
  const held = heldAgendaFacts({ input, agenda }, window);
  if (held.status !== "known") throw Error("missing HQ facts");
  expect(holdSiteQuote(input, held.current, agenda, chosen.rez)!()).toEqual({
    status: "unproved",
  });
  expect(
    holdSiteQuote(input, held.current, agenda, chosen.rez, bill.eligible)!(),
  ).toEqual({ status: "protected", extra: 1 });
  // Control the placement and the attack, and leave the activation free.
  const place = play(root, read(root, "corp", "install_card", agenda, "r1"));
  const wait = play(place, read(place, "corp", "end_turn"));
  const run = play(wait, read(wait, "runner", "start_run", undefined, "r1"));
  releaseAiMatchRuntime(root.matchId);
  const rez = chooseRunDefense(run);
  releaseAiMatchRuntime(root.matchId);
  expect(rez).toMatchObject({ type: "rez_ice", source: layer });
  const paid = play(run, rez);
  expect(paid.corp.credits).toBe(8);
  const stop = play(paid, read(paid, "runner", "continue_run"));
  expect(stop.run).toBeUndefined();
  verifyReplay(root, stop);
});

it("joint defense binds the scoring clock to the money left after defense", () => {
  const opening = secondTurn(502, "r1");
  opening.corp.credits = 9;
  opening.corp.clicks = 1;
  const id = opening.corp.hq.find(
    (i) => opening.cardInstances[i]!.definitionId === 424,
  )!;
  const state = play(opening, read(opening, "corp", "install_card", id, "r1"));
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
    actionNumber: state.stateVersion,
    decisionId: "joint-defense-project",
  });
  const exit = input.legalActions.find((a) => a.type === "end_turn")!;
  const q = readCorpActionRiskProjection(input, exit);
  if (!q.complete || !q.runnerWindow.complete)
    throw Error("missing runner window");
  const result = compareFundedDefense(0.5)(input, q.runnerWindow);
  expect(result.comparison?.required).toBe(12);
  const { alternatives, eligible } = result.comparison!;
  const first = alternatives[0]!;
  expect(first.rez).toBe(5);
  expect(first.development).toBeGreaterThan(0);
  expect(alternatives.find((a) => a.rez === 7)!.development).toBe(0);
  const schedule = forecastScoreWindows(
    input,
    q.runnerWindow,
    first.rez,
    undefined,
    undefined,
    false,
    new Set(eligible),
  );
  expect(schedule?.[0]).toMatchObject({ kind: "second", free: 4, jointRez: 5 });
  expect(forecastScoreWindows(input, q.runnerWindow, first.rez)).toBeNull();
});

it.each([6, 9, 10, 11])(
  "prices a draw into a protected scoring fort at %i credits",
  (cash) => {
    const start = secondTurn(449);
    start.corp.credits = cash;
    const { move, r } = inspect(start);
    const review = "drawReview" in r ? r.drawReview : undefined;
    const one = review!.draws.find((d) => d.count === 1)!;
    const three = review!.draws.find((d) => d.count === 3)!;
    const hits = cash === 11 ? 4 : cash === 10 ? 2 : 0;
    expect(one.fort).toMatchObject({ hits, rd: 5, advance: 5 });
    expect(one.fort!.chance).toBeCloseTo(hits / 45);
    expect(three.fort!.hits).toBe(hits);
    if (cash < 10) {
      expect(one.fort!.options[0]!.window).toBe("none");
      expect(one.best?.estimate.offense ?? 0).toBe(0);
      return;
    }
    expect(one.fort!.options[0]).toMatchObject({
      rez: 1,
      free: cash - 6,
      window: "second",
      afterMandatory: "none",
    });
    const single = one.trials.find((t) => t.terms.credits === 3)!.estimate;
    expect(single.offense).toBeGreaterThan(0);
    expect(single.transferred).toBeCloseTo(hits / 45);
    expect(one.best!.estimate.value).toBeGreaterThanOrEqual(single.value);
    // Even when another finishing line prices the operation higher,
    // the three-credit reference must include the same fort branch.
    const trio = three.trials.find((t) => t.terms.credits === 3)!.estimate;
    expect(trio.transferred).toBeLessThan(three.fort!.chance);
    expect(trio.offense).toBeGreaterThan(0);
    expect(three.best!.estimate.value).toBeGreaterThanOrEqual(trio.value);
    if (cash !== 10) return;
    expect(three.fort!.chance).toBeCloseTo(1 - (42 * 41) / (45 * 44));
    const twin = secondTurn(432);
    twin.corp.credits = cash;
    const other = inspect(twin, true);
    expect(other.move.id).toBe(move.id);
    const rr = other.r;
    const twinDraw =
      "drawReview" in rr && rr.drawReview?.draws.find((d) => d.count === 1);
    expect(twinDraw && twinDraw.best!.estimate).toEqual(one.best!.estimate);
  },
);

it.each([10, 11])(
  "chooses between a safe cash line and the early draw with %i credits and hand space",
  (cash) => {
    const s = secondTurn(449);
    s.corp.credits = cash;
    const id = s.corp.hq.find((i) => s.cardInstances[i]!.definitionId === 509)!;
    removeFromAllZones(s, id);
    s.corp.archives.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: true,
    });
    expect(validateGameState(s).errors).toEqual([]);
    const { move, r } = inspect(s);
    const review = "drawReview" in r ? r.drawReview : undefined;
    const one = review!.draws.find((d) => d.count === 1)!.best!;
    const best = Math.max(...r.rows!.map((row) => row.total));
    expect(one.terms.access).toBe(0);
    expect(one.estimate.discards).toBe(0);
    expect(one.estimate.value - one.estimate.offense!).toBeLessThan(best);
    expect(one.estimate.value > best).toBe(cash === 11);
    expect(move.type).toBe(cash === 11 ? "draw_card" : "gain_credit");
  },
);

it("rebinds the drawn wall and the protected agenda with two free actions", () => {
  const start = secondTurn(449);
  start.corp.credits = 10;
  // Only the draw is prescribed. Both Corp clicks must now win freely.
  const drawn = play(start, read(start, "corp", "draw_card"));
  releaseAiMatchRuntime(start.matchId);
  try {
    const wall = diagnose(drawn, "Maestro", corp, true, true);
    const first = wall.summary.probe.search!.strategicChoice!;
    validateCompetitionPriceReceipt(first);
    const card = drawn.corp.hq.find(
      (i) => drawn.cardInstances[i]!.definitionId === 449,
    )!;
    const site = wall.state.corp.servers.find((s) => s.ice.includes(card))!;
    expect(drawn.corp.servers.some((s) => s.id === site.id)).toBe(false);
    expect(
      first.options[first.selected]!.outlook!.steps.map((s) => s.type),
    ).toEqual(["install_card", "install_card"]);
    const next = diagnose(wall.state, "Maestro", corp, true, true);
    const choice = next.summary.probe.search!.strategicChoice!;
    const receipt = validateCompetitionPriceReceipt(choice);
    expect(choice.options[choice.selected]).toMatchObject({
      provider: "score",
      score: { phase: "install_agenda" },
    });
    expect(
      receipt.rows!.find((r) => r.index === choice.selected)?.schedule,
    ).toMatchObject({ kind: "second", free: 4, jointRez: 6 });
    const agenda = drawn.corp.hq.find(
      (i) => drawn.cardInstances[i]!.definitionId === 424,
    )!;
    expect(
      next.state.corp.servers.find((s) => s.id === site.id)!.root,
    ).toContain(agenda);
    verifyReplay(start, next.state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

// Five unrezzed layers, a passive modifier and a runner near victory.
function lateSupport() {
  const state = campaignOpening();
  state.matchId = "meister-late-support";
  state.turnSerial = state.corpDevelopment.turnSerial = 8;
  state.corp.clicks = 1;
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(16)
    .withRunnerCredits(20)
    .withCorpIceOnServer("hq", 442)
    .withCorpRemoteRoot("hq", 567, 0, { faceup: true, rezzed: true })
    .withCorpIceOnServer("rd", 457)
    .withCorpIceOnServer("rd", 450)
    .withCorpIceOnServer("rd", 444)
    .withCorpIceOnServer("r1", 477)
    .ensureServer("r2")
    .withRunnerProgramInstalled(226)
    .withRunnerProgramInstalled(141);
  state.runner.memoryUsed = 2;
  installRunnerHardwareForTest(state, 351);
  for (const id of [529, 424, 523, 572, 509]) b.withCorpCardInHq(id);
  for (const def of [502, 582, 562, 494, 494, 509, 521, 432]) {
    const id = state.corp.rd.find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    removeFromAllZones(state, id);
    if (def === 432) {
      state.runner.scoreArea.push(id);
      Object.assign(state.cardInstances[id]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    } else {
      state.corp.archives.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "archives" },
        faceup: ![494, 509].includes(def),
      });
    }
  }
  expect(validateGameState(state).errors).toEqual([]);
  expect(state.corp.rd).toHaveLength(33);
  return state;
}
it("joint defense compares the late wall support and its separate rez", () => {
  const state = lateSupport();
  const { move, r, c, legal } = inspect(state);
  expect(move).toMatchObject({ definition: 572, target: "rd" });
  expect(r.reason).toBe("change");
  const winner = r.rows!.find((row) => row.index === c.selected)!;
  for (const definition of [529, 572, 424]) {
    const alternatives = legal.filter(
      (a) => a.definition === definition && a.type === "install_card",
    );
    expect(alternatives.length).toBeGreaterThan(0);
    for (const action of alternatives) {
      const row = r.rows!.find(
        (row) => c.bindings[row.index]!.action === action.id,
      )!;
      expect(row).toBeDefined();
      if (action.id !== move.id) expect(row.total).toBeLessThan(winner.total);
    }
  }
  const id = state.corp.hq.find(
    (i) => state.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    state,
    read(state, "corp", "install_card", id, "new_remote"),
  );
  const close = diagnose(laid, "Maestro");
  verifyReplay(laid, close.state);
  const closing = close.summary.probe.search!.strategicChoice!.closingRez!;
  expect(closing.wait).toMatchObject({
    cash: 16,
    reserve: 16,
    maximum: 16,
    terminal: true,
    defenseBudget: { required: 18 },
  });
  expect(closing.reviews[0]).toMatchObject({
    cost: 1,
    reason: "wait_for_approach",
    reactive: { reserve: 13, cashIfRemoved: 16, cashIfUsed: 15 },
    price: { cash: 15, reserve: 12, maximum: 13, terminal: true },
  });
  expect(close.summary.choice).toBe(closing.exit);
});

it("joint defense can activate the passive support at the first R&D approach", () => {
  const state = lateSupport();
  const id = state.corp.hq.find(
    (i) => state.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    state,
    read(state, "corp", "install_card", id, "new_remote"),
  );
  const rez = play(laid, read(laid, "corp", "rez_card", id));
  function approach(s: GameState) {
    const wait = play(s, read(s, "corp", "end_turn"));
    return play(wait, read(wait, "runner", "start_run", undefined, "rd"));
  }
  const early = approach(rez);
  const run = approach(laid);
  releaseAiMatchRuntime(state.matchId);
  try {
    const before = chooseRunDefense(run);
    expect(before).toMatchObject({ type: "rez_card", source: id });
    const late = play(run, before);
    expect(late.corp.credits).toBe(early.corp.credits);
    const quotes = (s: GameState) =>
      getLegalActions(s, "corp")
        .filter((a) => a.type === "rez_ice")
        .map((a) => [a.source, a.costs]);
    expect(quotes(early)).toHaveLength(1);
    expect(quotes(late)).toEqual(quotes(early));
    verifyReplay(state, late);
    verifyReplay(state, early);
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

// Runner pursues a direct access with the visible breaker. Corp retains
// ownership of every optional rez, including the zero-credit middle layer.
it.each([10, 20])(
  "rechecks the whole R&D path against %i credits",
  (credits) => {
    const start = lateSupport();
    start.runner.credits = credits;
    const id = start.corp.hq.find(
      (i) => start.cardInstances[i]!.definitionId === 529,
    )!;
    const laid = play(
      start,
      read(start, "corp", "install_card", id, "new_remote"),
    );
    const closed = diagnose(laid, "Maestro").state;
    expect(closed.cardInstances[id]!.rezzed).toBe(false);
    let state = play(
      closed,
      read(closed, "runner", "start_run", undefined, "rd"),
    );
    releaseAiMatchRuntime(start.matchId);
    try {
      const support = chooseRunDefense(state);
      expect(support).toMatchObject({ type: "rez_card", source: id });
      state = play(state, support);
      const quotes: number[] = [];
      const payments: number[] = [];
      let access = false;
      let broken = false;
      for (let i = 0; i < 42 && state.run; i++) {
        const legal = getLegalActions(state, "runner");
        if (legal.some((a) => a.type === "access_card")) {
          access = true;
          break;
        }
        if (getLegalActions(state, "corp").some((a) => a.type === "rez_ice")) {
          const x = buildAiDecisionInput(state, "corp", {
            difficulty: "hard",
            ownDeckSnapshot: corp,
            profileId: "corp-maestro-v0.1-hard",
          });
          const rd = x.playerView.servers.find((s) => s.id === "rd")!;
          const card = rd.ice.find(
            (c) => c.instanceId === state.run!.approachedIceId,
          )!;
          const quote = card.effectiveRezResourceExchangeQuote!;
          if (!quote.complete) throw Error(quote.reason);
          quotes.push(quote.runnerBreak!.requiredCredits);
          if (quotes.length === 1) {
            expect(
              rd.corpApproachRezComposition?.layers.map((l) => l.credits),
            ).toEqual([3, 0, 2]);
            expect(
              getPlayerView(state, "runner").servers.find((s) => s.id === "rd")!
                .corpApproachRezComposition,
            ).toBeUndefined();
            const funded = () =>
              assessCorpTerminalAgendaDefense(x, "rd", "native-multi")?.best
                .fundedProtection;
            expect(funded()).toBe(credits === 10);
            x.playerView.own.credits = 4;
            expect(funded()).toBe(false);
          }
          const action = chooseRunDefense(state);
          if (action.type === "rez_ice")
            payments.push(action.costs[0]!.credits!);
          state = play(state, action);
        } else {
          const breaker = (a: (typeof legal)[number]) =>
            state.cardInstances[a.source]?.definitionId === 141;
          const a =
            legal.find((a) => a.type === "break_subroutine" && breaker(a)) ??
            legal.find(
              (a) => !broken && a.type === "pump_breaker" && breaker(a),
            ) ??
            read(state, "runner", "continue_run");
          broken = a.type === "break_subroutine";
          state = play(state, a);
        }
      }
      expect(quotes).toEqual([4, 2, 5]);
      expect(access).toBe(credits === 20);
      if (credits === 10) {
        expect(payments).toEqual([2, 0, 3]);
        expect(state.corp.credits).toBe(10);
        expect(state.run).toBeUndefined();
      } else {
        expect(state.runner.credits).toBe(13);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
