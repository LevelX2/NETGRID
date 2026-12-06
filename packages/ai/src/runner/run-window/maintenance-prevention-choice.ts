import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import type { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

import {
  isPaidTrashPreventionChoice,
  paidTrashPreventionFacts,
} from "./trash-prevention-facts";

export function isMaintenancePreventionChoice(input: AiDecisionInput) {
  if (isPaidTrashPreventionChoice(input)) return true;
  const c = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    !c ||
    (c.source === "v120.event_modification.avoid" &&
      (!input.playerView.run || input.playerView.activeSide !== "runner")) ||
    ![
      "v120.event_modification.prevent",
      "v120.event_modification.avoid",
    ].includes(c.source)
  )
    return false;
  return (input.playerView.own.rig ?? []).some((card) => {
    if (!card.known || !card.definitionId) return false;
    const e = planningCardByDefinitionId(card.definitionId)?.engine;
    return (
      (e?.damagePreventionSources?.some(
        (s) =>
          s.additionalCost?.kind === "enter_maintenance" &&
          (s.activeOnlyDuring !== "own_run" ||
            (!!input.playerView.run &&
              input.playerView.activeSide === "runner")),
      ) ||
        e?.tagPreventionSources?.some((s) => s.onAvoid !== undefined)) &&
      c.options.some((o) =>
        o.id.includes(
          `_${card.instanceId.replace(/[^a-zA-Z0-9_.-]+/g, "_").slice(0, 80)}_`,
        ),
      )
    );
  });
}
function facts(input: AiDecisionInput) {
  const trash = paidTrashPreventionFacts(input);
  if (trash) return trash;
  const choice = input.playerView.pendingChoice!;
  const action = exactCurrentChoiceAction(input, choice);
  if (!isMaintenancePreventionChoice(input)) return;
  if (!action)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      owner: "window_resolution",
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: input.legalActions
        .filter((a) => a.type === "resolve_choice")
        .map((a) => a.actionId),
      removalCondition:
        "Restore the exact current prevention Choice and Engine action requirement before binding its owning plan.",
    });
  const fail = () => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind current paid prevention to the exact operational source, canonical mode, amount and complete state cost before choosing its owning route.",
    );
  };
  if (
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    return fail();
  const options = choice.options
    .filter(
      (o) =>
        o.selectable !== false &&
        o.metadata?.preventionSourceIndex !== undefined,
    )
    .map((option) => {
      const m = option.metadata!,
        card = input.playerView.own.rig?.find(
          (c) => c.instanceId === m.sourceCardInstanceId,
        ),
        index = m.preventionSourceIndex!;
      if (
        !card?.known ||
        !card.definitionId ||
        card.owner !== "runner" ||
        card.controller !== "runner" ||
        card.rezzed !== true ||
        card.maintenance ||
        !Number.isSafeInteger(index) ||
        index < 0 ||
        !Number.isSafeInteger(m.amount) ||
        m.amount! <= 0 ||
        !Number.isSafeInteger(m.creditCost) ||
        m.creditCost! < 0 ||
        m.creditCost! > input.playerView.own.credits
      )
        return fail();
      const engine = planningCardByDefinitionId(card.definitionId)!.engine;
      if (choice.source.endsWith(".prevent")) {
        const source = engine.damagePreventionSources?.[index];
        if (
          !source ||
          source.cost.kind !== "credit" ||
          (source.activeOnlyDuring === "own_run" &&
            (!input.playerView.run ||
              input.playerView.activeSide !== "runner")) ||
          source.cost.amount !== m.creditCost ||
          source.amount === "all" ||
          m.amount! > source.amount ||
          (source.additionalCost
            ? m.maintenanceSourceCardId !== card.instanceId ||
              source.additionalCost.amount !== 1
            : m.maintenanceSourceCardId !== undefined) ||
          m.tagAvoidanceDrawAmount !== undefined
        )
          return fail();
        return {
          option,
          card,
          index,
          credits: m.creditCost!,
          amount: m.amount!,
          entersMaintenance: !!source.additionalCost,
          drawAmount: 0,
          targetValue: 0,
          poolCreditCost: m.creditCost!,
        };
      }
      const source = engine.tagPreventionSources?.[index];
      if (
        !source?.onAvoid ||
        source.activeOnlyDuring !== "own_run" ||
        source.cost.kind !== "trash_source" ||
        m.creditCost !== 0 ||
        m.amount !== 1 ||
        m.maintenanceSourceCardId !== undefined ||
        m.tagAvoidanceDrawAmount !== source.onAvoid.amount
      )
        return fail();
      return {
        option,
        card,
        index,
        credits: 0,
        amount: 1,
        entersMaintenance: false,
        drawAmount: source.onAvoid.amount,
        targetValue: 0,
        poolCreditCost: 0,
      };
    });
  if (!options.length) return fail();
  return { action, choice, options };
}
export function currentMaintenancePreventionSelection(input: AiDecisionInput) {
  if (!isMaintenancePreventionChoice(input)) return;
  const q = facts(input)!;
  const selected = q.options
    .slice()
    .sort(
      (a, b) =>
        b.targetValue - a.targetValue ||
        b.amount - a.amount ||
        Number(a.entersMaintenance) - Number(b.entersMaintenance) ||
        b.drawAmount - a.drawAmount ||
        a.credits - b.credits ||
        a.option.id.localeCompare(b.option.id),
    )[0]!;
  return { ...q, selected };
}
export function maintenancePreventionRunWindow(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  activeRunRoot: ActiveRunnerRunRoot | undefined,
): RunnerRunWindowSignal | undefined {
  if (!input.playerView.run || input.playerView.activeSide !== "runner") return;
  const q = currentMaintenancePreventionSelection(input);
  if (!q) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === q.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      q.action,
      "Materialize the current optional prevention action in its existing Run owner.",
    );
  const selected = q.selected;
  const windowKey = isPaidTrashPreventionChoice(input)
    ? q.choice.source.startsWith("v120.event_modification.trash_targets:")
      ? q.choice.source.split(":")[1]
      : q.choice.choiceId.replace("v120_choice_", "")
    : q.choice.choiceId;
  const windowId = `maintenance-prevention:${windowKey}`,
    leaf = planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: windowId,
    });
  return {
    windowId,
    rootPlanInstanceId: activeRunRoot?.instanceId ?? leaf,
    leafPlanInstanceId: leaf,
    semanticActionTypes: ["choice.resolve"],
    purposeCode: "resolve_current_paid_prevention",
    evidenceCode: "runner_current_packet_prevention_bound_before_payload",
    actionAssessments: {
      [q.action.actionId]: {
        admissible: true,
        binding: "current_window",
        value: 1000,
        evidenceCodes: ["current_canonical_prevention_price"],
      },
    },
    maintenancePreventionChoice: {
      actionId: q.action.actionId,
      choiceId: q.choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      optionId: selected.option.id,
      sourceId: selected.card.instanceId,
      sourceIndex: selected.index,
      creditCost: selected.credits,
      poolCreditCost: selected.poolCreditCost,
      entersMaintenance: selected.entersMaintenance,
      drawAmount: selected.drawAmount,
    },
  };
}
/** Resume the already selected target; a payment window never reranks it. */
export function rebindMaintenancePreventionAfterPaymentSupport(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  portfolio: ResidentPlanPortfolio,
  pending: NonNullable<
    ResidentPlanPortfolio["pendingRunnerCostPenaltySupportOrigin"]
  >,
): void {
  if (!isPaidTrashPreventionChoice(input)) return;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === pending.executorInstanceId,
  );
  const state = executor?.moduleState as
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  const binding = state?.signal?.maintenancePreventionChoice;
  const q = paidTrashPreventionFacts(input)!;
  const selected = q.options.find((o) => o.option.id === binding?.optionId);
  if (
    !action ||
    executor?.moduleId !== "runner.convert_run_window" ||
    portfolio.executorInstanceId !== executor.instanceId ||
    portfolio.rootForegroundInstanceId !== pending.rootPlanInstanceId ||
    state?.kind !== "run_window" ||
    !binding ||
    !selected ||
    action.actionId !== pending.originalActionId ||
    q.action.actionId !== action.actionId ||
    action.payload?.runnerCostPenaltySupportContinuation !== true ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== q.choice.choiceId ||
    binding.stateVersion !== pending.selectedAtStateVersion ||
    binding.sourceId !== selected.card.instanceId ||
    binding.sourceIndex !== selected.index ||
    binding.creditCost !== selected.credits ||
    !binding.entersMaintenance
  )
    throw unresolvedChoiceFailure(
      input,
      q.action,
      "Resume only the unchanged selected prevention source and target from the exact payment origin.",
    );
  binding.stateVersion = input.playerView.stateVersion;
  binding.poolCreditCost = selected.poolCreditCost;
}

