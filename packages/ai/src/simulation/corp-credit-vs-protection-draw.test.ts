import { describe, expect, it } from "vitest";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import type { CorpScoreDrawObservation } from "../runtime/corp-economy/corp-defensive-draw";
import { explainProtectionDraws } from "./corp-protection-draw";
import { explainCreditVsProtectionDraw } from "./corp-credit-vs-protection-draw";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";

type Frame = CorpStrategyBatch["windows"][number];
const version = 21;
const index = 20;
const action = "draw-one";
const credit = "gain-one";
const project = "score-project";
const need = "protect-score-project";
const fort = "r1";

type Setup = {
  cash?: number;
  scoreReserve?: number;
  waitingRez?: number | null;
  clicks?: number;
  hardClicks?: number;
  hand?: number;
  reconciled?: number | null;
  selected?: 0 | 1;
  drawFirst?: boolean;
};

function fixture(s: Setup = {}) {
  const {
    cash = 4,
    scoreReserve = 5,
    waitingRez = 5,
    clicks = 3,
    hardClicks = 0,
    hand = 3,
    reconciled = 3,
    selected = 0,
    drawFirst = true,
  } = s;
  const capacity = 5;
  const sameTurn = clicks - 1 - hardClicks > 0 && hand <= capacity;
  const d: CorpScoreDrawObservation = {
    version,
    action,
    project,
    need,
    fort,
    hand,
    capacity,
    clicks,
    drawClicks: 1,
    hardClicks,
    creditReserve: scoreReserve,
    exposed: false,
    cards: 1,
    net: 1,
    sameTurn,
    cleanup: sameTurn && hand + 1 > capacity,
    remaining: 12,
    suitable: 3,
    reconciled,
  };
  const attack: CorpPositionOutlook["before"]["attack"] =
    waitingRez === null
      ? null
      : {
          hq: 0,
          rd: 0,
          remote: 0.5,
          terminal: false,
          exposure: 2,
          maximum: 2,
          rez: waitingRez,
        };
  const start: CorpPositionOutlook["before"] = {
    points: 2,
    runnerPoints: 2,
    cash,
    free: cash - (attack?.rez ?? 0),
    clicks,
    agendas: 1,
    progress: 2,
    nextTurn: 1,
    secondTurn: 0,
    ice: 1,
    activeIce: 0,
    pressureHQ: 0,
    overload: 0,
    futureBudget: true,
    attack,
    window: waitingRez === null ? "pending_resolution" : "measured",
  };
  const drawOutlook: CorpPositionOutlook = {
    before: start,
    after: start,
    steps: [],
    unlocked: [],
    nodes: 1,
    limited: false,
    stop: "information_boundary",
  };
  const moneyAfter = {
    ...start,
    cash: cash + 1,
    free: start.free + 1,
    clicks: clicks - 1,
  };
  const moneyOutlook: CorpPositionOutlook = {
    before: start,
    after: moneyAfter,
    steps: [
      {
        type: "gain_credit",
        credits: 0,
        clicks: 1,
        cashAfter: cash + 1,
        clicksAfter: clicks - 1,
        financed: false,
      },
    ],
    unlocked: [],
    nodes: 1,
    limited: false,
    stop: clicks === 1 ? "turn_complete" : "expanded",
  };
  const immediate = { clicks: 1, credits: 0, agendaPoints: 0 };
  const options = [
    {
      role: "score",
      provider: "defense",
      site: "remote",
      immediate,
      defense: { kind: "score_protection_draw" },
      forecast: { steps: [{ use: "draw_card" }] },
      outlook: drawOutlook,
    },
    {
      role: "economy",
      provider: "economy",
      site: "remote",
      immediate: { ...immediate },
      forecast: { steps: [{ use: "gain_credit" }] },
      outlook: moneyOutlook,
    },
  ];
  const bound = (command: string) => ({
    action: command,
    site: fort,
    need,
    root: "root-score-project",
    plan: "executor:" + command,
    line: "line:" + command,
    candidate: "candidate:" + command,
    step: "step:" + command,
    invocation: "invocation:" + command,
    projected: [],
    fromFront: true,
  });
  const bindings = [bound(action), bound(credit)];
  if (!drawFirst) {
    options.reverse();
    bindings.reverse();
  }
  const support = {
    actionId: action,
    kind: "score_protection_draw",
    project,
    need,
    fort,
  };
  // Only the observation, decisions, scalar outlooks and resource bindings consumed here
  // are modeled; unused recorder metadata remains outside this synthetic boundary.
  return {
    index,
    before: { stateVersion: version },
    kind: "plan",
    features: { corpCredits: cash, installRezOnlyCredits: 0, clicks },
    observation: {
      index,
      version,
      draws: [d],
      hand: { size: hand, limit: capacity },
      legal: [
        { action, type: "draw_card", site: null, card: null },
        { action: credit, type: "gain_credit", site: null, card: null },
      ],
      scoring: { portfolio: true },
    },
    domain: {
      search: {
        strategicChoice: {
          index,
          version,
          block: null,
          values: [0, 0],
          reference: 0,
          selected,
          options,
          bindings,
        },
      },
      resources: { selected: [support], finalSupport: [{ ...support }] },
    },
  } as unknown as Frame;
}

