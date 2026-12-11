import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId } from "@netgrid/shared";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpDefinitionHasTraceSource } from "../../runtime/corp-canonical-card-facts";
import {
  isCorpInstallServerId,
  isServerId,
  minimumVisiblePlayCost,
  serverForInstalledCard,
  visibleCardIsAgenda,
  requireVisibleCandidateSource,
  visibleKnownCardType,
  visibleOwnDefinitionIds,
} from "../../runtime/visible-action-facts";
import { getStructuredTagPunishProfileForCard } from "../../tag-punish-ontology-consumer";

export function corpPunishPreparationConflictsScoreServer(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  reservedScoreServerIds: ReadonlySet<string>,
): boolean {
  if (
    candidate.semanticActionType !== "install.card" &&
    candidate.semanticActionType !== "corp_window.rez"
  )
    return false;
  const source = requireVisibleCandidateSource(input, candidate);
  if (visibleKnownCardType(input, source) !== "asset") return false;
  const serverId =
    candidate.semanticActionType === "install.card"
      ? candidateTargetIds(candidate).find(isCorpInstallServerId)
      : serverForInstalledCard(input, source.instanceId);
  return serverId !== undefined && reservedScoreServerIds.has(serverId);
}

export function corpInstallTargetProfileHasPurpose(
  candidate: ActionSemanticCandidate,
  purpose: string,
): boolean {
  if (!candidate.sourceDefinitionId) return false;
  return (
    AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId)?.targetProfiles?.some(
      (profile) =>
        "schemaVersion" in profile &&
        profile.schemaVersion === "target-profile-v1" &&
        profile.kind === "install_target" &&
        profile.targetType === "server" &&
        profile.timing === "on_install" &&
        profile.purpose === purpose,
    ) === true
  );
}

export function corpFortTraceSupportPlacementIsPreferred(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const targetServerId = candidateTargetIds(candidate).find(isServerId);
  if (!targetServerId) return false;
  const installableAgendaVisible = input.playerView.own.gripOrHq.some(
    (card) => card.known && visibleCardIsAgenda(input, card),
  );
  if (installableAgendaVisible) return true;
  const protectedEmptyTraceRemote = input.playerView.servers
    .filter(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.length === 0 &&
        server.ice.some(
          (ice) =>
            corpDefinitionIsTraceSource(ice.definitionId) ||
            ice.effectiveRunQuote?.subroutines.some(
              (subroutine) => subroutine.type === "initiate_trace",
            ) === true,
        ),
    )
    .sort(
      (left, right) =>
        right.ice.length - left.ice.length || left.id.localeCompare(right.id),
    )[0];
  return targetServerId === (protectedEmptyTraceRemote?.id ?? targetServerId);
}

export function corpProtectedEmptyRemoteTagSourcePlacementIsPreferred(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const targetServerId = candidateTargetIds(candidate).find(
    isCorpInstallServerId,
  );
  if (!targetServerId) return false;
  const protectedEmptyRemote = input.playerView.servers
    .filter(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.length === 0 &&
        server.ice.length > 0,
    )
    .sort(
      (left, right) =>
        right.ice.length - left.ice.length || left.id.localeCompare(right.id),
    )[0];
  return targetServerId === (protectedEmptyRemote?.id ?? "new_remote");
}

export function corpStrategicFundingPhaseBlocksPreparation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  legalAction: AiDecisionInput["legalActions"][number],
): boolean {
  const intent = (input as AiDecisionInputWithDeckCapabilities)
    .ownStrategicIntentState;
  if (
    intent?.side !== "corp" ||
    intent.phase !== "fund" ||
    intent.reserve.kind !== "credits" ||
    intent.reserve.satisfied
  ) {
    return false;
  }
  const exactFundedPunishEngineActivation =
    intent.primaryStrategy.strategyId === "corp.tag_trace_punish" &&
    intent.targetVector.kind === "tag" &&
    candidate.semanticActionType === "corp_window.rez" &&
    candidate.cardContextFunctionalEffects?.some(
      (effect) =>
        effect.kind === "tag_source" &&
        effect.scope === "runner" &&
        effect.timing === "runner_turn",
    ) === true &&
    candidate.cardContextFunctionalEffects.some(
      (effect) =>
        effect.kind === "remote_tax" &&
        effect.scope === "runner" &&
        effect.resource === "credits" &&
        effect.timing === "runner_turn",
    ) &&
    candidate.sourceCardInstanceId !== undefined &&
    serverForInstalledCard(input, candidate.sourceCardInstanceId) !== undefined;
  if (exactFundedPunishEngineActivation) return false;
  return legalAction.costs.some((cost) => (cost.credits ?? 0) > 0);
}

