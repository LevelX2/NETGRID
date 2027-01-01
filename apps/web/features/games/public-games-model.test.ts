import { describe, expect, it } from "vitest";

import type {
  ApiGameResultReason,
  ApiPublicMatchListEntry,
} from "@netgrid/shared";
import {
  aiParticipantNames,
  canRejoinPublicMatch,
  filterAndSortPublicMatches,
  parsePublicGamesSettings,
  publicGamesFilterLabel,
  publicMatchConclusion,
  publicMatchParticipants,
  publicMatchResultScore,
  shouldRefreshPublicGames,
  type PublicGamesFilter,
} from "./public-games-model";

describe("AI names in public games and replays", () => {
  const labels = { runner: "Runner IA", corp: "Corp IA" };
  it.each([
    ["human_vs_human", {}],
    ["human_runner_vs_corp_ai", { corp: "Corp IA" }],
    ["human_corp_vs_runner_ai", { runner: "Runner IA" }],
    ["ai_vs_ai", labels],
  ] as const)("only labels AI seats in %s", (mode, expected) => {
    expect(aiParticipantNames(mode, labels)).toEqual(expected);
  });
  it("preserves known program names only on actual computer seats and normalizes historical generic names", () => {
    const labels = { runner: "Bot du Runner", corp: "Bot de la Corpo" };
    const named = { runner: "Maestro 0.1", corp: "Oldboy 0.9" };
    expect(aiParticipantNames("human_vs_human", labels, named)).toEqual({});
    expect(aiParticipantNames("human_runner_vs_corp_ai", labels, named)).toEqual({ corp: "Oldboy 0.9" });
    expect(aiParticipantNames("human_runner_vs_corp_ai", labels, { corp: "OldBoy 0.9" })).toEqual({ corp: "Oldboy 0.9" });
    expect(aiParticipantNames("human_corp_vs_runner_ai", labels, named)).toEqual({ runner: "Bot du Runner" });
    expect(aiParticipantNames("ai_vs_ai", labels, { runner: "Runner-KI", corp: "Maestro 0.1" })).toEqual({ runner: "Bot du Runner", corp: "Maestro 0.1" });
    expect(aiParticipantNames("ai_vs_ai", labels, { runner: "Runner-KI", corp: "Corp-KI" })).toEqual(labels);
  });
});

function entry(
  matchId: string,
  status: ApiPublicMatchListEntry["status"],
  updatedAt: string,
): ApiPublicMatchListEntry {
  return {
    matchId,
    status,
    matchMode: "human_vs_human",
    matchFormat: "single_game",
    cardPool: "originalset",
    createdAt: "2026-07-20T09:00:00.000Z",
    updatedAt,
    participantNames: {},
  };
}

