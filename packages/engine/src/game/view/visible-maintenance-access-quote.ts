import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import type { GameState, LegalAction } from "@netgrid/shared";
import type {
  CorpAccessTrashPrice,
  CorpMaintenanceAccessQuote,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  buildRunnerAccessActions,
  type RunnerAccessActionHost,
} from "../access/access-actions";
import {
  executeMaintenanceAction,
  maintenanceAccessProtectionActions,
} from "../access/maintenance-access-protection";
import { definitionFor } from "../state/card-server-lookup";
import { currentAccessIdentity } from "../../mechanics/access-identity";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

function closed(
  value: unknown,
  keys: string[],
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    Object.keys(value).every((k) => keys.includes(k))
  );
}
function knownMaintenance(value: unknown): boolean {
  if (!closed(value, ["repair", "accessProtection"])) return false;
  const r = value.repair,
    a = value.accessProtection;
  if (
    !closed(r, ["actions", "credits", "timing"]) ||
    !closed(a, ["timing", "targets", "cost", "contribution"])
  )
    return false;
  const cost = a.cost,
    effect = a.contribution;
  return (
    Number.isSafeInteger(r.actions) &&
    Number(r.actions) >= 0 &&
    Number.isSafeInteger(r.credits) &&
    Number(r.credits) >= 0 &&
    r.timing === "owner_main_outside_run" &&
    a.timing === "before_runner_trash_decision" &&
    a.targets === "other_installed_nodes_and_upgrades_on_source_fort" &&
    closed(cost, ["kind"]) &&
    cost.kind === "enter_maintenance" &&
    closed(effect, ["amount", "duration", "replacesOwnPassive"]) &&
    Number.isSafeInteger(effect.amount) &&
    Number(effect.amount) > 0 &&
    effect.duration === "current_access" &&
    effect.replacesOwnPassive === true
  );
}
export function knownMaintenanceSource(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const source = value as Record<string, unknown>;
  if (
    Object.keys(source).some(
      (k) =>
        !["cardDefinitionId", "maintenance", "modifiers", "unique"].includes(k),
    ) ||
    !knownMaintenance(source.maintenance)
  )
    return false;
  if (
    source.unique !== undefined &&
    (!closed(source.unique, ["kind", "controller"]) ||
      source.unique.kind !== "unique_by_title" ||
      source.unique.controller !== "corp")
  )
    return false;
  if (!Array.isArray(source.modifiers)) return false;
  return source.modifiers.every(
    (m) =>
      closed(m, [
        "kind",
        "operation",
        "amount",
        "activeWhile",
        "sourceZone",
        "side",
        "visibility",
        "appliesTo",
        "sameServerAsSource",
      ]) &&
      m.kind === "trash_cost" &&
      m.operation === "increase" &&
      Number.isSafeInteger(m.amount) &&
      Number(m.amount) >= 0 &&
      m.activeWhile === "rezzed" &&
      m.sourceZone === "corp_root" &&
      m.side === "corp" &&
      m.visibility === "public" &&
      m.sameServerAsSource === true &&
      closed(m.appliesTo, ["cardType"]) &&
      (m.appliesTo.cardType === "asset" || m.appliesTo.cardType === "upgrade"),
  );
}

/** Only the original current action is bound; no hypothetical future action ID. */
export function visibleMaintenanceAccessQuote(
  state: GameState,
  action: LegalAction,
  runnerHost: () => RunnerAccessActionHost,
): CorpMaintenanceAccessQuote | undefined {
  if (
    action.side !== "corp" ||
    (action.type !== "enter_maintenance" &&
      action.type !== "decline_maintenance")
  )
    return;
  const offered = maintenanceAccessProtectionActions(state);
  const enter = offered?.find((a) => a.type === "enter_maintenance"),
    decline = offered?.find((a) => a.type === "decline_maintenance");
  if (
    !enter ||
    !decline ||
    !offered?.some((a) => a.actionId === action.actionId)
  )
    throw Error("maintenance_quote_action_unbound");
  const source = state.cardInstances[action.source],
    target = state.cardInstances[String(action.payload?.targetCardId)];
  const rule =
    source &&
    cardImplementationForDefinitionId(source.definitionId)?.maintenance;
  if (
    !source ||
    !target ||
    !rule?.accessProtection ||
    !isCorpRootZone(source.zone) ||
    !state.run
  )
    throw Error("maintenance_quote_source_unbound");
  const frame = {
    schemaVersion: "corp-maintenance-access-quote-v1" as const,
    visibility: "corp_private" as const,
    actionId: action.actionId,
    actionType: action.type,
    enterActionId: enter.actionId,
    declineActionId: decline.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    serverId: source.zone.serverId,
    runId: state.run.runId,
    accessId: currentAccessIdentity(state)!,
    maintenanceCostSourceId: source.instanceId,
  };
  if (
    !knownMaintenanceSource(
      cardImplementationForDefinitionId(source.definitionId),
    )
  )
    return {
      ...frame,
      complete: false,
      reason: "unsupported_maintenance_contract",
    };
  // This preflight intentionally precedes all opposing installed definition/payment lookups.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...frame, complete: false, reason: "unproven_runner_visibility" };
  const accessHost = runnerHost();
  const price = (snapshot: GameState): CorpAccessTrashPrice => {
    const d = definitionFor(snapshot, target.instanceId),
      q = quoteAccessTrashCost(snapshot, target.instanceId, d, d.trashCost!);
    // Maintenance changes only the Corp source's operational state and this
    // access contribution. Runner state/payment closures remain unchanged.
    const actions = buildRunnerAccessActions({
      ...accessHost,
      state: snapshot,
    }).legalActions;
    return {
      baseCost: q.baseCost,
      modifier: q.modifier,
      totalCost: q.totalCost,
      sourceContribution: q.modifiers
        .filter((m) => m.sourceCardInstanceId === source.instanceId)
        .reduce((sum, m) => sum + m.amount, 0),
      canTrash: actions.some((a) => a.type === "trash_accessed_card"),
    };
  };
  const projected = cloneGameStateForAction(state);
  executeMaintenanceAction(projected, structuredClone(enter));
  return {
    ...frame,
    complete: true,
    repairCost: { clicks: rule.repair.actions, credits: rule.repair.credits },
    before: price(state),
    after: price(projected),
  };
}
