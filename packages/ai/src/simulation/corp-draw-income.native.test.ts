import {
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { trimRd } from "../../../../tests/maintenance-window/shift-planner/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { compareDrawWindows } from "./corp-draw-comparison";
import { ordinaryDrawSamples } from "./corp-draw-samples";

const agenda = 65,
  cash = 502,
  expensive = 493,
  night = 507,
  day = 500,
  other = 510;
function setup(
  operation: number,
  copies: number,
  credits: number,
  clicks = 3,
  extra: number[] = [],
  population = 8,
) {
  const started = createGameAfterSetup({
    seed: "corp-native-drawn-income",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agenda, quantity: 1 },
        { id: operation, quantity: copies },
        { id: other, quantity: population - copies },
        ...extra.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = apply(
    started,
    offered(started, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(agenda)
    .withCorpCredits(credits);
  for (const id of extra)
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
  state.corp.clicks = clicks;
  const source = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === operation,
  )!;
  state.corp.rd = [source, ...state.corp.rd.filter((id) => id !== source)];
  expect(validateGameState(state).ok).toBe(true);
  return { state, source };
}
function compare(
  state: GameState,
  adjust?: (samples: ReturnType<typeof ordinaryDrawSamples>) => void,
  project: { agenda: string; target: "new_remote" | "r1" } = {
    agenda: state.corp.hq[0]!,
    target: "new_remote",
  },
) {
  const start = hashState(state);
  const input = nativeInput(state, "corp");
  const forecast = createCorpTurnForecast(state);
  const offer = offered(state, "corp", (a) => a.type === "draw_card");
  const samples = ordinaryDrawSamples(
    state,
    input,
    offer.actionId,
    knownCorpRdDefinitionCounts(input)!,
    "all",
  );
  adjust?.(samples);
  const result = compareDrawWindows(
    {
      input,
      ...project,
      maximum: { numerator: 0, denominator: 1 },
    },
    forecast,
    samples,
  );
  expect(hashState(state)).toBe(start);
  expect(JSON.stringify(result)).not.toContain("drawsample");
  return result;
}

it.each([2, 3])(
  "only a sufficient share of immediately useful operations can beat cash (%i copies)",
  (copies) => {
    const { state, source } = setup(cash, copies, 1);
    const { linear, income, remainingClicks } = compare(state);
    expect(remainingClicks.margin).toBe(-6 + (copies * 17) / 8);
    expect(remainingClicks.preference).toBe(income.preference);
    expect(linear).toMatchObject({ margin: -6, preference: "gain_credit" });
    const row = income.cases[0]!;
    expect(row).toMatchObject({
      status: "known",
      copies,
      gross: 3,
      cost: 0,
      net: 3,
      cashAfter: 4,
      clicksLeft: 1,
      gain: 20,
      choice: { leaders: [{ lane: "play_operation", at: "fort" }] },
    });
    expect(income).toMatchObject({
      status: "known",
      change: (copies * 20) / 8,
      margin: -6 + (copies * 20) / 8,
      preference: copies === 2 ? "gain_credit" : "draw_card",
    });
    const drawn = apply(
      state,
      offered(state, "corp", (a) => a.type === "draw_card"),
    );
    const paid = apply(
      drawn,
      offered(
        drawn,
        "corp",
        (a) => a.type === "play_operation" && a.source === source,
      ),
    );
    expect(paid.corp.credits).toBe(4);
    const installed = apply(
      paid,
      offered(
        paid,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === state.corp.hq[0] &&
          a.payload?.serverId === "new_remote",
      ),
    );
    expect(installed.corp.clicks).toBe(0);
    expect(installed.corp.hq).toHaveLength(0);
    expect(validateGameState(installed).ok).toBe(true);
    assertReplay(state, installed);
  },
);

function credit(state: GameState) {
  return apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "gain_credit" && a.source === "basic_action",
    ),
  );
}

it("one more credit reverses a narrow draw lead when only some draws use every click", () => {
  const { state } = setup(cash, 3, 1, 3, [], 9);
  const { income, remainingClicks: q } = compare(state);
  expect(income.preference).toBe("draw_card");
  expect(income.margin).toBeCloseTo(2 / 3);
  // Three draws use all three clicks. Only the six others can take the same
  // final credit as the cash route (+6 liquidity, -3 for spending the click).
  expect(q).toMatchObject({
    status: "known",
    creditGain: 3,
    drawGain: 2,
    change: -1,
    preference: "gain_credit",
    credit: { leaders: [{ at: "hq", extraCredit: true }] },
  });
  expect(q.margin).toBeCloseTo(-1 / 3);
  expect(q.cases.find((c) => c.definitionId === cash)?.choice).toMatchObject({
    leaders: [{ lane: "play_operation", at: "fort" }],
  });
  expect(q.cases.find((c) => c.definitionId === other)?.choice).toMatchObject({
    leaders: [{ lane: "keep", at: "hq", extraCredit: true }],
  });
  const paid = credit(credit(state));
  expect(paid.corp).toMatchObject({ credits: 3, clicks: 1, hq: state.corp.hq });
  const end = apply(
    paid,
    offered(paid, "corp", (a) => a.type === "end_turn"),
  );
  expect(end.timingPoint).toBe("runner_action.main");
  expect(validateGameState(end).ok).toBe(true);
  assertReplay(state, end);
});

it("requotes the installed project when one last credit closes the funding gap", () => {
  const { state } = setup(cash, 4, 2);
  const { income, remainingClicks: q } = compare(state);
  expect(income.margin).toBe(1.5);
  expect(q).toMatchObject({
    creditGain: 8,
    drawGain: 1.5,
    margin: -5,
    credit: { leaders: [{ at: "fort", extraCredit: true }] },
  });
  const fort = q.creditOptions.filter(
    (o) => o.price.status === "known" && o.price.at === "fort",
  );
  expect(fort).toMatchObject([
    {
      price: {
        kind: "none",
        balance: -1,
        components: { clicks: 3, liquidity: -6 },
        total: -29,
      },
    },
    {
      extraCredit: true,
      price: {
        kind: "second",
        balance: 0,
        components: { timing: 6, potential: 2, clicks: 0, liquidity: 0 },
        total: -18,
      },
    },
  ]);
  const first = credit(state);
  const installed = apply(
    first,
    offered(
      first,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === state.corp.hq[0] &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const paid = credit(installed);
  expect(paid.corp).toMatchObject({ clicks: 0, credits: 4, hq: [] });
  const end = apply(
    paid,
    offered(paid, "corp", (a) => a.type === "end_turn"),
  );
  expect(end.timingPoint).toBe("runner_action.main");
  expect(end.corp.credits).toBe(4);
  expect(validateGameState(end).ok).toBe(true);
  assertReplay(state, end);
});

it("can decline a legal credit and never spends a click twice", () => {
  const rich = compare(setup(cash, 2, 6).state).remainingClicks;
  expect(rich.creditOptions.some((o) => o.extraCredit)).toBe(true);
  expect(rich).toMatchObject({ creditGain: 0, drawGain: 0, preference: "tie" });
  expect(
    rich.credit.status === "known" &&
      rich.credit.leaders.every((o) => !o.extraCredit),
  ).toBe(true);
  const last = compare(setup(cash, 1, 1, 1).state).remainingClicks;
  expect(last).toMatchObject({
    status: "known",
    creditGain: 0,
    drawGain: 0,
    margin: -6,
  });
  expect(
    [...last.creditOptions, ...last.cases.flatMap((c) => c.options)].some(
      (o) => o.extraCredit,
    ),
  ).toBe(false);
});

it("preserves the previous valuation when only the optional continuation is unresolved", () => {
  const { state } = setup(cash, 2, 1);
  const reference = compare(state);
  const blocked = compare(state, (samples) => {
    const branch = samples.find((row) => row.definitionId === other)!.branch!;
    const gain = branch.input.legalActions.find(
      (a) => a.type === "gain_credit" && a.source === "basic_action",
    )!;
    const start = branch.forecast.start;
    branch.forecast.start = (id) =>
      id === gain.actionId
        ? { known: false, reason: "pending_resolution" }
        : start(id);
  });
  expect(reference.income.status).toBe("known");
  expect(blocked.income).toEqual(reference.income);
  expect(blocked.linear).toEqual(reference.linear);
  expect(blocked.remainingClicks).toMatchObject({
    status: "open",
    reason: "open_draw_path",
    quoted: 2,
    margin: null,
    preference: null,
    change: null,
    drawGain: null,
  });
  expect(
    blocked.remainingClicks.cases.find((c) => c.definitionId === other)?.choice,
  ).toEqual({ status: "open", reason: "pending_resolution" });
});

it.each([
  [3, 3, "not_offered"],
  [4, 2, "no_time"],
  [4, 3, "opened"],
  [5, 3, "already_offered"],
] as const)(
  "checks the exact operation after one credit (%i credits, %i clicks)",
  (credits, clicks, status) => {
    const { state, source } = setup(expensive, 2, credits, clicks);
    const { remainingClicks, beforePayment: q } = compare(state);
    const row = q.cases.find((c) => c.definitionId === expensive)!;
    const job = row.probes.find((p) => p.before === "operation")!;
    expect(job.status).toBe(status);
    expect(q.status).toBe("known");
    expect(q.margin).toBe(remainingClicks.margin);
    if (clicks === 2) expect(q.cashControl).toBeNull();
    expect(row.gain).toBe(0);
    if (status !== "opened") {
      expect(job.options).toEqual([]);
      return;
    }
    expect(job).toMatchObject({
      cost: 5,
      gross: 9,
      cashAfter: 9,
      clicksLeft: 0,
      options: [
        {
          lane: "play_operation",
          before: "operation",
          extraCredit: true,
          price: { at: "hq", components: { clicks: 0 } },
        },
      ],
    });
    const drawn = apply(
      state,
      offered(state, "corp", (a) => a.type === "draw_card"),
    );
    const play = (a: LegalAction) =>
      a.type === "play_operation" && a.source === source;
    expect(nativeInput(drawn, "corp").legalActions.some(play)).toBe(false);
    const paid = credit(drawn);
    const played = apply(paid, offered(paid, "corp", play));
    expect(played.corp).toMatchObject({
      credits: job.cashAfter,
      clicks: job.clicksLeft,
      hq: state.corp.hq,
    });
    expect(played.corp.archives).toContain(source);
    expect(validateGameState(played).ok).toBe(true);
    assertReplay(state, played);
  },
);

it.each([
  [450, -23, -17.5, 2, "gain_credit", 22, -2.5],
  [491, -1, 4.5, 3, "draw_card", 22, -14.5],
  [619, -1, 4, 5, "draw_card", 20, 4],
] as const)(
  "reprices a protected installed agenda with ICE %i without weighting an order twice",
  (ice, was, now, rez, preference, gain, full) => {
    const { state } = setup(expensive, 2, 4, 3, [ice]);
    const project = state.corp.hq[0]!;
    RealEngineFixtureBuilder.forState(state)
      .withCorpRemoteRoot("r1", agenda)
      .withCorpIceOnServer("r1", ice);
    const bound = { agenda: project, target: "r1" as const };
    const { remainingClicks, beforePayment: q } = compare(
      state,
      undefined,
      bound,
    );
    expect(remainingClicks.margin).toBe(was);
    expect(q).toMatchObject({
      status: "known",
      covered: 8,
      quoted: 8,
      credit: { gain: 0 },
      drawGain: (2 * gain) / 8,
      change: (2 * gain) / 8,
      margin: now,
      preference,
    });
    expect(q.cases.find((c) => c.definitionId === expensive)).toMatchObject({
      copies: 2,
      gain,
      probes: [
        {
          status: "opened",
          cashAfter: 9,
          clicksLeft: 0,
          options: [
            { price: { at: "fort", reserve: 4, attack: { rez, exposure: 0 } } },
          ],
        },
      ],
      choice: {
        leaders: [
          { lane: "play_operation", extraCredit: true, before: "operation" },
        ],
      },
    });
    const control = q.cashControl!;
    expect(control.withoutPayment.margin).toBe(
      rez === 2 ? -3 : rez === 3 ? -20 : -1,
    );
    expect(control.change).toBe(rez === 2 ? 0.5 : gain / 4);
    expect(control.withPayment).toMatchObject({
      margin: full,
      preference: full > 0 ? "draw_card" : "gain_credit",
    });
    // With three credits for rez and four for the agenda, two cash clicks
    // are short by one. The third cash click changes the recommendation.
    if (rez === 3) {
      expect(control.withPayment.credit).toMatchObject({
        total: 8,
        leaders: [{ lane: "credit", secondCredit: true }],
        components: { clicks: 0, exposure: expect.closeTo(0, 9) },
      });
      const paid = credit(credit(credit(state)));
      expect(paid.corp).toMatchObject({ clicks: 0, credits: 7 });
      expect(validateGameState(paid).ok).toBe(true);
      assertReplay(state, paid);
    }
    const reversed = structuredClone(state);
    reversed.corp.rd.reverse();
    expect(compare(reversed, undefined, bound).beforePayment).toEqual(q);
  },
);

it.each([
  [0, 3, "opened"],
  [1, 3, "already_offered"],
  [0, 2, "no_time"],
] as const)(
  "separates the price of an extra ICE layer from a funded defense (%i credits, %i clicks)",
  (credits, clicks, status) => {
    const { state } = setup(491, 2, credits, clicks, [450]);
    const project = state.corp.hq[0]!;
    RealEngineFixtureBuilder.forState(state)
      .withCorpRemoteRoot("r1", agenda)
      .withRezzedCorpIceOnServer("r1", 450);
    const q = compare(state, undefined, {
      agenda: project,
      target: "r1",
    }).beforePayment;
    const layer = q.cases.find((c) => c.definitionId === 491)!;
    expect(q).toMatchObject({ status: "known", change: 0 });
    expect(layer.gain).toBe(0);
    expect(layer.probes).toMatchObject([{ before: "ice", status }]);
    if (status === "opened") {
      expect(layer.probes[0]).toMatchObject({
        cost: 1,
        cashAfter: 0,
        clicksLeft: 0,
        options: [
          {
            before: "ice",
            price: { at: "fort", attack: { rez: 0, exposure: 0 } },
          },
        ],
      });
      expect(layer.choice).toMatchObject({
        leaders: [{ lane: "keep", extraCredit: true }],
      });
    } else expect(layer.probes[0]!.options).toEqual([]);
  },
);

it("leaves a missing paid transition open without changing its controls", () => {
  const { state } = setup(expensive, 2, 4);
  const ref = compare(state);
  const result = compare(state, (samples) => {
    const branch = samples.find(
      (row) => row.definitionId === expensive,
    )!.branch!;
    branch.afterCredit = () => null;
  });
  expect(result.remainingClicks).toEqual(ref.remainingClicks);
  expect(result.beforePayment).toMatchObject({
    status: "open",
    reason: "open_draw_path",
    quoted: 6,
    margin: null,
    change: null,
    preference: null,
  });
  expect(
    result.beforePayment.cases.find((c) => c.definitionId === expensive)
      ?.choice,
  ).toMatchObject({ status: "open", reason: "early_credit_effect" });
});

it("respects the upfront price and keeps an affordable operation when cash is already sufficient", () => {
  const poor = compare(setup(expensive, 1, 4).state).income;
  expect(poor.cases[0]).toMatchObject({
    status: "unavailable",
    reason: "no_operation_offer",
    gain: 0,
  });
  const rich = compare(setup(expensive, 1, 5).state).income;
  expect(rich.cases[0]).toMatchObject({
    status: "known",
    cost: 5,
    gross: 9,
    net: 4,
    cashAfter: 9,
    gain: 0,
    choice: { leaders: [{ lane: "keep" }] },
  });
  expect(rich.change).toBe(0);
});

it.each([
  [night, 1, 7],
  [day, 2, 42],
] as const)(
  "draws without replacement after committing to operation %i",
  (operation, draws, weight) => {
    const { state } = setup(operation, 2, 0);
    const { income } = compare(state);
    expect(income.status).toBe("known");
    const row = income.cases[0]!;
    expect(row).toMatchObject({
      status: "known",
      draws,
      boundary: "information_boundary",
    });
    const play = row.options.find((o) => o.lane === "play_operation");
    expect(play?.price).toMatchObject({
      status: "expected",
      weight,
      combinations: draws === 1 ? 2 : 3,
    });
    const reversed = structuredClone(state);
    reversed.corp.rd.reverse();
    expect(compare(reversed).income).toEqual(income);
  },
);

it("after drawing two, pays the quoted credit once and reaches the runner through an actual discard", () => {
  const { state, source } = setup(day, 1, 0, 3, [535, 532, 528]);
  const result = compare(state);
  const op = result.income.cases[0]!;
  expect(op).toMatchObject({ status: "known", net: 1, clicksLeft: 1, gain: 3 });
  expect(
    op.options.find((o) => o.lane === "play_operation")?.price,
  ).toMatchObject({
    status: "expected",
    weight: 42,
    holdRequiresDiscard: 42,
    combinations: 1,
  });
  const drawn = apply(
    state,
    offered(state, "corp", (a) => a.type === "draw_card"),
  );
  const paid = apply(
    drawn,
    offered(
      drawn,
      "corp",
      (a) => a.type === "play_operation" && a.source === source,
    ),
  );
  expect(paid.corp.credits).toBe(1);
  expect(paid.corp.hq).toHaveLength(6);
  const pending = apply(
    paid,
    offered(paid, "corp", (a) => a.type === "end_turn"),
  );
  const choice = pending.pendingChoice!;
  expect(choice.source).toBe("discard_phase");
  const keep = state.corp.hq[0]!;
  const options = choice.options.filter((o) => o.value !== keep);
  expect(options).toHaveLength(5);
  for (const option of options) {
    const reached = apply(
      pending,
      offered(pending, "corp", (a) => a.type === "resolve_choice"),
      { choiceId: choice.choiceId, selectedOptionIds: [option.id] },
    );
    expect(reached.timingPoint).toBe("runner_action.main");
    expect(reached.corp.hq).toContain(keep);
    expect(reached.corp.archives).toContain(option.value);
    expect(validateGameState(reached).ok).toBe(true);
    assertReplay(state, reached);
  }
});

it("does not price an unresolved replacement as freely available income", () => {
  const { state, source } = setup(night, 1, 1, 3, [541]);
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 541, 0, {
    faceup: true,
    rezzed: true,
  });
  expect(validateGameState(state).ok).toBe(true);
  const { income, remainingClicks } = compare(state);
  expect(remainingClicks).toMatchObject({
    status: "open",
    margin: null,
    preference: null,
    change: null,
  });
  expect(income).toMatchObject({
    status: "open",
    margin: null,
    preference: null,
  });
  expect(income.cases[0]).toMatchObject({
    status: "open",
    reason: "pending_resolution",
    gain: null,
  });
  const drawn = apply(
    state,
    offered(state, "corp", (a) => a.type === "draw_card"),
  );
  const pending = apply(
    drawn,
    offered(
      drawn,
      "corp",
      (a) => a.type === "play_operation" && a.source === source,
    ),
  );
  expect(pending.pendingChoice?.presentationKey).toBe(
    "investment_firm_redirect",
  );
  expect(pending.corp.credits).toBe(1);
  assertReplay(state, pending);
});

it("keeps the existing mandatory draw reserve after the initial draw and the extra draws", () => {
  const { state } = setup(day, 1, 1);
  trimRd(state, 5);
  expect(validateGameState(state).ok).toBe(true);
  const { linear, income } = compare(state);
  expect(linear.status).toBe("known");
  expect(income.cashOnly.status).toBe("known");
  expect(income).toMatchObject({
    status: "open",
    margin: null,
    preference: null,
    quoted: 4,
  });
  expect(income.cases[0]).toMatchObject({
    status: "open",
    reason: "operation_draw_horizon",
  });
});
