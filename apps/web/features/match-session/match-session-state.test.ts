import { describe, expect, it, vi } from "vitest";
import type { ApiLobbyPayload, ApiSidePayload } from "@netgrid/shared";
import type { SessionInfo } from "../../app/session-recovery";
import { createMatchSessionState } from "./match-session-state";

const session: SessionInfo = {
  matchId: "match-test",
  side: "runner",
  sessionToken: "session-token",
  reconnectToken: "reconnect-token",
  webSocketUrl: "ws://example.invalid",
  displayName: "Test",
};
const lobby: ApiLobbyPayload = {
  matchId: session.matchId,
  side: session.side,
  matchVersion: 10,
  matchStatus: "ready_check",
  isPublic: false,
  eventTail: [],
  opponentStatus: { side: "corp", connected: false },
};
// This controller treats PlayerView as opaque server data; only the transport
// tests exercise the contents of its delta/action baseline.
function board(
  matchVersion: number,
  stateVersion = 4,
  clicks = 1,
): ApiSidePayload {
  return {
    ...lobby,
    matchVersion,
    matchStatus: "active",
    playerView: {
      stateVersion,
      own: { clicks },
      legalActions: [
        {
          actionId: 1,
          type: clicks ? "gain_credit" : "end_turn",
          side: session.side,
        },
      ],
    } as ApiSidePayload["playerView"],
  };
}

