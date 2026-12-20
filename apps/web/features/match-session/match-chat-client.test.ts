import { expect, it, vi } from "vitest";
import type { ApiMatchChatMessage, ApiMatchChatRequest } from "@netgrid/shared";
import { MatchChatClient } from "./match-chat-client";

const binding = { matchId: "test", side: "corp" } as const;
const first: ApiMatchChatMessage = {
  id: 1,
  clientId: "one",
  text: "A",
  side: "runner",
  displayName: "R",
  identityKind: "guest",
  sentAt: new Date(0).toISOString(),
};
const history = {
  ...binding,
  kind: "history",
  messages: [first],
  readThrough: 0,
} as const;
const connected = () => {
  const send = vi.fn((_request: ApiMatchChatRequest) => true);
  const chat = new MatchChatClient("test", "corp");
  const disconnect = chat.connect(send);
  chat.receive({ ...history, messages: [first] });
  return { chat, send, disconnect };
};

it("filters by match and recipient, counts the other player once and syncs gaps", () => {
  const { chat, send } = connected();
  const next = {
    ...binding,
    kind: "message" as const,
    message: { ...first, id: 2 },
  };
  chat.receive({ ...next, matchId: "elsewhere" });
  chat.receive({ ...next, side: "runner" });
  expect(chat.unread()).toBe(1);
  chat.receive(next);
  chat.receive(next);
  expect(chat.unread()).toBe(2);
  chat.markRead();
  expect(send).toHaveBeenLastCalledWith({
    type: "read_match_chat",
    payload: { matchId: "test", through: 2 },
  });
  expect(chat.unread()).toBe(0);
  chat.receive({ ...next, message: { ...first, id: 5 } });
  expect(send).toHaveBeenLastCalledWith({
    type: "sync_match_chat",
    payload: { matchId: "test" },
  });
  expect(chat.snapshot().ready).toBe(false);
});

it("reconciles numbering after the server evicts an idle room", () => {
  const { chat, send } = connected();
  const message = { ...first, clientId: "new-room", text: "Zurück!" };
  chat.receive({ ...binding, kind: "message", message });
  expect(send).toHaveBeenLastCalledWith({
    type: "sync_match_chat",
    payload: { matchId: "test" },
  });
  chat.receive({ ...history, messages: [message] });
  expect(chat.snapshot().messages).toEqual([message]);
});

it.each([true, false])(
  "restores an unacknowledged draft only if absent from reconnect history (delivered=%s)",
  (delivered) => {
    const { chat, send, disconnect } = connected();
    chat.edit("AFK");
    chat.submit();
    const id = chat.snapshot().awaiting!;
    expect(id).toBeTruthy();
    chat.submit();
    expect(
      send.mock.calls.filter(([r]) => r.type === "send_match_chat"),
    ).toHaveLength(1);
    disconnect();
    const own: ApiMatchChatMessage = {
      ...first,
      side: "corp",
      id: 2,
      text: "AFK",
      clientId: id,
    };
    chat.receive({ ...binding, kind: "message", message: own });
    expect(chat.snapshot().draft).toBe("AFK");
    chat.connect(send);
    chat.receive({ ...history, messages: delivered ? [first, own] : [first] });
    expect(chat.snapshot().draft).toBe(delivered ? "" : "AFK");
    expect(chat.snapshot().awaiting).toBeNull();
    expect(chat.unread()).toBe(1);
  },
);
