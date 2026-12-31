import { getPlayerView, redactPublicEventForSide } from "@netgrid/engine";
import {
  spectatorEventCursor,
  type ApiSpectatorView,
  type CardInstanceId,
  type GameState,
  type PlayerView,
  type PublicGameEvent,
  type Side,
  type VisibleCard,
} from "@netgrid/shared";

/**
 * @contract A spectator of a game with a human player sees only what both
 * players see. The view is the intersection of both PlayerViews: a value that
 * is missing on one side or differs between the sides is dropped. A field that
 * is added to only one PlayerView later therefore stays private by default.
 */
export function buildSpectatorPlayerViews(
  state: GameState,
): Record<Side, PlayerView> {
  const views = sidePlayerViews(state);
  const {
    own: runnerOwn,
    opponent: corpForRunner,
    ...runnerShared
  } = views.runner;
  const { own: corpOwn, opponent: runnerForCorp, ...corpShared } = views.corp;
  const table = commonValue(
    withoutViewerFields(runnerShared),
    withoutViewerFields(corpShared),
  ) as unknown as SharedTable;
  const runner = commonValue(runnerOwn, runnerForCorp) as unknown as CommonSide;
  const corp = commonValue(corpOwn, corpForRunner) as unknown as CommonSide;
  const heap = commonValue(
    runnerOwn.heapOrArchives,
    runnerForCorp.discardCards ?? [],
  ) as VisibleCard[];
  const runnerCounts = {
    handCount: runnerForCorp.handCount,
    deckCount: runnerForCorp.deckCount,
    discardCount: runnerForCorp.discardCount,
  };
  const corpCounts = {
    handCount: corpForRunner.handCount,
    deckCount: corpForRunner.deckCount,
    discardCount: corpForRunner.discardCount,
  };
  // The Runner's view omits face-down archived cards and only counts them.
  const faceupArchives =
    table.servers.find((server) => server.id === "archives")?.root ?? [];
  const archives = [
    ...faceupArchives,
    ...cardBacks(
      "corp",
      "archives",
      corpCounts.discardCount - faceupArchives.length,
    ),
  ];
  const neutral = { ...table, publicEvents: [], legalActions: [] };
  return {
    runner: {
      ...neutral,
      side: "runner",
      own: ownSide("runner", runner, runnerCounts, heap),
      opponent: { ...corp, ...corpCounts },
    },
    corp: {
      ...neutral,
      side: "corp",
      servers: table.servers.map((server) =>
        server.id === "archives" ? { ...server, root: archives } : server,
      ),
      own: ownSide("corp", corp, corpCounts, archives),
      opponent: { ...runner, ...runnerCounts, discardCards: heap },
    },
  };
}

/**
 * Nobody can profit from open hands in a game between two AIs. Each side is
 * shown as its own player sees it, as in a replay.
 */
export function buildOpenHandPlayerViews(
  state: GameState,
): Record<Side, PlayerView> {
  const views = sidePlayerViews(state);
  const readOnly = (side: Side): PlayerView => {
    const { pendingChoice: _pendingChoice, ...view } = views[side];
    return { ...view, publicEvents: [], legalActions: [] };
  };
  return { runner: readOnly("runner"), corp: readOnly("corp") };
}

/** Removes what either player may not see, and the reasoning of an AI. */
export function spectatorEvent(event: PublicGameEvent): PublicGameEvent {
  const common = redactPublicEventForSide(
    redactPublicEventForSide(event, "runner"),
    "corp",
  );
  const {
    aiDecisionDebug: _aiDecisionDebug,
    aiExplanation: _aiExplanation,
    aiReasonCode: _aiReasonCode,
    aiConfidence: _aiConfidence,
    aiFallbackUsed: _aiFallbackUsed,
    aiTimeoutUsed: _aiTimeoutUsed,
    resolvedEffects,
    ...publicPayload
  } = common.publicPayload;
  return {
    ...common,
    publicPayload: {
      ...publicPayload,
      ...(resolvedEffects
        ? {
            resolvedEffects: resolvedEffects
              .filter((effect) => effect.visibility === "public")
              .map((effect) => {
                if (effect.knownForcedGripCardDefinitionId === undefined) return effect;
                const { knownForcedGripCardDefinitionId: _recipientOnly, ...publicEffect } = effect;
                return publicEffect;
              }),
          }
        : {}),
    },
  };
}

/**
 * Leaves out the events a spectator already holds. An unknown cursor, for
 * example after an undo or a long pause, yields the whole visible chronicle.
 */
