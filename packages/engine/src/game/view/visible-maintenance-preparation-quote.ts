import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import type {
  CardInstanceId,
  CorpAccessTrashPrice,
  CorpMaintenancePreparationQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  bindMaintenanceTrashContribution,
  executeMaintenanceAction,
} from "../access/maintenance-access-protection";
import { payMaintenanceEntryCost } from "../state/maintenance-state";
import { definitionFor } from "../state/card-server-lookup";
import { spendClicks, spendCredits } from "../state/economy-mutation";
import { quoteCorpRootRezCost } from "../payment";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { knownMaintenanceSource } from "./visible-maintenance-access-quote";
import { maintenanceEntryFacts } from "./maintenance-entry-facts";
import { maintenanceReceiverFunctions } from "./maintenance-receiver-functions";
import {
  maintenanceMatchingAccessUsesNormalCredits,
  maintenancePreparationBackgroundInvariant,
} from "./maintenance-matching-access-proof";
import {
  availableRunnerAccessTrashCredits,
  type RunnerAccessTrashPaymentHost,
} from "../access/access-actions";
import {
  hostedPaymentCredits,
  restrictedHostedCreditSourceIds,
} from "../run/run-duration-payment";
import {
  runnerCanPayWithCostPenaltySupport,
  runnerCostPenaltySupportCreditCapacity,
} from "../payment/runner-payment-support";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const closed = (
  v: unknown,
  keys: readonly string[],
): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));
/** Conditional prices only. No future action, run/access identity, opponent
 * choice or guaranteed future access is manufactured. Actual later offers
 * must be read afresh; all quoted expenses are paid on this private clone. */
