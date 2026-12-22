import {
  DEMO_DECKS,
  isCardDefinitionId,
  type CardDefinitionId,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "@netgrid/engine";
import type {
  CardInstanceId,
  GameState,
  PublicGameEvent,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  buildSpectatorProjectionV1,
  SPECTATOR_PROJECTION_V1_SCHEMA,
  type SpectatorProjectionV1,
} from "./spectator-projection";
import type { EventRecord, StateSnapshot, StoredMatch } from "./multiplayer";
import {
  INITIAL_STATE_SNAPSHOT_ID,
  preActionStateSnapshotId,
  type StateSnapshotId,
} from "./state-snapshot-id";

describe("SpectatorProjectionV1 leakscan harness", () => {
  it("builds a named versioned spectator projection without player, replay, token or hidden-card payload leaks", () => {
    const { record, secrets } = spectatorFixture();
    const projection = buildSpectatorProjectionV1(record, { eventCursor: 2 });

    expect(projection.schemaVersion).toBe(SPECTATOR_PROJECTION_V1_SCHEMA);
    expect(projection.kind).toBe("private_spectator_live_v1");
    expect(projection.cursor).toEqual({ eventCursor: 2, stateVersion: 2 });
    expect(
      projection.board.servers.find((server) => server.id === "r1")?.rootSlots,
    ).toEqual([{ slot: 0, visibility: "hidden" }]);
    expect(leakFindings(projection, secrets)).toEqual([]);
  });

  it("keeps delayed cursor projections free of board and event data from cursor N+1", () => {
    const { record, secrets } = spectatorFixture();

    const delayed = buildSpectatorProjectionV1(record, {
      kind: "delayed_public_spectator_v1",
      eventCursor: 2,
    });
    const current = buildSpectatorProjectionV1(record, {
      kind: "delayed_public_spectator_v1",
      eventCursor: 3,
    });

    expect(JSON.stringify(delayed)).not.toContain("r2");
    expect(JSON.stringify(delayed)).not.toContain("future_public_marker");
    expect(current.board.servers.some((server) => server.id === "r2")).toBe(
      true,
    );
    expect(
      current.events.some((event) => event.type === "future_public_marker"),
    ).toBe(true);
    expect(leakFindings(delayed, secrets)).toEqual([]);
    expect(leakFindings(current, secrets)).toEqual([]);
  });

  it("shows a real mandatory draw at its public cursor without identifying the card", () => {
    const { record, secrets } = spectatorFixture();
    const before = createGameAfterSetup({
      matchId: record.match.matchId,
      seed: "spectator-native-mandatory-draw",
      runnerDeck: DEMO_DECKS.demo_runner_008,
      corpDeck: DEMO_DECKS.demo_corp_008,
    });
    const draw = getLegalActions(before, "corp").find(
      (action) => action.type === "mandatory_draw",
    );
    if (!draw) throw new Error("Missing mandatory-draw fixture offer");
    const result = applyAction(
      before,
      {
        matchId: before.matchId,
        side: "corp",
        actionId: draw.actionId,
        clientKnownStateVersion: before.stateVersion,
      },
      { publicEventsMode: "latest" },
    );
    if (!result.ok) throw new Error("Mandatory-draw fixture failed");
    expect(result.publicEvents).toHaveLength(1);
    const drawnCard = result.state.corp.hq.find(
      (id) => !before.corp.hq.includes(id),
    );
    if (!drawnCard) throw new Error("Missing drawn fixture card");
    const event = result.publicEvents[0]!;
    const afterDraw: StoredMatch = {
      ...record,
      gameState: result.state,
      eventLog: [eventRecord(before.matchId, event, true)],
      stateSnapshots: [
        snapshot(before.matchId, before, 1, INITIAL_STATE_SNAPSHOT_ID),
        snapshot(
          before.matchId,
          result.state,
          2,
          preActionStateSnapshotId(result.state.stateVersion + 1),
        ),
      ],
    };
    const delayed = buildSpectatorProjectionV1(afterDraw, {
      kind: "delayed_public_spectator_v1",
      eventCursor: before.stateVersion,
    });
    const published = buildSpectatorProjectionV1(afterDraw, {
      kind: "delayed_public_spectator_v1",
      eventCursor: result.state.stateVersion,
    });

    expect(delayed.cursor.stateVersion).toBe(before.stateVersion);
    expect(delayed.events).toEqual([]);
    expect(delayed.board.corp.hiddenGripOrHqCount).toBe(before.corp.hq.length);
    expect(delayed.board.corp.hiddenDrawPileCount).toBe(before.corp.rd.length);
    expect(published.cursor.stateVersion).toBe(before.stateVersion + 1);
    expect(published.board.corp.hiddenGripOrHqCount).toBe(
      before.corp.hq.length + 1,
    );
    expect(published.board.corp.hiddenDrawPileCount).toBe(
      before.corp.rd.length - 1,
    );
    expect(published.events).toMatchObject([
      {
        eventId: event.eventId,
        eventFamily: "mandatory_draw",
        stateVersionBefore: before.stateVersion,
        stateVersionAfter: before.stateVersion + 1,
        stateHashAfter: event.stateHashAfter,
      },
    ]);
    expect(
      leakFindings(delayed, [...secrets, JSON.stringify(drawnCard)]),
    ).toEqual([]);
    expect(
      leakFindings(published, [...secrets, JSON.stringify(drawnCard)]),
    ).toEqual([]);
  });

  it("rejects delayed cursor projections when no safe historical snapshot exists", () => {
    const { record } = spectatorFixture();
    const withoutHistoricalSnapshot = {
      ...record,
      stateSnapshots: record.stateSnapshots.filter(
        (snapshot) => snapshot.stateVersion > 2,
      ),
    };

    expect(() =>
      buildSpectatorProjectionV1(withoutHistoricalSnapshot, {
        kind: "delayed_public_spectator_v1",
        eventCursor: 2,
      }),
    ).toThrow("spectator_projection_cursor_snapshot_missing");
  });

  it("rebuilds the same spectator projection for the same reconnect cursor without PlayerView fallback", () => {
    const { record, secrets } = spectatorFixture();

    const firstReconnect = buildSpectatorProjectionV1(record, {
      eventCursor: 2,
    });
    const secondReconnect = buildSpectatorProjectionV1(record, {
      eventCursor: 2,
    });

    expect(secondReconnect).toEqual(firstReconnect);
    expect(JSON.stringify(firstReconnect)).not.toMatch(
      /playerView|legalActions|pendingChoice/i,
    );
    expect(leakFindings(firstReconnect, secrets)).toEqual([]);
  });
});

function spectatorFixture(): { record: StoredMatch; secrets: string[] } {
  const matchId = "match_spectator_projection_v1";
  const base = createGameAfterSetup({
    matchId,
    seed: "spectator-projection-v1",
    runnerDeck: DEMO_DECKS.demo_runner_008,
    corpDeck: DEMO_DECKS.demo_corp_008,
    agendaPointsToWin: 7,
  });
  const initial = structuredClone(base);
  const hiddenState = structuredClone(base);
  hiddenState.stateVersion = 2;
  const hiddenAgendaId = putCorpRootInRemote(hiddenState, "r1", 588);
  hiddenState.pendingChoice = {
    choiceId: "choice_spectator_hidden",
    side: "runner",
    source: "spectator_hidden_fixture",
    prompt: "Private Simple Agenda choice",
    kind: "select_option",
    options: [
      {
        id: "secret-simple-agenda",
        label: "Simple Agenda",
        value: hiddenAgendaId,
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: hiddenState.stateVersion,
    visibility: "private_to_side",
  };

  const futureState = structuredClone(hiddenState);
  futureState.stateVersion = 3;
  putCorpRootInRemote(futureState, "r2", 594);
  futureState.runner.credits += 1;

  const eventLog: EventRecord[] = [
    eventRecord(
      matchId,
      {
        eventId: 2,
        type: "access_card",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        stateHashAfter: hashState(hiddenState),
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
          title: "Simple Agenda",
          cardDefinitionId: 588,
          privatePayload: {
            runner: { cardInstances: hiddenState.cardInstances },
          },
          sessionToken: "raw_session_secret",
          reconnectToken: "raw_reconnect_secret",
          joinToken: "raw_join_secret",
          tokenHash:
            "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
          decklist: [588],
          deckHash: "deck:secret-hash",
          AIInput: { side: "runner" },
          DecisionDebug: { local_analysis: true },
          exploitSuggestions: ["play hidden agenda"],
          randomDrawRecords: [{ counter: 7, value: 42 }],
          localPath: "C:\\Projekte\\NETGRID\\secret.txt",
        },
      },
      true,
    ),
    eventRecord(
      matchId,
      {
        eventId: 3,
        type: "future_public_marker",
        stateVersionBefore: 2,
        stateVersionAfter: 3,
        stateHashAfter: hashState(futureState),
        visibilityClass: "public",
        publicPayload: {
          actor: "corp",
          actionType: "future_public_marker",
          title: "Simple Economy Asset",
          cardDefinitionId: 594,
          serverId: "r2",
        },
      },
      false,
    ),
  ];

  const record: StoredMatch = {
    match: {
      matchId,
      status: "active",
      mode: "human_vs_human",
      matchVersion: 5,
      isPublic: true,
      seed: "spectator-projection-v1",
      baseline: futureState.baseline,
      settings: {
        rulesFormatId: "unlimited",
        agendaPointsToWin: 7,
        matchFormat: "single_game",
      },
      deckSetup: {
        runnerSnapshotId: "demo_runner_008_snapshot_v0_8",
        corpSnapshotId: "demo_corp_008_snapshot_v0_8",
        runner: {
          side: "runner",
          identityCardId: 587,
          deckName: "Runner Private Deck",
          cardPoolSnapshotId: "private-runner-card-pool",
          formatProfileId: "snapshot",
          deckHash: "runner-deck-hash-secret",
        },
        corp: {
          side: "corp",
          identityCardId: 3,
          deckName: "Corp Private Deck",
          cardPoolSnapshotId: "private-corp-card-pool",
          formatProfileId: "snapshot",
          deckHash: "corp-deck-hash-secret",
        },
      },
      createdAt: "2026-05-17T00:00:00.000Z",
      updatedAt: "2026-05-17T00:01:00.000Z",
    },
    sessions: [
      {
        sessionId: "session_private_spectator_runner",
        matchId,
        side: "runner",
        displayName: "Runner",
        sessionTokenHash: "sha256:runner-session-token-hash",
        reconnectTokenHash: "sha256:runner-reconnect-token-hash",
        connected: true,
        createdAt: "2026-05-17T00:00:00.000Z",
        lastSeenAt: "2026-05-17T00:01:00.000Z",
      },
    ],
    tokens: [
      {
        tokenId: "token_join_secret",
        matchId,
        kind: "join",
        allowedSide: "corp",
        tokenHash: "sha256:join-token-hash",
        createdAt: "2026-05-17T00:00:00.000Z",
      },
    ],
    gameState: futureState,
    privateDeckSnapshots: {
      participants: {
        player_a: {
          runner: { deckSnapshotId: "private_runner_snapshot_secret" } as never,
          corp: { deckSnapshotId: "private_corp_snapshot_secret" } as never,
        },
        player_b: {
          runner: { deckSnapshotId: "private_runner_snapshot_secret" } as never,
          corp: { deckSnapshotId: "private_corp_snapshot_secret" } as never,
        },
      },
    },
    eventLog,
    actionReceipts: [],
    undoSnapshots: [],
    stateSnapshots: [
      snapshot(matchId, initial, 5, INITIAL_STATE_SNAPSHOT_ID),
      snapshot(matchId, hiddenState, 5, preActionStateSnapshotId(3)),
      snapshot(matchId, futureState, 5, preActionStateSnapshotId(4)),
    ],
    pendingUndo: {
      undoRequestId: "undo_secret",
      requestedBy: "runner",
      targetEventId: 2,
      reason: "contains Simple Agenda",
    },
  };

  return {
    record,
    secrets: [
      "PlayerView",
      "legalActions",
      "pendingChoice",
      "privatePayload",
      "cardInstances",
      "FullState",
      "GameState",
      "Simple Agenda",
      "Runner Private Deck",
      "Corp Private Deck",
      "runner-deck-hash-secret",
      "corp-deck-hash-secret",
      "raw_session_secret",
      "raw_reconnect_secret",
      "raw_join_secret",
      "runner-session-token-hash",
      "runner-reconnect-token-hash",
      "join-token-hash",
      "AIInput",
      "DecisionDebug",
      "local_analysis",
      "exploitSuggestions",
      "randomDrawRecords",
      "C:\\Projekte\\NETGRID\\secret.txt",
      "private_runner_snapshot_secret",
      "private_corp_snapshot_secret",
    ],
  };
}

function putCorpRootInRemote(
  state: GameState,
  serverId: "r1" | "r2",
  definitionId: CardDefinitionId,
): CardInstanceId {
  const cardId = findCard(state, definitionId);
  removeEverywhere(state, cardId);
  let server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    server = {
      id: serverId,
      kind: "remote",
      label: serverId,
      ice: [],
      root: [],
    };
    state.corp.servers.push(server);
  }
  server.root.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "serverRoot", serverId },
    faceup: false,
    rezzed: false,
  };
  return cardId;
}

