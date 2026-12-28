import { expect, it } from "vitest";
import { cardSpec as rack } from "../../../packages/cards/src/specs/maintenance-window/mw_c16_reserve-substation.card-spec";
import {
  DEMO_DECKS,
  type CorpPrintedModeFollowupQuote,
  type GameState,
} from "../../../packages/shared/src/index";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  putCorpIceCopyOnServer,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { spendCardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { projectPrintedFollowupRezPayment } from "../../../packages/engine/src/game/view/printed-followup-rez-payment";
import {
  apply,
  choose,
  chooseValue,
  encounter,
  offer,
  openModes,
} from "./fixture";

function fact(state: GameState, mode: "normal" | "maintenance") {
  const quote = getPlayerView(state, "corp").pendingChoice!.options.find(
    (option) => option.id === mode,
  )!.subroutineModeQuote!.outcomeQuote!;
  expect(quote.corpFollowupQuote?.status).toBe("known");
  return quote.corpFollowupQuote as Extract<
    CorpPrintedModeFollowupQuote,
    { status: "known" }
  >;
}

function fixture(credits = 2, rewards: 0 | 1 | 2 = 0) {
  const f = encounter(658, credits, {
    innerIce: 659,
    innerRezzed: false,
    startupReserve: true,
    scoredMaintenanceRewards: rewards,
    traceRulesProfile: "modern_open",
  });
  f.state.corp.credits = 0;
  return f;
}

it("keeps both funded Iris modes as actor-only alternatives with one shared reserve ledger", () => {
  const f = fixture();
  const state = openModes(f.state),
    before = hashState(state);
  const normal = fact(state, "normal"),
    overload = fact(state, "maintenance");
  expect(normal).toMatchObject({
    stateVersion: state.stateVersion,
    choiceId: state.pendingChoice!.choiceId,
    optionId: "normal",
    runId: state.run!.runId,
    sourceCardInstanceId: f.source,
    sourceDefinitionId: 658,
    serverId: "rd",
    iceOrder: [f.innerSource],
  });
  for (const quote of [normal, overload]) {
    const funded = quote.routes.filter(
      (route) => route.encounters.length === 1,
    );
    expect(
      new Set(funded.map((route) => route.encounters[0]!.mode!.id)),
    ).toEqual(new Set(["normal", "maintenance"]));
    expect(quote.routes.some((route) => route.encounters.length === 0)).toBe(
      true,
    );
    for (const route of funded) {
      expect(route.condition).toMatchObject({
        runnerContinues: true,
        unbrokenSubroutines: true,
      });
      expect(route.regularCreditsAfterRoute).toBe(0);
      expect(route.reserveClaims).toEqual([
        { sourceCardInstanceId: f.reserveSources[0], amount: 2 },
      ]);
      expect(route.remainingRestrictedSources).toMatchObject([
        { sourceCardInstanceId: f.reserveSources[0], available: 2 },
      ]);
      const iris = route.encounters[0]!;
      expect(iris).toMatchObject({
        instanceId: f.innerSource,
        definitionId: 659,
        rez: "conditional_rez",
        rezPayment: { totalCreditCost: 2, regularCredits: 0 },
      });
      expect(iris.effectiveRunQuote.subroutines[0]!.type).toBe("choose_mode");
      expect(iris.effectiveRunQuote.subroutines[0]!.modes).toHaveLength(2);
      expect(iris.mode!.subroutineIndex).toBe(0);
      expect(iris.mode!.subroutine.amount).toBe(
        iris.mode!.id === "normal" ? 1 : 4,
      );
      expect(
        route.sourcesAfter.find((source) => source.instanceId === f.source)!
          .maintenance,
      ).toBe(quote.optionId === "maintenance");
      expect(
        route.sourcesAfter.find(
          (source) => source.instanceId === f.innerSource,
        )!.maintenance,
      ).toBe(iris.mode!.id === "maintenance");
    }
  }
  expect(state.cardInstances[f.reserveSources[0]!]!.counters?.bit).toBe(4);
  expect(hashState(state)).toBe(before);
});

it.each([
  ["normal", "maintenance", 1, 0],
  ["maintenance", "normal", 0, 1],
] as const)(
  "replays native %s Argus to %s Iris through the quoted payment and final source states",
  (first, second, runnerCredits, tags) => {
    const f = fixture(),
      before = openModes(f.state);
    const quote = fact(before, first);
    const route = quote.routes.find(
      (candidate) =>
        candidate.encounters[0]?.mode?.id === second &&
        (first === "normal" ||
          candidate.condition.traceResponseId?.includes("zero") === true),
    );
    // A zero-payment success branch is independently present in the public frontier.
    const responses = getPlayerView(before, "corp").pendingChoice!.options.find(
      (option) => option.id === "maintenance",
    )!
      .subroutineModeQuote!.outcomeQuote!.trace!.publicResponseFrontier!;
    expect(responses.complete).toBe(true);
    if (!responses.complete)
      throw Error("Missing complete native trace frontier");
    const zero = responses.bids
      .find((bid) => bid.bid === 0)!
      .responses.find(
        (response) =>
          response.kind === "zero_payment" && response.outcome === "success",
      )!;
    const selected =
      first === "normal"
        ? route
        : quote.routes.find(
            (candidate) =>
              candidate.encounters[0]?.mode?.id === second &&
              candidate.condition.traceResponseId === zero.responseId,
          );
    expect(selected).toBeDefined();
    let state = choose(before, first);
    if (state.trace) {
      state = chooseValue(state, 0);
      state = chooseValue(state, 0);
    }
    for (let count = 0; state.run && count < 20; count++) {
      if (state.pendingChoice?.source === "printed_subroutine.mode") {
        expect(state.pendingChoice.sourceCardInstanceId).toBe(f.innerSource);
        state = choose(state, second);
      } else if (state.pendingChoice?.source === "printed_subroutine.payment") {
        expect(
          state.pendingChoice.options.find((option) => option.id === "pay")!
            .selectable,
        ).toBe(false);
        state = choose(state, "end_run");
      } else {
        const rez = getLegalActions(state, "corp").find(
          (action) =>
            action.type === "rez_ice" && action.source === f.innerSource,
        );
        if (rez) state = apply(state, rez);
        else {
          const continuations = ["corp", "runner"]
            .flatMap((side) =>
              getLegalActions(state, side as "corp" | "runner"),
            )
            .filter((action) => action.type === "continue_run");
          expect(continuations).toHaveLength(1);
          state = apply(state, continuations[0]!);
        }
      }
    }
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(runnerCredits);
    expect(state.runner.tags).toBe(tags);
    expect(state.corp.credits).toBe(selected!.regularCreditsAfterRoute);
    expect(state.cardInstances[f.reserveSources[0]!]!.counters?.bit).toBe(2);
    for (const source of selected!.sourcesAfter) {
      expect(state.cardInstances[source.instanceId]!.maintenance === true).toBe(
        source.maintenance,
      );
      expect(state.cardInstances[source.instanceId]!.rezzed === true).toBe(
        source.rezzed,
      );
    }
    expect(selected!.maintenanceSources).toEqual([
      {
        instanceId: first === "maintenance" ? f.source : f.innerSource,
        repairCost: { actions: 1, credits: 2 },
      },
    ]);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(hashState(replay.state)).toBe(hashState(state));
    expect(state.randomCounter).toBe(before.randomCounter);
    expect(state.randomDrawRecords).toEqual(before.randomDrawRecords);
  },
);

it("does not turn an unaffordable unrezzed layer into active ICE", () => {
  const f = encounter(658, 2, { innerIce: 659, innerRezzed: false });
  f.state.corp.credits = 0;
  const state = openModes(f.state),
    quote = fact(state, "normal");
  expect(quote.routes).toHaveLength(1);
  expect(quote.routes[0]!.encounters).toEqual([]);
  expect(
    quote.routes[0]!.sourcesAfter.find(
      (source) => source.instanceId === f.innerSource,
    ),
  ).toMatchObject({ rezzed: false, maintenance: false });
});

it("never spends the same finite reserve twice across several conditional rezzes", () => {
  const f = fixture(12),
    server = f.state.corp.servers.find((candidate) => candidate.id === "rd")!;
  const extras = [putCorpIceCopyOnServer(f.state, "rd", 659)];
  for (const id of extras) {
    f.state.cardInstances[id]!.rezzed = false;
    f.state.cardInstances[id]!.faceup = false;
  }
  server.ice = [f.innerSource!, ...extras, f.source];
  f.state.run!.position = {
    kind: "ice",
    serverId: "rd",
    iceIndex: server.ice.indexOf(f.source),
  };
  const quote = fact(openModes(f.state), "normal");
  expect(quote.routes.some((route) => route.encounters.length === 2)).toBe(
    true,
  );
  expect(quote.routes.every((route) => route.encounters.length <= 2)).toBe(
    true,
  );
  for (const route of quote.routes.filter(
    (candidate) => candidate.encounters.length === 2,
  )) {
    expect(route.reserveClaims).toEqual([
      { sourceCardInstanceId: f.reserveSources[0], amount: 4 },
    ]);
    expect(route.remainingRestrictedSources).toEqual([]);
    expect(route.regularCreditsAfterRoute).toBe(0);
  }
  // An explicitly tighter current budget cannot fund both two-credit rezzes.
  spendCardCounter(f.state, f.reserveSources[0]!, "bit", 1);
  const tight = fact(openModes(f.state), "normal");
  expect(tight.routes.some((route) => route.encounters.length === 1)).toBe(
    true,
  );
  expect(tight.routes.every((route) => route.encounters.length <= 1)).toBe(
    true,
  );
});

it("credits the real maintenance reward only once across following mode costs", () => {
  const f = fixture(12, 2),
    server = f.state.corp.servers.find((candidate) => candidate.id === "rd")!;
  const extra = putCorpIceCopyOnServer(f.state, "rd", 659);
  f.state.cardInstances[extra]!.rezzed = false;
  f.state.cardInstances[extra]!.faceup = false;
  server.ice = [f.innerSource!, extra, f.source];
  f.state.run!.position = {
    kind: "ice",
    serverId: "rd",
    iceIndex: server.ice.indexOf(f.source),
  };
  const quote = fact(openModes(f.state), "normal");
  const route = quote.routes.find(
    (candidate) =>
      candidate.encounters.length === 2 &&
      candidate.encounters.every((ice) => ice.mode?.id === "maintenance"),
  );
  expect(route).toBeDefined();
  expect(route!.regularCreditsAfterRoute).toBe(4);
  expect(route!.reserveClaims).toEqual([
    { sourceCardInstanceId: f.reserveSources[0], amount: 4 },
  ]);
  expect(
    route!.maintenanceSources.map((source) => source.instanceId).sort(),
  ).toEqual([f.innerSource!, extra].sort());
});

it("keeps private future identities out of raw choices, opponent views, offers and public events", () => {
  const f = fixture(),
    state = openModes(f.state),
    before = hashState(state);
  const view = getPlayerView(state, "corp");
  expect(
    view.pendingChoice!.options[0]!.subroutineModeQuote!.outcomeQuote!
      .corpFollowupQuote?.status,
  ).toBe("known");
  expect(JSON.stringify(state.pendingChoice)).not.toContain(
    "corpFollowupQuote",
  );
  expect(JSON.stringify(state.pendingChoice)).not.toContain(f.innerSource!);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "corpFollowupQuote",
  );
  expect(
    JSON.stringify(state.eventLog.map((event) => event.publicPayload)),
  ).not.toContain("corpFollowupQuote");
  const owned = fact(state, "normal");
  owned.routes[0]!.sourcesBefore[0]!.maintenance = true;
  expect(hashState(state)).toBe(before);
});

