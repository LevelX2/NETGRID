import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  SubroutineDefinition,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { effectiveCardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { publicCounterMutation } from "../counters/public-counter-mutations";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import type { buildLegalAction } from "../turn/action-builders";

export function visibleRunnerIcebreaker(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  return (
    instance?.faceup === true &&
    instance.controller === "runner" &&
    state.runner.rig.programs.includes(id) &&
    effectiveCardHasNormalizedSubtype(state, id, "icebreaker")
  );
}

export function totalPublicRunnerIcebreakerCounters(
  state: GameState,
  counterType: CounterType,
): number {
  return state.runner.rig.programs.reduce(
    (total, id) =>
      total +
      (visibleRunnerIcebreaker(state, id)
        ? cardCounter(state, id, counterType)
        : 0),
    0,
  );
}

export function runnerIcebreakerCounterConditionMet(
  state: GameState,
  subroutine: SubroutineDefinition,
): boolean {
  const condition = subroutine.runnerIcebreakerCounter;
  if (
    !condition ||
    !Number.isSafeInteger(condition.minimum) ||
    condition.minimum <= 0
  )
    throw Error("runner_icebreaker_counter_condition_unbound");
  return state.runner.rig.programs.some(
    (id) =>
      visibleRunnerIcebreaker(state, id) &&
      cardCounter(state, id, condition.counterType) >= condition.minimum,
  );
}

export function markUsedIcebreakersAfterEncounter(
  state: GameState,
  action?: LegalAction,
): void {
  const run = state.run;
  const iceId = run?.encounteredIceId;
  const ice = iceId && state.cardInstances[iceId];
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    !iceId ||
    !ice ||
    ice.maintenance ||
    (!ice.rezzed && !isCurrentTemporaryIceEncounter(state, iceId))
  )
    return;
  const rule = engineCardByDefinitionId(
    ice.definitionId,
  )?.engine.fortRunWindows?.find(
    (entry) => entry.kind === "mark_used_icebreakers_after_encounter",
  );
  if (!rule || rule.kind !== "mark_used_icebreakers_after_encounter") return;
  if (!Number.isSafeInteger(rule.amount) || rule.amount <= 0)
    throw Error("encounter_icebreaker_counter_amount_invalid");
  const targets = [...new Set(run.usedIcebreakerIdsThisEncounter ?? [])]
    .filter((id) => visibleRunnerIcebreaker(state, id))
    .sort();
  if (!targets.length) return;
  if (!action) throw Error("encounter_icebreaker_counter_action_unbound");
  for (const id of targets)
    mutate(state, action, id, rule.counterType, rule.amount, ice.definitionId);
  delete run.usedIcebreakerIdsThisEncounter;
}

function mutate(
  state: GameState,
  action: LegalAction,
  target: CardInstanceId,
  counterType: CounterType,
  delta: number,
  sourceDefinitionId: number,
) {
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    mutatePublicIcebreakerCounter(
      state,
      target,
      counterType,
      delta,
      sourceDefinitionId,
      `encounter_icebreaker_counter:${target}:${action.resolvedEffects?.length ?? 0}`,
      delta > 0
        ? "used_icebreaker_after_encounter"
        : "runner_icebreaker_counter_removal",
    ),
  ];
}

export function mutatePublicIcebreakerCounter(
  state: GameState,
  target: CardInstanceId,
  counterType: CounterType,
  delta: number,
  sourceDefinitionId: number,
  effectId: string,
  reason: string,
): ResolvedGameEffect {
  if (!visibleRunnerIcebreaker(state, target))
    throw Error("public_icebreaker_counter_target_invalid");
  const before = cardCounter(state, target, counterType);
  const after = before + delta;
  const definitionId = state.cardInstances[target]!.definitionId;
  setCardCounter(state, target, counterType, after);
  return {
    effectId,
    kind: "counter_change",
    visibility: "public",
    side: "runner",
    sourceDefinitionId,
    sourceTitle: CARD_DEFINITIONS_BY_ID[sourceDefinitionId]!.title,
    cardDefinitionId: definitionId,
    cardTitle: CARD_DEFINITIONS_BY_ID[definitionId]!.title,
    counterType,
    amount: Math.abs(delta),
    ...(delta > 0
      ? { addedCounterAmount: delta }
      : { removedCounterAmount: -delta }),
    remainingCounters: after,
    counterMutation: publicCounterMutation({
      operation: delta > 0 ? "add" : "remove",
      counterType,
      scope: { kind: "public_card", side: "runner", cardInstanceId: target },
      before,
      after,
    }),
    reason,
  };
}

export function ripCounterRemovalActions(
  state: GameState,
  action: typeof buildLegalAction,
  availableCredits: number,
): LegalAction[] {
  if (state.runner.clicks <= 0 || availableCredits < 1) return [];
  return state.runner.rig.programs
    .filter(
      (id) =>
        visibleRunnerIcebreaker(state, id) && cardCounter(state, id, "rip") > 0,
    )
    .map((id) =>
      action(
        state,
        "runner",
        "trigger_ability",
        `RIP-Marker von ${CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.title} entfernen`,
        id,
        [{ clicks: 1, credits: 1 }],
        {
          cardId: id,
          sourceDefinitionId: state.cardInstances[id]!.definitionId,
          sourceTitle:
            CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!
              .title,
          runnerAbility: "remove_icebreaker_rip_counter",
          counterType: "rip",
          removeCounterAmount: 1,
          counterRemoveCreditCost: 1,
        },
      ),
    );
}

export function resolveRipCounterRemoval(
  state: GameState,
  action: LegalAction,
  spendClick: () => void,
  spendCredits: (amount: number) => void,
): void {
  const target = action.source;
  if (
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    action.side !== "runner" ||
    state.runner.clicks < 1 ||
    state.runner.credits < 1 ||
    action.payload?.cardId !== target ||
    !visibleRunnerIcebreaker(state, target) ||
    cardCounter(state, target, "rip") < 1
  )
    throw Error("icebreaker_rip_counter_removal_unbound");
  spendClick();
  spendCredits(1);
  mutate(
    state,
    action,
    target,
    "rip",
    -1,
    state.cardInstances[target]!.definitionId,
  );
}
