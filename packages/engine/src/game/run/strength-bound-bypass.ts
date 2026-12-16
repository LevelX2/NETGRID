import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { buildLegalAction } from "../turn/action-builders";
import { definitionFor } from "../state/card-server-lookup";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { addEncounterBreakerStrength } from "../state/temporary-breaker-strength";
import {
  availableRunnerRunCredits,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";

const PASS = "paid_strength_bound_stealth_pass";
const BOOST = "paid_strength_bound_stealth_boost";

function exactFacts(state: GameState, id: CardInstanceId) {
  const run = state.run,
    card = state.cardInstances[id];
  if (
    !run?.encounteredIceId ||
    run.phase !== "encounter_ice" ||
    state.timingPoint !== "run.encounter_ice" ||
    !card?.faceup ||
    card.maintenance ||
    card.controller !== "runner" ||
    !state.runner.rig.programs.includes(id)
  )
    return undefined;
  const definition = definitionFor(state, id);
  const program = cardImplementationForDefinitionId(definition.id);
  const rule = program?.runnerUtilityLongtail;
  if (rule?.kind !== "strength_bound_stealth_bypass") return undefined;
  if (
    !("capabilityKey" in rule) ||
    program?.icebreakerCreditSourceRestriction !== "stealth" ||
    ![rule.passCost, rule.strengthCost, rule.strengthGain].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) ||
    definition.type !== "program" ||
    definition.subtypes.includes("icebreaker")
  )
    throw Error("strength_bound_bypass_spec_invalid");
  const cap = canonicalCapabilityId(definition.id, rule.capabilityKey);
  const ice = definitionFor(state, run.encounteredIceId);
  const strength = (definition.strength ?? 0) + card.strengthModifier;
  const required = currentEffectiveIceStrength(state, run.encounteredIceId);
  const needed = Math.max(
    0,
    Math.ceil((required - strength) / rule.strengthGain),
  );
  const totalCredits = needed * rule.strengthCost + rule.passCost;
  const available = availableRunnerRunCredits(
    runDurationPaymentHost(state),
    id,
  );
  return {
    run,
    card,
    definition,
    rule,
    cap,
    ice,
    strength,
    required,
    needed,
    totalCredits,
    available,
    iceId: run.encounteredIceId,
  };
}

export function strengthBoundBypassActions(state: GameState): LegalAction[] {
  if (state.activeSide !== "runner") return [];
  return state.runner.rig.programs.flatMap((id) => {
    const f = exactFacts(state, id);
    if (!f) return [];
    return ([BOOST, PASS] as const).flatMap((kind) => {
      const price = kind === BOOST ? f.rule.strengthCost : f.rule.passCost;
      if (price > f.available || (kind === PASS && f.needed > 0)) return [];
      const action = buildLegalAction(
        state,
        "runner",
        "trigger_ability",
        kind === BOOST
          ? `${f.definition.title}: Stärke +${f.rule.strengthGain}`
          : `${f.definition.title}: ICE passieren`,
        id,
        [{ credits: price }],
        {
          runnerAbility: kind,
          cardId: id,
          sourceDefinitionId: f.definition.id,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: f.cap,
          cardImplementationAbilityKey: f.rule.capabilityKey,
          strengthBoundBypassIceId: f.iceId,
          strengthBoundBypassIceDefinitionId: f.ice.id,
          strengthBoundBypassStrength: f.strength,
          strengthBoundBypassRequired: f.required,
          strengthBoundBypassNeed: f.needed,
          strengthBoundBypassTotalCredits: f.totalCredits,
          strengthBoundBypassAvailable: f.available,
        },
        { abilityRef: { sourceCardInstanceId: id, sourceAbilityId: f.cap } },
      );
      return [action];
    });
  });
}

export function resolveStrengthBoundBypass(
  state: GameState,
  action: LegalAction,
  continueRun: (a: LegalAction) => void,
): boolean {
  const kind = action.payload?.runnerAbility;
  if (kind !== BOOST && kind !== PASS) return false;
  if (
    action.side !== "runner" ||
    action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("strength_bound_bypass_action_stale");
  const id = action.source;
  const f = exactFacts(state, id);
  const price = kind === BOOST ? f?.rule.strengthCost : f?.rule.passCost;
  if (
    !f ||
    price === undefined ||
    price > f.available ||
    (kind === PASS && f.needed > 0) ||
    action.abilityRef?.sourceCardInstanceId !== id ||
    action.abilityRef?.sourceAbilityId !== f.cap ||
    action.costs.length !== 1 ||
    action.costs[0]?.credits !== price ||
    action.payload?.strengthBoundBypassIceId !== f.iceId ||
    action.payload.strengthBoundBypassStrength !== f.strength ||
    action.payload.strengthBoundBypassRequired !== f.required
  )
    throw Error("strength_bound_bypass_quote_revalidation_failed");
  const spent = spendRunnerRunCredits(
    runDurationPaymentHost(state),
    price,
    id,
    action,
  );
  if (
    !spent.paid ||
    spent.normalCreditsSpent ||
    spent.badPublicityCreditsSpent ||
    spent.temporaryRunCreditsSpent
  )
    throw Error("strength_bound_bypass_paid_without_stealth");
  if (kind === BOOST)
    addEncounterBreakerStrength(state, id, f.rule.strengthGain);
  (action.resolvedEffects ??= []).push({
    effectId: `strength_bound_bypass.${f.run.runId}.${state.stateVersion + 1}`,
    kind: "runner_strength_bound_bypass",
    side: "runner",
    visibility: "public",
    sourceDefinitionId: f.definition.id,
    cardDefinitionId: f.ice.id,
    amount: f.strength + (kind === BOOST ? f.rule.strengthGain : 0),
    paidCredits: price,
    reason: kind === BOOST ? "stealth_strength_boost" : "stealth_ice_pass",
  });
  if (kind === PASS) {
    if (
      f.run.encounterUnbrokenSubroutineDamageProgress &&
      Object.keys(f.run.encounterUnbrokenSubroutineDamageProgress).some(
        (i) => !f.run.resolvedSubroutineIndexes.includes(Number(i)),
      )
    )
      throw Error("strength_bound_bypass_subroutine_started");
    f.run.bypassedCurrentIce = true;
    // Ignored, not resolved or broken: effects requiring a landed subroutine
    // or an actual breaker payment must not see a successful resolution.
    f.run.ignoredSubroutineIndexes = [
      ...new Set([
        ...(f.run.ignoredSubroutineIndexes ?? []),
        ...effectiveIceRunSubroutines(state, f.iceId, f.ice)
          .map((_, i) => i)
          .filter(
            (i) =>
              !f.run.brokenSubroutineIndexes.includes(i) &&
              !f.run.resolvedSubroutineIndexes.includes(i),
          ),
      ]),
    ];
    continueRun(action);
  }
  return true;
}
