import {
  restrictedInstallWindowGrant,
  PASS_RESTRICTED_INSTALL_WINDOW,
} from "../mechanics/restricted-install-paid-window";
import { restrictedInstallPayload } from "./state/restricted-action-grants";
import { isChoiceSourceOf } from "@netgrid/shared";
import { startSelectiveVirusRemovalActions } from "./play/corp-selective-virus-removal";
import { visibleRunnerLicenseEncounterBreakQuote } from "./view/runner-license-encounter-break-quote";
import { visibleRunnerLicenseRdDeckPressureQuote } from "./view/runner-license-rd-deck-pressure-quote";
import { visibleRunnerAgendaSubtypePreparationQuote } from "./view/runner-agenda-subtype-preparation-quote";
import { visibleRunnerTagClearInstallationQuote } from "./view/runner-tag-clear-installation-quote";
import { visibleProtectedRunInstallationQuote } from "./view/protected-run-installation-quote";
import { bindCorpOperationSurchargeOffers } from "./payment/corp-operation-surcharge";
import {
  projectPreparedIceReserve,
  resolveIceReserveLifecycle,
  iceReserveInstallDestinations,
} from "./install/corp-ice-reserve-lifecycle";
import { projectRootRezCostAfterInstall } from "./payment/root-support-post-install-rez-quote";
import { corpIcePostInstallRezProjectionPayload } from "./payment/corp-rez-cost";
import type { CardInstanceId, ServerId } from "@netgrid/shared";
import { normalHqIceInstallIndexes } from "./install/corp-ice-placement";
import { canInstallCorpIceInServer } from "./install/corp-ice-install-restrictions";
import { installUpgradeExchangeSelection } from "./install/corp-upgrade-exchange";
import { visibleCorpIceReserveQuote } from "./view/corp-ice-reserve-quote";
import { finalizeCorpIceInstallAfterExternalPayment } from "./install/install-card";
import { bindRunnerInstalledCardCostQuote } from "./view/runner-installed-card-cost-quote";
import { runnerDrainingBreakPreparation } from "./view/runner-draining-break-preparation";
import { runnerBreakerSourceCostQuote } from "./view/runner-breaker-source-cost-quote";
import { strengthCounterTransferActions } from "./run/strength-counter-transfer-actions";
import { visibleRunnerSelfDamageEconomyQuote } from "./view/runner-self-damage-economy-quote";
import { visibleRunnerProgramPreservationQuote } from "./view/runner-program-preservation-quote";
import { visibleRunnerProgramSearchPreparationQuote } from "./view/runner-program-search-preparation-quote";
import { visibleRunnerTagCreditExchangeQuote } from "./view/runner-tag-credit-exchange-quote";
import { visibleRunnerPostPassDerezQuote } from "./view/runner-post-pass-derez-quote";
import { visibleRunnerTagActionQuote } from "./view/runner-tag-action-quote";
import { visibleRunnerNormalMaintenancePreparationQuote } from "./view/runner-normal-maintenance-preparation-quote";
import { visibleRunnerInstallationRewardQuote } from "./view/runner-installation-reward-quote";
import { visibleCorpHandPreparationQuote } from "./view/corp-hand-preparation-quote";
import { visibleCorpScoreDrawQuote } from "./view/corp-score-draw-quote";
import { visibleRunnerInstallDiscountQuote } from "./view/runner-install-discount-quote";
import { visibleRunnerTrashCostReductionQuote } from "./view/runner-trash-cost-reduction-quote";
import { visibleRunnerPreEncounterInstallQuote } from "./view/runner-pre-encounter-install-quote";
import { visibleRunnerInitialPoolInstallQuote } from "./view/runner-initial-pool-install-quote";
import { visibleCorpIceSaleQuote } from "./view/visible-corp-ice-sale-quote";
import { projectLegalActionForQuote } from "./action-quote-projection";
import { visibleRunnerPrivateRdOrderQuote } from "./view/runner-private-rd-order-quote";
import { runnerDrawTaxQuote } from "./view/runner-draw-tax-quote";
import {
  quoteCorpDrawOperationZoneTransition,
  corpZoneTransitionProjectionPayload,
} from "./hidden-zone/corp-zone-transition-projection";
import type { EncounterSpecialWindowHost } from "./run/encounter-special-windows";
import { visibleCorpRootToHqQuote } from "./view/visible-corp-root-to-hq-quote";
import { visibleStoredAccessLimitQuote } from "./view/visible-stored-access-limit-quote";
import { quoteCorpAccessRecovery } from "./hidden-zone/corp-access-recovery";
import { bindRunEncounterProjectionQuote } from "./view/run-encounter-projection-quote";
import { quoteCorpAdvancementSacrifice } from "./view/corp-advancement-sacrifice-quote";
import { visibleRunnerMaintenanceHandRepairQuote } from "./view/runner-maintenance-hand-repair-quote";
import {
  invalidateEngineFactFrame,
  readEngineFactInFrame,
  selectExistingEngineFactInFrame,
} from "./engine-fact-frame";
import {
  visibleEconomyRootInstallationPrice,
  visibleRootRezPreparationQuote,
} from "./view/visible-root-rez-preparation-quote";
import { quoteCorpInstallDrawHorizon } from "./install/corp-install-draw-projection";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install/install-card";
import { visibleCorpRezStateCostQuote } from "./view/visible-corp-rez-state-cost-quote";
import { visibleTrashProtectionQuote } from "./view/visible-trash-protection-quote";
import { visibleRunnerEncounterIceStrengthQuote } from "./view/runner-encounter-ice-strength-quote";
import { visibleRunnerStrengthBoostQuote } from "./view/runner-strength-boost-quote";
import { buildPreEncounterInstallActions } from "./run/pre-encounter-install-actions";
import type {
  ChoiceRequest,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  isApproachIceExposeViewingWindowOpen,
  isApproachIceExposeWindowOpen,
  runnerApproachIceExposeActions,
  runnerApproachIceExposeViewingActions,
  type EncounterEntryHost,
} from "./run/encounter-entry";
import {
  buildRunnerEncounterActions,
  buildRunnerMovementActions,
  type RunnerEncounterActionHost,
} from "./run/encounter-actions";
import {
  buildCorpPostPassIceReturnToHqActions,
  buildRunnerPostPassFutureStrengthActions,
  type RunMovementHost,
} from "./run/run-movement";
import {
  buildCorpApproachActions,
  buildCorpRunRootRezWindowActions,
  buildCorpTraceSelfRezActions,
  isCorpRunRootRezWindowOpen,
  type RunRezWindowHost,
} from "./run/run-rez-window";
import {
  buildRunnerAccessActions,
  runnerAgendaProgramInstallMemoryReachable,
  type RunnerAccessActionHost,
} from "./access/access-actions";
import {
  buildRunnerAccessStartCardImplementationActions,
  buildCorpDuringRunCardImplementationActions,
  buildCorpEncounterCardImplementationActions,
  buildCorpTraceCardImplementationActions,
  buildRunnerCostPenaltySupportCardImplementationActions,
  type RunCardImplementationActionHost,
} from "./run/card-implementation-run-actions";
import {
  buildCorpMainActions,
  type CorpMainOfferScope,
  type CorpMainActionGenerationHost,
} from "./turn/corp-main-actions";
import {
  buildRunnerMainActions,
  buildRunnerRestrictedInstallPaidActions,
  type RunnerMainActionGenerationHost,
} from "./turn/runner-main-actions";
import { runnerCostPenaltySupportOriginalActionReady } from "./payment/runner-payment-support";
import { buildLegalAction } from "./turn/action-builders";
import { visibleTemporaryIceStrengthPulseQuote } from "./view/visible-ice-strength-pulse-quote";
import { cloneGameStateForAction } from "./apply-action-state";
import { visibleEncounterStrengthPreparationQuote } from "./view/visible-encounter-strength-preparation-quote";
import { visibleIceCounterRepairQuote } from "./view/visible-ice-counter-repair-quote";

