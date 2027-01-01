import { projectStoredForcedGripReveal } from "./event-projection";
import { assignedDeckSnapshot } from "./sealed-solo-decks";
import {
  getPlayerView,
  hashState,
  redactPublicEventForSide,
} from "@netgrid/engine";
import {
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  deckIconFor,
  isPortraitId,
  type ApiPlayerClockSnapshot,
  type PortraitId,
  type PublicGameEvent,
  type Side,
  type StandardDeckGuideRef,
} from "@netgrid/shared";
import type {
  AiTurnPresentationState,
  GameResultSummary,
  SeriesPlayerSlot,
  SessionRecord,
  SidePayload,
  StoredMatch,
} from "./multiplayer";
import { chronicleTurnContextByEventId } from "./chronicle-turn-context";
import { visibleCardOrders } from "./board-card-order";
import { advancePublicEventHistory, initialPublicEventHistory } from "./public-event-history";

export { SIDE_PAYLOAD_EVENT_TAIL_LIMIT };

export function allowsMatchChat(record: StoredMatch): boolean {
  return (
    record.match.mode === "human_vs_human" &&
    record.match.status === "active" &&
    Boolean(record.gameState) &&
    record.sessions.some((s) => s.side === "runner") &&
    record.sessions.some((s) => s.side === "corp")
  );
}

export type SidePayloadBuilderDeps = {
  isAiSide: (side: Side) => boolean;
  safeDisplayNameFor: (side: Side) => string | undefined;
  aiTurnPresentationFor: (side: Side) => AiTurnPresentationState | undefined;
  resultSummaryFor: (
    side: Side,
    finalStateHash: string,
  ) => GameResultSummary | undefined;
  retentionProtectionPayload: {
    retentionProtected: boolean;
    retentionProtectedAt?: string;
  };
  playerClockSnapshot?: ApiPlayerClockSnapshot;
  ownDeckGuideRef?: StandardDeckGuideRef;
  aiOpponentStandardDeckId?: string;
};

export function playerSlotForSession(
  record: Pick<StoredMatch, "match" | "sessions" | "privateSealedSolo">,
  session: SessionRecord,
): SeriesPlayerSlot {
  if (record.privateSealedSolo && record.match.series)
    return session.side === "runner"
      ? record.match.series.runnerPlayer
      : record.match.series.corpPlayer;
  return record.sessions[0]?.sessionId === session.sessionId
    ? "player_a"
    : "player_b";
}

// Standard motifs identify decks just as their names do.
function matchDeckIcons(
  record: StoredMatch,
  side: Side,
  visibleOpponent: Side | undefined,
): Pick<SidePayload, "deckIcons"> {
  const own = assignedDeckSnapshot(record, side);
  if (!own) return {};
  const opponent = visibleOpponent && assignedDeckSnapshot(record, visibleOpponent);
  return {
    deckIcons: {
      [side]: deckIconFor(own.sourceDeckId, own.iconId),
      ...(visibleOpponent && opponent && {
        [visibleOpponent]: deckIconFor(opponent.sourceDeckId, opponent.iconId),
      }),
    },
  };
}

// Keep the portrait with the participant across side swaps.
export function portraitForSide(
  record: Pick<StoredMatch, "match" | "sessions" | "privateSealedSolo">,
  side: Side | undefined,
): { portraitId?: PortraitId } {
  if (!side || record.match.aiControllers?.[side]?.type === "ai") return {};
  const session = record.sessions.find((candidate) => candidate.side === side);
  if (!session) return {};
  const portraitId =
    record.match.participantPortraits?.[playerSlotForSession(record, session)];
  if (portraitId === undefined) return {};
  if (!isPortraitId(portraitId)) throw new Error("invalid_match_portrait");
  return { portraitId };
}

// The stored record also feeds the private decision timeline. Only the
// public explanation and reason code belong in a player's chronicle.
export function chronicleEventWithoutAiDebug(event: PublicGameEvent): PublicGameEvent {
  if (!Object.hasOwn(event.publicPayload, "aiDecisionDebug")) return event;
  const { aiDecisionDebug: _aiDecisionDebug, ...publicPayload } =
    event.publicPayload;
  return { ...event, publicPayload };
}

export function visibleEventTail(
  record: Pick<StoredMatch, "eventLog" | "publicHistoryPrefix">,
  project: (event: PublicGameEvent, stored: StoredMatch["eventLog"][number]) => PublicGameEvent,
): PublicGameEvent[] {
  const tail = record.eventLog.slice(-SIDE_PAYLOAD_EVENT_TAIL_LIMIT);
  let prefix = tail[0]?.history?.before;
  if (!prefix) {
    prefix = record.publicHistoryPrefix ?? initialPublicEventHistory();
    for (const event of record.eventLog.slice(0, -SIDE_PAYLOAD_EVENT_TAIL_LIMIT))
      prefix = advancePublicEventHistory(prefix, event.publicPayload).after;
  }
  const chronicleTurnContext = tail.every((event) => event.history !== undefined)
    ? Object.fromEntries(tail.flatMap((event) => event.history!.context
        ? [[event.eventId, event.history!.context]] : []))
    : chronicleTurnContextByEventId(
        tail.map((event) => event.publicPayload), prefix.chronicle,
      );
  return tail.map((event) =>
    withChronicleTurnContext(
      project(event.publicPayload, event),
      chronicleTurnContext[event.eventId],
    ),
  );
}

