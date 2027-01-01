import type { HeapProgramInstallResult } from "../../ability-engine/card-implementation-runtime-extended-deps";
import { assertRestrictedInstallOffer } from "../state/restricted-action-grants";
import { assertProgramInstallSelection, publicProgramInstallTarget } from "./runner-program-install-targets";
import { runnerInstallAgendaPayment } from "./runner-install-agenda-cost";
import { assertRunnerHeapTopPlay } from "../play/runner-heap-top-play";
import {
  acceptsOrderedHostedProgram,
  prepareOrderedProgramInstallation,
  registerOrderedProgramInstallation,
} from "../../mechanics/ordered-program-host";
import { orderedProgramHostEffect } from "../turn/runner-ordered-program-host";
import {
  assertRunnerHardwareInstallAction,
  consumeRunnerHardwareInstallAction,
} from "../../mechanics/runner-hardware-action-grant";
import {
  agendaSubtypeLicenseChoice,
  runnerAgendaSubtypeLicense,
} from "./runner-agenda-subtype-license";
import { maxHandSize } from "../../ability-engine/effective-values";
import {
  isRunnerTerritory,
  runnerTerritoryRule,
} from "../turn/runner-territory";
import {
  insertCorpIceAtPosition,
  normalHqIceInstallIndex,
  placeCorpIce,
} from "./corp-ice-placement";
import {
  isGrantedReserveTradeInstall,
  finishReserveTradeInstall,
} from "./reserve-trade-state";
import { assertProgramReserveInstall } from "./program-reserve-state";
import {
  captureRunnerInstallationOrigin,
  type RunnerInstallationOrigin,
} from "./runner-installation-origin";
import { recordRunnerReinstallation } from "../../mechanics/runner-installation-history";
import { placeCorpRoot } from "./corp-root-placement";
import {
  isGrantedGripInstall,
  assertRevealedSearchInstallOrigin,
  finishGrantedGripInstall,
  grantedGripInstallDiscount,
} from "./runner-draw-install-state";
import {
  runnerLicenseInstallBlocked,
  runnerInstallCapabilitiesMet,
} from "./runner-install-capabilities";
import { ensureCorpTurnFlags } from "../state/turn-flags-counters";
import {
  isPaidRunnerProgramSwapInstall,
  runnerProgramSwapRule,
} from "./runner-program-swap-state";
import { payPreEncounterInstallCost } from "../run/pre-encounter-install-window";
import {
  runnerInstallCreditCost,
  runnerResourceInstallSurcharge,
  runnerHardwareInstallCreditQuote,
} from "../payment/runner-install-cost";
import type { RandomPurpose } from "@netgrid/shared";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstance,
  type CardInstanceId,
  type CorpServer,
  type DirectStackInstallHost,
  type GameState,
  type LegalAction,
  type PurgeableRunnerVirusCounterType,
  type ResolvedGameEffect,
  type ServerId,
  type Side,
} from "@netgrid/shared";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import { costQuotePublicPayload, type CostQuote } from "../payment";
import { assertCorpIceInstallAllowed } from "./corp-ice-install-restrictions";
import {
  purgeableRunnerVirusCounterAmount,
  setPurgeableRunnerVirusCounterAmount,
} from "../turn/turn-basic-execution";
import {
  runnerInstallPaymentPublicPayload,
  type RunnerInstallCreditSpendResult,
} from "./runner-program-install-payment";
import {
  completeRunnerProgramRigInstall,
  type RunnerProgramInstallInstancePatch,
} from "./runner-rig-install-finalization";

import {
  deckHostHasRoom,
  isDeckDefinitionId,
  runnerDeckHostIds,
} from "../../mechanics/runner-deck-host-state";
import {
  enforceDeckHostMemory,
  isPaidDeckHostSwitchInstall,
} from "./runner-deck-host-switch";