import { visibleMaintenanceAccessQuote } from "./view/visible-maintenance-access-quote";
import { visibleCorpAccessDamagePaymentQuote } from "./view/visible-corp-access-damage-payment-quote";
import { visibleMaintenancePreparationQuote } from "./view/visible-maintenance-preparation-quote";
import { bindRunnerIncomeRunPreparation } from "./view/runner-income-run-preparation";
import { visibleMaintenanceIncomeRepairQuote } from "./view/visible-maintenance-income-repair-quote";
import { visibleIceMaintenanceRepairQuote } from "./view/visible-ice-maintenance-repair-quote";
import { maintenanceAccessProtectionActions } from "./access/maintenance-access-protection";
import { prepaidRunPaymentContinuationAction } from "./card-implementation/prepaid-run-route";
import { quoteCorpIceRezPayment } from "./payment/corp-ice-rez-payment";
import { quoteCorpIceRezReservePreparation } from "./payment/corp-ice-rez-reserve-preparation";
import { runnerHostedCreditReservationActions } from "./payment/runner-hosted-credit-reservation";

type HostFn<T = unknown> = () => T;

export type LegalActionGenerationHost = {
  state: GameState;
  actions: {
    buildMandatoryDrawAction: HostFn<LegalAction>;
    buildChoiceAction: (choice: ChoiceRequest) => LegalAction;
    buildPurgeableRunnerVirusPurgeAction: HostFn<LegalAction>;
    corpRunnerActionPaidWindowActions: HostFn<LegalAction[]>;
    runnerRunSpecialEffectActions: HostFn<LegalAction[]>;
    resolveActivatedAbilityForQuote: (action: LegalAction) => boolean;
    cardPreparationForQuote: (action: LegalAction) => void;
    executeCorpProjectionAction?: (
      action: LegalAction,
      selectedChoices?: string[],
    ) => void;
    installCorpRootForQuote: (action: LegalAction) => void;
    rezCorpRootForQuote: (sourceId: string, action?: LegalAction) => void;
    rezCorpIceForQuote?: (sourceId: string, action: LegalAction) => void;
  };
  counters: {
    purgeableRunnerVirusCounterTotal: HostFn<number>;
  };
  hosts: {
    installCardHost: HostFn<InstallCardHost>;
    encounterSpecialWindowHost: HostFn<EncounterSpecialWindowHost>;
    corpMainActionGenerationHost: HostFn<CorpMainActionGenerationHost>;
    runnerMainActionGenerationHost: HostFn<RunnerMainActionGenerationHost>;
    runnerEncounterActionHost: HostFn<RunnerEncounterActionHost>;
    encounterEntryHost: HostFn<EncounterEntryHost>;
    runRezWindowHost: HostFn<RunRezWindowHost>;
    runMovementHost: HostFn<RunMovementHost>;
    runCardImplementationActionHost: HostFn<RunCardImplementationActionHost>;
    runnerAccessActionHost: HostFn<RunnerAccessActionHost>;
  };
};

import { buildRunnerGripProgramInstallActions } from "./turn/runner-program-install-offers";
import { buildRunnerGripHardwareInstallActions } from "./turn/runner-hardware-install-offers";

/** Effect-granted installations use the same host, MU, payment and target owners. */
export function runnerGripInstallActionsForEffect(
  state: GameState,
  hardwareBundleDiscount = 0,
): LegalAction[] {
  if (!defaultHostFactory) throw Error("runner_grip_install_host_missing");
  const host = defaultHostFactory(state).hosts.runnerMainActionGenerationHost();
  return state.runner.grip.flatMap((id) => [
    ...buildRunnerGripProgramInstallActions(host, id, { spendAction: false }),
    ...buildRunnerGripHardwareInstallActions(host, id, false),
    ...(hardwareBundleDiscount > 0
      ? buildRunnerGripHardwareInstallActions(
          host,
          id,
          false,
          "grip",
          hardwareBundleDiscount,
        )
      : []),
  ]);
}

export function heapProgramInstallActionsForEffect(
  state: GameState,
  discount: number,
) {
  if (!defaultHostFactory || !Number.isSafeInteger(discount) || discount < 0)
    throw Error("heap_install_binding_invalid");
  const host = defaultHostFactory(state).hosts.runnerMainActionGenerationHost();
  return state.runner.heap
    .flatMap((id) =>
      buildRunnerGripProgramInstallActions(host, id, {
        spendAction: false,
        from: "heap",
        heapDiscount: discount,
        availableCostPenaltyCredits: 0,
      }),
    )
    .filter((x) => !x.payload?.runnerProgramTrashBeforeInstall);
}
export function runnerReserveTradeInstallActions(
  state: GameState,
  targetId: CardInstanceId,
): LegalAction[] {
  if (!defaultHostFactory) throw Error("reserve_trade_install_host_missing");
  const host = defaultHostFactory(state).hosts.runnerMainActionGenerationHost();
  return [
    ...buildRunnerGripProgramInstallActions(host, targetId, {
      spendAction: false,
      from: "program_reserve",
    }),
    ...buildRunnerGripHardwareInstallActions(
      host,
      targetId,
      false,
      "reserve_trade",
    ),
  ];
}