describe("public games model", () => {
  it("restores only complete, valid list settings from the session", () => {
    const selection = { kind: "all", filter: "active", collapsedStatuses: ["open", "finished"] };
    expect(parsePublicGamesSettings(JSON.stringify(selection))).toEqual(selection);
    for (const field of Object.keys(selection)) {
      expect(() =>
        parsePublicGamesSettings(JSON.stringify({ ...selection, [field]: "unknown" })),
      ).toThrow("invalid_public_games_settings");
    }
    for (const collapsedStatuses of [["typo"], ["active", "active"], [1], undefined]) {
      expect(() => parsePublicGamesSettings(JSON.stringify({ ...selection, collapsedStatuses })))
        .toThrow("invalid_public_games_settings");
    }
  });

  it("migrates the previous valid view preference without losing the filters", () => {
    expect(parsePublicGamesSettings(JSON.stringify({ kind: "mixed", filter: "active", viewMode: "compact" })))
      .toEqual({ kind: "mixed", filter: "active", collapsedStatuses: ["finished"] });
    expect(parsePublicGamesSettings(JSON.stringify({ kind: "all", filter: "finished", viewMode: "detailed" })))
      .toEqual({ kind: "all", filter: "finished", collapsedStatuses: [] });
  });

  it("orders open before active before finished and uses newest update within each group", () => {
    const result = filterAndSortPublicMatches(
      [
        entry("finished", "finished", "2026-07-20T12:00:00.000Z"),
        entry("open-old", "open", "2026-07-20T10:00:00.000Z"),
        entry("active", "active", "2026-07-20T13:00:00.000Z"),
        entry("open-new", "open", "2026-07-20T11:00:00.000Z"),
      ],
      "all",
    );

    expect(result.map((candidate) => candidate.matchId)).toEqual([
      "open-new",
      "open-old",
      "active",
      "finished",
    ]);
  });

  it.each<[PublicGamesFilter, string]>([
    ["all", "Alle"],
    ["open", "Offen"],
    ["active", "Laufend"],
    ["finished", "Abgeschlossen"],
  ])("filters and labels %s", (filter, label) => {
    const entries = [
      entry("open", "open", "2026-07-20T10:00:00.000Z"),
      entry("active", "active", "2026-07-20T11:00:00.000Z"),
      entry("finished", "finished", "2026-07-20T12:00:00.000Z"),
    ];
    const result = filterAndSortPublicMatches(entries, filter);

    expect(publicGamesFilterLabel(filter)).toBe(label);
    expect(result).toHaveLength(filter === "all" ? 3 : 1);
    if (filter !== "all") expect(result[0]?.status).toBe(filter);
  });

  it("keeps match points and agenda points as distinct result scores", () => {
    const finished = entry("finished", "finished", "2026-07-20T12:00:00.000Z");
    finished.result = {
      schemaVersion: "netgrid-match-result-v1",
      matchId: finished.matchId,
      matchStatus: "finished",
      matchMode: finished.matchMode,
      matchFormat: finished.matchFormat,
      finishedAt: finished.updatedAt,
      startedAt: finished.createdAt,
      winner: "runner",
      winnerSide: "runner",
      reason: "agenda_points",
      runner: {
        displayName: "Runner",
        agendaPoints: 7,
        matchPoints: 10,
      },
      corp: {
        displayName: "Korp",
        agendaPoints: 3,
        matchPoints: 3,
      },
      actionCount: 12,
      runCount: 4,
      finalStateHash: "hash",
    };

    expect(publicMatchResultScore(finished)).toMatchObject({
      matchPoints: "10 : 3",
      agendaPoints: "7 : 3",
    });
  });

  it("does not infer missing match points from the winner or agenda score", () => {
    const finished = entry(
      "legacy-finished",
      "finished",
      "2026-07-20T12:00:00.000Z",
    );
    finished.result = {
      schemaVersion: "netgrid-match-result-v1",
      matchId: finished.matchId,
      matchStatus: "finished",
      matchMode: finished.matchMode,
      matchFormat: finished.matchFormat,
      finishedAt: finished.updatedAt,
      startedAt: finished.createdAt,
      winner: "corp",
      winnerSide: "corp",
      reason: "agenda_points",
      runner: { displayName: "Runner", agendaPoints: 2 },
      corp: { displayName: "Korp", agendaPoints: 7 },
      actionCount: 15,
      runCount: 3,
      finalStateHash: "legacy-hash",
    };

    expect(publicMatchResultScore(finished)).toMatchObject({
      agendaPoints: "2 : 7",
    });
    expect(publicMatchResultScore(finished)).not.toHaveProperty("matchPoints");
    expect(
      publicMatchResultScore(
        entry("active", "active", "2026-07-20T12:00:00.000Z"),
      ),
    ).toBeNull();
  });

  it("distinguishes agenda results from a participant forfeit", () => {
    const finished = entry(
      "regular-finished",
      "finished",
      "2026-07-20T12:00:00.000Z",
    );
    finished.result = resultSnapshot(finished, {
      winner: "runner",
      winnerSide: "runner",
      reason: "agenda_points",
    });
    expect(publicMatchConclusion(finished)).toMatchObject({
      kind: "agenda_points",
      label: "Sieg durch Agenda-Punkte",
      compactLabel: "Agenda-Sieg",
    });

    const forfeited = entry(
      "forfeited",
      "finished",
      "2026-07-20T12:10:00.000Z",
    );
    forfeited.result = resultSnapshot(forfeited, {
      matchStatus: "forfeited",
      winner: "corp",
      winnerSide: "corp",
      loserSide: "runner",
      reason: "forfeit",
      runnerDisplayName: "Teilnehmer A",
    });
    expect(publicMatchConclusion(forfeited)).toMatchObject({
      kind: "forfeit",
      label: "Aufgegeben von Teilnehmer A (Runner)",
      compactLabel: "Aufgabe: Teilnehmer A",
    });
  });

  it.each<[ApiGameResultReason, "runner" | "corp" | "draw", string, string]>([
    ["flatline", "corp", "Sieg durch Flatline des Runners", "Flatline"],
    [
      "corp_deck_empty",
      "runner",
      "Sieg, weil die Korp nicht mehr aus F&E ziehen konnte",
      "F&E leer",
    ],
    [
      "bad_publicity_7",
      "runner",
      "Sieg durch 7 Bad Publicity der Korp",
      "Bad Publicity",
    ],
    [
      "card_effect",
      "corp",
      "Sieg durch einen Karteneffekt",
      "Karteneffekt",
    ],
    ["draw", "draw", "Unentschieden", "Unentschieden"],
    ["unknown", "draw", "Abschlussart unbekannt", "Unbekannter Abschluss"],
  ])(
    "maps %s to its authoritative detailed and compact conclusion",
    (reason, winner, label, compactLabel) => {
      const finished = entry(
        `finished-${reason}`,
        "finished",
        "2026-07-20T12:00:00.000Z",
      );
      finished.result = resultSnapshot(finished, {
        winner,
        ...(winner === "draw" ? {} : { winnerSide: winner }),
        reason,
      });

      expect(publicMatchConclusion(finished)).toMatchObject({
        kind: reason,
        label,
        compactLabel,
      });
    },
  );

  it("marks exactly the authoritative participant as winner even when names and scores cannot distinguish them", () => {
    const finished = entry(
      "same-name-finished",
      "finished",
      "2026-07-20T12:00:00.000Z",
    );
    finished.result = resultSnapshot(finished, {
      winner: "corp",
      winnerSide: "corp",
      reason: "flatline",
      runnerDisplayName: "Alex",
      corpDisplayName: "Alex",
    });
    finished.result.runner.agendaPoints = 6;
    finished.result.corp.agendaPoints = 0;

    expect(publicMatchParticipants(finished).map(({ side, displayName, isWinner }) => ({ side, displayName, isWinner }))).toEqual([
      { side: "runner", displayName: "Alex", isWinner: false },
      { side: "corp", displayName: "Alex", isWinner: true },
    ]);
  });

  it("marks no participant for a draw and uses the list winner only as a historical side fallback", () => {
    const drawn = entry("drawn", "finished", "2026-07-20T12:00:00.000Z");
    drawn.result = resultSnapshot(drawn, {
      winner: "draw",
      reason: "draw",
      runnerDisplayName: "Alice",
      corpDisplayName: "Bob",
    });
    expect(
      publicMatchParticipants(drawn).map(({ isWinner }) => isWinner),
    ).toEqual([false, false]);

    const historical = entry(
      "historical",
      "finished",
      "2026-07-20T12:05:00.000Z",
    );
    historical.winner = "runner";
    historical.participantNames = { runner: "Alice", corp: "Bob" };
    expect(publicMatchParticipants(historical).map(({ side, displayName, isWinner }) => ({ side, displayName, isWinner }))).toEqual([
      { side: "runner", displayName: "Alice", isWinner: true },
      { side: "corp", displayName: "Bob", isWinner: false },
    ]);
  });

  it("uses the authoritative winner only as a legacy fallback for terminal loser reasons", () => {
    const expired = entry("expired", "finished", "2026-07-20T12:20:00.000Z");
    expired.result = resultSnapshot(expired, {
      matchStatus: "forfeited",
      winner: "runner",
      winnerSide: "runner",
      reason: "time_expired",
      corpDisplayName: "Teilnehmer B",
    });
    expect(publicMatchConclusion(expired)).toMatchObject({
      kind: "time_expired",
      label: "Zeit abgelaufen bei Teilnehmer B (Korp)",
      compactLabel: "Zeit: Teilnehmer B",
    });

    const unknown = entry("unknown", "finished", "2026-07-20T12:30:00.000Z");
    unknown.result = resultSnapshot(unknown, {
      winner: "draw",
      reason: "unknown",
    });
    expect(publicMatchConclusion(unknown)).toMatchObject({
      kind: "unknown",
      label: "Abschlussart unbekannt",
      compactLabel: "Unbekannter Abschluss",
    });
  });

  it("refreshes the visible setup list even when a local recovery session exists", () => {
    expect(
      shouldRefreshPublicGames({
        hasActivePlayerView: false,
        entryTab: "games",
        activeMatchWorkspace: "game",
      }),
    ).toBe(true);
  });

  it("uses the active workspace only while rendering an active player view", () => {
    expect(
      shouldRefreshPublicGames({
        hasActivePlayerView: true,
        entryTab: "games",
        activeMatchWorkspace: "game",
      }),
    ).toBe(false);
    expect(
      shouldRefreshPublicGames({
        hasActivePlayerView: true,
        entryTab: "play",
        activeMatchWorkspace: "games",
      }),
    ).toBe(true);
  });

  it("allows account rejoin only for an active match from the private account capability list", () => {
    const match = entry("own-active", "active", "2026-07-20T11:00:00.000Z");
    expect(canRejoinPublicMatch(match, new Set([match.matchId]))).toBe(true);
    expect(canRejoinPublicMatch(match, new Set())).toBe(false);
    expect(canRejoinPublicMatch(match, new Set(["foreign-active"]))).toBe(false);
    expect(
      canRejoinPublicMatch(
        entry("own-finished", "finished", "2026-07-20T12:00:00.000Z"),
        new Set(["own-finished"]),
      ),
    ).toBe(false);
  });
});

