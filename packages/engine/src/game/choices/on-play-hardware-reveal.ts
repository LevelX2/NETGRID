import { RUNNER_DRAW_PROJECTION_SCHEMA_VERSION, type GameState, type LegalAction, type PlayerAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  ON_PLAY_HARDWARE_REVEAL_CHOICE,
  runnerOnPlayBinding,
} from "../../ability-engine/runner-onplay-continuation-state";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { executeCardImplementationEffects } from "../../ability-engine/effect-interpreter";
import { selectedChoiceIds } from "./choice-validation";

function currentSelection(state: GameState) {
  const { pending, ability, definition } = runnerOnPlayBinding(state);
  const effect = ability.effects[pending.nextEffectIndex];
  if (
    pending.stage !== "hardware_reveal_choice" ||
    pending.nextEffectIndex !== ability.effects.length - 1 ||
    effect?.kind !== "optional_reveal_grip_hardware_for_reward" ||
    !Number.isSafeInteger(effect.credits) || effect.credits < 0 ||
    !Number.isSafeInteger(effect.drawCount) || effect.drawCount < 1 ||
    effect.visibility !== "hidden_info_barrier"
  )
    throw Error("on_play_hardware_reveal_effect_invalid");
  const eligible = state.runner.grip.flatMap((id) => {
    const card = state.cardInstances[id]!;
    return card.owner === "runner" && card.controller === "runner" &&
      card.zone.side === "runner" && card.zone.zone === "grip" &&
      CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "hardware"
      ? [card] : [];
  });
  return { pending, definition, effect, eligible };
}

export function assertGripHardwareRevealChoice(state: GameState): void {
  const { pending, eligible } = currentSelection(state);
  const choice = state.pendingChoice;
  if (pending.selectedGripHardwareId ||
      !eligible.length ||
      choice?.source !== ON_PLAY_HARDWARE_REVEAL_CHOICE ||
      choice.sourceCardInstanceId !== pending.sourceCardId ||
      choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
      choice.side !== "runner" || choice.visibility !== "hidden_info_barrier" ||
      choice.minSelections !== 1 || choice.maxSelections !== 1 ||
      choice.options.length !== eligible.length + 1 ||
      choice.options.slice(0, -1).some((o, i) =>
        o.id !== eligible[i]!.instanceId || o.metadata?.targetCardInstanceId !== o.id ||
        o.metadata.targetDefinitionId !== eligible[i]!.definitionId || o.value !== o.id,
      ) ||
      choice.options.at(-1)?.id !== "decline")
    throw Error("on_play_hardware_reveal_choice_invalid");
}

export function resumeGripHardwareReveal(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
): boolean {
  const { pending, definition, effect, eligible } = currentSelection(state);
  if (!eligible.length) {
    delete state.pendingRunnerOnPlay;
    return false;
  }
  if (pending.selectedGripHardwareId === undefined) {
    const quote = runnerDirectDrawProjectionPayload(state, [effect.drawCount]);
    state.pendingChoice = {
      choiceId: `on_play_hardware_reveal_${pending.sourceCardId}_${state.stateVersion + 1}`,
      source: ON_PLAY_HARDWARE_REVEAL_CHOICE,
      sourceCardInstanceId: pending.sourceCardId,
      sourceCardDefinitionId: pending.sourceDefinitionId,
      presentationKey: "on_play_hardware_reveal",
      prompt: "Hardware aus deiner Hand vorzeigen?",
      side: "runner",
      kind: "select_cards",
      options: [
        ...eligible.map((card) => ({
          id: card.instanceId,
          value: card.instanceId,
          label: CARD_DEFINITIONS_BY_ID[card.definitionId]!.title,
          metadata: { targetCardInstanceId: card.instanceId, targetDefinitionId: card.definitionId, amount: effect.drawCount, creditAmount: effect.credits },
          runnerDrawProjection: {
            schemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
            projectedGrossDrawCount: quote.projectedGrossDrawCount,
            projectedPostDrawDispositionCount: quote.projectedPostDrawDispositionCount,
            projectedNetHandDelta: quote.projectedNetHandDelta,
            visibleDrawTaxSourceCount: quote.visibleDrawTaxSourceCount,
          },
        })),
        { id: "decline", value: "decline", label: "Verzichten" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
    };
    action.payload = {
      ...action.payload,
      gripHardwareRevealStatus: "offered",
      gripHardwareRevealSourceDefinitionId: pending.sourceDefinitionId,
    };
    return true;
  }
  const revealed = eligible.find((card) => card.instanceId === pending.selectedGripHardwareId);
  if (!revealed) throw Error("on_play_hardware_reveal_target_changed");
  delete state.pendingRunnerOnPlay;
  // Only the chosen card's identity is made public. The card stays in Grip.
  action.payload = {
    ...action.payload,
    gripHardwareRevealStatus: "shown",
    gripHardwareRevealSourceDefinitionId: pending.sourceDefinitionId,
    publicRevealDefinitionId: revealed.definitionId,
  };
  const reward = executeCardImplementationEffects(state, {
    sourceCardId: pending.sourceCardId,
    sourceDefinitionId: pending.sourceDefinitionId,
    sourceTitle: definition.title,
    controller: "runner",
    effectIndexOffset: pending.nextEffectIndex + 1,
    creditGainOrdinalOffset: pending.creditGainOrdinal,
    gainCredits: (side, amount, gainOrdinal, kind) => deps.gainCredits(state, {
      side, amount, sourceCardId: pending.sourceCardId,
      sourceDefinitionId: pending.sourceDefinitionId, gainOrdinal, kind, reason: "card_resolver",
    }),
    drawCards: (side, count, end) => deps.drawCards(state, side, count, end),
  }, [
    { kind: "gain_credits", recipient: "runner", amount: effect.credits, visibility: "public" },
    { kind: "draw_cards", recipient: "runner", amount: effect.drawCount, visibility: "public" },
  ]);
  action.payload = { ...action.payload, ...reward.publicPayload };
  deps.appendResolvedEffectsToPayload(action, reward.resolvedEffects);
  return !!state.pendingChoice;
}

export function resolveGripHardwareReveal(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  assertGripHardwareRevealChoice(state);
  const { pending } = runnerOnPlayBinding(state);
  const choice = state.pendingChoice!;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (choice.stateVersion !== state.stateVersion || action.payload?.choiceId !== choice.choiceId ||
      action.side !== "runner" || player.side !== "runner" || selected.length !== 1 ||
      !choice.options.some((option) => option.id === selected[0] && option.selectable !== false))
    throw Error("on_play_hardware_reveal_selection_invalid");
  delete state.pendingChoice;
  if (selected[0] === "decline") {
    delete state.pendingRunnerOnPlay;
    action.payload = {
      ...action.payload,
      gripHardwareRevealStatus: "declined",
      gripHardwareRevealSourceDefinitionId: pending.sourceDefinitionId,
    };
    return;
  }
  pending.selectedGripHardwareId = selected[0]!;
}
