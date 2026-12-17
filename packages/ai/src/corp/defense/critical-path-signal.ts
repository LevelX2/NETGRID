import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { corpRedirectServerExposure } from "./server-exposure";

export const CRITICAL_PATH_SEARCH = "corp.paid_rd_maintenance_search";

export function criticalPathCurrentChoice(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  const source = view.own.scoreArea.find(
    (c) =>
      c.known &&
      c.instanceId === choice?.sourceCardInstanceId &&
      c.definitionId === choice.sourceCardDefinitionId,
  );
  if (
    !choice ||
    choice.source !== CRITICAL_PATH_SEARCH ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    input.side !== "corp" ||
    !source?.definitionId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    planningCardByDefinitionId(source.definitionId)?.engine.scoredAgenda
      ?.kind !== "paid_rd_search_with_persistent_hand_size_cost"
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Expected current exact scored-agenda private R&D search.",
    );
  return { choice, source };
}

function exposedAgendaFort(input: AiDecisionInput) {
  return input.playerView.servers
    .filter(
      (s) =>
        s.ice.length === 0 &&
        s.root.some((c) => c.known && c.type === "agenda"),
    )
    .sort(
      (a, b) =>
        corpRedirectServerExposure(input, b.id, undefined) -
          corpRedirectServerExposure(input, a.id, undefined) ||
        a.id.localeCompare(b.id),
    )[0];
}

/** No look ahead into R&D: activation values the public need for a defense
 * discovery and the actual costs. Only the subsequent private search scores
 * individual RD candidates. */
export function corpCriticalPathPreparationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    candidate.semanticActionType !== "card_ability.trigger"
  )
    return undefined;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const p = action?.payload,
    sourceId = candidate.sourceDefinitionId;
  if (
    !action ||
    action.expiresAtStateVersion !== view.stateVersion ||
    !sourceId ||
    planningCardByDefinitionId(sourceId)?.engine.scoredAgenda?.kind !==
      "paid_rd_search_with_persistent_hand_size_cost" ||
    !view.own.scoreArea.some(
      (c) =>
        c.known &&
        c.instanceId === action.source &&
        c.definitionId === sourceId,
    ) ||
    p?.criticalPathSourceDefinitionId !== sourceId ||
    p.criticalPathHandLimitBefore !== view.own.maxHandSize ||
    p.criticalPathAvailableAgendaPoints !== view.own.agendaPoints ||
    p.criticalPathAgendaPointCost !== 1 ||
    p.criticalPathHandSizeCost !== 1 ||
    (p.criticalPathMode !== "click" && p.criticalPathMode !== "credits")
  )
    return undefined;
  if (
    view.own.agendaPoints < 2 ||
    view.own.maxHandSize < 3 ||
    view.own.stackOrRdCount < 8 ||
    view.own.gripOrHq.length < 3 ||
    view.own.gripOrHq.some((c) => c.type === "ice" || c.type === "agenda")
  )
    return undefined;
  const fort = exposedAgendaFort(input);
  const isClick = p.criticalPathMode === "click";
  const cost = action.costs[0]?.credits;
  if (
    !fort ||
    typeof cost !== "number" ||
    (isClick ? cost !== 2 : cost !== 6) ||
    view.own.credits - cost < 2 ||
    (!isClick && view.own.clicks > 0)
  )
    return undefined;
  return {
    kind: "generic",
    phase: "prepare_critical_path",
    defenseId: `critical-path:${action.actionId}`,
    serverId: fort.id,
    sourceDefinitionIds: [sourceId],
    actionIds: [action.actionId],
    value: isClick ? 19 : 16,
    urgent: true,
    evidenceCode: isClick
      ? "corp_critical_path_click_for_exposed_agenda_defense"
      : "corp_critical_path_credits_without_available_click",
  };
}

export function corpCriticalPathChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const view = input.playerView,
    choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== CRITICAL_PATH_SEARCH)
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    return [];
  const { source } = criticalPathCurrentChoice(input, action);
  const urgent =
    Boolean(exposedAgendaFort(input)) ||
    Boolean(view.run && view.run.attackedServerId === "rd");
  const targets = choice.options
    .flatMap((option) => {
      const id = option.metadata?.targetDefinitionId;
      if (
        option.selectable === false ||
        typeof option.value !== "string" ||
        option.id !== `card_${option.value}` ||
        id === undefined
      )
        return [];
      const card = planningCardByDefinitionId(id);
      if (!card || card.side !== "corp") return [];
      let value = 0;
      if (card.cardType === "ice") {
        const printed = card.engine.printedSubroutines ?? [];
        const endRun = printed.some((s) => s.kind === "end_the_run");
        const rez = card.engine.characteristics.numeric.rezCost ?? 99;
        value =
          (urgent ? 32 : 19) +
          (endRun ? 13 : 0) -
          rez * 3 +
          (rez <= view.own.credits ? 3 : -10);
      } else if (card.cardType === "operation") {
        const price = card.engine.characteristics.playCost;
        value = 12 - (price?.kind === "fixed" ? price.credits : 5);
      } else if (card.cardType === "asset" || card.cardType === "upgrade")
        value = 7;
      else if (card.cardType === "agenda") value = urgent ? -10 : -1;
      return [{ option, value }];
    })
    .sort(
      (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
    );
  const selected = targets[0];
  if (!selected) return [];
  return [
    {
      kind: "generic",
      phase: "resolve_critical_path",
      defenseId: `resolve-critical-path:${choice.choiceId}`,
      serverId: exposedAgendaFort(input)?.id ?? "hq",
      sourceDefinitionIds: [source.definitionId!],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: "corp_critical_path_chooses_from_actual_private_options",
      choiceResolution: {
        kind: "corp_paid_rd_maintenance",
        choiceSource: CRITICAL_PATH_SEARCH,
        choiceId: choice.choiceId,
        sourceStateVersion: choice.stateVersion,
        sourceCardInstanceId: source.instanceId,
        sourceDefinitionId: source.definitionId!,
        selectedOptionId: selected.option.id,
      },
    },
  ];
}
