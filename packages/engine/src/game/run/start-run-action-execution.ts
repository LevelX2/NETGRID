import {
  paidResourceRunBindingError,
  payResourceSacrificeRemoteRun,
} from "./resource-sacrifice-remote-run";
import { spendStoredAccessTrashRunAction } from "./stored-access-trash-run";
import { unusedMandatoryRunnerRunSources } from "../../ability-engine/runner-mandatory-run-action";
import {
  bindRunnerEndRunPairRun,
  markRunnerEndRunPairRunStarted,
} from "./runner-end-run-pair";
import {
  assertRunnerDistinctFortProgrammeRun,
  consumeRunnerDistinctFortProgrammeRun,
} from "./runner-distinct-fort-programme";
import { spendHardwareTrashRun } from "./hardware-trash-restricted-run";
import { payStrengthMarkerCentralRun } from "./strength-marker-central-run";
import {
  isCardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type MultiServerSuccessSequenceState,
  type ServerId,
} from "@netgrid/shared";
import type { StartRunOptions } from "./run-core-execution";
import type { RunTaxPaymentResult } from "./run-duration-payment";
import {
  completeRequiredInstallRun,
  verifyRequiredInstallRunAction,
} from "./required-install-run";
import { assertRunStartEligible } from "./run-start-eligibility";
import { scoredRunStartTagTollTotal } from "./scored-run-start-tag-toll";
import {
  applyRunStartCreditLoss,
  runStartCreditLossForServer,
} from "./run-start-cost-facts";
import type { RunPaymentAction } from "../payment/run-credit-receipt";

export type StartRunActionExecutionHost = {
  state: GameState;
  payment: {
    spendRunnerClick: () => void;
    payRunStartTaxCredits: (legalAction: LegalAction) => RunTaxPaymentResult;
  };
  turn: {
    ensureRunnerTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
  };
  run: {
    sweepNegativeInstalledBreakers?: (action: LegalAction) => void;
    startRun: (
      serverId: Exclude<ServerId, "new_remote">,
      legalAction: LegalAction,
      options?: StartRunOptions,
    ) => void;
    activeRunActionSpendingCapSourceIds: () => CardInstanceId[];
  };
};

export type StartRunActionExecutionResult = {
  handled: boolean;
};

export function handleStartRunActionExecution(
  host: StartRunActionExecutionHost,
  legalAction: LegalAction,
): StartRunActionExecutionResult {
  if (legalAction.type !== "start_run") return { handled: false };
  executeStartRunAction(host, legalAction);
  return { handled: true };
}

