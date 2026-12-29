import {
  selectAiDecisionSideForState,
  type AiDecisionSideSelection,
} from "@netgrid/ai";
import {
  isRemoteServerId,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";

type CurrentSideOffers = {
  /** Side whose AI would decide now, before checking who controls it. */
  aiDecisionSide: Side | undefined;
  aiDecisionActions: readonly LegalAction[];
  bySide: Readonly<Record<Side, readonly LegalAction[]>>;
};

const offersByState = new WeakMap<GameState, CurrentSideOffers>();

/** Offers of both sides, derived once per accepted GameState. A transition
 * replaces the GameState object and nothing changes it in place, so object
 * identity binds the offers to exactly this state. They are shared: read them
 * here and copy them before passing them on. applyAction and the player views
 * keep deriving their own offers. */
export function currentSideOffers(state: GameState): CurrentSideOffers {
  const known = offersByState.get(state);
  if (known) return known;
  const selection: AiDecisionSideSelection =
    selectAiDecisionSideForState(state);
  const { activeSideLegalActions, inactiveSideLegalActions } = selection;
  const offers: CurrentSideOffers = {
    aiDecisionSide: selection.side,
    aiDecisionActions: selection.legalActions,
    bySide:
      state.activeSide === "runner"
        ? { runner: activeSideLegalActions, corp: inactiveSideLegalActions }
        : { runner: inactiveSideLegalActions, corp: activeSideLegalActions },
  };
  offersByState.set(state, offers);
  return offers;
}

/** Pacing may reveal only a public window, never whether a hidden root
 * actually offers an affordable reaction or whether the bot wants it. */
export function runnerPaidWindowForPacing(state: GameState) {
  return (
    state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    state.runner.clicks === 0 &&
    !state.run &&
    !state.pendingChoice &&
    !state.winner &&
    state.corp.servers.some(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.some((id) => !state.cardInstances[id]!.rezzed),
    ) &&
    currentSideOffers(state).aiDecisionSide === "runner"
  );
}

export function lateCorpCampaignWindowActions(state: GameState) {
  if (!runnerPaidWindowForPacing(state)) return [];
  return currentSideOffers(state).bySide.corp.filter(
    (a) =>
      a.type === "rez_card" &&
      a.payload?.runnerActionPaidWindowRez === true &&
      a.expiresAtStateVersion === state.stateVersion,
  );
}