export type InstallCardHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    mustInstance: (cardId: CardInstanceId) => CardInstance;
    isUniqueCard: (definition: CardDefinition) => boolean;
    hasInstalledUniqueCardDefinition: (
      side: Side,
      definitionId: CardDefinitionId,
    ) => boolean;
    cardHasSubtype: (definition: CardDefinition, subtype: string) => boolean;
    isRunnerHardwareDeckDefinition: (definition: CardDefinition) => boolean;
    hasCardImplementationMemoryUnitModifier: (
      definition: CardDefinition,
    ) => boolean;
    shouldLoadLegacyRecurringCredits: (definition: CardDefinition) => boolean;
    damagePreventionSourcesForDefinition: (
      definition: CardDefinition,
    ) => readonly unknown[];
    cardImplementationAgendaPointInstallCost: (
      definition: CardDefinition,
    ) => number;
  };
  servers: {
    assertCorpCanCreateNewDataFort: () => void;
    mustServer: (serverId: string) => CorpServer;
    createRemote: () => CorpServer;
    serverChoiceDisplayLabel: (
      serverId: Exclude<ServerId, "new_remote">,
    ) => string;
    canInstallCorpRootCardInServer: (
      definition: CardDefinition,
      server: CorpServer,
      nodeToReplace?: CardInstanceId,
    ) => boolean;
    corpRootAgendaOrNodeCapacityInServer: (server: CorpServer) => number;
    corpRootAssetIdsInServer: (server: CorpServer) => CardInstanceId[];
    corpRootMainCardIdsInServer: (server: CorpServer) => CardInstanceId[];
    rootInstallRezzesOnInstall: (definition: CardDefinition) => boolean;
    trashOlderRegionUpgradesInServer: (
      server: CorpServer,
      keepCardId: CardInstanceId,
      legalAction: LegalAction,
    ) => void;
    markFortActivityForRunGate: (
      serverId: Exclude<ServerId, "new_remote">,
      legalAction: LegalAction,
    ) => void;
  };
  zones: {
    removeFromAllZones: (cardId: CardInstanceId) => void;
    trashRunnerInstalledCardToHeap: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
    trashCorpInstalledCardToArchives: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
      visibility?: "preserve" | "overwrite",
    ) => void;
  };
  runner: {
    ensureTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
    addTagAfterFreeProgramReinstall?: (
      action: LegalAction,
      sourceDefinitionId: CardDefinitionId,
      amount: number,
    ) => void;
    requiresDataFortInstallTarget: (definition: CardDefinition) => boolean;
    startRunnerProgramTrashBeforeInstallChoice: (
      cardId: CardInstanceId,
      legalAction: LegalAction,
    ) => void;
    forfeitRunnerAgendaForPointCost: (cardId: CardInstanceId) => void;
    consumeValuPakProgramInstallAction: (legalAction: LegalAction) => void;
    hiddenRunnerResourceSlotId: (cardId: CardInstanceId) => CardInstanceId;
  };
  corp: {
    expireScoredAgendaInstallRezCreditAbilities: () => void;
    consumeEdgerunnerTempsInstallAction: (legalAction: LegalAction) => void;
    isRegionUpgrade: (definition: CardDefinition) => boolean;
    isFortTraceBitPoolSource: (cardId: CardInstanceId) => boolean;
    fortTraceBitPoolCapacityForCard: (cardId: CardInstanceId) => number;
  };
  hosting: {
    canHostProgramOnDaemon: (
      hostCardId: CardInstanceId,
      definition: CardDefinition,
    ) => boolean;
    hostedPaymentCredits: (cardId: CardInstanceId) => number;
  };
  payment: {
    assertCorpIceInstallCostValid: (
      cardId: CardInstanceId,
      definition: CardDefinition,
      legalAction: LegalAction,
    ) => CostQuote | undefined;
    spendInstallClick: (action: LegalAction) => void;
    spendRunnerInstallCredits: (
      amount: number,
      cardType: CardDefinition["type"],
      paymentPayload?: LegalAction["payload"],
    ) => RunnerInstallCreditSpendResult;
    runnerCanPayInstallCost: (
      amount: number,
      cardType: CardDefinition["type"],
      payload?: LegalAction["payload"],
    ) => boolean;
    openRunnerCostPenaltySupportWindow: (
      legalAction: LegalAction,
      amount: number,
      cardType: CardDefinition["type"],
    ) => boolean;
    closeRunnerCostPenaltySupportWindowForPayment: (
      legalAction: LegalAction,
      amount: number,
      cardId: CardInstanceId,
    ) => void;
    spendCredits: (side: Side, amount: number) => void;
    rezCostForCard: (cardId: CardInstanceId, destination?: ServerId) => number;
  };
  counters: {
    setCardCounter: (
      cardId: CardInstanceId,
      counterType: string,
      amount: number,
    ) => void;
    addCardCounter: (
      cardId: CardInstanceId,
      counterType: string,
      amount: number,
    ) => void;
    rollDeterministicDie: (purpose: RandomPurpose) => number;
  };
  lifecycle: {
    executeOnLeavePlay?: (action: LegalAction, cardId: CardInstanceId) => void;
    executeOnInstall: (
      legalAction: LegalAction,
      definition: CardDefinition,
      cardId: CardInstanceId,
      insideOtherAction?:boolean,
    ) => void;
  };
};

