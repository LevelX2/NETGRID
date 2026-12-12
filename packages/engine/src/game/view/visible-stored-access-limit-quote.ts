import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CorpStoredAccessLimitQuote } from "@netgrid/shared";
import type { GameState, LegalAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import {
  quoteCorpCentralAccesses,
  quoteCorpCurrentCentralAccess,
} from "./corp-central-access-quotes";
import {
  currentStoredAccessLimitSource,
  payStoredAccessLimit,
  storedAccessLimitRule,
  storedAccessLimitSource,
} from "../run/corp-stored-access-limit";

export function visibleStoredAccessLimitQuote(
  state: GameState,
  action: LegalAction,
  projectPreparation: () => GameState,
  rez: (state: GameState, id: string) => void,
  trash: (state: GameState, id: string, action: LegalAction) => void,
): CorpStoredAccessLimitQuote | undefined {
  if (action.side !== "corp") return;
  const choice = state.pendingChoice;
  const resolve =
    action.type === "resolve_choice" &&
    choice?.source === storedAccessLimitSource;
  if (!resolve && !["install_card", "rez_card"].includes(action.type)) return;
  const id = resolve ? choice.sourceCardInstanceId : action.source;
  const card = id && state.cardInstances[id];
  const rule = card && storedAccessLimitRule(card.definitionId);
  if (!card || !rule) return;
  const spec = engineCardByDefinitionId(card.definitionId)!.engine;
  const capability = spec.successfulRunFollowups!.find(
    (f) => f.kind === "corp_stored_access_limit",
  )!;
  const context: CorpStoredAccessLimitQuote["context"] = resolve
    ? "resolve"
    : action.type === "install_card"
      ? "install"
      : "rez";
  const serverId =
    context === "install"
      ? action.payload?.serverId
      : card.zone.zone === "serverRoot"
        ? card.zone.serverId
        : undefined;
  if (serverId !== "hq" && serverId !== "rd")
    throw Error("stored_access_limit_quote_server_invalid");
  const frame = {
    schemaVersion: "corp-stored-access-limit-v1" as const,
    visibility: "corp_private" as const,
    assumption: "same_board_before_access_without_new_responses" as const,
    context,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    choiceId: resolve ? choice.choiceId : null,
    optionId: resolve ? ("use" as const) : null,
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
  if (resolve && !currentStoredAccessLimitSource(state, card.instanceId))
    return unknown("source_unavailable");
  // A mixed source may lose independent functions. Do not claim that its full
  // board is invariant from a stored-card count alone.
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
    return unknown("unmodeled_source_leave_effects");
  if (
    !resolve &&
    state.run &&
    (state.run.breach ||
      state.run.accessedCardId ||
      (state.run.accessServerOverride ?? state.run.attackedServerId) !==
        serverId)
  )
    return unknown("outside_preparation_window");
  const prepared = resolve
    ? cloneGameStateForAction(state)
    : projectPreparation();
  if (
    (!resolve && prepared.pendingChoice) ||
    prepared.winner ||
    prepared.randomCounter !== state.randomCounter
  )
    return unknown("preparation_response_required");
  let remainingRezCredits = 0;
  if (!resolve && !prepared.cardInstances[card.instanceId]!.rezzed) {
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
    (!resolve && prepared.pendingChoice) ||
    prepared.winner ||
    prepared.randomCounter !== state.randomCounter
  )
    return unknown("rez_response_required");
  const forecasts = quoteCorpCentralAccesses(prepared);
  const count = prepared.run
    ? quoteCorpCurrentCentralAccess(prepared, forecasts)?.accessCount
    : forecasts?.find((q) => q.serverId === serverId)?.effectiveAccessCount;
  if (count === undefined) return unknown("unproven_stored_access_count");
  const population =
    serverId === "hq" ? prepared.corp.hq.length : prepared.corp.rd.length;
  const beforeStoredAccesses = Math.min(population, count);
  let afterStoredAccesses: number;
  if (resolve) {
    delete prepared.pendingChoice;
    payStoredAccessLimit(
      prepared,
      card.instanceId,
      structuredClone(action),
      (source, paid) => trash(prepared, source, paid),
    );
    if (
      prepared.pendingChoice ||
      prepared.winner ||
      prepared.randomCounter !== state.randomCounter
    )
      return unknown("source_cost_response_required");
    const after = quoteCorpCurrentCentralAccess(
      prepared,
      quoteCorpCentralAccesses(prepared),
    );
    if (!after || after.serverId !== serverId)
      return unknown("post_cost_access_unknown");
    const afterPopulation =
      serverId === "hq" ? prepared.corp.hq.length : prepared.corp.rd.length;
    afterStoredAccesses = Math.min(afterPopulation, after.accessCount);
  } else {
    // Conditional future ceiling, not a future run/choice or a paid source.
    afterStoredAccesses = Math.min(beforeStoredAccesses, rule.maximum);
  }
  return {
    ...frame,
    complete: true,
    currentCredits: action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
    currentClicks: action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
    remainingRezCredits,
    creditsAfterPreparation: prepared.corp.credits,
    beforeStoredAccesses,
    afterStoredAccesses,
  };
}
