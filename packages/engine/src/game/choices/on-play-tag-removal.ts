import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import {
  ON_PLAY_TAG_CHOICE,
  reportOnPlayTagChoice,
  runnerOnPlayBinding,
  runnerOnPlayTagMaximum,
} from "../../ability-engine/runner-onplay-continuation-state";
import { selectedChoiceIds } from "./choice-validation";

export function resolveOnPlayTagChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const { pending } = runnerOnPlayBinding(state);
  const maximum = runnerOnPlayTagMaximum(state);
  const choice = state.pendingChoice;
  const ids = selectedChoiceIds(player.selectedChoices);
  const option = choice?.options.find((o) => o.id === ids[0]);
  const amount = option?.value;
  if (
    pending.selectedTagAmount !== undefined ||
    choice?.source !== ON_PLAY_TAG_CHOICE ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    ids.length !== 1 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > maximum ||
    option?.id !== `remove_${amount}`
  )
    throw Error("runner_on_play_tag_choice_binding_invalid");
  pending.selectedTagAmount = amount;
  reportOnPlayTagChoice(state, action, "resolved");
  delete state.pendingChoice;
}