export function installCard(
  host: InstallCardHost,
  legalAction: LegalAction,
  paidOrigin?: RunnerInstallationOrigin,
  heapDiscount?: number,
): HeapProgramInstallResult|undefined {
  const cardId = String(legalAction.payload?.cardId) as CardInstanceId;
  if (legalAction.payload?.runnerProgramTrashBeforeInstallCostsPrepaid !== true)
    assertRunnerHeapTopPlay(host.state, legalAction, cardId);
  const definition = host.cards.definitionFor(cardId);
  assertRestrictedInstallOffer(host.state, legalAction, definition.type);
  if (
    legalAction.side === "runner" &&
    runnerLicenseInstallBlocked(host.state, definition)
  )
    throw Error("runner_can_only_install_one_license");
  if (
    legalAction.side === "runner" &&
    legalAction.payload?.runnerProgramTrashBeforeInstallCostsPrepaid !== true
  )
    assertProgramReserveInstall(host.state, legalAction);

  const corpIceInstallQuote = host.payment.assertCorpIceInstallCostValid(
    cardId,
    definition,
    legalAction,
  );
  const programSwapInstall = isPaidRunnerProgramSwapInstall(
    host.state,
    legalAction,
  );
  const swap = programSwapInstall
    ? host.state.pendingRunnerProgramSwap
    : undefined;
  const swapRule =
    swap && runnerProgramSwapRule(host.state, swap.sourceCardId)?.rule;
  const reinstall =
    swapRule?.kind === "return_and_reinstall_same_program"
      ? swapRule
      : undefined;
  const grantedTradeInstall = isGrantedReserveTradeInstall(
    host.state,
    legalAction,
  );
  if (legalAction.payload?.gripInstallOriginActionId !== undefined)
    assertRevealedSearchInstallOrigin(host.state);
  const grantedGripInstall = isGrantedGripInstall(host.state, legalAction);
  const hardwareBundleDiscount = grantedGripInstallDiscount(
    host.state,
    legalAction,
  );
  if (
    heapDiscount !== undefined &&
    (!host.state.runner.heap.includes(cardId) ||
      !host.state.cardInstances[cardId]?.faceup ||
      definition.type !== "program" ||
      legalAction.side !== "runner" ||
      !Number.isSafeInteger(heapDiscount) ||
      heapDiscount < 0)
  )
    throw Error("heap_install_grant_invalid");
  const grantedHardwareInstall = assertRunnerHardwareInstallAction(
    host.state,
    legalAction,
    cardId,
    definition,
  );
  const deckHostSwitchInstall = isPaidDeckHostSwitchInstall(
    host.state,
    legalAction,
    cardId,
  );
  const paidPreEncounterInstall =
    legalAction.side === "runner" &&
    payPreEncounterInstallCost(host.state, legalAction);
  const preEncounterDiscount = paidPreEncounterInstall
    ? (host.state.run?.preEncounterInstallWindow?.installation
        ?.creditDiscount ?? 0)
    : 0;
  const noAdditionalAction =
    deckHostSwitchInstall ||
    grantedHardwareInstall ||
    heapDiscount !== undefined ||
    paidPreEncounterInstall ||
    programSwapInstall ||
    grantedGripInstall ||
    grantedTradeInstall;
  if (
    legalAction.side === "runner" &&
    definition.type === "program" &&
    legalAction.payload?.runnerProgramTrashBeforeInstall === true &&
    legalAction.payload?.runnerProgramTrashBeforeInstallResolved !== true
  ) {
    host.runner.startRunnerProgramTrashBeforeInstallChoice(cardId, legalAction);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runnerProgramTrashChoiceOpened: true,
    };
    return;
  }
  if (
    legalAction.side === "corp" &&
    legalAction.payload?.serverId === "new_remote"
  ) {
    host.servers.assertCorpCanCreateNewDataFort();
  }
  if (
    legalAction.side === "corp" &&
    definition.type === "ice" &&
    legalAction.payload?.placement === "ice"
  ) {
    const server =
      legalAction.payload?.serverId === "new_remote"
        ? undefined
        : host.servers.mustServer(String(legalAction.payload?.serverId));
    assertCorpIceInstallAllowed(
      definition,
      server ?? { id: "new_remote", kind: "remote" },
    );
    normalHqIceInstallIndex(host.state, legalAction, server?.ice.length ?? 0);
  }
  const runnerInstallCostsPrepaid =
    legalAction.payload?.runnerProgramTrashBeforeInstallCostsPrepaid === true;
  if (legalAction.side === "runner" && !runnerInstallCostsPrepaid) {
    const installCost = reinstall
      ? 0
      : Math.max(
          0,
          runnerInstallCreditCost(host.state, cardId, definition) -
            (heapDiscount ?? 0) -
            hardwareBundleDiscount -
            preEncounterDiscount,
        );
    if (
      host.payment.openRunnerCostPenaltySupportWindow(
        legalAction,
        installCost,
        definition.type,
      )
    )
      return;
    if (
      !host.payment.runnerCanPayInstallCost(
        installCost,
        definition.type,
        legalAction.payload,
      )
    ) {
      throw new Error(
        "Der Runner kann die Installationskosten nicht bezahlen.",
      );
    }
    host.payment.closeRunnerCostPenaltySupportWindowForPayment(
      legalAction,
      installCost,
      cardId,
    );
  }
  if (!noAdditionalAction) host.payment.spendInstallClick(legalAction);
  if (legalAction.side === "runner") {
    const result=installRunnerCard(
      host,
      legalAction,
      cardId,
      definition,
      paidOrigin,
      reinstall
        ? runnerInstallCreditCost(host.state, cardId, definition)
        : (heapDiscount ?? 0) + hardwareBundleDiscount + preEncounterDiscount,
      undefined,
      heapDiscount!==undefined,
    );
    // Installation has completed even if its normal lifecycle immediately moves the card again.
    if (programSwapInstall) delete host.state.pendingRunnerProgramSwap;
    if (reinstall && swap) {
      if (!host.runner.addTagAfterFreeProgramReinstall)
        throw Error("free_program_reinstall_tag_handler_missing");
      host.runner.addTagAfterFreeProgramReinstall(
        legalAction,
        swap.sourceDefinitionId,
        reinstall.tagsAfterInstall,
      );
    }
    if (grantedHardwareInstall)
      consumeRunnerHardwareInstallAction(host.state, legalAction);
    if (grantedGripInstall) finishGrantedGripInstall(host.state, legalAction);
    if (grantedTradeInstall) finishReserveTradeInstall(host.state, legalAction);
    return result;
  }
  installCorpCard(host, legalAction, cardId, definition, corpIceInstallQuote);
}

function bindInstallAgendaPayment(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
): void {
  const payment = runnerInstallAgendaPayment(state, cardId);
  if (payment) action.payload = { ...action.payload, ...payment };
}

/** A successful-run grant pays no click or credit cost. Installation and
 * its on-install effects still use exactly the normal rig lifecycle. */
export function installFreeStackHardware(
  host: InstallCardHost,
  action: LegalAction,
  cardId: CardInstanceId,
  shuffleRemainder: () => void,
) {
  const { state } = host;
  const definition = host.cards.definitionFor(cardId);
  const limit = state.run?.successfulRunHardwareInstallMaxCost;
  if (
    action.side !== "runner" ||
    state.run?.hardwareSearchStage !== "select" ||
    !state.run.successful ||
    limit === undefined ||
    !Number.isSafeInteger(limit) ||
    !state.runner.stack.includes(cardId) ||
    definition.type !== "hardware" ||
    definition.installCost == null ||
    definition.installCost > limit
  )
    throw Error("free_stack_hardware_install_unbound");
  bindInstallAgendaPayment(state, action, cardId);
  installRunnerCard(
    host,
    action,
    cardId,
    definition,
    undefined,
    0,
    shuffleRemainder,
  );
}

/** Used only by the validated immediate licence choice. The normal install
 * lifecycle is preserved, but neither a click nor the printed credit cost is paid. */
export function installFreeGripHardwareFromLicense(
  host: InstallCardHost,
  action: LegalAction,
  id: CardInstanceId,
): void {
  const definition = host.cards.definitionFor(id);
  if (
    action.side !== "runner" ||
    action.payload?.licenseFreeHardwareInstallDecision !== "install" ||
    !host.state.runner.grip.includes(id) ||
    definition.type !== "hardware" ||
    definition.installCost == null
  )
    throw Error("free_grip_hardware_install_unbound");
  bindInstallAgendaPayment(host.state, action, id);
  installRunnerCard(host, action, id, definition, undefined, 0, () => {});
}

/** Actor-validated Stack choice supplies one temporary Connection and no click/credit payment. */
export function installFreeStackConnection(
  host: InstallCardHost,
  action: LegalAction,
  cardId: CardInstanceId,
  shuffleRemainder: () => void,
) {
  const { state } = host;
  const definition = host.cards.definitionFor(cardId);
  if (
    action.side !== "runner" ||
    action.type !== "resolve_choice" ||
    !state.runner.stack.includes(cardId) ||
    definition.type !== "resource" ||
    !host.cards.cardHasSubtype(definition, "connection")
  )
    throw Error("free_stack_connection_install_unbound");
  bindInstallAgendaPayment(state, action, cardId);
  installRunnerCard(
    host,
    action,
    cardId,
    definition,
    undefined,
    0,
    shuffleRemainder,
  );
}