function findCard(
  state: GameState,
  definitionId: CardDefinitionId,
): CardInstanceId {
  const entry = Object.entries(state.cardInstances).find(
    ([, card]) => card.definitionId === definitionId,
  );
  if (!entry) throw new Error(`Missing card fixture ${definitionId}`);
  return entry[0];
}

function removeEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((candidate) => candidate !== cardId);
  state.corp.rd = state.corp.rd.filter((candidate) => candidate !== cardId);
  state.corp.archives = state.corp.archives.filter(
    (candidate) => candidate !== cardId,
  );
  state.corp.scoreArea = state.corp.scoreArea.filter(
    (candidate) => candidate !== cardId,
  );
  for (const server of state.corp.servers) {
    server.ice = server.ice.filter((candidate) => candidate !== cardId);
    server.root = server.root.filter((candidate) => candidate !== cardId);
  }
}

function snapshot(
  matchId: string,
  gameState: GameState,
  matchVersion: number,
  snapshotId: StateSnapshotId,
): StateSnapshot {
  return {
    snapshotId,
    matchId,
    stateVersion: gameState.stateVersion,
    matchVersion,
    stateHash: hashState(gameState),
    gameState,
    createdAt: "2026-05-17T00:00:00.000Z",
    hiddenInfoBarrier: true,
  };
}

