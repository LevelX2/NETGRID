import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

/** A single current activation. A hit can still open a prevention window. */
export function tagThresholdDamageSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const payload = action.payload;
  if (payload?.randomTagThresholdDamage !== true) return;
  const {
    tagDamageHitFaces: hits,
    tagDamageDieFaces: faces,
    potentialDamageAmount: damage,
  } = payload;
  const { opponent, servers, stateVersion } = input.playerView;
  const definitionId = candidate.sourceDefinitionId;
  if (
    !actionMatchesCurrentDecision(input, action) ||
    candidate.stateVersion !== stateVersion ||
    action.source !== candidate.sourceCardInstanceId ||
    definitionId === undefined ||
    !servers.some(
      (server) =>
        server.id !== "archives" &&
        server.root.some(
          (card) =>
            card.known &&
            card.rezzed &&
            card.instanceId === action.source &&
            card.definitionId === definitionId,
        ),
    ) ||
    typeof faces !== "number" ||
    typeof damage !== "number" ||
    typeof hits !== "number" ||
    hits !== Math.min(opponent.tags, faces) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    Object.keys(action.costs[0]).length !== 1
  )
    throw new Error("Unbound current tag damage offer.");
  if (hits === 0) return;

  const protection = [opponent.identity, ...(opponent.rig ?? [])].some(
    (card) =>
      card.known &&
      card.definitionId !== undefined &&
      planningCardByDefinitionId(
        card.definitionId,
      )?.engine.damagePreventionSources?.some(
        (source) =>
          source.visibility === "public" && source.damageTypes.includes("meat"),
      ),
  );
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `tag-threshold-damage:${action.source}`,
  };
  const pressure =
    damage > opponent.handCount
      ? 220
      : 125 + (75 * damage) / opponent.handCount;
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "speculative",
    visibleTerminalProjection: false,
    priorityClass: hits * 2 >= faces && !protection ? "P4" : "P5",
    value: Math.round((pressure * hits) / faces),
    evidenceCode: `corp_tag_threshold_damage:${hits}/${faces}`,
  };
}