export function corpInstalledPunishPreparationEffects(
  definitionId: number | undefined,
) {
  const card = definitionId
    ? planningCardByDefinitionId(definitionId)
    : undefined;
  if (card?.cardType !== "asset" && card?.cardType !== "upgrade")
    return undefined;
  const { engine } = card;
  const activated =
    engine.abilities?.filter((ability) => ability.kind === "activated") ?? [];
  return {
    tagSource:
      engine.corpUtility?.kind ===
        "corp_start_turn_tag_roll_per_runner_run_last_turn" ||
      engine.corpUtility?.kind === "end_turn_tag_if_runner_received_tag" ||
      engine.remainingReplacementLongtail?.kind === "runner_draw_tax_tag" ||
      engine.successfulRunFollowups?.some(
        (effect) => effect.kind === "runner_pay_or_take_tags",
      ) === true ||
      activated.some((ability) =>
        ability.effects.some(
          (effect) =>
            (effect.kind === "trace" &&
              [...effect.onSuccess, ...(effect.onFailure ?? [])].some(
                (outcome) =>
                  outcome.kind === "add_tags" ||
                  outcome.kind ===
                    "add_tags_by_trace_margin_over_runner_link" ||
                  outcome.kind === "trash_runner_resource_and_add_tag",
              )) ||
            (effect.kind === "add_tags" && effect.recipient === "runner"),
        ),
      ),
    taggedPayoff:
      engine.corpUtility?.kind === "run_start_lose_runner_credits_per_tag" ||
      engine.uniqueDirectLongtail?.kind === "tagged_meat_damage" ||
      engine.uniqueDirectLongtail?.kind === "tag_threshold_meat_damage_asset" ||
      activated.some(
        (ability) =>
          (ability.condition?.kind === "runner_is_tagged" ||
            ability.condition?.kind === "runner_tags_at_least") &&
          ability.effects.some(
            (effect) =>
              effect.kind === "damage" && effect.recipient === "runner",
          ),
      ),
    traceSupport:
      engine.remainingReplacementLongtail?.kind ===
        "trace_bit_counter_pool_asset" ||
      engine.fortRunWindows?.some(
        (effect) => effect.kind === "corp_trace_bits_during_runs_on_this_fort",
      ) === true,
  };
}

export function corpDefinitionIsTraceSupport(
  definitionId: number | undefined,
): boolean {
  if (!definitionId) return false;
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  return (
    hint?.effects?.some(
      (effect) =>
        effect.kind === "trace_credit" &&
        effect.resource === "credits" &&
        (effect.scope === "trace" || effect.scope === "fort"),
    ) === true
  );
}

export function corpDefinitionIsTraceSource(
  definitionId: number | undefined,
): boolean {
  return corpDefinitionHasTraceSource(definitionId);
}

export function corpTraceSupportTargetHasVisibleTraceSource(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const globalTraceSupport =
    candidate.sourceDefinitionId !== undefined &&
    AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId)?.effects?.some(
      (effect) =>
        effect.kind === "trace_credit" &&
        effect.resource === "credits" &&
        effect.scope === "trace",
    ) === true;
  if (globalTraceSupport) {
    return [...visibleOwnDefinitionIds(input)].some(
      corpDefinitionIsTraceSource,
    );
  }
  const sourceServerId = candidate.sourceCardInstanceId
    ? serverForInstalledCard(input, candidate.sourceCardInstanceId)
    : undefined;
  const serverId =
    candidateTargetIds(candidate).find(isServerId) ?? sourceServerId;
  if (!serverId || serverId === "new_remote") return false;
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  if (!server) return false;
  return server.ice.some(
    (ice) =>
      corpDefinitionIsTraceSource(ice.definitionId) ||
      ice.effectiveRunQuote?.subroutines.some(
        (subroutine) => subroutine.type === "initiate_trace",
      ) === true,
  );
}

export function visibleTagPayoffConversionIsAffordable(
  input: AiDecisionInput,
  tagSourceAction: AiDecisionInput["legalActions"][number],
): boolean {
  const sourceCost = tagSourceAction.costs.reduce<{
    credits: number;
    clicks: number;
  }>(
    (total, entry) => ({
      credits: total.credits + (entry.credits ?? 0),
      clicks: total.clicks + (entry.clicks ?? 0),
    }),
    { credits: 0, clicks: 0 },
  );
  const remainingCredits = input.playerView.own.credits - sourceCost.credits;
  const remainingClicks = input.playerView.own.clicks - sourceCost.clicks;
  if (remainingClicks < 1 || remainingCredits < 0) return false;
  return input.playerView.own.gripOrHq.some((card) => {
    const profile = getStructuredTagPunishProfileForCard(card.definitionId);
    if (!profile?.payoff || !profile.requiresRunnerTagged || !card.known)
      return false;
    const minimumPlayCost = minimumVisiblePlayCost(card);
    return minimumPlayCost !== undefined && minimumPlayCost <= remainingCredits;
  });
}
