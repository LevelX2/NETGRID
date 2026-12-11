import {
  installedBreakerCounterSource,
  readInstalledBreakerCounterSource,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { faceupRunnerControlledProgramIds } from "../../mechanics/runner-program-targets";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { publicCounterMutation } from "../counters/public-counter-mutations";

/** The installed ledger includes hosted programs. Maintenance does not uninstall a breaker. */
export function installedBreakerCounterTargets(
  state: GameState,
): CardInstanceId[] {
  return faceupRunnerControlledProgramIds(state)
    .filter((id) =>
      CARD_DEFINITIONS_BY_ID[
        state.cardInstances[id]!.definitionId
      ]?.subtypes.includes("icebreaker"),
    )
    .sort();
}

/** Counter storage, strength derivation and zone cleanup remain with their existing owners. */
export function addInstalledBreakerStrengthCounters(
  state: GameState,
  targetId: CardInstanceId,
  amount: number,
) {
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !installedBreakerCounterTargets(state).includes(targetId)
  )
    throw Error("installed_breaker_counter_target_or_amount_invalid");
  const before = cardCounter(state, targetId, "breaker_strength_penalty");
  addCardCounter(state, targetId, "breaker_strength_penalty", amount);
  return {
    before,
    after: cardCounter(state, targetId, "breaker_strength_penalty"),
  };
}

export function openInstalledBreakerCounterChoice(
  state: GameState,
  definition: CardDefinition,
  subroutine: SubroutineDefinition,
  subroutineIndex: number,
  action: LegalAction | undefined,
): boolean {
  const run = state.run;
  if (
    !run?.encounteredIceId ||
    !action ||
    subroutine.type !== "add_icebreaker_strength_penalty" ||
    !Number.isSafeInteger(subroutine.amount) ||
    subroutine.amount! <= 0
  )
    throw Error("installed_breaker_counter_subroutine_context_invalid");
  const targets = installedBreakerCounterTargets(state);
  if (!targets.length) {
    appendResolvedSubroutineEffect(
      action,
      definition,
      subroutineIndex,
      subroutine,
      undefined,
      { amount: 0 },
    );
    return false;
  }
  if (state.pendingChoice)
    throw Error("installed_breaker_counter_choice_already_open");
  state.pendingChoice = {
    choiceId: `installed_breaker_counter_${state.stateVersion + 1}`,
    source: installedBreakerCounterSource({
      runId: run.runId,
      sourceIceId: run.encounteredIceId,
      sourceDefinitionId: definition.id,
      subroutineIndex,
      subroutineId: subroutine.id,
      amount: subroutine.amount!,
    }),
    side: "corp",
    kind: "select_cards",
    prompt: "Installierten Icebreaker für −1-Stärkemarker wählen.",
    presentationKey: "installed_breaker_strength_counter",
    options: targets.map((id) => ({
      id: `card_${id}`,
      value: id,
      label:
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.title,
    })),
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
    run.resolvedSubroutineIndexes.push(subroutineIndex);
  state.activeSide = "corp";
  action.payload = {
    ...action.payload,
    cardId: run.encounteredIceId,
    sourceDefinitionId: definition.id,
  };
  // Replace the encounter loop’s provisional outcome with the actual pending choice.
  const priorEffects = (action.resolvedEffects ?? []).filter(
    (effect) =>
      !(
        effect.kind === "resolve_subroutine" &&
        effect.sourceDefinitionId === definition.id &&
        effect.subroutineIndex === subroutineIndex
      ),
  );
  action.resolvedEffects = [
    ...priorEffects,
    {
      effectId: `breaker_counter_choice_${subroutineIndex}`,
      subroutineIndex,
      subroutineType: subroutine.type,
      kind: "counter_change",
      reason: "installed_breaker_counter_choice",
      visibility: "public",
      side: "runner",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      counterType: "breaker_strength_penalty",
      amount: subroutine.amount!,
    },
  ];
  return true;
}

export function resolveInstalledBreakerCounterChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const context = choice && readInstalledBreakerCounterSource(choice.source);
  const run = state.run;
  if (
    !choice ||
    !context ||
    choice.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    run?.runId !== context.runId ||
    run.encounteredIceId !== context.sourceIceId ||
    !run.resolvedSubroutineIndexes.includes(context.subroutineIndex) ||
    run.brokenSubroutineIndexes.includes(context.subroutineIndex)
  )
    throw Error("installed_breaker_counter_choice_binding_invalid");
  const definition =
    CARD_DEFINITIONS_BY_ID[
      state.cardInstances[context.sourceIceId]!.definitionId
    ];
  const subroutine =
    definition &&
    effectiveIceRunSubroutines(state, context.sourceIceId, definition)[
      context.subroutineIndex
    ];
  if (
    !definition ||
    definition.id !== context.sourceDefinitionId ||
    subroutine?.id !== context.subroutineId ||
    subroutine.type !== "add_icebreaker_strength_penalty" ||
    subroutine.amount !== context.amount
  )
    throw Error("installed_breaker_counter_source_changed");
  const selected = playerAction.selectedChoices;
  if (
    !selected ||
    Array.isArray(selected) ||
    selected.choiceId !== choice.choiceId ||
    !Array.isArray(selected.selectedOptionIds) ||
    selected.selectedOptionIds.length !== 1
  )
    throw Error("installed_breaker_counter_selection_invalid");
  const selectedOptionId = selected.selectedOptionIds[0];
  const targetId = choice.options.find((o) => o.id === selectedOptionId)?.value;
  if (
    typeof targetId !== "string" ||
    !installedBreakerCounterTargets(state).includes(targetId)
  )
    throw Error("installed_breaker_counter_target_changed");
  const targetDefinition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[targetId]!.definitionId]!;
  const mutation = addInstalledBreakerStrengthCounters(
    state,
    targetId,
    context.amount,
  );
  const counterMutation = publicCounterMutation({
    operation: "add",
    counterType: "breaker_strength_penalty",
    scope: { kind: "public_card", side: "runner", cardInstanceId: targetId },
    ...mutation,
  });
  action.payload = {
    ...action.payload,
    cardId: context.sourceIceId,
    sourceDefinitionId: definition.id,
  };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `breaker_counter_result_${context.subroutineIndex}`,
      subroutineIndex: context.subroutineIndex,
      subroutineType: subroutine.type,
      kind: "counter_change",
      reason: "installed_breaker_counter_result",
      visibility: "public",
      side: "runner",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      sourceCardInstanceId: context.sourceIceId,
      targetCardInstanceId: targetId,
      targetCardDefinitionId: targetDefinition.id,
      cardDefinitionId: targetDefinition.id,
      cardTitle: targetDefinition.title,
      counterType: "breaker_strength_penalty",
      amount: context.amount,
      addedCounterAmount: context.amount,
      remainingCounters: mutation.after,
      counterMutation,
    },
  ];
  delete state.pendingChoice;
  state.activeSide = "runner";
}
