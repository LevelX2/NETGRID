import { afterEach, expect, it, vi } from "vitest";
import { scheduleAiAdvance, sendAiAdvance } from "./useAiPacing";
import { actionCueAfterAiAdvanceRequest } from "../../app/access-presentation";
import { isCurrentPlay } from "./current-play";
afterEach(() => {
  vi.useRealTimers();
});
it("never advances a cancelled or superseded turn, and sends a confirmed step only once", () => {
  vi.useFakeTimers();
  const pending = { current: null };
  const send = vi.fn(() => true);
  const cancel = scheduleAiAdvance(25, pending, "old", send);
  cancel?.();
  vi.advanceTimersByTime(25);
  expect(send).not.toHaveBeenCalled();
  scheduleAiAdvance(10, pending, "replaced", send);
  const cleanup = scheduleAiAdvance(20, pending, "current", send);
  vi.advanceTimersByTime(19);
  expect(send).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  cleanup?.();
  scheduleAiAdvance(20, pending, "current", send);
  vi.runAllTimers();
  expect(send).toHaveBeenCalledOnce();
});
it("preserves the displayed cue on failed send, then retries and keeps an access cue on success", () => {
  vi.useFakeTimers();
  const pending = { current: null };
  const send = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const access = { actionType: "access_card" };
  const onSent = vi.fn(() => actionCueAfterAiAdvanceRequest(access));
  const request = () => sendAiAdvance(send, onSent);
  scheduleAiAdvance(1, pending, "turn", request);
  vi.runAllTimers();
  expect(onSent).not.toHaveBeenCalled();
  scheduleAiAdvance(1, pending, "turn", request);
  vi.runAllTimers();
  expect(onSent).toHaveReturnedWith(access);
  expect(onSent).toHaveBeenCalledOnce();
});
it("blocks automatic continuations during undo, before joining or after changing sides or matches", () => {
  const session = { matchId: "example", side: "corp" as const };
  expect(isCurrentPlay(session, session)).toBe(true);
  expect(isCurrentPlay(null, session)).toBe(false);
  expect(isCurrentPlay(session, { ...session, matchId: "next" })).toBe(false);
  expect(isCurrentPlay(session, { ...session, side: "runner" })).toBe(false);
  expect(
    isCurrentPlay(session, {
      ...session,
      pendingUndo: {
        undoRequestId: "request",
        targetEventId: 1,
        requestedBy: "runner",
        needsResponse: true,
      },
    }),
  ).toBe(false);
});
