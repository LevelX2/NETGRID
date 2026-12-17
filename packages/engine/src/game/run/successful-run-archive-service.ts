import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  archiveServiceMarkerCount,
  assertArchiveServiceRule,
  isArchiveServiceRule,
} from "../state/archive-service";
import { addRunnerTagsWithPrevention } from "../damage/damage-core";
import { successfulRunEffectTargetMatches } from "./run-server-identities";

/** Settles the paid run effect once. The service is on the central, not on the card. */
export function settleSuccessfulRunArchiveService(
  state: GameState,
  action: LegalAction | undefined,
): boolean {
  const run = state.run;
  const rule = run?.successfulRunArchiveService;
  if (!run || !rule) return false;
  const definitionId = run.successfulRunSourceDefinitionId;
  if (
    !action ||
    !definitionId ||
    !run.successfulRunSourceCardId ||
    state.cardInstances[run.successfulRunSourceCardId]?.definitionId !==
      definitionId ||
    run.attackedServerId !== "archives" ||
    !successfulRunEffectTargetMatches(run) ||
    !engineCardByDefinitionId(definitionId)?.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        ability.effects.some(
          (effect) =>
            effect.kind === "make_run" &&
            effect.target.kind === "central_server" &&
            effect.target.server === "archives" &&
            isArchiveServiceRule(effect.successfulRunArchiveService),
        ),
    ) ||
    state.pendingChoice
  )
    throw Error("archive_service_success_unbound");
  assertArchiveServiceRule(rule);
  delete run.successfulRunArchiveService;
  action.payload = {
    ...action.payload,
    archiveServiceDefinitionId: definitionId,
  };
  if (state.corp.archives.length > 0) {
    action.payload.archiveServiceResult = "not_empty";
    return false;
  }
  const markers = archiveServiceMarkerCount(state) + rule.counterAmount;
  if (!Number.isSafeInteger(markers))
    throw Error("archive_service_marker_overflow");
  state.archiveService = {
    sourceDefinitionId: definitionId,
    rule: { ...rule },
    markers,
  };
  if (state.pendingAddTagContinuation)
    throw Error("archive_service_tag_continuation_collision");
  const tagsBefore = state.runner.tags;
  state.pendingAddTagContinuation = {
    kind: "successful_run_archive_service",
    runId: run.runId,
    sourceDefinitionId: definitionId,
  };
  if (
    addRunnerTagsWithPrevention(
      state,
      action,
      rule.runnerTagAmount,
      definitionId,
    )
  )
    return true;
  delete state.pendingAddTagContinuation;
  action.payload = {
    ...action.payload,
    tagsAdded: Math.max(0, state.runner.tags - tagsBefore),
    runnerTagsAfter: state.runner.tags,
  };
  return false;
}