it("keeps unknown future modes and hidden Runner support explicit", () => {
  const f = encounter(658, 2, { innerIce: 658, innerRezzed: false });
  const state = openModes(f.state);
  expect(
    getPlayerView(state, "corp").pendingChoice!.options[0]!.subroutineModeQuote!
      .outcomeQuote!.corpFollowupQuote,
  ).toMatchObject({
    status: "unknown",
    reason: "following_mode_projection_unavailable",
  });
  const hidden = encounter(658, 2, {
    innerIce: 659,
    innerRezzed: false,
    breaker: 629,
  });
  hidden.state.cardInstances[hidden.installed["629"]!]!.faceup = false;
  const hiddenMode = openModes(hidden.state);
  for (const option of getPlayerView(hiddenMode, "corp").pendingChoice!.options)
    expect(
      option.subroutineModeQuote!.outcomeQuote!.corpFollowupQuote,
    ).toMatchObject({ status: "unknown", reason: "hidden_runner_support" });
});

it("matches native optional reserve, cash, Chaos consumption and empty-source trash without double payment", () => {
  let state = createGameAfterSetup({
    seed: "printed-followup-optional-payment",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (card) => ![657, 659].includes(card.id),
        ),
        { id: 657, quantity: 1 },
        { id: 659, quantity: 1 },
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 20;
  const reserve = moveCorpCardToHq(state, 657);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (action) =>
        action.source === reserve && action.payload?.serverId === "new_remote",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_card", (action) => action.source === reserve),
  );
  const loaded = rack.engine.lifecycle.on_rez[0]!.amount;
  expect(state.cardInstances[reserve]!.counters?.bit).toBe(loaded);
  const iris = putCorpIceOnServer(state, "rd", 659);
  state = toRunnerTurnFromCorpMain(state);
  // Controlled current budget: two remaining finite credits and four cash.
  // Loading, actual optional payment and exhaustion still use Engine actions.
  spendCardCounter(state, reserve, "bit", loaded - 2);
  state.corp.credits = 4;
  state.purgeableRunnerVirusCounters = { corp: { chaos: 4 } };
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  const before = structuredClone(state),
    hash = hashState(state);
  const projection = projectPrintedFollowupRezPayment(state, iris);
  expect(projection.status).toBe("known");
  if (projection.status !== "known") throw Error(projection.reason);
  expect(
    projection.branches
      .map((branch) => branch.payment.regularCredits)
      .sort((a, b) => a - b),
  ).toEqual([2, 3, 4]);
  const projected = projection.branches.find(
    (branch) => branch.payment.regularCredits === 2,
  )!;
  expect(projected.payment).toEqual({
    totalCreditCost: 4,
    regularCredits: 2,
    restrictedPayments: [{ sourceCardInstanceId: reserve, amount: 2 }],
  });
  expect(projected.state.corp.archives).toContain(reserve);
  expect(projected.state.cardInstances[reserve]!.counters).toBeUndefined();
  expect(projected.state.purgeableRunnerVirusCounters).toBeUndefined();
  expect(hashState(state)).toBe(hash);
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (action) => action.source === iris),
  );
  const paymentChoice = state.pendingChoice!;
  expect(paymentChoice.source).toBe("corp.ice_rez_payment");
  const option = paymentChoice.options.find(
    (candidate) =>
      candidate.metadata?.corpIceRezPaymentSource?.sourceCardInstanceId ===
      reserve,
  )!;
  state = apply(state, offer(state, "corp", "resolve_choice"), {
    choiceId: paymentChoice.choiceId,
    selectedOptionIds: [option.id],
    selectedOptionAmounts: [2],
  });
  expect(state.corp.credits).toBe(projected.state.corp.credits);
  expect(state.corp.archives).toContain(reserve);
  expect(state.cardInstances[reserve]).toEqual(
    projected.state.cardInstances[reserve],
  );
  expect(state.purgeableRunnerVirusCounters).toEqual(
    projected.state.purgeableRunnerVirusCounters,
  );
  expect(state.runnerTurnFlags?.corpRezzedIceThisTurn).toBe(
    projected.state.runnerTurnFlags?.corpRezzedIceThisTurn,
  );
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(hashState(replay.state)).toBe(hashState(state));
});
