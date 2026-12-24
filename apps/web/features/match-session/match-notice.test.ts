import { describe, expect, it } from "vitest";
import {
  noticeAfterActionReceipt,
  noticeAfterServerError,
  noticeAfterStateUpdate,
  type MatchNotice,
} from "./match-notice";

const rejected = {
  accepted: false,
  errorCode: "ERR_UNKNOWN_ACTION",
  matchId: "match_credit",
  side: "corp" as const,
  stateVersionAfter: 52,
};
const accepted = {
  accepted: true,
  matchId: rejected.matchId,
  side: rejected.side,
  stateVersionAfter: 53,
};

function rejectedCreditNotice() {
  return noticeAfterServerError(
    noticeAfterActionReceipt({ text: "" }, rejected),
    rejected.errorCode,
    "This action is no longer legal.",
  );
}

function expectCleared(notice: MatchNotice) {
  expect(notice.text).toBe("");
  expect(notice.actionFailure).toBeUndefined();
  expect(notice.staleRecovery).toBeUndefined();
}
function expectPreserved(actual: MatchNotice, expected: MatchNotice) {
  expect(actual.text).toBe(expected.text);
  if (expected.staleRecovery) expect(actual.staleRecovery).toMatchObject(expected.staleRecovery);
  else expect(actual.staleRecovery).toBeUndefined();
  if (expected.actionFailure) {
    const { accepted, matchId, side, errorCode, stateVersionAfter } = expected.actionFailure;
    expect(actual.actionFailure).toMatchObject({ accepted, matchId, side, errorCode, stateVersionAfter });
  } else expect(actual.actionFailure).toBeUndefined();
}

describe("action error notice lifecycle", () => {
  const recovery = {
    matchId: "match_credit",
    side: "corp" as const,
    stateVersion: 52,
  };
  it.each(["stale_state", "ERR_STALE_STATE"])(
    "clears %s without a rejected receipt after synchronization",
    (code) => {
      const notice = noticeAfterServerError(
        { text: "" },
        code,
        "Reloaded",
        recovery,
      );
      expectCleared(noticeAfterStateUpdate(notice, recovery));
      expectCleared(noticeAfterActionReceipt(notice, accepted));
      expectPreserved(noticeAfterStateUpdate(notice, { ...recovery, stateVersion: 51 }), notice);
      expectPreserved(noticeAfterStateUpdate(notice, { ...recovery, matchId: "other" }), notice);
      expectPreserved(noticeAfterStateUpdate(notice, { ...recovery, side: "runner" }), notice);
    },
  );
  it("preserves a newer unrelated error after stale recovery", () => {
    const stale = noticeAfterServerError(
      { text: "" },
      "stale_state",
      "Reloaded",
      recovery,
    );
    const next = noticeAfterServerError(
      stale,
      "ai_decision_failed",
      "AI failed",
    );
    expectPreserved(noticeAfterStateUpdate(next, recovery), next);
    expectPreserved(noticeAfterActionReceipt(next, accepted), next);
  });
  it("clears the localized rejection after a confirmed successful action", () => {
    expectCleared(noticeAfterActionReceipt(rejectedCreditNotice(), accepted));
  });

  it("keeps the error when another action is rejected", () => {
    expect(
      noticeAfterActionReceipt(rejectedCreditNotice(), rejected).text,
    ).toBe("This action is no longer legal.");
  });

  it.each([
    { ...accepted, matchId: "another_match" },
    { ...accepted, side: "runner" as const },
    { accepted: true, side: accepted.side, stateVersionAfter: 53 },
  ])(
    "does not clear an error for a different or unbound receipt",
    (receipt) => {
      const notice = rejectedCreditNotice();
      expectPreserved(noticeAfterActionReceipt(notice, receipt), notice);
    },
  );

  it("preserves a newer connection error", () => {
    const notice = noticeAfterServerError(
      rejectedCreditNotice(),
      "server_operation_failed",
      "Server unavailable",
    );
    expectPreserved(noticeAfterActionReceipt(notice, accepted), { text: "Server unavailable" });
  });

  it("preserves ordinary notices that replaced the action error", () => {
    expectPreserved(noticeAfterActionReceipt({ text: "Deck saved" }, accepted), { text: "Deck saved" });
  });

  it("does not clear a server error without a rejected action receipt", () => {
    const notice = noticeAfterServerError(
      { text: "" },
      "ai_decision_failed",
      "AI failed",
    );
    expectPreserved(noticeAfterActionReceipt(notice, accepted), notice);
  });
});
