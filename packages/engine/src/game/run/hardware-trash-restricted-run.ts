import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  RunnerRestrictedRunGrant,
  ServerId,
} from "@netgrid/shared";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import { bankRestrictedRunGrant, consumeRestrictedRunGrant, currentRestrictedRunGrants, restrictedRunGrantAllows } from "../../mechanics/restricted-run-grants";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { runnerHardwareTrashReplacement } from "../install/runner-hardware-trash-replacement";
import { definitionFor } from "../state/card-server-lookup";
import { ensureRunnerTurnFlags, recordRunnerActionCapacityConsumed } from "../state/turn-flags-counters";
import type { buildLegalAction } from "../turn/action-builders";
import { runStartCreditLossForServer, runStartTaxForCorpRootAssets } from "./run-start-cost-facts";
import { scoredRunStartTagTollTotal } from "./scored-run-start-tag-toll";
import { evaluateRunStartEligibility } from "./run-start-eligibility";

const family = "hardware_trash_restricted_run";
const effectKind = "cannot_break_nontrace_damage_subroutines";
export const BANK_HARDWARE_TRASH_RUN = "bank_hardware_trash_restricted_run";
export const SPEND_HARDWARE_TRASH_RUN = "spend_hardware_trash_restricted_run";
type Fort = Exclude<ServerId, "new_remote">;
type Grant = RunnerRestrictedRunGrant & {
  effect: Extract<RunnerRestrictedRunGrant["effect"], { kind: typeof effectKind }>;
};

function sourceRule(state: GameState, sourceId: CardInstanceId) {
  const instance = state.cardInstances[sourceId];
  if (!instance) return;
  const definition = definitionFor(state, sourceId);
  const effect = engineCardByDefinitionId(definition.id)?.engine.runnerUtilityLongtail;
  if (effect?.kind !== family || effect.restriction !== effectKind) return;
  const sourceAbilityId = canonicalCapabilityId(definition.id, effect.capabilityKey);
  return { definition, sourceAbilityId, capabilityKey: effect.capabilityKey };
}

function binding(rule: NonNullable<ReturnType<typeof sourceRule>>, sourceId: CardInstanceId) {
  return {
    cardId: sourceId,
    sourceDefinitionId: rule.definition.id,
    cardImplementationCapabilityBindingKind: "card_spec_capability_key",
    cardImplementationAbilityId: rule.sourceAbilityId,
    cardImplementationAbilityKey: rule.capabilityKey,
  } as const;
}

function ownPaidWindow(state: GameState) {
  return state.activeSide === "runner" &&
    !state.winner && !state.pendingChoice && !state.eventModificationWindow &&
    Number.isSafeInteger(state.turnSerial) &&
    requireRunnerTurnRunHistory(state).current !== null &&
    ((state.timingPoint === "runner_action.main" && !state.run) || !!state.run);
}

function activeSource(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  const used = state.runnerTurnFlags?.hardwareTrashRestrictedRunUsed;
  return instance?.controller === "runner" && instance.faceup && !instance.maintenance &&
    state.runner.rig.resources.includes(id) &&
    (!used || used.turnSerial !== state.turnSerial || !used.sourceIds.includes(id));
}

function hardwareCostTargets(state: GameState) {
  return state.runner.rig.hardware.filter((id) => {
    const card = state.cardInstances[id];
    return card?.controller === "runner" && card.faceup &&
      definitionFor(state, id).type === "hardware" &&
      !runnerHardwareTrashReplacement(state, id);
  }).sort();
}

function grants(state: GameState) {
  return currentRestrictedRunGrants(state).filter((grant): grant is Grant =>
    grant.effect.kind === effectKind,
  );
}

export function hasHardwareTrashRestrictedRun(state: GameState) {
  return grants(state).length > 0 ||
    (state.runner.rig.resources.some((id) => activeSource(state, id) && sourceRule(state, id)) &&
      hardwareCostTargets(state).length > 0);
}

export function hardwareTrashRunPreparationActions(state: GameState, action: typeof buildLegalAction): LegalAction[] {
  if (!ownPaidWindow(state)) return [];
  const targets = hardwareCostTargets(state);
  const clearForts =
    runStartTaxForCorpRootAssets(state).amount === 0 && scoredRunStartTagTollTotal(state) === 0
      ? state.corp.servers.filter((server) =>
          server.ice.length === 0 && evaluateRunStartEligibility(state, server.id).allowed &&
          runStartCreditLossForServer(state, server.id).amount === 0,
        ).map((server) => server.id).join(",")
      : "";
  return state.runner.rig.resources.flatMap((id) => {
    const rule = activeSource(state, id) ? sourceRule(state, id) : undefined;
    if (!rule) return [];
    return targets.map((targetId) => ({
      ...action(state, "runner", "trigger_ability",
        `${rule.definition.title}: Hardware für eine Run-Aktion trashen`, id, [], {
          ...binding(rule, id),
          runnerAbility: BANK_HARDWARE_TRASH_RUN,
          targetCardId: targetId,
          targetDefinitionId: definitionFor(state, targetId).id,
          hardwareTrashRunCapacity: 1,
          hardwareTrashRunClearForts: clearForts,
        }),
      abilityRef: { sourceCardInstanceId: id, sourceAbilityId: rule.sourceAbilityId },
    }));
  });
}