function eventRecord(
  matchId: string,
  publicPayload: PublicGameEvent,
  hiddenInfoBarrier: boolean,
): EventRecord {
  return {
    eventId: publicPayload.eventId,
    matchId,
    stateVersionBefore: publicPayload.stateVersionBefore,
    stateVersionAfter: publicPayload.stateVersionAfter,
    stateHashAfter: publicPayload.stateHashAfter,
    publicPayload,
    privatePayloadLocalOnly: true,
    hiddenInfoBarrier,
  };
}

function leakFindings(
  projection: SpectatorProjectionV1,
  forbiddenValues: string[],
): string[] {
  const serialized = JSON.stringify(projection);
  const keyFindings = findForbiddenKeys(projection);
  const valueFindings = forbiddenValues.filter((value) =>
    serialized.includes(value),
  );
  const regexFindings = [
    /"playerView"\s*:/i,
    /"legalActions"\s*:/i,
    /"pendingChoice"\s*:/i,
    /"privatePayload"\s*:/i,
    /"cardInstances"\s*:/i,
    /"randomDrawRecords"\s*:/i,
    /"AIInput"\s*:/i,
    /"DecisionDebug"\s*:/i,
    /"tokenHash"\s*:/i,
    /"deckHash"\s*:/i,
    /"decklist"\s*:/i,
    /[A-Za-z]:\\/,
  ]
    .filter((pattern) => pattern.test(serialized))
    .map((pattern) => pattern.source);
  return [...keyFindings, ...valueFindings, ...regexFindings];
}

function findForbiddenKeys(value: unknown, path: string[] = []): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) =>
      findForbiddenKeys(entry, [...path, String(index)]),
    );
  }
  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, nested]) => {
      const nextPath = [...path, key];
      const ownFinding =
        /^(PlayerView|legalActions|pendingChoice|privatePayload|cardInstances|FullState|GameState|AIInput|DecisionDebug|local_analysis|exploitSuggestions|randomDrawRecords|sessionToken|reconnectToken|joinToken|tokenHash|deckHash|decklist)$/i.test(
          key,
        )
          ? [nextPath.join(".")]
          : [];
      return [...ownFinding, ...findForbiddenKeys(nested, nextPath)];
    },
  );
}