function term(s: Setup = {}) {
  const frame = fixture(s);
  // Admission comes from the existing observation path, not a bespoke test shortcut.
  expect(explainProtectionDraws(frame)).toHaveLength(1);
  const rows = explainCreditVsProtectionDraw(frame);
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

describe("offline one-credit versus one protection draw", () => {
  it.each([
    { cash: 3, status: "still_short", gapBefore: 2, gapAfter: 1 },
    { cash: 4, status: "reached", gapBefore: 1, gapAfter: 0 },
    { cash: 5, status: "already_met", gapBefore: 0, gapAfter: 0 },
  ])(
    "prices the same concrete reserve from cash=$cash against a draw",
    (row) => {
      const { credit: money, draw } = term({ cash: row.cash });
      expect(money).toMatchObject({
        availableBefore: row.cash,
        availableAfter: row.cash + 1,
        scoreReserve: {
          target: 5,
          status: row.status,
          gapBefore: row.gapBefore,
          gapAfter: row.gapAfter,
        },
      });
      // The waiting/protection and score amounts overlap, not two stacked costs.
      expect(money.waitingRez).toEqual(money.scoreReserve);
      expect(draw.availableCredits).toBe(row.cash);
      expect(draw.funding).toMatchObject({
        status: "open",
        reason: "missing_install_and_rez_quote",
      });
    },
  );

  it("keeps differing score and rez thresholds separate without charging either twice", () => {
    const { credit: money } = term({ cash: 4, scoreReserve: 5, waitingRez: 6 });
    expect(money.availableAfter).toBe(5);
    expect(money.scoreReserve).toMatchObject({
      target: 5,
      gain: 6,
      status: "reached",
      gapBefore: 1,
      gapAfter: 0,
    });
    expect(money.waitingRez).toMatchObject({
      target: 6,
      gain: 6,
      status: "still_short",
      gapBefore: 2,
      gapAfter: 1,
    });
  });

  it("distinguishes the only remaining click from a free installation click", () => {
    const last = term({ cash: 5, clicks: 1 }).draw;
    const free = term({ cash: 5, clicks: 3, hardClicks: 1 }).draw;
    expect(last).toMatchObject({
      freeClicks: 0,
      timing: { status: "excluded", reason: "no_install_click" },
    });
    expect(free).toMatchObject({
      freeClicks: 1,
      timing: { status: "open", reason: "missing_install_and_rez_quote" },
    });
  });

  it("retains the single cleanup obligation rather than certifying an installation", () => {
    const free = term({ hand: 3 }).draw;
    const full = term({ hand: 5 }).draw;
    expect(free).toMatchObject({ freeHandSlots: 1, requiredHandRelief: 0 });
    expect(full).toMatchObject({
      freeHandSlots: 0,
      requiredHandRelief: 1,
      funding: { status: "open" },
    });
    expect(full.timing).toMatchObject({
      status: "open",
      reason: "missing_install_and_rez_quote",
    });
  });

  it.each([
    { reconciled: 3, status: "confirmed", suitableCopies: 3 },
    { reconciled: 2, status: "disagrees", suitableCopies: null },
    { reconciled: null, status: "unresolved", suitableCopies: null },
  ])(
    "keeps the deck evidence $status distinct from costs and timing",
    (row) => {
      const { draw } = term({ reconciled: row.reconciled });
      expect(draw.inventory).toMatchObject({
        status: row.status,
        suitableCopies: row.suitableCopies,
        remaining: 12,
      });
      expect(draw.funding).toMatchObject({
        status: "open",
        reason: "missing_install_and_rez_quote",
      });
    },
  );

  it("leaves a missing waiting-rez quote open but keeps independently bound funding", () => {
    const { credit: money, draw } = term({
      waitingRez: null,
      drawFirst: false,
    });
    expect(money.waitingRez).toBeNull();
    expect(money.scoreReserve.status).toBe("reached");
    expect(draw.funding).toMatchObject({
      status: "open",
      reason: "missing_install_and_rez_quote",
    });
  });

  it("fails visibly on a broken fort, stale comparison, or duplicate draw binding", () => {
    const wrongFort = fixture();
    wrongFort.domain!.search.strategicChoice!.bindings[0]!.site = "r2";
    const stale = fixture();
    stale.domain!.search.strategicChoice!.version++;
    const duplicate = fixture();
    duplicate.observation!.draws.push({ ...duplicate.observation!.draws[0]! });
    for (const bad of [wrongFort, stale, duplicate])
      expect(() => explainCreditVsProtectionDraw(bad)).toThrow(
        /corp_credit_draw:binding|corp_explanation:protection_draw_/,
      );
  });

  it("does not interpret an out-of-scope window as an unpriced future draw", () => {
    const unrelated = fixture();
    unrelated.observation!.scoring!.portfolio = false;
    expect(explainCreditVsProtectionDraw(unrelated)).toEqual([]);
  });

  it("excludes a credit committed to a different project and restricted balances", () => {
    const otherNeed = fixture();
    otherNeed.domain!.search.strategicChoice!.bindings[1]!.need =
      "different-need";
    const restrictedFunds = fixture();
    Object.defineProperty(restrictedFunds.features, "installRezOnlyCredits", {
      value: 1,
    });
    expect(explainCreditVsProtectionDraw(otherNeed)).toEqual([]);
    expect(explainCreditVsProtectionDraw(restrictedFunds)).toEqual([]);
  });

  it("is identical across different later cards, deck order, selection, outcome and follow-up", () => {
    const earlier = fixture({ selected: 0 });
    const later = fixture({ selected: 1 });
    Object.defineProperty(later, "kind", {
      value: "committed",
      enumerable: true,
    });
    const trajectories = [
      {
        frame: earlier,
        after: {
          drawn: "synthetic-ice",
          winner: "corp",
          action: "install",
          rd: ["synthetic-other"],
        },
      },
      {
        frame: later,
        after: {
          drawn: "synthetic-other",
          winner: "runner",
          action: "gain",
          rd: ["synthetic-ice"],
        },
      },
    ];
    expect(trajectories[0]!.after).not.toEqual(trajectories[1]!.after);
    const rows = trajectories.map(({ frame, after }) => {
      // If the observer ever tries to inspect later data, the contract fails
      // before comparison, not just for these two particular future outcomes.
      Object.defineProperty(frame, "later", {
        enumerable: true,
        get: () => {
          throw Error("forbidden_later_data:" + after.drawn);
        },
      });
      return explainCreditVsProtectionDraw(frame);
    });
    expect(rows[0]).toHaveLength(1);
    expect(rows[0]).toEqual(rows[1]);
  });
});
