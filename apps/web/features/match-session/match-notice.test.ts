import { describe, expect, it } from "vitest";
import { actionNoticeCanResolve, isStaleNoticeCode } from "./match-notice";

const binding = { matchId: "match_credit", side: "corp" as const };
const rejected = { ...binding, actionFailure: true as const, failureVersion: 52 };
const accepted = { ...binding, acceptedAction: true, stateVersion: 53 };

describe("action error notice lifecycle", () => {
  it.each(["stale_state", "ERR_STALE_STATE"])(
    "clears %s after its confirmed synchronization, even without an accepted action",
    (code) => {
      expect(isStaleNoticeCode(code)).toBe(true);
      const stale = { ...binding, minVersion: 52 };
      expect(actionNoticeCanResolve(stale, { ...accepted, acceptedAction: false, stateVersion: 52 })).toBe(true);
      expect(actionNoticeCanResolve(stale, accepted)).toBe(true);
      expect(actionNoticeCanResolve(stale, { ...accepted, stateVersion: 51 })).toBe(false);
      expect(actionNoticeCanResolve(stale, { ...accepted, matchId: "other" })).toBe(false);
      expect(actionNoticeCanResolve(stale, { ...accepted, side: "runner" })).toBe(false);
    },
  );
  it("preserves an unrelated error without a stale-state or rejection binding", () => {
    expect(actionNoticeCanResolve(binding, accepted)).toBe(false);
    expect(isStaleNoticeCode("ai_decision_failed")).toBe(false);
  });
  it("clears the localized rejection after a confirmed successful action", () => {
    expect(actionNoticeCanResolve(rejected, accepted)).toBe(true);
  });
  it("keeps the rejection when another action is rejected or an older action is returned", () => {
    expect(actionNoticeCanResolve(rejected, { ...accepted, acceptedAction: false })).toBe(false);
    expect(actionNoticeCanResolve(rejected, { ...accepted, stateVersion: 51 })).toBe(false);
  });
  it.each([
    { ...accepted, matchId: "another_match" },
    { ...accepted, side: "runner" as const },
    { acceptedAction: true, side: accepted.side, stateVersion: 53 },
  ])("does not clear an error for a different or unbound receipt", (receipt) => {
    expect(actionNoticeCanResolve(rejected, receipt)).toBe(false);
  });
  it("does not treat an unrelated server error as stale recovery", () => {
    expect(isStaleNoticeCode("server_operation_failed")).toBe(false);
    expect(actionNoticeCanResolve({}, accepted)).toBe(false);
  });
});
