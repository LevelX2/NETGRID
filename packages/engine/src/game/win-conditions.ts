import { discardRunAtGameEnd } from "../mechanics/discard-run-at-game-end";
import { runnerAgendaWinBlocked } from "./install/runner-agenda-score-license";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import {
  BAD_PUBLICITY_LOSS_THRESHOLD,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type Side,
  type Winner,
} from "@netgrid/shared";

export { BAD_PUBLICITY_LOSS_THRESHOLD } from "@netgrid/shared";

export function checkWinConditions(
  state: GameState,
  action?: Pick<LegalAction, "payload">,
): Winner | null {
  if (state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD) {
    state.winner = "runner";
    state.gameEndReason = "bad_publicity_7";
    state.phase = "game_over";
    state.timingPoint = "game.checkpoint";
    clearTerminalChoices(state, action);
    delete state.runnerBadPublicityAttempts;
    discardRunAtGameEnd(state);
    return state.winner;
  }
  if (state.winner) {
    state.phase = "game_over";
    state.timingPoint = "game.checkpoint";
    state.gameEndReason ??= "unknown";
    clearTerminalChoices(state, action);
    delete state.runnerBadPublicityAttempts;
    return state.winner;
  }
  // A scored card is already public during this reaction. Its base value
  // counts, but the scoring checkpoint cannot decide the game before its
  // source-bound bonus has either resolved or been prevented.
  if (state.pendingChoice?.scoredAgendaRunnerResponse) return null;
  const runnerPoints = agendaPoints(state, "runner");
  const corpPoints = agendaPoints(state, "corp");
  const runnerAgendaWin =
    runnerPoints >= state.agendaPointsToWin && !runnerAgendaWinBlocked(state);
  if (runnerAgendaWin && corpPoints >= state.agendaPointsToWin)
    state.winner = "draw";
  else if (runnerAgendaWin) state.winner = "runner";
  else if (corpPoints >= state.agendaPointsToWin) state.winner = "corp";
  if (state.winner) {
    state.gameEndReason = "agenda_points";
    state.phase = "game_over";
    state.timingPoint = "game.checkpoint";
    clearTerminalChoices(state, action);
    delete state.runnerBadPublicityAttempts;
  }
  return state.winner;
}

function clearTerminalChoices(
  state: GameState,
  action?: Pick<LegalAction, "payload">,
): void {
  delete state.pendingChoice;
  // A score bonus can offer allocation before this same action wins.
  // Its pending gain has no independent lifetime after the choice closes.
  delete state.pendingCorpCreditGainReplacement;
  // A run-end tag can open its prevention window during the winning steal.
  // The checkpoint ends the game first, so no part of that window survives.
  if (
    state.pendingAddTagContinuation &&
    state.imminentEvent?.eventType === "add_tag"
  ) {
    delete state.pendingAddTagContinuation;
    delete state.eventModificationWindow;
    delete state.imminentEvent;
  }
  if (!state.pendingBrokenIceVirusCounterChoice) return;
  delete state.pendingBrokenIceVirusCounterChoice;

  // A run can open Pattel's choice during the winning steal. Its window
  // does not survive the checkpoint, so do not report an opened choice.
  const payload = action?.payload;
  if (payload?.brokenIceVirusCounterChoiceOpened !== true) return;
  delete payload.brokenIceVirusCounterChoiceOpened;
  delete payload.brokenIceVirusCounterCandidateCount;
  delete payload.brokenIceVirusCounterAmount;
  if (payload.abilityId === "broken_ice_virus_counter_choice") {
    delete payload.abilityId;
    delete payload.choiceVisibility;
  }
}

export function agendaPoints(state: GameState, side: Side): number {
  const ids = side === "corp" ? state.corp.scoreArea : state.runner.scoreArea;
  const scoredPoints = ids.reduce(
    (sum, id) => sum + agendaPointsForScoredCard(state, id),
    0,
  );
  return side === "corp"
    ? scoredPoints + Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0))
    : scoredPoints +
        Math.max(0, Math.floor(state.runnerBonusAgendaPoints ?? 0));
}

export function agendaPointsForScoredCard(
  state: Pick<GameState, "cardInstances">,
  cardId: CardInstanceId,
): number {
  const definition = definitionFor(state, cardId);
  const basePoints = definition.agendaPoints ?? 0;
  const bonusPoints = cardCounter(state, cardId, "agenda");
  const spentPoints = Math.max(
    0,
    Math.floor(state.cardInstances[cardId]?.agendaPointsSpent ?? 0),
  );
  return Math.max(0, basePoints + bonusPoints - spentPoints);
}

function cardCounter(
  state: Pick<GameState, "cardInstances">,
  cardId: CardInstanceId,
  counterType: CounterType,
): number {
  return state.cardInstances[cardId]?.counters?.[counterType] ?? 0;
}

function definitionFor(
  state: Pick<GameState, "cardInstances">,
  id: CardInstanceId,
) {
  const instance = state.cardInstances[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}
