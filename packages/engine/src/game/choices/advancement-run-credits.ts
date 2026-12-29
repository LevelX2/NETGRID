import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { advancementRunCounterOptions } from "../../ability-engine/advancement-run-credits";
import { selectedChoiceIds } from "./choice-validation";
import { applyCreditGain } from "../economy/credit-gain";

export function resolveAdvancementRunCredits(
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
) {
  const choice = state.pendingChoice;
  const bound = choice?.advancementRunCredits;
  const id = choice?.sourceCardInstanceId;
  const card = id && state.cardInstances[id];
  if (
    !choice ||
    choice.source !== "card_effect.advancement_run_credits" ||
    !bound ||
    !state.run ||
    state.run.runId !== bound.runId ||
    !id ||
    !card ||
    card.controller !== "corp" ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    !state.corp.archives.includes(id) ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "corp" ||
    submission.side !== "corp"
  )
    throw Error("advancement_run_binding_invalid");
  const binding = activatedAbilityBindingsForDefinition(
    CARD_DEFINITIONS_BY_ID[card.definitionId]!,
  ).find((entry) => entry.capabilityKey === bound.capabilityKey);
  const effect = binding?.ability.effects.find(
    (e) => e.kind === "remove_same_fort_advancement_counters_for_run_credits",
  );
  const options = advancementRunCounterOptions(state, bound.serverId);
  if (
    !effect ||
    !options.length ||
    JSON.stringify(options) !== JSON.stringify(choice.options)
  )
    throw Error("advancement_run_targets_changed");
  const selected = selectedChoiceIds(submission.selectedChoices);
  const targets = new Map(options.map((option) => [option.id, option.value]));
  const amounts = new Map<CardInstanceId, number>();
  for (const key of selected) {
    const target = targets.get(key);
    if (typeof target !== "string")
      throw Error("advancement_run_counter_missing");
    amounts.set(target, (amounts.get(target) ?? 0) + 1);
  }
  if (new Set(selected).size !== selected.length)
    throw Error("advancement_run_duplicate");
  delete state.pendingChoice;
  state.activeSide = bound.resumeSide;
  for (const [target, count] of amounts)
    state.cardInstances[target]!.advancementCounters -= count;
  const amount = selected.length * effect.creditsPerCounter;
  if (amount > 0) {
    const gain = applyCreditGain(state, {
      side: "corp",
      baseAmount: amount,
      source: {
        kind: "temporary_grant",
        sourceCardId: id,
        sourceDefinitionId: card.definitionId,
        reason: "card_resolver",
      },
    });
    state.run.corpRunTemporaryCredits = {
      sourceCardInstanceId: id,
      sourceDefinitionId: card.definitionId,
      remaining:
        (state.run.corpRunTemporaryCredits?.remaining ?? 0) +
        gain.creditedAmount,
      usableFor: "corp_costs_during_this_run",
      returnUnusedAtRunEnd: true,
    };
  }
  action.payload = {
    ...action.payload,
    sourceDefinitionId: card.definitionId,
    advancementCounterCount: selected.length,
    temporaryRunCredits: amount,
    temporaryRunCreditsRemaining:
      state.run.corpRunTemporaryCredits?.remaining ?? 0,
    corpCreditsAfter: state.corp.credits,
    serverId: bound.serverId,
  };
}
