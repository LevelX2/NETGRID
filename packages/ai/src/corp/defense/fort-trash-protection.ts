import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  CorpTrashProtectionQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCurrentRunAccessServerId } from "./corp-central-defense-facts-adapter";

/** The existing Defense owner values current, known receivers. R&D contents
 * remain unknown; no hidden deck scan or invented future access budget. */
export function corpFortTrashProtectionSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal[] {
  return candidates.flatMap((candidate) => {
    if (
      !["install_card", "rez_card"].includes(candidate.actionType) ||
      !candidate.sourceDefinitionId
    )
      return [];
    const profiles = candidate.cardContextFunctionalEffects?.filter(
      (e) =>
        e.target === "access.fort_trash_cost" &&
        e.trashProtection?.targetScope === "stored_and_installed",
    );
    if (!profiles?.length) return [];
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    )!;
    const fail = (): never => {
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        removalCondition:
          "Bind fort trash protection to its current source, prices, private receivers, fort, run and state version.",
      });
    };
    let q: CorpTrashProtectionQuote;
    try {
      q = JSON.parse(String(action.payload?.corpTrashProtectionQuoteJson));
    } catch {
      return fail();
    }
    const server = input.playerView.servers.find((s) => s.id === q?.serverId);
    const install = action.type === "install_card";
    const source = (
      install ? input.playerView.own.gripOrHq : visibleInstalledRoot(server)
    )?.find((c) => c.instanceId === action.source);
    if (
      !q ||
      !source?.known ||
      !server ||
      q.schemaVersion !== "corp-trash-protection-v1" ||
      q.visibility !== "corp_private" ||
      q.assumption !== "same_fort_after_paid_install_and_rez" ||
      q.actionId !== action.actionId ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.sourceId !== source.instanceId ||
      q.sourceDefinitionId !== source.definitionId ||
      q.context !== (install ? "install" : "rez") ||
      (install && action.payload?.serverId !== server.id) ||
      q.runId !== (input.playerView.run?.runId ?? null) ||
      JSON.stringify(q.rootOrder) !==
        JSON.stringify(visibleInstalledRoot(server).map((c) => c.instanceId)) ||
      JSON.stringify(q.hqOrder) !==
        JSON.stringify(
          input.playerView.own.gripOrHq.map((c) => c.instanceId),
        ) ||
      q.storedRd !== (server.id === "rd" ? "unknown" : "not_applicable")
    )
      return fail();
    if (!q.complete) return [];
    if (
      !Number.isSafeInteger(q.currentCredits) ||
      q.currentCredits < 0 ||
      !Number.isSafeInteger(q.remainingRezCredits) ||
      q.remainingRezCredits < 0 ||
      q.currentCredits !== candidate.costProfile.creditCost ||
      q.currentClicks !== candidate.costProfile.clickCost ||
      !Array.isArray(q.receivers)
    )
      return fail();
    const known = [...visibleInstalledRoot(server), ...input.playerView.own.gripOrHq];
    for (const r of q.receivers) {
      const c = known.find((c) => c.instanceId === r.cardId);
      if (
        !c?.known ||
        c.definitionId !== r.definitionId ||
        !profiles.some((p) => p.trashProtection?.cardType === c.type) ||
        !Number.isSafeInteger(r.beforeCredits) ||
        r.beforeCredits < 0 ||
        !Number.isSafeInteger(r.afterCredits) ||
        r.afterCredits <= r.beforeCredits ||
        (r.zone === "hq"
          ? server.id !== "hq" || !input.playerView.own.gripOrHq.includes(c)
          : r.zone !== "serverRoot" ||
            (!visibleInstalledRoot(server).includes(c) && !(install && c === source)))
      )
        return fail();
    }
    // Buying only the source's own protection has no present independent
    // beneficiary. Keep the credits, even though its rez would be affordable.
    const receivers = q.receivers.filter((r) => r.cardId !== source.instanceId);
    if (!receivers.length) return [];
    if (
      input.playerView.run &&
      corpCurrentRunAccessServerId(input) !== server.id
    )
      return [];
    const expense = q.currentCredits + q.remainingRezCredits;
    const funded = {
      ...candidate,
      costProfile: { ...candidate.costProfile, creditCost: expense },
    };
    if (
      input.playerView.own.credits < expense ||
      !corpCardRoutePreservesScoreReserve(
        input,
        funded,
        server.id,
        scoreProjects,
      ).preservesReserve ||
      corpSpendConsumesKnownCentralRezReserve(
        input,
        allocation,
        input.playerView.own.credits - expense,
        input.playerView.own.clicks - q.currentClicks,
      )
    )
      return [];
    return [
      {
        kind: "generic",
        defenseId: `fort-trash-protection:${source.instanceId}:${server.id}`,
        serverId: server.id,
        phase: install ? "install_defense_support" : "rez_response",
        sourceDefinitionIds: [q.sourceDefinitionId],
        actionIds: [action.actionId],
        urgent: Boolean(input.playerView.run),
        ...(!install ? { rezWindowVerdict: "productive" as const } : {}),
        value: 160 + Math.min(120, receivers.length * 30) - expense * 10,
        evidenceCode: `corp_fort_trash_protection:${q.context}:known_receivers:${receivers.length}:rd:${q.storedRd}:credits:${expense}`,
      } satisfies CorpGenericDefenseSignal,
    ];
  });
}
