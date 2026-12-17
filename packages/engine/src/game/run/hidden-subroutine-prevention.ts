import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { hiddenRunnerResourceRevealPayload, trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { isActionQuoteTransition } from "../action-quote-projection";
import { definitionFor } from "../state/card-server-lookup";
import { buildLegalAction } from "../turn/action-builders";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { availableRunnerRunCreditsWithoutSupport, runDurationPaymentHost, spendRunnerRunCredits } from "./run-duration-payment";
import { subroutineIsUnavailable, trodeSetIgnoresSubroutine } from "./trode-set";

const ABILITY = "hidden_prevent_encountered_subroutine";
function sourceFacts(state: GameState, id: CardInstanceId) {
  const run = state.run, source = state.cardInstances[id];
  if (!run?.encounteredIceId || run.phase !== "encounter_ice" ||
      state.timingPoint !== "run.encounter_ice" || state.activeSide !== "runner" ||
      state.trace || state.pendingChoice || !source || source.controller !== "runner" ||
      source.maintenance || !state.runner.rig.resources.includes(id)) return;
  const definition = definitionFor(state, id);
  const rule = cardImplementationForDefinitionId(definition.id)?.runnerUtilityLongtail;
  if (rule?.kind !== "hidden_resource_prevent_encountered_subroutine") return;
  if (availableRunnerRunCreditsWithoutSupport(runDurationPaymentHost(state)) < rule.creditCost) return;
  const iceId = run.encounteredIceId, ice = definitionFor(state, iceId);
  return {
    state, run, definition, rule, ice, iceId, cap: canonicalCapabilityId(definition.id, rule.capabilityKey),
    routines: effectiveIceRunSubroutines(state, iceId, ice),
  };
}
function canPrevent(f: NonNullable<ReturnType<typeof sourceFacts>>, index: number): boolean {
  return Number.isSafeInteger(index) && index >= 0 && index < f.routines.length &&
    !subroutineIsUnavailable(f.run, index) &&
    !trodeSetIgnoresSubroutine(f.state, f.ice, f.routines[index]!) &&
    !f.run.encounterUnbrokenSubroutineDamageProgress?.[index];
}

export function hiddenSubroutinePreventionActions(state: GameState): LegalAction[] {
  return state.runner.rig.resources.flatMap((id) => {
    const f = sourceFacts(state, id);
    if (!f) return [];
    return f.routines.flatMap((routine, index) => canPrevent(f, index) ? [
      buildLegalAction(state, "runner", "trigger_ability",
        `${f.definition.title}: Subroutine ${index + 1} verhindern`,
        id, [{ credits: f.rule.creditCost, trashInstalledCardId: id }], {
          runnerAbility: ABILITY, cardId: id, sourceDefinitionId: f.definition.id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: f.cap, cardImplementationAbilityKey: f.rule.capabilityKey,
          targetIceId: f.iceId, insideInformationSubroutineIndex: index,
          insideInformationSubroutineType: routine.type,
        }, { abilityRef: { sourceCardInstanceId: id, sourceAbilityId: f.cap },
          subroutineIndexes: [index], encounterSubroutineIds: [routine.id] }),
    ] : []);
  });
}
export function resolveHiddenSubroutinePrevention(state: GameState, action: LegalAction): boolean {
  if (action.payload?.runnerAbility !== ABILITY) return false;
  const id = action.source;
  const f = sourceFacts(state, id);
  const index = action.payload.insideInformationSubroutineIndex;
  if (!f || action.side !== "runner" || action.type !== "trigger_ability" ||
      action.expiresAtStateVersion !== state.stateVersion || action.payload.targetIceId !== f.iceId ||
      action.abilityRef?.sourceCardInstanceId !== id || action.abilityRef.sourceAbilityId !== f.cap ||
      action.costs.length !== 1 || action.costs[0]?.credits !== f.rule.creditCost || action.costs[0].trashInstalledCardId !== id ||
      typeof index !== "number" || !canPrevent(f, index) || action.subroutineIndexes?.length !== 1 ||
      action.subroutineIndexes[0] !== index || action.encounterSubroutineIds?.[0] !== f.routines[index]?.id ||
      action.payload.insideInformationSubroutineType !== f.routines[index]?.type)
    throw Error("hidden_subroutine_prevention_quote_changed");
  if (!spendRunnerRunCredits(runDurationPaymentHost(state), f.rule.creditCost, undefined, action).paid)
    throw Error("hidden_subroutine_prevention_credit_unavailable");
  if (!isActionQuoteTransition(state)) {
    action.payload = { ...action.payload, ...hiddenRunnerResourceRevealPayload(state, id), sourceTrashed: true };
  }
  trashRunnerInstalledCardToHeap(state, id, action, "runner");
  if (state.runner.rig.resources.includes(id)) throw Error("hidden_subroutine_prevention_source_not_trashed");
  (f.run.ignoredSubroutineIndexes ??= []).push(index);
  (action.resolvedEffects ??= []).push({
    effectId: `inside_information.${f.run.runId}.${state.stateVersion}`,
    kind: "prevent_ice_subroutine", visibility: "public", side: "runner",
    reason: "hidden_resource_prevented_subroutine",
    sourceDefinitionId: f.definition.id, targetCardDefinitionId: f.ice.id,
    subroutineIndex: index, subroutineType: f.routines[index]!.type,
    paidCredits: f.rule.creditCost, sourceTrashed: true, runId: f.run.runId,
  });
  return true;
}