describe("one active session and view", () => {
  it("scopes row revisions by side and board and preserves them over late HTTP snapshots", () => {
    const state = createMatchSessionState();
    const binding = state.setSession(session);
    const initial = board(11);
    state.acceptView(initial, binding);
    const update = {
      matchId: session.matchId,
      side: session.side,
      matchVersion: 11,
      zone: "hand" as const,
      order: { revision: 2, positions: [1, 0] },
    };
    state.updateCardOrder(update, binding);
    expect((state.getSnapshot().view as ApiSidePayload).playerView).toBe(
      initial.playerView,
    );
    const old = { revision: 1, positions: [0, 1] };
    state.acceptView(
      { ...initial, cardOrders: { hand: old, program: old } },
      binding,
    );
    const current = state.getSnapshot();
    expect((current.view as ApiSidePayload).cardOrders).toEqual({
      hand: update.order,
      program: old,
    });
    state.updateCardOrder({ ...update, order: old }, binding);
    state.updateCardOrder(
      { ...update, zone: "resource", side: "corp" },
      binding,
    );
    state.updateCardOrder(
      { ...update, zone: "resource", matchId: "foreign" },
      binding,
    );
    expect(state.getSnapshot()).toBe(current);
    const undone = board(12, 1);
    state.acceptView(undone, binding);
    state.updateCardOrder(update, binding);
    expect(state.getSnapshot().view).toBe(undone);
    state.setSession({ ...session });
    state.updateCardOrder({ ...update, matchVersion: 12 }, binding);
    expect(state.getSnapshot().view).toBe(undone);
  });

  it("replaces the spent click and its current LegalActions together", () => {
    const state = createMatchSessionState();
    const binding = state.setSession(session);
    state.acceptView(board(10, 4, 1), binding);
    state.acceptView(board(11, 5, 0), binding);
    const view = state.getSnapshot().view;
    if (!view || !("playerView" in view)) throw new Error("Expected a board");
    expect(view.playerView.own.clicks).toBe(0);
    expect(view.playerView.legalActions.map((action) => action.type)).toEqual([
      "end_turn",
    ]);
  });

  it("publishes a single board or lobby and rejects older views before notifying", () => {
    const state = createMatchSessionState();
    const binding = state.setSession(session);
    const changed = vi.fn();
    state.subscribe(changed);
    state.acceptView(lobby, binding);
    const current = board(lobby.matchVersion + 1);
    state.acceptView(current, binding);
    expect(state.acceptView(lobby, binding)).toBe(false);
    expect(state.acceptView(board(lobby.matchVersion), binding)).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(state.getSnapshot().view).toBe(current);
  });

  it("accepts same-version ancillary changes and a higher match version after undo", () => {
    const state = createMatchSessionState();
    const binding = state.setSession(session);
    state.acceptView(board(10, 4), binding);
    const ancillary = {
      ...board(10, 4),
      opponentStatus: { side: "corp" as const, connected: true },
    };
    expect(state.acceptView(ancillary, binding)).toBe(true);
    expect(state.getSnapshot().view).toBe(ancillary);
    const undone = board(11, 2);
    expect(state.acceptView(undone, binding)).toBe(true);
    expect(state.getSnapshot().view).toBe(undone);
  });

  it("requires the active side, match and exact session opening", () => {
    const state = createMatchSessionState();
    const old = state.setSession(session);
    state.acceptView(board(11), old);
    expect(state.acceptView({ ...lobby, side: "corp" }, old)).toBe(false);
    expect(state.acceptView({ ...lobby, matchId: "other" }, old)).toBe(false);
    state.setSession(null);
    const reopened = state.setSession(session);
    expect(state.isCurrent(old)).toBe(false);
    expect(state.acceptView(board(12), old)).toBe(false);
    expect(state.acceptView(board(1), reopened)).toBe(true);
    expect(state.getSnapshot().view?.matchVersion).toBe(1);
  });

  it.each(["match", "side"] as const)(
    "starts the new %s scope without accepting late responses from the previous opening",
    (scope) => {
      const state = createMatchSessionState();
      const previous = state.setSession(session);
      state.acceptView(board(40), previous);

      const nextSession: SessionInfo = {
        ...session,
        ...(scope === "match"
          ? { matchId: "next-test-match" }
          : { side: "corp" }),
        sessionToken: "next-fixture-session",
        reconnectToken: "next-fixture-reconnect",
      };
      const next = state.setSession(nextSession);
      expect(state.getSnapshot().view).toBeNull();

      // Match versions are local to the active match and side. The previous
      // scope being far ahead must not suppress a valid first lobby here.
      const current: ApiLobbyPayload = {
        ...lobby,
        matchId: nextSession.matchId,
        side: nextSession.side,
        matchVersion: 1,
        opponentStatus: {
          side: nextSession.side === "corp" ? "runner" : "corp",
          connected: false,
        },
      };
      expect(state.acceptView(current, next)).toBe(true);

      const changed = vi.fn();
      const stop = state.subscribe(changed);
      try {
        expect(state.acceptView(board(41), previous)).toBe(false);
        expect(state.acceptView(null, previous)).toBe(false);
        expect(changed).not.toHaveBeenCalled();
        const active = state.getSnapshot();
        expect(active.view).toBe(current);
        expect(active.session?.matchId).toBe(current.matchId);
        expect(active.session?.side).toBe(current.side);
        // Keep credential material out of failed matcher output.
        expect(active.session?.sessionToken === nextSession.sessionToken).toBe(
          true,
        );
        expect(
          active.session?.reconnectToken === nextSession.reconnectToken,
        ).toBe(true);
        expect(state.isCurrent(next)).toBe(true);
      } finally {
        stop();
      }
    },
  );

  it("keeps the accepted version across credential renewal and an explicit error view", () => {
    const state = createMatchSessionState();
    const old = state.setSession(session);
    const current = board(11);
    state.acceptView(current, old);
    const renewed = state.setSession({ ...session, sessionToken: "renewed" });
    expect(state.getSnapshot().view).toBe(current);
    expect(state.acceptView(board(12), old)).toBe(false);
    expect(state.acceptView(board(10), renewed)).toBe(false);
    state.acceptView(null, renewed);
    expect(state.acceptView(board(10), renewed)).toBe(false);
    expect(state.getSnapshot().view).toBeNull();
    expect(state.acceptView(board(12), renewed)).toBe(true);
  });

  it("preserves gameplay fields on opponent updates and rejects an old connection", () => {
    const state = createMatchSessionState();
    const old = state.setSession(session);
    const current = board(11);
    state.acceptView(current, old);
    const status = { side: "corp" as const, connected: true };
    state.updateOpponentStatus(status, old);
    expect(state.getSnapshot().view).toEqual({
      ...current,
      opponentStatus: status,
    });
    const renewed = state.setSession({ ...session, sessionToken: "renewed" });
    const before = state.getSnapshot();
    state.updateOpponentStatus(lobby.opponentStatus, old);
    expect(state.getSnapshot()).toBe(before);
    expect(state.isCurrent(renewed)).toBe(true);
  });
});
