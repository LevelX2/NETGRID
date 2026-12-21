import type {
  ChoiceOption,
  ChoiceRequest,
  CorpRunStartOptionQuote,
  GameState,
  PlayerView,
} from "@netgrid/shared";
import {
  resolveRunStartOtherFortIceMove,
  runStartOtherFortIceMoveOptions,
} from "../run/run-start-other-fort-ice-move";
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
    ![
      "boost_other_fort_ice_at_run_start",
      "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
      "swap_rezzed_ice_between_forts_at_run_start",
    ].includes(String(option.metadata?.optionKind))
  )
    return;
  const moving =
    option.metadata?.optionKind !== "boost_other_fort_ice_at_run_start";
  const run = state.run,
    current = (
      moving
        ? runStartOtherFortIceMoveOptions(state)
        : runStartIceStrengthOptions(state)
    ).find((o) => o.id === option.id);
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
    current.value !== option.value ||
    Object.keys(current.metadata ?? {}).length !==
      Object.keys(option.metadata ?? {}).length ||
    Object.entries(current.metadata ?? {}).some(
      ([key, value]) =>
        option.metadata?.[key as keyof typeof option.metadata] !== value,
    )
  )
    throw Error("corp_run_start_option_quote_unbound");
  const m = current.metadata!;
  const before = corpBoardRunProjection(state),
    projected = cloneGameStateForAction(state);
  if (moving)
    resolveRunStartOtherFortIceMove(
      projected,
      structuredClone(action),
      option.id,
    );
  else
    resolveRunStartIceStrength(projected, structuredClone(action), option.id);
  if (
    projected.randomCounter !== state.randomCounter ||
    projected.stateVersion !== state.stateVersion ||
    projected.run?.runId !== run.runId
  )
    throw Error("corp_run_start_option_projection_drift");
  const source = state.cardInstances[m.sourceCardInstanceId!];
  if (!source) throw Error("corp_run_start_option_source_missing");
  const mechanics = moving
    ? {
        movement: {
          sourceCardInstanceId: source.instanceId,
          sourceDefinitionId: source.definitionId,
          iceInstanceId: m.targetCardInstanceId!,
          iceDefinitionId: m.targetDefinitionId!,
          sourceServerId: m.sourceServerId!,
          sourceIcePosition: m.sourceIcePosition!,
          targetServerId: m.targetServerId!,
          targetIcePosition: m.targetIcePosition!,
          creditCost: m.creditCost!,
          ...(m.exchangedCardInstanceId
            ? {
                exchangedIceInstanceId: m.exchangedCardInstanceId,
                exchangedIceDefinitionId: m.exchangedDefinitionId!,
                sourceRootPosition: m.sourceRootPosition!,
              }
            : {}),
        },
        corpCreditsAfter: projected.corp.credits,
      }
    : {
        targetCardIds: m.targetCardIds ? m.targetCardIds.split(",") : [],
        strengthBonus: m.strengthBonus!,
      };
  const frame = {
    schemaVersion: 1 as const,
    scope: "after_run_start_option_before_responses" as const,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    optionId: option.id,
    stateVersion: state.stateVersion,
    runId: run.runId,
    sourceCardInstanceId: m.sourceCardInstanceId!,
    sourceDefinitionId: source.definitionId,
    targetServerId: run.attackedServerId,
    ...mechanics,
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...frame, complete: false, reason: "unproven_runner_visibility" };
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