function assertBinding(state: GameState, action: LegalAction) {
  const id = action.source as CardInstanceId;
  const rule = sourceRule(state, id);
  if (!rule || action.side !== "runner" ||
    action.abilityRef?.sourceCardInstanceId !== id ||
    action.abilityRef.sourceAbilityId !== rule.sourceAbilityId ||
    Object.entries(binding(rule, id)).some(([key, value]) => action.payload?.[key] !== value))
    throw Error("hardware_trash_restricted_run_source_unbound");
  return rule;
}

export function bankHardwareTrashRun(state: GameState, action: LegalAction): boolean {
  if (action.payload?.runnerAbility !== BANK_HARDWARE_TRASH_RUN) return false;
  const targetId = action.payload.targetCardId;
  const id = action.source as CardInstanceId;
  const rule = assertBinding(state, action);
  if (!ownPaidWindow(state) || !activeSource(state, id) || typeof targetId !== "string" ||
    !hardwareCostTargets(state).includes(targetId) || action.costs.length ||
    action.payload.hardwareTrashRunCapacity !== 1)
    throw Error("hardware_trash_restricted_run_cost_unavailable");
  const target = definitionFor(state, targetId);
  if (target.id !== action.payload.targetDefinitionId)
    throw Error("hardware_trash_restricted_run_target_unbound");
  trashRunnerInstalledCardToHeap(state, targetId, action, "runner");
  if (!state.runner.heap.includes(targetId) || state.runner.rig.hardware.includes(targetId))
    throw Error("hardware_trash_restricted_run_cost_not_paid");
  const flags = ensureRunnerTurnFlags(state);
  const turnSerial = state.turnSerial!;
  const used = flags.hardwareTrashRestrictedRunUsed?.turnSerial === turnSerial
    ? flags.hardwareTrashRestrictedRunUsed.sourceIds : [];
  flags.hardwareTrashRestrictedRunUsed = { turnSerial, sourceIds: [...used, id].sort() };
  bankRestrictedRunGrant(state, {
    sourceCardId: id,
    sourceDefinitionId: rule.definition.id,
    target: { kind: "any_fort" },
    effect: { kind: effectKind, paidHardwareDefinitionId: target.id },
  });
  (action.resolvedEffects ??= []).push({
    effectId: `${state.stateVersion}.restricted_run_hardware_cost`,
    kind: "gain_actions", reason: "restricted_run_hardware_cost",
    visibility: "public", side: "runner", amount: 1,
    sourceDefinitionId: rule.definition.id, sourceTitle: rule.definition.title,
    targetCardDefinitionId: target.id, cardTitle: target.title,
  });
  return true;
}

export function hardwareTrashRestrictedRunActions(
  state: GameState, action: typeof buildLegalAction, serverId: Fort,
  label: string, tax: number, runPayload: NonNullable<LegalAction["payload"]>,
): LegalAction[] {
  if (!ownPaidWindow(state) || state.run || !evaluateRunStartEligibility(state, serverId).allowed)
    return [];
  return grants(state).flatMap((grant) => {
    if (!restrictedRunGrantAllows(grant, serverId)) return [];
    const rule = sourceRule(state, grant.sourceCardId);
    if (!rule || rule.definition.id !== grant.sourceDefinitionId)
      throw Error("hardware_trash_restricted_run_grant_unbound");
    return [{
      ...action(state, "runner", "start_run", `${rule.definition.title}: ${label}`,
        grant.sourceCardId, tax ? [{ credits: tax }] : [], {
          ...runPayload, ...binding(rule, grant.sourceCardId),
          runnerAbility: SPEND_HARDWARE_TRASH_RUN,
          nontraceDamageBreakRestriction: true,
          targetDefinitionId: grant.effect.paidHardwareDefinitionId,
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        }),
      abilityRef: { sourceCardInstanceId: grant.sourceCardId, sourceAbilityId: rule.sourceAbilityId },
    }];
  });
}

export function spendHardwareTrashRun(state: GameState, action: LegalAction, serverId: Fort) {
  if (action.payload?.runnerAbility !== SPEND_HARDWARE_TRASH_RUN) return;
  const rule = assertBinding(state, action);
  if (!ownPaidWindow(state) || state.run || !evaluateRunStartEligibility(state, serverId).allowed ||
    action.payload.nontraceDamageBreakRestriction !== true ||
    action.costs.some((cost) => (cost.clicks ?? 0) > 0))
    throw Error("hardware_trash_restricted_run_spend_invalid");
  const grant = consumeRestrictedRunGrant(state, (candidate) =>
    candidate.sourceCardId === action.source && candidate.sourceDefinitionId === rule.definition.id &&
    candidate.effect.kind === effectKind &&
    candidate.effect.paidHardwareDefinitionId === action.payload?.targetDefinitionId &&
    restrictedRunGrantAllows(candidate, serverId),
  );
  if (!grant) throw Error("hardware_trash_restricted_run_grant_missing");
  recordRunnerActionCapacityConsumed(state, 1);
  (action.resolvedEffects ??= []).push({
    effectId: `${state.stateVersion}.restricted_run_nontrace_damage_started`,
    kind: "start_run", reason: "restricted_run_nontrace_damage_started", amount: 1,
    runId: state.stateVersion + 1,
    visibility: "public", side: "runner", serverId,
    sourceDefinitionId: rule.definition.id, sourceTitle: rule.definition.title,
  });
  return { sourceDefinitionId: rule.definition.id, sourceAbilityId: rule.sourceAbilityId };
}
