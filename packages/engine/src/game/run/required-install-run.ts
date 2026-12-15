import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { buildLegalAction } from "../turn/action-builders";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import { evaluateRunStartEligibility } from "./run-start-eligibility";
import {
  availableRunnerRunStartCredits,
  runDurationPaymentHost,
} from "./run-duration-payment";
import {
  runStartCreditLossForServer,
  runStartTaxForCorpRootAssets,
} from "./run-start-cost-facts";

/** The installation is already paid and public. Do not select or start a run
 * inside an enclosing action, access, or existing run. Its mandatory
 * continuation owns the next ordinary Runner decision window. */
export function queueRequiredInstallRun(
  state: GameState,
  sourceCardId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  installation?: LegalAction,
): void {
  const instance = state.cardInstances[sourceCardId];
  if (
    !instance?.faceup ||
    instance.controller !== "runner" ||
    instance.zone.side !== "runner" ||
    instance.zone.zone !== "rig" ||
    instance.definitionId !== sourceDefinitionId
  )
    throw Error("required_install_run_source_not_installed");
  const flags = ensureRunnerTurnFlags(state);
  (flags.requiredInstallRuns ??= []).push({ sourceCardId, sourceDefinitionId });
  if (installation)
    installation.payload = {
      ...installation.payload,
      requiredInstallRun: "pending",
      sourceDefinitionId,
    };
}

function requiredInstallRunTargets(state: GameState) {
  const tax = runStartTaxForCorpRootAssets(state);
  const affordable =
    !tax.amount ||
    availableRunnerRunStartCredits(runDurationPaymentHost(state)) >= tax.amount;
  const servers = affordable
    ? state.corp.servers.filter(
        ({ id }) => evaluateRunStartEligibility(state, id).allowed,
      )
    : [];
  return { tax, servers };
}

export function buildRequiredInstallRunActions(
  state: GameState,
  action: typeof buildLegalAction,
): LegalAction[] | undefined {
  const source = state.runnerTurnFlags?.requiredInstallRuns?.[0];
  if (!source) return undefined;
  const { tax, servers } = requiredInstallRunTargets(state);
  const binding = {
    cardId: source.sourceCardId,
    sourceDefinitionId: source.sourceDefinitionId,
    restrictedActionGrantActionType: "start_run",
    restrictedActionGrantCostProfile: "no_click",
    restrictedActionGrantRemainingActions: 1,
  };
  if (servers.length === 0)
    return [
      action(
        state,
        "runner",
        "trigger_ability",
        "Pflicht-Run ist nicht möglich",
        source.sourceCardId,
        [],
        { ...binding, requiredInstallRun: "unavailable" },
      ),
    ];
  return servers.map(({ id, label }) => {
    const loss = runStartCreditLossForServer(state, id);
    return action(
      state,
      "runner",
      "start_run",
      `Run auf ${label}`,
      source.sourceCardId,
      tax.amount ? [{ credits: tax.amount }] : [],
      {
        ...binding,
        serverId: id,
        requiredInstallRun: "start",
        bonusRunNoClick: true,
        bonusRunSource: source.sourceDefinitionId,
        ...(tax.amount
          ? {
              runStartTaxCredits: tax.amount,
              runStartTaxSourceDefinitionIds: tax.sourceDefinitionIds.join(","),
            }
          : {}),
        ...(loss.amount
          ? {
              runStartLossCredits: loss.amount,
              runStartLossSourceDefinitionIds:
                loss.sourceDefinitionIds.join(","),
            }
          : {}),
      },
    );
  });
}

function assertBound(state: GameState, action: LegalAction): void {
  const source = state.runnerTurnFlags?.requiredInstallRuns?.[0];
  if (
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    !source ||
    action.source !== source.sourceCardId ||
    action.payload?.cardId !== source.sourceCardId ||
    action.payload?.sourceDefinitionId !== source.sourceDefinitionId
  )
    throw Error("required_install_run_action_unbound");
}

export function verifyRequiredInstallRunAction(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.requiredInstallRun !== "start") return false;
  assertBound(state, action);
  if (
    !requiredInstallRunTargets(state).servers.some(
      ({ id }) => id === action.payload?.serverId,
    )
  )
    throw Error("required_install_run_server_ineligible");
  return true;
}

export function completeRequiredInstallRun(state: GameState): void {
  const queue = state.runnerTurnFlags?.requiredInstallRuns;
  if (!queue?.length) throw Error("required_install_run_receipt_missing");
  queue.shift();
  if (queue.length === 0) delete state.runnerTurnFlags!.requiredInstallRuns;
}

export function resolveRequiredInstallRunUnavailable(
  state: GameState,
  action: LegalAction,
): void {
  assertBound(state, action);
  if (requiredInstallRunTargets(state).servers.length > 0)
    throw Error("required_install_run_is_possible");
  completeRequiredInstallRun(state);
}
