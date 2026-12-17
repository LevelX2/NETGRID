import type { GameState } from "@netgrid/shared";

/** The committed public score journal is historical; score-area payments cannot
 * inflate or erase earlier scoring, even if an agenda leaves the score area. */
export function lastCorpTurnScoring(state: GameState) {
  const previous = (state.turnSerial ?? 0) - 1;
  let scoredAsset = false;
  let points = 0;
  for (let i = state.eventLog.length - 1; i >= 0; i--) {
    const event = state.eventLog[i]!;
    if (event.turnSerial === undefined) continue;
    if (event.turnSerial < previous) break;
    if (
      event.turnSerial === previous &&
      event.type === "resolve_choice" &&
      event.publicPayload.actor === "runner"
    ) {
      const bonus = event.publicPayload.corpDeferredScoreBonus;
      if (typeof bonus === "number" && Number.isSafeInteger(bonus) && bonus > 0)
        points += bonus;
    }
    if (
      event.turnSerial !== previous ||
      event.type !== "score_agenda" ||
      event.publicPayload.actor !== "corp"
    )
      continue;
    const receipt = event.publicPayload;
    if (receipt.corpScoredAssetAgenda === true) scoredAsset = true;
    const amount = receipt.corpAgendaPointsAtScore;
    if (
      typeof amount === "number" &&
      Number.isSafeInteger(amount) &&
      amount >= 0
    )
      points += amount;
  }
  return { scoredAsset, points };
}

export function runnerAgendaScorePayoutUses(state: GameState) {
  const serial = state.turnSerial ?? 0;
  let used = 0;
  for (let i = state.eventLog.length - 1; i >= 0; i--) {
    const e = state.eventLog[i]!;
    if (e.turnSerial === undefined) continue;
    if (e.turnSerial < serial) break;
    if (
      e.turnSerial === serial &&
      e.type === "play_event" &&
      e.publicPayload.actor === "runner" &&
      e.publicPayload.runnerLastCorpScorePayout === true
    )
      used++;
  }
  return used;
}
