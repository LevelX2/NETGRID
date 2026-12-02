import {
  isRemoteServerId,
  type AiDecisionInput,
  type VisibleCard,
} from "@netgrid/shared";
import { corpHandArchiveFunction } from "../actions/corp-hand-archive-facts";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export type AccessImpactDecisionContext = Pick<
  AiDecisionInput,
  "side" | "playerView"
>;
export type CorpDeckRecoveryImpact = Readonly<{
  strategicImpactRating: 3;
  evidenceCodes: readonly string[];
}>;

/** Conditional disruption value, never a guaranteed deckout or future payment. */
export function currentCorpDeckRecoveryImpact(
  context: AccessImpactDecisionContext,
  observed: Pick<VisibleCard, "known" | "definitionId"> &
    Partial<Pick<VisibleCard, "instanceId">>,
): CorpDeckRecoveryImpact | undefined {
  if (context.side !== "runner" || !observed.known || !observed.definitionId)
    return;
  const ability = corpHandArchiveFunction(observed.definitionId);
  if (ability?.effects[0]?.kind !== "corp_faceup_archives_card_to_rd_bottom")
    return;
  const fail = (reason: string): never => {
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: context.side,
      stateVersion: context.playerView.stateVersion,
      timingPoint: context.playerView.timingPoint,
      legalActionTypes: [],
      owner: "plan_module",
      removalCondition: `Bind current public deck-recovery impact: ${reason}.`,
    });
  };
  if (!observed.instanceId) fail("missing observed source identity");
  const server = context.playerView.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      s.root.some((c) => c.instanceId === observed.instanceId),
  );
  const source = server?.root.find((c) => c.instanceId === observed.instanceId);
  if (!source) return;
  if (source.known && source.definitionId !== observed.definitionId)
    fail("source definition mismatch");
  if (
    !source.known ||
    source.rezzed !== true ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp"
  )
    return;
  const opponent = context.playerView.opponent;
  const remaining = opponent.deckCount;
  if (!Number.isSafeInteger(remaining) || remaining < 0)
    fail("missing exact public remaining deck count");
  if (remaining < 1 || remaining > 2) return;
  if (opponent.discardCount === 0) return;
  const archives = context.playerView.servers.find(
    (s) => s.id === "archives",
  )?.root;
  if (!archives) return fail("missing public Archives view");
  const eligible = archives.filter(
    (c) =>
      c.known && c.faceup === true && c.type !== "agenda" && c.owner === "corp",
  );
  if (!eligible.length) return;
  return {
    strategicImpactRating: 3,
    evidenceCodes: [
      "runner_access_current_deck_recovery_denial",
      `deck_recovery_source:${source.instanceId}`,
      `deck_recovery_observed_at:${context.playerView.stateVersion}`,
      `deck_recovery_remaining_deck_cards:${remaining}`,
      `deck_recovery_known_faceup_nonagenda_targets:${eligible.length}`,
      "deck_recovery_scope:active_unlimited_single_action_public_archives_to_rd",
      "deck_recovery_denial_is_not_a_guaranteed_terminal_win",
    ],
  };
}
