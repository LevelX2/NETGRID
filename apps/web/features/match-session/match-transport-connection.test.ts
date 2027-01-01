import { buildMatchViewDeltaV1, applyMatchViewDeltaV1 } from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import type {
  ApiServerMessage,
  ApiServerWireMessage,
  ApiChronicleDeltaMessage,
  ApiSidePayload,
  MatchActionSubmission,
} from "@netgrid/shared";
import { openMatchConnection } from "./match-transport-connection";
import { createMatchSessionState } from "./match-session-state";

class TestSocket {
  readonly OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: ((event?: Pick<CloseEvent, "code" | "wasClean">) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  send(value: string) {
    this.sent.push(value);
  }
  close(_code?: number) {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(message: ApiServerWireMessage) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

function fixture(reconnecting = false, leaving = false) {
  const socket = new TestSocket();
  const options = {
    session: {
      matchId: "match-test",
      side: "runner" as const,
      sessionToken: "synthetic-session",
      reconnectToken: "synthetic-reconnect",
      displayName: "Test",
      webSocketUrl: "ws://127.0.0.1:8787/ws",
    },
    reconnecting,
    isLeavingPage: () => leaving,
    onMessage: vi.fn(),
    setConnection: vi.fn(),
    setActionPending: vi.fn(),
    notice: vi.fn(),
    onAttemptSettled: vi.fn(),
  };
  const connection = openMatchConnection(
    options,
    () => socket as unknown as WebSocket,
  )!;
  return { socket, options, connection };
}
const joined: ApiServerMessage = {
  type: "match_joined",
  payload: { matchId: "match-test", side: "runner" },
};

it("retries network interruptions but never takes over a replaced session", () => {
  for (const replaced of [false, true]) {
    const { socket, connection } = fixture();
    socket.open();
    socket.receive(joined);
    if (replaced)
      socket.receive({
        type: "error",
        payload: { code: "reconnected_elsewhere" },
      });
    socket.close();
    expect(connection.canRetry()).toBe(!replaced);
  }
  const local = fixture();
  local.connection.close();
  expect(local.connection.canRetry()).toBe(false);
});

it("accepts only chat for a joined, chat-enabled current player socket", () => {
  const { socket, connection, options } = fixture();
  socket.open();
  const frame = {
    type: "match_chat",
    payload: {
      ...joined.payload,
      kind: "history",
      messages: [],
      readThrough: 0,
    },
  } satisfies ApiServerMessage;
  const active = stateUpdate(2, 2);
  active.payload.matchChatAvailable = true;
  socket.receive(frame);
  socket.receive(joined);
  socket.receive(stateUpdate(1, 1));
  socket.receive(frame);
  socket.receive(active);
  socket.receive({ ...frame, payload: { ...frame.payload, side: "corp" } });
  socket.receive({ ...frame, payload: { ...frame.payload, matchId: "wrong" } });
  expect(options.onMessage).not.toHaveBeenCalledWith(frame);
  socket.receive(frame);
  expect(options.onMessage).toHaveBeenLastCalledWith(frame);
  connection.dispose();
  socket.receive(frame);
  expect(
    options.onMessage.mock.calls.filter(([m]) => m.type === "match_chat"),
  ).toHaveLength(1);
  expect(options.setActionPending).not.toHaveBeenCalledWith(true);
});

it("signals deliberate departure only on leaving an active player chat", () => {
  for (const reason of ["leave", undefined] as const) {
    const { socket, connection } = fixture();
    const close = vi.spyOn(socket, "close");
    socket.open();
    socket.receive(joined);
    const active = stateUpdate(2, 2);
    active.payload.matchChatAvailable = true;
    socket.receive(active);
    connection.close(reason);
    if (reason) expect(close).toHaveBeenCalledWith(4002);
    else expect(close).toHaveBeenCalledWith();
  }
});

function stateUpdate(
  matchVersion: number,
  stateVersion: number,
): Extract<ApiServerMessage, { type: "state_update" }> {
  return {
    type: "state_update",
    payload: {
      ...joined.payload,
      matchVersion,
      playerView: {
        stateVersion,
        publicEvents: [chronicleEvent(stateVersion)],
      },
    } as ApiSidePayload,
  };
}

function chronicleEvent(version: number) {
  return {
    eventId: version + 1, historyRevision: 0,
    stateVersionBefore: version - 1,
    stateVersionAfter: version,
    type: "gain_credit",
    publicPayload: {},
  };
}

function chronicleFacts(events: ApiSidePayload["playerView"]["publicEvents"]) {
  return events.map(({ eventId, historyRevision, stateVersionAfter, type }) => ({ eventId, historyRevision, stateVersionAfter, type }));
}

function expectBoard(message: ApiServerMessage | undefined, matchVersion: number, stateVersion: number, events: number[]) {
  expect(message).toMatchObject({ type: "state_update", payload: {
    matchId: "match-test", side: "runner", matchVersion, playerView: { stateVersion },
  } });
  if (message?.type !== "state_update") throw new Error("expected_board_update");
  expect(chronicleFacts(message.payload.playerView.publicEvents)).toEqual(chronicleFacts(events.map(chronicleEvent)));
}

function deltaUpdate(
  matchVersion: number,
  version: number,
): ApiChronicleDeltaMessage {
  const {
    playerView: { publicEvents, ...playerView },
    ...rest
  } = stateUpdate(matchVersion, version).payload;
  return {
    type: "state_update_delta",
    payload: { ...rest, playerView },
    chronicle: {
      previousEventId: version,
      previousHistoryRevision: 0,
      previousEventCount: 1,
      event: publicEvents[0]!,
    },
  };
}

const submission: MatchActionSubmission = {
  ...joined.payload,
  actionId: 1,
  clientKnownMatchVersion: 4,
  clientKnownStateVersion: 7,
  idempotencyKey: "first-credit",
};
const receipt = {
  ...joined.payload,
  idempotencyKey: submission.idempotencyKey,
  accepted: true,
  stateVersionAfter: 8,
};

describe("authenticated match transport", () => {
  it.each(["receipt-first", "view-first"] as const)(
    "releases an acknowledged action after a newer HTTP undo (%s)",
    (order) => {
      const f = fixture();
      f.socket.open();
      f.socket.receive(joined);
      f.socket.receive(stateUpdate(4, 7));
      const accepted = vi.fn();
      expect(f.connection.submitAction(submission, accepted)).toBe(true);
      if (order === "receipt-first")
        f.socket.receive({ type: "action_receipt", payload: receipt });
      f.connection.observeView(stateUpdate(6, 3).payload);
      if (order === "view-first") {
        expect(f.options.setActionPending).toHaveBeenLastCalledWith(true);
        f.socket.receive({ type: "action_receipt", payload: receipt });
      }
      f.socket.receive(stateUpdate(5, 8));
      f.socket.receive(stateUpdate(6, 3));
      expect(accepted).toHaveBeenCalledOnce();
      expect(f.options.setActionPending).toHaveBeenLastCalledWith(false);
      expect(
        f.connection.submitAction({
          ...submission,
          clientKnownMatchVersion: 6,
          clientKnownStateVersion: 3,
          idempotencyKey: "after-undo",
        }),
      ).toBe(true);
      f.connection.dispose();
    },
  );

  it("uses the accepted HTTP view for actions and never restores an older WebSocket view", () => {
    const f = fixture();
    const state = createMatchSessionState();
    const binding = state.setSession(f.options.session);
    const unsubscribe = state.subscribe(() => {
      const view = state.getSnapshot().view;
      if (state.isCurrent(binding) && view) f.connection.observeView(view);
    });
    f.options.onMessage.mockImplementation((message: ApiServerMessage) => {
      if (message.type === "state_update" || message.type === "lobby_update")
        state.acceptView(message.payload, binding);
    });
    f.socket.open();
    f.socket.receive(joined);
    f.socket.receive(stateUpdate(4, 7));
    // A server-side undo may lower stateVersion while matchVersion advances.
    const http = stateUpdate(5, 3).payload;
    state.acceptView(http, binding);
    const delivered = f.options.onMessage.mock.calls.length;
    f.socket.receive(stateUpdate(4, 7));
    expect(f.options.onMessage).toHaveBeenCalledTimes(delivered);
    expect(state.getSnapshot().view).toMatchObject({
      matchId: http.matchId, side: http.side, matchVersion: http.matchVersion,
      playerView: { stateVersion: http.playerView.stateVersion },
    });
    const currentView = state.getSnapshot().view;
    if (!currentView || !("playerView" in currentView)) throw new Error("expected_board_view");
    expect(chronicleFacts(currentView.playerView.publicEvents)).toEqual(chronicleFacts(http.playerView.publicEvents));
    expect(f.connection.submitAction(submission)).toBe(false);
    const currentAction = {
      ...submission,
      clientKnownMatchVersion: http.matchVersion,
      clientKnownStateVersion: http.playerView.stateVersion,
    };
    expect(f.connection.submitAction(currentAction)).toBe(true);
    expect(JSON.parse(f.socket.sent.at(-1)!)).toEqual({
      type: "submit_action",
      payload: currentAction,
    });
    unsubscribe();
    f.connection.dispose();
  });

  it("requires HTTP snapshots to reach the newest observed delta before resuming", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    f.socket.receive(deltaUpdate(5, 8));
    f.socket.receive(deltaUpdate(6, 9));
    f.connection.observeView(stateUpdate(5, 8).payload);
    expect(f.connection.isJoined()).toBe(false);
    f.connection.observeView(stateUpdate(6, 9).payload);
    expect(f.connection.isJoined()).toBe(true);
    f.socket.receive(deltaUpdate(7, 10));
    expectBoard(f.options.onMessage.mock.lastCall?.[0], 7, 10, [9, 10]);
    f.connection.dispose();
  });

  it("takes the socket offline if a requested full view never arrives", () => {
    vi.useFakeTimers();
    try {
      const f = fixture();
      f.socket.open();
      f.socket.receive(joined);
      f.socket.receive(deltaUpdate(5, 8));
      vi.advanceTimersByTime(10_000);
      expect(f.connection.isJoined()).toBe(false);
      expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
      expect(f.options.onMessage).toHaveBeenLastCalledWith({
        type: "error",
        payload: { code: "server_operation_failed" },
      });
    } finally {
      vi.useRealTimers();
    }
  });
  it("keeps actions blocked when newer deltas overtake the requested snapshot", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    f.socket.receive(deltaUpdate(5, 8));
    f.socket.receive(deltaUpdate(6, 9));
    f.socket.receive(stateUpdate(5, 8));
    f.socket.receive(stateUpdate(5, 8));
    expect(f.connection.isJoined()).toBe(false);
    expect(f.options.onMessage).not.toHaveBeenCalled();
    expect(f.socket.sent.map((s) => JSON.parse(s).type)).toEqual([
      "join_match",
      "request_state_update",
      "request_state_update",
    ]);
    f.socket.receive(stateUpdate(6, 9));
    expect(f.connection.isJoined()).toBe(true);
    expectBoard(f.options.onMessage.mock.lastCall?.[0], 6, 9, [9]);
    f.connection.dispose();
  });
  it("releases a submitted action after its receipt and reconstructed view, and ignores repeated or older deltas", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(stateUpdate(4, 7));
    f.socket.receive(joined);
    expect(f.connection.submitAction(submission)).toBe(true);
    f.socket.receive({ type: "action_receipt", payload: receipt });
    const delta = deltaUpdate(5, 8);
    f.socket.receive(delta);
    expectBoard(f.options.onMessage.mock.lastCall?.[0], 5, 8, [7, 8]);
    expect(f.options.setActionPending).toHaveBeenLastCalledWith(false);
    const delivered = f.options.onMessage.mock.calls.length;
    f.socket.receive(delta);
    f.socket.receive(deltaUpdate(4, 7));
    expect(f.options.onMessage).toHaveBeenCalledTimes(delivered);
    f.connection.dispose();
  });

  it.each([
    "missing",
    "version gap",
    "different history",
    "incomplete history",
  ] as const)(
    "loads one full view on a %s base and resumes after an authoritative rewind",
    (reason) => {
      const f = fixture();
      f.socket.open();
      if (reason !== "missing") f.socket.receive(stateUpdate(4, 7));
      f.socket.receive(joined);
      const delta = deltaUpdate(reason === "version gap" ? 6 : 5, 8);
      if (reason === "different history")
        delta.chronicle.previousHistoryRevision = 1;
      if (reason === "incomplete history") delta.chronicle.previousEventCount++;
      const delivered = f.options.onMessage.mock.calls.length;
      f.socket.receive(delta);
      f.socket.receive(delta);
      expect(f.options.onMessage).toHaveBeenCalledTimes(delivered);
      expect(f.connection.submitAction(submission)).toBe(false);
      expect(f.socket.sent.map((s) => JSON.parse(s).type)).toEqual([
        "join_match",
        "request_state_update",
      ]);
      f.socket.receive(stateUpdate(9, 3));
      f.socket.receive(deltaUpdate(10, 4));
      expectBoard(f.options.onMessage.mock.lastCall?.[0], 10, 4, [3, 4]);
      expect(f.connection.isJoined()).toBe(true);
      f.connection.dispose();
    },
  );
  it.each([false, true])(
    "ignores late acknowledgements after deliberately closing a connection (joined=%s)",
    (alreadyJoined) => {
      const f = fixture(true);
      f.socket.open();
      if (alreadyJoined) f.socket.receive(joined);
      f.connection.close();
      const stateCount = f.options.setConnection.mock.calls.length;
      f.socket.receive(joined);
      expect(f.options.setConnection).toHaveBeenCalledTimes(stateCount);
      expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
      expect(f.connection.isJoined()).toBe(false);
      expect(f.connection.send("submit_action", {})).toBe(false);
      expect(f.options.onAttemptSettled).toHaveBeenCalledTimes(1);
    },
  );
  it("ends an unacknowledged join visibly and ignores its late acknowledgement", () => {
    vi.useFakeTimers();
    const f = fixture(true);
    try {
      f.socket.open();
      vi.advanceTimersByTime(10_000);
      expect(f.options.onMessage).toHaveBeenCalledWith({
        type: "error",
        payload: { code: "not_joined" },
      });
      expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
      f.socket.receive(joined);
      expect(f.connection.isJoined()).toBe(false);
    } finally {
      f.connection.dispose();
      vi.useRealTimers();
    }
  });
  it("keeps an open socket connecting and blocks actions until the exact join acknowledgement", () => {
    const f = fixture();
    f.socket.open();
    expect(f.options.setConnection.mock.calls).toEqual([["connecting"]]);
    expect(JSON.parse(f.socket.sent[0]!)).toMatchObject({
      type: "join_match",
      payload: { matchId: "match-test", side: "runner", sessionToken: f.options.session.sessionToken, stateDeltaVersion: 1 },

    });
    expect(JSON.parse(f.socket.sent[0]!).payload).not.toHaveProperty("reconnectToken");
    expect(f.connection.send("submit_action", {})).toBe(false);
    expect(f.socket.sent).toHaveLength(1);
    f.socket.receive(joined);
    expect(
      f.connection.send("submit_action", { actionId: "offered-action" }),
    ).toBe(true);
    expect(f.options.setConnection).toHaveBeenLastCalledWith("online");
    expect(f.socket.sent).toHaveLength(2);
  });
  it.each(["unauthorized", "rate_limited"] as const)(
    "closes a rejected %s join without reporting success",
    (code) => {
      const f = fixture(true);
      f.socket.open();
      f.socket.receive({ type: "error", payload: { code } });
      expect(f.options.onMessage).toHaveBeenCalledWith({
        type: "error",
        payload: { code },
      });
      expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
      expect(f.options.notice).not.toHaveBeenCalledWith("reconnectCompleted");
      expect(f.connection.isJoined()).toBe(false);
      expect(f.socket.readyState).toBe(3);
      f.socket.receive(joined);
      expect(f.connection.isJoined()).toBe(false);
    },
  );
  it.each([
    { matchId: "other-match", side: "runner" as const },
    { matchId: "match-test", side: "corp" as const },
  ])("rejects an acknowledgement for another binding (%j)", (payload) => {
    const f = fixture();
    f.socket.open();
    f.socket.receive({ type: "match_joined", payload });
    expect(f.options.onMessage).toHaveBeenCalledWith({
      type: "error",
      payload: { code: "wrong_session" },
    });
    expect(f.connection.isJoined()).toBe(false);
    expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
  });
  it("reports reconnect success once and only after acknowledgement", () => {
    const f = fixture(true);
    f.socket.open();
    expect(f.options.notice).not.toHaveBeenCalled();
    f.socket.receive(joined);
    f.socket.receive(joined);
    expect(f.options.notice.mock.calls).toEqual([["reconnectCompleted"]]);
    expect(f.options.onAttemptSettled).toHaveBeenCalledTimes(1);
  });
  it("does not let a disposed socket generation change the current connection", () => {
    const old = fixture(true);
    old.socket.open();
    old.connection.dispose();
    const current = fixture(true);
    current.socket.open();
    current.socket.receive(joined);
    const states = old.options.setConnection.mock.calls.length;
    old.socket.receive(joined);
    old.socket.open();
    old.socket.onerror?.();
    expect(old.options.setConnection).toHaveBeenCalledTimes(states);
    expect(old.options.notice).not.toHaveBeenCalledWith("reconnectCompleted");
    expect(current.connection.isJoined()).toBe(true);
  });
  it("keeps an authenticated connection for ordinary rejected actions", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    const error: ApiServerMessage = {
      type: "error",
      payload: { code: "stale_state" },
    };
    f.socket.receive(error);
    expect(f.options.onMessage).toHaveBeenCalledWith(error);
    expect(f.connection.isJoined()).toBe(true);
  });
  it("sends only one offer until its receipt and fresh offers arrive", () => {
    const f = fixture();
    const onAccepted = vi.fn();
    f.socket.open();
    f.socket.receive(stateUpdate(4, 7));
    f.socket.receive(joined);

    expect(f.connection.submitAction(submission, onAccepted)).toBe(true);
    expect(f.connection.submitAction(submission, onAccepted)).toBe(false);
    expect(onAccepted).not.toHaveBeenCalled();
    expect(f.socket.sent.map((frame) => JSON.parse(frame).type)).toEqual([
      "join_match",
      "submit_action",
    ]);

    f.socket.receive({
      type: "action_receipt",
      payload: { ...receipt, idempotencyKey: "other" },
    });
    f.socket.receive({
      type: "error",
      payload: { code: "undo_not_available" },
    });
    expect(f.options.setActionPending.mock.calls).toEqual([[true]]);
    expect(onAccepted).not.toHaveBeenCalled();
    f.socket.receive({ type: "action_receipt", payload: receipt });
    f.socket.receive({ type: "action_receipt", payload: receipt });
    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(f.connection.submitAction(submission)).toBe(false);
    expect(f.options.setActionPending.mock.calls).toEqual([[true]]);

    f.socket.receive(stateUpdate(5, 8));
    expect(f.options.setActionPending.mock.calls).toEqual([[true], [false]]);
    expect(f.connection.submitAction(submission)).toBe(false);
    expect(
      f.connection.submitAction({
        ...submission,
        clientKnownMatchVersion: 5,
        clientKnownStateVersion: 8,
        idempotencyKey: "second-credit",
      }),
    ).toBe(true);
    f.connection.dispose();
  });