function installRunnerCard(
  host: InstallCardHost,
  legalAction: LegalAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
  paidOrigin?: RunnerInstallationOrigin,
  heapDiscount = 0,
  freeInstall?: () => void,
  captureHeapInstall=false,
): HeapProgramInstallResult|undefined {
  const { state } = host;
  const requestedDeckHost =
    typeof legalAction.payload?.deckHostId === "string"
      ? legalAction.payload.deckHostId
      : undefined;
  const deckHosts = isDeckDefinitionId(definition.id)
    ? runnerDeckHostIds(state)
    : [];
  let deckInstallHost: CardInstanceId | undefined;
  if (deckHosts.length) {
    deckInstallHost =
      requestedDeckHost ?? deckHosts.find((id) => deckHostHasRoom(state, id));
    if (
      !deckInstallHost ||
      !deckHosts.includes(deckInstallHost) ||
      !deckHostHasRoom(state, deckInstallHost)
    )
      throw Error("deck_host_install_target_full_or_missing");
  } else if (requestedDeckHost)
    throw Error("deck_host_install_target_no_longer_valid");
  const hostOnCardId =
    typeof legalAction.payload?.hostOnCardId === "string"
      ? (String(legalAction.payload.hostOnCardId) as CardInstanceId)
      : undefined;
  const orderedHostId =
    legalAction.payload?.orderedProgramHostInstall === true
      ? hostOnCardId
      : undefined;
  if (
    legalAction.payload?.orderedProgramHostInstall === true &&
    (!orderedHostId ||
      !acceptsOrderedHostedProgram(state, orderedHostId, definition) ||
      !state.runner.grip.includes(cardId) ||
      state.timingPoint !== "runner_action.main" ||
      !legalAction.costs.some((cost) => cost.clicks === 1))
  )
    throw Error("ordered_program_install_binding_invalid");
  const selectedServerId =
    typeof legalAction.payload?.selectedServerId === "string"
      ? String(legalAction.payload.selectedServerId)
      : undefined;
  const selectedCardId =
    typeof legalAction.payload?.selectedCardId === "string"
      ? (String(legalAction.payload.selectedCardId) as CardInstanceId)
      : undefined;
  const selectedSubtype =
    typeof legalAction.payload?.selectedSubtype === "string"
      ? String(legalAction.payload.selectedSubtype)
      : undefined;
  const installTargetBinding = cardImplementationForDefinitionId(
    definition.id,
  )?.installTargetBinding;
  if (definition.type !== "program" && hostOnCardId) {
    throw new Error("Nur Programme koennen gehostet installiert werden.");
  }
  if (
    definition.type === "program" &&
    hostOnCardId &&
    ![...state.runner.rig.programs, ...state.runner.rig.hardware].includes(
      hostOnCardId,
    )
  ) {
    throw new Error("Der angegebene Host ist nicht installiert.");
  }
  if (
    definition.type === "program" &&
    hostOnCardId &&
    !orderedHostId &&
    !host.hosting.canHostProgramOnDaemon(hostOnCardId, definition)
  ) {
    throw new Error("Der angegebene Program-Host ist ungueltig.");
  }
  if (
    host.runner.requiresDataFortInstallTarget(definition) &&
    (!selectedServerId || selectedServerId === "new_remote")
  ) {
    throw new Error(
      "Restrictive Net Zoning benötigt einen gültigen Zielserver.",
    );
  }
  if (installTargetBinding)
    assertProgramInstallSelection(state, definition, {
      selectedCardId,
      selectedSubtype,
    });
  validateRunnerInstallCapabilities(host, definition);
  const agendaLicense = runnerAgendaSubtypeLicense(definition.id);
  const agendaSubtype = agendaSubtypeLicenseChoice(
    definition.id,
    selectedSubtype,
  );
  if (agendaLicense && !agendaSubtype)
    throw Error("agenda_subtype_license_install_target_missing");
  const restrictiveTargetServerId =
    selectedServerId && selectedServerId !== "new_remote"
      ? (selectedServerId as Exclude<ServerId, "new_remote">)
      : undefined;
  if (
    host.runner.requiresDataFortInstallTarget(definition) &&
    restrictiveTargetServerId
  ) {
    host.servers.mustServer(restrictiveTargetServerId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      selectedServerLabel: host.servers.serverChoiceDisplayLabel(
        restrictiveTargetServerId,
      ),
    };
  }
  const concealedHiddenRunnerResource =
    definition.type === "resource" &&
    host.cards.cardHasSubtype(definition, "hidden");
  const cardImplementationAgendaPointCost =
    host.cards.cardImplementationAgendaPointInstallCost(definition);
  if (cardImplementationAgendaPointCost > 0) {
    const agendaCost = Number(legalAction.payload?.installAgendaPointCost ?? 0);
    if (
      !Number.isInteger(agendaCost) ||
      agendaCost !== cardImplementationAgendaPointCost
    )
      throw new Error(
        "Die CardImplementation-Installation benötigt exakt die deklarierten Agenda-Punkt-Zusatzkosten.",
      );
    const agendaPointSourceCardId = String(
      legalAction.payload?.spentAgendaCardId ??
        legalAction.payload?.forfeitAgendaCardId ??
        "",
    ) as CardInstanceId;
    host.runner.forfeitRunnerAgendaForPointCost(agendaPointSourceCardId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      agendaPointCostPaid: agendaCost,
      spentAgendaCardId: agendaPointSourceCardId,
    };
  }
  let actualPayment:RunnerInstallCreditSpendResult|undefined;
  let actualPaymentPayload:NonNullable<LegalAction["payload"]>|undefined;
  if (
    legalAction.payload?.runnerProgramTrashBeforeInstallCostsPrepaid !== true
  ) {
    const hardware =
      !freeInstall && definition.type === "hardware"
        ? runnerHardwareInstallCreditQuote(state, cardId, definition)
        : undefined;
    const cost = freeInstall
      ? 0
      : Math.max(
          0,
          (hardware?.price ??
            runnerInstallCreditCost(state, cardId, definition)) - heapDiscount,
        );
    const resourceSurcharge =
      definition.type === "resource"
        ? runnerResourceInstallSurcharge(state)
        : undefined;
    const paymentResult = host.payment.spendRunnerInstallCredits(
      cost,
      definition.type,
      legalAction.payload,
    );
    const paidPayload=runnerInstallPaymentPublicPayload(paymentResult);
    if(captureHeapInstall){
      actualPayment=paymentResult;
      // The balance snapshot is not the price of this action, and OnInstall
      // may subsequently change the pool. Reuse the payer's other exact fields.
      const {runnerCreditsAfter:_payerBalance,...payment}=paidPayload;
      actualPaymentPayload=payment;
    }
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...paidPayload,
      ...(resourceSurcharge && resourceSurcharge.amount > 0
        ? {
            runnerResourceInstallSurchargeAmount: resourceSurcharge.amount,
            runnerResourceInstallSurchargeSourceDefinitionIds:
              resourceSurcharge.sources
                .map(({ definitionId }) => definitionId)
                .join(","),
          }
        : {}),
      ...(hardware && hardware.reduction > 0
        ? {
            hardwareInstallDiscountSourceDefinitionIds:
              hardware.sourceDefinitionIds.join(","),
            hardwareInstallDiscountAmount: hardware.reduction,
            hardwareInstallDiscountTargetDefinitionId: definition.id,
            hardwareInstallDiscountPaidCredits: cost,
          }
        : {}),
    };
  }
  if (
    paidOrigin &&
    legalAction.payload?.runnerProgramTrashBeforeInstallCostsPrepaid !== true
  )
    throw Error("runner_installation_prepaid_origin_without_payment");
  const installationOrigin =
    paidOrigin ?? captureRunnerInstallationOrigin(state, cardId);
  host.zones.removeFromAllZones(cardId);
  let runnerRigInstallFinalized = false;
  if (definition.type === "hardware") {
    installRunnerHardware(host, legalAction, cardId, definition);
  } else if (definition.type === "program") {
    const parked = orderedHostId
      ? prepareOrderedProgramInstallation(state, orderedHostId)
      : undefined;
    installRunnerProgram(
      host,
      cardId,
      definition,
      orderedHostId ? undefined : hostOnCardId,
      {
        ...(hostOnCardId ? { hostedOn: hostOnCardId } : {}),
        ...(installTargetBinding?.kind === "choose_installed_ice_on_install" &&
        selectedCardId
          ? { selectedCardId }
          : {}),
        ...(installTargetBinding?.kind ===
          "choose_icebreaker_subtype_on_install" && selectedSubtype
          ? { selectedSubtype }
          : {}),
      },
    );
    if (orderedHostId) {
      registerOrderedProgramInstallation(state, orderedHostId, cardId);
      (legalAction.resolvedEffects ??= []).push(
        orderedProgramHostEffect(
          state,
          orderedHostId,
          "ordered_program_installed",
          parked,
          cardId,
        ),
      );
    }
    runnerRigInstallFinalized = true;
  } else if (definition.type === "resource") {
    installRunnerResource(
      host,
      legalAction,
      cardId,
      definition,
      concealedHiddenRunnerResource,
    );
    const flags = host.runner.ensureTurnFlags();
    flags.installedResourceIdsThisTurn = [
      ...(flags.installedResourceIdsThisTurn ?? []),
      cardId,
    ];
  } else {
    throw new Error(
      "Nur Programme, Hardware und Resources koennen vom Runner installiert werden.",
    );
  }
  if (!runnerRigInstallFinalized)
    state.cardInstances[cardId] = {
      ...host.cards.mustInstance(cardId),
      faceup: !concealedHiddenRunnerResource,
      rezzed: !concealedHiddenRunnerResource,
      zone: { side: "runner", zone: "rig" },
      ...(deckInstallHost ? { hostedOn: deckInstallHost } : {}),
      ...(agendaSubtype ? { selectedSubtype: agendaSubtype } : {}),
      ...(host.runner.requiresDataFortInstallTarget(definition) &&
      restrictiveTargetServerId
        ? { selectedServerId: restrictiveTargetServerId }
        : {}),
    };
  if (agendaSubtype)
    legalAction.payload = {
      ...legalAction.payload,
      licenseAgendaSubtype: agendaSubtype,
      licenseAgendaSubtypeSourceDefinitionId: definition.id,
      licenseAgendaSubtypeStage: "installed",
    };
  host.runner.consumeValuPakProgramInstallAction(legalAction);
  if (host.cards.shouldLoadLegacyRecurringCredits(definition)) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      recurringCreditsLoaded: definition.recurringCredits ?? 0,
    };
  }
  if (typeof legalAction.payload?.programReserveSourceId === "string")
    legalAction.payload = {
      ...legalAction.payload,
      programReserveStatus: "installed",
      programReserveTargetDefinitionId: definition.id,
    };
  recordRunnerReinstallation(state, cardId, definition, installationOrigin);
  freeInstall?.();
  if (deckInstallHost) {
    legalAction.payload = {
      ...legalAction.payload,
      deckHostSourceDefinitionId: host.cards.definitionFor(deckInstallHost).id,
      deckHostInstalledDefinitionId: definition.id,
      deckHostCreditsPaid: Number(legalAction.payload?.installCostPaid ?? 0),
      deckHostOrdinaryInstall:
        legalAction.payload?.deckHostPaidSwitchInstall !== true,
    };
    if (legalAction.payload?.deckHostPaidSwitchInstall === true)
      delete state.pendingRunnerDeckHostSwitch;
  }
  // Capture the completed installation before any lifecycle may move it again.
  let heapResult:HeapProgramInstallResult|undefined;
  if(captureHeapInstall){
    if(!actualPayment||!actualPaymentPayload||!runnerRigInstallFinalized)throw Error("heap_install_result_missing");
    const installed=host.cards.mustInstance(cardId);
    const target=publicProgramInstallTarget(state,{
      ...(installTargetBinding?.kind==="choose_installed_ice_on_install"&&installed.selectedCardId&&{selectedCardId:installed.selectedCardId}),
      ...(installTargetBinding?.kind==="choose_icebreaker_subtype_on_install"&&installed.selectedSubtype&&{selectedSubtype:installed.selectedSubtype}),
    });
    let placement:DirectStackInstallHost|undefined;
    if(installed.hostedOn){
      const hostCard=host.cards.mustInstance(installed.hostedOn);
      const zone=state.runner.rig.programs.includes(installed.hostedOn)?"programs":"hardware";
      const position=state.runner.rig[zone].indexOf(installed.hostedOn)+1;
      if(!position||!hostCard.faceup||hostCard.owner!=="runner"||hostCard.controller!=="runner")throw Error("heap_install_host_not_public");
      placement={definitionId:hostCard.definitionId,zone,position};
    }
    heapResult={
      definitionId:definition.id,creditsPaid:actualPayment.amount,paymentPublicPayload:actualPaymentPayload,
      payment:{normal:actualPayment.normalCreditsSpent,hosted:actualPayment.hostedCreditsSpent,recurring:actualPayment.recurringCreditsSpent,temporary:actualPayment.temporaryCreditsSpent,sourceDefinitionIds:actualPayment.sourceDefinitionIds},
      ...(target&&{target}),...(placement&&{host:placement}),
    };
  }
  host.lifecycle.executeOnInstall(legalAction, definition, cardId, captureHeapInstall);
  if (deckInstallHost && !state.pendingChoice && !state.winner)
    enforceDeckHostMemory(state);
  return heapResult;
}

