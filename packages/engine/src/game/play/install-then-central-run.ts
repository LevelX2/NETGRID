import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { runnerGripInstallActionsForEffect } from "../legal-actions";
import { evaluateRunStartEligibility } from "../run/run-start-eligibility";
import { restrictedHostedCredits } from "../run/run-duration-payment";
import { runnerDrawInstallBinding } from "../install/runner-draw-install-state";

export const INSTALL_THEN_CENTRAL_RUN_CHOICE =
  "runner.install_then_central_run";

function centralRunOptions(state: GameState) {
  return (["hq", "rd"] as const).filter(
    (fort) => evaluateRunStartEligibility(state, fort).allowed,
  );
}

/** The credits left for an effect once its event has been paid. */
export function stateAfterRunnerEventCost(
  state: GameState,
  playCost: number,
): GameState {
  const poolCost = Math.max(
    0,
    playCost - restrictedHostedCredits(state, "play_events"),
  );
  return {
    ...state,
    runner: { ...state.runner, credits: state.runner.credits - poolCost },
  };
}

export function canPlayInstallThenCentralRun(
  state: GameState,
  playCost: number,
) {
  if (!centralRunOptions(state).length) return false;
  const projected = stateAfterRunnerEventCost(state, playCost);
  return (
    projected.runner.credits >= 0 &&
    runnerGripInstallActionsForEffect(projected).length > 0
  );
}

export function queueInstallThenCentralRun(
  state: GameState,
  action: LegalAction,
  sourceCardId: CardInstanceId,
) {
  if (
    state.pendingRunnerDrawInstall ||
    state.pendingChoice ||
    state.run ||
    state.activeSide !== "runner" ||
    state.turnSerial === undefined
  )
    throw Error("install_then_run_window_occupied");
  state.pendingRunnerDrawInstall = {
    sourceCardId,
    sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    originActionId: action.actionId,
    turnSerial: state.turnSerial,
    stage: "drawing",
    drawnCount: 0,
    installThenRun: { completed: false },
  };
  runnerDrawInstallBinding(state);
}

export function resumeInstallThenCentralRunChoice(state: GameState) {
  if (
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.pendingAddTagContinuation ||
    state.eventModificationWindow
  )
    return;
  const { pending } = runnerDrawInstallBinding(state);
  if (!pending.installThenRun?.completed || state.run)
    throw Error("install_then_run_not_completed");
  const targets = centralRunOptions(state);
  if (!targets.length) {
    // An intervening legal install trigger can make the mandatory run impossible.
    delete state.pendingRunnerDrawInstall;
    return;
  }
  pending.stage = "choosing_run";
  state.activeSide = "runner";
  state.pendingChoice = {
    choiceId: `runner_install_then_central_run_${pending.sourceCardId}_${state.stateVersion + 1}`,
    source: INSTALL_THEN_CENTRAL_RUN_CHOICE,
    sourceCardDefinitionId: pending.sourceDefinitionId,
    sourceCardInstanceId: pending.sourceCardId,
    side: "runner",
    stateVersion: state.stateVersion + 1,
    kind: "select_option",
    presentationKey: "runner_install_then_central_run",
    prompt: "Wähle HQ oder F&E als Run-Ziel",
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    options: targets.map((fort) => ({
      id: fort,
      value: fort,
      label: fort === "hq" ? "HQ" : "R&D",
      metadata: { targetServerId: fort },
    })),
  };
}

export function resolveInstallThenCentralRunChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  start: (server: "hq" | "rd", accessBonus: number) => void,
) {
  const { pending, source } = runnerDrawInstallBinding(state);
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  const fort = selected[0];
  const rule = engineCardByDefinitionId(source.definitionId)?.engine
    ?.runnerEventLongtail;
  if (
    pending.stage !== "choosing_run" ||
    !pending.installThenRun?.completed ||
    choice?.source !== INSTALL_THEN_CENTRAL_RUN_CHOICE ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    action.payload?.choiceId !== choice.choiceId ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    selected.length !== 1 ||
    (fort !== "hq" && fort !== "rd") ||
    !choice.options.some((option) => option.id === fort) ||
    !centralRunOptions(state).includes(fort) ||
    rule?.kind !== "install_grip_then_central_run"
  )
    throw Error("install_then_run_target_unbound");
  delete state.pendingChoice;
  delete state.pendingRunnerDrawInstall;
  action.payload = {
    ...action.payload,
    serverId: fort,
    drawInstallRunStarted: true,
  };
  start(fort, rule.additionalAccesses);
}
