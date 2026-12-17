import { runnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { queueDamageControlIceTrash } from "../corp/damage-control-reactions";
import { runnerTrashBlockedInFort } from "./fort-trash-protection";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { definitionFor } from "../state/card-server-lookup";
import { removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction } from "../turn/action-builders";
import { openInstalledIceTrashAttempt } from "./installed-ice-trash-protection";
import { trashTemporaryEncounterIce } from "./successful-run-followups";

export const STRENGTH_BOUND_STEALTH_TRASH = "paid_strength_bound_stealth_trash";
function currentFacts(state: GameState, source: CardInstanceId) {
  const run = state.run;
  const iceId = run?.encounteredIceId;
  if (
    !iceId ||
    !runnerMayTrashCorpCards(state) ||
    run.phase !== "encounter_ice" ||
    state.timingPoint !== "run.encounter_ice" ||
    state.activeSide !== "runner" ||
    run.position.kind !== "ice" ||
    !state.runner.rig.programs.includes(source) ||
    !state.cardInstances[source]?.faceup ||
    state.cardInstances[source]?.maintenance ||
    state.cardInstances[source]?.controller !== "runner" ||
    Object.keys(run.encounterUnbrokenSubroutineDamageProgress ?? {}).some(
      (i) => !run.resolvedSubroutineIndexes.includes(Number(i)),
    )
  )
    return undefined;
  const target = state.cardInstances[iceId];
  const temporary = isCurrentTemporaryIceEncounter(state, iceId);
  if (
    !temporary &&
    (!target?.rezzed ||
      !target.faceup ||
      runnerTrashBlockedInFort(state, iceId) ||
      state.corp.servers.find((s) => s.id === run.attackedServerId)?.ice[
        run.position.iceIndex
      ] !== iceId)
  )
    return undefined;
  const breaker = definitionFor(state, source);
  const definition = cardImplementationForDefinitionId(breaker.id);
  const rule = definition?.runnerUtilityLongtail;
  if (
    rule?.kind !== "strength_bound_stealth_trash" ||
    !("capabilityKey" in rule) ||
    definition?.icebreakerCreditSourceRestriction !== "stealth" ||
    !breaker.subtypes.includes("icebreaker")
  )
    return undefined;
  const costs = runnerInstalledCardIds(state)
    .sort()
    .filter((id) => {
      const c = state.cardInstances[id];
      return (
        id !== source &&
        c?.faceup &&
        c.owner === "runner" &&
        c.controller === "runner" &&
        definitionFor(state, id).subtypes.includes("stealth")
      );
    });
  return {
    rule,
    cap: canonicalCapabilityId(breaker.id, rule.capabilityKey),
    breaker,
    ice: definitionFor(state, iceId),
    iceId,
    temporary,
    costs,
  };
}

export function strengthBoundStealthTrashActions(
  state: GameState,
  source: CardInstanceId,
  strength: number,
  required: number,
): LegalAction[] {
  if (strength < required) return [];
  const f = currentFacts(state, source);
  if (!f) return [];
  return f.costs.map((id, index) =>
    buildLegalAction(
      state,
      "runner",
      "trigger_ability",
      `${f.breaker.title} (${index + 1}/${f.costs.length}): ${definitionFor(state, id).title} im Tausch gegen ${f.ice.title} trashen`,
      source,
      [{ credits: 0 }, { trashInstalledCardId: id }],
      {
        runnerAbility: STRENGTH_BOUND_STEALTH_TRASH,
        cardId: source,
        targetCardId: id,
        iceId: f.iceId,
        sourceDefinitionId: f.breaker.id,
        targetIceDefinitionId: f.ice.id,
        stealthTrashCostDefinitionId: definitionFor(state, id).id,
        stealthTrashCostOption: index + 1,
        stealthTrashCostOptions: f.costs.length,
        currentStrengthBoundTrashStrength: strength,
        currentStrengthBoundTrashRequired: required,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: f.cap,
        cardImplementationAbilityKey: f.rule.capabilityKey,
      },
      { abilityRef: { sourceCardInstanceId: source, sourceAbilityId: f.cap } },
    ),
  );
}

export function resolveStrengthBoundStealthTrash(
  state: GameState,
  action: LegalAction,
  callbacks: {
    strength: (source: CardInstanceId, ice: CardInstanceId) => number;
    iceStrength: (id: CardInstanceId) => number;
    trashRunner: (id: CardInstanceId, a: LegalAction) => void;
    trashCorp: (id: CardInstanceId, a: LegalAction) => void;
    continueRun: (a: LegalAction) => void;
  },
): boolean {
  if (action.payload?.runnerAbility !== STRENGTH_BOUND_STEALTH_TRASH)
    return false;
  const f = currentFacts(state, action.source);
  const id = action.payload?.targetCardId;
  if (
    !f ||
    typeof id !== "string" ||
    action.type !== "trigger_ability" ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.iceId !== f.iceId ||
    !f.costs.includes(id) ||
    action.payload.stealthTrashCostOption !== f.costs.indexOf(id) + 1 ||
    action.payload.stealthTrashCostOptions !== f.costs.length ||
    action.abilityRef?.sourceAbilityId !== f.cap ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.costs.length !== 2 ||
    action.costs[0]?.credits !== 0 ||
    action.costs[1]?.trashInstalledCardId !== id
  )
    throw Error("strength_bound_stealth_trash_binding_invalid");
  const strength = callbacks.strength(action.source, f.iceId);
  const required = callbacks.iceStrength(f.iceId);
  if (
    strength < required ||
    action.payload?.currentStrengthBoundTrashStrength !== strength ||
    action.payload?.currentStrengthBoundTrashRequired !== required
  )
    throw Error("strength_bound_stealth_trash_strength_changed");
  callbacks.trashRunner(id, action);
  if (!state.runner.heap.includes(id))
    throw Error("strength_bound_stealth_trash_cost_not_paid");
  if (
    openInstalledIceTrashAttempt(
      state,
      action,
      f.iceId,
      f.breaker.id,
      "continue_encounter",
      [],
      undefined,
      f.temporary,
    ) ||
    queueDamageControlIceTrash(state, f.iceId, action, undefined, {
      temporary: f.temporary,
      continueEncounterAfterTrash: true,
    })
  )
    return true;
  if (f.temporary) {
    if (
      !trashTemporaryEncounterIce(
        {
          state,
          zones: {
            removeFromAllZones: (cid) => removeFromAllZones(state, cid),
          },
        },
        f.iceId,
        action,
      )
    )
      throw Error("strength_bound_stealth_trash_temp_ice_changed");
  } else callbacks.trashCorp(f.iceId, action);
  if (!state.corp.archives.includes(f.iceId))
    throw Error("strength_bound_stealth_trash_target_not_paid");
  (action.resolvedEffects ??= []).push({
    effectId: `strength_bound_stealth_trash:${f.iceId}:${state.stateVersion + 1}`,
    kind: "runner_strength_bound_ice_trash",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: f.breaker.id,
    cardDefinitionId: f.ice.id,
    targetCardInstanceId: f.iceId,
    paidCredits: 0,
    amount: strength,
    paidCardDefinitionId: definitionFor(state, id).id,
  });
  action.payload = { ...action.payload, removedEncounteredIceId: f.iceId };
  callbacks.continueRun(action);
  return true;
}
