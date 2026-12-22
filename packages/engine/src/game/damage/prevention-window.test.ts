import type {
  EventModificationCandidate,
  EventModificationWindow,
  GameState,
  ImminentEvent,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { eventModificationChoice } from "./prevention-window";

function tagCandidate(
  candidateId: string,
  priority: number,
): EventModificationCandidate {
  return {
    candidateId,
    eventId: "tag_event",
    kind: "avoid",
    controller: "runner",
    sourceRef: {
      kind: "test_harness",
      label: candidateId,
    },
    priority,
    visibility: "public",
    optional: true,
    preventedTags: 1,
  };
}

function setupWindow(candidates: EventModificationCandidate[]) {
  const state = createGame({
    seed: "tag-prevention-pass-priorities",
    setupMode: "completed",
  });
  state.runner.tags = 2;
  const windowId = ++state.stateVersion;
  const event: ImminentEvent = {
    eventId: "tag_event",
    eventType: "add_tag",
    source: { kind: "test_harness" },
    controller: "corp",
    affectedSide: "runner",
    payload: { amount: 3 },
    visibility: "public",
    createdAtStateVersion: windowId,
    modificationWindowId: windowId,
  };
  const window: EventModificationWindow = {
    windowId,
    eventId: event.eventId,
    eventType: "add_tag",
    kind: "avoid",
    side: "runner",
    candidates,
    createdAtStateVersion: windowId,
    optional: true,
  };
  state.imminentEvent = event;
  state.eventModificationWindow = window;
  state.pendingChoice = eventModificationChoice(state, window, event, windowId);
  return state;
}

function passAndExpect(state: GameState) {
  const view = getPlayerView(state, "runner");
  const choice = view.pendingChoice!;
  const option = choice.options.find(
    (candidate) => candidate.metadata?.optionKind === "receive_tag",
  )!;
  const action = getLegalActions(state, "runner").find(
    (candidate) => candidate.type === "resolve_choice",
  )!;
  const resolved = applyAction(state, {
    matchId: state.matchId,
    actionId: action.actionId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  if (!resolved.ok) throw Error(resolved.error.message);
  return resolved.state;
}

function verifyFinalTagReceipt(initial: GameState, state: GameState) {
  const eventId = initial.imminentEvent!.eventId;
  const amount = initial.imminentEvent!.payload.amount;
  const events = state.eventLog.slice(initial.eventLog.length);
  const receipts = events
    .map((event) => event.publicPayload)
    .filter(
      (payload) =>
        payload.imminentEventId === eventId &&
        payload.eventModificationOutcome === "original_resolved",
    );
  expect(receipts).toHaveLength(1);
  expect(receipts[0]).toMatchObject({
    eventModificationDecision: "pass",
    originalAmount: amount,
  });
  expect(state.runner.tags).toBe(5);
  expect(state.imminentEvent).toBeUndefined();
  expect(state.eventModificationWindow).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

describe("event modification tag-prevention pass", () => {
  it("opens only the next lower-priority stage of the same event before adding tags", () => {
    const initial = setupWindow([
      tagCandidate("first", 10),
      tagCandidate("second", 20),
    ]);
    const firstChoice = getPlayerView(initial, "runner").pendingChoice!;
    expect(firstChoice.options.map((option) => option.id)).toEqual([
      "pass",
      "first",
    ]);
    const next = passAndExpect(initial);

    expect(next.runner.tags).toBe(initial.runner.tags);
    const openingWindow = initial.eventModificationWindow!;
    const nextWindow = next.eventModificationWindow!;
    expect(nextWindow.windowId).not.toBe(openingWindow.windowId);
    expect(nextWindow.eventId).toBe(openingWindow.eventId);
    expect(nextWindow.createdAtStateVersion).toBe(next.stateVersion);
    expect(
      nextWindow.candidates.map((candidate) => candidate.candidateId),
    ).toEqual(["second"]);
    expect(next.imminentEvent).toMatchObject({
      eventId: initial.imminentEvent!.eventId,
      modificationWindowId: nextWindow.windowId,
    });
    const nextChoice = getPlayerView(next, "runner").pendingChoice!;
    expect(nextChoice.choiceId).not.toBe(firstChoice.choiceId);
    expect(nextChoice.stateVersion).toBe(next.stateVersion);
    expect(nextChoice.options.map((option) => option.id)).toEqual([
      "pass",
      "second",
    ]);
    expect(next.eventLog.at(-1)?.publicPayload).toMatchObject({
      imminentEventId: nextWindow.eventId,
      eventModificationDecision: "pass",
      eventModificationOutcome: "next_window_opened",
    });
    verifyFinalTagReceipt(initial, passAndExpect(next));
  });

  it("offers equal priorities in one stage and adds tags in its single pass", () => {
    const initial = setupWindow([
      tagCandidate("first", 10),
      tagCandidate("second", 10),
    ]);
    expect(
      getPlayerView(initial, "runner").pendingChoice?.options.map(
        (option) => option.id,
      ),
    ).toEqual(["pass", "first", "second"]);
    verifyFinalTagReceipt(initial, passAndExpect(initial));
  });
});