export function buildSidePayload(
  record: StoredMatch,
  side: Side,
  deps: SidePayloadBuilderDeps,
): SidePayload {
  if (!record.gameState) throw new Error("match_not_active");
  const opponentSide = opposite(side);
  const opponentIsAi = deps.isAiSide(opponentSide);
  const showOpponentDeck = opponentIsAi && !record.match.hideAiDeck;
  const eventTail = visibleEventTail(record, (event, stored) =>
    projectStoredForcedGripReveal(
      record.gameState, stored, side,
      chronicleEventWithoutAiDebug(redactPublicEventForSide(event, side)),
      record.connectionGripReveals,
    ),
  );
  const engineView = getPlayerView(record.gameState, side, { publicEventLimit: 0 });
  const playerView = {
    ...engineView,
    legalActions:
      record.match.status === "active" && !deps.isAiSide(side)
        ? engineView.legalActions
        : [],
    ...(deps.ownDeckGuideRef
      ? { ownDeckGuideRef: { ...deps.ownDeckGuideRef } }
      : {}),
    ...(showOpponentDeck && engineView.deckMetadata && record.gameState.deckMetadata
      ? {
          deckMetadata: {
            ...engineView.deckMetadata,
            opponent: {
              ...engineView.deckMetadata.opponent,
              deckName: record.gameState.deckMetadata[opponentSide].deckName,
            },
          },
        }
      : {}),
    ...(showOpponentDeck && deps.aiOpponentStandardDeckId
      ? { aiOpponentStandardDeckId: deps.aiOpponentStandardDeckId }
      : {}),
    publicEvents: eventTail,
  };
  const opponent = record.sessions.find(
    (session) => session.side === opponentSide,
  );
  const pendingUndo = record.pendingUndo
    ? opponentIsAi
      ? undefined
      : {
          ...record.pendingUndo,
          needsResponse: record.pendingUndo.requestedBy !== side,
        }
    : undefined;
  const lifecycleFinalHash = record.lifecycleResult?.finalEngineStateHash;
  const terminalWinner =
    record.lifecycleResult?.winnerSide ??
    (record.match.status === "forfeited"
      ? record.lifecycleResult?.winnerSide
      : record.gameState.winner);
  const finalStateHash = terminalWinner
    ? (lifecycleFinalHash ?? hashState(record.gameState))
    : undefined;
  const resultSummary =
    terminalWinner && finalStateHash
      ? deps.resultSummaryFor(side, finalStateHash)
      : undefined;
  const aiTurnPresentation = deps.aiTurnPresentationFor(side);
  const opponentDisplayName = deps.safeDisplayNameFor(opponentSide);
  const ownPortraitId = portraitForSide(record, side).portraitId;
  const ownName = ownPortraitId && deps.safeDisplayNameFor(side);
  const cardOrders = record.cardOrders && visibleCardOrders(record.gameState, record.cardOrders, side);
  if (ownPortraitId && !ownName) throw new Error("portrait_display_name_missing");

  return {
    matchId: record.match.matchId,
    ...(allowsMatchChat(record) ? { matchChatAvailable: true } : {}),
    ...(record.match.series && record.match.status === "active"
      ? {
          seriesGame: {
            gameNumber: record.match.series.gameNumber,
            gamesPlanned: record.match.series.gamesPlanned,
            ...(record.privateSealedSolo && !record.match.isPublic &&
              !deps.isAiSide(side) && record.sessions.some((seat) => seat.side === side)
              ? { sealedSessionId: record.privateSealedSolo.sessionId }
              : {}),
          },
        }
      : {}),
    matchStatus: record.match.status,
    matchVersion: record.match.matchVersion,
    isPublic: record.match.isPublic,
    side,
    playerView,
    ...(cardOrders && Object.keys(cardOrders).length > 0 ? { cardOrders } : {}),
    ...matchDeckIcons(record, side, showOpponentDeck ? opponentSide : undefined),
    ...(ownPortraitId && ownName && {
      ownPortrait: { portraitId: ownPortraitId, displayName: ownName },
    }),
    opponentStatus: {
      ...portraitForSide(record, opponentSide),
      side: opponentSide,
      connected: opponentIsAi || (opponent?.connected ?? false),
      ...(opponentDisplayName ? { displayName: opponentDisplayName } : {}),
    },
    ...(pendingUndo ? { pendingUndo } : {}),
    ...(aiTurnPresentation ? { aiTurnPresentation } : {}),
    ...(deps.playerClockSnapshot
      ? { playerClock: deps.playerClockSnapshot }
      : {}),
    ...(terminalWinner && finalStateHash
      ? { winner: terminalWinner, finalStateHash }
      : {}),
    ...(resultSummary ? { resultSummary } : {}),
    ...(record.lifecycleResult
      ? { lifecycleResult: record.lifecycleResult }
      : {}),
    ...deps.retentionProtectionPayload,
  };
}

function opposite(side: Side): Side {
  return side === "corp" ? "runner" : "corp";
}

function withChronicleTurnContext(
  event: PublicGameEvent,
  context: { turnNumber: number; turnSide: Side } | undefined,
): PublicGameEvent {
  if (!context) return event;
  return {
    ...event,
    publicPayload: {
      ...event.publicPayload,
      chronicleTurnNumber: context.turnNumber,
      chronicleTurnSide: context.turnSide,
    },
  };
}
