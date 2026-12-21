import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  ArchiveServiceRule,
  CardInstance,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { applyCreditGain } from "../economy/credit-gain";

export const ARCHIVE_SERVICE_REMOVAL = "remove_archive_service_counter";

export function isArchiveServiceRule(
  value: unknown,
): value is ArchiveServiceRule {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const rule = value as Record<string, unknown>;
  return (
    Object.keys(rule).length === 5 &&
    rule.counterAmount === 1 &&
    rule.runnerTagAmount === 1 &&
    rule.runnerCreditsPerCorpTrash === 1 &&
    rule.corpRemovalClicks === 1 &&
    rule.corpRemovalCredits === 1
  );
}

export function assertArchiveServiceRule(rule: ArchiveServiceRule): void {
  if (!isArchiveServiceRule(rule)) throw Error("archive_service_rule_invalid");
}

export function archiveServiceMarkerCount(state: GameState): number {
  const count = state.archiveService?.markers ?? 0;
  if (!Number.isSafeInteger(count) || count < 0)
    throw Error("archive_service_counter_count_invalid");
  return count;
}

/** Record only a completed Corp trash, never a discard, move, Operation cleanup,
 * refused payment, Runner trash, rule-attributed collateral, or replacement. */
export function settleArchiveServiceForTrash(
  state: GameState,
  card: CardInstance,
  actor: Side | "system",
): void {
  const service = state.archiveService;
  if (actor !== "corp" || !service || !archiveServiceMarkerCount(state)) return;
  if (
    !(
      (card.zone.side === "corp" &&
        card.zone.zone === "archives" &&
        state.corp.archives.includes(card.instanceId)) ||
      (card.zone.side === "runner" &&
        card.zone.zone === "heap" &&
        state.runner.heap.includes(card.instanceId))
    )
  )
    throw Error("archive_service_card_not_trashed");
  assertArchiveServiceRule(service.rule);
  const version = state.stateVersion + 1;
  if (service.latestCompletedTrash?.stateVersion !== version)
    service.latestCompletedTrash = {
      stateVersion: version,
      cardIds: [],
      cardDefinitionIds: [],
      runnerCredits: 0,
    };
  const entry = service.latestCompletedTrash;
  if (entry.cardIds.includes(card.instanceId)) return;
  card.faceup = true;
  const gain = applyCreditGain(state, {
    side: "runner",
    baseAmount: service.markers * service.rule.runnerCreditsPerCorpTrash,
    source: {
      kind: "rule_effect",
      sourceDefinitionId: service.sourceDefinitionId,
      reason: "archives_service_corp_trash",
    },
  });
  entry.cardIds.push(card.instanceId);
  entry.cardDefinitionIds.push(card.definitionId);
  entry.runnerCredits += gain.creditedAmount;
}

export function archiveServicePublicEvent(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const pre = archiveServiceMarkerCount(before);
  const current = archiveServiceMarkerCount(after);
  const service = after.archiveService;
  const entry = service?.latestCompletedTrash;
  const trash =
    entry?.stateVersion === after.stateVersion &&
    entry.stateVersion !== before.stateVersion;
  const stage =
    current > pre
      ? "placed"
      : current < pre
        ? "removed"
        : action.payload?.archiveServiceResult === "not_empty"
          ? "not_empty"
          : undefined;
  if (!stage && !trash) return {};
  const definitionId =
    service?.sourceDefinitionId ??
    before.archiveService?.sourceDefinitionId ??
    action.payload?.archiveServiceDefinitionId;
  return {
    ...(typeof definitionId === "number"
      ? { archiveServiceDefinitionId: definitionId }
      : {}),
    archiveServiceMarkersAfter: current,
    ...(stage ? { archiveServiceStage: stage } : {}),
    ...(trash && entry
      ? {
          archiveServiceTrashCount: entry.cardDefinitionIds.length,
          archiveServiceTrashedDefinitionIds: entry.cardDefinitionIds.join(","),
          archiveServiceRunnerCredits: entry.runnerCredits,
        }
      : {}),
  };
}

export function archiveServiceStateValid(state: GameState): boolean {
  const service = state.archiveService;
  if (!service) return true;
  try {
    assertArchiveServiceRule(service.rule);
    if (archiveServiceMarkerCount(state) === 0) return false;
  } catch {
    return false;
  }
  const source = engineCardByDefinitionId(service.sourceDefinitionId);
  if (
    !source?.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        ability.effects.some(
          (effect) =>
            effect.kind === "make_run" &&
            isArchiveServiceRule(effect.successfulRunArchiveService),
        ),
    )
  )
    return false;
  const entry = service.latestCompletedTrash;
  return (
    !entry ||
    (Number.isSafeInteger(entry.stateVersion) &&
      entry.stateVersion <= state.stateVersion &&
      entry.cardIds.length === new Set(entry.cardIds).size &&
      entry.cardIds.length === entry.cardDefinitionIds.length &&
      entry.cardIds.every(
        (id, index) =>
          state.cardInstances[id]?.definitionId ===
          entry.cardDefinitionIds[index],
      ) &&
      Number.isSafeInteger(entry.runnerCredits) &&
      entry.runnerCredits >= 0)
  );
}