function projectCurrentCardPreparationForQuote(
  state: GameState,
  action: LegalAction,
): GameState {
  if (!defaultHostFactory) throw Error("card_preparation_quote_host_missing");
  const projected = cloneGameStateForAction(state);
  defaultHostFactory(projected).actions.cardPreparationForQuote(
    structuredClone(action),
  );
  return projected;
}

// Use the normal HQ placement and payment owners on a fixed board. This
// is a price only, without generating a command in the Runner's window.
export function quoteSingleHqIcePlacement(
  state: GameState,
  source: CardInstanceId,
  serverId: ServerId,
) {
  if (!defaultHostFactory) throw Error("install_projection_host_missing");
  const host = defaultHostFactory(state).hosts.corpMainActionGenerationHost();
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (
    !server ||
    !state.corp.hq.includes(source) ||
    !canInstallCorpIceInServer(host.cards.definitionFor(state, source), server) ||
    normalHqIceInstallIndexes(state, source, server.ice.length).length !== 1
  )
    return;
  const { totalCost } = host.install.corpIceInstallTotalCost(
    state,
    source,
    server,
  );
  if (totalCost <= state.corp.credits) return totalCost;
}

let defaultHostFactory:
  | ((state: GameState) => LegalActionGenerationHost)
  | undefined;

export function configureLegalActionGenerationHost(
  hostFactory: (state: GameState) => LegalActionGenerationHost,
): void {
  defaultHostFactory = hostFactory;
  invalidateEngineFactFrame();
}

export function getLegalActions(state: GameState, side: Side): LegalAction[] {
  return readLegalActions(state, side, (offers) => offers);
}

const boardContinuationKey = "corp-board-continuation";

/** Native offers for an owned branch that can only develop or score a
 * card, inspect the board or end the turn. Never a player or planner menu. */
export function corpBoardContinuationActions(
  state: GameState,
): LegalAction[] {
  if (!defaultHostFactory)
    throw new Error("LegalAction-Host ist nicht initialisiert.");
  return buildLegalActions(
    defaultHostFactory(state),
    "corp",
    "board_continuation",
  );
}

/** The end of this exact branch may be submitted through applyAction. */
export function currentCorpBoardContinuationActions(state: GameState) {
  return readEngineFactInFrame(state, boardContinuationKey, () =>
    corpBoardContinuationActions(state),
  );
}

export function findCurrentLegalAction(
  state: GameState,
  side: Side,
  actionId: LegalAction["actionId"],
): LegalAction | undefined {
  const find = (offers: LegalAction[]) =>
    offers.find((offer) => offer.actionId === actionId);
  if (side === "corp") {
    // Only the native end offer can be executed from a risk board. Other
    // offers (e.g. maintenance preparation) may quote the full HQ menu.
    const bound = selectExistingEngineFactInFrame(
      state,
      boardContinuationKey,
      find,
    );
    if (bound?.type === "end_turn") return bound;
  }
  return readLegalActions(state, side, find);
}

function readLegalActions<T>(
  state: GameState,
  side: Side,
  select: (offers: LegalAction[]) => T,
): T {
  if (!defaultHostFactory)
    throw new Error("LegalAction-Host ist nicht initialisiert.");
  const hostFactory = defaultHostFactory;
  return readEngineFactInFrame(
    state,
    JSON.stringify(["legal", typeof side, side]),
    () => buildLegalActions(hostFactory(state), side),
    select,
  );
}

export function legalActionsFor(state: GameState, side: Side): LegalAction[] {
  return getLegalActions(state, side);
}

/** The existing activated-ability resolver runs only on an isolated clone.
 * No action enumeration, event emission, RNG or live transition is substituted. */
export function projectCurrentActivatedAbilityForQuote(
  state: GameState,
  action: LegalAction,
): GameState {
  if (!defaultHostFactory)
    throw new Error("LegalAction-Host ist nicht initialisiert.");
  const projected = cloneGameStateForAction(state);
  if (
    !defaultHostFactory(projected).actions.resolveActivatedAbilityForQuote(
      structuredClone(action),
    )
  )
    throw new Error(
      "Current activated ability quote has no canonical resolver.",
    );
  return projected;
}

function buildRunnerActionsForCostPenaltySupportWindow(
  host: LegalActionGenerationHost,
): LegalAction[] {
  const { state } = host;
  if (state.run?.pendingEncounterEntryIceId) {
    const window = state.runnerCostPenaltySupportWindow;
    if (window?.originalActionId !== "r5" || window.kind !== "cost")
      throw new Error(
        "Der ausstehende Encounter-Eintritt hat keine passende Zahlungsbindung.",
      );
    return [
      buildLegalAction(
        state,
        "runner",
        "continue_run",
        "Encounter-Eintritt fortsetzen",
        "game_rule",
      ),
    ];
  }
  if (state.run?.hiddenRunnerResourceAccessStartServerId)
    return buildRunnerAccessStartCardImplementationActions(
      host.hosts.runCardImplementationActionHost(),
    ).legalActions;
  if (state.pendingChoice)
    return state.pendingChoice.side === "runner"
      ? [host.actions.buildChoiceAction(state.pendingChoice)]
      : [];
  if (state.strengthCounterTransfer)
    return strengthCounterTransferActions(state, "runner");
  const prepaidRun = prepaidRunPaymentContinuationAction(state);
  if (prepaidRun) return [prepaidRun];
  if (state.run?.postPassCancellableFutureIceStrength)
    return buildRunnerPostPassFutureStrengthActions(
      host.hosts.runMovementHost(),
    );
  if (state.run?.postPassPayOrEndRun)
    return buildRunnerMovementActions(host.hosts.runnerEncounterActionHost())
      .legalActions;
  if (state.timingPoint === "runner_action.main")
    return buildRunnerMainActions(host.hosts.runnerMainActionGenerationHost());
  if (state.timingPoint === "run.approach_ice") {
    if (state.run?.preEncounterInstallWindow)
      return buildPreEncounterInstallActions(
        host.hosts.runnerMainActionGenerationHost(),
      );
    const encounterEntryHost = host.hosts.encounterEntryHost();
    if (isApproachIceExposeViewingWindowOpen(encounterEntryHost))
      return runnerApproachIceExposeViewingActions(encounterEntryHost);
    if (isApproachIceExposeWindowOpen(encounterEntryHost))
      return runnerApproachIceExposeActions(encounterEntryHost);
    return [];
  }
  if (state.timingPoint === "run.encounter_ice")
    return [
      ...buildRunnerEncounterActions(host.hosts.runnerEncounterActionHost())
        .legalActions,
      ...host.actions.runnerRunSpecialEffectActions(),
    ];
  if (state.timingPoint === "run.jack_out_window") {
    if (isCorpRunRootRezWindowOpen(host.hosts.runRezWindowHost())) return [];
    return [
      ...buildRunnerMovementActions(host.hosts.runnerEncounterActionHost())
        .legalActions,
      ...host.actions.runnerRunSpecialEffectActions(),
    ];
  }
  if (state.timingPoint === "run.movement_rez_window") return [];
  if (state.timingPoint === "access.resolve_card")
    return buildRunnerAccessActions(host.hosts.runnerAccessActionHost())
      .legalActions;
  return [];
}

