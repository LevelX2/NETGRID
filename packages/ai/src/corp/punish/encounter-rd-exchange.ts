import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function encounterRdExchangeSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
  defenseNeeds: readonly CorpDefenseSignal[],
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    definitionId === undefined ||
    action.type !== "rez_ice" ||
    !actionMatchesCurrentDecision(input, action) ||
    !planningCardByDefinitionId(definitionId)?.engine.corpEncounterRdExchange
  )
    return;
  const run = view.run;
  const server = view.servers.find((s) => s.id === run?.attackedServerId);
  if (
    !server?.ice.some((c) => c.known && c.instanceId === action.source) ||
    view.own.credits < 5
  )
    return;
  // This card-specific payoff cannot reopen an exact rez rejected by Defense
  // on reserve grounds. Missing exact evidence is not itself a rejection.
  if (
    defenseNeeds.some(
      (need) =>
        need.kind === "generic" &&
        need.phase === "rez_response" &&
        need.serverId === server.id &&
        need.actionIds?.includes(action.actionId) &&
        need.rezWindowVerdict === "nonproductive" &&
        need.rezReserveAssessment?.preservesReserve === false,
    )
  )
    return;
  const knownAgenda = server.root.some((c) => c.known && c.type === "agenda");
  const runnerKiller = view.opponent.rig?.some(
    (c) => c.known && c.type === "program" && c.subtypes?.includes("killer"),
  );
  if (!knownAgenda && (runnerKiller || server.ice.length > 1)) return;
  // Value only the visible gate and public fort. The R&D top is not read or assumed to be ICE.
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `encounter-rd-exchange:${action.source}:${server.id}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "prepare",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: knownAgenda ? "P3" : "P4",
    value: 295 + Number(knownAgenda) * 190 - Number(!!runnerKiller) * 70,
    evidenceCode: "corp_arena_rez_defends_public_fort_without_rd_top_knowledge",
  };
}