export function executeStartRunAction(
  host: StartRunActionExecutionHost,
  legalAction: LegalAction,
): void {
  const serverId = String(legalAction.payload?.serverId) as Exclude<
    ServerId,
    "new_remote"
  >;
  const distinctFortRun = assertRunnerDistinctFortProgrammeRun(
    host.state,
    legalAction,
    serverId,
  );
  assertRunStartEligible(host.state, serverId);
  const flags = host.turn.ensureRunnerTurnFlags();
  const endTurnRunPair = bindRunnerEndRunPairRun(
    host.state,
    legalAction,
    serverId,
  );
  const requiredInstallRun = verifyRequiredInstallRunAction(
    host.state,
    legalAction,
  );
  const pendingSequence = nextMultiServerSuccessSequence(flags);
  const nextSequenceServerId = pendingSequence?.pendingServerIds[0];
  const bodyweightExtraRunPending = flags.successfulRunExtraRunPending === true;
  if (!endTurnRunPair && !requiredInstallRun && bodyweightExtraRunPending) {
    if (
      legalAction.payload?.bonusRunNoClick !== true ||
      !isCardDefinitionId(legalAction.payload?.bonusRunSource) ||
      legalAction.payload?.multiServerSuccessSequenceRun === true
    )
      throw new Error(
        "Das unmittelbare Bodyweight-Fenster erlaubt nur den angebotenen Bonus-Run.",
      );
  } else if (
    !endTurnRunPair &&
    !requiredInstallRun &&
    pendingSequence &&
    nextSequenceServerId
  ) {
    if (
      legalAction.payload?.multiServerSuccessSequenceRun !== true ||
      legalAction.payload?.bonusRunNoClick !== true
    )
      throw new Error(
        "Die offene Run-Sequenz erzwingt den naechsten Data-Fort-Run.",
      );
    if (serverId !== nextSequenceServerId)
      throw new Error(
        "Die offene Run-Sequenz verlangt den naechsten Data Fort.",
      );
    if (
      legalAction.payload?.bonusRunSource !== pendingSequence.sourceDefinitionId
    )
      throw new Error("Die Sequenzquelle passt nicht zur offenen Run-Sequenz.");
  } else if (legalAction.payload?.multiServerSuccessSequenceRun === true) {
    throw new Error("Es ist keine passende Run-Sequenz offen.");
  }
  let runOnlyActionSourceCardId: CardInstanceId | undefined;
  const mandatory = legalAction.payload?.mandatoryRunOnlyAction === true;
  if (mandatory && legalAction.payload?.runOnlyAction !== true)
    throw Error("mandatory_run_action_missing_binding");

  if (legalAction.payload?.runOnlyAction === true) {
    const explicitSourceCardId = String(
      legalAction.payload?.runOnlyActionSourceCardId ??
        legalAction.payload?.cardId ??
        "",
    ) as CardInstanceId;
    if (!explicitSourceCardId)
      throw new Error("Diese Run-Aktion benoetigt eine installierte Quelle.");
    const activeRunActionSpendingCapSourceIds =
      host.run.activeRunActionSpendingCapSourceIds();
    const isMandatory = unusedMandatoryRunnerRunSources(host.state).includes(
      explicitSourceCardId,
    );
    if (
      mandatory !== isMandatory ||
      legalAction.source !== explicitSourceCardId ||
      (!mandatory &&
        !activeRunActionSpendingCapSourceIds.includes(explicitSourceCardId))
    )
      throw new Error("Die Quelle dieser Run-Aktion ist nicht installiert.");
    const used = flags.runOnlyActionUsedSourceIdsThisTurn ?? [];
    if (used.includes(explicitSourceCardId))
      throw new Error("Diese Run-Aktion wurde diesen Zug bereits genutzt.");
    runOnlyActionSourceCardId = explicitSourceCardId;
  }
  const taxPayment = host.payment.payRunStartTaxCredits(legalAction);
  if (taxPayment.handled && taxPayment.paid === false) return;
  if (
    legalAction.payload?.runOnlyAction === true &&
    runOnlyActionSourceCardId
  ) {
    const used = flags.runOnlyActionUsedSourceIdsThisTurn ?? [];
    flags.runOnlyActionUsedSourceIdsThisTurn = [
      ...used,
      runOnlyActionSourceCardId,
    ].sort();
    host.state.runner.clicks += 1;
  }
  const nontraceDamageBreakRestriction = spendHardwareTrashRun(host.state, legalAction, serverId);
  const accessedIceInstallation = payStrengthMarkerCentralRun(
    host.state,
    legalAction,
    serverId,
  );
  if (accessedIceInstallation)
    host.run.sweepNegativeInstalledBreakers?.(legalAction);
  const accessedCardTrashProhibitedBy = payResourceSacrificeRemoteRun(
    host.state,
    legalAction,
    serverId,
  );
  if (host.state.pendingResourceSacrificeRun) return;
  const storedAccessTrashRunGrant = spendStoredAccessTrashRunAction(
    host.state,
    legalAction,
    serverId,
  );
  if (endTurnRunPair) {
    markRunnerEndRunPairRunStarted(host.state, endTurnRunPair, legalAction);
  } else if (distinctFortRun) {
    consumeRunnerDistinctFortProgrammeRun(host.state, legalAction, serverId);
  } else if (requiredInstallRun) {
    completeRequiredInstallRun(host.state);
  } else if (legalAction.payload?.bonusRunNoClick === true) {
    if (
      legalAction.payload?.multiServerSuccessSequenceRun !== true &&
      !distinctFortRun
    ) {
      delete flags.maintenanceBonusRunSource;
      delete flags.runEndBonusRun;
      flags.bonusRunPending = false;
      flags.successfulRunExtraRunPending = false;
      if (bodyweightExtraRunPending)
        flags.successfulRunExtraRunUsedThisTurn = true;
    }
  } else if (
    !accessedIceInstallation &&
    accessedCardTrashProhibitedBy === undefined &&
    !storedAccessTrashRunGrant &&
    !nontraceDamageBreakRestriction
  ) {
    host.payment.spendRunnerClick();
  }
  const startRunOptions: StartRunOptions | undefined =
    legalAction.payload?.multiServerSuccessSequenceRun === true &&
    pendingSequence
      ? { activeSequence: pendingSequence }
      : accessedIceInstallation
        ? { accessedIceInstallation }
        : accessedCardTrashProhibitedBy !== undefined
          ? { accessedCardTrashProhibitedBy }
          : storedAccessTrashRunGrant
            ? { storedAccessTrashRunGrant }
            : nontraceDamageBreakRestriction
              ? { nontraceDamageBreakRestriction }
              : undefined;
  startPaidRun(
    host,
    legalAction,
    serverId,
    startRunOptions,
    Math.max(
      0,
      Math.floor(Number(legalAction.payload?.runStartLossCredits ?? 0)),
    ),
  );
  if (
    legalAction.payload?.runOnlyAction === true &&
    !mandatory &&
    host.state.run
  ) {
    if (!runOnlyActionSourceCardId)
      throw new Error("Diese Run-Aktion benoetigt eine installierte Quelle.");
    const sourceCardId = runOnlyActionSourceCardId;
    host.state.run.runActionSpendingCap = {
      sourceCardInstanceId: sourceCardId,
      limit: 3,
      spent: 0,
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runOnlyActionSourceCardId: sourceCardId,
      runSpendingCap: 3,
      runSpendingCapSpent: 0,
      runActionSpendingCapActive: true,
    };
  }
}

