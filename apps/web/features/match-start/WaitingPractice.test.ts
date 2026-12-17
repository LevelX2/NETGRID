import type { ApiLobbyPayload } from "@netgrid/shared";
import { describe, it, expect } from "vitest";
import { practiceLobbyId } from "./practice-context";
import { practiceStatus } from "./WaitingPractice";

describe("practice tab", () => {
  const matchId = "match_012345";
  const lobby: ApiLobbyPayload = {
    matchId,
    matchStatus: "pending",
    matchVersion: 1,
    side: "runner",
    isPublic: false,
    eventTail: [],
    opponentStatus: { side: "corp", connected: false },
  };
  it("only starts for a lobby id and never overrides a direct invitation", () => {
    expect(practiceLobbyId("?practiceFor=" + matchId)).toBe(matchId);
    expect(
      practiceLobbyId("?practiceFor=" + matchId + "&matchId=match_other"),
    ).toBeNull();
    expect(practiceLobbyId("?practiceFor=wrong")).toBeNull();
  });
  it("only forwards the public name and current status of the correct lobby", () => {
    expect(practiceStatus(lobby, true, matchId).status).toBe("waiting");
    expect(practiceStatus(lobby, false, matchId).status).toBe("offline");
    expect(
      practiceStatus(
        {
          ...lobby,
          matchStatus: "ready_check",
          opponentStatus: { side: "corp", connected: true, displayName: "Ada" },
        },
        true,
        matchId,
      ),
    ).toEqual({
      type: "netgrid:lobby-status",
      matchId,
      status: "joined",
      name: "Ada",
    });
    expect(
      practiceStatus({ ...lobby, matchStatus: "cancelled" }, false, matchId)
        .status,
    ).toBe("closed");
    expect(practiceStatus(lobby, true, "match_other").status).toBe("closed");
    expect(practiceStatus(null, true, matchId).status).toBe("closed");
  });
});
