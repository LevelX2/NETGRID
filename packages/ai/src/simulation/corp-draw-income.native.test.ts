import {
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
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
) {
  const started = createGameAfterSetup({
    seed: "corp-native-drawn-income",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agenda, quantity: 1 },
        { id: operation, quantity: copies },
        { id: other, quantity: 8 - copies },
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
function compare(state: GameState) {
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
  const result = compareDrawWindows(
    {
      input,
      agenda: state.corp.hq[0]!,
      target: "new_remote",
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
    const { linear, income } = compare(state);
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
  const { income } = compare(state);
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
