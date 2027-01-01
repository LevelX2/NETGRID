import { describe, it, expect } from "vitest";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { compareContinuation } from "./corp-position-plan";
import { traceIncome, positionDelta } from "./corp-position-value";

const target = {
  actionId: "ice-hq",
  type: "install_card",
  source: "ice",
  payload: { serverId: "hq" },
} as unknown as LegalAction;
const other = { ...target, actionId: "ice-rd", payload: { serverId: "rd" } };
const legal = [other, target];
const input = {
  legalActions: legal,
  playerView: {
    turnSerial: 4,
    stateVersion: 19,
    own: { credits: 4, clicks: 2 },
  },
} as unknown as AiDecisionInput;
const prior = {
  turn: 4,
  version: 19,
  balance: 4,
  clicks: 2,
  minimum: 4,
  requiredClicks: 2,
  path: [
    {
      source: "ice",
      server: "hq",
      matches: (a: LegalAction) => a.actionId === target.actionId,
    },
  ],
};
describe("Scoped Corp continuation", () => {
  it("binds a repeated credit to its exact purpose or lets the fresh choice stand", () => {
    const credit = { ...target, type: "gain_credit" } as LegalAction;
    const view = { ...input, legalActions: [credit] };
    const check = (purposes: string[], fundingPurpose?: string) =>
      compareContinuation(
        { ...prior, ...(fundingPurpose ? { fundingPurpose } : {}) },
        view,
        purposes.map(() => credit),
        purposes.map((p) => (p === "hq" ? 0 : 2)),
        purposes.indexOf("score"),
        true,
        true,
        purposes,
      );
    expect(check(["score", "hq"], "hq")).toMatchObject({
      offered: 1,
      selected: 1,
      reason: "continued",
    });
    expect(check(["hq", "score"], "hq")).toMatchObject({
      offered: 0,
      selected: 0,
      reason: "continued",
    });
    for (const result of [
      check(["score", "hq"]),
      check(["score", "hq", "hq"], "hq"),
      check(["score"], "hq"),
    ])
      expect(result).toMatchObject({
        offered: null,
        selected: 0,
        reason: "not_offered",
      });
  });
  it("binds only the requested target, protects a narrow margin, releases a better alternative", () => {
    const check = (gap: number, bind = true, known = true) =>
      compareContinuation(prior, input, legal, [gap, 0], 0, bind, known);
    expect(check(3)).toMatchObject({
      fresh: 0,
      offered: 1,
      selected: 1,
      reason: "continued",
    });
    expect(check(0, false)).toMatchObject({
      selected: 0,
      reason: "observation_only",
    });
    expect(check(4)).toMatchObject({ selected: 0, reason: "better_line" });
    expect(check(0, true, false)).toMatchObject({
      selected: 0,
      reason: "incomplete",
    });
  });
  it("distinguishes withdrawals by an owner, legal changes, resources and turn boundaries", () => {
    const check = (p: typeof prior, i = input) =>
      compareContinuation(p, i, [other], [0], 0, true, true).reason;
    expect(check(prior)).toBe("not_offered");
    expect(check(prior, { ...input, legalActions: [other] })).toBe("not_legal");
    expect(check({ ...prior, version: 18 })).toBe("state_changed");
    expect(check({ ...prior, turn: 2 })).toBe("new_turn");
    expect(check({ ...prior, requiredClicks: 3 })).toBe("budget_changed");
    expect(check({ ...prior, minimum: 5 })).toBe("budget_changed");
  });
});
describe("Credit use on the selected path", () => {
  const context = (cash: number, reserve = 0) =>
    ({
      pointsToWin: 7,
      intent: { reserve: { kind: "credits", required: reserve } },
      position: {
        corpCredits: cash,
        hqPressure: 0,
        rdPressure: 0,
        remotePressure: 0,
      },
      tools: [],
      deck: { automatic: { primary: [] } },
    }) as unknown as Parameters<typeof traceIncome>[0];
  const board = (free: number) =>
    ({
      free,
      cash: free,
      points: 0,
      runnerPoints: 0,
      agendas: 0,
      progress: 0,
      ice: 0,
      activeIce: 0,
      pressureHQ: 0,
      nextTurn: 0,
      secondTurn: 0,
      clicks: 1,
      overload: 0,
      attack: null,
    }) as Parameters<typeof traceIncome>[1];
  const money = (cashAfter: number) => ({
    type: "gain_credit",
    credits: 0,
    cashAfter,
  });
  it("prices each activation net of preparation, including the lost ICE", () => {
    const c = context(5),
      b = board(5);
    const install = {
      type: "install_card",
      cashAfter: 5,
      credits: 0,
      clicks: 1,
    };
    const rez = { type: "rez_card", cashAfter: 4, credits: 1, clicks: 0 };
    const payout = {
      type: "activated_card_ability",
      activation: "payout" as const,
      cashAfter: 6,
      credits: 0,
      clicks: 1,
    };
    const sale = { ...payout, activation: "ice_sale" as const, cashAfter: 8 };
    expect(traceIncome(c, b, board(6), [install, rez, payout])).toMatchObject({
      activationAt: 2,
      amount: 2,
      tempo: 0,
    });
    expect(
      traceIncome(c, b, board(7), [{ ...payout, cashAfter: 7 }]),
    ).toMatchObject({ amount: 2, tempo: 1 });
    const receipt = traceIncome(c, b, board(8), [install, rez, sale]);
    expect(receipt).toMatchObject({ amount: 4, tempo: 0, kind: "surplus" });
    expect(
      positionDelta(
        c,
        { ...b, ice: 2, activeIce: 2 },
        { ...board(8), ice: 1, activeIce: 1 },
        receipt,
      ).defense,
    ).toBe(-6);
    expect(
      traceIncome(c, b, board(1), [
        install,
        rez,
        sale,
        { type: "advance_card", credits: 7, cashAfter: 1, clicks: 1 },
      ]),
    ).toMatchObject({ kind: "payment", required: 7, at: 3 });
  });
  it("does not count the same payout as a surplus when a joint rez bill first becomes measurable", () => {
    const initial = board(9);
    const after = {
      ...board(4),
      cash: 13,
      attack: {
        hq: 0,
        rd: 1,
        remote: 0,
        rez: 9,
        exposure: 1.2,
        maximum: 9,
        terminal: true,
      },
    };
    const payout = {
      type: "activated_card_ability",
      activation: "payout" as const,
      credits: 0,
      clicks: 1,
    };
    const steps = [
      { type: "install_card", cashAfter: 9, credits: 0, clicks: 1 },
      { type: "rez_card", cashAfter: 9, credits: 0, clicks: 0 },
      { ...payout, cashAfter: 11 },
      { ...payout, cashAfter: 13 },
    ];
    expect(traceIncome(context(9, 5), initial, after, steps)).toMatchObject({
      kind: "reserve",
      amount: 2,
      required: 5,
      tempo: 0,
    });
    expect(traceIncome(context(9, 2), initial, after, steps)).toMatchObject({
      kind: "surplus",
      tempo: 1,
    });
  });
  it("values lower early access ahead of an unnecessary second layer", () => {
    const base = {
      ...board(5),
      ice: 1,
      centralLayers: { hq: 1, rd: 0 },
      attack: {
        hq: 0,
        rd: 1,
        rez: 0,
        maximum: 1,
        terminal: false,
        exposure: 0,
        remote: 0,
      },
    };
    const next = { ...base, ice: 2, centralLayers: { hq: 2, rd: 0 } };
    const first = {
      ...next,
      centralLayers: { hq: 1, rd: 1 },
      attack: { ...base.attack, rd: 0 },
    };
    expect(positionDelta(context(5), base, next).defense).toBe(3);
    expect(
      positionDelta(context(5), base, next, undefined, true).defense,
    ).toBeLessThan(0);
    expect(
      positionDelta(context(5), base, first, undefined, true).defense,
    ).toBeGreaterThan(3);
  });
  const burst = { type: "play_operation", credits: 5, cashAfter: 9 };
  it("does not attribute a payment already covered by later receipts", () => {
    const c = context(4),
      b = board(4),
      a = board(9);
    expect(traceIncome(c, b, a, [money(5), burst])).toMatchObject({
      kind: "payment",
      payment: "play_operation",
      at: 1,
      required: 5,
    });
    expect(traceIncome(c, b, a, [money(5), money(6), burst]).kind).toBe(
      "surplus",
    );
    expect(traceIncome(c, b, board(5), [money(5)]).kind).toBe("surplus");
  });
  it("prices outstanding reserves, prevents idle cash from scoring and counts a joint rez once", () => {
    const c = context(8),
      b = board(8),
      a = board(9),
      r = context(8, 9);
    const idle = traceIncome(c, b, a, [money(9)]),
      needed = traceIncome(r, b, a, [money(9)]);
    expect(needed.kind).toBe("reserve");
    expect(positionDelta(c, b, a, idle).resources).toBe(0);
    expect(positionDelta(c, b, a).resources).toBe(1);
    expect(positionDelta(r, b, a, needed).funding).toBeGreaterThan(0);
    expect(
      traceIncome(
        c,
        b,
        {
          ...board(0),
          attack: {
            rez: 9,
            hq: 0,
            rd: 0,
            remote: 0,
            terminal: false,
            maximum: 0,
            exposure: 0,
          },
        },
        [money(9)],
      ).kind,
    ).toBe("defense");
  });
});
