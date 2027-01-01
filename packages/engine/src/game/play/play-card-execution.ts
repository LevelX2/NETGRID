import { bindActualArchivesRecovery } from "../hidden-zone/corp-archives-recovery-origin";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { validateSelectiveVirusRemovalPlay } from "./corp-selective-virus-removal";
import { assertRunnerTitleRecallOffer } from "./corp-operation-runner-title-recall";
import { assertCorpOperationPlayOrigin } from "../../mechanics/corp-operation-origin";
import { boundNamedIceDerezPrice } from "./named-ice-derez-event";
import {
  assertRunnerHeapTopPlay,
  removeRunnerHeapPlayedPrep,
} from "./runner-heap-top-play";
import { assertPartitionCounterOperationOffer } from "./corp-operation-partition-counters";
import { assertCorpOperationSurchargeOffer } from "../payment/corp-operation-surcharge";
import { ensureSpecialZones } from "../state/zone-mutation";
import { boundOnPlayInstalledCardCost } from "../../mechanics/on-play-installed-card-cost";
import { payOnPlayInstalledCardCost } from "./on-play-installed-card-cost";
import {
  executeRunnerProgramSwap,
  type RunnerProgramSwapExecutionServices,
} from "./runner-program-swap-execution";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  onPlayCardImplementationClickCost,
  chosenExposureProfile,
  scopedExposureProfile,
  printedCostOnPlayImplementation,
} from "../../ability-engine/card-implementation-runtime-shared";
import {
  closeRunnerCostPenaltySupportWindowForPayment,
  openRunnerCostPenaltySupportWindow,
} from "../payment/runner-payment-support";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { restrictedHostedCredits } from "../run/run-duration-payment";
import { definitionFor, mustInstance } from "../state/card-server-lookup";
import {
  corpUtilityImplementationForDefinition,
  corpUtilityPlayClickCost,
  onPlayCardImplementationVariableOperationCreditCostForAction,
} from "./corp-operation-resolution";

type PlayCardResolver = {
  resolve: (state: GameState, legalAction: LegalAction) => void;
};

export type PlayCardExecutionHost = {
  programSwap: RunnerProgramSwapExecutionServices;
  state: GameState;
  zones: {
    removeFromAllZones: (cardId: CardInstanceId) => void;
  };
  payment: {
    spendClick: (side: "corp" | "runner") => void;
    spendCredits: (side: "corp" | "runner", amount: number) => void;
    spendRunnerEventCredits?: (
      amount: number,
      legalAction?: LegalAction,
    ) => void;
  };
  events: {
    runnerEventResolver: (
      definition: CardDefinition,
    ) => PlayCardResolver | undefined;
  };
  operations: {
    canPlayCorpOperation: (definition: CardDefinition) => boolean;
    resolveCorpOperation: (
      definition: CardDefinition,
      legalAction: LegalAction,
    ) => void;
    resolveRunnerLastTurnInstalledResourceTargetId: (
      targetCardId: string,
    ) => CardInstanceId | undefined;
  };
  cardImplementation: {
    canPlayPrintedCostOnPlay: (definition: CardDefinition) => boolean;
    executeOnPlayAbility: (
      legalAction: LegalAction,
      definition: CardDefinition,
      cardId: CardInstanceId,
    ) => void;
    resolveRunnerTargetedEventImplementation: (
      definition: CardDefinition,
      legalAction: LegalAction,
    ) => boolean;
    resolvePostOnPlayGenericFollowups: (
      definition: CardDefinition,
      legalAction: LegalAction,
    ) => void;
    hasPrintedCostOnPlay: (definition: CardDefinition) => boolean;
    additionalOperationCost: (definition: CardDefinition) => number;
    needsLastTurnResourceTarget: (definition: CardDefinition) => boolean;
  };
};

export type PlayCardExecutionResult = {
  handled: boolean;
};

export function handlePlayCardExecution(
  host: PlayCardExecutionHost,
  legalAction: LegalAction,
): PlayCardExecutionResult {
  switch (legalAction.type) {
    case "play_event":
      executePlayEventAction(host, legalAction);
      return { handled: true };
    case "play_operation":
      executePlayOperationAction(host, legalAction);
      return { handled: true };
    default:
      return { handled: false };
  }
}