function resultSnapshot(
  match: ApiPublicMatchListEntry,
  overrides: {
    matchStatus?: "finished" | "forfeited";
    winner: "runner" | "corp" | "draw";
    winnerSide?: "runner" | "corp";
    loserSide?: "runner" | "corp";
    reason: ApiGameResultReason;
    runnerDisplayName?: string;
    corpDisplayName?: string;
  },
): NonNullable<ApiPublicMatchListEntry["result"]> {
  return {
    schemaVersion: "netgrid-match-result-v1",
    matchId: match.matchId,
    matchStatus: overrides.matchStatus ?? "finished",
    matchMode: match.matchMode,
    matchFormat: match.matchFormat,
    finishedAt: match.updatedAt,
    startedAt: match.createdAt,
    winner: overrides.winner,
    ...(overrides.winnerSide ? { winnerSide: overrides.winnerSide } : {}),
    ...(overrides.loserSide ? { loserSide: overrides.loserSide } : {}),
    reason: overrides.reason,
    runner: {
      displayName: overrides.runnerDisplayName ?? "Runner",
      agendaPoints: 7,
      matchPoints: overrides.winner === "runner" ? 10 : 0,
    },
    corp: {
      displayName: overrides.corpDisplayName ?? "Korp",
      agendaPoints: 3,
      matchPoints: overrides.winner === "corp" ? 10 : 3,
    },
    actionCount: 12,
    runCount: 4,
    finalStateHash: "hash",
  };
}

it("combines status with both human vs AI sides independently of public defaults", () => {
  const game = entry("human", "active", "2026-07-01");
  const games: ApiPublicMatchListEntry[] = [
    game,
    { ...game, matchId: "corp", matchMode: "human_corp_vs_runner_ai" },
    { ...game, matchId: "runner", matchMode: "human_runner_vs_corp_ai" },
    { ...game, matchId: "ai", matchMode: "ai_vs_ai" },
    {
      ...game,
      matchId: "ended",
      status: "finished",
      matchMode: "human_runner_vs_corp_ai",
    },
  ];
  expect(
    filterAndSortPublicMatches(games, "active", "mixed").map((x) => x.matchId),
  ).toEqual(["corp", "runner"]);
  expect(filterAndSortPublicMatches(games, "all", "human_vs_human").map((candidate) => candidate.matchId)).toEqual(["human"]);
  expect(
    filterAndSortPublicMatches(games, "active", "ai_vs_ai").map(
      (x) => x.matchId,
    ),
  ).toEqual(["ai"]);
});