function validateRunnerInstallCapabilities(
  host: InstallCardHost,
  definition: CardDefinition,
): void {
  if (!runnerInstallCapabilitiesMet(host.state, definition))
    throw new Error(
      "Diese Karte darf erst nach einem passenden erfolgreichen Run in diesem Zug installiert werden.",
    );
}

function installRunnerHardware(
  host: InstallCardHost,
  legalAction: LegalAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
): void {
  const { state } = host;
  const trashedDeckDefinitionIds: number[] = [];
  if (host.cards.isRunnerHardwareDeckDefinition(definition)) {
    for (const oldDeckId of state.runner.rig.hardware.slice().sort()) {
      if (
        !host.cards.isRunnerHardwareDeckDefinition(
          host.cards.definitionFor(oldDeckId),
        )
      )
        continue;
      const oldDeckDefinitionId = host.cards.definitionFor(oldDeckId).id;
      host.zones.trashRunnerInstalledCardToHeap(oldDeckId, legalAction);
      if (state.runner.heap.includes(oldDeckId))
        trashedDeckDefinitionIds.push(oldDeckDefinitionId);
    }
  }
  state.runner.rig.hardware.push(cardId);
  if (!host.cards.hasCardImplementationMemoryUnitModifier(definition)) {
    if (definition.mechanics.includes("modify_memory_limit"))
      state.runner.memoryLimit += definition.memoryLimitBonus ?? 1;
    else if ((definition.memoryLimitBonus ?? 0) > 0)
      state.runner.memoryLimit += definition.memoryLimitBonus ?? 0;
  }
  if (host.cards.shouldLoadLegacyRecurringCredits(definition))
    host.counters.setCardCounter(
      cardId,
      "recurring_credit",
      definition.recurringCredits ?? 0,
    );
  if (trashedDeckDefinitionIds.length > 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      deckUniqueReplacement: true,
      trashedDeckDefinitionIds: trashedDeckDefinitionIds.join(","),
    };
  }
}

