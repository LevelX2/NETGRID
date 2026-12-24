import { describe, expect, it } from "vitest";
import { deckSelectionFromBody } from "./deck-request";

describe("deck request parsing", () => {
  it("accepts only participant-scoped current deck selections", () => {
    expect(
      deckSelectionFromBody({
        aiDeckPolicy: "selected",
        participantADecks: {
          runnerDeckSnapshotId: "runner-current",
          corpDeckSnapshotId: "corp-current",
          ownerAccountId: "forged-owner",
        },
        participantBDecks: {
          runnerDeckSnapshotId: "runner-participant-b",
          corpDeckSnapshotId: "corp-participant-b",
        },
      }),
    ).toEqual({
      aiDeckPolicy: "selected",
      participantADecks: {
        runnerDeckSnapshotId: "runner-current",
        corpDeckSnapshotId: "corp-current",
      },
      participantBDecks: {
        runnerDeckSnapshotId: "runner-participant-b",
        corpDeckSnapshotId: "corp-participant-b",
      },
    });
  });

  it("does not revive removed top-level deck compatibility fields", () => {
    expect(
      deckSelectionFromBody({
        runnerDeckSnapshotId: "runner-legacy",
        corpDeckSnapshotId: "corp-legacy",
        participantADecks: {
          runnerDeckSnapshotId: 7,
          corpDeckSnapshotId: null,
        },
        participantBDecks: { ownerAccountId: "forged-owner" },
      }),
    ).toEqual({});
  });
});
