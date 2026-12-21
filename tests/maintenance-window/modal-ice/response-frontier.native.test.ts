import { afterEach, describe, expect, it, vi } from "vitest";
import { useAvoidanceDrawFixture } from "../repair-reactive-group/avoidance-draw-fixture";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { projectPrintedSubroutineModeCost } from "../../../packages/engine/src/game/run/printed-subroutine-mode-cost";
import { projectPrintedTraceResponseBranches } from "../../../packages/engine/src/game/trace/visible-printed-trace-response-frontier";
import {
  apply,
  choose,
  chooseValue,
  encounter,
  offer,
  openModes,
} from "./fixture";

/** Real installed card and real encounter; no overwritten definition, fabricated
 * LegalAction or preselected AI decision. */
function encounterWithCard(card: number, cash: number, extraCard?: number) {
  const cards = [card, ...(extraCard ? [extraCard] : [])];
  let state = createGameAfterSetup({
    seed: "public-trace-frontier-" + card,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== 658),
        { id: 658, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          (c) => !cards.includes(c.id),
        ),
        ...cards.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  const source = putCorpIceOnServer(state, "rd", 658);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const installed: string[] = [];
  for (const id of cards) {
    const sourceId = moveRunnerCardToGrip(state, id);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === sourceId),
    );
    installed.push(sourceId);
  }
  state.runner.credits = cash;
  state.corp.credits = 20;
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  return {
    state: enterEncounterFromMovementWindow(state),
    source,
    installed: installed[0]!,
    extraInstalled: installed[1],
  };
}

function project(
  f: { state: GameState; source: string },
  bids: number[] = [0],
) {
  const state = openModes(f.state);
  const mode =
    state.pendingChoice!.printedSubroutineResolution!.originalSubroutine.modes!.find(
      (m) => m.id === "maintenance",
    )!;
  const paidMode = projectPrintedSubroutineModeCost(state, f.source, mode);
  const before = hashState(paidMode);
  const projected = projectPrintedTraceResponseBranches(paidMode, {
    sourceId: f.source,
    subroutine: mode.subroutine,
    bids,
  });
  expect(hashState(paidMode)).toBe(before);
  expect(
    projectPrintedTraceResponseBranches(paidMode, {
      sourceId: f.source,
      subroutine: mode.subroutine,
      bids,
    }).quote,
  ).toEqual(projected.quote);
  return { state, paidMode, ...projected };
}
function rows(f: ReturnType<typeof project>, bid = 0) {
  expect(f.quote.complete).toBe(true);
  return f.quote.bids.find((b) => b.bid === bid)!.responses;
}
function replay(initial: GameState, final: GameState) {
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(final));
}

it("quotes accepting success versus an actual four-credit defeat and replays the accepted trace", () => {
  const f = project(encounter(658, 6), [0, 3, 0]);
  expect(f.quote.bids.map((b) => b.bid)).toEqual([0, 3]);
  expect(rows(f)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "zero_payment",
        outcome: "success",
        runnerGeneralCreditsSpent: 0,
        runnerRestrictedCreditsSpent: 0,
        runnerCreditsLost: 2,
        tagsBeforePrevention: 1,
        tagsAdded: 1,
        remainingRunnerGeneralCredits: 4,
      }),
      expect.objectContaining({
        kind: "pay_link",
        outcome: "failure",
        runnerGeneralCreditsSpent: 4,
        runnerRestrictedCreditsSpent: 0,
        runnerCreditsLost: 0,
        tagsAdded: 0,
        remainingRunnerGeneralCredits: 2,
      }),
    ]),
  );
  let state = choose(f.state, "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(4);
  expect(state.corp.credits).toBe(f.paidMode.corp.credits);
  replay(f.state, state);
});

it.each([
  ["modern_open", "success"],
  ["classic_blind", "failure"],
  ["classic_blind_corp_ties", "success"],
] as const)(
  "uses the real %s base and tie rule for zero payment",
  (profile, outcome) => {
    const f = project(encounter(658, 8, { traceRulesProfile: profile }));
    expect(rows(f).find((r) => r.kind === "zero_payment")).toMatchObject({
      outcome,
      runnerGeneralCreditsSpent: 0,
      tagsAdded: outcome === "success" ? 1 : 0,
      runnerCreditsLost: outcome === "success" ? 2 : 0,
    });
    if (profile !== "modern_open") expect(rows(f)).toHaveLength(1);
  },
);

it("does not invent generic Link purchases in Classic even with abundant cash", () => {
  const f = project(
    encounter(658, 30, { traceRulesProfile: "classic_blind" }),
    [0, 1],
  );
  expect(rows(f, 1)).toHaveLength(1);
  expect(rows(f, 1)[0]).toMatchObject({
    kind: "zero_payment",
    outcome: "success",
  });
});