export function spectatorViewAfter(
  view: ApiSpectatorView,
  cursor: string | null,
): { view: ApiSpectatorView; onlyNewEvents: boolean } {
  const known = cursor
    ? view.publicEvents.findIndex(
        (event) => spectatorEventCursor(view.historyRevision, event) === cursor,
      )
    : -1;
  if (known < 0) return { view, onlyNewEvents: false };
  return {
    view: { ...view, publicEvents: view.publicEvents.slice(known + 1) },
    onlyNewEvents: true,
  };
}

type OwnPlayerView = PlayerView["own"];
type OpponentView = PlayerView["opponent"];
type SharedTable = Omit<
  PlayerView,
  "own" | "opponent" | "side" | "legalActions" | "publicEvents"
>;
type SideCounts = Pick<
  OpponentView,
  "handCount" | "deckCount" | "discardCount"
>;
type CommonSide = Omit<
  OwnPlayerView,
  "gripOrHq" | "stackOrRdCount" | "heapOrArchives"
>;

function sidePlayerViews(state: GameState): Record<Side, PlayerView> {
  return {
    runner: getPlayerView(state, "runner", { publicEventLimit: 0, publicTable: true }),
    corp: getPlayerView(state, "corp", { publicEventLimit: 0, publicTable: true }),
  };
}

/** These fields mean something else for each viewer, even with equal values. */
function withoutViewerFields(
  view: Omit<PlayerView, "own" | "opponent">,
): Record<string, unknown> {
  const {
    side: _side,
    legalActions: _legalActions,
    publicEvents: _publicEvents,
    pendingChoice: _pendingChoice,
    deckMetadata: _deckMetadata,
    ownDeckGuideRef: _ownDeckGuideRef,
    aiOpponentStandardDeckId: _aiOpponentStandardDeckId,
    ...shared
  } = view;
  return shared;
}

function ownSide(
  side: Side,
  common: CommonSide,
  counts: SideCounts,
  discard: VisibleCard[],
): OwnPlayerView {
  return {
    ...common,
    gripOrHq: cardBacks(side, "hand", counts.handCount),
    stackOrRdCount: counts.deckCount,
    heapOrArchives: discard,
  };
}

/** Anonymous cards of a public count; the ids name positions, not cards. */
function cardBacks(
  side: Side,
  zone: "hand" | "archives",
  count: number,
): VisibleCard[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => ({
    instanceId: `spectator-${side}-${zone}-${index}` as CardInstanceId,
    known: false,
    side,
  }));
}

/** What the less informed player is shown on the back of a card. */
const HIDDEN_CARD_FIELDS = [
  "advancementCounters",
  "concealed",
  "controller",
  "counterDisplays",
  "counters",
  "hiddenRunnerResource",
  "hostedOn",
  "maintenance",
  "owner",
  "rezzed",
  "side",
  "subtypes",
  "type",
] as const satisfies readonly (keyof VisibleCard)[];

function commonValue(left: unknown, right: unknown): unknown {
  if (Object.is(left, right)) return left;
  if (Array.isArray(left) && Array.isArray(right))
    return left.flatMap((entry, index) => {
      const counterpart =
        left.length === right.length
          ? right[index]
          : isRecord(entry) && isCard(entry)
            ? right.find(
                (other: unknown) =>
                  isRecord(other) && other.instanceId === entry.instanceId,
              )
            : undefined;
      const common = commonValue(entry, counterpart);
      return common === undefined ? [] : [common];
    });
  if (!isRecord(left) || !isRecord(right)) return undefined;
  if (isCard(left) && isCard(right)) return commonCard(left, right);
  return commonFields(left, right);
}

function commonFields(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.keys(left).flatMap((key) => {
      if (!Object.hasOwn(right, key)) return [];
      const common = commonValue(left[key], right[key]);
      return common === undefined ? [] : [[key, common]];
    }),
  );
}

/** A card is open only if both players know it, otherwise a neutral back. */
function commonCard(left: VisibleCard, right: VisibleCard): VisibleCard {
  if (left.known && right.known)
    return commonFields(left, right) as VisibleCard;
  const back = left.known ? right : left;
  return {
    instanceId: back.instanceId,
    known: false,
    ...Object.fromEntries(
      HIDDEN_CARD_FIELDS.flatMap((key) =>
        back[key] === undefined ? [] : [[key, back[key]]],
      ),
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCard(
  value: Record<string, unknown>,
): value is Record<string, unknown> & VisibleCard {
  return typeof value.known === "boolean" && "instanceId" in value;
}
