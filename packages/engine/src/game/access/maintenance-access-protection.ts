import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { findRebuiltOffer } from "../turn/source-bound-action";
import {
  maintenanceDiscounts,
  payMaintenanceReserve,
  recordCorpRewards,
} from "../turn/corp-maintenance-rewards";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendClicks, spendCredits } from "../state/economy-mutation";
import {
  expandRunnerMaintenancePayments,
  payRunnerMaintenanceCredits,
} from "../payment/runner-maintenance-payment";
import {
  currentAccessIdentity,
  isInstalledCorpRoot,
  isInstalledMaintenanceSource,
  payMaintenanceEntryCost,
} from "../state/maintenance-state";
import { buildLegalAction } from "../turn/action-builders";
import { recordNormalMaintenanceCompletion } from "../turn/normal-maintenance-rewards";
import type { ResolvedTrashContribution } from "../../ability-engine/trash-cost-modifiers";
import {
  endInstalledMaintenance,
  normalMaintenanceRepairCost,
} from "../../mechanics/maintenance-repair";

/** Bind an effect before payment; a live access or explicit conditional frame owns timing. */
export function bindMaintenanceTrashContribution(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
): ResolvedTrashContribution {
  const source = state.cardInstances[sourceId],
    target = state.cardInstances[targetId];
  const rule =
    source &&
    cardImplementationForDefinitionId(source.definitionId)?.maintenance
      ?.accessProtection;
  if (
    !source ||
    !target ||
    !rule ||
    sourceId === targetId ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !source.rezzed ||
    source.maintenance ||
    !isInstalledCorpRoot(state, sourceId) ||
    !isInstalledCorpRoot(state, targetId) ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverRoot" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverRoot" ||
    source.zone.serverId !== target.zone.serverId ||
    !["asset", "upgrade"].includes(definitionFor(state, targetId).type)
  )
    throw Error("maintenance_contribution_binding_invalid");
  return {
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: source.definitionId,
    sourceTitle: definitionFor(state, sourceId).title,
    targetCardInstanceId: targetId,
    serverId: target.zone.serverId,
    amount: rule.contribution.amount,
  };
}

/** One source decides at a time, after all already-pending access effects. */
export function maintenanceAccessProtectionActions(
  state: GameState,
): LegalAction[] | undefined {
  if (
    !state.run ||
    state.pendingChoice ||
    state.timingPoint !== "access.resolve_card"
  )
    return;
  const accessId = currentAccessIdentity(state);
  const targetId = state.run?.accessedCardId;
  if (!targetId || !isInstalledCorpRoot(state, targetId)) return;
  const target = state.cardInstances[targetId]!;
  const targetDefinition = definitionFor(state, targetId);
  if (targetDefinition.type !== "asset" && targetDefinition.type !== "upgrade")
    return;
  const zone = target.zone;
  if (!isCorpRootZone(zone)) return;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === zone.serverId,
  )!;

  const decided = state.run.accessProtectionDecisions;
  if (decided && decided.accessId !== accessId)
    throw new Error("maintenance_access_binding_stale");
  for (const sourceId of server.root) {
    const source = state.cardInstances[sourceId];
    // Check public activation before reading any potentially hidden definition.
    if (
      !source ||
      sourceId === targetId ||
      !source.rezzed ||
      source.maintenance ||
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      !isInstalledCorpRoot(state, sourceId) ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "serverRoot" ||
      source.zone.serverId !== server.id ||
      decided?.sourceCardIds.includes(sourceId)
    )
      continue;
    const rule = cardImplementationForDefinitionId(source.definitionId)
      ?.maintenance?.accessProtection;
    if (!rule) continue;
    if (!accessId) throw new Error("maintenance_access_identity_missing");
    if (state.run?.breach?.serverId !== server.id)
      throw new Error("maintenance_access_fort_mismatch");
    const payload = {
      cardId: sourceId,
      targetCardId: targetId,
      serverId: server.id,
      breachId: state.run.breach!.breachId,
      accessIndex: state.run.breach!.currentIndex,
      runId: state.run.runId,
      accessProtectionId: accessId,
      amount: rule.contribution.amount,
    };
    return [
      buildLegalAction(
        state,
        "corp",
        "enter_maintenance",
        `${definitionFor(state, sourceId).title}: Wartung für diesen Zugriff`,
        sourceId,
        [{ maintenanceSourceCardId: sourceId }],
        payload,
      ),
      buildLegalAction(
        state,
        "corp",
        "decline_maintenance",
        "Zugriff ohne Wartung fortsetzen",
        sourceId,
        [],
        payload,
      ),
    ];
  }
  return;
}

