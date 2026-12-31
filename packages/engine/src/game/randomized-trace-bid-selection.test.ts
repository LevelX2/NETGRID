import {
  ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
  type CardDefinitionId,
  type EngineRandomizedTraceBidSelectionCommand,
  type GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { reorderObjectKeys } from "../test-fixtures/reorder-object-keys.test-support";

import {
  applyRandomizedTraceBidSelection,
  createGame,
  createGameAfterSetup,
  getPlayerView,
  getLegalActions,
  playerRuleQueries,
  quoteRandomizedTraceBidSelection,
  replayGameEvents,
} from "../index";

describe("Engine-randomized Blind Trace bid selection", () => {
  it("revalidates one bound Trace Choice, consumes the authoritative RNG, and replays exactly", () => {
    const initial = blindTraceBidState("trace-bid-replay");
    const snapshot = structuredClone(initial);
    const quoted = quote(initial);

    expect(quoted.ok).toBe(true);
    expect(initial).toEqual(snapshot);
    if (!quoted.ok) return;
    expect(
      playerRuleQueries(initial, "runner").quoteRandomizedTraceBidSelection(
        quoted.quote,
      ),
    ).toMatchObject({ ok: false, error: { code: "ERR_WRONG_SIDE" } });

    const applied = applyRandomizedTraceBidSelection(initial, {
      kind: "engine_randomized_trace_bid_selection",
      quote: quoted.quote,
    });

    expect(applied.ok).toBe(true);
    expect(initial).toEqual(snapshot);
    if (!applied.ok) return;
    expect(applied.state.randomCounter).toBe(initial.randomCounter + 1);
    expect(applied.receipt.randomDraw).toMatchObject({
      counter: initial.randomCounter,
    });
    expect(applied.receipt.selectedCandidate.bid).toBe(
      applied.state.trace?.corpBid,
    );
    expect(applied.receipt.selectedLegalAction.actionId).toBe(
      quoted.quote.actionId,
    );
    expect(applied.event.privatePayload?.corp).toMatchObject({
      action: { kind: "engine_randomized_trace_bid_selection" },
      randomizedTraceBidSelectionReceipt: {
        planStepId: "corp.apply_tag_or_trace",
      },
    });
    expect(JSON.stringify(applied.publicEvents)).not.toContain(
      "rationalTarget",
    );
    expect(JSON.stringify(applied.publicEvents)).not.toContain(
      "candidateFingerprint",
    );

    const reordered = applyRandomizedTraceBidSelection(initial, {
      kind: "engine_randomized_trace_bid_selection",
      quote: reorderObjectKeys(quoted.quote),
    });
    expect(reordered).toEqual(applied);
    const replay = replayGameEvents(initial, [applied.event]);
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(applied.stateHash);
    expect(replay.state.randomDrawRecords.at(-1)).toEqual(
      applied.receipt.randomDraw,
    );
  });

  it("reproduces one bid for the same seed while different seeds can select different plausible bids", () => {
    const first = selectBid("trace-bid-same-seed");
    const second = selectBid("trace-bid-same-seed");

    expect(second).toEqual(first);

    const bids = new Set(
      Array.from(
        { length: 16 },
        (_, index) => selectBid(`trace-bid-seed-${index}`).bid,
      ),
    );
    expect([...bids].every((bid) => bid >= 0 && bid <= 3)).toBe(true);
    expect(bids.size).toBeGreaterThan(1);
  });

  it("selects the same bid for one seed across match ids", () => {
    const first = selectBid("trace-bid-match-independent", "match-left");
    const second = selectBid("trace-bid-match-independent", "match-right");

    expect(second).toEqual(first);
  });

  it("fails closed before randomness for stale or tampered quotes", () => {
    const state = blindTraceBidState("trace-bid-fail-closed");
    const quoted = quote(state);
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;

    const commands: EngineRandomizedTraceBidSelectionCommand[] = [
      {
        kind: "engine_randomized_trace_bid_selection",
        quote: {
          ...quoted.quote,
          candidates: [...quoted.quote.candidates].reverse(),
        },
      },
      {
        kind: "engine_randomized_trace_bid_selection",
        quote: { ...quoted.quote, stateVersion: state.stateVersion - 1 },
      },
      {
        kind: "engine_randomized_trace_bid_selection",
        quote: {
          ...quoted.quote,
          candidates: quoted.quote.candidates.map((candidate, index) =>
            index === 0 ? { ...candidate, bid: 99 } : candidate,
          ),
        },
      },
      {
        kind: "engine_randomized_trace_bid_selection",
        quote: {
          ...quoted.quote,
          assessment: {
            ...quoted.quote.assessment,
            traceId: 2,
          },
        },
      },
    ];

    for (const command of commands) {
      const before = structuredClone(state);
      const result = applyRandomizedTraceBidSelection(state, command);
      expect(result.ok).toBe(false);
      expect(result.state).toEqual(before);
      expect(result.state.randomCounter).toBe(before.randomCounter);
      expect(result.state.randomDrawRecords).toEqual(before.randomDrawRecords);
      expect(state).toEqual(before);
      expect(result.state.aiTurnPlanRandomCounter).toBe(
        before.aiTurnPlanRandomCounter,
      );
      expect(result.state.aiTurnPlanRandomDrawRecords).toEqual(
        before.aiTurnPlanRandomDrawRecords,
      );
    }
  });

  it("revalidates a real Social Engineering SecretGuess using only the AI random domain", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "u46-secret-guess",
        runnerDeck: MECHANIC_SMOKE_DECKS.runAccess.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.runAccess.corp,
          cards: [
            { id: 589, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.runAccess.corp.cards.filter(
              (card) => card.id !== 589,
            ),
          ],
        },
      }),
    );
    state.runner.credits = 5;
    const source = moveRunnerCardToGrip(state, 323);
    putCorpIceOnServer(state, "rd", 589);
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.payload?.cardId === source,
    );
    state = applyChoice(state, "runner", "hide_3");
    const snapshot = structuredClone(state);
    const choice = state.pendingChoice!;
    const action = getLegalActions(state, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const quoted = quoteRandomizedTraceBidSelection(state, {
      schemaVersion: ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
      matchId: state.matchId,
      side: "corp",
      stateVersion: state.stateVersion,
      timingPoint: state.timingPoint,
      actionId: action.actionId,
      choiceId: choice.choiceId,
      planStepId: "corp.resolve_secret_guess",
      assessment: {
        kind: "secret_guess",
        policy: "uniform_access_denial_v1",
        minimumGuess: 2,
        maximumGuess: 4,
      },
      candidates: [2, 3, 4].map((bid) => ({
        optionId: `guess_${bid}`,
        bid,
        weight: 1,
        utility: 1,
      })),
    });
    if (!quoted.ok) throw new Error(quoted.error.message);
    const twin = structuredClone(state);
    twin.secretSpendGuessRunSecret!.hiddenAmount = 2;
    expect(
      playerRuleQueries(twin, "corp").quoteRandomizedTraceBidSelection(
        quoted.quote,
      ),
    ).toStrictEqual(quoted);
    for (const bad of [
      { ...quoted.quote, stateVersion: state.stateVersion - 1 },
      { ...quoted.quote, candidates: [...quoted.quote.candidates].reverse() },
      {
        ...quoted.quote,
        legalAction: { ...quoted.quote.legalAction, costs: [{ credits: 99 }] },
      },
    ]) {
      const rejected = applyRandomizedTraceBidSelection(state, {
        kind: "engine_randomized_trace_bid_selection",
        quote: bad,
      });
      expect(rejected.ok).toBe(false);
      expect(rejected.state).toEqual(snapshot);
      expect(state).toEqual(snapshot);
    }
    const result = applyRandomizedTraceBidSelection(state, {
      kind: "engine_randomized_trace_bid_selection",
      quote: quoted.quote,
    });
    if (!result.ok) throw new Error(result.error.message);
    const keyed = applyRandomizedTraceBidSelection(state, {
      kind: "engine_randomized_trace_bid_selection",
      quote: reorderObjectKeys(quoted.quote),
    });
    expect(keyed).toEqual(result);
    expect(state).toEqual(snapshot);
    expect(result.state.randomCounter).toBe(state.randomCounter);
    expect(result.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    expect(result.state.aiTurnPlanRandomCounter).toBe(
      (state.aiTurnPlanRandomCounter ?? 0) + 1,
    );
    expect(result.receipt.randomDraw).toMatchObject({
      domain: "ai_turn_plan_selection",
    });
    const expectedBid = 2 + Math.floor(result.receipt.randomDraw.value * 3);
    expect(result.receipt.selectedCandidate.bid).toBe(expectedBid);
    const guessCorrect = expectedBid === 3;
    expect(result.state.runner.credits).toBe(guessCorrect ? 1 : 4);
    expect(result.event.publicPayload).toMatchObject({
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
      amounts: {
        secretHiddenAmountRevealed: 3,
        secretGuessAmount: expectedBid,
      },
      targets: { secretSpendGuessRunGuessCorrect: guessCorrect },
    });
    if (guessCorrect) expect(result.state.pendingChoice).toBeUndefined();
    else
      expect(result.state.pendingChoice?.source).toContain(
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
      );
    for (const side of ["runner", "corp"] as const)
      expect(
        JSON.stringify(getPlayerView(result.state, side).publicEvents.at(-1)),
      ).not.toContain("candidateFingerprint");
    const replay = replayGameEvents(state, [result.event]);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(result.stateHash);
  });

  it.each(["missing counter", "missing history", "missing record"] as const)(
    "rejects a secret guess with %s before consuming randomness",
    (corruption) => {
      const initial = blindTraceBidState("secret-guess-invalid-rng");
      const sourceCardId = initial.runner.identity;
      delete initial.trace;
      initial.runner.credits = 4;
      initial.secretSpendGuessRunSecret = { sourceCardId, hiddenAmount: 2 };
      initial.pendingChoice = {
        ...initial.pendingChoice!,
        source: `hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess:${sourceCardId}:${initial.stateVersion}`,
        options: [2, 3, 4].map((bid) => ({
          id: `guess_${bid}`,
          label: String(bid),
          value: bid,
        })),
      };
      const action = getLegalActions(initial, "corp").find(
        (candidate) => candidate.type === "resolve_choice",
      );
      expect(action).toBeDefined();
      const quoted = quoteRandomizedTraceBidSelection(initial, {
        schemaVersion: ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
        matchId: initial.matchId,
        side: "corp",
        stateVersion: initial.stateVersion,
        timingPoint: initial.timingPoint,
        actionId: action!.actionId,
        choiceId: initial.pendingChoice.choiceId,
        planStepId: "corp.resolve_secret_guess",
        assessment: {
          kind: "secret_guess",
          policy: "uniform_access_denial_v1",
          minimumGuess: 2,
          maximumGuess: 4,
        },
        candidates: [2, 3, 4].map((bid) => ({
          optionId: `guess_${bid}`,
          bid,
          weight: 1,
          utility: 1,
        })),
      });
      expect(quoted.ok).toBe(true);
      if (!quoted.ok) return;

      const twin = structuredClone(initial);
      twin.secretSpendGuessRunSecret!.hiddenAmount = 3;
      const query = (state: GameState) =>
        playerRuleQueries(state, "corp").quoteRandomizedTraceBidSelection(quoted.quote);
      expect(query(initial)).toStrictEqual(quoted);
      expect(query(twin)).toStrictEqual(quoted);

      const corrupted = structuredClone(initial);
      if (corruption === "missing counter")
        delete corrupted.aiTurnPlanRandomCounter;
      else if (corruption === "missing history")
        delete corrupted.aiTurnPlanRandomDrawRecords;
      else {
        corrupted.aiTurnPlanRandomCounter = 1;
        corrupted.aiTurnPlanRandomDrawRecords = new Array(1);
      }
      const before = structuredClone(corrupted);
      const applied = applyRandomizedTraceBidSelection(corrupted, {
        kind: "engine_randomized_trace_bid_selection",
        quote: quoted.quote,
      });

      expect(applied.ok).toBe(false);
      if (!applied.ok) expect(applied.error.code).toBe("ERR_INVALID_TARGET");
      expect(applied.state).toBe(corrupted);
      expect(corrupted).toEqual(before);
    },
  );
});

