import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGame,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { ApiSidePayload, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import { bindHumanAction, humanOfferKey } from "./human-action";
import { reconcileBoardSelection } from "../game-board/board-choice-selection";
import { createMatchSessionState } from "./match-session-state";

function fixture(side: Side = "runner") {
  const state = createGame({ seed: "human-offer" });
  const session = {
    matchId: state.matchId,
    side,
    sessionToken: "seat",
    reconnectToken: "return",
    displayName: "Test",
    webSocketUrl: "ws://example.invalid",
  };
  const payload: ApiSidePayload = {
    matchId: state.matchId,
    side,
    playerView: buildMatchPlayerOffer(getPlayerView(state, side)),
    matchVersion: 10,
    matchStatus: "active",
    isPublic: false,
    opponentStatus: {
      side: side === "runner" ? "corp" : "runner",
      connected: true,
    },
  };
  const store = createMatchSessionState();
  const binding = store.setSession(session);
  expect(store.acceptView(payload, binding)).toBe(true);
  return {
    state,
    session,
    store,
    binding,
    payload,
    rendered: store.getSnapshot(),
  };
}

it("keeps an idle seat displayable without turning another seat's offer into input", () => {
  const idle = fixture("corp");
  const runner = fixture();
  const view = idle.payload.playerView;
  expect(view.own.gripOrHq.length).toBeGreaterThan(0);
  expect(view.publicEvents).toEqual(
    getPlayerView(idle.state, "corp").publicEvents,
  );
  expect(view.legalActions).toEqual([]);
  expect(view.pendingChoice).toBeUndefined();
  expect(
    bindHumanAction(
      idle.rendered,
      idle.rendered,
      runner.payload.playerView.legalActions[0]!,
    ),
  ).toBeUndefined();
});

it("drops marked options on session renewal or repeated versions after Undo, but keeps them on connection updates", () => {
  const { store, binding, rendered, payload, session } = fixture();
  const marked = { offerKey: humanOfferKey(rendered)!, selectedOptionIds: [1] };
  const selected = () =>
    reconcileBoardSelection(
      marked,
      humanOfferKey(store.getSnapshot()),
      new Set([1, 2]),
    )?.selectedOptionIds;
  store.updateOpponentStatus({ side: "corp", connected: false }, binding);
  expect(selected()).toEqual([1]);
  expect(store.acceptView({ ...payload, matchVersion: 11 }, binding)).toBe(
    true,
  );
  expect(selected()).toEqual([]);
  marked.offerKey = humanOfferKey(store.getSnapshot())!;
  store.setSession({ ...session, sessionToken: "renewed" });
  expect(selected()).toEqual([]);
  store.setSession({ ...session, mode: "ai_vs_ai" });
  expect(humanOfferKey(store.getSnapshot())).toBeUndefined();
});

it("never submits a display-only card", () => {
  const { rendered, payload } = fixture();
  const action = payload.playerView.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const choice = payload.playerView.pendingChoice!;
  choice.options[0]!.selectable = false;
  expect(
    bindHumanAction(rendered, rendered, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options[0]!.id],
    }),
  ).toBeUndefined();
});

it("accepts only the rendered choice while the same offer and session are current", () => {
  const { state, store, binding, rendered, payload, session } = fixture();
  const before = hashState(state);
  const action = payload.playerView.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const choice = payload.playerView.pendingChoice!;
  const selectedChoices = {
    choiceId: choice.choiceId,
    selectedOptionIds: [
      choice.options.find((o) => o.presentation === "keep")!.id,
    ],
  };
  const select = () =>
    bindHumanAction(rendered, store.getSnapshot(), action, selectedChoices);
  expect(bindHumanAction(rendered, rendered, action)).toBeUndefined();
  expect(
    bindHumanAction(rendered, rendered, { ...action }, selectedChoices),
  ).toBeUndefined();
  expect(
    bindHumanAction(rendered, rendered, action, {
      ...selectedChoices,
      choiceId: 99,
    }),
  ).toBeUndefined();
  expect(
    bindHumanAction(rendered, rendered, action, {
      ...selectedChoices,
      selectedOptionIds: [99],
    }),
  ).toBeUndefined();
  expect(hashState(state)).toBe(before);
  store.updateOpponentStatus({ side: "corp", connected: false }, binding);
  const submission = select()!;
  expect(submission).toStrictEqual({
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownMatchVersion: 10,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices,
  });
  const result = applyMatchActionOffer(state, {
    ...submission,
    idempotencyKey: "keep",
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.code);
  expect(result.state.pendingChoice?.side).toBe("corp");

  // A renewed session can show exactly the same board. Old closures still expire.
  const renewed = store.setSession({ ...session, sessionToken: "new-seat" });
  expect(select()).toBeUndefined();
  const fresh = store.getSnapshot();
  expect(bindHumanAction(fresh, fresh, action, selectedChoices)).toEqual(
    submission,
  );
  expect(
    store.acceptView(
      { ...payload, matchVersion: 11, matchResumePending: true },
      renewed,
    ),
  ).toBe(true);
  const waiting = store.getSnapshot();
  expect(
    bindHumanAction(waiting, waiting, action, selectedChoices),
  ).toBeUndefined();
  const restored = structuredClone({ ...payload, matchVersion: 12 });
  expect(store.acceptView(restored, renewed)).toBe(true);
  const latest = store.getSnapshot();
  expect(
    bindHumanAction(fresh, latest, action, selectedChoices),
  ).toBeUndefined();
  expect(
    bindHumanAction(latest, latest, action, selectedChoices),
  ).toBeUndefined();
  const again = restored.playerView.legalActions[action.actionId - 1]!;
  expect(bindHumanAction(latest, latest, again, selectedChoices)).toEqual({
    ...submission,
    clientKnownMatchVersion: 12,
  });
});
