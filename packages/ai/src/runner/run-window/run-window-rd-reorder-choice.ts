import { isChoiceSourceOf } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  RunnerKnownAccessTree,
  RunnerKnownAccessOutcome,
} from "@netgrid/shared";
import { currentPrivateRdOrderQuote } from "../../actions/private-rd-order-quote";
import { runnerRdReorderOptions } from "./run-window-rd-reorder";
import { boundOwner } from "./run-window-choice-origin";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";

/** This is the Run owner's assessment. Fact readers and payload binders never rank. */
export function runnerRdReorderWindow(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerRunWindowSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (!isChoiceSourceOf(choice?.source, "pre_access.top_rd_reorder_prefix"))
    return;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("private_rd_order_action_missing");
  const options = runnerRdReorderOptions(input, action);
  const q = currentPrivateRdOrderQuote(input, action);
  // A known root can offer trash/decline before the facedown root.
  // If every deterministic branch still stops there, only rank prefix exposure.
  const hiddenRoot =
    q.complete &&
    q.knownAccessCount > 0 &&
    input.playerView.servers.some(
      (s) => s.id === "rd" && s.root.some((c) => !c.known),
    ) &&
    q.outcomes.length > 0 &&
    q.outcomes.every(({ result }) => stopsAtUnknownAccess(result));
  const exposure = new Map(
    options.map((o) => [
      o.id,
      o.card!.type === "agenda" ? o.card!.agendaPoints! : 0,
    ]),
  );
  const beforeResponse =
    !q.complete && q.reason === "response_before_known_access";
  // Only rank the visible prefix. No access, steal or payment is assured.
  const byExposure = beforeResponse
    ? [...q.optionIds].sort((a, b) => exposure.get(b)! - exposure.get(a)!)
    : hiddenRoot
      ? q.outcomes.slice().sort((a, b) =>
          compareProgress(
            a.order.map((id) => exposure.get(id)!),
            b.order.map((id) => exposure.get(id)!),
          ),
        )[0]!.order
      : undefined;
  const known = q.complete
    ? q.outcomes.flatMap((o, index) => {
        const result = assessKnownAccessTree(o.result);
        return result ? [{ order: o.order, result, index }] : [];
      })
    : [];
  if (!byExposure && !known.length && q.optionIds.length !== 1)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "plan_module",
      removalCondition:
        "Resolve the explicit access projection frontier before claiming a safe private order.",
    });
  const selected = known.sort(
    (a, b) => compareOutcome(a.result, b.result) || a.index - b.index,
  )[0];
  // A single legal permutation is mandatory; it needs no forecast or payoff.
  const order = byExposure
    ? byExposure
    : q.optionIds.length === 1
      ? q.optionIds
      : selected!.order;
  const { root } = boundOwner(input, previous),
    windowId = `run:${q.runId}`;
  return {
    windowId,
    serverId: "rd",
    rootPlanInstanceId: root.instanceId,
    leafPlanInstanceId: planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: windowId,
    }),
    semanticActionTypes: ["choice.resolve"],
    purposeCode: "assess_private_rd_reorder",
    evidenceCode: beforeResponse
      ? "runner_private_order_visible_agendas_before_response"
      : hiddenRoot
        ? "runner_private_order_visible_agendas_behind_hidden_root"
        : q.optionIds.length === 1
          ? "runner_private_order_has_one_legal_permutation"
          : "runner_private_order_uses_native_access_survival_and_payment",
    actionAssessments: {
      [action.actionId]: {
        admissible: true,
        binding: "current_window",
        value: 100,
        evidenceCodes: beforeResponse
          ? ["response_before_known_access", "visible_prefix_agenda_exposure"]
          : hiddenRoot
            ? [
                "hidden_root_information_boundary",
                "visible_prefix_agenda_exposure",
              ]
            : q.optionIds.length === 1
              ? ["single_legal_permutation"]
              : [
                  "native_known_access_outcomes",
                  "private_order_owner_assessed",
                ],
      },
    },
    rdReorderChoice: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: q.stateVersion,
      sourceId: q.sourceCardInstanceId,
      sourceDefinitionId: q.sourceDefinitionId,
      selectedOptionIds: [...order],
    },
  };
}