it("consumes visible Phantom before either payment, even for a planned positive Corp bid", () => {
  const native = encounter(658, 6, { transmitter: true, crash: true });
  const f = project(native, [0, 2]);
  const response = rows(f, 2).find((r) => r.kind === "trace_start_failure")!;
  expect(response).toMatchObject({
    outcome: "failure",
    corpGeneralCreditsSpent: 0,
    runnerGeneralCreditsSpent: 0,
    runnerRestrictedCreditsSpent: 0,
    tagsAdded: 0,
    runnerCreditsLost: 0,
    consumedPublicSourceIds: [native.installed["644"]],
    remainingCorpGeneralCredits: f.paidMode.corp.credits,
  });
  let state = choose(f.state, "maintenance");
  state = choose(
    state,
    state.pendingChoice!.options.find((o) =>
      o.id.startsWith("trace_start_failure_"),
    )!.id,
  );
  expect(state.trace).toBeUndefined();
  expect(state.runner.tags).toBe(0);
  expect(state.corp.credits).toBe(response.remainingCorpGeneralCredits);
  expect(state.runner.heap).toContain(native.installed["644"]);
  replay(f.state, state);
});

it("quotes the real public tag-avoidance source consumption without cancelling credit loss", () => {
  const native = encounter(658, 5, { support: 373 });
  const f = project(native);
  expect(rows(f)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "zero_payment",
        outcome: "success",
        tagsAdded: 1,
        runnerCreditsLost: 2,
      }),
      expect.objectContaining({
        kind: "prevent_tag",
        outcome: "success",
        tagsBeforePrevention: 1,
        tagsAdded: 0,
        consumedPublicSourceIds: [native.installed["373"]],
        runnerCreditsLost: 2,
        runnerGeneralCreditsSpent: 0,
        remainingRunnerGeneralCredits: 3,
      }),
    ]),
  );
});

it("pays ordinary tag prevention before the bounded mandatory cash loss", () => {
  const f = project(encounterWithCard(347, 5));
  const response = rows(f).find((r) => r.kind === "prevent_tag")!;
  expect(response).toMatchObject({
    outcome: "success",
    runnerGeneralCreditsSpent: 3,
    runnerRestrictedCreditsSpent: 0,
    runnerCreditsLost: 2,
    tagsBeforePrevention: 1,
    tagsAdded: 0,
    remainingRunnerGeneralCredits: 0,
  });
  let state = choose(f.state, "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  const prevention = state.pendingChoice!.options.find((o) =>
    o.id.includes("card_implementation_avoid_tag_"),
  );
  expect(prevention).toBeDefined();
  state = choose(state, prevention!.id);
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(response.remainingRunnerGeneralCredits);
  replay(f.state, state);
});

it.each([0, 1, 2, 3])(
  "retains the native single-source payment choice spending %s hosted credits",
  (hostedSpent) => {
    const native = encounterWithCard(348, 4),
      f = project(native);
    const payments = rows(f).filter((r) => r.kind === "pay_link");
    // Four general credits and exactly three hosted credits yield four legal
    // allocations for this fixed four-credit bid, even with only one source.
    expect(payments).toHaveLength(4);
    const response = payments.find(
      (row) => row.runnerRestrictedCreditsSpent === hostedSpent,
    );
    expect(response).toMatchObject({
      runnerGeneralCreditsSpent: 4 - hostedSpent,
      runnerRestrictedCreditsSpent: hostedSpent,
      remainingTraceCreditSources: [
        {
          sourceCardInstanceId: native.installed,
          counter: "bit",
          amount: 3 - hostedSpent,
        },
      ],
    });
    let state = choose(f.state, "maintenance");
    state = chooseValue(state, 0);
    state = chooseValue(state, 4);
    expect(
      state.trace?.runnerBidPaymentSelection?.sourceCardInstanceIds,
    ).toEqual([native.installed]);
    state = chooseValue(state, hostedSpent);
    expect(state.trace).toBeUndefined();
    expect(state.runner.credits).toBe(response!.remainingRunnerGeneralCredits);
    expect(state.cardInstances[native.installed]!.counters?.bit ?? 0).toBe(
      3 - hostedSpent,
    );
    replay(f.state, state);
  },
);

