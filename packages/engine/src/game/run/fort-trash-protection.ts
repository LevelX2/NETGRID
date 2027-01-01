import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstance, CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { uninstallCorpInstalledCardToHq } from "../state/zone-mutation";

function isProtectionSource(card: CardInstance | undefined) {
  return !!card && !!engineCardByDefinitionId(card.definitionId)?.engine.corpFortTrashProtection;
}

export function runnerTrashBlockedInFort(state: GameState, targetId: CardInstanceId): boolean {
  const target = state.cardInstances[targetId];
  if (!target || target.zone.side !== "corp" ||
      (target.zone.zone !== "serverRoot" && target.zone.zone !== "serverIce")) return false;
  const serverId = target.zone.serverId;
  if (state.run?.fortTrashProtectionAfterSourceTrash?.some(
    (source) => source.serverId === serverId && source.sourceId !== targetId,
  )) return true;
  return state.corp.servers.find((s) => s.id === serverId)?.root.some((id) => {
    const source = state.cardInstances[id];
    return id !== targetId && source?.rezzed && !source.maintenance && isProtectionSource(source);
  }) ?? false;
}

export function armedFortProtectionTrash(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  if (!source || !isProtectionSource(source) || !isCorpRootZone(source.zone)) return;
  return {
    sourceId,
    sourceDefinitionId: source.definitionId,
    serverId: source.zone.serverId,
    wasActive: source.rezzed && !source.maintenance,
  };
}

export function resolveFortProtectionAfterRunnerTrash(
  state: GameState, receipt: NonNullable<ReturnType<typeof armedFortProtectionTrash>>, action: LegalAction,
): void {
  if (receipt.wasActive && state.run) {
    const protection = (state.run.fortTrashProtectionAfterSourceTrash ??= []);
    if (!protection.some((r) => r.serverId === receipt.serverId && r.sourceId === receipt.sourceId))
      protection.push({ serverId: receipt.serverId, sourceId: receipt.sourceId });
  }
  const server = state.corp.servers.find((s) => s.id === receipt.serverId);
  const returned = (server?.root ?? []).filter((id) => id !== receipt.sourceId &&
    (state.cardInstances[id]?.advancementCounters ?? 0) > 0);
  for (const id of returned) uninstallCorpInstalledCardToHq(state, id);
  const breach = state.run?.breach;
  if (breach && returned.length) {
    const returnedIds = new Set(returned);
    breach.queue = breach.queue.map((entry) =>
      entry.zone === "remote_root" && entry.serverId === receipt.serverId &&
      entry.status === "pending" && returnedIds.has(entry.cardInstanceId)
        ? { ...entry, status: "skipped" as const }
        : entry,
    );
  }
  (action.resolvedEffects ??= []).push({
    effectId: `${action.actionId}.fort_trash_protection.${receipt.sourceId}`,
    kind: "counter_change",
    side: "corp",
    visibility: "public",
    reason: "corp_fort_trash_protection_source_trashed",
    sourceDefinitionId: receipt.sourceDefinitionId,
    serverId: receipt.serverId,
    amount: returned.length,
    ...(receipt.wasActive && state.run ? { runId: state.run.runId } : {}),
  });
}


// A single action that trashes multiple cards completes those trashes before Scalper's
// trigger returns the remaining advanced cards; selection order is not a rules choice.
export function orderFortTrashProtectionSourceLast(
  state: GameState, targets: readonly CardInstanceId[],
): CardInstanceId[] {
  return targets.slice().sort((a, b) =>
    Number(!!armedFortProtectionTrash(state, a)) - Number(!!armedFortProtectionTrash(state, b)),
  );
}