  it.each([
    { type: "action_receipt", payload: { ...receipt, accepted: false } },
    {
      type: "error",
      payload: { code: "match_not_active" },
      actionIdempotencyKey: submission.idempotencyKey,
    },
  ] satisfies ApiServerMessage[])(
    "releases the matching rejection without feedback ($type)",
    (message) => {
      const f = fixture();
      const onAccepted = vi.fn();
      f.socket.open();
      f.socket.receive(stateUpdate(4, 7));
      f.socket.receive(joined);
      expect(f.connection.submitAction(submission, onAccepted)).toBe(true);
      f.socket.receive(message);
      expect(onAccepted).not.toHaveBeenCalled();
      expect(f.options.setActionPending.mock.calls).toEqual([[true], [false]]);
      expect(
        f.connection.submitAction({ ...submission, idempotencyKey: "retry" }),
      ).toBe(true);
      f.connection.close();
      expect(f.options.setActionPending).toHaveBeenLastCalledWith(false);
    },
  );
  it.each([
    { leaving: true, code: 1001, clean: true, outage: false },
    { leaving: false, code: 1001, clean: true, outage: true },
    { leaving: true, code: 1006, clean: false, outage: true },
  ])("separates reload from a lost socket ($code, leaving $leaving)", ({leaving, code, clean, outage}) => {
    const { socket, connection, options } = fixture(false, leaving);
    socket.open();
    socket.receive(stateUpdate(4, 7));
    socket.receive(joined);
    socket.onclose?.({code, wasClean: clean});
    expect(options.notice.mock.calls).toEqual(outage ? [["serverOffline"]] : []);
    expect(connection.canRetry()).toBe(outage);
    expect(connection.isJoined()).toBe(false);
    connection.dispose();
  });
  it.each(["close", "error"] as const)(
    "settles a failed reconnect on %s and ignores late acknowledgements",
    (event) => {
      const f = fixture(true);
      f.socket.open();
      if (event === "close") f.socket.close();
      else f.socket.onerror?.();
      f.socket.receive(joined);
      expect(f.connection.send("submit_action", {})).toBe(false);
      expect(f.options.notice).toHaveBeenCalledWith("reconnectServerFailed");
      expect(f.options.onAttemptSettled).toHaveBeenCalledTimes(1);
    },
  );
  it("handles a constructor failure without an open or usable connection", () => {
    const f = fixture();
    const connection = openMatchConnection(f.options, () => {
      throw new Error("invalid URL");
    });
    expect(connection).toBeUndefined();
    expect(f.options.setConnection).toHaveBeenLastCalledWith("offline");
    expect(f.options.notice).toHaveBeenCalledWith("webSocketStartFailed");
    f.connection.dispose();
  });
});

