import {
  selectAiDecisionSideForState,
  type AiDecisionSideSelection,
} from "@netgrid/ai";
import type { GameState, LegalAction, Side } from "@netgrid/shared";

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

/** Only a genuine inactive paid window with no Runner click left. Mandatory
 * choices, runs and the end-turn transition are never reversed. */
export function lateCorpCampaignWindowActions(state: GameState) {
  if (
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.runner.clicks !== 0 ||
    state.run ||
    state.pendingChoice ||
    state.winner
  )
    return [];
  const offers = currentSideOffers(state);
  return offers.aiDecisionSide === "runner"
    ? offers.bySide.corp.filter(
        (a) =>
          a.type === "rez_card" &&
          a.payload?.runnerActionPaidWindowRez === true &&
          a.expiresAtStateVersion === state.stateVersion,
      )
    : [];
}