function buildLegalActionsUnchecked(
  host: LegalActionGenerationHost,
  side: Side,
  onlyCorpRootRezSourceId?: LegalAction["source"],
  scope: CorpMainOfferScope = "all",
): LegalAction[] {
  const { state } = host;
  if (state.winner || state.phase === "game_over") return [];
  const runnerCostPenaltySupportWindow = state.runnerCostPenaltySupportWindow;
  if (runnerCostPenaltySupportWindow)
    return side === "runner"
      ? [
          ...buildRunnerCostPenaltySupportCardImplementationActions(
            host.hosts.runCardImplementationActionHost(),
          ).legalActions,
          ...buildRunnerActionsForCostPenaltySupportWindow(host)
            .filter(
              (action) =>
                action.actionId ===
                  runnerCostPenaltySupportWindow.originalActionId &&
                runnerCostPenaltySupportOriginalActionReady(state),
            )
            .map((action) => ({
              ...action,
              label: `Ohne weiteren Bank-Support fortfahren: ${action.label}`,
              payload: {
                ...(action.payload ?? {}),
                runnerCostPenaltySupportContinuation: true,
                runnerCostPenaltySupportWindowId:
                  runnerCostPenaltySupportWindow.windowId,
              },
            })),
        ]
      : [];
  if (state.run?.hiddenRunnerResourceAccessStartServerId)
    return side === "runner"
      ? buildRunnerAccessStartCardImplementationActions(
          host.hosts.runCardImplementationActionHost(),
        ).legalActions
      : [];
  if (
    state.pendingChoice &&
    side === "corp" &&
    state.trace?.status === "corp_bid" &&
    state.pendingChoice.side === "corp"
  )
    return [
      ...buildCorpTraceSelfRezActions(host.hosts.runRezWindowHost()),
      ...buildCorpTraceCardImplementationActions(
        host.hosts.runCardImplementationActionHost(),
      ).legalActions,
      host.actions.buildChoiceAction(state.pendingChoice),
    ];
  if (state.pendingChoice)
    return side === state.pendingChoice.side
      ? [host.actions.buildChoiceAction(state.pendingChoice)]
      : [];
  if (state.strengthCounterTransfer)
    return strengthCounterTransferActions(state, side);
  const maintenanceActions = maintenanceAccessProtectionActions(state);
  if (maintenanceActions) return side === "corp" ? maintenanceActions : [];
  if (state.run?.corpPostPassIceReturnToHq)
    return side === "corp"
      ? buildCorpPostPassIceReturnToHqActions(host.hosts.runMovementHost())
      : [];
  if (state.run?.postPassCancellableFutureIceStrength)
    return side === "runner"
      ? buildRunnerPostPassFutureStrengthActions(host.hosts.runMovementHost())
      : [];
  if (state.run?.postPassPayOrEndRun)
    return side === "runner"
      ? buildRunnerMovementActions(host.hosts.runnerEncounterActionHost())
          .legalActions
      : [];
  if (state.runnerVirusPurgeWindow)
    return side === "corp" &&
      host.counters.purgeableRunnerVirusCounterTotal() > 0
      ? [host.actions.buildPurgeableRunnerVirusPurgeAction()]
      : [];
  const grant = restrictedInstallWindowGrant(state);
  if (grant?.paidInstallWindow) {
    if (side !== grant.paidInstallWindow.priority) return [];
    const actions = side === "corp"
      ? buildCorpMainActions(host.hosts.corpMainActionGenerationHost(), onlyCorpRootRezSourceId)
      : buildRunnerRestrictedInstallPaidActions(host.hosts.runnerMainActionGenerationHost());
    // An existing mandatory private offer must be resolved at its own owner,
    // before a paid-window pass or another installation is possible.
    if (onlyCorpRootRezSourceId !== undefined ||
        (side === "corp" && state.actionEconomy?.pendingOffer?.side === "corp"))
      return actions;
    actions.push(buildLegalAction(state, side, "trigger_ability", "Priorität abgeben", "game_rule", [], {
      actionEconomyAbility: PASS_RESTRICTED_INSTALL_WINDOW,
      sourceDefinitionId: grant.sourceDefinitionId,
      ...restrictedInstallPayload(grant),
    }));
    return actions;
  }
  const sharedRunWindow =
    state.timingPoint === "run.approach_ice" ||
    state.timingPoint === "run.jack_out_window" ||
    state.timingPoint === "run.movement_rez_window";
  const inactiveCorpRunnerActionPaidWindow =
    state.timingPoint === "runner_action.main" && side === "corp";
  const inactiveCorpEncounterPaidWindow =
    state.timingPoint === "run.encounter_ice" && side === "corp";
  if (
    side !== state.activeSide &&
    !sharedRunWindow &&
    !inactiveCorpRunnerActionPaidWindow &&
    !inactiveCorpEncounterPaidWindow
  )
    return [];

  // Pending start offers own the window until the last source is answered.
  const corpDraw = state.timingPoint === "corp_draw.mandatory_draw";
  if (corpDraw && state.actionEconomy?.pendingOffer?.side !== "corp") {
    return side === "corp"
      ? [...startSelectiveVirusRemovalActions(state), host.actions.buildMandatoryDrawAction()]
      : [];
  }

  if (corpDraw || state.timingPoint === "corp_action.main")
    return side === "corp"
      ? buildCorpMainActions(
          host.hosts.corpMainActionGenerationHost(),
          onlyCorpRootRezSourceId,
          scope,
        )
      : [];
  if (state.timingPoint === "runner_action.main") {
    if (side === "runner")
      return buildRunnerMainActions(
        host.hosts.runnerMainActionGenerationHost(),
      );
    return side === "corp" && !state.runnerTurnFlags?.runnerEndTurnCommitted
      ? host.actions.corpRunnerActionPaidWindowActions()
      : [];
  }
  if (state.timingPoint === "run.approach_ice") {
    if (state.run?.preEncounterInstallWindow)
      return side === "runner"
        ? buildPreEncounterInstallActions(
            host.hosts.runnerMainActionGenerationHost(),
          )
        : [];
    const encounterEntryHost = host.hosts.encounterEntryHost();
    if (isApproachIceExposeViewingWindowOpen(encounterEntryHost))
      return side === "runner"
        ? runnerApproachIceExposeViewingActions(encounterEntryHost)
        : [];
    if (isApproachIceExposeWindowOpen(encounterEntryHost))
      return side === "runner"
        ? runnerApproachIceExposeActions(encounterEntryHost)
        : [];
    return side === "corp"
      ? [
          ...buildCorpApproachActions(host.hosts.runRezWindowHost()),
          ...buildCorpDuringRunCardImplementationActions(
            host.hosts.runCardImplementationActionHost(),
          ).legalActions,
        ]
      : [];
  }
  if (state.timingPoint === "run.encounter_ice") {
    const corpActions = buildCorpEncounterCardImplementationActions(
      host.hosts.runCardImplementationActionHost(),
    ).legalActions;
    if (side === "runner")
      return corpActions.length > 0
        ? []
        : [
            ...buildRunnerEncounterActions(
              host.hosts.runnerEncounterActionHost(),
            ).legalActions,
            ...host.actions.runnerRunSpecialEffectActions(),
          ];
    return side === "corp" ? corpActions : [];
  }
  if (state.timingPoint === "run.jack_out_window") {
    const corpWindowOpen = isCorpRunRootRezWindowOpen(
      host.hosts.runRezWindowHost(),
    );
    if (side === "corp")
      return corpWindowOpen
        ? [
            ...buildCorpRunRootRezWindowActions(host.hosts.runRezWindowHost()),
            ...buildCorpDuringRunCardImplementationActions(
              host.hosts.runCardImplementationActionHost(),
            ).legalActions,
          ]
        : [];
    if (corpWindowOpen) return [];
    return side === "runner"
      ? [
          ...buildRunnerMovementActions(host.hosts.runnerEncounterActionHost())
            .legalActions,
          ...host.actions.runnerRunSpecialEffectActions(),
        ]
      : [];
  }
  if (state.timingPoint === "run.movement_rez_window") {
    if (side !== "corp") return [];
    if (!isCorpRunRootRezWindowOpen(host.hosts.runRezWindowHost())) return [];
    return [
      ...buildCorpRunRootRezWindowActions(host.hosts.runRezWindowHost()),
      ...buildCorpDuringRunCardImplementationActions(
        host.hosts.runCardImplementationActionHost(),
      ).legalActions,
    ];
  }
  if (state.timingPoint === "access.resolve_card")
    return side === "runner"
      ? buildRunnerAccessActions(host.hosts.runnerAccessActionHost())
          .legalActions
      : [];
  return [];
}

