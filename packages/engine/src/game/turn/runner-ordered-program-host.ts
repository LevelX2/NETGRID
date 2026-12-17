import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import {
  orderedProgramIds,
  orderedProgramHostRule,
  rotateOrderedPrograms,
} from "../../mechanics/ordered-program-host";
import { definitionFor } from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";
import { spendClicks, spendCredits } from "../state/economy-mutation";
import { buildLegalAction } from "./action-builders";

export const ORDERED_PROGRAM_UPKEEP = "runner_start.ordered_program_upkeep";
const ROTATE_EFFECT = "rotate_ordered_runner_program_host";

export function orderedProgramHostEffect(
  state: GameState,
  hostId: CardInstanceId,
  reason:
    | "ordered_program_installed"
    | "ordered_program_paid_rotation"
    | "ordered_program_upkeep_rotated"
    | "ordered_program_upkeep_forced"
    | "ordered_program_upkeep_paid"
    | "ordered_program_upkeep_opened",
  before: CardInstanceId | undefined,
  after: CardInstanceId,
  paidCredits?: number,
): ResolvedGameEffect {
  const definition = definitionFor(state, hostId);
  return {
    effectId: `${reason}:${state.stateVersion}:${hostId}`,
    kind: "ordered_runner_program_host",
    reason,
    visibility: "public",
    side: "runner",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    ...(before
      ? { targetCardDefinitionId: definitionFor(state, before).id }
      : {}),
    cardDefinitionId: definitionFor(state, after).id,
    cardTitle: definitionFor(state, after).title,
    amount: orderedProgramIds(state, hostId).length,
    ...(paidCredits !== undefined ? { paidCredits } : {}),
  };
}

export function buildOrderedProgramRotationAction(
  state: GameState,
  id: CardInstanceId,
) {
  const rule = orderedProgramHostRule(state, id);
  if (
    !rule ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.runner.clicks < rule.rotateActions ||
    state.runner.credits < rule.rotateCredits ||
    orderedProgramIds(state, id).length < 2
  )
    return;
  const definitionId = state.cardInstances[id]!.definitionId;
  const cap =
    engineCardByDefinitionId(definitionId)!.engine.orderedRunnerProgramHost!;
  const abilityId = canonicalCapabilityId(definitionId, cap.capabilityKey);
  return buildLegalAction(
    state,
    "runner",
    "activated_card_ability",
    "Oberstes Programm nach unten legen",
    id,
    [{ clicks: rule.rotateActions, credits: rule.rotateCredits }],
    {
      cardId: id,
      cardImplementationEffectKind: ROTATE_EFFECT,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: cap.capabilityKey,
      cardImplementationAbilityId: abilityId,
    },
    { abilityRef: { sourceCardInstanceId: id, sourceAbilityId: abilityId } },
  );
}

export function resolvePaidOrderedProgramRotation(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.cardImplementationEffectKind !== ROTATE_EFFECT)
    return false;
  const id = action.source;
  const current = buildOrderedProgramRotationAction(state, id);
  const rule = orderedProgramHostRule(state, id);
  if (
    !rule ||
    !current ||
    current.actionId !== action.actionId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    JSON.stringify(current.costs) !== JSON.stringify(action.costs)
  )
    throw Error("ordered_runner_program_rotation_invalid");
  spendClicks(state, "runner", rule.rotateActions);
  spendCredits(state, "runner", rule.rotateCredits);
  const { before, after } = rotateOrderedPrograms(state, id);
  (action.resolvedEffects ??= []).push(
    orderedProgramHostEffect(
      state,
      id,
      "ordered_program_paid_rotation",
      before,
      after,
      rule.rotateCredits,
    ),
  );
  return true;
}

export function orderedProgramUpkeepDue(
  state: GameState,
  id: CardInstanceId,
): boolean {
  return (
    !!orderedProgramHostRule(state, id) &&
    orderedProgramIds(state, id).length > 0
  );
}

function suspendStartForOrderedMemory(state: GameState) {
  if (state.runner.memoryUsed <= runnerMemoryLimit(state)) return;
  if (!state.runnerTurnFlags)
    throw Error("ordered_program_start_flags_missing");
  state.runnerTurnFlags.orderedProgramStartMemoryPending = true;
}

export function openOrderedProgramUpkeep(
  state: GameState,
  id: CardInstanceId,
  effects?: ResolvedGameEffect[],
): boolean {
  const rule = orderedProgramHostRule(state, id);
  const [top, next = top] = orderedProgramIds(state, id);
  if (!rule || !top || !next) return false;
  if (state.runner.credits < rule.upkeepCredits) {
    const { before, after } = rotateOrderedPrograms(state, id);
    suspendStartForOrderedMemory(state);
    effects?.push(
      orderedProgramHostEffect(
        state,
        id,
        "ordered_program_upkeep_forced",
        before,
        after,
      ),
    );
    return true;
  }
  const definitionId = state.cardInstances[id]!.definitionId;
  state.pendingChoice = {
    choiceId: `${ORDERED_PROGRAM_UPKEEP}:${id}:${state.stateVersion + 1}`,
    source: ORDERED_PROGRAM_UPKEEP,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: definitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "runner_ordered_program_upkeep",
    prompt: "Oberstes Programm behalten oder nach unten legen?",
    options: [
      {
        id: "keep",
        value: "keep",
        label: `${rule.upkeepCredits} Credit zahlen und Programm behalten`,
        metadata: {
          creditCost: rule.upkeepCredits,
          targetDefinitionId: definitionFor(state, top).id,
        },
      },
      {
        id: "rotate",
        value: "rotate",
        label: "Oberstes Programm nach unten legen",
        metadata: {
          creditCost: 0,
          targetDefinitionId: definitionFor(state, next).id,
        },
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  effects?.push(
    orderedProgramHostEffect(
      state,
      id,
      "ordered_program_upkeep_opened",
      top,
      next,
      rule.upkeepCredits,
    ),
  );
  return true;
}

export function resolveOrderedProgramUpkeep(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const id = choice?.sourceCardInstanceId;
  const rule = id && orderedProgramHostRule(state, id);
  const [selected, ...extra] = selectedChoiceIds(player.selectedChoices);
  if (
    !id ||
    !rule ||
    choice?.source !== ORDERED_PROGRAM_UPKEEP ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    !state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds?.includes(id) ||
    extra.length ||
    (selected !== "keep" && selected !== "rotate")
  )
    throw Error("ordered_runner_program_upkeep_invalid");
  delete state.pendingChoice;
  const top = orderedProgramIds(state, id)[0];
  if (!top) throw Error("ordered_runner_program_upkeep_empty");
  if (selected === "keep") {
    spendCredits(state, "runner", rule.upkeepCredits);
    (action.resolvedEffects ??= []).push(
      orderedProgramHostEffect(
        state,
        id,
        "ordered_program_upkeep_paid",
        top,
        top,
        rule.upkeepCredits,
      ),
    );
  } else {
    const { before, after } = rotateOrderedPrograms(state, id);
    suspendStartForOrderedMemory(state);
    (action.resolvedEffects ??= []).push(
      orderedProgramHostEffect(
        state,
        id,
        "ordered_program_upkeep_rotated",
        before,
        after,
      ),
    );
  }
}