describe("session-bound server messages", () => {
  it("requests a current board before accepting positions for a newer layout", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    f.socket.receive(stateUpdate(4, 7));
    const payload = {
      ...joined.payload,
      matchVersion: 5,
      zone: "hardware" as const,
      order: { revision: 1, positions: [1, 0] },
    };
    f.socket.receive({
      type: "card_order_update",
      payload: { ...payload, side: "corp" },
    });
    expect(f.connection.isJoined()).toBe(true);
    f.socket.receive({ type: "card_order_update", payload });
    expect(JSON.parse(f.socket.sent.at(-1)!)).toEqual({
      type: "request_state_update",
      payload: {},
    });
    f.socket.receive(stateUpdate(5, 8));
    expect(f.connection.isJoined()).toBe(true);
    f.socket.receive({ type: "card_order_update", payload });
    expect(f.options.onMessage.mock.lastCall?.[0]).toMatchObject({
      type: "card_order_update", payload: { matchId: payload.matchId, side: payload.side, matchVersion: 5,
        zone: "hardware", order: { revision: 1, positions: [1, 0] } },
    });
  });
  it("does not restore an older board or lobby after a newer lobby update", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    const lobby = {
      ...joined.payload,
      matchVersion: 6,
      isPublic: false,
      matchStatus: "ready_check" as const,
      opponentStatus: { side: "corp" as const, connected: true },
      eventTail: [],
    };
    f.socket.receive({ type: "lobby_update", payload: lobby });
    f.socket.receive(deltaUpdate(5, 7));
    expect(f.connection.isJoined()).toBe(true);
    f.socket.receive(stateUpdate(4, 7));
    f.socket.receive({
      type: "lobby_update",
      payload: { ...lobby, matchVersion: 5 },
    });
    expect(
      f.options.onMessage.mock.calls.map(([message]) => message.type),
    ).toEqual(["lobby_update"]);
    expect(f.connection.submitAction(submission)).toBe(false);
    f.socket.receive(stateUpdate(7, 8));
    expectBoard(f.options.onMessage.mock.lastCall?.[0], 7, 8, [8]);
  });
  it("keeps receipts for another side or match out of notices", () => {
    const f = fixture();
    f.socket.open();
    f.socket.receive(joined);
    f.socket.receive({
      type: "action_receipt",
      payload: { ...receipt, side: "corp", accepted: false },
    });
    f.socket.receive({
      type: "action_receipt",
      payload: { ...receipt, matchId: "other" },
    });
    expect(f.options.onMessage).not.toHaveBeenCalled();
    f.socket.receive({ type: "action_receipt", payload: receipt });
    expect(f.options.onMessage).toHaveBeenCalledOnce();
    expect(f.options.onMessage.mock.lastCall?.[0]).toMatchObject({
      type: "action_receipt", payload: { matchId: receipt.matchId, side: receipt.side,
        idempotencyKey: receipt.idempotencyKey, accepted: true, stateVersionAfter: 8 },
    });
  });
});

