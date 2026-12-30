import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { compareFundedDefense } from "./corp-funded-window";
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
    const draw = draws!.find((d) => d.count === count)!.best!;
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
    expect(best.total - old.total).toBeCloseTo(7.8);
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
    if (cash < 7 || cash >= 12) expect(end.defenseBudget).toBeUndefined();
    else {
      const q = end.defenseBudget!;
      expect(q.required).toBe(12);
      expect(q.available).toBe(cash);
      expect(q.alternatives).toHaveLength(3);
      expect(q.alternatives[0]).toMatchObject({
        rez: 5,
        maximum: 3,
        terminal: false,
        paid: [{ server: "rd", credits: 5 }],
      });
      expect(q.alternatives.find((a) => a.rez === 7)).toMatchObject({
        maximum: 19,
        terminal: true,
      });
      for (const a of q.alternatives) {
        expect(a.paid.reduce((n, x) => n + x.credits, 0)).toBe(a.rez);
        expect(a.rez).toBeLessThanOrEqual(cash);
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
      expect(c.options[c.selected]!.outlook!.steps[0]!.cashAfter)
        .toBe(result.state.corp.credits);
      state = result.state;
    }
    expect(state.corp.clicks).toBe(0);
    verifyReplay(opening, state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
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
  const { move, r } = inspect(state);
  expect(move).toMatchObject({ definition: 572, target: "rd" });
  expect(r.reason).toBe("change");
  expect(r.rows).toHaveLength(13);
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
    reason: "compare_now",
    price: { cash: 15, reserve: 12, maximum: 13, terminal: true },
  });
  expect(closing.reviews[0]!.action).toBe(close.summary.choice);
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
