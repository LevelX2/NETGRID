import {
  readChoiceBindings,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import type { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

import { selectPaidTrashPreventionOption } from "./trash-prevention-assessment";
import { runnerPreventionChoiceFacts } from "./prevention-choice-facts";
import { selectRunnerPreventionOption } from "./prevention-choice-assessment";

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
    ![
      "v120.event_modification.prevent",
      "v120.event_modification.avoid",
    ].includes(c.source)
  )
    return false;
  if (
    (!input.playerView.run || input.playerView.activeSide !== "runner") &&
    !c.options.some(
      (option) =>
        option.metadata?.maintenanceSourceCardId !== undefined ||
        option.metadata?.tagAvoidanceDrawAmount !== undefined ||
        option.metadata?.tagAvoidanceEndsRun === true ||
        option.metadata?.damagePreventionTapsSource === true,
    )
  )
    return false;
  return c.options.some(
    (o) =>
      o.runnerPreventionQuote !== undefined ||
      ["prevent_damage", "prevent_tag", "receive_tag"].includes(
        o.metadata?.optionKind ?? "",
      ),
  );
}
function facts(input: AiDecisionInput) {
  return paidTrashPreventionFacts(input) ?? runnerPreventionChoiceFacts(input);
}
export function currentMaintenancePreventionSelection(input: AiDecisionInput) {
  if (!isMaintenancePreventionChoice(input)) return;
  if (!isPaidTrashPreventionChoice(input)) {
    const q = runnerPreventionChoiceFacts(input);
    return { ...q, selected: selectRunnerPreventionOption(input, q.options) };
  }
  const q = paidTrashPreventionFacts(input)!;
  const selected = selectPaidTrashPreventionOption(input, q.options);
  return { ...q, selected };
}
/** Price transfer for the already bound invocation; no policy rerun. */
export function boundMaintenancePreventionOption(
  input: AiDecisionInput,
  action: LegalAction,
  optionIds: readonly string[] | undefined,
) {
  if (
    !isMaintenancePreventionChoice(input) ||
    !optionIds ||
    optionIds.length !== 1
  )
    return;
  const q = facts(input);
  const selected = q?.options.find((o) => o.option.id === optionIds[0]);
  if (!selected || q!.action.actionId !== action.actionId)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Price only the exact prevention option bound by the current Run invocation.",
    );
  return selected;
}
export function maintenancePreventionRunWindow(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  activeRunRoot: ActiveRunnerRunRoot | undefined,
  previous?: ResidentPlanPortfolio,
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
  const run = input.playerView.run;
  const previousToll = previous?.runnerOptionalRunChoice;
  const priorEvent = input.eventTail?.find(
    (event) => event.stateVersionAfter === input.playerView.stateVersion,
  );
  // This leaf temporarily owns avoidance, not a second run. Keep the
  // already selected toll's receipt only when the Engine actually opened it.
  const interruptedToll =
    q.choice.source === "v120.event_modification.avoid" &&
    run.successful &&
    typeof run.runId === "number" &&
    previous?.side === "runner" &&
    previousToll?.runId === run.runId &&
    previousToll.stateVersion === previous.stateVersion &&
    previousToll.rootPlanInstanceId === activeRunRoot?.instanceId &&
    previousToll.rootPlanInstanceId === previous.rootForegroundInstanceId &&
    previousToll.executorInstanceId === previous.executorInstanceId &&
    previousToll.choiceId.startsWith(`successful_run.tag_toll:${run.runId}:`) &&
    previousToll.selectedOptionIds.length === 1 &&
    previousToll.selectedOptionIds[0] === "take_tag" &&
    priorEvent?.type === "resolve_choice" &&
    priorEvent.stateVersionBefore === previous.stateVersion &&
    priorEvent.stateVersionAfter === previous.stateVersion + 1 &&
    priorEvent.publicPayload.actor === "runner" &&
    priorEvent.publicPayload.choiceId === previousToll.choiceId
      ? { runId: run.runId, priorChoiceId: previousToll.choiceId }
      : undefined;
  const windowKey = isPaidTrashPreventionChoice(input)
    ? (readChoiceBindings(
        q.choice.source,
        "v120.event_modification.trash_targets",
      )?.windowId ?? q.choice.choiceId.replace("v120_choice_", ""))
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
    ...(interruptedToll
      ? { successfulRunTagTollPrevention: interruptedToll }
      : {}),
    maintenancePreventionChoice: {
      actionId: q.action.actionId,
      choiceId: q.choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      optionId: selected.option.id,
      ...(selected.card ? { sourceId: selected.card.instanceId } : {}),
      ...(selected.index !== undefined ? { sourceIndex: selected.index } : {}),
      creditCost: selected.credits,
      poolCreditCost: selected.poolCreditCost,
      entersMaintenance: selected.entersMaintenance,
      drawAmount: selected.drawAmount,
      ...("endsRunOnUse" in selected.quote &&
      selected.quote.endsRunOnUse === true
        ? { endsRunOnUse: true as const }
        : {}),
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
    binding.sourceId !== selected.card?.instanceId ||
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
        o.card?.instanceId === binding.sourceId &&
        o.index === binding.sourceIndex &&
        o.credits === binding.creditCost &&
        o.poolCreditCost === binding.poolCreditCost &&
        o.entersMaintenance === binding.entersMaintenance &&
        o.drawAmount === binding.drawAmount &&
        ("endsRunOnUse" in o.quote ? o.quote.endsRunOnUse : undefined) ===
          binding.endsRunOnUse,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the selected prevention executor's unchanged exact option.",
    );
  return [binding.optionId];
}
