import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  type CorpRootToHqQuote,
  type CorpRootAccessRemovalBudget,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { quoteStealCostForKnownAgenda } from "../../ability-engine/steal-cost-modifiers";
import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { runnerCostPenaltySupportCreditCapacity } from "../payment/runner-payment-support";
import { quoteCorpRootRezCost } from "../payment";
import { definitionFor } from "../state/card-server-lookup";
import {
  corpRootToHqRule,
  corpRootToHqTargetIds,
} from "../run/corp-root-to-hq";
import { successfulRunServerId } from "../run/run-server-identities";
import {
  affordableHiddenResourceAccessTrashSources,
  availableRunnerAccessTrashCredits,
  freeTrashAccessSourceForContext,
  type RunnerAccessActionHost,
} from "../access/access-actions";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

/** A budget fact, not a future LegalAction or a prediction of access effects.
 * Costs, recurring funds, free-trash sources and agenda taxes use access owners. */
export function quoteCorpRootRemovalBudget(
  host: RunnerAccessActionHost,
  id: string,
  serverId: GameState["corp"]["servers"][number]["id"],
): CorpRootAccessRemovalBudget {
  const d = definitionFor(host.state, id);
  const impl = cardImplementationForDefinitionId(d.id);
  if (impl?.accessEffects?.length || impl?.agendaAccessReplacement)
    return { complete: false, reason: "unresolved_access_effects" };
  const creditCost =
    d.type === "agenda"
      ? quoteStealCostForKnownAgenda(host.state, serverId, id, d).totalCost
      : quoteTrashCostWithResolvedContributions(
          host.state,
          id,
          d,
          d.trashCost ?? 0,
          [],
        ).totalCost;
  const alternativeTrash =
    affordableHiddenResourceAccessTrashSources(host).length > 0 ||
    freeTrashAccessSourceForContext(host.state, d, {
      zone: "remote_root",
      serverId,
      allowedZones: host.state.run?.freeTrashAccessZones ?? [],
    }).enabled;
  const credits =
    (d.type === "agenda"
      ? host.state.runner.credits
      : availableRunnerAccessTrashCredits(host, id)) +
    runnerCostPenaltySupportCreditCapacity(host.state);
  return {
    complete: true,
    creditCost,
    affordable: alternativeTrash || credits >= creditCost,
    alternativeTrash,
  };
}

/** Preparatory offers certify the current head and the conditional remaining
 * rez price. They do not execute or guarantee a later rescue or fort entry. */
