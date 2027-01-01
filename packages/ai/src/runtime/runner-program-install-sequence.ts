import { actionCreditCost } from "./action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../plans/plan-scheduler";

const returnSource = "runner_end.program_return_roll";
export function selectEndProgramReturn(
  input: AiDecisionInput,
): string | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    choice?.source !== returnSource ||
    !exactCurrentChoiceAction(input, choice)
  )
    return;
  const candidates = choice.options
    .filter(
      (o) =>
        o.selectable !== false &&
        typeof o.value === "string" &&
        o.id === o.value,
    )
    .flatMap((o) => {
      const card = input.playerView.own.rig?.find(
        (c) => c.instanceId === o.value && c.known && c.type === "program",
      );
      return card ? [{ id: o.id, installCost: card.installCost ?? 0 }] : [];
    });
  return candidates.sort(
    (a, b) => a.installCost - b.installCost || a.id.localeCompare(b.id),
  )[0]?.id;
}

export function resolveRunnerConsecutiveProgramWindow({
  input,
}: PlanSchedulerContext): EngineWindowResolution | undefined {
  if (input.side !== "runner") return;
  const view = input.playerView;
  const choice = view.pendingChoice;
  const endChoice = selectEndProgramReturn(input);
  const offers = input.legalActions.filter(
    (a) =>
      actionMatchesCurrentDecision(input, a) &&
      typeof a.payload
        ?.runnerConsecutiveProgramInstallGrantSourceDefinitionId === "number" &&
      (a.type === "install_card" ||
        a.type === "stop_restricted_action_sequence"),
  );
  const action = endChoice
    ? exactCurrentChoiceAction(input, choice)
    : (offers
        .filter((a) => a.type === "install_card")
        .sort((a, b) => {
          const liquid = (x: typeof a) =>
            actionCreditCost(x) -
            Number(x.payload?.runnerInstallPaymentHostedCredits ?? 0);
          return liquid(a) - liquid(b) || a.actionId.localeCompare(b.actionId);
        })[0] ??
      offers.find((a) => a.type === "stop_restricted_action_sequence"));
  if (!action) return;
  return {
    actionId: action.actionId,
    reasonCode: endChoice
      ? "runner_required_end_program_return"
      : "runner_consecutive_program_install",
    origin: {
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: "runner",
      windowKind: "mandatory_choice",
      windowId: choice?.choiceId ?? action.actionId,
      stateVersion: view.stateVersion,
      timingPoint: view.timingPoint,
    },
  };
}
