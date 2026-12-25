import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  agendaPoints,
  apply,
  moveCorpCardToHq,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const LIQUIDITY_RELEASE = 638;

function fixture(seed: string): GameState {
  return createGameAfterSetup({
    seed,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards,
        { id: LIQUIDITY_RELEASE, quantity: 1 },
      ],
    },
  });
}

function replayMatches(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

describe("Maintenance Window pilot: Liquidity Release", () => {
  it("requires four paid advancements, scores two points and grants exactly three credits once", () => {
    let state = apply(
      fixture("mw-liquidity-score"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 15;
    state.corp.clicks = 8;
    const agenda = moveCorpCardToHq(state, LIQUIDITY_RELEASE);
    const initial = structuredClone(state);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === agenda,
    );
    for (let count = 0; count < 4; count++) {
      expect(
        getLegalActions(state, "corp").some(
          (action) =>
            action.type === "score_agenda" && action.source === agenda,
        ),
      ).toBe(false);
      const before = state.corp.credits;
      const clicks = state.corp.clicks;
      state = apply(
        state,
        "corp",
        (action) => action.type === "advance_card" && action.source === agenda,
      );
      expect(state.corp.credits).toBe(before - 1);
      expect(state.corp.clicks).toBe(clicks - 1);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(count + 1);
    }
    const before = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.type === "score_agenda" && action.source === agenda,
    );
    expect(state.corp.credits).toBe(before + 3);
    expect(agendaPoints(state, "corp")).toBe(2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "score_agenda",
      cardDefinitionId: LIQUIDITY_RELEASE,
      onScoreGainCredits: 3,
      corpCreditsAfter: before + 3,
    });
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.source === agenda && action.type === "score_agenda",
      ),
    ).toBe(false);
    const publicAgenda = getPlayerView(state, "runner").opponent.scoreArea.find(
      (card) => card.definitionId === LIQUIDITY_RELEASE,
    );
    expect(publicAgenda).toBeDefined();
    replayMatches(initial, state);
  });

  it("does not pay either side when the Runner steals it", () => {
    let state = toRunnerTurn(fixture("mw-liquidity-steal"));
    const agenda = putCorpRootInRemote(state, LIQUIDITY_RELEASE);
    const hidden = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "r1",
    )!.root[0]!;
    expect(hidden.known).toBe(false);
    expect(hidden.definitionId).toBeUndefined();
    expect(JSON.stringify(hidden)).not.toContain("Liquidity Release");
    const corpCredits = state.corp.credits;
    const runnerCredits = state.runner.credits;
    const initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "runner", (action) => action.type === "steal_agenda");
    expect(agendaPoints(state, "runner")).toBe(2);
    const scoreIndex = state.runner.scoreArea.indexOf(agenda);
    expect(scoreIndex).toBeGreaterThanOrEqual(0);
    expect(state.cardInstances[agenda]!.owner).toBe("corp");
    const reference = `runner-score-${scoreIndex + 1}`;
    expect(reference).not.toBe(agenda);
    expect(getPlayerView(state, "runner").own.scoreArea[scoreIndex]).toMatchObject({
      instanceId: reference,
      definitionId: LIQUIDITY_RELEASE,
    });
    expect(state.corp.credits).toBe(corpCredits);
    expect(state.runner.credits).toBe(runnerCredits);
    replayMatches(initial, state);
  });
});