export function visibleCorpRootToHqQuote(
  state: GameState,
  action: LegalAction,
  accessHost: () => RunnerAccessActionHost,
  projectPreparation: () => GameState,
): CorpRootToHqQuote | undefined {
  if (action.side !== "corp") return;
  const choice = state.pendingChoice;
  const resolve =
    action.type === "resolve_choice" &&
    choice?.source === "successful_run.corp_root_to_hq";
  if (
    !resolve &&
    !["install_card", "rez_card", "repair_card"].includes(action.type)
  )
    return;
  const sourceId = resolve ? choice.sourceCardInstanceId : action.source;
  const card = sourceId && state.cardInstances[sourceId];
  const rule = card && corpRootToHqRule(card.definitionId);
  if (!card || !rule) return;
  const context: CorpRootToHqQuote["context"] = resolve
    ? "resolve"
    : action.type === "install_card"
      ? "install"
      : action.type === "rez_card"
        ? "rez"
        : "repair";
  const serverId =
    context === "install"
      ? action.payload?.serverId
      : isCorpRootZone(card.zone)
        ? card.zone.serverId
        : undefined;
  if (typeof serverId !== "string")
    throw Error("corp_root_to_hq_quote_fort_unbound");
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    (resolve &&
      (!state.run ||
        state.run.breach ||
        successfulRunServerId(state.run) !== serverId ||
        action.choiceRequirements?.[0]?.choiceId !== choice.choiceId)) ||
    (context === "install" &&
      (action.payload?.cardId !== card.instanceId ||
        action.payload?.placement !== "root"))
  )
    throw Error("corp_root_to_hq_quote_binding_invalid");
  const capabilities = engineCardByDefinitionId(
    card.definitionId,
  )?.engine.successfulRunFollowups?.filter((f) => f.kind === "corp_root_to_hq");
  if (capabilities?.length !== 1)
    throw Error("corp_root_to_hq_capability_unbound");
  const frame = {
    schemaVersion: "corp-root-to-hq-quote-v1" as const,
    visibility: "corp_private" as const,
    scope: "current_board_and_runner_budget_before_access_effects" as const,
    context,
    actionId: action.actionId,
    actionType: action.type,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    choiceId: resolve ? choice.choiceId : null,
    sourceCardInstanceId: card.instanceId,
    sourceDefinitionId: card.definitionId,
    capabilityId: canonicalCapabilityId(
      card.definitionId,
      capabilities[0]!.capabilityKey,
    ),
    targetServerId: serverId,
    sourceRezzed: card.rezzed === true,
    sourceInMaintenance: card.maintenance === true,
    rootOrder: [...(server?.root ?? [])],
    iceOrder: [...(server?.ice ?? [])],
    currentCost: {
      clicks: actionClickCost(action),
      credits: actionCreditCost(action),
    },
    activationCredits: rule.costs[1].amount,
  };
  const unavailable = (
    reason: Extract<CorpRootToHqQuote, { complete: false }>["reason"],
  ): CorpRootToHqQuote => ({ ...frame, complete: false, reason });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unavailable("unproven_runner_visibility");
  if (
    action.costs.some((c) =>
      Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
    )
  )
    return unavailable("unsupported_preparation_costs");
  if (
    context !== "resolve" &&
    (state.run
      ? state.run.breach !== undefined ||
        state.run.accessedCardId !== undefined ||
        successfulRunServerId(state.run) !== serverId
      : state.timingPoint !== "corp_action.main")
  )
    return unavailable("no_matching_preparation_window");
  let remainingRezCredits = 0;
  let remainingRezFunded = true;
  let activationFundedAfterPreparation =
    corpGeneralCreditAvailability(state) >= frame.activationCredits;
  const targetIds = corpRootToHqTargetIds(state, card.instanceId, serverId);
  if (context !== "resolve" && targetIds.length) {
    const installed = projectPreparation();
    // A private quote must not turn a future random outcome into public plan knowledge.
    if (installed.randomCounter !== state.randomCounter)
      return unavailable("preparation_continuation_required");
    if (
      installed.pendingChoice ||
      !installed.corp.servers
        .find((s) => s.id === serverId)
        ?.root.includes(card.instanceId)
    )
      return unavailable("preparation_continuation_required");
    if (
      context !== "rez" &&
      !installed.cardInstances[card.instanceId]!.rezzed
    ) {
      const rez = quoteCorpRootRezCost(installed, card.instanceId);
      if (rez.costs.some((c) => Object.keys(c).some((k) => k !== "credits")))
        return unavailable("unsupported_preparation_costs");
      remainingRezCredits = rez.finalCredits;
      if (installed.corp.credits >= remainingRezCredits && rez.canPay)
        spendCorpInstallRezCredits(installed, remainingRezCredits);
      else remainingRezFunded = false;
    }
    activationFundedAfterPreparation =
      remainingRezFunded &&
      corpGeneralCreditAvailability(installed) >= frame.activationCredits;
  }
  const host = accessHost();
  return {
    ...frame,
    complete: true,
    remainingRezCredits,
    activationFundedAfterPreparation,
    targets: targetIds.map((id) => ({
      cardInstanceId: id,
      definitionId: state.cardInstances[id]!.definitionId,
      removal: quoteCorpRootRemovalBudget(host, id, server!.id),
    })),
  };
}
