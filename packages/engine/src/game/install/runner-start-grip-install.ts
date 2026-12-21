import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  isInstalledRunnerCard,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { selectedChoiceIds } from "../choices/choice-validation";

export const RUNNER_START_INSTALL_OVERLOAD = "runner_start.install_overload";

export function activeRunnerStartGripInstallRule(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const instance = state.cardInstances[sourceId];
  if (
    !instance ||
    instance.owner !== "runner" ||
    instance.controller !== "runner" ||
    !instance.faceup ||
    !instance.rezzed ||
    instance.maintenance ||
    !isInstalledRunnerCard(state, sourceId)
  )
    return;
  const rule = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.uniqueDirectLongtail;
  if (rule?.kind !== "runner_start_grip_install_then_overload") return;
  if (
    !Number.isSafeInteger(rule.extraActions) ||
    rule.extraActions <= 0 ||
    !cardImplementationForDefinitionId(instance.definitionId)?.maintenance
      ?.repair
  )
    throw Error("runner_start_grip_install_rule_invalid");
  return rule;
}

export function startRunnerGripInstallAtTurnStart(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  if (!activeRunnerStartGripInstallRule(state, sourceId)) return false;
  if (
    state.pendingChoice ||
    state.pendingRunnerDrawInstall ||
    state.pendingRunnerStartGripInstall ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    !Number.isSafeInteger(state.turnSerial) ||
    !state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds?.includes(
      sourceId,
    )
  )
    throw Error("runner_start_grip_install_trigger_unbound");
  const sourceDefinitionId = state.cardInstances[sourceId]!.definitionId,
    turnSerial = state.turnSerial!;
  state.pendingRunnerStartGripInstall = {
    sourceCardId: sourceId,
    sourceDefinitionId,
    turnSerial,
    stage: "installing",
  };
  state.pendingRunnerDrawInstall = {
    sourceCardId: sourceId,
    sourceDefinitionId,
    turnSerial,
    originActionId: `runner_start_install:${turnSerial}:${sourceId}`,
    stage: "drawing",
    drawnCount: 0,
  };
  return true;
}

export function resumeRunnerStartGripInstall(
  state: GameState,
  resumeTurnStart: () => void,
): void {
  const flow = state.pendingRunnerStartGripInstall;
  if (!flow) return;
  if (state.winner) {
    delete state.pendingRunnerStartGripInstall;
    return;
  }
  if (
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingRunnerDrawInstall ||
    state.runnerCostPenaltySupportWindow
  )
    return;
  if (
    flow.turnSerial !== state.turnSerial ||
    flow.stage === "overload_choosing"
  )
    throw Error("runner_start_install_overload_stage_unbound");
  const sourceId = flow.sourceCardId;
  const rule = activeRunnerStartGripInstallRule(state, sourceId);
  if (
    flow.stage !== "overload_ready" ||
    !rule ||
    !canPayMaintenanceEntryCost(state, sourceId)
  ) {
    delete state.pendingRunnerStartGripInstall;
    resumeTurnStart();
    return;
  }
  flow.stage = "overload_choosing";
  state.pendingChoice = {
    choiceId: `${RUNNER_START_INSTALL_OVERLOAD}:${sourceId}:${state.stateVersion + 1}`,
    stateVersion: state.stateVersion + 1,
    source: RUNNER_START_INSTALL_OVERLOAD,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: flow.sourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "runner_start_install_overload",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    prompt: "Für eine Zusatzaktion überlasten?",
    options: [
      { id: "overload", label: "Überlasten", value: "overload" },
      { id: "decline", label: "Verzichten", value: "decline" },
    ],
  };
}

export function resolveRunnerStartGripOverload(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const flow = state.pendingRunnerStartGripInstall;
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !flow ||
    flow.stage !== "overload_choosing" ||
    flow.turnSerial !== state.turnSerial ||
    choice?.source !== RUNNER_START_INSTALL_OVERLOAD ||
    choice.sourceCardInstanceId !== flow.sourceCardId ||
    choice.sourceCardDefinitionId !== flow.sourceDefinitionId ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    selected.length !== 1 ||
    (selected[0] !== "overload" && selected[0] !== "decline")
  )
    throw Error("runner_start_install_overload_choice_unbound");
  if (selected[0] === "overload") {
    const rule = activeRunnerStartGripInstallRule(state, flow.sourceCardId);
    if (!rule || !canPayMaintenanceEntryCost(state, flow.sourceCardId))
      throw Error("runner_start_install_overload_unaffordable");
    payMaintenanceEntryCost(state, flow.sourceCardId);
    state.runner.clicks += rule.extraActions;
    (action.resolvedEffects ??= []).push({
      effectId: `runner-start-install-overload:${choice.choiceId}`,
      kind: "gain_actions",
      visibility: "public",
      side: "runner",
      amount: rule.extraActions,
      sourceDefinitionId: flow.sourceDefinitionId,
      sourceCardInstanceId: flow.sourceCardId,
    });
    action.payload = {
      ...action.payload,
      maintenanceSourceCardId: flow.sourceCardId,
      sourceDefinitionId: flow.sourceDefinitionId,
    };
  }
  delete state.pendingChoice;
  flow.stage = "resume";
}