it("applies same-socket view patches and requests one full state for a broken anchor", () => {
  const { socket, connection, options } = fixture();
  socket.open();
  expect(JSON.parse(socket.sent[0]!).payload.stateDeltaVersion).toBe(1);
  socket.receive(joined);
  const base = stateUpdate(4, 7);
  base.payload.playerView.side = "runner";
  base.payload.playerView.gameEndReason = "agenda_points";
  socket.receive(base);
  const legacy = deltaUpdate(5, 8);
  legacy.payload.playerView.side = "runner";
  legacy.payload.playerView.turnActionsSpent = 4;
  const v1 = buildMatchViewDeltaV1(base.payload, legacy)!;
  expect(v1.payload.viewFields.remove).toContain("gameEndReason");
  expect(applyMatchViewDeltaV1(base.payload, {
    ...v1, payload: { ...v1.payload, side: "corp" },
  })).toBeUndefined();
  expect(applyMatchViewDeltaV1(base.payload, {
    ...v1, payload: { ...v1.payload, viewFields: { set: [["__proto__", {}]] } },
  })).toBeUndefined();

  const full = { ...stateUpdate(5, 8), payload: applyMatchViewDeltaV1(base.payload, v1)! } as const;
  expect(full.payload.playerView.turnActionsSpent).toBe(4);
  socket.receive(v1);
  expectBoard(options.onMessage.mock.lastCall?.[0], 5, 8, [7, 8]);
  expect(options.onMessage.mock.lastCall?.[0].payload.playerView).not.toHaveProperty("gameEndReason");
  const nextLegacy = deltaUpdate(6, 9);
  nextLegacy.payload.playerView.side = "runner";
  nextLegacy.chronicle.previousEventCount = full.payload.playerView.publicEvents.length;
  const next = buildMatchViewDeltaV1(full.payload, nextLegacy)!;
  const broken = { ...next, chronicle: { ...next.chronicle, previousHistoryRevision: 1 } };
  socket.receive(broken);
  socket.receive(broken);
  expect(socket.sent.map(s => JSON.parse(s).type).filter(t => t === "request_state_update")).toHaveLength(1);
  expectBoard(options.onMessage.mock.lastCall?.[0], 5, 8, [7, 8]);
  const restored = { type: "state_update", payload: applyMatchViewDeltaV1(full.payload, next)! } as const;
  expect(restored.payload).toBeDefined();
  expect(restored.payload.playerView.turnActionsSpent).toBeUndefined();
  socket.receive(restored);
  expectBoard(options.onMessage.mock.lastCall?.[0], 6, 9, [7, 8, 9]);
  expect(connection.isJoined()).toBe(true);
  socket.receive(next);
  expectBoard(options.onMessage.mock.lastCall?.[0], 6, 9, [7, 8, 9]);
  connection.dispose();
});
