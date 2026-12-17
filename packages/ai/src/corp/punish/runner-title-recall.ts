import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerTitleRecallSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const p = action.payload;
  const source = candidate.sourceDefinitionId;
  if (input.side !== "corp" || p?.runnerTitleRecall !== true ||
      source === undefined || action.type !== "play_operation" ||
      !actionMatchesCurrentDecision(input, action) ||
      candidate.sourceCardInstanceId !== action.source) return;

  const rule = planningCardByDefinitionId(source)?.engine.corpUtility;
  if (rule?.kind !== "return_installed_runner_title_copies" ||
      input.playerView.opponent.tags < rule.minimumRunnerTags ||
      typeof p.runnerTitleRecallRuns !== "number" ||
      !Number.isSafeInteger(p.runnerTitleRecallRuns) ||
      p.runnerTitleRecallRuns < rule.minimumLifetimeRuns ||
      typeof p.runnerTitleRecallCopyCount !== "number" ||
      !Number.isSafeInteger(p.runnerTitleRecallCopyCount) ||
      p.runnerTitleRecallCopyCount <= 1 ||
      p.runnerTitleRecallCredits !== p.runnerTitleRecallCopyCount * rule.creditPerCopy) return;

  const rig = input.playerView.opponent.rig ?? [];
  const target = rig.find((c) => c.known && c.faceup !== false &&
    c.definitionId === p.runnerTitleRecallTargetDefinitionId);
  if (!target?.title || (target.type !== "program" && target.type !== "hardware")) return;
  const title = target.title.normalize("NFC").toLowerCase();
  const copies = rig.filter((c) => c.known && c.faceup !== false &&
    c.type === target.type && c.title?.normalize("NFC").toLowerCase() === title);
  if (copies.length !== p.runnerTitleRecallCopyCount) return;

  const credits = candidate.costProfile.creditCost;
  if (credits === undefined) return;
  // Value reinstall actions and printed outlay, with a specific bonus for removing
  // public breaker coverage, rather than treating a bounce as permanent trash.
  const disruption = copies.reduce((value, copy) =>
    value + 35 + (copy.installCost ?? 0) * 7 +
      (copy.subtypes?.includes("icebreaker") ? 34 : 0), 0);
  const reserves = input.playerView.own.credits - credits;
  const value = disruption - credits * 8 - (reserves < 2 ? 42 : 0);
  if (value <= 0) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `return-runner-title:${action.source}:${target.definitionId}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [source],
    actionIds: [candidate.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "visible_state_forced",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value,
    evidenceCode: "corp_title_recall_visible_reinstall_cost",
  };
}