/** State action: does not require operational text or a rezzed source. */
export function maintenanceRepairActions(state: GameState): LegalAction[] {
  const side = state.activeSide;
  if (
    state.timingPoint !== `${side}_action.main` ||
    state.run ||
    state.pendingChoice
  )
    return [];
  const sourceIds =
    side === "corp"
      ? state.corp.servers.flatMap((server) => [...server.root, ...server.ice])
      : [
          ...state.runner.rig.programs,
          ...state.runner.rig.hardware,
          ...state.runner.rig.resources,
        ];
  const sources = sourceIds.filter((id) => {
    const source = state.cardInstances[id];
    return (
      source?.maintenance &&
      source.controller === side &&
      isInstalledMaintenanceSource(state, id)
    );
  });
  if (!sources.length) return [];
  const available =
    side === "corp" ? corpGeneralCreditAvailability(state) : undefined;
  const variants =
    side === "corp" ? [undefined, ...maintenanceDiscounts(state)] : [undefined];
  return sources.sort().flatMap((sourceId) => {
    const source = state.cardInstances[sourceId]!;
    const repair = normalMaintenanceRepairCost(state, sourceId);
    if (state[side].clicks < repair.actions) return [];
    return variants.flatMap((reserve) => {
      const credits = reserve
        ? Math.max(0, repair.credits - reserve.discount)
        : repair.credits;
      if (available !== undefined && available < credits) return [];
      const action = buildLegalAction(
        state,
        side,
        "repair_card",
        `${definitionFor(state, sourceId).title}: reparieren`,
        sourceId,
        [{ clicks: repair.actions, credits }],
        {
          cardId: sourceId,
          ...(reserve
            ? {
                maintenanceReserveId: reserve.id,
                maintenanceReserveServerId: state.corp.servers.find((s) =>
                  s.root.includes(reserve.id),
                )!.id,
                maintenanceReserveDefinitionId: definitionFor(state, reserve.id)
                  .id,
              }
            : {}),
          ...(source.zone.side === "corp" &&
          (source.zone.zone === "serverRoot" ||
            source.zone.zone === "serverIce")
            ? { serverId: source.zone.serverId }
            : {}),
        },
      );
      return side === "runner"
        ? expandRunnerMaintenancePayments(state, action)
        : [action];
    });
  });
}

export function executeMaintenanceAction(
  state: GameState,
  action: LegalAction,
): boolean {
  if (
    action.type !== "enter_maintenance" &&
    action.type !== "decline_maintenance" &&
    action.type !== "repair_card"
  )
    return false;
  const offered =
    action.type === "repair_card"
      ? maintenanceRepairActions(state)
      : maintenanceAccessProtectionActions(state);
  const bound = findRebuiltOffer(
    (offered ?? []).filter((candidate) => candidate.type === action.type),
    action,
  );
  if (
    !bound ||
    bound.side !== action.side ||
    action.expiresAtStateVersion !== state.stateVersion ||
    JSON.stringify(bound.payload) !== JSON.stringify(action.payload) ||
    JSON.stringify(bound.costs) !== JSON.stringify(action.costs)
  )
    throw new Error("maintenance_action_binding_invalid");
  const sourceId = bound.source as CardInstanceId;
  const source = state.cardInstances[sourceId]!;
  if (action.type === "repair_card") {
    const repair = normalMaintenanceRepairCost(state, sourceId);
    // Both requirements checked before either mutation, on the canonical offer.
    spendClicks(state, action.side, repair.actions);
    const paymentRewards =
      action.side === "runner"
        ? payRunnerMaintenanceCredits(state, action, repair.credits)
        : [];
    const first =
      state.normalMaintenanceThisTurn?.turnSerial !== state.turnSerial ||
      !state.normalMaintenanceThisTurn?.controllers.includes("corp");
    const draw =
      action.side === "corp" ? payMaintenanceReserve(state, action) : undefined;
    if (action.side === "corp")
      spendCredits(state, action.side, bound.costs[0]!.credits!);
    endInstalledMaintenance(state, action.side, sourceId);
    recordNormalMaintenanceCompletion(state, sourceId, paymentRewards);
    if (action.side === "corp") recordCorpRewards(state, first, draw);
    return true;
  }
  const accessId = currentAccessIdentity(state)!;
  const run = state.run!;
  run.accessProtectionDecisions ??= { accessId, sourceCardIds: [] };
  run.accessProtectionDecisions.sourceCardIds.push(sourceId);
  if (action.type === "decline_maintenance") return true;
  const targetId = run.accessedCardId!;
  const contribution = {
    accessId,
    ...bindMaintenanceTrashContribution(state, sourceId, targetId),
  };
  // Full cost first. The already-bound result is independent of active source text.
  payMaintenanceEntryCost(state, sourceId);
  (run.accessTrashContributions ??= []).push(contribution);
  return true;
}
