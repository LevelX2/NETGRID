import {
  isChoiceSourceOf,
  readCompleteChoiceBindings,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";

function currentPackets(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const view = input.playerView;
  const run = view.run;
  const binding = readCompleteChoiceBindings(
    choice.source,
    "corp_run_start.marker_order",
  );
  if (
    input.side !== "corp" ||
    !run ||
    !binding ||
    run.runId !== binding.runId ||
    run.phase !== "approach_ice" ||
    choice.visibility !== "public" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.choiceId !== `corp_marker_order_${run.runId}_${view.stateVersion}` ||
    choice.options.length < 2 ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the marker order to this run and current offer.",
    );
  const packets = choice.options.map((option) => {
    const { sourceDefinitionId, amount, optionKind, secondaryAmount } =
      option.metadata ?? {};
    const rule =
      sourceDefinitionId &&
      planningCardByDefinitionId(
        sourceDefinitionId,
      )?.engine.runnerCounterEffects?.find(
        (effect) => effect.counterType === option.value,
      )?.runStart;
    if (
      !sourceDefinitionId ||
      !rule ||
      option.selectable === false ||
      option.id !== `marker_${option.value}` ||
      amount !== rule.amountPerCounter ||
      optionKind !== (rule.damageType === "brain" ? "core" : "net") ||
      !Number.isSafeInteger(secondaryAmount) ||
      secondaryAmount! < 1
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Require a complete public run-start packet.",
      );
    return {
      id: option.id,
      sourceDefinitionId,
      amount,
      core: optionKind === "core",
      remaining: secondaryAmount,
    };
  });
  return {
    run,
    packets,
    offer: JSON.stringify([view.opponent.handCount, packets]),
  };
}

export function markerOrderSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(choice?.source, "corp_run_start.marker_order")
  )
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
  const { run, packets, offer } = currentPackets(input, action, choice);
  // Pressure before the first-damage draw. A response can still change any packet.
  const hand = input.playerView.opponent.handCount;
  const selected = packets.sort(
    (a, b) =>
      Number(b.amount > hand) - Number(a.amount > hand) ||
      Number(b.core) - Number(a.core) ||
      b.amount - a.amount ||
      a.sourceDefinitionId - b.sourceDefinitionId,
  )[0]!;
  return [
    {
      kind: "generic",
      defenseId: `marker-order:${choice.choiceId}`,
      serverId: run.attackedServerId,
      phase: "resolve_marker_order",
      sourceDefinitionIds: [selected.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode:
        selected.amount > hand
          ? "corp_marker_exceeds_grip"
          : "corp_marker_damage_priority",
      choiceResolution: {
        kind: "marker_order",
        runId: run.runId!,
        choiceId: choice.choiceId,
        sourceStateVersion: choice.stateVersion,
        offer,
        selectedOptionId: selected.id,
      },
    },
  ];
}

export function boundMarkerOrder(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const { run, packets, offer } = currentPackets(input, action, choice);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor" &&
      i.moduleId === "corp.defend_servers",
  );
  const state = executor?.moduleState as
    | { kind: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals =
    state?.kind === "defense"
      ? state.signals?.filter(
          (s) =>
            s.kind === "generic" &&
            s.phase === "resolve_marker_order" &&
            s.actionIds?.length === 1 &&
            s.actionIds[0] === action.actionId &&
            s.serverId === run.attackedServerId,
        )
      : undefined;
  const signal = signals?.length === 1 ? signals[0] : undefined;
  const bound = signal?.choiceResolution;
  if (
    portfolio?.stateVersion !== choice.stateVersion ||
    bound?.kind !== "marker_order" ||
    bound.choiceId !== choice.choiceId ||
    bound.sourceStateVersion !== choice.stateVersion ||
    bound.runId !== run.runId ||
    bound.offer !== offer ||
    !packets.some(
      (p) =>
        p.id === bound.selectedOptionId &&
        p.sourceDefinitionId === signal!.sourceDefinitionIds[0],
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the current Defense marker order.",
    );
  return [bound.selectedOptionId];
}
