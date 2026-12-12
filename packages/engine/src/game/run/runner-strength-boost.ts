import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { CardImplementationDefinition } from "../../card-implementations/types";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { addEncounterBreakerStrength } from "../state/temporary-breaker-strength";
import { rollDeterministicDie } from "../state/draw-random";

export type RunnerStrengthBoostRule = NonNullable<
  CardImplementationDefinition["runnerRunStrengthBoost"]
>;
export type StrengthBoostMode = "safe" | "die";

export function activeInstalledRunnerCard(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const card = state.cardInstances[id];
  return (
    isInstalledRunnerCard(state, id) &&
    card?.controller === "runner" &&
    card.owner === "runner" &&
    card.faceup === true &&
    card.rezzed === true &&
    card.maintenance !== true
  );
}

export function eligibleStrengthBoostTarget(
  state: GameState,
  id: CardInstanceId,
): boolean {
  return (
    activeInstalledRunnerCard(state, id) &&
    CARD_DEFINITIONS_BY_ID[
      state.cardInstances[id]!.definitionId
    ]?.subtypes.includes("icebreaker") === true
  );
}

export function strengthBoostTargetSurvivesCost(
  state: GameState,
  targetId: CardInstanceId,
  sourceId: CardInstanceId,
  rule: RunnerStrengthBoostRule,
): boolean {
  if (!rule.cost.trashSelf) return true;
  const seen = new Set<CardInstanceId>();
  let id: CardInstanceId | undefined = targetId;
  while (id) {
    if (id === sourceId) return false;
    if (seen.has(id)) throw Error("runner_strength_boost_host_cycle");
    seen.add(id);
    id = state.cardInstances[id]?.hostedOn;
  }
  return true;
}

export function canUseRunnerStrengthBoost(
  state: GameState,
  sourceId: CardInstanceId,
  rule: RunnerStrengthBoostRule,
): boolean {
  return (
    state.activeSide === "runner" &&
    state.timingPoint === "run.encounter_ice" &&
    state.run?.phase === "encounter_ice" &&
    !!state.run.encounteredIceId &&
    activeInstalledRunnerCard(state, sourceId) &&
    !(rule.cost.tap && state.cardInstances[sourceId]?.tapped) &&
    !state.run.runStrengthBoostUsedSourceIds?.includes(sourceId)
  );
}

/** The deterministic outcome owner is shared by execution and explicit hypothetical outcomes.
 * It never rolls, pays a source cost or changes a target's breaker matching rules. */
export function applyRunnerStrengthBoostOutcome(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  amount: number,
  duration: RunnerStrengthBoostRule["duration"],
): void {
  if (
    !state.run ||
    state.run.phase !== "encounter_ice" ||
    !eligibleStrengthBoostTarget(state, targetId) ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    state.run.runStrengthBoostUsedSourceIds?.includes(sourceId)
  )
    throw Error("runner_strength_boost_outcome_binding_invalid");
  state.run.runStrengthBoostUsedSourceIds = [
    ...(state.run.runStrengthBoostUsedSourceIds ?? []),
    sourceId,
  ].sort();
  if (amount === 0) return;
  if (duration === "current_run") {
    state.run.remainderStrengthBonusByBreaker = {
      ...state.run.remainderStrengthBonusByBreaker,
      [targetId]:
        (state.run.remainderStrengthBonusByBreaker?.[targetId] ?? 0) + amount,
    };
  } else {
    addEncounterBreakerStrength(state, targetId, amount);
    const breakerState = (state.run.breakerState ??= {
      strengthModifiersByBreakerInstanceId: {},
      brokenSubroutineCountByBreakerInstanceId: {},
      pendingFreeBreaks: [],
    });
    (breakerState.strengthModifiersByBreakerInstanceId[targetId] ??= []).push({
      amount,
      duration,
      source: `strength_support:${sourceId}`,
    });
  }
}

export function completeRunnerStrengthBoost(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  rule: RunnerStrengthBoostRule,
  mode: StrengthBoostMode,
): void {
  if (mode !== "safe" && mode !== "die")
    throw Error("runner_strength_boost_mode_invalid");
  if (mode === "die" && !rule.dieAlternative)
    throw Error("runner_strength_boost_die_missing");
  if (!eligibleStrengthBoostTarget(state, targetId) || !state.run)
    throw Error("runner_strength_boost_target_unavailable");
  const die =
    mode === "die"
      ? rollDeterministicDie(state, [65, state.run.runId, sourceId, targetId])
      : undefined;
  const amount =
    die === undefined
      ? rule.amount
      : die >= rule.dieAlternative!.successAtLeast
        ? rule.dieAlternative!.amount
        : 0;
  applyRunnerStrengthBoostOutcome(
    state,
    sourceId,
    targetId,
    amount,
    rule.duration,
  );
  action.payload = {
    ...action.payload,
    runnerAbility: "boost_icebreaker_for_run",
    sourceCardDefinitionId: state.cardInstances[sourceId]!.definitionId,
    targetCardDefinitionId: state.cardInstances[targetId]!.definitionId,
    targetCardId: targetId,
    strengthBoostMode: mode,
    strengthBoostDuration: rule.duration,
    strengthBonusApplied: amount,
    ...(die === undefined ? {} : { strengthBoostDieRoll: die }),
    ...(rule.cost.trashSelf ? { selfTrashed: true } : {}),
  };
}

export function runnerStrengthBoostForSource(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  return (
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.runnerRunStrengthBoost
  );
}
