import { captureRunTagReceiptRemoval } from "./run-tag-receipt-removal";
import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { ensureRunnerTurnFlags } from "./damage-runtime-context";

/** Record the actual receipt before capturing the sources that existed then. */
export function recordRunnerReceivedTags(
  state: GameState,
  amount: number,
): void {
  if (amount <= 0) return;
  captureRunTagReceiptRemoval(state);
  ensureRunnerTurnFlags(state).runnerReceivedTagThisTurn = true;
  const reactions = firstTagReceiptDamageReactions(state);
  state.runnerTagReceiptTurnSerial = state.turnSerial!;
  if (reactions.length)
    (state.pendingTagDamageReactions ??= { remaining: [] }).remaining.push(
      ...reactions,
    );
}

/** The same public source capture is used by receipt execution and quotes. */
export function firstTagReceiptDamageReactions(state: GameState) {
  const serial = state.turnSerial;
  if (!Number.isSafeInteger(serial) || serial! < 0)
    throw Error("tag_receipt_turn_serial_missing");
  if (state.runnerTagReceiptTurnSerial === serial) return [];
  return scoredTagDamageReactions(state);
}

export function scoredTagDamageReactions(state: GameState) {
  const reactions: NonNullable<
    GameState["pendingTagDamageReactions"]
  >["remaining"] = [];
  for (const id of state.corp.scoreArea) {
    const source = state.cardInstances[id];
    if (
      !source ||
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "scoreArea"
    )
      throw Error("tag_damage_scored_source_invalid");
    const reaction = cardImplementationForDefinitionId(
      source.definitionId,
    )?.scoredAgenda;
    if (reaction?.kind !== "first_runner_tag_each_turn_damage") continue;
    if (!Number.isSafeInteger(reaction.amount) || reaction.amount <= 0)
      throw Error("tag_damage_amount_invalid");
    reactions.push({
      sourceCardId: id,
      sourceDefinitionId: source.definitionId,
      damageType: reaction.damageType,
      amount: reaction.amount,
    });
  }
  return reactions;
}
