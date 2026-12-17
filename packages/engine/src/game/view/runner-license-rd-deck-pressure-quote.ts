import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { canTrashRdThroughLicense } from "../install/runner-rd-trash-license";

/** The certificate reports count only. Project a real legal installation and
 * activation, but never publish the identity of the final face-down card. */
export function visibleRunnerLicenseRdDeckPressureQuote(
  state: GameState,
  action: LegalAction,
  actions: (state: GameState) => LegalAction[],
): LegalAction["runnerLicenseRdDeckPressureQuote"] {
  if (
    action.side !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.pendingChoice ||
    state.run ||
    state.corp.rd.length !== 1 ||
    state.runnerTurnFlags?.successfulRdRunThisTurn !== true
  )
    return;
  const instance = state.cardInstances[action.source];
  if (
    !instance ||
    !engineCardByDefinitionId(instance.definitionId)?.engine
      .runnerRdTopTrashAfterSuccess
  )
    return;
  const base = {
    stateVersion: state.stateVersion,
    sourceDefinitionId: instance.definitionId,
    actionId: action.actionId,
    corpDeckCountBefore: 1 as const,
  };
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "license_trash_rd_top" &&
    canTrashRdThroughLicense(state, action.source)
  )
    return { ...base, kind: "mill" };
  if (
    action.type !== "install_card" ||
    state.runner.clicks < 2 ||
    !state.runner.grip.includes(action.source)
  )
    return;
  const installed = projectLegalActionForQuote(state, action);
  if (
    installed.pendingChoice ||
    installed.winner ||
    installed.run ||
    installed.corp.rd.length !== 1 ||
    !canTrashRdThroughLicense(installed, action.source) ||
    installationQuotePrivateBoundaryCrossed(state, installed, action.source)
  )
    return;
  const mill = actions(installed).find(
    (a) =>
      a.source === action.source &&
      a.type === "trigger_ability" &&
      a.payload?.runnerAbility === "license_trash_rd_top",
  );
  if (!mill) return;
  const result = projectLegalActionForQuote(installed, mill);
  if (
    result.corp.rd.length !== 0 ||
    result.corp.archives.length !== installed.corp.archives.length + 1 ||
    result.pendingChoice ||
    result.winner ||
    result.run
  )
    return;
  return { ...base, kind: "install" };
}
