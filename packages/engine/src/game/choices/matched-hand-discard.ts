import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import {
  MATCHED_CORP_DISCARD,
  MATCHED_RUNNER_DISCARD,
  openMatchedHandDiscard,
  reportMatchedHandDiscard,
} from "../../ability-engine/matched-hand-discard-window";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import { selectedChoiceIds } from "./choice-validation";

export function resolveMatchedHandDiscard(
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
) {
  const choice = state.pendingChoice;
  const receipt = choice?.matchedHandDiscard;
  const sourceId = choice?.sourceCardInstanceId;
  if (
    !choice ||
    !receipt ||
    !sourceId ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== receipt.stage ||
    submission.side !== receipt.stage ||
    choice.side !== receipt.stage ||
    receipt.turnSerial !== state.turnSerial ||
    choice.source !==
      (receipt.stage === "runner"
        ? MATCHED_RUNNER_DISCARD
        : MATCHED_CORP_DISCARD) ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier"
  )
    throw Error("matched_hand_discard_choice_unbound");
  const definition = definitionFor(state, sourceId);
  const ability = onPlayAbilityBindingForDefinition(definition);
  if (
    definition.id !== choice.sourceCardDefinitionId ||
    !ability ||
    ability.sourceAbilityId !== receipt.sourceAbilityId ||
    !ability.ability.effects.some(
      (effect) =>
        effect.kind === "runner_discard_then_corp_match" &&
        effect.maximum === receipt.maximum,
    )
  )
    throw Error("matched_hand_discard_effect_unbound");

  const runner = receipt.stage === "runner";
  const hand = runner ? state.runner.grip : state.corp.hq;
  const required = runner
    ? 0
    : Math.min(hand.length, receipt.runnerDiscarded ?? 0);
  const max = runner ? Math.min(receipt.maximum, hand.length) : required;
  const chosen = selectedChoiceIds(submission.selectedChoices);
  if (
    choice.minSelections !== required ||
    choice.maxSelections !== max ||
    chosen.length < required ||
    chosen.length > max ||
    new Set(chosen).size !== chosen.length
  )
    throw Error("matched_hand_discard_selection_size_invalid");
  const toDiscard = chosen.map((id) => {
    const value = choice.options.find((o) => o.id === id)?.value;
    if (typeof value !== "string" || !hand.includes(value))
      throw Error("matched_hand_discard_selection_invalid");
    return value;
  });

  for (const id of toDiscard) discardHandCard(state, receipt.stage, id);
  delete state.pendingChoice;
  state.activeSide = "runner";
  if (!runner) {
    reportMatchedHandDiscard(
      action,
      definition.id,
      "corp",
      toDiscard.length,
      receipt.runnerDiscarded ?? 0,
      "corp_discarded",
    );
    return;
  }
  const count = Math.min(toDiscard.length, state.corp.hq.length);
  reportMatchedHandDiscard(
    action,
    definition.id,
    "runner",
    toDiscard.length,
    count,
    toDiscard.length ? "runner_discarded" : "no_discard",
  );
  if (count > 0)
    openMatchedHandDiscard(
      state,
      sourceId,
      definition.id,
      { ...receipt, stage: "corp", runnerDiscarded: toDiscard.length },
      count,
      count,
    );
}
