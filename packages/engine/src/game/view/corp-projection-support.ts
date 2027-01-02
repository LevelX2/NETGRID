import { sameOrder } from "../../mechanics/same-order";
import type {
  GameState,
  LegalAction,
  PlayerView,
  VisibleCard,
} from "@netgrid/shared";
import { applyAction } from "../apply-action";
import { currentCorpBoardContinuationActions } from "../legal-actions";
import {
  buildPlayerViewProjection,
  projectCurrentPlayerView,
  selectCurrentPlayerView,
} from "../player-view";

/** What the Corp sees after a projected transition, without future commands. */
export type CorpBoardView = Omit<PlayerView, "legalActions" | "publicEvents">;
export type KnownCards = ReadonlyMap<string, VisibleCard["definitionId"]>;

type ApplyOptions = NonNullable<Parameters<typeof applyAction>[2]>;

/** Runs one offered action natively on a branch the match never sees. */
export function applyProjectedAction(
  state: GameState,
  action: Pick<LegalAction, "side" | "actionId">,
  selected?: { choiceId: string; optionId: string },
  options?: ApplyOptions,
) {
  return applyAction(
    state,
    {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(selected
        ? {
            selectedChoices: {
              choiceId: selected.choiceId,
              selectedOptionIds: [selected.optionId],
            },
          }
        : {}),
    },
    { publicEventsMode: "latest", ...options },
  );
}

export function projectCorpBoard(
  state: GameState,
  planning: boolean | "risk" = false,
): { view: CorpBoardView; actions: readonly LegalAction[] } {
  const {
    legalActions: actions,
    publicEvents: _events,
    ...view
  } = planning === "risk"
    ? buildPlayerViewProjection(
        state,
        "corp",
        currentCorpBoardContinuationActions(state),
        { publicEventLimit: 0, includeCorpRemotePlanning: false },
      )
    : projectCurrentPlayerView(state, "corp", {
        publicEventLimit: 0,
        includeCorpRemotePlanning: planning && "placement",
      });
  return { view, actions };
}

export function cardsKnownToCorp(state: GameState): KnownCards {
  return selectCurrentPlayerView(
    state,
    "corp",
    { publicEventLimit: 0 },
    (view) =>
      new Map(
        visibleCards(view)
          .filter((card) => card.known)
          .map((card) => [card.instanceId, card.definitionId]),
      ),
  );
}

/** A projection ends where it would draw, shuffle or roll: the Corp does not
 * know that result yet. */
export function hiddenZonesUnchanged(
  before: GameState,
  after: GameState,
): boolean {
  return (
    after.randomCounter === before.randomCounter &&
    sameOrder(after.corp.rd, before.corp.rd) &&
    sameOrder(after.runner.grip, before.runner.grip) &&
    sameOrder(after.runner.stack, before.runner.stack)
  );
}

export function visibleCards(view: CorpBoardView): VisibleCard[] {
  return [
    view.own.identity,
    view.opponent.identity,
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...(view.opponent.discardCards ?? []),
    ...view.servers.flatMap((server) => [...server.ice, ...server.root]),
    ...(view.specialZones?.setAside ?? []),
    ...(view.specialZones?.removedFromGame ?? []),
  ];
}
