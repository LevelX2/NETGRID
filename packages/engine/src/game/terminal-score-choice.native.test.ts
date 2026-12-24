import { expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  moveCorpCardToHq,
  putCorpRootInRemote,
} from "../test-fixtures/mechanic-smoke-fixtures";

it.each([697, 667])(
  "ends terminal score choices at their producer: agenda %i",
  (definitionId) => {
    let state = createGameAfterSetup({
      seed: `terminal-score-${definitionId}`,
      agendaPointsToWin: 1,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: definitionId, quantity: 1 },
          { id: 703, quantity: 1 },
        ],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    moveCorpCardToHq(state, 703);
    const agenda = putCorpRootInRemote(state, definitionId);
    state.cardInstances[agenda]!.advancementCounters =
      CARD_DEFINITIONS_BY_ID[definitionId]!.advancementRequirement!;
    const initial = structuredClone(state),
      hand = [...state.corp.hq];
    state = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    );
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.eventLog.at(-1)?.publicPayload.actionType).toBe("score_agenda");
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("agenda_points");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.hq).toEqual(hand);
    for (const side of ["corp", "runner"] as const) {
      expect(getLegalActions(state, side)).toEqual([]);
      expect(getPlayerView(state, side).pendingChoice).toBeUndefined();
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each([697, 667])(
  "retains a playable nonterminal score choice: agenda %i",
  (definitionId) => {
    let state = createGameAfterSetup({
      seed: `nonterminal-score-${definitionId}`,
      agendaPointsToWin: 99,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: definitionId, quantity: 1 },
          { id: 703, quantity: 1 },
        ],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    moveCorpCardToHq(state, 703);
    const agenda = putCorpRootInRemote(state, definitionId);
    state.cardInstances[agenda]!.advancementCounters =
      CARD_DEFINITIONS_BY_ID[definitionId]!.advancementRequirement!;
    state = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    );
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.eventLog.at(-1)?.publicPayload.actionType).toBe("score_agenda");
    expect(state.winner).toBeNull();
    const view = getPlayerView(state, "corp");
    expect(view.pendingChoice?.choiceId).toBe(state.pendingChoice?.choiceId);
    expect(
      view.pendingChoice?.options.some(
        (o) => o.corpIceInstallQuote !== undefined,
      ),
    ).toBe(true);
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "resolve_choice"),
    ).toBe(true);
  },
);
