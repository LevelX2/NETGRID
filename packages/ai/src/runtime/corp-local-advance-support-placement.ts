import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { corpAgendaInstallRequirement } from "../plans/corp-agenda-install-requirement";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

type VisibleServer = AiDecisionInput["playerView"]["servers"][number];

/** Local capability prerequisites, not a future payout or a new plan route.
 * Score, Ambush and Economy retain their own payment and marginal-value choices. */
export function corpLocalAdvanceSupportPlacement(
  input: AiDecisionInput,
  source: VisibleCard | undefined,
  server: VisibleServer | undefined,
): { eligibleTargetIds: string[] } | undefined {
  const reward =
    source?.definitionId !== undefined
      ? planningCardByDefinitionId(source.definitionId)?.engine
          .normalAdvanceReward
      : undefined;
  if (!reward) return undefined;
  if (!server) return { eligibleTargetIds: [] };

  const eligibleTargetIds = server.root
    .filter((card) => {
      if (!knownOwnCard(card)) return false;
      const advance = input.legalActions.some(
        (action) =>
          actionMatchesCurrentDecision(input, action) &&
          action.type === "advance_card" &&
          action.source === card.instanceId &&
          action.payload?.cardId === card.instanceId,
      );
      if (!advance) return false;
      if (card.type !== "agenda") return true; // The current Engine offer certifies advanceability.
      return (
        remainingAgendaProgress(input, card) > 1 || hasOveradvanceConsumer(card)
      );
    })
    .map((card) => card.instanceId);

  // A prepared fort may support a known HQ agenda only through its actual
  // destination-bound Engine offer. ICE or a held card alone proves no consumer.
  for (const card of input.playerView.own.gripOrHq) {
    if (!knownOwnCard(card) || card.type !== "agenda") continue;
    const install = input.legalActions.find(
      (action) =>
        actionMatchesCurrentDecision(input, action) &&
        action.type === "install_card" &&
        action.source === card.instanceId &&
        action.payload?.cardId === card.instanceId &&
        action.payload.serverId === server.id &&
        action.payload.placement === "root",
    );
    if (
      install &&
      (corpAgendaInstallRequirement(
        input.playerView,
        install,
        card.instanceId,
        server.id,
      ) > 1 ||
        hasOveradvanceConsumer(card))
    )
      eligibleTargetIds.push(card.instanceId);
  }
  return { eligibleTargetIds };
}

function knownOwnCard(card: VisibleCard): boolean {
  return card.known === true && card.controller === "corp";
}

/** Overdevelopment is a separate real consumer; its target and payment stay with Score. */
function hasOveradvanceConsumer(card: VisibleCard): boolean {
  const scored =
    card.definitionId !== undefined
      ? planningCardByDefinitionId(card.definitionId)?.engine.scoredAgenda
      : undefined;
  return (
    scored?.kind === "overadvance_bonus_agenda_points" ||
    scored?.kind === "overadvance_start_of_corp_turn_credits" ||
    scored?.kind === "overadvance_start_of_corp_turn_actions"
  );
}

function remainingAgendaProgress(
  input: AiDecisionInput,
  card: VisibleCard,
): number {
  const requirement = card.advancementRequirement;
  const counters = card.advancementCounters;
  if (
    typeof requirement !== "number" ||
    !Number.isSafeInteger(requirement) ||
    requirement < 0 ||
    typeof counters !== "number" ||
    !Number.isSafeInteger(counters) ||
    counters < 0
  )
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Project current agenda difficulty and advancement counters for ${card.instanceId}.`,
    });
  // The basic action places its own counter before an optional reward.
  return requirement - counters;
}
