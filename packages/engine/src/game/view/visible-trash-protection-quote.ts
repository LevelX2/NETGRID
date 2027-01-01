import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import type {
  CorpTrashProtectionQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { definitionFor } from "../state/card-server-lookup";
import { cloneGameStateForAction } from "../apply-action-state";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";

const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
/** No run-entry prediction, no hidden R&D identities. The mutation callbacks are
 * the normal install and rez executors operating solely on a private clone. */
export function visibleTrashProtectionQuote(
  state: GameState,
  action: LegalAction,
  execute: {
    install: (state: GameState, action: LegalAction) => void;
    rez: (state: GameState, sourceId: string) => void;
  },
): CorpTrashProtectionQuote | undefined {
  if (
    action.side !== "corp" ||
    !["install_card", "rez_card"].includes(action.type)
  )
    return;
  const source = state.cardInstances[action.source];
  if (!source) return;
  const impl = cardImplementationForDefinitionId(source.definitionId);
  if (
    !impl?.modifiers?.some(
      (m) =>
        m.kind === "trash_cost" && m.targetScope === "stored_and_installed",
    )
  )
    return;
  const context: CorpTrashProtectionQuote["context"] =
    action.type === "install_card" ? "install" : "rez";
  const serverId =
    context === "install"
      ? action.payload?.serverId
      : isCorpRootZone(source.zone)
        ? source.zone.serverId
        : undefined;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) return;
  const base = {
    schemaVersion: "corp-trash-protection-v1" as const,
    visibility: "corp_private" as const,
    assumption: "same_fort_after_paid_install_and_rez" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    sourceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    serverId: server.id,
    context,
    rootOrder: server.root.slice(),
    hqOrder: state.corp.hq.slice(),
    storedRd:
      server.id === "rd" ? ("unknown" as const) : ("not_applicable" as const),
  };
  const unknown = (reason: string): CorpTrashProtectionQuote => ({
    ...base,
    complete: false,
    reason,
  });
  if (
    !closed(impl, ["cardDefinitionId", "installCapabilities", "modifiers"]) ||
    !impl.modifiers.every((m) => m.kind === "trash_cost") ||
    source.maintenance ||
    source.rezzed ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    (context === "install" &&
      (state.run || state.pendingChoice || source.zone.zone !== "hq")) ||
    action.costs.some((c) => !closed(c, ["clicks", "credits"]))
  )
    return unknown("unsupported_preparation");
  const currentCredits = actionCreditCost(action);
  const currentClicks = actionClickCost(action);
  const prepared = cloneGameStateForAction(state);
  if (context === "install") execute.install(prepared, structuredClone(action));
  if (
    prepared.pendingChoice ||
    prepared.randomCounter !== state.randomCounter ||
    !prepared.corp.servers
      .find((s) => s.id === server.id)
      ?.root.includes(source.instanceId)
  )
    return unknown("installation_observation_required");
  // A conditional rez must be funded before invoking its normal payment owner.
  const rez = quoteCorpRootRezCost(prepared, source.instanceId);
  if (
    rez.costs.some((c) => !closed(c, ["credits"])) ||
    prepared.corp.credits < rez.finalCredits
  )
    return unknown("rez_not_funded");
  execute.rez(prepared, source.instanceId);
  if (
    prepared.pendingChoice ||
    prepared.randomCounter !== state.randomCounter ||
    prepared.winner
  )
    return unknown("rez_observation_required");
  if (
    context === "rez" &&
    state.corp.credits - prepared.corp.credits !== currentCredits
  )
    throw Error("trash_protection_current_price_mismatch");
  const ids = [
    ...server.root,
    source.instanceId,
    ...(server.id === "hq" ? state.corp.hq : []),
  ];
  const receivers = [...new Set(ids)].flatMap((cardId) => {
    const card = prepared.cardInstances[cardId]!;
    if (
      card.zone.side !== "corp" ||
      !["hq", "serverRoot"].includes(card.zone.zone)
    )
      return [];
    const definition = definitionFor(prepared, cardId);
    if (
      !["asset", "upgrade"].includes(definition.type) ||
      definition.trashCost === undefined
    )
      return [];
    const before = quoteTrashCostWithResolvedContributions(
      state,
      cardId,
      definition,
      definition.trashCost,
      [],
    );
    const after = quoteTrashCostWithResolvedContributions(
      prepared,
      cardId,
      definition,
      definition.trashCost,
      [],
    );
    return after.totalCost > before.totalCost
      ? [
          {
            cardId,
            definitionId: definition.id,
            zone: card.zone.zone as "hq" | "serverRoot",
            beforeCredits: before.totalCost,
            afterCredits: after.totalCost,
          },
        ]
      : [];
  });
  return {
    ...base,
    complete: true,
    currentCredits,
    currentClicks,
    remainingRezCredits: context === "install" ? rez.finalCredits : 0,
    receivers,
  };
}
