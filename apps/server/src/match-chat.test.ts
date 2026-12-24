import { it, expect, vi } from "vitest";
import { MATCH_CHAT_HISTORY_LIMIT } from "@netgrid/shared";
import { MatchChat } from "./match-chat";

it("bounds history and read cursors separately for each side and match", () => {
  const chat = new MatchChat();
  const append = (i: number) =>
    chat.append(
      { matchId: "a", text: "hello", clientId: String(i) },
      "runner",
      { displayName: "Player", identityKind: "guest" },
    );
  for (let i = 1; i <= MATCH_CHAT_HISTORY_LIMIT + 5; i++) append(i);
  const last = MATCH_CHAT_HISTORY_LIMIT + 5;
  const other = chat.append(
    { matchId: "b", text: "different match", clientId: String(last) },
    "runner",
    { displayName: "Player", identityKind: "guest" },
  );
  expect(other?.peerMessage).toMatchObject({ text: "different match" });
  expect(chat.history("a", "runner").messages).toHaveLength(
    MATCH_CHAT_HISTORY_LIMIT,
  );
  expect(chat.history("a", "runner").messages[0]?.id).toBe(6);
  expect(chat.markRead("a", "corp", last + 1)).toBe(false);
  expect(chat.markRead("a", "corp", last)).toBe(true);
  expect(chat.history("a", "runner").readThrough).toBe(0);
  expect(chat.history("a", "corp").readThrough).toBe(last);
  expect(chat.history("b", "corp")).toEqual({
    messages: [other?.peerMessage],
    readThrough: 0,
  });
  chat.finish("a");
  expect(chat.history("a", "corp")).toEqual({ messages: [], readThrough: 0 });
  expect(chat.history("b", "corp")).toEqual({
    messages: [other?.peerMessage],
    readThrough: 0,
  });
});

it("pairs only sustained outages or deliberate departures with a return", () => {
  vi.useFakeTimers();
  try {
    const deliver = vi.fn();
    const chat = new MatchChat(deliver);
    const events = () =>
      chat
        .history("a", "runner")
        .messages.map((m) => m.kind === "system" && m.event);
    chat.connected("a", "corp");
    chat.disconnected("a", "corp", "Ada", false);
    vi.advanceTimersByTime(4999);
    chat.connected("a", "corp");
    vi.advanceTimersByTime(5000);
    expect(deliver).not.toHaveBeenCalled();
    chat.disconnected("a", "corp", "Ada", false);
    vi.advanceTimersByTime(5000);
    expect(events()).toEqual(["disconnected"]);
    chat.connected("a", "corp");
    chat.connected("a", "corp");
    chat.disconnected("a", "corp", "Ada", true);
    expect(events()).toEqual(["disconnected", "reconnected", "left"]);
    chat.connected("a", "corp");
    expect(events().at(-1)).toBe("reconnected");
    chat.disconnected("a", "runner", "Ben", false);
    chat.finish("a");
    vi.advanceTimersByTime(5000);
    expect(events()).toEqual([]);
  } finally {
    vi.useRealTimers();
  }
});

it("keeps a private failure out of the peer history and its sequence", () => {
  const deliver = vi.fn();
  const chat = new MatchChat(deliver);
  chat.system("a", { event: "undoUnavailable" }, "runner");
  expect(deliver).toHaveBeenCalledTimes(1);
  expect(deliver).toHaveBeenCalledWith(
    "a",
    "runner",
    expect.objectContaining({ kind: "system", event: "undoUnavailable" }),
  );
  const input = { matchId: "a", text: "ok", clientId: "ok" };
  const author = { displayName: "R", identityKind: "guest" } as const;
  const sent = chat.append(input, "runner", author);
  expect(sent?.message.id).toBe(2);
  expect(sent?.peerMessage?.id).toBe(1);
  expect(chat.append(input, "runner", author)?.peerMessage).toBeUndefined();
  expect(chat.history("a", "corp").messages).toEqual([sent?.peerMessage]);
});
