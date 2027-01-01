import type {
  ApiChronicleDeltaMessage,
  ApiSidePayload,
  ApiMatchViewDeltaV1,
  MatchViewFieldChanges,
} from "./api-contracts";
import { applyMatchChronicleDelta } from "./match-chronicle";

const sideRequired = new Set(["matchStatus", "isPublic", "opponentStatus"]);
const sideOptional = new Set([
  "seriesGame",
  "matchChatAvailable",
  "cardOrders",
  "deckIcons",
  "ownPortrait",
  "pendingUndo",
  "aiTurnPresentation",
  "playerClock",
  "winner",
  "finalStateHash",
  "resultSummary",
  "lifecycleResult",
  "retentionProtected",
  "retentionProtectedAt",
  "humanAiInterruption",
  "matchInterruption",
  "matchResumePending",
  "matchPauseRequest",
  "matchInactivityWarning",
  "canAbortWithoutRating",
]);
const viewRequired = new Set([
  "rulesFormatId",
  "rulesFormatRevision",
  "side",
  "timingPoint",
  "activeSide",
  "phase",
  "own",
  "opponent",
  "servers",
  "legalActions",
  "winner",
  "agendaPointsToWin",
]);
const viewOptional = new Set([
  "archiveServiceMarkers",
  "deferredRunnerDamage",
  "runnerTagReceiptDamageQuote",
  "runnerNextTurnBasicClicks",
  "runnerNextTurnCreditClicks",
  "runnerNextRunBadPublicityCredits",
  "runnerAgendaWinBlocked",
  "turnSerial",
  "turnActionsSpent",
  "traceRulesProfile",
  "trace",
  "iceRedistribution",
  "specialZones",
  "corpCentralAccessQuotes",
  "corpCurrentCentralAccessQuote",
  "corpMandatoryBaseDrawQuote",
  "corpMandatoryGrossDrawCount",
  "corpInstalledDrawQuotes",
  "corpScoreCreditGainQuotes",
  "runnerPostPassCounterPreparations",
  "corpPunishRouteQuoteSet",
  "run",
  "deckMetadata",
  "ownDeckGuideRef",
  "aiOpponentStandardDeckId",
  "pendingChoice",
  "gameEndReason",
]);

function fields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  required: Set<string>,
  optional: Set<string>,
): MatchViewFieldChanges | undefined {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const set: Array<[string, unknown]> = [];
  const remove: string[] = [];
  for (const key of keys) {
    if (!required.has(key) && !optional.has(key)) return;
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    if (after[key] !== undefined) set.push([key, after[key]]);
    else if (optional.has(key)) remove.push(key);
    else return;
  }
  return {
    ...(set.length ? { set } : {}),
    ...(remove.length ? { remove } : {}),
  };
}

function apply(
  before: Record<string, unknown>,
  changes: MatchViewFieldChanges,
  required: Set<string>,
  optional: Set<string>,
): Record<string, unknown> | undefined {
  if (
    !changes ||
    (changes.set && !Array.isArray(changes.set)) ||
    (changes.remove && !Array.isArray(changes.remove))
  )
    return;
  const result = { ...before };
  const touched = new Set<string>();
  for (const entry of changes.set ?? []) {
    if (!Array.isArray(entry) || entry.length !== 2) return;
    const [key, value] = entry;
    if (
      touched.has(key) ||
      (!required.has(key) && !optional.has(key)) ||
      value === undefined
    )
      return;
    result[key] = value;
    touched.add(key);
  }
  for (const key of changes.remove ?? []) {
    if (touched.has(key) || !optional.has(key) || !Object.hasOwn(result, key))
      return;
    delete result[key];
    touched.add(key);
  }
  return result;
}

/** Input is already authorized for the exact same socket, match and side. */
export function buildMatchViewDeltaV1(
  before: ApiSidePayload,
  delta: ApiChronicleDeltaMessage,
): ApiMatchViewDeltaV1 | undefined {
  const { matchId, side, matchVersion, playerView, ...nextSide } =
    delta.payload;
  const { stateVersion, ...nextView } = playerView;
  const {
    matchId: oldMatch,
    side: oldSide,
    matchVersion: oldVersion,
    playerView: oldView,
    ...oldFields
  } = before;
  if (
    oldMatch !== matchId ||
    oldSide !== side ||
    oldVersion + 1 !== matchVersion
  )
    return;
  const {
    publicEvents: _,
    stateVersion: _previous,
    ...oldViewFields
  } = oldView;
  const sideFields = fields(oldFields, nextSide, sideRequired, sideOptional);
  const viewFields = fields(
    oldViewFields,
    nextView,
    viewRequired,
    viewOptional,
  );
  if (!sideFields || !viewFields) return;
  return {
    type: "state_update_view_delta_v1",
    payload: {
      matchId,
      side,
      matchVersion,
      stateVersion,
      sideFields,
      viewFields,
    },
    chronicle: delta.chronicle,
  };
}

export function applyMatchViewDeltaV1(
  previous: ApiSidePayload,
  delta: ApiMatchViewDeltaV1,
): ApiSidePayload | undefined {
  const { matchId, side, matchVersion, stateVersion, sideFields, viewFields } =
    delta.payload;
  const {
    matchId: oldMatch,
    side: oldSide,
    matchVersion: oldVersion,
    playerView: oldView,
    ...oldFields
  } = previous;
  if (
    oldMatch !== matchId ||
    oldSide !== side ||
    oldVersion + 1 !== matchVersion ||
    oldView.stateVersion + 1 !== stateVersion
  )
    return;
  const {
    publicEvents: _,
    stateVersion: _previous,
    ...oldViewFields
  } = oldView;
  const newSide = apply(oldFields, sideFields, sideRequired, sideOptional);
  const newView = apply(oldViewFields, viewFields, viewRequired, viewOptional);
  if (!newSide || !newView || newView.side !== side) return;
  // The shared chronicle guard checks exact version, side and event anchor.
  return applyMatchChronicleDelta(previous, {
    type: "state_update_delta",
    payload: {
      ...newSide,
      matchId,
      side,
      matchVersion,
      playerView: { ...newView, stateVersion },
    } as ApiChronicleDeltaMessage["payload"],
    chronicle: delta.chronicle,
  });
}
