import { describe, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const CONTRACT = 688;

function fixture(seed: string) {
  return createGameAfterSetup({
    seed,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter((card) => ![407, 415, 638, CONTRACT].includes(card.id)),
        { id: CONTRACT, quantity: 3 },
        { id: 407, quantity: 1 },
        { id: 415, quantity: 1 },
        { id: 638, quantity: 3 },
      ],
    },
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
}

describe("The Next Big Contract", () => {
  it.each([
    { previous: [], payout: 2 },
    { previous: [407], payout: 8 },
    { previous: [638, 415], payout: 8 },
    { previous: [638, 638, 638], payout: 14 },
  ])("pays $payout for scored points including itself", ({ previous, payout }) => {
    let state = apply(fixture(`contract-${previous.join("-")}`), "corp", (a) => a.type === "mandatory_draw");
    for (const id of previous) scoreCorpAgendaForTest(state, id);
    const card = putCorpRootInRemote(state, CONTRACT);
    state.cardInstances[card]!.advancementCounters = 2;
    expect(getLegalActions(state, "corp").some((a) => a.type === "score_agenda" && a.source === card)).toBe(false);
    expect(state.corp.scoreArea).not.toContain(card);
    state.cardInstances[card]!.advancementCounters = 3;
    const before = state.corp.credits;
    const initial = structuredClone(state);
    const offer = getLegalActions(state, "corp").find((a) => a.type === "score_agenda" && a.source === card);
    expect(offer?.payload?.corpScoreCreditOutcomeQuoteNetCreditDelta).toBe(payout);
    state = apply(state, "corp", (a) => a.type === "score_agenda" && a.source === card);
    expect(state.corp.credits).toBe(before + payout);
    expect(state.corp.scoreArea).toEqual([...initial.corp.scoreArea, card]);
    expect(state.cardInstances[card]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(payout / 2);
    expect(state.winner ?? null).toBe(payout === 14 ? "corp" : null);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "score_agenda", cardDefinitionId: CONTRACT, onScoreGainCredits: payout,
      resolvedEffects: expect.arrayContaining([expect.objectContaining({kind: "gain_credits", amount: payout, sourceDefinitionId: CONTRACT})]),
    });
    for (const side of ["corp", "runner"] as const) {
      expect(JSON.stringify(getPlayerView(state, side))).toContain("The Next Big Contract");
    }
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    if (previous.length === 3) expect(state.winner).toBe("corp");
  });

  it("counts current points on scored cards, including bonuses and points already spent", () => {
    let state = apply(fixture("contract-adjusted-points"), "corp", (a) => a.type === "mandatory_draw");
    scoreCorpAgendaForTest(state, 638);
    const scored = state.corp.scoreArea[0]!;
    state.cardInstances[scored]!.counters = { ...state.cardInstances[scored]!.counters, agenda: 2 };
    state.cardInstances[scored]!.agendaPointsSpent = 1;
    const card = putCorpRootInRemote(state, CONTRACT);
    state.cardInstances[card]!.advancementCounters = 3;
    const before = state.corp.credits;
    const offer = getLegalActions(state, "corp").find((a) => a.type === "score_agenda" && a.source === card);
    expect(offer?.payload?.corpScoreCreditOutcomeQuoteNetCreditDelta).toBe(8);
    state = apply(state, "corp", (a) => a.type === "score_agenda" && a.source === card);
    expect(state.corp.credits - before).toBe(8);
  });

  it("only pays for each newly scored copy and not again on a later score", () => {
    let state = apply(fixture("contract-copies"), "corp", (a) => a.type === "mandatory_draw");
    for (const expected of [2, 4]) {
      const card = putCorpRootInRemote(state, CONTRACT);
      state.cardInstances[card]!.advancementCounters = 3;
      const before = state.corp.credits;
      state = apply(state, "corp", (a) => a.type === "score_agenda" && a.source === card);
      expect(state.corp.credits - before).toBe(expected);
    }
    const card = putCorpRootInRemote(state, 638);
    state.cardInstances[card]!.advancementCounters = 4;
    const before = state.corp.credits;
    state = apply(state, "corp", (a) => a.type === "score_agenda" && a.source === card);
    expect(state.corp.credits - before).toBe(3);
  });

  it("does not pay when stolen and keeps the installed card hidden", () => {
    let state = toRunnerTurn(fixture("contract-steal"));
    const card = putCorpRootInRemote(state, CONTRACT);
    const hidden = getPlayerView(state, "runner").servers.find((s) => s.id === "r1")!.root[0]!;
    expect(hidden.known).toBe(false);
    expect(hidden.definitionId).toBeUndefined();
    const before = state.corp.credits;
    const initial = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
    state = apply(state, "runner", (a) => a.type === "access_card");
    state = apply(state, "runner", (a) => a.type === "steal_agenda");
    expect(state.corp.credits).toBe(before);
    expect(state.runner.scoreArea).toContain(card);
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
});
