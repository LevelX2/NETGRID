import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

const SOURCE = "runner_start.install_overload";

/** Repair restores a future offer. Only today's real, funded install
 * opportunities establish demand. No future target or free click is booked. */
export function startInstallRepairDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const v = input.playerView;
  if (
    input.side !== "runner" ||
    v.run ||
    v.timingPoint !== "runner_action.main"
  )
    return [];
  return candidates.flatMap((candidate): RunnerDevelopmentSignal[] => {
    if (candidate.semanticActionType !== "card_state.repair") return [];
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (action?.type !== "repair_card") return [];
    const card = v.own.rig?.find((c) => c.instanceId === action.source);
    if (
      !card?.definitionId ||
      !card.known ||
      !card.maintenance ||
      card.owner !== "runner" ||
      card.controller !== "runner" ||
      planningCardByDefinitionId(card.definitionId)?.engine.uniqueDirectLongtail
        ?.kind !== "runner_start_grip_install_then_overload"
    )
      return [];
    const { creditCost, clickCost } = candidate.costProfile;
    if (
      action.expiresAtStateVersion !== v.stateVersion ||
      action.payload?.cardId !== card.instanceId ||
      !isFiniteNonNegativeInteger(creditCost) ||
      !isFiniteNonNegativeInteger(clickCost)
    )
      throw Error("start_install_repair_binding_invalid");
    const available = v.own.credits - creditCost;
    const demand = v.own.gripOrHq.some(
      (target) =>
        (target.type === "program" || target.type === "hardware") &&
        input.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.source === target.instanceId &&
            a.expiresAtStateVersion === v.stateVersion &&
            actionCreditCost(a) <= available,
        ),
    );
    return [
      {
        developmentId: "start_install_repair:" + card.instanceId,
        definitionId: card.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "restore_start_install",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_state.repair"],
        actionIds: [action.actionId],
        priorityClass: demand ? "P5" : "P6",
        value: (demand ? 45 : 0) - 10 * (creditCost + clickCost),
        evidenceCode: demand
          ? "start_install_repair_with_funded_target"
          : "start_install_repair_without_demand",
      },
    ];
  });
}
function bound(input: AiDecisionInput) {
  const view = input.playerView,
    choice = view.pendingChoice;
  if (input.side !== "runner" || choice?.source !== SOURCE) return;
  const action = exactCurrentChoiceAction(input, choice);
  const card = view.own.rig?.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const engine =
    card?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId)?.engine;
  if (
    !action ||
    !card?.known ||
    card.maintenance ||
    card.rezzed === false ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    engine?.uniqueDirectLongtail?.kind !==
      "runner_start_grip_install_then_overload" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !["overload", "decline"].every((id) =>
      choice.options.some((o) => o.id === id && o.value === id),
    )
  )
    throw Error("start_install_overload_choice_engine_binding_invalid");
  return {
    action,
    choice,
    card,
    repairCredits: engine.maintenance!.repair.credits,
  };
}

export function startInstallOverloadDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const q = bound(input);
  if (!q) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === q.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("start_install_overload_semantics_missing");
  const side = input.playerView;
  // At match point the present click takes precedence. Otherwise, preserve the
  // next free install unless this hand can use the extra click and fund repair.
  const selectedOptionId =
    side.own.agendaPoints >= 5 ||
    (side.own.gripOrHq.length >= 4 && side.own.credits >= q.repairCredits + 2)
      ? "overload"
      : "decline";
  return [
    {
      developmentId: `start-install-overload:${q.choice.choiceId}`,
      targetKind: "capability",
      definitionId: q.card.definitionId!,
      phase: "execute",
      purposeCode: "resolve_current_start_install_overload",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [q.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode:
        "start_install_overload_trades_next_install_for_current_action",
      startInstallOverloadChoice: {
        choiceId: q.choice.choiceId,
        actionId: q.action.actionId,
        stateVersion: side.stateVersion,
        sourceCardId: q.card.instanceId,
        selectedOptionId,
      },
    },
  ];
}

export function selectedStartInstallOverload(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const q = bound(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const b = current?.signal?.startInstallOverloadChoice;
  if (
    !q ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    b?.stateVersion !== input.playerView.stateVersion ||
    b.actionId !== action.actionId ||
    action.actionId !== q.action.actionId ||
    b.choiceId !== q.choice.choiceId ||
    b.sourceCardId !== q.card.instanceId ||
    !q.choice.options.some((o) => o.id === b.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the start-of-turn continuation to the current Development plan and source.",
    );
  return [b.selectedOptionId];
}
