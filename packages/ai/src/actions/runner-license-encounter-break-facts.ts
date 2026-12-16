import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isRemoteServerId,
  type LegalAction,
  type AiDecisionInput,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function validateRunnerLicenseEncounterBreakQuote(action: LegalAction) {
  const q = action.runnerLicenseEncounterBreakQuote;
  if (!q) return;
  if (
    !planningCardByDefinitionId(q.sourceDefinitionId)?.engine
      .runnerLicenseEncounterBreak ||
    planningCardByDefinitionId(q.agendaDefinitionId)?.cardType !== "agenda" ||
    action.side !== "runner" ||
    action.actionId !== q.actionId ||
    action.expiresAtStateVersion !== q.stateVersion ||
    !isRemoteServerId(q.targetServerId) ||
    !Number.isSafeInteger(q.creditsAfterSteal) ||
    q.creditsAfterSteal < 0 ||
    typeof q.terminal !== "boolean" ||
    (!q.terminal && q.mode !== "break") ||
    (q.mode === "install"
      ? action.type !== "install_card" || action.source !== q.sourceInstanceId
      : q.mode === "start"
        ? action.type !== "start_run" ||
          action.payload?.serverId !== q.targetServerId
        : q.mode !== "break" ||
          action.type !== "trigger_ability" ||
          action.source !== q.sourceInstanceId ||
          action.payload?.runnerAbility !== "license_break_encounter" ||
          action.payload?.licenseActionDebtCost !== 1)
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the current license break, action debt and witnessed victory over the same exposed agenda.",
    });
  const {
    actionId,
    stateVersion,
    mode,
    sourceInstanceId,
    sourceDefinitionId,
    targetServerId,
    agendaDefinitionId,
    creditsAfterSteal,
    terminal,
  } = q;
  return {
    actionId,
    stateVersion,
    mode,
    sourceInstanceId,
    sourceDefinitionId,
    targetServerId,
    agendaDefinitionId,
    creditsAfterSteal,
    terminal,
  };
}
export function currentRunnerLicenseEncounterEffect(
  input: AiDecisionInput,
  action: LegalAction | undefined,
) {
  if (
    !action ||
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const q = validateRunnerLicenseEncounterBreakQuote(action);
  if (!q) return;
  const visible = input.playerView.servers
    .find((s) => s.id === q.targetServerId)
    ?.root.some(
      (c) =>
        c.known === true &&
        c.definitionId === q.agendaDefinitionId &&
        (q.terminal
          ? input.playerView.own.agendaPoints + (c.agendaPoints ?? 0) >=
            input.playerView.agendaPointsToWin
          : (c.agendaPoints ?? 0) >= 2),
    );
  const sources =
    q.mode === "install"
      ? input.playerView.own.gripOrHq
      : (input.playerView.own.rig ?? []);
  return visible &&
    sources.some(
      (c) =>
        c.instanceId === q.sourceInstanceId &&
        c.definitionId === q.sourceDefinitionId,
    )
    ? q
    : undefined;
}

export function currentRunnerLicenseEncounterVictory(
  input: AiDecisionInput,
  action: LegalAction | undefined,
) {
  if (input.playerView.runnerAgendaWinBlocked) return;
  const q = currentRunnerLicenseEncounterEffect(input, action);
  return q?.terminal ? q : undefined;
}