function installRunnerProgram(
  host: InstallCardHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  hostOnCardId: CardInstanceId | undefined,
  instancePatch: RunnerProgramInstallInstancePatch,
): void {
  completeRunnerProgramRigInstall({
    state: host.state,
    cardId,
    definition,
    usesMemory: !hostOnCardId,
    mustInstance: host.cards.mustInstance,
    setCardCounter: host.counters.setCardCounter,
    addCardCounter: host.counters.addCardCounter,
    shouldLoadLegacyRecurringCredits:
      host.cards.shouldLoadLegacyRecurringCredits,
    instancePatch,
  });
}

function installRunnerResource(
  host: InstallCardHost,
  legalAction: LegalAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
  concealedHiddenRunnerResource: boolean,
): void {
  const territory = runnerTerritoryRule(definition.id);
  const handSizeBefore =
    territory && !concealedHiddenRunnerResource
      ? maxHandSize(host.state, "runner")
      : undefined;
  if (territory) {
    const older = host.state.runner.rig.resources.filter(
      (id) => id !== cardId && isRunnerTerritory(host.state, id),
    );
    const definitions = older.map((id) => host.cards.definitionFor(id).id);
    for (const id of older)
      host.zones.trashRunnerInstalledCardToHeap(id, legalAction);
    if (definitions.length)
      legalAction.payload = {
        ...legalAction.payload,
        territoryReplacedDefinitionIds: definitions.join(","),
      };
  }
  host.state.runner.rig.resources.push(cardId);
  if (handSizeBefore !== undefined) {
    const handSizeAfter = maxHandSize(host.state, "runner");
    if (handSizeAfter !== handSizeBefore)
      legalAction.payload = {
        ...legalAction.payload,
        territoryRunnerHandSizeBefore: handSizeBefore,
        territoryRunnerHandSizeAfter: handSizeAfter,
      };
  }
  if (
    host.cards.shouldLoadLegacyRecurringCredits(definition) &&
    !concealedHiddenRunnerResource
  )
    host.counters.setCardCounter(
      cardId,
      "recurring_credit",
      definition.recurringCredits ?? 0,
    );
  if (concealedHiddenRunnerResource) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenRunnerResourceInstall: true,
      hiddenResourceSlotId: host.runner.hiddenRunnerResourceSlotId(cardId),
      redactedKind: "hidden_runner_resource",
    };
  }
}

