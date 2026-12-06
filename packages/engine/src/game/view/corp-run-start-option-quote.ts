import type {
  ChoiceOption,
  ChoiceRequest,
  CorpRunStartOptionQuote,
  GameState,
  PlayerView,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  resolveRunStartIceStrength,
  runStartIceStrengthOptions,
} from "../run/run-start-ice-strength";
import { resolveMaintenanceEntryCreditRewards } from "../economy/maintenance-entry-credit-rewards";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { corpBoardRunProjection } from "./corp-board-run-projection";

export function corpRunStartOptionQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  view: PlayerView,
): CorpRunStartOptionQuote | undefined {
  if (
    view.side !== "corp" ||
    choice.side !== "corp" ||
    option.metadata?.optionKind !== "boost_other_fort_ice_at_run_start"
  )
    return;
  const run = state.run,
    current = runStartIceStrengthOptions(state).find((o) => o.id === option.id);
  const action = view.legalActions.find(
    (a) =>
      a.type === "resolve_choice" && a.payload?.choiceId === choice.choiceId,
  );
  if (
    !run ||
    !current ||
    !action ||
    state.pendingChoice !== choice ||
    choice.stateVersion !== state.stateVersion ||
    JSON.stringify(current.metadata) !== JSON.stringify(option.metadata)
  )
    throw Error("corp_run_start_option_quote_unbound");
  const m = current.metadata!;
  const frame = {
    schemaVersion: 1 as const,
    scope: "after_run_start_option_before_responses" as const,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    optionId: option.id,
    stateVersion: state.stateVersion,
    runId: run.runId,
    sourceCardInstanceId: m.sourceCardInstanceId!,
    sourceDefinitionId: m.sourceDefinitionId!,
    targetServerId: run.attackedServerId,
    targetCardIds: m.targetCardIds!.split(","),
    strengthBonus: m.strengthBonus!,
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...frame, complete: false, reason: "unproven_runner_visibility" };
  const before = corpBoardRunProjection(state),
    projected = cloneGameStateForAction(state);
  resolveRunStartIceStrength(
    projected,
    { ...action, payload: { ...action.payload } },
    option.id,
  );
  resolveMaintenanceEntryCreditRewards(projected, {});
  if (
    projected.pendingMaintenanceEntryCreditRewards ||
    projected.pendingCorpCreditGainReplacement
  )
    return {
      ...frame,
      complete: false,
      reason: "unresolved_automatic_credit_gain",
    };
  return {
    ...frame,
    complete: true,
    before,
    after: corpBoardRunProjection(projected),
  };
}
