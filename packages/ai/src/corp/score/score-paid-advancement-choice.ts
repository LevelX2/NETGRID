import {
  parseCanonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { corpResidentScoreProjectIdentities } from "./corp-score-defense-continuity";
import { corpScoreProjectId } from "./score-project-signals";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";

export type PaidAdvancementChoiceBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  originActionId: string;
  sourceCardId: string;
  selectedOptionId: string;
};

/** A cost cleanup may intervene before this already paid placement. Its current
 * Engine window is a score-owner decision even without an adjacent AI action. */
export function isPaidLocalAdvancementChoice(input: AiDecisionInput): boolean {
  const c = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    c?.continuation?.family !== "corp_advancement_counter" ||
    c.continuation.mode !== "place" ||
    c.continuation.sourceCapabilityId === undefined ||
    c.sourceCardDefinitionId === undefined
  )
    return false;
  const binding = parseCanonicalCapabilityId(c.continuation.sourceCapabilityId);
  if (binding.cardDefinitionId !== c.sourceCardDefinitionId)
    throw Error("corp_paid_advancement_source_capability_mismatch");
  const ability = planningCardByDefinitionId(
    c.sourceCardDefinitionId,
  )?.engine.abilities?.find((a) => a.capabilityKey === binding.capabilityKey);
  return (
    ability?.kind === "activated" &&
    ability.costs.some((cost) => cost.kind === "trash_installed_card") &&
    ability.effects.some(
      (effect) =>
        effect.kind === "distribute_advancement_counters" &&
        effect.distribution === "single_target",
    )
  );
}

export function scorePaidAdvancementChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous?: ResidentPlanPortfolio,
): CorpScoreProjectSignal[] {
  if (!isPaidLocalAdvancementChoice(input)) return [];
  const choice = input.playerView.pendingChoice!;
  const action = exactCurrentChoiceAction(input, choice);
  const continuation = choice.continuation;
  if (
    !action ||
    !choice.sourceCardInstanceId ||
    continuation?.family !== "corp_advancement_counter" ||
    !continuation.originActionId ||
    continuation.createdAtStateVersion !== input.playerView.stateVersion ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_paid_advancement_choice_binding_invalid");
  const prior = previous?.instances.find(
    (i) =>
      i.instanceId === previous.executorInstanceId &&
      i.moduleId === "corp.score_agenda",
  );
  const priorState = prior?.moduleState as
    | {
        choiceContinuation?: {
          selectedActionId?: string;
          targetCardId?: string;
        };
      }
    | undefined;
  const priorTarget =
    priorState?.choiceContinuation?.selectedActionId ===
    continuation.originActionId
      ? priorState.choiceContinuation.targetCardId
      : undefined;
  const alternatives = choice.options
    .flatMap((option) => {
      if (option.selectable === false || typeof option.value !== "string")
        return [];
      const match = /^([^:|]+):([1-9][0-9]*)$/.exec(option.value);
      if (!match) throw Error("corp_paid_single_target_placement_invalid");
      const [, id, count] = match;
      const server = input.playerView.servers.find((s) =>
        s.root.some((c) => c.instanceId === id),
      );
      const card = server?.root.find((c) => c.instanceId === id);
      if (!card?.known || !server || card.type !== "agenda") return [];
      if (
        card.definitionId === undefined ||
        !Number.isSafeInteger(card.advancementCounters) ||
        !Number.isSafeInteger(card.advancementRequirement) ||
        card.agendaPoints === undefined
      )
        throw Error("corp_paid_advancement_target_facts_missing");
      const missing = Math.max(
        0,
        card.advancementRequirement! - card.advancementCounters!,
      );
      const amount = Number(count);
      const closes = missing > 0 && amount >= missing;
      const terminal =
        closes &&
        input.playerView.own.agendaPoints + card.agendaPoints >=
          input.playerView.agendaPointsToWin;
      // Costs are sunk. Preserve the chosen score target when still legal; else
      // prefer a terminal/ready agenda, then useful progress per remaining marker.
      const value =
        (id === priorTarget ? 100000 : 0) +
        (terminal ? 10000 : 0) +
        (closes ? 1000 + card.agendaPoints * 10 : 0) +
        Math.min(amount, missing) / Math.max(1, missing);
      return [{ option, card, server, closes, terminal, value }];
    })
    .sort(
      (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
    );
  const selected = alternatives[0];
  if (!selected) return [];
  const { card, server, option, closes, terminal } = selected;
  return [
    {
      projectId: corpScoreProjectId(
        card.instanceId,
        server.id,
        undefined,
        corpResidentScoreProjectIdentities(previous, input),
      ),
      agendaDefinitionId: card.definitionId!,
      agendaInstanceId: card.instanceId,
      agendaPoints: card.agendaPoints!,
      serverId: server.id,
      actionIds: [action.actionId],
      routeSemanticActionTypes: ["choice.resolve"],
      phase: "convert_agenda",
      sameTurnCloseout: input.playerView.activeSide === "corp" && closes,
      terminalScore: input.playerView.activeSide === "corp" && terminal,
      deadlinePressure: true,
      feasible: true,
      evidenceCode: "corp_current_prepaid_advancement_target",
      paidAdvancementChoice: {
        actionId: action.actionId,
        choiceId: choice.choiceId,
        stateVersion: input.playerView.stateVersion,
        originActionId: continuation.originActionId,
        sourceCardId: choice.sourceCardInstanceId,
        selectedOptionId: option.id,
      },
    },
  ];
}

export function selectedPaidAdvancementOption(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string | undefined {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.score_agenda",
  );
  const state = executor?.moduleState as
    | { signal?: { paidAdvancementChoice?: PaidAdvancementChoiceBinding } }
    | undefined;
  const binding = state?.signal?.paidAdvancementChoice;
  if (!binding) return;
  const choice = input.playerView.pendingChoice;
  if (
    !choice ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId ||
    binding.choiceId !== choice.choiceId ||
    binding.originActionId !== choice.continuation?.originActionId ||
    binding.sourceCardId !== choice.sourceCardInstanceId ||
    !choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw Error("corp_paid_advancement_selected_binding_invalid");
  return binding.selectedOptionId;
}