function selectBid(
  seed: string,
  matchId = "local-demo-match",
): { bid: number; draw: number } {
  const state = blindTraceBidState(seed, matchId);
  const quoted = quote(state);
  if (!quoted.ok) throw new Error(quoted.error.message);
  const applied = applyRandomizedTraceBidSelection(state, {
    kind: "engine_randomized_trace_bid_selection",
    quote: quoted.quote,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  return {
    bid: applied.receipt.selectedCandidate.bid,
    draw: applied.receipt.randomDraw.value,
  };
}

function quote(state: GameState) {
  const action = getLegalActions(state, "corp").find(
    (candidate) => candidate.type === "resolve_choice",
  );
  if (!action || !state.pendingChoice || !state.trace) {
    throw new Error("Bound Corp Trace Choice missing.");
  }
  return quoteRandomizedTraceBidSelection(state, {
    schemaVersion: ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
    matchId: state.matchId,
    side: "corp",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    actionId: action.actionId,
    choiceId: state.pendingChoice.choiceId,
    planStepId: "corp.apply_tag_or_trace",
    assessment: {
      traceId: state.trace.traceId,
      traceRulesProfile: "classic_blind",
      printedTrace: 3,
      effectiveTraceLimit: 3,
      currentLink: 0,
      visibleOpponentBidCapacity: 5,
      rationalTarget: 1,
      rationalRange: [0, 3],
      stakes: "low",
      behavioralBias: "polarized",
      reserveTarget: 2,
      outcomeValue: 3,
    },
    candidates: [
      { optionId: "bid_0", bid: 0, weight: 3, utility: 0.4 },
      { optionId: "bid_1", bid: 1, weight: 5, utility: 1.2 },
      { optionId: "bid_2", bid: 2, weight: 2, utility: 0.8 },
      { optionId: "bid_3", bid: 3, weight: 3, utility: 0.2 },
    ],
  });
}

function blindTraceBidState(
  seed: string,
  matchId = "local-demo-match",
): GameState {
  const state = createGame({
    matchId,
    seed,
    setupMode: "completed",
    traceRulesProfile: "classic_blind",
  });
  const sourceCardInstanceId = state.corp.identity;
  const sourceDefinitionId = state.cardInstances[sourceCardInstanceId]
    ?.definitionId as CardDefinitionId | undefined;
  if (!sourceDefinitionId) throw new Error("Corp identity source missing.");
  state.corp.credits = 5;
  state.activeSide = "corp";
  state.trace = {
    traceId: 1,
    sourceCardInstanceId,
    sourceDefinitionId,
    traceRulesProfile: "classic_blind",
    traceLimit: 3,
    effectiveTraceLimit: 3,
    corpBidMax: 3,
    status: "corp_bid",
    bidsRevealed: false,
    successEffect: { type: "add_tag", amount: 1 },
  };
  state.pendingChoice = {
    choiceId: `1.corp.bid.${state.stateVersion}`,
    side: "corp",
    source: "trace:1",
    prompt: "Verdecktes Korp-Gebot wählen",
    kind: "bid_amount",
    options: Array.from({ length: 4 }, (_, bid) => ({
      id: `bid_${bid}`,
      label: `${bid} Credits`,
      publicLabel: "Gebot festlegen",
      value: bid,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility: "hidden_info_barrier",
  };
  return state;
}