function executePlayEventAction(
  host: PlayCardExecutionHost,
  legalAction: LegalAction,
): void {
  const cardId = String(legalAction.payload?.cardId) as CardInstanceId;
  const playedFromHeap = assertRunnerHeapTopPlay(
    host.state,
    legalAction,
    cardId,
  );
  if (executeRunnerProgramSwap(host.state, legalAction, host.programSwap))
    return;
  const definition = definitionFor(host.state, cardId);
  const ability = printedCostOnPlayImplementation(definition);
  const sourceDisposition = ability?.sourceDisposition;
  const returnProfile =
    sourceDisposition?.kind === "return_to_grip_instead_of_trash"
      ? sourceDisposition
      : undefined;
  const returnToGripRequested =
    legalAction.payload?.onPlaySourceDisposition ===
    "return_to_grip_instead_of_trash";
  if (
    legalAction.payload?.onPlaySourceDisposition !== undefined &&
    (playedFromHeap ||
      !returnToGripRequested ||
      sourceDisposition?.kind !== "return_to_grip_instead_of_trash" ||
      sourceDisposition.decisionTiming !== "when_played")
  )
    throw new Error("Die Event-Ablageentscheidung ist nicht mehr gueltig.");
  const additionalSourceDispositionCost = returnToGripRequested
    ? (returnProfile?.additionalCreditCost ?? 0)
    : 0;
  if (
    returnToGripRequested &&
    legalAction.payload?.additionalSourceDispositionCreditCost !==
      additionalSourceDispositionCost
  )
    throw new Error("Die Event-Ablagekosten sind nicht mehr gueltig.");
  const expectedCreditCost =
    fixedPlayCostCredits(definition) + additionalSourceDispositionCost;
  if (legalAction.costs[0]?.credits !== expectedCreditCost)
    throw new Error("Die Event-Kosten sind nicht mehr gueltig.");
  const installRun = cardImplementationForDefinitionId(
    definition.id,
  )?.runnerEventLongtail;
  if (
    installRun?.kind === "install_grip_then_central_run" &&
    (legalAction.costs[0]?.clicks !== 1 + installRun.additionalClicks ||
      legalAction.payload?.runnerEventInstallThenCentralRun !== true)
  )
    throw Error("install_then_run_play_cost_unbound");
  if (host.cardImplementation.canPlayPrintedCostOnPlay(definition)) {
    const expectedClicks = ability
      ? onPlayCardImplementationClickCost(ability)
      : 1;
    if ((legalAction.costs[0]?.clicks ?? 1) !== expectedClicks)
      throw new Error("Die Event-Klickkosten sind nicht mehr gueltig.");
  }
  boundOnPlayInstalledCardCost(host.state, legalAction);
  const creditCost = expectedCreditCost;
  const availableWithoutSupport =
    host.state.runner.credits +
    (host.payment.spendRunnerEventCredits
      ? restrictedHostedCredits(host.state, "play_events")
      : 0);
  const namedIceDerezPrice = boundNamedIceDerezPrice(
    host.state,
    definition,
    legalAction,
    Math.max(host.state.runner.credits, availableWithoutSupport),
  );
  const eventCreditsAfterBinding =
    availableWithoutSupport - (namedIceDerezPrice ?? 0);
  if (creditCost > 0) {
    if (
      openRunnerCostPenaltySupportWindow(host.state, legalAction, {
        amount: creditCost,
        availableWithoutSupport: eventCreditsAfterBinding,
        context: "runner_pool",
      })
    )
      return;
    closeRunnerCostPenaltySupportWindowForPayment(
      host.state,
      legalAction,
      creditCost,
    );
  }
  if (namedIceDerezPrice !== undefined)
    host.payment.spendCredits("runner", namedIceDerezPrice);
  spendPlayClicks(host, "runner", legalAction.costs[0]?.clicks ?? 1);
  if (host.payment.spendRunnerEventCredits)
    host.payment.spendRunnerEventCredits(creditCost, legalAction);
  else host.payment.spendCredits("runner", creditCost);
  if (ability?.effects.some(e=>e.kind==="choose_stack_or_trash_program_install"))
    legalAction.temporaryProgramInstallPaid={credits:creditCost,clicks:legalAction.costs[0]?.clicks??1};
  if (ability?.effects.some(e=>e.kind==="uninstall_programs_search_stack_install"))
    legalAction.payload={...legalAction.payload,directStackInstallPaidCredits:creditCost,directStackInstallPaidClicks:legalAction.costs[0]?.clicks??1};
  if (chosenExposureProfile(ability) || scopedExposureProfile(ability))
    legalAction.payload = { ...legalAction.payload, exposurePlayPaidCredits: creditCost };
  if (ability?.effects.at(-1)?.kind === "optional_free_maintenance")
    legalAction.payload = { ...legalAction.payload, freeMaintenancePlayPaidCredits: creditCost };
  host.zones.removeFromAllZones(cardId);
  if (playedFromHeap)
    removeRunnerHeapPlayedPrep(host.state, legalAction, cardId);
  else if (sourceDisposition?.kind === "remove_from_game_when_played") {
    ensureSpecialZones(host.state).removedFromGame.push(cardId);
    host.state.cardInstances[cardId] = {
      ...mustInstance(host.state.cardInstances, cardId),
      faceup: true,
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
    };
    legalAction.payload = {
      ...legalAction.payload,
      sourceRemoved: true,
      removedCardDefinitionId: definition.id,
      specialZone: "removed_from_game",
      specialZoneVisibility: "public",
    };
  } else {
    host.state.runner.heap.push(cardId);
    host.state.cardInstances[cardId] = {
      ...mustInstance(host.state.cardInstances, cardId),
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    };
  }
  if(legalAction.temporaryProgramInstallPaid)
    host.state.cardInstances[cardId]!.temporaryProgramInstallOriginVersion=host.state.stateVersion+1;
  payOnPlayInstalledCardCost(host.state, legalAction);
  const resolver = host.events.runnerEventResolver(definition);
  if (
    host.cardImplementation.resolveRunnerTargetedEventImplementation(
      definition,
      legalAction,
    )
  )
    return;
  if (host.cardImplementation.canPlayPrintedCostOnPlay(definition)) {
    host.cardImplementation.executeOnPlayAbility(
      legalAction,
      definition,
      cardId,
    );
    if (host.state.winner) return;
    host.cardImplementation.resolvePostOnPlayGenericFollowups(
      definition,
      legalAction,
    );
    if (returnToGripRequested) {
      if (!host.state.runner.heap.includes(cardId))
        throw new Error(
          "Das Event kann nach seiner Aufloesung nicht zurueckgenommen werden.",
        );
      host.zones.removeFromAllZones(cardId);
      host.state.runner.grip.push(cardId);
      host.state.cardInstances[cardId] = {
        ...mustInstance(host.state.cardInstances, cardId),
        faceup: false,
        zone: { side: "runner", zone: "grip" },
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        sourceReturnedToGrip: true,
      };
    }
    return;
  }
  if (resolver) {
    resolver.resolve(host.state, legalAction);
    return;
  }
  throw new Error(`Kein Runner-Event-Resolver fuer ${definition.id}.`);
}

