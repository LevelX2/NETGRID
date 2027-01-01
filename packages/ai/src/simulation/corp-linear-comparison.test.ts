import { expect, it } from "vitest";
import { scoreSchedule } from "./corp-score-schedule";
import {
  compareKnownLinearEndings,
  compareLinearEndings,
  marginalCredit,
  priceHeldAgenda,
  priceScheduledScore,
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

const heldProject = {
  cards: 5,
  accesses: 1,
  reach: 1,
  points: 2,
  advance: 2,
  delay: false,
  draws: 2,
  turns: [3, 3],
  balance: 0,
};

it("distinguishes a nominal HQ clock from a defended and jointly funded site", () => {
  const held = { ...heldProject, advance: 5, balance: 4 };
  const missing = priceHeldAgenda(held, 0.5, "future_clicks", () => ({
    status: "unproved",
  }));
  expect(missing.hold).toMatchObject({
    credited: 0,
    window: "second",
    site: { status: "unproved" },
  });
  const priced = (extra: number) =>
    priceHeldAgenda(held, 0.5, "future_clicks", () => ({
      status: "protected",
      extra,
    })).hold;
  expect(priced(4)).toMatchObject({
    balance: 0,
    funding: 0,
    required: 6,
    window: "second",
  });
  expect(priced(4).credited).toBeGreaterThan(0);
  expect(priced(5)).toMatchObject({
    balance: -1,
    funding: 1,
    required: 7,
    window: "none",
    credited: 0,
  });
  expect(
    priceHeldAgenda(heldProject, 0.5, "future_clicks", () => {
      throw Error("no intervening Runner");
    }).hold.window,
  ).toBe("next");
});

it("prices a shorter score window, not a prepaid marker at the same date", () => {
  const quote = (counters: number) =>
    priceScheduledScore(
      {
        ...scoreSchedule(5 - counters, 0, 10 - counters, [3, 3], 3),
        points: 3,
        jointRez: 7,
        access: 0,
        afterSaving:
          counters < 2 ? { creditsGained: 4, clicks: 4, access: 0 } : null,
        progress: { counters, remainingInHq: 0 },
      },
      7,
      false,
      0.5,
    ).development!.credited;
  expect(quote(1)).toEqual(quote(0));
  expect(quote(2)).toBeGreaterThan(quote(1));
  expect(quote(3)).toEqual(quote(2));
});

it("credits progress only once and withdraws it when saving buys access", () => {
  const quote = (counters: number, access = 0, terminal = false) =>
    priceScheduledScore(
      {
        ...scoreSchedule(5 - counters, 0, 5, [3, 3], 3),
        points: 3,
        jointRez: 4,
        access: 0,
        afterSaving: { creditsGained: 4, clicks: 4, access },
        progress: { counters, remainingInHq: 1 },
      },
      7,
      terminal,
      0.5,
    ).development!.credited;
  expect(quote(0)).toBe(30);
  expect(quote(1)).toBe(33);
  expect(quote(1, 1)).toBe(4.5);
  expect(quote(1, 0, true)).toBe(9);
});

it("separates a missing credit from a missing install click and respects mandatory draws", () => {
  const price = (
    changes: Partial<typeof heldProject>,
    budget: "future_clicks" | "reserved" = "future_clicks",
  ) => priceHeldAgenda({ ...heldProject, ...changes }, 0.5, budget).hold;
  expect(price({ balance: -1 })).toMatchObject({
    funding: 1,
    required: 4,
    window: "second",
    oneMoreCreditWindow: "next",
  });
  expect(price({ balance: -1 }, "reserved")).toMatchObject({
    window: "none",
    credited: 0,
    oneMoreCreditWindow: "next",
  });
  expect(price({ advance: 3 })).toMatchObject({
    required: 4,
    window: "second",
    oneMoreCreditWindow: "second",
  });
  expect(price({ advance: 3, draws: 1 })).toMatchObject({
    window: "none",
    credited: 0,
  });
  expect(price({ draws: 0 }).credited).toBe(0);
  expect(price({ delay: true, draws: 1 }).window).toBe("none");
  expect(price({ delay: true, turns: [0, 3] }).window).toBe("none");
  expect(price({ cards: 1, accesses: 2, reach: 0.5 })).toMatchObject({
    sampled: 1,
    access: 0.5,
    credited: 12.75,
  });
  expect(() => price({ cards: 0 })).toThrow("corp_linear:invalid_hold");
  expect(() => price({ reach: NaN })).toThrow("corp_linear:invalid_hold");
});

it("prices only a faster, payable single-target route from HQ", () => {
  const operation = { amount: 2, cost: 5 };
  const hand = {
    ...heldProject,
    advance: 3,
    operations: [operation],
    balance: 3, // Six available, less the three basic advances.
    gainDebt: 0,
  };
  const price = (changes: Partial<typeof hand>) =>
    priceHeldAgenda({ ...hand, ...changes }, 0.5, "future_clicks").hold;
  expect(price({ gainDebt: 2 })).toMatchObject({
    window: "next", required: 3, funding: 0, balance: 0, creditShortfall: 0,
  });
  expect(price({ balance: 2, draws: 1 })).toMatchObject({
    window: "none", creditShortfall: 1, credited: 0, oneMoreCreditWindow: "next",
  });
  expect(price({ delay: true }).window).toBe("second");
  expect(price({ draws: 0 }).window).toBe("none");
  expect(price({ turns: [2, 3] }).window).toBe("second");
  expect(price({ operations: [] }).window).toBe("second");
  expect(price({ operations: [{ amount: 1, cost: 0 }] }).window).toBe("second");
  expect(price({ turns: [4, 3] }).acceleration).toBeUndefined();

  // An extra marker leaves time for income before the operation. Count
  // forfeits on that income, and compare tools independently of hand order.
  const tools = [operation, { amount: 3, cost: 7 }];
  expect(price({ operations: tools })).toEqual(price({}));
  expect(price({ operations: [...tools].reverse() })).toEqual(price({}));
  const short = { operations: [tools[1]!], draws: 1 };
  expect(price(short)).toMatchObject({ window: "next", funding: 1, required: 3 });
  expect(price({ ...short, gainDebt: 1 })).toMatchObject({
    window: "none", creditShortfall: 1, funding: 2, oneMoreCreditWindow: "next",
  });
});

it("uses the same score budget for HQ and installed projects, including forfeits", () => {
  const project = { ...heldProject, balance: -1, gainDebt: 2 };
  // Two advances plus three money actions fit exactly. Holding the
  // same agenda still needs an installation click.
  const held = priceHeldAgenda({ ...project, turns: [3, 2] }, 0.5, "future_clicks");
  expect(held.hold).toMatchObject({
    required: 6, funding: 3, creditShortfall: 1, window: "none",
    // Existing cash avoids both forfeits. Install and advance twice.
    oneMoreCreditWindow: "next",
  });
  expect(scoreSchedule(2, 0, 1, [3, 2], 2, 2)).toMatchObject({
    kind: "second", effort: 5, funding: 3, creditShortfall: 0,
  });
  expect(scoreSchedule(2, 0, 1, [3, 1], 2, 2)).toMatchObject({
    kind: "none", shortfall: 1, creditShortfall: 1,
  });
  expect(scoreSchedule(2, 0, 2, [3, 1], 2, 2)).toMatchObject({
    kind: "next", funding: 0, creditShortfall: 0,
  });
  const delayed = priceHeldAgenda(
    { ...project, turns: [3, 2], delay: true }, 0.5, "future_clicks",
  );
  expect(delayed.hold.oneMoreCreditWindow).toBe("second");
  const blocked = priceHeldAgenda(
    { ...project, turns: [0, 6], delay: true }, 0.5, "future_clicks",
  );
  expect(blocked.hold).toMatchObject({ window: "none", creditShortfall: null });
});

it("counts a retained agenda only once and never adds it to another project or a winning window", () => {
  const paths = [0, 1, 1].map((access, i) =>
    offer({
      points: i === 2 ? 5 : 0,
      nextTurn: 1,
      agendas: 1,
      horizon: {
        draws: 2,
        nextPoints: 2,
        secondPoints: 0,
        projects: [{ kind: "next", points: 2, access }],
      },
    }),
  );
  const held = priceHeldAgenda(heldProject, 0.5, "future_clicks");
  const values = new Map(paths.map((p) => [p.outlook!.after, held] as const));
  const result = compareLinearEndings(7, paths, 0, 0.5, values);
  expect(
    result.rows?.map((r) => [
      r.hold?.counted,
      r.components.timing + r.components.potential,
    ]),
  ).toEqual([
    [false, 20],
    [true, expect.closeTo(15.3, 6)],
    [false, 94],
  ]);
  expect(result.rows?.[2]?.kind).toBe("win_next");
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

it("compares protected and exposed projects separately, including the common origin", () => {
  function pair(
    early: number | null,
    late: number | null,
    reversed = false,
  ): Board {
    const projects = [
      { kind: "next" as const, points: 1, access: early },
      { kind: "second" as const, points: 3, access: late },
    ];
    return {
      ...base,
      agendas: 2,
      nextTurn: 1,
      secondTurn: 1,
      attack: { ...base.attack!, remote: 1, exposure: 3, maximum: 3 },
      horizon: {
        draws: 3,
        nextPoints: 1,
        secondPoints: 3,
        projects: reversed ? projects.reverse() : projects,
      },
    };
  }
  const before = pair(1, 0);
  const paths = [
    offer(before, before),
    offer(pair(0, 1), before),
    offer(pair(1, 0, true), before),
  ];
  const full = compareLinearEndings(7, paths, 0, 1);
  expect(full.rows?.map((r) => [r.kind, r.total])).toEqual([
    ["second", 0],
    ["next", 8],
    ["second", 0],
  ]);
  expect(full).toMatchObject({ leaders: [1] });
  expect(full.rows?.[0]?.development).toMatchObject({ credited: 9, access: 0 });
  expect(full.rows?.[1]?.components).toMatchObject({
    timing: 8,
    potential: 0,
    exposure: 0,
  });
  expect(compareLinearEndings(7, paths, 0, 0)).toMatchObject({
    leaders: [0, 1, 2],
  });
  expect(
    compareLinearEndings(7, [offer(pair(null, 0)), offer({})], 0, 1).reason,
  ).toBe("unknown_protection");
  expect(compareLinearEndings(7, [project(1), offer({})], 0, 0.5).reason).toBe(
    "unknown_protection",
  );
  for (const n of [-0.01, 1.01, Number.NaN])
    expect(() => compareLinearEndings(7, paths, 0, n)).toThrow(
      "corp_linear:invalid_context",
    );
});

it("reports the safer of two equally priced projects independently of server order", () => {
  const exposed = { kind: "next" as const, points: 2, access: 1 };
  const guarded = { ...exposed, access: 0 };
  const paths = [
    [exposed, guarded],
    [guarded, exposed],
  ].map((projects) =>
    offer({
      nextTurn: 2,
      agendas: 2,
      horizon: { draws: 3, nextPoints: 2, secondPoints: 0, projects },
    }),
  );
  const result = compareLinearEndings(7, paths, 0, 0);
  expect(result.rows?.map((r) => r.development?.access)).toEqual([0, 0]);
  expect(result.rows?.map((r) => r.total)).toEqual([20, 20]);
});

it("leaves a winning window and its separate threat price unchanged", () => {
  const close = {
    ...base,
    points: 6,
    nextTurn: 1,
    agendas: 1,
    horizon: {
      draws: 3,
      nextPoints: 1,
      secondPoints: 0,
      projects: [{ kind: "next" as const, points: 1, access: 1 }],
    },
    attack: {
      ...base.attack!,
      terminal: true,
      remote: 1,
      maximum: 7,
      exposure: 7,
    },
  };
  const paths = [offer(close), offer({})];
  const direct = compareLinearEndings(7, paths, 0);
  expect(direct.rows?.[0]).toMatchObject({
    kind: "win_next",
    components: { timing: 13, threat: -238 },
  });
  expect(compareLinearEndings(7, paths, 0, 1)).toEqual(direct);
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
