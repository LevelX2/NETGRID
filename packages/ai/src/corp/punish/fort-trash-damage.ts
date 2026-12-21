import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

export const FORT_TRASH_DAMAGE_SOURCE = "corp.fort_trash_damage";

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== FORT_TRASH_DAMAGE_SOURCE)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const targetFort = input.playerView.run?.attackedServerId;
  const sourceCard = input.playerView.servers
    .find((s) => s.id === targetFort)
    ?.root.find((c) => c.instanceId === choice.sourceCardInstanceId);
  const sourceDefinitionId = choice.sourceCardDefinitionId;
  const rule =
    sourceDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(sourceDefinitionId)?.engine.lifecycle
          ?.on_first_other_corp_fort_card_trashed_during_run;
  const pay = choice.options.find((o) => o.id === "pay_damage");
  if (
    !action ||
    !rule ||
    !sourceCard?.known ||
    !sourceCard.rezzed ||
    sourceCard.definitionId !== sourceDefinitionId ||
    !targetFort ||
    !choice.sourceCardInstanceId ||
    sourceDefinitionId === undefined ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !pay ||
    pay.value !== "pay_damage" ||
    pay.selectable === false ||
    pay.metadata?.creditCost !== rule.creditCost ||
    pay.metadata.amount !== rule.netDamage ||
    !choice.options.some(
      (o) =>
        o.id === "decline" && o.value === "decline" && o.selectable !== false,
    )
  )
    throw Error("fort_trash_damage_engine_binding_invalid");
  return {
    action,
    choice,
    sourceCardInstanceId: choice.sourceCardInstanceId,
    sourceDefinitionId,
    rule,
  };
}

/** Punish weighs an exact paid damage opportunity against retaining liquid credits. */
export function fortTrashDamageSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpPunishCampaignSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("fort_trash_damage_choice_semantics_missing");
  const lethalWithoutPrevention =
    input.playerView.opponent.handCount < f.rule.netDamage;
  const liquid = input.playerView.own.credits;
  const accept =
    liquid >= f.rule.creditCost &&
    (lethalWithoutPrevention || liquid - f.rule.creditCost >= 2);
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `fort-trash-damage:${f.sourceCardInstanceId}`,
  };
  return [
    {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "damage",
      sourceDefinitionIds: [f.sourceDefinitionId],
      actionIds: [f.action.actionId],
      initiatingSemanticActionType: "choice.resolve",
      feasible: true,
      guarantee: "speculative",
      visibleTerminalProjection: false,
      priorityClass: "P5",
      value: 1000,
      evidenceCode: !accept
        ? "fort_trash_damage_keep_liquidity"
        : lethalWithoutPrevention
          ? "fort_trash_damage_terminal_pressure"
          : "fort_trash_damage_affordable",
      fortTrashDamageChoice: {
        actionId: f.action.actionId,
        choiceId: f.choice.choiceId,
        stateVersion: input.playerView.stateVersion,
        sourceCardInstanceId: f.sourceCardInstanceId,
        sourceDefinitionId: f.sourceDefinitionId,
        selectedOptionId: accept ? "pay_damage" : "decline",
        optionsFingerprint: JSON.stringify(f.choice.options),
      },
    },
  ];
}

export function selectedFortTrashDamage(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.punish_campaign" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  const b = current?.signal.fortTrashDamageChoice;
  if (
    !f ||
    current?.kind !== "punish_campaign" ||
    !b ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    b.stateVersion !== input.playerView.stateVersion ||
    b.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    b.choiceId !== f.choice.choiceId ||
    b.sourceCardInstanceId !== f.sourceCardInstanceId ||
    b.sourceDefinitionId !== f.sourceDefinitionId ||
    b.optionsFingerprint !== JSON.stringify(f.choice.options) ||
    !current.signal.actionIds?.includes(action.actionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current trash retaliation to the Punish executor.",
    );
  return [b.selectedOptionId];
}
