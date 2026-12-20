import { expect, it } from "vitest";
import {
  compareKnownLinearEndings,
  compareLinearEndings,
  marginalCredit,
} from "./corp-linear-comparison";

it("prices exactly one credit against a single stated target and locates its thresholds", () => {
  expect(marginalCredit(7, 8)).toEqual({
    target: 8,
    buffer: -1,
    gain: 6,
    firstPositiveExtraCost: 0,
    exactClosureExtraCost: 0,
  });
  expect(marginalCredit(7, 9)).toMatchObject({
    gain: 6,
    exactClosureExtraCost: null,
  });
  expect(marginalCredit(7, 7)).toMatchObject({
    gain: 1,
    exactClosureExtraCost: 1,
  });
  expect(marginalCredit(7, 6)).toMatchObject({
    gain: 1,
    firstPositiveExtraCost: 0,
  });
  expect(marginalCredit(7, 5)).toMatchObject({
    gain: 0,
    firstPositiveExtraCost: 1,
    exactClosureExtraCost: 3,
  });
  for (const n of [NaN, -1, 1.5, Infinity])
    expect(() => marginalCredit(7, n)).toThrow(
      "corp_linear:invalid_credit_target",
    );
});

type Offer = Parameters<typeof compareLinearEndings>[1][number];
type Board = NonNullable<Offer["outlook"]>["after"];

// Arithmetic tests on already projected facts. The native simulation
// separately verifies binding to an executed, replayed decision.
const base: Board = {
  points: 0,
  runnerPoints: 0,
  cash: 9,
  free: 5,
  clicks: 0,
  agendas: 0,
  progress: 0,
  nextTurn: 0,
  secondTurn: 0,
  horizon: { draws: 33, nextPoints: 0, secondPoints: 0 },
  futureBudget: true,
  ice: 9,
  activeIce: 5,
  pressureHQ: 1,
  overload: 0,
  attack: {
    hq: 0,
    rd: 0,
    remote: 0,
    rez: 4,
    exposure: 0,
    maximum: 0,
    terminal: false,
  },
  window: "measured",
};
function offer(after: Partial<Board>, before: Board = base): Offer {
  return {
    role: "score",
    provider: "economy",
    outlook: {
      before,
      after: { ...base, ...after },
      limited: false,
      stop: "turn_complete",
    },
  };
}
function project(points: number) {
  return offer({
    agendas: 1,
    nextTurn: 1,
    horizon: { draws: 33, nextPoints: points, secondPoints: 0 },
  });
}
function totals(offers: Offer[], extra = 0) {
  const x = compareLinearEndings(7, offers, extra);
  if (!x.rows) throw Error(x.reason);
  return x;
}

it("keeps an unknown draw out of both scores and ranks without discarding its measured siblings", () => {
  const draw = {
    ...offer({}),
    role: "hand",
    outlook: { ...offer({}).outlook!, stop: "information_boundary" },
  } as const;
  const mixed = [project(3), draw, project(4)];
  expect(compareLinearEndings(7, mixed, 0).rows).toBeNull();
  const x = compareKnownLinearEndings(7, mixed, [0, 2]);
  expect(x.rows?.map((r) => [r.index, r.total])).toEqual([
    [0, 23],
    [2, 26],
  ]);
  expect(x).toMatchObject({ leaders: [2] });
  for (const indices of [[0, 0], [1, 2], [0, 3], [2, 0], [0], [0, 1, 2]])
    expect(() => compareKnownLinearEndings(7, mixed, indices)).toThrow(
      /corp_linear:/,
    );
  const bounded = { ...draw, outlook: { ...draw.outlook, limited: true } };
  expect(() =>
    compareKnownLinearEndings(7, [project(3), bounded, project(4)], [0, 2]),
  ).toThrow("corp_linear:inconsistent_subset");
});

it("values one project, keeps equal endpoints tied and counts no role or progress bonus", () => {
  const x = totals([
    project(3),
    { ...project(3), role: "defense" },
    project(4),
  ]);
  expect(x.rows.map((r) => r.total)).toEqual([23, 23, 26]);
  expect(x.leaders).toEqual([2]);
  expect(totals([offer({ ice: 12, progress: 1 }), offer({})]).leaders).toEqual([
    0, 1,
  ]);
  const later = offer({
    agendas: 2,
    secondTurn: 2,
    horizon: { draws: 5, nextPoints: 0, secondPoints: 3 },
  });
  expect(totals([later, project(1)]).rows[0]!.total).toBe(9);
});

it("replaces ordinary timing and potential when winning, and applies the terminal access charge once", () => {
  const win = {
    points: 5,
    runnerPoints: 5,
    agendas: 2,
    nextTurn: 1,
    secondTurn: 1,
    horizon: { draws: 2, nextPoints: 2, secondPoints: 4 },
  };
  const exposed = { ...base.attack!, exposure: 1, maximum: 2, terminal: true };
  const x = totals([
    offer(win),
    offer({ ...win, attack: exposed }),
    offer({ ...win, horizon: { draws: 2, nextPoints: 1, secondPoints: 2 } }),
  ]);
  expect(x.rows.map((r) => r.kind)).toEqual([
    "win_next",
    "win_next",
    "win_second",
  ]);
  expect(x.rows.map((r) => r.components.timing)).toEqual([94, 23.5, 48]);
  expect(x.rows[1]!.components).toMatchObject({
    scored: -50,
    threat: -238,
    potential: 0,
    exposure: -22,
  });
  expect(x.rows[1]!.total).toBe(-286.5);
});

it("prices only free credits, limits the buffer and distinguishes a separate goal from rez", () => {
  const paths = [0, 1, 2, 83].map((free) => offer({ cash: free + 4, free }));
  expect(totals(paths).rows.map((r) => r.total)).toEqual([-2, -1, 0, 0]);
  expect(totals(paths, 1).rows.map((r) => r.total)).toEqual([-8, -2, -1, 0]);
  expect(totals(paths, 2).rows.map((r) => r.total)).toEqual([-14, -8, -2, 0]);
  expect(totals([offer({ overload: 1 }), offer({})]).rows[0]!.total).toBe(-5);
  expect(() => totals(paths, -1)).toThrow("invalid_context");
});
it("never substitutes a score for an unmeasured option, a terminal outcome or an unmodelled task", () => {
  const a = offer({});
  const check = (b: Offer) => compareLinearEndings(7, [a, b], 0);
  expect(
    check(offer({ attack: null, window: "pending_resolution" })).reason,
  ).toBe("incomplete");
  expect(check(offer({ points: 7 })).reason).toBe("terminal");
  expect(check({ ...a, provider: "hand" }).reason).toBe("outside_scope");
  expect(
    check({ ...a, outlook: { ...a.outlook!, limited: true } }).reason,
  ).toBe("limited");
  expect(check(offer({ futureBudget: false })).reason).toBe("missing_horizon");
  expect(() => check(offer({}, { ...base, free: 2 }))).toThrow("mixed_origins");
  expect(() => check(offer({ free: Infinity }))).toThrow("invalid_metric");
});
it("compares absolute end levels when the common origin alone is open", () => {
  const pending = { ...base, window: "pending_resolution", attack: null };
  const x = totals([offer({}, pending), offer({ free: 0, cash: 4 }, pending)]);
  expect(x.origin).toBeNull();
  expect(x.rows.map((r) => r.total)).toEqual([2, 0]);
  expect(x.leaders).toEqual([0]);
});
