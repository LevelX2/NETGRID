import { describe, expect, it } from "vitest";
import type { GameState, RunnerDamageFundingResponse } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
} from "../../index";
import {
  fixture,
  play,
  prevent,
} from "../../../../../tests/maintenance-window/paid-stress-test/fixture";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { visibleRunnerSelfDamageEconomyQuote } from "./runner-self-damage-economy-quote";

function actualResponse(
  state: GameState,
  response: RunnerDamageFundingResponse,
) {
  const option = state.pendingChoice?.options.find(({ id, metadata }) =>
    response.sourceCardInstanceId === undefined
      ? id === "pass"
      : metadata?.optionKind === "prevent_damage" &&
        metadata.sourceCardInstanceId === response.sourceCardInstanceId &&
        metadata.amount === response.amount,
  );
  expect(option).toBeDefined();
  return applyChoice(state, "runner", option!.id);
}

// Native actions on an explicitly synthetic starting fixture. The projected
// quote is never submitted; each choice is rebound through its current offer.
function control(state: GameState, source: string, incomplete = false) {
  const initial = structuredClone(state);
  const offers = getLegalActions(state, "runner");
  const offer = offers.find(
    (a) => a.type === "play_event" && a.source === source,
  )!;
  const originalOffer = structuredClone(offer);
  const quote = visibleRunnerSelfDamageEconomyQuote(
    state,
    offer,
    getLegalActions,
  )!;
  expect(quote).toEqual(offer.runnerSelfDamageEconomyQuote);
  expect(
    visibleRunnerSelfDamageEconomyQuote(state, offer, getLegalActions),
  ).toEqual(quote);
  expect(state).toEqual(initial);
  expect(offer).toEqual(originalOffer);
  expect(getLegalActions(state, "runner")).toEqual(offers);
  expect(hashState(state)).toBe(hashState(initial));
  expect(state.randomCounter).toBe(initial.randomCounter);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(state, side);
    expect(view).toEqual(getPlayerView(initial, side));
    expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
      "runnerSelfDamageEconomyQuote",
    );
  }
  if (incomplete) {
    expect(quote).toMatchObject({
      complete: false,
      reason: "response_required",
    });
    return;
  }
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw Error(quote.reason);
  for (const outcome of quote.outcomes) {
    let next = play(state, source);
    for (const response of outcome.responses)
      next = actualResponse(next, response);
    expect(next.runner.credits).toBe(outcome.creditsAfter);
    expect(next.runner.grip.length).toBe(outcome.handAfter);
    expect(next.winner === "corp").toBe(outcome.flatline);
    expect(outcome.creditGain).toBe(outcome.flatline ? 0 : 5);
    expect(outcome.creditCost).toBe(
      state.runner.credits + outcome.creditGain - next.runner.credits,
    );
    const replay = replayEvents(
      initial,
      next.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
    expect(replay.state.randomCounter).toBe(next.randomCounter);
    for (const side of ["corp", "runner"] as const) {
      const { publicEvents: replayEvents, ...replayBoard } = getPlayerView(
        replay.state,
        side,
      );
      const { publicEvents: actualEvents, ...actualBoard } = getPlayerView(
        next,
        side,
      );
      expect(replayBoard).toEqual(actualBoard);
      expect(
        replayEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
      ).toEqual(
        actualEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
      );
    }
  }
  return quote.outcomes;
}

describe("RGE-U20 native self-damage economy prefixes", () => {
  it("unguarded damage and payout", () => {
    const { state, sources } = fixture({ handAfterPlay: 3 });
    expect(control(state, sources[0]!)).toMatchObject([
      { creditCost: 0, damage: 2, creditGain: 5 },
    ]);
  });
  it("free Shield responses remain distinct", () => {
    const { state, sources } = fixture({ shield: true, handAfterPlay: 2 });
    expect(control(state, sources[0]!)).toHaveLength(4);
  });
  it("paid Crash Cart responses charge current credits", () => {
    const { state, sources } = fixture({
      paidPrevention: true,
      credits: 2,
      handAfterPlay: 2,
    });
    expect(control(state, sources[0]!)).toMatchObject([
      { creditCost: 0, damage: 2 },
      { creditCost: 2, damage: 1 },
    ]);
  });
  it("used protection is not renewed", () => {
    const { state, sources } = fixture({
      shield: true,
      copies: 2,
      handAfterPlay: 4,
    });
    const after = prevent(play(state, sources[0]!), 2);
    expect(control(after, sources[1]!)).toMatchObject([
      { responses: [], damage: 2, creditGain: 5 },
    ]);
  });
  it("fatal damage cannot borrow a later payment", () => {
    const { state, sources } = fixture({
      paidPrevention: true,
      credits: 0,
      handAfterPlay: 0,
    });
    expect(control(state, sources[0]!)).toMatchObject([
      { flatline: true, creditCost: 0, creditGain: 0, creditsAfter: 0 },
    ]);
  });
  it("unsupported replacement remains incomplete", () => {
    const { state, sources } = fixture({ handAfterPlay: 1 });
    installRunnerProgramForTest(state, 234);
    control(state, sources[0]!, true);
  });
  it("six real paths use both natively installed protections in order", () => {
    let { state, sources } = fixture({ handAfterPlay: 3 });
    state.runner.credits = 40;
    for (const id of [273, 676]) {
      const card = moveRunnerCardToGrip(state, id);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === card,
      );
    }
    expect(
      state.runner.rig.programs.some(
        (id) => state.cardInstances[id]?.definitionId === 273,
      ),
    ).toBe(true);
    expect(
      state.runner.rig.hardware.some(
        (id) => state.cardInstances[id]?.definitionId === 676,
      ),
    ).toBe(true);
    state.runner.credits = 2; // bounded synthetic starting pool after genuine installs
    const results = control(state, sources[0]!)!;
    expect(
      results.map((x) => ({
        responses: x.responses.map((r) => ({
          amount: r.amount,
          ...(r.sourceCardInstanceId
            ? {
                source:
                  state.cardInstances[r.sourceCardInstanceId]?.definitionId,
              }
            : {}),
        })),
        cost: x.creditCost,
        damage: x.damage,
        gain: x.creditGain,
      })),
    ).toEqual([
      {
        responses: [{ amount: 0 }, { amount: 0 }],
        cost: 0,
        damage: 2,
        gain: 5,
      },
      {
        responses: [{ amount: 0 }, { amount: 1, source: 273 }, { amount: 0 }],
        cost: 0,
        damage: 1,
        gain: 5,
      },
      {
        responses: [
          { amount: 0 },
          { amount: 1, source: 273 },
          { amount: 1, source: 273 },
        ],
        cost: 0,
        damage: 0,
        gain: 5,
      },
      {
        responses: [{ amount: 0 }, { amount: 2, source: 273 }],
        cost: 0,
        damage: 0,
        gain: 5,
      },
      {
        responses: [{ amount: 1, source: 676 }, { amount: 0 }],
        cost: 2,
        damage: 1,
        gain: 5,
      },
      {
        responses: [
          { amount: 1, source: 676 },
          { amount: 1, source: 273 },
        ],
        cost: 2,
        damage: 0,
        gain: 5,
      },
    ]);
  });
});
