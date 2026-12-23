import { isChoiceSourceOf } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { CorpPunishCampaignSignal } from "./punish-types";

function publicProgram(
  input: AiDecisionInput,
  target: unknown,
): VisibleCard | undefined {
  return (input.playerView.opponent.rig ?? []).find(
    (card) =>
      card.instanceId === target &&
      card.known &&
      card.faceup &&
      card.controller === "runner",
  );
}
export function programDenialValue(card: VisibleCard) {
  const definition =
    card.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId);
  const returnsItself = definition?.engine.icebreakerAbilities?.some(
    (ability) =>
      ability.kind === "break_subroutine" &&
      ability.onSuccessfulBreak?.some(
        (effect) => effect.kind === "return_source_to_grip",
      ),
  );
  return (
    Math.max(0, card.installCost ?? 0) +
    (card.subtypes?.includes("icebreaker") && !returnsItself ? 4 : 0)
  );
}

export function selectProgramInstallMarkerChoice(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const choice = input.playerView.pendingChoice;
  if (choice?.source !== "corp.program_install_software_marker") return;
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Program marker response requires the exact current public target.",
    );
  };
  if (
    input.side !== "corp" ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId
  )
    return fail();
  const pass = choice.options.find(
    (row) => row.id === "pass" && row.selectable !== false,
  );
  const mark = choice.options.find(
    (row) => row.id === "mark" && row.selectable !== false,
  );
  if (!pass || !mark) return fail();
  const target = publicProgram(input, mark.value);
  const definitionId = choice.sourceCardDefinitionId;
  const rule =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId)?.engine
          .corpProgramInstallMarker;
  if (
    !rule ||
    !target ||
    target.definitionId !== mark.metadata?.targetDefinitionId ||
    mark.metadata?.creditCost !== rule.markCredits
  )
    return fail();
  const tagged = input.playerView.opponent.tags > 0;
  return [
    tagged &&
    (target.counters?.software ?? 0) === 0 &&
    input.playerView.own.credits >= rule.markCredits + rule.trashCost.credits &&
    programDenialValue(target) >= rule.markCredits + rule.trashCost.credits
      ? mark.id
      : pass.id,
  ];
}

export function markedProgramTrashSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const sourceDefinitionId = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    action.type !== "trigger_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    sourceDefinitionId === undefined ||
    action.payload?.corpAbility !== "trash_software_marked_program" ||
    !planningCardByDefinitionId(sourceDefinitionId)?.engine
      .corpProgramInstallMarker
  )
    return;
  const target = publicProgram(input, action.payload.targetCardId);
  if (
    !target ||
    target.definitionId !== action.payload.targetCardDefinitionId ||
    (target.counters?.software ?? 0) < 1
  )
    return;
  const value = programDenialValue(target);
  if (value < 3) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `marked-program:${target.instanceId}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [sourceDefinitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: "P3",
    value: 260 + 40 * value,
    evidenceCode: "corp_punish_exact_software_marked_program",
  };
}

export function selectMurphyMarkerTarget(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const choice = input.playerView.pendingChoice;
  if (!isChoiceSourceOf(choice?.source, "murphy.access_mark")) return;
  if (
    input.side !== "corp" ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Murphy needs one exact program choice.",
    );
  const ranked = choice.options
    .flatMap((option) => {
      const target = publicProgram(input, option.value);
      return !target || option.selectable === false
        ? []
        : [
            {
              id: option.id,
              value:
                programDenialValue(target) /
                (1 + (target.counters?.murphy ?? 0)),
            },
          ];
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  if (!ranked[0])
    throw unresolvedChoiceFailure(input, action, "Murphy has no live visible program option.");
  return [ranked[0].id];
}