export function selectedMaintenancePreventionOption(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = portfolio?.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    ),
    state = executor?.moduleState as
      | {
          kind?: unknown;
          phase?: string;
          signal?: RunnerRunWindowSignal;
          signals?: {
            maintenancePreventionChoice?: RunnerRunWindowSignal["maintenancePreventionChoice"];
          };
        }
      | undefined,
    ownRun = !!input.playerView.run && input.playerView.activeSide === "runner",
    binding = ownRun
      ? state?.signal?.maintenancePreventionChoice
      : state?.signals?.maintenancePreventionChoice,
    q = facts(input);
  if (
    executor?.moduleId !==
      (ownRun ? "runner.convert_run_window" : "runner.defense_and_recovery") ||
    state?.kind !== (ownRun ? "run_window" : "defense") ||
    (!ownRun && state?.phase !== "prevent_damage") ||
    !binding ||
    !q ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== q.choice.choiceId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    !q.options.some(
      (o) =>
        o.option.id === binding.optionId &&
        o.card.instanceId === binding.sourceId &&
        o.index === binding.sourceIndex &&
        o.credits === binding.creditCost &&
        o.poolCreditCost === binding.poolCreditCost &&
        o.entersMaintenance === binding.entersMaintenance &&
        o.drawAmount === binding.drawAmount,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the selected prevention executor's unchanged exact option.",
    );
  return [binding.optionId];
}