function executePlayOperationAction(
  host: PlayCardExecutionHost,
  legalAction: LegalAction,
): void {
  if (!legalAction.payload?.cardId)
    throw new Error("Die Operation hat keine gueltige Karte.");
  const origin=assertCorpOperationPlayOrigin(
    host.state,
    legalAction,
    String(legalAction.payload.cardId),
  );
  const operationCreditCost = requiredCreditCost(
    legalAction,
    "Die Operation hat keine gueltigen Credit-Kosten.",
  );
  const surcharge = assertCorpOperationSurchargeOffer(host.state, legalAction);
  let waivePlayClick = false;

  {
    const cardId = String(legalAction.payload.cardId) as CardInstanceId;
    const definition = definitionFor(host.state, cardId);
    waivePlayClick =
      validateSelectiveVirusRemovalPlay(host.state, legalAction, definition, surcharge.amount) === "turn_start";
    if (!waivePlayClick && !host.operations.canPlayCorpOperation(definition))
      throw new Error(
        "Diese Operation ist im aktuellen Zustand nicht spielbar.",
      );
    const utility = corpUtilityImplementationForDefinition(definition.id);
    if (utility?.kind === "return_installed_runner_title_copies")
      assertRunnerTitleRecallOffer(
        host.state,
        definition,
        legalAction,
        utility,
        surcharge.amount,
      );
    if (utility?.kind === "pay_to_add_partition_counters")
      assertPartitionCounterOperationOffer(
        host.state,
        definition,
        legalAction,
        utility,
        surcharge.amount,
      );
    const expectedUtilityClicks = corpUtilityPlayClickCost(utility);
    if (
      expectedUtilityClicks > 1 &&
      (legalAction.costs[0]?.clicks ?? 1) !== expectedUtilityClicks
    )
      throw new Error("Die Operation-Klickkosten sind nicht mehr gueltig.");
    if (host.cardImplementation.hasPrintedCostOnPlay(definition)) {
      const expectedCost =
        onPlayCardImplementationVariableOperationCreditCostForAction(
          definition,
          legalAction,
          host.state,
        ) ??
        fixedPlayCostCredits(definition) +
          host.cardImplementation.additionalOperationCost(definition);
      if (operationCreditCost !== expectedCost + surcharge.amount)
        throw new Error("Die Operation-Kosten sind nicht mehr gueltig.");
      const ability = printedCostOnPlayImplementation(definition);
      const expectedClicks = ability
        ? onPlayCardImplementationClickCost(ability)
        : 1;
      if ((legalAction.costs[0]?.clicks ?? 1) !== expectedClicks)
        throw new Error("Die Operation-Klickkosten sind nicht mehr gueltig.");
      if (
        host.cardImplementation.needsLastTurnResourceTarget(definition) &&
        !host.operations.resolveRunnerLastTurnInstalledResourceTargetId(
          String(legalAction.payload.traceSuccessTargetCardId ?? ""),
        )
      )
        throw new Error("Das Operation-Ziel ist nicht mehr gueltig.");
    }
  }
  if (corpGeneralCreditAvailability(host.state) < operationCreditCost)
    throw new Error(
      "Die Operation benötigt ausreichend nicht zweckgebundene Credits.",
    );
  if (!waivePlayClick)
    spendPlayClicks(host, "corp", legalAction.costs[0]?.clicks ?? 1);
  host.payment.spendCredits("corp", operationCreditCost);
  if (legalAction.payload?.cardId) {
    const cardId = String(legalAction.payload.cardId) as CardInstanceId;
    const definition = definitionFor(host.state, cardId);
    host.zones.removeFromAllZones(cardId);
    host.state.corp.archives.push(cardId);
    host.state.cardInstances[cardId] = {
      ...mustInstance(host.state.cardInstances, cardId),
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "archives" },
    };
    const recovery=corpUtilityImplementationForDefinition(definition.id);
    if(recovery?.kind==="corp_archives_to_hq")bindActualArchivesRecovery(host.state,cardId,recovery,origin,operationCreditCost,legalAction.costs[0]?.clicks??1,legalAction);
    host.operations.resolveCorpOperation(definition, legalAction);
    if (surcharge.amount > 0) {
      legalAction.payload = {
        ...legalAction.payload,
        corpOperationSurchargePaid: surcharge.amount,
        corpOperationSurchargeDefinitionIds: surcharge.definitionIds.join(","),
      };
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        ...surcharge.sources.map(({ definitionId, amount }) => ({
          effectId: `corp.operation.surcharge.${definitionId}`,
          kind: "lose_credits" as const,
          visibility: "public" as const,
          side: "corp" as const,
          reason: "corp_operation_surcharge",
          amount,
          sourceDefinitionId: definitionId,
        })),
      ];
    }
  }
}

function requiredCreditCost(legalAction: LegalAction, message: string): number {
  const creditCost = legalAction.costs[0]?.credits;
  if (
    typeof creditCost !== "number" ||
    !Number.isInteger(creditCost) ||
    creditCost < 0
  )
    throw new Error(message);
  return creditCost;
}

function spendPlayClicks(
  host: PlayCardExecutionHost,
  side: "corp" | "runner",
  amount: number,
): void {
  const clicks = Math.max(1, Math.floor(amount));
  for (let index = 0; index < clicks; index += 1) {
    host.payment.spendClick(side);
  }
}
