import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "../runtime/plan-bound-choice-contract";

/** An Engine installation quote bound to a real current choice, never a new action. */
export function currentRunnerInstallOption(
  input: AiDecisionInput,
  card: VisibleCard,
  optionId?: string,
) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "runner" || choice?.side !== "runner") return;
  const options = choice.options.filter(
    (o) =>
      o.value === card.instanceId &&
      o.runnerInstallAction &&
      (optionId === undefined || o.id === optionId),
  );
  if (!options.length) return;
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    choice.stateVersion !== input.playerView.stateVersion ||
    options.some(
      (o) =>
        o.card?.known !== true ||
        o.card.instanceId !== card.instanceId ||
        o.runnerInstallAction!.side !== "runner" ||
        o.runnerInstallAction!.type !== "install_card" ||
        o.runnerInstallAction!.payload?.cardId !== card.instanceId ||
        o.runnerInstallAction!.expiresAtStateVersion !==
          input.playerView.stateVersion,
    )
  )
    throw Error("runner_current_install_option_unbound");
  const option = options.sort(
    (a, b) =>
      Number(
        a.runnerInstallAction!.payload?.runnerProgramTrashBeforeInstall ===
          true,
      ) -
        Number(
          b.runnerInstallAction!.payload?.runnerProgramTrashBeforeInstall ===
            true,
        ) ||
      a.runnerInstallAction!.costs.reduce((n, c) => n + (c.credits ?? 0), 0) -
        b.runnerInstallAction!.costs.reduce(
          (n, c) => n + (c.credits ?? 0),
          0,
        ) ||
      a.id.localeCompare(b.id),
  )[0]!;
  return {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    optionId: option.id,
    quote: option.runnerInstallAction!,
  };
}
