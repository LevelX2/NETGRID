import { describe, expect, it } from "vitest";
import { accountMatchStartPreferencesFromUi } from "./account-match-start-preferences";

describe("account match-start preference projection", () => {
  it("keeps only the allowed match-start configuration and durable deck references", () => {
    const preferences = accountMatchStartPreferencesFromUi({
      visibility: {
        lobbyAccess: "pin",
        aiGamePublic: false,
        spectatorsAllowed: false,
        replaySharing: "view",
      },
      rulesFormatId: "unlimited" as const,
      playMode: "human_vs_ai",
      humanSideSelection: "random",
      humanAiSideSelection: "runner",
      matchFormat: "fixed_pairing_repeat",
      seriesGamesPlanned: 3,
      matchCardPool: "originalset_proteus",
      traceRulesProfile: "modern_open",
      runnerDifficulty: "hard",
      corpDifficulty: "normal",
      aiDeckPolicy: "selected",
      aiDecks: {
        runner: { kind: "account", cloudDeckId: "ai_runner" },
        corp: { kind: "random_standard" },
      },
      countdownSeconds: 5,
      playerClockMode: "player_clock",
      playerClockMinutes: 20,
      playerClockGraceSeconds: 10,
      playerClockGraceReset: "action",
      runnerDeckSource: "local",
      corpDeckSource: "snapshot",
      selectedRunnerSnapshotId: "ignored",
      selectedCorpSnapshotId: "standard_corp_snapshot",
      selectedRunnerLocalDeckId: "cloud_runner",
      selectedCorpLocalDeckId: "ignored",
      runnerSnapshots: [],
      corpSnapshots: [
        {
          deckSnapshotId: "different_corp_snapshot",
          sourceDeckId: "different_corp",
          name: "Same deck name",
        },
        {
          deckSnapshotId: "standard_corp_snapshot",
          sourceDeckId: "standard_corp",
          name: "Same deck name",
        },
      ] as never,
      ...{
        seed: "synthetic-legacy",
        sessionToken: "synthetic-private",
        testSetupMode: true,
        participantBRunnerDeckSource: "local",
      },
    });

    expect(preferences).toMatchObject({
      playerClockGraceReset: "action",
      visibility: {
        lobbyAccess: "pin",
        aiGamePublic: false,
        spectatorsAllowed: false,
        replaySharing: "view",
      },
      playMode: "human_vs_ai",
      humanAiSideSelection: "runner",
      matchFormat: "fixed_pairing_repeat",
      rulesFormatId: "unlimited",
      matchCardPool: "originalset_proteus",
      seriesGamesPlanned: 3,
      traceRulesProfile: "modern_open",
      runnerDeck: { kind: "account", cloudDeckId: "cloud_runner" },
      aiDecks: {
        runner: { kind: "account", cloudDeckId: "ai_runner" },
        corp: { kind: "random_standard" },
      },
      corpDeck: { kind: "standard", standardDeckId: "standard_corp" },
    });
    expect(JSON.stringify(preferences)).not.toMatch(
      /seed|participantB|sessionToken|testSetup/i,
    );
  });
});
