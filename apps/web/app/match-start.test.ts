import { createTranslator } from "use-intl/core";
import de from "../messages/de.json";
import { describe, expect, it } from "vitest";
import {
  MATCH_FORMAT_OPTIONS,
  isAiDeckPolicyAvailable,
  deriveMatchStart,
  matchCardPoolCardLabel,
  matchCardPoolFromSelection,
  matchCardPoolIncludes,
  matchFormatCardLabel,
  matchStartLobbyBlocksSetup,
  matchStartPlayerClockLabel,
  matchStartSummary,
  parseJoinLinkInput,
  playModeCardLabel,
} from "./match-start";

describe("V1.0.4 match start derivation", () => {
  it("keeps Human-vs-Human side assignment server-readable", () => {
    expect(
      deriveMatchStart({
        playMode: "human_vs_human",
        humanSideSelection: "random",
        humanAiSideSelection: "random",
      }),
    ).toMatchObject({
      technicalMode: "human_vs_human",
      hasAiOpponent: false,
      hostSide: "random",
      createRequest: { mode: "human_vs_human", hostSide: "random" },
    });
    expect(
      deriveMatchStart({
        playMode: "human_vs_human",
        humanSideSelection: "runner",
        humanAiSideSelection: "random",
      }).createRequest,
    ).toEqual({
      mode: "human_vs_human",
      hostSide: "runner",
    });
    expect(
      deriveMatchStart({
        playMode: "human_vs_human",
        humanSideSelection: "corp",
        humanAiSideSelection: "random",
      }).createRequest,
    ).toEqual({
      mode: "human_vs_human",
      hostSide: "corp",
    });
  });

  it("keeps Human-vs-AI random side assignment on the server", () => {
    expect(
      deriveMatchStart({
        playMode: "human_vs_ai",
        humanSideSelection: "random",
        humanAiSideSelection: "runner",
      }),
    ).toMatchObject({
      technicalMode: "human_runner_vs_corp_ai",
      hasAiOpponent: true,
      createRequest: { playMode: "human_vs_ai", humanSide: "runner" },
    });
    expect(
      deriveMatchStart({
        playMode: "human_vs_ai",
        humanSideSelection: "random",
        humanAiSideSelection: "corp",
      }),
    ).toMatchObject({
      technicalMode: "human_corp_vs_runner_ai",
      hasAiOpponent: true,
      createRequest: { playMode: "human_vs_ai", humanSide: "corp" },
    });
    const random = deriveMatchStart({
      playMode: "human_vs_ai",
      humanSideSelection: "random",
      humanAiSideSelection: "random",
    });
    expect(random.technicalMode).toBeUndefined();
    expect(random).toMatchObject({
      hostSide: "random",
      createRequest: {
        playMode: "human_vs_ai",
        humanSide: "random",
        hostSide: "random",
      },
    });
  });

  it("routes AI-vs-AI to the persisted observable match path", () => {
    expect(
      deriveMatchStart({
        playMode: "ai_vs_ai",
        humanSideSelection: "random",
        humanAiSideSelection: "random",
      }),
    ).toMatchObject({
      technicalMode: "ai_vs_ai",
      hostSide: "runner",
      createRequest: { mode: "ai_vs_ai", hostSide: "runner" },
    });
    expect(MATCH_FORMAT_OPTIONS).toEqual([
      "fixed_pairing_repeat",
      "two_game_side_swap",
    ]);
  });

  it("labels V1.1.2 play mode and format cards without changing technical modes", () => {
    expect(playModeCardLabel("human_vs_human")).toMatchObject({
      title: "Mensch gegen Mensch",
      description: expect.stringMatching(/\bLink\b/u),
    });
    expect(playModeCardLabel("human_vs_ai")).toMatchObject({
      title: "Mensch gegen Computer",
      description: expect.stringMatching(/Computergegner/u),
    });
    expect(playModeCardLabel("ai_vs_ai")).toMatchObject({
      title: "Computer gegen Computer",
      description: expect.stringMatching(/Computer gegen Computer/u),
    });
    expect(matchFormatCardLabel("rules_match")).toMatchObject({
      title: "Einzelspiel",
      description: expect.stringMatching(/7\s+Agendapunkte/u),
    });
    expect(matchFormatCardLabel("two_game_side_swap")).toMatchObject({
      title: "Seitenwechsel",
      description: expect.stringMatching(/2[–-]6\s+Spiele/u),
    });
    expect(matchFormatCardLabel("fixed_pairing_repeat")).toMatchObject({
      title: "Feste Seiten",
      description: expect.stringMatching(/1[–-]6\s+Spiele/u),
    });
    expect(matchCardPoolCardLabel("originalset")).toMatchObject({
      title: "Nur Originalset",
      description: expect.stringMatching(/Originalset/u),
    });
    expect(matchCardPoolCardLabel("originalset_classic")).toMatchObject({
      title: "Originalset & Classic",
      description: expect.stringMatching(/gewählten Sets/u),
    });
    expect(matchCardPoolCardLabel("originalset_proteus")).toMatchObject({
      title: "Originalset & Proteus",
      description: expect.stringMatching(/gewählten Sets/u),
    });
    expect(matchCardPoolCardLabel("originalset_classic_proteus")).toMatchObject({
      title: "Originalset & Classic & Proteus",
      description: expect.stringMatching(/gewählten Sets/u),
    });
  });

  it("maps compact card-pool addon toggles to the existing technical pool ids", () => {
    expect(
      matchCardPoolFromSelection({
        "originalset-v1": true,
        classic: false,
        proteus: false,
        "maintenance-window": false,
      }),
    ).toBe("originalset");
    expect(
      matchCardPoolFromSelection({
        "originalset-v1": true,
        classic: true,
        proteus: false,
        "maintenance-window": false,
      }),
    ).toBe("originalset_classic");
    expect(
      matchCardPoolFromSelection({
        "originalset-v1": true,
        classic: false,
        proteus: true,
        "maintenance-window": false,
      }),
    ).toBe("originalset_proteus");
    expect(
      matchCardPoolFromSelection({
        "originalset-v1": true,
        classic: true,
        proteus: true,
        "maintenance-window": false,
      }),
    ).toBe("originalset_classic_proteus");
    expect(
      matchCardPoolIncludes("originalset_classic_proteus", "classic"),
    ).toBe(true);
    expect(matchCardPoolIncludes("originalset_proteus", "classic")).toBe(false);
    expect(matchCardPoolIncludes("originalset_proteus", "proteus")).toBe(true);
  });

  it("labels and produces selected pools without the Original Set", () => {
    expect(
      matchCardPoolFromSelection({ "originalset-v1": false, proteus: true }),
    ).toBe("proteus");
    expect(matchCardPoolCardLabel("proteus")).toEqual({
      title: "Nur Proteus",
      description: "Nur Karten aus Proteus werden zugelassen",
    });
    expect(matchCardPoolCardLabel("classic_maintenance-window").title).toBe(
      "Classic & Wartungsfenster",
    );
  });

  it("parses Join-Links and ignores unknown query parameters", () => {
    expect(
      parseJoinLinkInput(
        "https://netgrid.local/?matchId=match_123&joinToken=join_456&x=1",
      ),
    ).toEqual({
      matchId: "match_123",
      joinToken: "join_456",
    });
    expect(
      parseJoinLinkInput("/?matchId=local_match&joinToken=local_token"),
    ).toEqual({
      matchId: "local_match",
      joinToken: "local_token",
    });
    expect(parseJoinLinkInput("not a join link")).toBeNull();
    expect(parseJoinLinkInput("ftp://example.invalid/?matchId=m&joinToken=t")).toBeNull();
    expect(parseJoinLinkInput("?matchId=missing-token")).toBeNull();
  });

  it("builds a side-safe match start summary without token or deck details", () => {
    const summary = matchStartSummary({
      playMode: "human_vs_human",
      matchFormat: "rules_match",
      matchCardPool: "originalset_classic_proteus",
      humanSideSelection: "random",
      humanAiSideSelection: "random",
    });

    expect(summary).toContain("Mensch gegen Mensch");
    expect(summary).toContain("Seite wird ausgelost");
    expect(summary).toContain("Einzelspiel bis 7 Agendapunkte");
    expect(summary).toContain("Kartenpool: Originalset & Classic & Proteus");
    expect(summary.join(" ")).not.toMatch(/token|hash|deck_/i);
  });

  it("summarizes KI deck reuse without exposing deck details", () => {
    const summary = matchStartSummary({
      playMode: "human_vs_ai",
      matchFormat: "rules_match",
      matchCardPool: "originalset",
      humanSideSelection: "random",
      humanAiSideSelection: "runner",
      aiDeckPolicy: "same_as_participant_a",
    });

    expect(summary).toContain("Der Computer nutzt dieselben Decks wie du.");
    expect(summary.join(" ")).not.toMatch(/token|hash|deck_/i);
  });

  it("includes the selected series length in the safe start summary", () => {
    const summary = matchStartSummary({
      playMode: "human_vs_ai",
      matchFormat: "two_game_side_swap",
      seriesGamesPlanned: 5,
      matchCardPool: "originalset_classic",
      humanSideSelection: "random",
      humanAiSideSelection: "random",
    });

    expect(summary).toContain("Seitenwechsel · 5 Spiele");
  });

  it("summarizes a repeated fixed pairing without implying a side swap", () => {
    const summary = matchStartSummary({
      playMode: "ai_vs_ai",
      matchFormat: "fixed_pairing_repeat",
      seriesGamesPlanned: 6,
      matchCardPool: "originalset",
      humanSideSelection: "random",
      humanAiSideSelection: "random",
    });

    expect(summary).toContain("Feste Seiten · 6 Spiele");
    expect(summary.join(" ")).not.toContain("Seitenwechsel");
  });

  it.each([
    "selected",
    "same_as_participant_a",
    "fixed",
    "seeded_random",
  ] as const)("supports %s AI decks with and without Proteus", (policy) => {
    expect(isAiDeckPolicyAvailable(policy, "originalset")).toBe(true);
    expect(isAiDeckPolicyAvailable(policy, "originalset_proteus")).toBe(true);
    expect(isAiDeckPolicyAvailable(policy, "originalset_classic_proteus")).toBe(
      true,
    );
  });

  it("does not let terminal lobby statuses block the match-start setup", () => {
    expect(matchStartLobbyBlocksSetup("pending")).toBe(true);
    expect(matchStartLobbyBlocksSetup("ready_check")).toBe(true);
    expect(matchStartLobbyBlocksSetup("countdown")).toBe(true);
    expect(matchStartLobbyBlocksSetup("cancelled")).toBe(false);
    expect(matchStartLobbyBlocksSetup("abandoned")).toBe(false);
    expect(matchStartLobbyBlocksSetup("finished")).toBe(false);
    expect(matchStartLobbyBlocksSetup("forfeited")).toBe(false);
  });

  it("labels the grace reset rule only for active clocks with a grace period", () => {
    const t = createTranslator({
      locale: "de",
      messages: de,
      namespace: "MatchStart.lobby",
    });
    const clock = {
      mode: "player_clock",
      startingTimeMs: 20 * 60_000,
      gracePeriodMs: 15_000,
    } as const;
    expect(matchStartPlayerClockLabel(undefined, t)).toBe("Ohne Spielerzeit");
    expect(matchStartPlayerClockLabel({ mode: "none" }, t)).toBe("Ohne Spielerzeit");
    expect(matchStartPlayerClockLabel(clock, t)).toBe(
      "Spielerzeit 20 Min · 15 s Kulanz bei Spielerwechsel",
    );
    expect(matchStartPlayerClockLabel({ ...clock, graceReset: "action" }, t)).toBe(
      "Spielerzeit 20 Min · 15 s Kulanz je Aktion",
    );
    expect(matchStartPlayerClockLabel({ ...clock, gracePeriodMs: 0 }, t)).toBe(
      "Spielerzeit 20 Min",
    );
  });
});