export function buildLegalActions(
  host: LegalActionGenerationHost,
  side: Side,
  scope: CorpMainOfferScope = "all",
): LegalAction[] {
  const raw = buildLegalActionsUnchecked(host, side, undefined, scope);
  const actions =
    side === "corp" ? bindCorpOperationSurchargeOffers(host.state, raw) : raw;
  if (side === "runner") {
    bindRunnerIncomeRunPreparation(
      host.state,
      actions,
      (projected) => {
        if (!defaultHostFactory)
          throw Error("income_run_preparation_host_missing");
        return buildRunnerMainActions(
          defaultHostFactory(projected).hosts.runnerMainActionGenerationHost(),
        );
      },
      projectCurrentActivatedAbilityForQuote,
    );
  }
  // Change payment instructions only while the Runner can actually act;
  // mandatory choices and the Corp's reaction windows retain their ownership.
  if (
    side === "runner" &&
    actions.length > 0 &&
    !host.state.pendingChoice &&
    !host.state.runnerTurnFlags?.runnerEndTurnCommitted &&
    !host.state.runnerCostPenaltySupportWindow &&
    [
      "runner_action.main",
      "run.encounter_ice",
      "run.jack_out_window",
      "access.resolve_card",
    ].includes(host.state.timingPoint)
  )
    actions.push(...runnerHostedCreditReservationActions(host.state));
  for (const action of actions) {
    const accessDamagePayment = visibleCorpAccessDamagePaymentQuote(
      host.state,
      action,
    );
    if (accessDamagePayment)
      action.corpAccessDamagePaymentQuote = accessDamagePayment;
    const choice = host.state.pendingChoice;
    if (
      action.side === "corp" &&
      action.type === "resolve_choice" &&
      isChoiceSourceOf(choice?.source, "p3_35.access_payment") &&
      choice.options.some((entry) => /^pay_[1-9]\d*$/.test(entry.id))
    ) {
      action.corpAccessDamagePaymentOptionQuotes = choice.options.flatMap(
        (entry) => {
          if (!/^pay_[1-9]\d*$/.test(entry.id)) return [];
          const quote = visibleCorpAccessDamagePaymentQuote(
            host.state,
            action,
            entry.id,
          );
          if (!quote) throw Error("missing_access_damage_package_quote");
          return [quote];
        },
      );
    }
    const scoreDraw = visibleCorpScoreDrawQuote(host.state, action, (state) =>
      getLegalActions(state, "runner"),
    );
    if (scoreDraw) action.corpScoreDrawQuote = scoreDraw;
    const tagQuote = visibleRunnerTagActionQuote(
      host.state,
      action,
      getLegalActions,
    );
    if (tagQuote) action.runnerTagActionQuote = tagQuote;
    const selfDamage = visibleRunnerSelfDamageEconomyQuote(
      host.state,
      action,
      getLegalActions,
    );
    if (selfDamage) action.runnerSelfDamageEconomyQuote = selfDamage;
    const programPreservation = visibleRunnerProgramPreservationQuote(
      host.state,
      action,
      getLegalActions,
    );
    if (programPreservation)
      action.runnerProgramPreservationQuote = programPreservation;
    const exchange = visibleRunnerTagCreditExchangeQuote(host.state, action);
    if (exchange) action.runnerTagCreditExchangeQuote = exchange;
    if (action.side === "runner" && action.type === "start_run") {
      const sources = [
        ...host.state.runner.rig.programs,
        ...host.state.runner.rig.hardware,
        ...host.state.runner.rig.resources,
      ];
      const quotes = sources
        .map((id) =>
          visibleRunnerTagCreditExchangeQuote(host.state, action, id),
        )
        .filter((q) => q !== undefined);
      if (quotes.length) action.runnerTagCreditExchangeRunQuotes = quotes;
    }
    const installationReward = visibleRunnerInstallationRewardQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("installation_reward_quote_host_missing");
        return buildLegalActionsUnchecked(defaultHostFactory(state), "runner");
      },
    );
    if (installationReward)
      action.runnerInstallationRewardQuote = installationReward;
    const licenseBreak = visibleRunnerLicenseEncounterBreakQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("license_encounter_break_quote_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(state),
          state.pendingChoice?.side ?? state.activeSide,
        );
      },
    );
    if (licenseBreak) action.runnerLicenseEncounterBreakQuote = licenseBreak;
    const licenseRdPressure = visibleRunnerLicenseRdDeckPressureQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("license_rd_deck_pressure_host_missing");
        return buildLegalActionsUnchecked(defaultHostFactory(state), "runner");
      },
    );
    if (licenseRdPressure)
      action.runnerLicenseRdDeckPressureQuote = licenseRdPressure;
    const agendaSubtypePrep = visibleRunnerAgendaSubtypePreparationQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("agenda_subtype_preparation_quote_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(state),
          state.pendingChoice?.side ?? state.activeSide,
        );
      },
    );
    if (agendaSubtypePrep)
      action.runnerAgendaSubtypePreparationQuote = agendaSubtypePrep;
    const tagClearInstallation = visibleRunnerTagClearInstallationQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("tag_clear_installation_quote_host_missing");
        return buildLegalActionsUnchecked(defaultHostFactory(state), "runner");
      },
    );
    if (tagClearInstallation)
      action.runnerTagClearInstallationQuote = tagClearInstallation;
    const protectedRunInstallation = visibleProtectedRunInstallationQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("protected_run_installation_quote_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(state),
          state.activeSide,
        );
      },
    );
    if (protectedRunInstallation)
      action.runnerProtectedRunInstallationQuote = protectedRunInstallation;
    const maintenanceDraw = visibleRunnerNormalMaintenancePreparationQuote(
      host.state,
      action,
      () => projectLegalActionForQuote(host.state, action),
      (before, repair, paid) => {
        const q = visibleRunnerPostPassDerezQuote(
          before,
          repair,
          (state) => {
            if (!defaultHostFactory)
              throw Error("funded_repair_function_host_missing");
            return defaultHostFactory(state).hosts.encounterSpecialWindowHost();
          },
          () => paid,
        );
        if (!q) return;
        if (!q.complete) return { complete: false, reason: q.reason };
        return {
          complete: true,
          facts: {
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            capabilityId: q.capabilityId,
            cost: q.cost,
            outcomes: q.outcomes,
          },
        };
      },
    );
    if (maintenanceDraw)
      action.runnerNormalMaintenancePreparationQuote = maintenanceDraw;
    const sale = visibleCorpIceSaleQuote(host.state, action, (state, id) => {
      if (!defaultHostFactory)
        throw Error("corp_ice_sale:missing_projection_host");
      return buildLegalActionsUnchecked(defaultHostFactory(state), "corp", id);
    });
    if (sale) action.corpIceSaleQuote = sale;
    const handPreparation = visibleCorpHandPreparationQuote(
      host.state,
      action,
      (state, sourceId) => {
        if (!defaultHostFactory)
          throw Error("corp_hand_preparation_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(state),
          "corp",
          sourceId,
        ).find(
          (offer) => offer.type === "rez_card" && offer.source === sourceId,
        );
      },
    );
    if (handPreparation) action.corpHandPreparationQuote = handPreparation;
    const installDiscount = visibleRunnerInstallDiscountQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("runner_install_discount_host_missing");
        return buildLegalActionsUnchecked(defaultHostFactory(state), "runner");
      },
    );
    if (installDiscount) action.runnerInstallDiscountQuote = installDiscount;
    const trashReduction = visibleRunnerTrashCostReductionQuote(
      host.state,
      action,
    );
    if (trashReduction)
      action.payload = {
        ...action.payload,
        runnerTrashCostReductionQuoteJson: JSON.stringify(trashReduction),
      };
    const searchPreparation = visibleRunnerProgramSearchPreparationQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("runner_search_preparation_host_missing");
        return buildLegalActionsUnchecked(defaultHostFactory(state), "runner");
      },
    );
    if (searchPreparation)
      action.runnerProgramSearchPreparationQuote = searchPreparation;
    const operationDraw = quoteCorpDrawOperationZoneTransition(
      host.state,
      action,
    );
    if (operationDraw)
      action.payload = {
        ...action.payload,
        ...corpZoneTransitionProjectionPayload(operationDraw),
      };
    const installHostForState = (state: GameState) => {
      if (!defaultHostFactory) throw Error("install_projection_host_missing");
      return defaultHostFactory(state).hosts.installCardHost();
    };
    const drawHorizon = quoteCorpInstallDrawHorizon(
      host.state,
      action,
      installHostForState,
      () => projectCurrentActivatedAbilityForQuote(host.state, action),
    );
    if (drawHorizon) action.corpDrawHorizonQuote = drawHorizon;
    if (
      action.type === "resolve_choice" &&
      (host.state.pendingChoice?.source ===
        "corp.install_hq_upgrades_same_fort" ||
        host.state.pendingChoice?.source ===
          "corp.exchange_rezzed_upgrade_from_rd")
    ) {
      action.corpRootInstallOptionQuotes =
        host.state.pendingChoice.options.flatMap((option) => {
          const q = visibleRootRezPreparationQuote(
            host.state,
            action,
            () => {
              const clone = cloneGameStateForAction(host.state);
              delete clone.pendingChoice;
              if (clone.corpUpgradeExchange)
                installUpgradeExchangeSelection(
                  installHostForState(clone),
                  structuredClone(action),
                  String(option.value),
                );
              else
                installCorpRootCardFromEffect(
                  installHostForState(clone),
                  structuredClone(action),
                  String(option.value),
                  option.metadata!.targetServerId!,
                );
              return clone;
            },
            {
              cardId: String(option.value),
              serverId: option.metadata!.targetServerId!,
              cost: { clicks: 0, credits: option.metadata!.creditCost! },
              choiceId: host.state.pendingChoice!.choiceId,
              optionId: option.id,
            },
            (projected, sourceId) => {
              if (!defaultHostFactory)
                throw Error("root_preparation_rez_host_missing");
              defaultHostFactory(projected).actions.rezCorpRootForQuote(
                sourceId,
              );
            },
          );
          return q ? [q] : [];
        });
    }
    const rdOrder = visibleRunnerPrivateRdOrderQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("private_rd_order_quote_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(state),
          state.pendingChoice?.side ?? state.activeSide,
        );
      },
    );
    if (rdOrder) action.runnerPrivateRdOrderQuote = rdOrder;
    const initialPoolInstall = visibleRunnerInitialPoolInstallQuote(
      host.state,
      action,
      () => projectLegalActionForQuote(host.state, action),
    );
    if (initialPoolInstall)
      action.runnerInitialPoolInstallQuote = initialPoolInstall;
    const preEncounterInstall = visibleRunnerPreEncounterInstallQuote(
      host.state,
      action,
      () => projectLegalActionForQuote(host.state, action),
    );
    if (preEncounterInstall)
      action.runnerPreEncounterInstallQuote = preEncounterInstall;
    const trashProtection = visibleTrashProtectionQuote(host.state, action, {
      install: (projected, offer) => {
        if (!defaultHostFactory)
          throw Error("trash_protection_projection_host_missing");
        defaultHostFactory(projected).actions.installCorpRootForQuote(offer);
      },
      rez: (projected, sourceId) => {
        if (!defaultHostFactory)
          throw Error("trash_protection_projection_host_missing");
        defaultHostFactory(projected).actions.rezCorpRootForQuote(sourceId);
      },
    });
    if (trashProtection)
      action.payload = {
        ...action.payload,
        corpTrashProtectionQuoteJson: JSON.stringify(trashProtection),
      };
    bindRunnerInstalledCardCostQuote(host.state, action);
    const drawTax = runnerDrawTaxQuote(host.state, action);
    if (drawTax) {
      action.runnerDrawTaxQuote = drawTax;
      if (drawTax.complete && drawTax.projectedCreditsGained !== undefined)
        action.payload = {
          ...action.payload,
          gainCreditsAmount: drawTax.projectedCreditsGained,
        };
    }
    const accessRecovery = quoteCorpAccessRecovery(host.state, action);
    if (accessRecovery) action.corpAccessRecoveryQuote = accessRecovery;
    const postPassDerez = visibleRunnerPostPassDerezQuote(
      host.state,
      action,
      (state) => {
        if (!defaultHostFactory)
          throw Error("post_pass_derez_quote_host_missing");
        return defaultHostFactory(state).hosts.encounterSpecialWindowHost();
      },
      () => projectCurrentCardPreparationForQuote(host.state, action),
    );
    if (postPassDerez) action.runnerPostPassDerezQuote = postPassDerez;
    const rootRescue = visibleCorpRootToHqQuote(
      host.state,
      action,
      () => host.hosts.runnerAccessActionHost(),
      () => projectCurrentCardPreparationForQuote(host.state, action),
    );
    if (rootRescue) action.corpRootToHqQuote = rootRescue;
    const reserveHost = (state: GameState) => ({
      install: installHostForState(state),
      iceInstallCost: (
        id: CardInstanceId,
        server: import("@netgrid/shared").CorpServer,
      ) =>
        defaultHostFactory!(state)
          .hosts.corpMainActionGenerationHost()
          .install.corpIceInstallTotalCost(state, id, server).totalCost,
    });
    const iceReserve = visibleCorpIceReserveQuote(host.state, action, {
      reserveInstall: (state, sourceId, id, serverId, offer) =>
        projectPreparedIceReserve(
          reserveHost(state),
          sourceId,
          id,
          serverId as import("@netgrid/shared").ServerId,
          offer,
        ),
      reserveResolve: (state, offer, selected) =>
        resolveIceReserveLifecycle(reserveHost(state), offer, {
          matchId: state.matchId,
          side: "corp",
          actionId: offer.actionId,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: selected,
          },
        }),
      rezRoot: (state, id, offer) =>
        defaultHostFactory!(state).actions.rezCorpRootForQuote(id, offer),
      installCost: (state, id, serverId) =>
        defaultHostFactory!(state)
          .hosts.corpMainActionGenerationHost()
          .install.corpIceInstallTotalCost(
            state,
            id,
            iceReserveInstallDestinations(state).find(
              (s) => s.serverId === serverId,
            )!.server,
          ).totalCost,
      install: (state, id, serverId, offer) =>
        finalizeCorpIceInstallAfterExternalPayment(
          installHostForState(state),
          id,
          state.corp.servers.find((s) => s.id === serverId)!,
          offer,
          { placement: "innermost" },
        ),
      rezIce: (state, id, offer) => {
        const rez = defaultHostFactory!(state).actions.rezCorpIceForQuote;
        if (!rez) throw Error("ice_reserve_rez_owner_missing");
        rez(id, offer);
      },
    });
    if (iceReserve)
      action.payload = {
        ...action.payload,
        corpIceReserveQuoteJson: JSON.stringify(iceReserve),
      };
    const storedLimit = visibleStoredAccessLimitQuote(
      host.state,
      action,
      () => projectCurrentCardPreparationForQuote(host.state, action),
      (state, id) => {
        if (!defaultHostFactory)
          throw Error("stored_access_limit_quote_host_missing");
        defaultHostFactory(state).actions.rezCorpRootForQuote(id);
      },
    );
    if (storedLimit)
      action.payload = {
        ...action.payload,
        corpStoredAccessLimitQuoteJson: JSON.stringify(storedLimit),
      };
    let preparedRoot: GameState | undefined;
    const projectRoot = () =>
      (preparedRoot ??= projectCurrentCardPreparationForQuote(
        host.state,
        action,
      ));
    if (
      action.side === "corp" &&
      action.type === "install_card" &&
      action.payload?.placement === "root" &&
      typeof action.payload.serverId === "string"
    ) {
      const price = projectRootRezCostAfterInstall(
        host.state,
        action.source,
        action.payload.serverId as ServerId,
        projectRoot,
      );
      if (price)
        action.payload = {
          ...action.payload,
          ...corpIcePostInstallRezProjectionPayload(price),
        };
    }
    const rootPreparation = visibleRootRezPreparationQuote(
      host.state,
      action,
      projectRoot,
      undefined,
      (projected, sourceId) => {
        if (!defaultHostFactory)
          throw Error("root_preparation_rez_host_missing");
        defaultHostFactory(projected).actions.rezCorpRootForQuote(sourceId);
      },
    );
    const sacrifice = quoteCorpAdvancementSacrifice(
      host.state,
      action,
      (before, projectedAction, choices) => {
        if (!defaultHostFactory) throw Error("corp_projection_host_missing");
        const after = cloneGameStateForAction(before);
        const execute =
          defaultHostFactory(after).actions.executeCorpProjectionAction;
        if (!execute) throw Error("corp_projection_mutation_owner_missing");
        execute(structuredClone(projectedAction), choices);
        after.stateVersion += 1;
        return after;
      },
      (projected) => {
        if (!defaultHostFactory) throw Error("corp_projection_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(projected),
          "corp",
        );
      },
    );
    if (sacrifice) action.corpAdvancementSacrificeQuote = sacrifice;
    if (rootPreparation)
      action.payload = {
        ...action.payload,
        corpRootRezPreparationQuoteJson: JSON.stringify(rootPreparation),
      };
    const economyInstallation = visibleEconomyRootInstallationPrice(
      host.state,
      action,
      projectRoot,
    );
    if (economyInstallation)
      action.payload = {
        ...action.payload,
        corpEconomyRootInstallationPriceJson:
          JSON.stringify(economyInstallation),
      };
    const counterRepair = visibleIceCounterRepairQuote(host.state, action, () =>
      projectCurrentActivatedAbilityForQuote(host.state, action),
    );
    if (counterRepair)
      action.payload = {
        ...action.payload,
        corpIceCounterRepairQuoteJson: JSON.stringify(counterRepair[0]),
        ...(counterRepair[1]
          ? {
              corpIceCounterRepairSecondQuoteJson: JSON.stringify(
                counterRepair[1],
              ),
            }
          : {}),
      };
    const breakerSourceCost = runnerBreakerSourceCostQuote(host.state, action);
    if (breakerSourceCost) action.runnerRunActionQuote = breakerSourceCost;
    const drainingPreparation = runnerDrainingBreakPreparation(
      host.state,
      action,
      (projected) => {
        if (!defaultHostFactory)
          throw Error("draining_break_preparation_host_missing");
        return buildLegalActionsUnchecked(
          defaultHostFactory(projected),
          "runner",
        );
      },
    );
    if (drainingPreparation)
      action.payload = { ...action.payload, ...drainingPreparation };
    const strengthBoost = visibleRunnerStrengthBoostQuote(host.state, action);
    if (strengthBoost) action.runnerStrengthBoostQuote = strengthBoost;
    const encounterStrength = visibleRunnerEncounterIceStrengthQuote(
      host.state,
      action,
      () => projectCurrentActivatedAbilityForQuote(host.state, action),
    );
    if (encounterStrength)
      action.runnerEncounterIceStrengthQuote = encounterStrength;
    const rezPayment = quoteCorpIceRezPayment(host.state, action);
    if (rezPayment) action.corpIceRezPaymentQuote = rezPayment;
    const stateCost = visibleCorpRezStateCostQuote(host.state, action);
    if (stateCost) action.corpRezStateCostQuote = stateCost;
    const reservePreparation = quoteCorpIceRezReservePreparation(
      host.state,
      action,
    );
    if (reservePreparation)
      action.corpIceRezReservePreparationQuote = reservePreparation;
    bindRunEncounterProjectionQuote(host.state, action);
    const handRepair = visibleRunnerMaintenanceHandRepairQuote(
      host.state,
      action,
    );
    if (handRepair) action.runnerMaintenanceHandRepairQuote = handRepair;
    const incomeRepair = visibleMaintenanceIncomeRepairQuote(
      host.state,
      action,
    );
    if (incomeRepair) action.maintenanceIncomeRepairQuote = incomeRepair;
    const iceRepair = visibleIceMaintenanceRepairQuote(host.state, action);
    if (iceRepair) action.corpIceMaintenanceRepairQuote = iceRepair;
    const maintenance = visibleMaintenanceAccessQuote(host.state, action, () =>
      host.hosts.runnerAccessActionHost(),
    );
    if (maintenance) action.corpMaintenanceAccessQuote = maintenance;
    const maintenancePreparation = visibleMaintenancePreparationQuote(
      host.state,
      action,
      actions,
    );
    if (maintenancePreparation)
      action.corpMaintenancePreparationQuote = maintenancePreparation;
    const preparation = visibleEncounterStrengthPreparationQuote(
      host.state,
      action,
    );
    if (preparation)
      action.payload = {
        ...action.payload,
        corpEncounterStrengthPreparationQuoteJson: JSON.stringify(preparation),
      };
    const pulse = visibleTemporaryIceStrengthPulseQuote(
      host.state,
      action,
      (memoryCost) =>
        runnerAgendaProgramInstallMemoryReachable(
          host.hosts.runnerAccessActionHost(),
          memoryCost,
        ),
    );
    if (pulse)
      action.payload = {
        ...(action.payload ?? {}),
        corpTemporaryIceStrengthPulseQuoteJson: JSON.stringify(pulse),
      };
  }
  const seenActionIds = new Set<string>();
  const duplicateActionIds = new Set<string>();
  for (const action of actions) {
    if (seenActionIds.has(action.actionId))
      duplicateActionIds.add(action.actionId);
    seenActionIds.add(action.actionId);
  }
  if (duplicateActionIds.size > 0) {
    throw new Error(
      `Doppelte LegalAction-ID fuer ${side} bei StateVersion ${host.state.stateVersion}: ${[...duplicateActionIds].sort().join(", ")}`,
    );
  }
  return actions;
}