function stopsAtUnknownAccess(node: RunnerKnownAccessTree): boolean {
  if (node.kind === "unknown") return node.reason === "unknown_access";
  return (
    node.kind === "runner_choice" &&
    node.children.length > 0 &&
    node.children.every(stopsAtUnknownAccess)
  );
}

/** The owner chooses controllable continuations and retains the worst possible
 * damage discard. A chance branch with unresolved facts has no certified value. */
function assessKnownAccessTree(
  node: RunnerKnownAccessTree,
): RunnerKnownAccessOutcome | undefined {
  if (node.kind === "outcome") return node;
  if (node.kind === "unknown") return;
  const children = node.children.map(assessKnownAccessTree);
  if (node.kind === "chance" && children.some((c) => !c)) return;
  const known = children.filter((c): c is RunnerKnownAccessOutcome => !!c);
  if (!known.length) return;
  known.sort(compareOutcome);
  return node.kind === "chance" ? known.at(-1) : known[0];
}
function compareOutcome(
  a: RunnerKnownAccessOutcome,
  b: RunnerKnownAccessOutcome,
) {
  return (
    Number(a.winner === "corp") - Number(b.winner === "corp") ||
    Number(b.winner === "runner") - Number(a.winner === "runner") ||
    b.agendaPointsAfter - a.agendaPointsAfter ||
    compareProgress(a.pointsByAccess, b.pointsByAccess) ||
    b.creditsAfter - a.creditsAfter ||
    b.gripCountAfter - a.gripCountAfter
  );
}

/** Prefer securing the chosen yield before an optional lower-value access can spend its budget. */
function compareProgress(a: number[], b: number[]) {
  for (let i = 0; i < Math.min(a.length, b.length); i++)
    if (a[i] !== b[i]) return b[i]! - a[i]!;
  return b.length - a.length;
}

export function boundRunnerRdReorderChoice(
  input: AiDecisionInput,
  action: LegalAction,
  moduleState: unknown,
) {
  const s = moduleState as
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  const b = s?.kind === "run_window" ? s.signal?.rdReorderChoice : undefined;
  if (!b) return;
  const q = currentPrivateRdOrderQuote(input, action);
  if (
    b.actionId !== action.actionId ||
    b.choiceId !== q.choiceId ||
    b.stateVersion !== q.stateVersion ||
    b.sourceId !== q.sourceCardInstanceId ||
    b.sourceDefinitionId !== q.sourceDefinitionId ||
    !(q.optionIds.length === 1
      ? JSON.stringify(q.optionIds) === JSON.stringify(b.selectedOptionIds)
      : !q.complete
        ? q.reason === "response_before_known_access" &&
          b.selectedOptionIds.length === q.optionIds.length &&
          q.optionIds.every((id) => b.selectedOptionIds.includes(id))
        : q.outcomes.some(
            (o) =>
              JSON.stringify(o.order) === JSON.stringify(b.selectedOptionIds),
          ))
  )
    throw Error("private_rd_order_owner_binding_invalid");
  return b;
}

export function boundRunnerRdReorderProjection(
  input: AiDecisionInput,
  moduleState: unknown,
) {
  const state = moduleState as
    | { kind?: string; signal?: RunnerRunWindowSignal }
    | undefined;
  const binding =
    state?.kind === "run_window" ? state.signal?.rdReorderChoice : undefined;
  if (!binding) return;
  const action = input.legalActions.find(
    (a) => a.actionId === binding.actionId,
  );
  if (!action || !boundRunnerRdReorderChoice(input, action, moduleState))
    throw Error("private_rd_order_step_unbound");
  return { liquidCreditCost: 0, boundaryKind: "engine_continuation" as const };
}
