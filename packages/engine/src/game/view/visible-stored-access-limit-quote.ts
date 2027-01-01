import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CorpStoredAccessLimitQuote } from "@netgrid/shared";
import type { GameState, LegalAction } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import {
  quoteCorpCentralAccesses,
  quoteCorpCurrentCentralAccess,
} from "./corp-central-access-quotes";
import { storedAccessLimitRule } from "../run/corp-stored-access-limit";

export function visibleStoredAccessLimitQuote(
  state: GameState,
  action: LegalAction,
  projectPreparation: () => GameState,
  rez: (state: GameState, id: string) => void,
): CorpStoredAccessLimitQuote | undefined {
  if (action.side !== "corp") return;
  if (!["install_card", "rez_card"].includes(action.type)) return;
  const id = action.source;
  const card = id && state.cardInstances[id];
  const rule = card && storedAccessLimitRule(card.definitionId);
  if (!card || !rule) return;
  const spec = engineCardByDefinitionId(card.definitionId)!.engine;
  const capability = spec.successfulRunFollowups!.find(
    (f) => f.kind === "corp_stored_access_limit",
  )!;
  const context: CorpStoredAccessLimitQuote["context"] =
    action.type === "install_card" ? "install" : "rez";
  const serverId =
    context === "install"
      ? action.payload?.serverId
      : card.zone.zone === "serverRoot"
        ? card.zone.serverId
        : undefined;
  if (
    serverId !== "hq" &&
    serverId !== "rd" &&
    !isRemoteServerId(serverId) &&
    serverId !== "new_remote"
  )
    throw Error("stored_access_limit_quote_server_invalid");
  const frame = {
    schemaVersion: "corp-stored-access-limit-v1" as const,
    visibility: "corp_private" as const,
    assumption: "same_board_before_access_without_new_responses" as const,
    context,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    sourceId: card.instanceId,
    sourceDefinitionId: card.definitionId,
    capabilityId: canonicalCapabilityId(
      card.definitionId,
      capability.capabilityKey,
    ),
    serverId,
    maximum: rule.maximum,
  } as const;
  const unknown = (reason: string): CorpStoredAccessLimitQuote => ({
    ...frame,
    complete: false,
    reason,
  });
  if (
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.maintenance ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
    )
  )
    return unknown("unsupported_source_or_price");
  if (
    Object.keys(spec).some(
      (k) =>
        ![
          "schemaVersion",
          "characteristics",
          "installCapabilities",
          "successfulRunFollowups",
        ].includes(k),
    ) ||
    spec.successfulRunFollowups?.length !== 1
  )
    return unknown("unmodeled_protection_effects");
  if (
    state.run &&
    (state.run.breach ||
      state.run.accessedCardId ||
      (state.run.accessServerOverride ?? state.run.attackedServerId) !==
        serverId)
  )
    return unknown("outside_preparation_window");
  const prepared = projectPreparation();
  if (
    prepared.pendingChoice ||
    prepared.winner ||
    prepared.randomCounter !== state.randomCounter
  )
    return unknown("preparation_response_required");
  let remainingRezCredits = 0;
  if (!prepared.cardInstances[card.instanceId]!.rezzed) {
    const quote = quoteCorpRootRezCost(prepared, card.instanceId);
    if (
      !quote.canPay ||
      quote.costs.some((c) => Object.keys(c).some((k) => k !== "credits"))
    )
      return unknown("rez_not_funded");
    remainingRezCredits = quote.finalCredits;
    rez(prepared, card.instanceId);
  }
  if (
    prepared.pendingChoice ||
    prepared.winner ||
    prepared.randomCounter !== state.randomCounter
  )
    return unknown("rez_response_required");
  const root = prepared.cardInstances[card.instanceId]!;
  if (root.zone.zone !== "serverRoot" || !root.rezzed)
    return unknown("source_not_rezzed");
  const actualId = root.zone.serverId;
  const server = prepared.corp.servers.find((s) => s.id === actualId);
  if (!server || (serverId !== "new_remote" && actualId !== serverId))
    return unknown("fort_binding_invalid");
  const upgrades = server.root.filter(
    (id) =>
      id !== card.instanceId && definitionFor(prepared, id).type === "upgrade",
  );
  const protectedUpgrades = upgrades.length;
  // Suppressing access can also disable a defender's own trigger.
  const upgradesWithAccessEffects = upgrades.filter((id) =>
    engineCardByDefinitionId(
      definitionFor(prepared, id).id,
    )?.engine.accessEffects?.some(
      (effect) =>
        effect.sourceZones.includes("installed") &&
        !effect.ignoreIfAccessedFrom?.includes("installed"),
    ),
  ).length;
  let beforeStoredAccesses = server.root.length - 1 - protectedUpgrades;
  if (serverId === "hq" || serverId === "rd") {
    const forecasts = quoteCorpCentralAccesses(prepared);
    const count = prepared.run
      ? quoteCorpCurrentCentralAccess(prepared, forecasts)?.accessCount
      : forecasts?.find((q) => q.serverId === serverId)?.effectiveAccessCount;
    if (count === undefined) return unknown("unproven_stored_access_count");
    beforeStoredAccesses = Math.min(prepared.corp[serverId].length, count);
  }
  const afterStoredAccesses = Math.min(beforeStoredAccesses, rule.maximum);
  return {
    ...frame,
    complete: true,
    currentCredits: actionCreditCost(action),
    currentClicks: actionClickCost(action),
    remainingRezCredits,
    creditsAfterPreparation: prepared.corp.credits,
    beforeStoredAccesses,
    afterStoredAccesses,
    protectedUpgrades,
    upgradesWithAccessEffects,
  };
}
