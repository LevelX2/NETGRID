import { it, expect } from "vitest";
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
  expect(chat.history("a", "runner").messages).toHaveLength(
    MATCH_CHAT_HISTORY_LIMIT,
  );
  expect(chat.history("a", "runner").messages[0]?.id).toBe(6);
  expect(chat.markRead("a", "corp", last + 1)).toBe(false);
  expect(chat.markRead("a", "corp", last)).toBe(true);
  expect(chat.history("a", "runner").readThrough).toBe(0);
  expect(chat.history("a", "corp").readThrough).toBe(last);
  expect(chat.history("b", "corp").messages).toEqual([]);
  chat.finish("a");
  expect(chat.history("a", "corp")).toEqual({ messages: [], readThrough: 0 });
});
