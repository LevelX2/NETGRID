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
  it("binds only the requested target, protects a narrow margin, releases a better alternative", () => {
    const check = (gap: number, bind = true, known = true) =>
      compareContinuation(prior, input, legal, [gap, 0], 0, bind, known);
    expect(check(3)).toMatchObject({ selected: 1, reason: "continued" });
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