/** Effect-owned action costs; installation uses the ordinary root lifecycle and payment. */
export function installCorpRootCardFromEffect(
  host: InstallCardHost,
  legalAction: LegalAction,
  cardId: CardInstanceId,
  serverId: ServerId,
): Pick<CorpServer, "id" | "label"> {
  const definition = host.cards.definitionFor(cardId);
  if (definition.type !== "asset" && definition.type !== "upgrade")
    throw new Error("Der Effekt braucht eine Node oder ein Upgrade.");

  if (serverId === "new_remote") host.servers.assertCorpCanCreateNewDataFort();
  const installCredits = host.servers.rootInstallRezzesOnInstall(definition)
    ? host.payment.rezCostForCard(cardId, serverId)
    : 0;
  if (host.state.corp.credits < installCredits)
    throw new Error("Die normalen Installationskosten sind nicht bezahlbar.");
  const installAction: LegalAction = {
    ...legalAction,
    costs: [{ credits: installCredits }],
    payload: { ...legalAction.payload, serverId, placement: "root" },
  };
  const server = installCorpCard(
    host,
    installAction,
    cardId,
    definition,
    undefined,
  );
  if (installAction.payload) legalAction.payload = installAction.payload;
  if (installAction.resolvedEffects)
    legalAction.resolvedEffects = installAction.resolvedEffects;
  if (installAction.counterMutations)
    legalAction.counterMutations = installAction.counterMutations;
  if (installAction.publicVisibilityTransitions)
    legalAction.publicVisibilityTransitions =
      installAction.publicVisibilityTransitions;
  return { id: server.id, label: server.label };
}

function installCorpCard(
  host: InstallCardHost,
  legalAction: LegalAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
  corpIceInstallQuote: CostQuote | undefined,
): CorpServer {
  const { state } = host;
  const placement = legalAction.payload?.placement;
  if (placement === "ice") {
    const server =
      legalAction.payload?.serverId === "new_remote"
        ? undefined
        : host.servers.mustServer(String(legalAction.payload?.serverId));
    assertCorpIceInstallAllowed(
      definition,
      server ?? { id: "new_remote", kind: "remote" },
    );
    const installServer = server ?? host.servers.createRemote();
    if (corpIceInstallQuote) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...costQuotePublicPayload(corpIceInstallQuote),
      };
    }
    host.payment.spendCredits(
      "corp",
      corpIceInstallQuote?.finalCredits ?? legalAction.costs[0]?.credits ?? 0,
    );
    finalizeCorpIceInstallAfterExternalPayment(
      host,
      cardId,
      installServer,
      legalAction,
      {
        index: normalHqIceInstallIndex(
          state,
          legalAction,
          installServer.ice.length,
        ),
      },
    );
    return installServer;
  }

  host.zones.removeFromAllZones(cardId);
  const server =
    legalAction.payload?.serverId === "new_remote"
      ? host.servers.createRemote()
      : host.servers.mustServer(String(legalAction.payload?.serverId));
  const nodeToReplace = legalAction.payload?.replacedRootCardId;
  if (nodeToReplace !== undefined && typeof nodeToReplace !== "string")
    throw new Error("Das gebundene Node-Ersatzziel ist ungültig.");
  replaceCorpRootNodesForInstall(
    host,
    definition,
    server,
    legalAction,
    nodeToReplace,
  );
  const rootRezOnInstall = host.servers.rootInstallRezzesOnInstall(definition);
  const rootRezCredits = rootRezOnInstall
    ? host.payment.rezCostForCard(cardId, server.id)
    : 0;
  if (
    rootRezOnInstall &&
    (legalAction.costs[0]?.credits ?? 0) !== rootRezCredits
  )
    throw Error("corp_root_install_rez_cost_changed");
  placeCorpRoot(state, cardId, server, rootRezOnInstall, () => {
    if (rootRezOnInstall) host.payment.spendCredits("corp", rootRezCredits);
  });
  host.corp.expireScoredAgendaInstallRezCreditAbilities();
  if (rootRezOnInstall) {
    appendRootRezOnInstallEffect(
      host,
      server,
      cardId,
      definition,
      legalAction,
      rootRezCredits,
    );
  }
  if (rootRezOnInstall && host.corp.isFortTraceBitPoolSource(cardId)) {
    const capacity = host.corp.fortTraceBitPoolCapacityForCard(cardId);
    host.counters.setCardCounter(cardId, "bit", capacity);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId: definition.id,
      counterType: "bit",
      addedCounterAmount: capacity,
      remainingCounters: capacity,
    };
  }
  host.lifecycle.executeOnInstall(legalAction, definition, cardId);
  if (host.corp.isRegionUpgrade(definition)) {
    host.servers.trashOlderRegionUpgradesInServer(server, cardId, legalAction);
  }
  host.servers.markFortActivityForRunGate(server.id, legalAction);
  host.corp.consumeEdgerunnerTempsInstallAction(legalAction);
  applyArmageddonDoomCounterInstallRolls(host, cardId, legalAction);
  return server;
}

/**
 * Completes the canonical Corp ICE install lifecycle after an owning Engine
 * effect has validated and paid its exact install contract. Action and base
 * install costs stay with that owning effect; board legality, fort activity,
 * install-triggered replacements and install/rez-credit invalidation do not.
 */
export function finalizeCorpIceInstallAfterExternalPayment(
  host: InstallCardHost,
  cardId: CardInstanceId,
  server: CorpServer,
  legalAction: LegalAction,
  options: { placement?: "outermost" | "innermost"; index?: number } = {},
): void {
  const definition = host.cards.definitionFor(cardId);
  if (definition.type !== "ice")
    throw new Error("Der externe Corp-ICE-Installpfad braucht ICE.");

  assertCorpIceInstallAllowed(definition, server);
  placeCorpIce(
    host.state,
    server,
    cardId,
    options.index ??
      (options.placement === "innermost" ? 0 : server.ice.length),
  );
  if (host.state.activeSide === "corp")
    ensureCorpTurnFlags(host.state).installedIceThisTurn = true;
  host.corp.expireScoredAgendaInstallRezCreditAbilities();
  host.lifecycle.executeOnInstall(legalAction, definition, cardId);
  host.servers.markFortActivityForRunGate(server.id, legalAction);
  host.corp.consumeEdgerunnerTempsInstallAction(legalAction);
  applyArmageddonDoomCounterInstallRolls(host, cardId, legalAction);
}

/**
 * Completes an already-paid Corp root install for an Engine-owned effect.
 * Mandatory rez-on-install payment stays with the owning sequence, while the
 * canonical install legality, replacement, lifecycle and fort hooks stay here.
 */
