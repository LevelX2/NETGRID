import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerPublicZoneDisruptionSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const mode = action.payload?.runnerPublicZoneMode;
  if (mode !== "trash_resource" && mode !== "remove_heap" && mode !== "look_grip") return;
  const sourceId = candidate.sourceDefinitionId;
  if (
    sourceId === undefined ||
    input.side !== "corp" ||
    action.type !== "play_operation" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const card = planningCardByDefinitionId(sourceId);
  const rule = card?.engine.corpUtility;
  if (
    (rule?.kind !== "trash_unique_resource_or_remove_heap_then_bad_publicity" &&
      rule?.kind !== "trash_open_runner_resource_or_look_grip") ||
    action.payload?.corpUtilityAbility !== rule.kind ||
    !input.playerView.own.gripOrHq.some(
      (c) =>
        c.known &&
        c.instanceId === action.source &&
        c.definitionId === sourceId,
    )
  )
    return;
  const view = input.playerView.opponent;
  const badPublicity =
    rule.kind === "trash_unique_resource_or_remove_heap_then_bad_publicity" ? rule.badPublicity : 0;
  if (mode === "look_grip") {
    if (rule.kind !== "trash_open_runner_resource_or_look_grip" ||
      action.payload?.targetCardId !== undefined || view.handCount === 0)
      return;
    const identity = {
      ownerModuleId: "corp.punish_campaign" as const,
      objectiveKey: "runner-grip-information",
    };
    return {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "damage",
      sourceDefinitionIds: [sourceId],
      actionIds: [candidate.actionId],
      initiatingSemanticActionType: candidate.semanticActionType,
      feasible: true,
      guarantee: "visible_state_forced",
      visibleTerminalProjection: false,
      priorityClass: "P4",
      value: 45 + Math.min(view.handCount, 5) * 11 - (candidate.costProfile.creditCost ?? 0) * 10,
      evidenceCode: "corp_private_grip_look",
    };
  }
  if (action.payload?.runnerPublicZoneBadPublicityQuote !== badPublicity ||
    (rule.kind === "trash_open_runner_resource_or_look_grip" && mode !== "trash_resource")) return;
  const target = (
    mode === "trash_resource" ? view.rig : view.discardCards
  )?.find(
    (c) =>
      c.known &&
      c.instanceId === action.payload?.targetCardId &&
      c.definitionId === action.payload?.runnerPublicZoneTargetDefinitionId,
  );
  if (
    !target ||
    target.definitionId === undefined ||
    (mode === "trash_resource" && target.type !== "resource")
  )
    return;
  const targetProfile = planningCardByDefinitionId(target.definitionId);
  if (rule.kind === "trash_open_runner_resource_or_look_grip" &&
      !rule.resourceSubtypes.some((subtype) =>
        targetProfile?.engine.characteristics.subtypes.includes(subtype)))
    return;
  // Do not exchange an action, credits and bad publicity for an ordinary discarded card.
  const recursionVisible =
    mode === "remove_heap" &&
    view.rig?.some(
      (c) =>
        c.known &&
        c.definitionId !== undefined &&
        planningCardByDefinitionId(c.definitionId)?.engine.abilities?.some(
          (a) =>
            a.effects?.some((e) => e.kind === "install_faceup_heap_program"),
        ),
    );
  if (
    mode === "remove_heap" &&
    (!recursionVisible || target.type !== "program")
  )
    return;
  const installedValue = Object.values(target.counters ?? {}).reduce(
    (n, c) => n + Math.max(0, c),
    0,
  );
  const ongoing =
    targetProfile?.engine.runnerUtilityLongtail !== undefined ||
    targetProfile?.engine.abilities?.length;
  const value =
    (mode === "trash_resource"
      ? 180 + Math.min(140, installedValue * 14) + (ongoing ? 50 : 0)
      : 120) -
    (candidate.costProfile.creditCost ?? 0) * 10 -
    badPublicity * 25;
  if (value <= 0) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `public-zone-pressure:${mode}:${target.instanceId}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [sourceId],
    actionIds: [candidate.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee:
      mode === "trash_resource"
        ? "robust_but_reactive"
        : "visible_state_forced",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value,
    evidenceCode: `corp_public_zone_disruption:${mode}`,
  };
}
