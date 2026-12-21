import { currentRunBypassesIce } from "../run-analysis/current-run-bypass";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { CardDefinitionId } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import { currentRunPathContext } from "../run-analysis/current-run-path-context";
import {
  currentEncounteredIceCard,
  currentRunRemainingIce,
} from "../runtime/current-encounter";
import { rolesMatch } from "../role-match";
import { isRemoteServerTarget } from "../runtime/server-target";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../visible-run-analysis";
import { remoteTrashCostForVisibleCard } from "./card-metric-lookup";
import { remoteTrashRoleForVisibleCard } from "./remote-trash-role";

export function runnerCreditReserveTargetForInput(
  input: AiDecisionInput,
  rolesForCardId: (cardId: CardDefinitionId | undefined) => string[],
): number {
  if (input.side !== "runner") return 0;
  let target = 4;
  const run = input.playerView.run;
  const activeRunServerId = run?.attackedServerId;
  if (!activeRunServerId) return target;
  for (const server of input.playerView.servers) {
    if (server.id !== activeRunServerId) continue;
    if (!isRemoteServerTarget(server.id)) continue;
    const remaining = currentRunRemainingIce(input);
    const current =
      run.position?.kind === "ice" && run.phase !== "movement"
        ? currentEncounteredIceCard(input)
        : undefined;
    const path =
      current && !currentRunBypassesIce(run, current.instanceId)
        ? [...remaining, current]
        : remaining;
    const pathCost =
      assessKnownRezzedIcePath(
        path,
        input.playerView.own.rig ?? [],
        runnerRunPathCreditBudgetWithVisiblePools(
          input.playerView.own.credits,
          input.playerView.own.rig ?? [],
        ),
        visibleInstalledRoot(server),
        input.playerView.opponent.credits,
        currentRunPathContext(input),
      ).visibleBreakCost ?? 0;
    const hasThreat = server.root.some(
      (card) =>
        (card.advancementCounters ?? 0) > 0 ||
        (card.known && card.type === "agenda"),
    );
    const relevantTrashCosts = server.root
      .filter((card) => card.known)
      .filter((card) => {
        const role = remoteTrashRoleForVisibleCard(card);
        return role !== "low_value" && role !== "unknown";
      })
      .map((card) => remoteTrashCostForVisibleCard(card))
      .filter((cost): cost is number => typeof cost === "number");
    const cheapestRelevantTrash =
      relevantTrashCosts.length > 0 ? Math.min(...relevantTrashCosts) : 0;
    const visibleStealTax = server.root.some(
      (card) =>
        card.known &&
        rolesMatch(rolesForCardId(card.definitionId), [
          "agenda_steal_tax",
          "remote_upgrade_tax",
          "access_tax",
        ]),
    )
      ? 5
      : 0;
    if (hasThreat) target = Math.max(target, pathCost + 3 + visibleStealTax);
    if (cheapestRelevantTrash > 0)
      target = Math.max(target, pathCost + cheapestRelevantTrash + 1);
  }
  return Math.min(12, Math.max(2, Math.ceil(target)));
}

export function createRunnerCreditReserveTargetForInput(dependencies: {
  rolesForCardId: (cardId: CardDefinitionId | undefined) => string[];
}): (input: AiDecisionInput) => number {
  return (input) =>
    runnerCreditReserveTargetForInput(input, dependencies.rolesForCardId);
}

export function runnerPostRunReserveTargetForRemoteInput(
  input: AiDecisionInput,
  serverId: string,
  dependencies: {
    remoteServerHasScoreThreat: (
      input: AiDecisionInput,
      serverId: string,
    ) => boolean;
    rolesForCardId: (cardId: CardDefinitionId | undefined) => string[];
  },
): number {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return 3;
  let target = dependencies.remoteServerHasScoreThreat(input, serverId) ? 1 : 2;
  const visibleStealTax = server.root.some(
    (card) =>
      card.known &&
      rolesMatch(dependencies.rolesForCardId(card.definitionId), [
        "agenda_steal_tax",
        "remote_upgrade_tax",
        "access_tax",
        "remote_agenda_protection",
        "scoring_protection",
        "protect_remote",
      ]),
  );
  if (visibleStealTax) target = Math.max(target, 6);
  const relevantTrashCosts = server.root
    .filter((card) => card.known)
    .filter((card) => {
      const role = remoteTrashRoleForVisibleCard(card);
      return role !== "low_value" && role !== "unknown";
    })
    .map((card) => remoteTrashCostForVisibleCard(card))
    .filter((cost): cost is number => typeof cost === "number");
  if (relevantTrashCosts.length > 0) {
    target = Math.max(target, Math.min(...relevantTrashCosts) + 1);
  }
  return Math.min(10, Math.max(1, Math.ceil(target)));
}

export function createRunnerPostRunReserveTargetForRemoteInput(dependencies: {
  remoteServerHasScoreThreat: (
    input: AiDecisionInput,
    serverId: string,
  ) => boolean;
  rolesForCardId: (cardId: CardDefinitionId | undefined) => string[];
}): (input: AiDecisionInput, serverId: string) => number {
  return (input, serverId) =>
    runnerPostRunReserveTargetForRemoteInput(input, serverId, dependencies);
}