export function finalizeCorpRootInstallAfterExternalPayment(
  host: InstallCardHost,
  cardId: CardInstanceId,
  server: CorpServer,
  legalAction: LegalAction,
): void {
  const definition = host.cards.definitionFor(cardId);
  if (
    definition.type !== "asset" &&
    definition.type !== "agenda" &&
    definition.type !== "upgrade"
  )
    throw new Error(
      "Der externe Corp-Root-Installpfad braucht eine Root-Karte.",
    );

  replaceCorpRootNodesForInstall(host, definition, server, legalAction);
  host.zones.removeFromAllZones(cardId);
  placeCorpRoot(host.state, cardId, server, false);
  host.corp.expireScoredAgendaInstallRezCreditAbilities();
  host.lifecycle.executeOnInstall(legalAction, definition, cardId);
  if (host.corp.isRegionUpgrade(definition))
    host.servers.trashOlderRegionUpgradesInServer(server, cardId, legalAction);
  host.servers.markFortActivityForRunGate(server.id, legalAction);
  host.corp.consumeEdgerunnerTempsInstallAction(legalAction);
  applyArmageddonDoomCounterInstallRolls(host, cardId, legalAction);
}

function replaceCorpRootNodesForInstall(
  host: InstallCardHost,
  definition: CardDefinition,
  server: CorpServer,
  legalAction: LegalAction,
  nodeToReplace?: CardInstanceId,
): void {
  if (
    !host.servers.canInstallCorpRootCardInServer(
      definition,
      server,
      nodeToReplace,
    )
  )
    throw new Error(
      "In diesem Server darf diese Karte nicht im Root installiert sein.",
    );
  if (definition.type !== "agenda" && nodeToReplace === undefined) return;

  const capacity = host.servers.corpRootAgendaOrNodeCapacityInServer(server);
  const replacedNodes = nodeToReplace
    ? [nodeToReplace]
    : definition.type === "agenda" &&
        host.servers.corpRootMainCardIdsInServer(server).length >= capacity
      ? host.servers.corpRootAssetIdsInServer(server)
      : [];
  if (replacedNodes.length === 0) return;

  const replacedRootIndices = server.root.flatMap((id, index) =>
    replacedNodes.includes(id) ? [index] : [],
  );
  for (const id of replacedNodes) {
    host.zones.trashCorpInstalledCardToArchives(id, legalAction, "overwrite");
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    rootReplacement: nodeToReplace ? "asset_to_asset" : "asset_to_agenda",
    replacedRootIndices: replacedRootIndices.join(","),
    rootReplacementSingleMainSlot: capacity === 1,
  };
}

function appendRootRezOnInstallEffect(
  host: InstallCardHost,
  server: CorpServer,
  cardId: CardInstanceId,
  definition: CardDefinition,
  legalAction: LegalAction,
  paidCredits: number,
): void {
  const effect: ResolvedGameEffect = {
    effectId: `corp.root_rez_on_install.${server.id}.${cardId}`,
    kind: "rez_card",
    paidCredits,
    visibility: "public",
    side: "corp",
    reason: host.corp.isRegionUpgrade(definition)
      ? "region_install"
      : "install_rez",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    cardDefinitionId: definition.id,
    cardTitle: definition.title,
    serverId: server.id,
    serverLabel: server.label,
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    effect,
  ];
}

function applyArmageddonDoomCounterInstallRolls(
  host: InstallCardHost,
  installedCardId: CardInstanceId,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side && legalAction.side !== "corp") return;
  const owners = CARD_IMPLEMENTATIONS.filter(
    (implementation) =>
      implementation.virusCounter?.onCorpInstall?.kind ===
      "roll_per_counter_trash_installed_card_and_remove_counter_on_success",
  );
  if (owners.length === 0) return;
  if (owners.length !== 1)
    throw new Error(
      `Expected exactly one Corp-install virus-counter owner; received ${owners.length}.`,
    );
  const owner = owners[0]!;
  const virusCounter = owner.virusCounter!;
  const trigger = virusCounter.onCorpInstall!;
  const counterType =
    virusCounter.counterKind as PurgeableRunnerVirusCounterType;
  const corpCounters = state.purgeableRunnerVirusCounters?.corp;
  const countersBefore = purgeableRunnerVirusCounterAmount(
    corpCounters,
    counterType,
  );
  if (!corpCounters || countersBefore <= 0) return;
  let hits = 0;
  const dieRolls: number[] = [];
  for (let index = 0; index < countersBefore; index += 1) {
    const randomPurpose: RandomPurpose = [
      14,
      owner.cardDefinitionId,
      state.stateVersion,
      installedCardId,
      index,
    ];
    const dieRoll = host.counters.rollDeterministicDie(randomPurpose);
    dieRolls.push(dieRoll);
    if (dieRoll === trigger.successDieValue) hits += 1;
  }
  if (hits > 0) {
    const countersRemoved = hits * trigger.removeCounterPerSuccess;
    setPurgeableRunnerVirusCounterAmount(
      corpCounters,
      counterType,
      countersBefore - countersRemoved,
    );
    if (
      Object.keys(corpCounters).length === 0 &&
      state.purgeableRunnerVirusCounters
    )
      delete state.purgeableRunnerVirusCounters.corp;
    if (
      state.purgeableRunnerVirusCounters &&
      !state.purgeableRunnerVirusCounters.corp &&
      !state.purgeableRunnerVirusCounters.servers &&
      !state.purgeableRunnerVirusCounters.effects
    )
      delete state.purgeableRunnerVirusCounters;
    if (state.cardInstances[installedCardId])
      host.zones.trashCorpInstalledCardToArchives(installedCardId, legalAction);
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    proteusDoomInstallRolls: dieRolls.join(","),
    proteusDoomRandomPurpose: 14,
    proteusDoomHits: hits,
    doomCountersBefore: countersBefore,
    doomCountersAfter: purgeableRunnerVirusCounterAmount(
      state.purgeableRunnerVirusCounters?.corp,
      counterType,
    ),
    randomCounterAfter: state.randomCounter,
    proteusDoomSourceDefinitionId: owner.cardDefinitionId,
    ...(hits > 0
      ? {
          trashedInstalledCardDefinitionId:
            host.cards.definitionFor(installedCardId).id,
        }
      : {}),
  };
}