it("retains every selectable two-source allocation and its exact remaining counters", () => {
  const native = encounterWithCard(348, 4, 376),
    f = project(native);
  const payments = rows(f).filter((r) => r.kind === "pay_link");
  expect(payments).toHaveLength(8);
  expect(new Set(payments.map((r) => r.responseId)).size).toBe(8);
  for (const response of payments) {
    expect(response.remainingRunnerGeneralCredits).toBe(
      4 - response.runnerGeneralCreditsSpent,
    );
    expect(
      response.runnerGeneralCreditsSpent +
        response.runnerRestrictedCreditsSpent,
    ).toBe(4);
    expect(
      response.remainingTraceCreditSources.reduce(
        (sum, s) => sum + s.amount,
        0,
      ),
    ).toBe(4 - response.runnerRestrictedCreditsSpent);
    const branch = f.branches.find(
      (b) => b.responseId === response.responseId,
    )!;
    for (const source of response.remainingTraceCreditSources) {
      expect(source.counter).toBe("bit");
      expect(
        branch.state.cardInstances[source.sourceCardInstanceId]!.counters
          ?.bit ?? 0,
      ).toBe(source.amount);
    }
  }
  const response = payments.find(
    (r) =>
      r.remainingTraceCreditSources.some(
        (s) => s.sourceCardInstanceId === native.installed && s.amount === 0,
      ) &&
      r.remainingTraceCreditSources.some(
        (s) =>
          s.sourceCardInstanceId === native.extraInstalled && s.amount === 1,
      ),
  )!;
  let state = choose(f.state, "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 4);
  const sources = [
    ...state.trace!.runnerBidPaymentSelection!.sourceCardInstanceIds,
  ];
  for (const source of sources)
    state = chooseValue(state, source === native.installed ? 3 : 0);
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(response.remainingRunnerGeneralCredits);
  expect(state.cardInstances[native.installed]!.counters?.bit ?? 0).toBe(0);
  replay(f.state, state);
});

it("receives automatic mode income exactly once before the same projected bid", () => {
  const native = encounter(658, 6, { scoredMaintenanceRewards: 1 });
  native.state.corp.credits = 1;
  const f = project(native, [0, 3]);
  expect(f.paidMode.corp.credits).toBe(3);
  expect(rows(f, 0).every((r) => r.remainingCorpGeneralCredits === 3)).toBe(
    true,
  );
  expect(rows(f, 3).every((r) => r.remainingCorpGeneralCredits === 0)).toBe(
    true,
  );
  let state = choose(f.state, "maintenance");
  expect(state.corp.credits).toBe(3);
  state = chooseValue(state, 3);
  state = chooseValue(state, 0);
  expect(state.corp.credits).toBe(0);
  replay(f.state, state);
});

it("does not spend Cloak's breaker-only bits as trace or tag-prevention cash", () => {
  const f = project(encounter(658, 1, { support: 223 }));
  expect(rows(f)).toHaveLength(1);
  expect(rows(f)[0]).toMatchObject({
    kind: "zero_payment",
    runnerRestrictedCreditsSpent: 0,
    runnerCreditsLost: 1,
    remainingRunnerGeneralCredits: 0,
  });
});

it("keeps current run-only money separate from the real general-only tag-prevention payment", () => {
  const native = encounterWithCard(347, 0);
  // Controlled current budget: these pools finance run costs, never general
  // Trace/prevention costs. The actual choice owner must preserve them too.
  native.state.corp.badPublicity = 2;
  native.state.run!.badPublicityCredits = 2;
  const f = project(native);
  expect(rows(f)).toHaveLength(1);
  expect(rows(f)[0]).toMatchObject({
    kind: "zero_payment",
    tagsBeforePrevention: 1,
    tagsAdded: 1,
    runnerGeneralCreditsSpent: 0,
    runnerRestrictedCreditsSpent: 0,
    runnerCreditsLost: 0,
    remainingRunnerGeneralCredits: 0,
  });
  expect(f.branches[0]!.state.run!.badPublicityCredits).toBe(2);
  let state = choose(f.state, "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  expect(
    state.pendingChoice?.options.some((option) =>
      option.id.includes("card_implementation_avoid_tag_"),
    ),
  ).not.toBe(true);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(0);
  expect(state.run!.badPublicityCredits).toBe(2);
  replay(f.state, state);
});

it("keeps concealed support visibly unknown", () => {
  const hidden = encounter(658, 6, { support: 210 }),
    a = project(hidden);
  expect(a.quote).toMatchObject({
    complete: false,
    unknownReason: "hidden_runner_support",
    bids: [],
  });
  expect(JSON.stringify(a.quote)).not.toContain(hidden.installed["210"]);
  expect(a.branches).toEqual([]);
});

describe("generic tag avoidance with a draw continuation", () => {
  afterEach(() => vi.restoreAllMocks());
  it("does not price an unmodeled private draw as a public trace response", () => {
    const native = encounterWithCard(373, 6);
    useAvoidanceDrawFixture();
    const b = project(native);
    expect(b.quote).toMatchObject({
      complete: false,
      unknownReason: "unmodeled_tag_prevention",
      bids: [],
    });
    expect(b.branches).toEqual([]);
  });
});

it("distinguishes actual tag receipt from optional later removal", () => {
  const f = project(encounterWithCard(678, 6));
  expect(rows(f).find((row) => row.kind === "zero_payment")).toMatchObject({
    tagsBeforePrevention: 1,
    tagsAdded: 1,
    runnerCreditsLost: 2,
  });
  let state = choose(f.state, "maintenance");
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  expect(state.runner.tags).toBe(1);
  expect(state.pendingChoice?.source).toBe(
    "runner.post_tag_receipt_remove_one",
  );
  state = choose(state, "remove_1");
  expect(state.runner.tags).toBe(0);
  expect(state.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
  replay(f.state, state);
});