/** Finish only the paid suffix. Never re-enter tax, click or sacrifice payment. */
export function resumeResourceSacrificeRun(
  host: StartRunActionExecutionHost,
  action: RunPaymentAction,
): void {
  const { state } = host;
  const pending = state.pendingResourceSacrificeRun;
  if (!pending) return;
  if (state.winner) {
    delete state.pendingResourceSacrificeRun;
    return;
  }
  if (
    state.pendingRunnerOwnDepartureDamage || state.pendingRunnerDeparturePayments ||
    state.pendingRunnerDepartureReactions || state.pendingChoice ||
    state.eventModificationWindow || state.replacementWindow || state.imminentEvent || state.pendingFirstDamageRewards
  ) return;
  const error = paidResourceRunBindingError(state);
  if (error) throw Error(error);
  const { sourceDefinitionId, paidResourceDefinitionId, serverId } = pending;
  // The shared run core revalidates the current fort and all start locks.
  delete state.pendingResourceSacrificeRun;
  if (action.payload?.resourceSacrificeRemoteRunStage === "paid")
    action.payload.resourceSacrificeRemoteRunStage = "direct";
  else
    action.resumedResourceRun = { sourceDefinitionId, paidResourceDefinitionId };
  startPaidRun(host, action, serverId, { accessedCardTrashProhibitedBy: sourceDefinitionId },
    runStartCreditLossForServer(state, serverId).amount,
  );
}

function startPaidRun(
  host: StartRunActionExecutionHost,
  legalAction: LegalAction,
  serverId: Exclude<ServerId, "new_remote">,
  startRunOptions: StartRunOptions | undefined,
  runStartLossCredits: number,
): void {
  const payScoredToll = scoredRunStartTagTollTotal(host.state) > 0;
  if (runStartLossCredits > 0 && payScoredToll)
    applyRunStartCreditLoss(
      host.state,
      legalAction,
      serverId,
      runStartLossCredits,
    );
  host.run.startRun(serverId, legalAction, startRunOptions);
  if (runStartLossCredits > 0 && !payScoredToll)
    applyRunStartCreditLoss(
      host.state,
      legalAction,
      serverId,
      runStartLossCredits,
    );
}

function nextMultiServerSuccessSequence(
  flags: NonNullable<GameState["runnerTurnFlags"]>,
): MultiServerSuccessSequenceState | undefined {
  return flags.pendingSequences?.find(
    (sequence) =>
      sequence.kind === "multi_server_success_sequence" &&
      sequence.pendingServerIds.length > 0,
  );
}