export function visibleMaintenancePreparationQuote(
  state: GameState,
  action: LegalAction,
  currentActions: readonly LegalAction[],
): CorpMaintenancePreparationQuote | undefined {
  if (
    action.side !== "corp" ||
    !["install_card", "rez_card", "repair_card"].includes(action.type)
  )
    return;
  const source = state.cardInstances[action.source],
    impl = source && cardImplementationForDefinitionId(source.definitionId),
    rule = impl?.maintenance;
  if (!source || !rule?.accessProtection) return;
  const context: "install" | "rez" | "repair" =
    action.type === "install_card"
      ? "install"
      : action.type === "rez_card"
        ? "rez"
        : "repair";
  const sourceServerId =
    isCorpRootZone(source.zone)
      ? source.zone.serverId
      : null;
  const targetServerId =
    context === "install" ? action.payload?.serverId : sourceServerId;
  if (typeof targetServerId !== "string")
    throw Error("maintenance_preparation_fort_unbound");
  const fort = state.corp.servers.find((s) => s.id === targetServerId);
  const frame = {
    schemaVersion: "corp-maintenance-preparation-quote-v6" as const,
    visibility: "corp_private" as const,
    condition:
      "same_prepared_board_and_runner_cash_only_budget_on_matching_access" as const,
    projectionScope:
      "conditional_access_prices_and_static_entry_facts" as const,
    entryStatus: "not_evaluated" as const,
    context,
    actionId: action.actionId,
    actionType: action.type as "install_card" | "rez_card" | "repair_card",
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceServerId,
    targetServerId,
    sourceRezzed: source.rezzed === true,
    sourceInMaintenance: source.maintenance === true,
    rootOrder: [...(fort?.root ?? [])],
    iceOrder: [...(fort?.ice ?? [])],
    currentReceiverIds: null as CardInstanceId[] | null,
    currentReceiverFunctions:
      null as CorpMaintenancePreparationQuote["currentReceiverFunctions"],
    currentPreparationExpenses:
      null as CorpMaintenancePreparationQuote["currentPreparationExpenses"],
    currentCost: null as { clicks: number; credits: number } | null,
  };
  const unavailable = (
    reason: Extract<
      CorpMaintenancePreparationQuote,
      { complete: false }
    >["reason"],
  ): CorpMaintenancePreparationQuote => ({ ...frame, complete: false, reason });
  // No opposing definition is read before this neutral public-metadata guard.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unavailable("unproven_runner_visibility");
  if (!knownMaintenanceSource(impl))
    return unavailable("unsupported_maintenance_contract");
  if (
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "corp_action.main" ||
    state.activeSide !== "corp" ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    (context === "install"
      ? source.zone.side !== "corp" ||
        source.zone.zone !== "hq" ||
        source.rezzed === true ||
        source.maintenance === true ||
        !state.corp.hq.includes(source.instanceId) ||
        action.payload?.cardId !== source.instanceId ||
        action.payload?.placement !== "root" ||
        action.payload?.replacesRootAsset === true ||
        action.payload?.regionReplacementWarning === true
      : !fort?.root.includes(source.instanceId) ||
        sourceServerId !== fort.id) ||
    (context === "rez" && (source.rezzed || source.maintenance)) ||
    (context === "repair" && !source.maintenance)
  )
    return unavailable("unbound_preparation_window");
  if (
    action.costs.some(
      (c) =>
        !closed(c, ["clicks", "credits"]) ||
        (c.clicks !== undefined && !integer(c.clicks)) ||
        (c.credits !== undefined && !integer(c.credits)),
    )
  )
    return unavailable("additional_preparation_costs");
  const currentCost = {
    clicks: actionClickCost(action),
    credits: actionCreditCost(action),
  };
  if (!integer(currentCost.clicks) || !integer(currentCost.credits))
    return unavailable("additional_preparation_costs");
  if (
    state.corp.credits < currentCost.credits ||
    state.corp.clicks < currentCost.clicks
  )
    return unavailable("preparation_not_funded");
  // These are current own-board eligibility facts. In particular, an empty
  // set proves no current recipient even when later fort entry is unknown.
  // No opposing definition or hypothetical transition is inspected here.
  frame.currentCost = currentCost;
  const receiverIds = (fort?.root ?? []).filter(
    (id) =>
      id !== source.instanceId &&
      ["asset", "upgrade"].includes(definitionFor(state, id).type),
  );
  frame.currentReceiverIds = receiverIds;
  // These facts describe the actual own board, before any preparation or
  // hypothetical access. A later projection refusal must not erase them.
  if (context === "rez" || source.rezzed === true) {
    frame.currentReceiverFunctions = maintenanceReceiverFunctions(
      state,
      targetServerId,
      receiverIds,
      currentActions,
    );
    frame.currentPreparationExpenses = {
      ...currentCost,
      remainingRezCredits: 0,
    };
  }
  if (
    !maintenancePreparationBackgroundInvariant(state, source.instanceId) ||
    Object.values(state.cardInstances).some(
      (c) => c.hostedOn === source.instanceId,
    )
  )
    return unavailable("unmodeled_background_transition");
  const runnerRigSnapshot = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].map((id) => ({
    instanceId: id,
    definitionId: state.cardInstances[id]!.definitionId,
  }));
  const ready = cloneGameStateForAction(state);
  if (context === "repair") executeMaintenanceAction(ready, action);
  else {
    spendClicks(ready, "corp", currentCost.clicks);
    spendCredits(ready, "corp", currentCost.credits);
    if (context === "install") {
      // A new fort has no existing target. Do not invent its future identity.
      if (!fort) {
        frame.currentReceiverFunctions = [];
        frame.currentPreparationExpenses = {
          ...currentCost,
          remainingRezCredits: 0,
        };
        return {
          ...frame,
          complete: true,
          currentCost,
          remainingRezCredits: 0,
          corpCreditsAfterPreparation: ready.corp.credits,
          runnerCredits: state.runner.credits,
          entryFacts: maintenanceEntryFacts(ready, targetServerId),
          runnerRigSnapshot,
          repairCost: {
            clicks: rule.repair.actions,
            credits: rule.repair.credits,
          },
          targets: [],
        };
      }
      ready.corp.hq = ready.corp.hq.filter((id) => id !== source.instanceId);
      ready.corp.servers
        .find((s) => s.id === fort.id)!
        .root.push(source.instanceId);
      ready.cardInstances[source.instanceId]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: fort.id,
      };
    }
  }
  let remainingRezCredits = 0;
  if (!ready.cardInstances[source.instanceId]!.rezzed) {
    const rez = quoteCorpRootRezCost(ready, source.instanceId);
    if (
      rez.costs.some((c) => !closed(c, ["credits"]) || !integer(c.credits)) ||
      !integer(rez.finalCredits) ||
      (context === "rez" && rez.finalCredits !== currentCost.credits)
    )
      return unavailable("additional_preparation_costs");
    if (context !== "rez") remainingRezCredits = rez.finalCredits;
  }
  if (ready.corp.credits < remainingRezCredits)
    return unavailable("preparation_not_funded");
  spendCredits(ready, "corp", remainingRezCredits);
  ready.cardInstances[source.instanceId]!.rezzed = true;
  frame.currentReceiverFunctions = maintenanceReceiverFunctions(
    state,
    targetServerId,
    receiverIds,
    currentActions,
  );
  frame.currentPreparationExpenses = { ...currentCost, remainingRezCredits };
  if (!maintenanceMatchingAccessUsesNormalCredits(state))
    return unavailable("runner_payment_projection_required");
  const availableCredits = (snapshot: GameState, id: CardInstanceId) => {
    const host: RunnerAccessTrashPaymentHost = {
      state: snapshot,
      cards: { definitionFor: (cardId) => definitionFor(snapshot, cardId) },
      payment: {
        hostedPaymentCredits: (cardId) =>
          hostedPaymentCredits(snapshot, cardId),
        restrictedHostedCreditSourceIds: (use, options) =>
          restrictedHostedCreditSourceIds(snapshot, use, options),
      },
    };
    return availableRunnerAccessTrashCredits(host, id);
  };
  const targets: Extract<
    CorpMaintenancePreparationQuote,
    { complete: true }
  >["targets"] = [];
  for (const id of receiverIds) {
    const d = definitionFor(ready, id);
    if (!integer(d.trashCost))
      return unavailable("receiver_price_projection_required");
    const contribution = bindMaintenanceTrashContribution(
      ready,
      source.instanceId,
      id,
    );
    const spike = cloneGameStateForAction(ready);
    payMaintenanceEntryCost(spike, source.instanceId);
    for (const snapshot of [ready, spike])
      if (
        availableCredits(snapshot, id) !== snapshot.runner.credits ||
        runnerCostPenaltySupportCreditCapacity(snapshot) !== 0
      )
        return unavailable("runner_payment_projection_required");
    const price = (
      snapshot: GameState,
      resolved: boolean,
    ): CorpAccessTrashPrice => {
      const q = quoteTrashCostWithResolvedContributions(
        snapshot,
        id,
        d,
        d.trashCost!,
        resolved ? [contribution] : [],
      );
      return {
        baseCost: q.baseCost,
        modifier: q.modifier,
        totalCost: q.totalCost,
        sourceContribution: q.modifiers
          .filter((m) => m.sourceCardInstanceId === source.instanceId)
          .reduce((n, m) => n + m.amount, 0),
        canTrash: runnerCanPayWithCostPenaltySupport(
          snapshot,
          q.totalCost,
          availableCredits(snapshot, id),
        ),
      };
    };
    const targetImplementation = cardImplementationForDefinitionId(d.id);
    const protectedHostedCredits =
      ready.cardInstances[id]?.rezzed === true &&
      !ready.cardInstances[id]?.maintenance &&
      targetImplementation?.lifecycle?.start_of_corp_turn?.some((h) =>
        h.effects.some((e) => e.kind === "take_hosted_credits"),
      )
        ? Math.max(0, ready.cardInstances[id]?.counters?.bit ?? 0)
        : 0;
    targets.push({
      cardInstanceId: id,
      definitionId: d.id,
      protectedHostedCredits,
      before: price(ready, false),
      after: price(spike, true),
    });
  }
  return {
    ...frame,
    complete: true,
    currentCost,
    remainingRezCredits,
    corpCreditsAfterPreparation: ready.corp.credits,
    runnerCredits: state.runner.credits,
    entryFacts: maintenanceEntryFacts(ready, targetServerId),
    runnerRigSnapshot,
    repairCost: { clicks: rule.repair.actions, credits: rule.repair.credits },
    targets,
  };
}
