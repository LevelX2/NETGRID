import { clearCorpInstalledRunIncomeBanksOnSuccess } from "../turn/corp-installed-run-income-bank";
import { releaseRunDestinationLockOnSuccess } from "./run-destination-lock";
import { settleCentralSuccessfulRunCreditBanks } from "../turn/runner-central-run-credit-banks";
import { settleSuccessfulRunArchiveService } from "./successful-run-archive-service";
import {
  COUNTER_SABOTAGE,
  startSuccessfulRunCounterSabotage,
} from "./successful-run-counter-sabotage";
import { openInstalledIceTrashAttempt } from "./installed-ice-trash-protection";
import { runnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { runnerTrashBlockedInFort } from "./fort-trash-protection";
import { bindCentralPileShunt } from "../access/central-pile-shunt";
import { applySuccessfulRunFortIceStrengthReduction } from "../../ability-engine/temporary-fort-ice-strength";
import { startSuccessfulRunHqOperationReview } from "./successful-run-hq-operation-review";
import { commitCyberpunkBreach } from "../access/cyberpunk-breach";
import {
  activeCorpIceReserve,
  reservedIceIds,
  corpIceReserveBinding,
} from "../install/corp-ice-reserve";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import {
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { openProgramReserve } from "./open-program-reserve";
import { openRunHardwareSearch } from "./successful-run-hardware";
import { openSuccessfulRunSparePart } from "./successful-run-spare-part";
import {
  captureSuccessfulRunTagCredits,
  openSuccessfulRunTagCredits,
} from "./successful-run-tag-credits";
import { recordSuccessfulRunnerTurnRun } from "../../mechanics/runner-turn-run-history";
import { creditGainPublicPayload } from "../economy/credit-gain";
import type { RandomPurpose } from "@netgrid/shared";
import {
  corpSuccessfulRunInterventionSource,
  type CorpSuccessfulRunInterventionKind,
} from "@netgrid/shared";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  accessCountPayloadForBreach,
  buildBreachState,
  installedAccessBonusForServer,
  type BreachStateHost,
} from "../access/breach-state";
import { credits } from "../state/economy-mutation";
import {
  successfulRunEffectTargetMatches,
  successfulRunServerId,
} from "./run-server-identities";
import { temporaryEncounterOptionFacts } from "./temporary-encounter-option-facts";
import { openCorpHqBeforeAccess } from "../hidden-zone/corp-hand-archive";
import { openCorpRootToHq } from "./corp-root-to-hq";
import {
  captureCorpSuccessfulRunIceStrain,
  openCorpSuccessfulRunIceStrain,
} from "./corp-successful-run-ice-strain";
import { captureFortAccessLimit } from "./corp-stored-access-limit";
import {
  captureSuccessfulRunTagTolls,
  openSuccessfulRunTagToll,
} from "./successful-run-tag-toll";
import {
  startSuccessfulRunRdReorder,
  resolveSuccessfulRunRdReorder,
} from "./successful-run-rd-reorder";

type ActiveRun = NonNullable<GameState["run"]>;
type SuccessfulRunTagContinuation = Extract<
  NonNullable<GameState["pendingAddTagContinuation"]>,
  { kind: "successful_run_access_replacement" }
>;
const GYPSY_RD_REVEAL_CHOICE_SOURCE = "successful_run.gypsy_rd_reveal";
const GYPSY_RD_REVEAL_NEXT_OPTION_ID = "reveal_next";
const GYPSY_RD_REVEAL_FINISH_OPTION_ID = "finish";

export type SuccessfulRunInterventionKind = CorpSuccessfulRunInterventionKind;

export type RunAccessTransitionHost = {
  state: GameState;
  breach: BreachStateHost;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
  };
  runner: {
    ensureTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
    awardEventAgendaPoint?: (
      sourceCardId: CardInstanceId,
      sourceDefinitionId: CardDefinitionId,
      legalAction?: LegalAction,
    ) => void;
  };
  draw: {
    drawCorpCards: (count: number) => void;
  };
  tags: {
    addRunnerTagsWithPrevention: (
      legalAction: LegalAction,
      amount: number,
      source: string,
    ) => boolean;
  };
  trash?: {
    trashCorpInstalledCardToArchives: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
  };
  rng: {
    shuffleStateIds: (
      ids: CardInstanceId[],
      purpose: RandomPurpose,
    ) => CardInstanceId[];
  };
  access: {
    hasHiddenResourceAccessStartActions: (
      run: ActiveRun,
      serverId: Exclude<ServerId, "new_remote">,
      legalAction?: LegalAction,
    ) => boolean;
    advanceArchivesBreachPastNonDecisionCards: (
      legalAction?: LegalAction,
    ) => void;
    applyHqAccessExposeInstalledCorpCards: (
      serverId: Exclude<ServerId, "new_remote">,
      legalAction: LegalAction,
    ) => void;
    findPreAccessTopRdReorderSource: (
      run: ActiveRun,
    ) => CardInstanceId | undefined;
    isPreAccessTopRdReorderSource: (cardId: CardInstanceId) => boolean;
    startRunnerPrivateLookChoice: (
      sourceCardId: CardInstanceId,
      sourceDefinitionId: CardDefinitionId,
      zone: Extract<ServerId, "rd" | "hq">,
      count: number | "all",
      reason: "ability" | "successful_run" | "post_access",
      legalAction?: LegalAction,
    ) => boolean;
  };
  run: {
    applySuccessfulRunCounterTriggers: (
      run: ActiveRun,
      legalAction?: LegalAction,
    ) => void;
    finishRun: (successful: boolean, legalAction?: LegalAction) => void;
    successfulRunInterventionKindForSource: (
      sourceCardId: CardInstanceId,
    ) => SuccessfulRunInterventionKind | undefined;
    successfulRunInterventionCost: (
      kind: SuccessfulRunInterventionKind,
      serverId: Exclude<ServerId, "new_remote">,
      hqIceId: CardInstanceId,
    ) => number;
  };
  choices: {
    selectedChoiceIds: (
      selectedChoices: PlayerAction["selectedChoices"],
    ) => string[];
  };
};

export type RunAccessTransitionResult = {
  handled: boolean;
  accessStarted?: boolean;
  accessSkipped?: boolean;
  replacementApplied?: string;
  serverId?: Exclude<ServerId, "new_remote">;
  accessCount?: number;
  runFinished?: boolean;
  stateChanged?: boolean;
  resolvedPayload?: NonNullable<LegalAction["payload"]>;
};

export function enterAccessFromSuccessfulRun(
  host: RunAccessTransitionHost,
  legalAction?: LegalAction,
): RunAccessTransitionResult {
  let run = mustRun(host);
  if (!successfulRunEffectTargetMatches(run)) {
    // A deflected run succeeds on its actual fort, without the fixed-fort
    // event's access replacement, bonus or successful-run identity override.
    run.accessCount =
      1 + installedAccessBonusForServer(host.breach, run.attackedServerId);
    delete run.accessServerOverride;
    delete run.successfulRunServerOverride;
    delete run.successfulRunAccessReplacement;
    delete run.successfulRunFortIceStrengthReduction;
    delete run.freeTrashAccessZones;
    delete run.conditionalAccessBonus;
    delete run.conditionalAccessBonusApplied;
    delete run.pendingSuccessBonusCredits;
    delete run.successfulRunCreditLoss;
    delete run.successfulRunRunnerTagGain;
    delete run.successfulRunCorpDraw;
    delete run.successfulRunRunnerCreditGain;
    delete run.successfulRunArchiveService;
    delete run.successfulRunBeforeAccessCreditGain;
    delete run.successfulRunHardwareInstallMaxCost;
    delete run.successfulRunReturnSparePart;
    delete run.lockedSparePart;
    delete run.successfulRunRequiresCorpCredits;
    delete run.successfulRunPrivateLookCount;
    delete run.successfulRunRdTopReorderCount;
    delete run.successfulRunArchivesMoveCount;
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        successfulRunEffectTargetMatched: false,
        ...(run.successfulRunEffectTargetServerId
          ? {
              successfulRunEffectTargetServerId:
                run.successfulRunEffectTargetServerId,
            }
          : {}),
        serverId: run.attackedServerId,
      };
    }
  }
  if (run.successfulAttackedFortAccessBonus !== undefined) {
    // The modifier belongs to the actual attacked fort, not to the original target.
    run.accessCount =
      Math.max(
        1,
        (run.accessCount ?? 1) -
          (run.successfulAttackedFortInitialInstalledBonus ?? 0),
      ) +
      run.successfulAttackedFortAccessBonus +
      installedAccessBonusForServer(host.breach, run.attackedServerId);
    delete run.successfulAttackedFortInitialInstalledBonus;
    delete run.successfulAttackedFortAccessBonus;
  }
  if (startSuccessfulRunInterventionChoice(host, run, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  // Delayed-success ICE interventions above still belong to the run before
  // success. Reactions below must not retroactively satisfy this condition.
  if (
    run.conditionalAccessBonus?.kind === "runner_overloaded_before_success" &&
    run.runnerMaintenanceEntryAtSuccess === undefined
  )
    run.runnerMaintenanceEntryAtSuccess =
      run.runnerMaintenanceEntryThisRun === true;
  releaseRunDestinationLockOnSuccess(host.state, run, legalAction);
  settleCentralSuccessfulRunCreditBanks(
    host.state,
    successfulRunServerId(run),
    legalAction,
  );
  captureSuccessfulRunTagCredits(host.state);
  recordSuccessfulRunnerTurnRun(host.state, successfulRunServerId(run));
  clearCorpInstalledRunIncomeBanksOnSuccess(
    host.state,
    run.attackedServerId,
    legalAction,
  );
  captureSuccessfulRunTagTolls(host.state);
  captureCorpSuccessfulRunIceStrain(host.state);
  if (openSuccessfulRunTagCredits(host.state, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (
    startCorpShuffleRunnerGripAfterSuccessfulRunChoice(host, run, legalAction)
  )
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  markSuccessfulRunForTurn(host, run);
  if (!run.successfulRunCounterTriggersApplied) {
    run.successfulRunCounterTriggersApplied = true;
    host.run.applySuccessfulRunCounterTriggers(run, legalAction);
    if (host.state.pendingVirusCounterPrevention) {
      run.successfulRunCounterPreventionPending = true;
      return {
        handled: true,
        stateChanged: true,
        ...resolvedPayloadFor(legalAction),
      };
    }
  }
  if (settleSuccessfulRunArchiveService(host.state, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (openSuccessfulRunTagToll(host.state))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (openSuccessfulRunSparePart(host.state, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (openRunHardwareSearch(host.state))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (openProgramReserve(host.state, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  if (startSuccessfulRunRdReorder(host.state, legalAction))
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  run = mustRun(host);
  if (
    run.successfulRunAccessReplacement === "reduce_fort_ice_strength_for_turn"
  ) {
    applySuccessfulRunFortIceStrengthReduction(host.state, legalAction);
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "reduce_fort_ice_strength_for_turn",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (run.successfulRunAccessReplacement === COUNTER_SABOTAGE)
    return startSuccessfulRunCounterSabotage(host, legalAction);
  if (run.successfulRunAccessReplacement === "optional_runner_gain_credits") {
    const amount = run.successfulRunRunnerCreditGain;
    if (
      !Number.isSafeInteger(amount) ||
      (amount ?? 0) <= 0 ||
      !run.successfulRunSourceCardId ||
      !run.successfulRunSourceDefinitionId
    )
      throw new Error("RUN_CREDIT_REPLACEMENT_BINDING_INVALID");
    if (host.state.pendingChoice)
      throw new Error("RUN_CREDIT_REPLACEMENT_CHOICE_ALREADY_OPEN");
    host.state.run = { ...run, phase: "access", successful: true };
    host.state.pendingChoice = {
      choiceId: `successful_run_credit_gain_${run.runId}_${host.state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("successful_run.credit_gain_replacement", {
        runId: run.runId,
        stateVersion: host.state.stateVersion + 1,
      }),
      sourceCardInstanceId: run.successfulRunSourceCardId,
      sourceCardDefinitionId: run.successfulRunSourceDefinitionId,
      presentationKey: "successful_run_credit_replacement",
      prompt: "Alle Zugriffe gegen Credits eintauschen?",
      kind: "select_option",
      options: [
        { id: "access", label: "Regulär zugreifen", value: "access" },
        {
          id: "gain_credits",
          label: `Auf alle Zugriffe verzichten und ${amount} Credits erhalten`,
          value: amount!,
          metadata: { amount: amount! },
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: host.state.stateVersion + 1,
      visibility: "public",
    };
    if (legalAction)
      legalAction.payload = {
        ...legalAction.payload,
        creditAccessReplacementChoiceOpened: true,
        creditAccessReplacementAmount: amount!,
        serverId: run.attackedServerId,
        hiddenZoneBarrier: true,
        ...sourcePayloadForSuccessfulRunReplacement(run),
      };
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (
    run.successfulRunAccessReplacement === "corp_lose_credits" &&
    (!run.successfulRunRequiresCorpCredits || host.state.corp.credits > 0)
  ) {
    if (applySuccessfulRunAccessReplacement(host, run, legalAction))
      return suspendedSuccessfulRunReplacementResult(run, legalAction);
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "corp_lose_credits",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (run.successfulRunAccessReplacement === "runner_spend_corp_lose_credits") {
    startSuccessfulRunCreditLossSpendChoice(host, run, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "runner_spend_corp_lose_credits",
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (run.successfulRunAccessReplacement === "private_hq_operation_review")
    return startSuccessfulRunHqOperationReview(host, run, legalAction);
  if (run.successfulRunAccessReplacement === "private_look_top_rd") {
    return startSuccessfulRunPrivateLookChoice(host, run, legalAction);
  }
  if (run.successfulRunAccessReplacement === "archives_faceup_to_rd") {
    applyArchivesFaceupToRdReplacement(host, run, legalAction);
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "archives_faceup_to_rd",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (
    run.successfulRunAccessReplacement ===
    "trash_rezzed_ice_on_fort_and_tag_runner"
  ) {
    if (applySuccessfulRunAccessReplacement(host, run, legalAction))
      return suspendedSuccessfulRunReplacementResult(run, legalAction);
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "trash_rezzed_ice_on_fort_and_tag_runner",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (run.successfulRunAccessReplacement === "runner_gain_agenda_point") {
    if (applySuccessfulRunAccessReplacement(host, run, legalAction))
      return suspendedSuccessfulRunReplacementResult(run, legalAction);
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "runner_gain_agenda_point",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (
    run.successfulRunAccessReplacement === "reveal_rd_until_agenda_store_in_hq"
  ) {
    startRevealRdUntilAgendaStoreInHqChoice(host, run, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "reveal_rd_until_agenda_store_in_hq",
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  run = bindCentralPileShunt(host.state, run, legalAction);
  if (
    openCorpSuccessfulRunIceStrain(host.state) ||
    openCorpRootToHq(host.state) ||
    openCorpHqBeforeAccess(host.state)
  )
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  run = applyConditionalAccessBonus(host, run, legalAction);
  const microtechSourceId = host.access.findPreAccessTopRdReorderSource(run);
  if (microtechSourceId) {
    startPreAccessTopRdReorderChoice(host, run, microtechSourceId, legalAction);
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  const accessServerId =
    run.centralPileShunt?.to ??
    run.accessServerOverride ??
    run.attackedServerId;
  if (
    !run.hiddenRunnerResourceAccessStartWindowClosed &&
    (holdsEmptyWindows(host.state, "runner") ||
      host.access.hasHiddenResourceAccessStartActions(
        run,
        accessServerId,
        legalAction,
      ))
  ) {
    host.state.run = {
      ...run,
      hiddenRunnerResourceAccessStartServerId: accessServerId,
    };
    host.state.activeSide = "runner";
    host.state.timingPoint = "game.checkpoint";
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenRunnerResourceAccessStartWindowOpened: true,
        serverId: accessServerId,
      };
    }
    return {
      handled: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  captureFortAccessLimit(host.state, run, legalAction);
  revealArchivesAtBreachStart(host, run, legalAction);
  commitCyberpunkBreach(host.state, run, accessServerId, legalAction);
  const breach = buildBreachState(host.breach, run);
  if (breach.queue.length === 0) {
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      serverId: breach.serverId,
      ...(breach.pileServerId ? { accessServerId: breach.pileServerId } : {}),
      breachId: breach.breachId,
      ...accessCountPayloadForBreach(host.breach, breach),
    };
  }
  const { accessedCardId: _accessedCardId, ...runWithoutAccessedCard } = run;
  host.state.run = {
    ...runWithoutAccessedCard,
    phase: "access",
    successful: true,
    breach,
  };
  if (legalAction) {
    host.access.applyHqAccessExposeInstalledCorpCards(
      breach.pileServerId ?? breach.serverId,
      legalAction,
    );
  }
  host.access.advanceArchivesBreachPastNonDecisionCards(legalAction);
  if (!host.state.run)
    return {
      handled: true,
      accessStarted: true,
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  host.state.timingPoint = "access.resolve_card";
  host.state.activeSide = "runner";
  return {
    handled: true,
    accessStarted: true,
    serverId: breach.serverId,
    accessCount: breach.queue.length,
    stateChanged: true,
    ...resolvedPayloadFor(legalAction),
  };
}

import { loseCorpCreditsFromCard } from "../economy/credit-loss";

export function sourcePayloadForSuccessfulRunReplacement(
  run: ActiveRun,
): Record<string, string | number> {
  return {
    ...(run.successfulRunSourceCardId
      ? { cardId: run.successfulRunSourceCardId }
      : {}),
    ...(run.successfulRunSourceDefinitionId
      ? { sourceDefinitionId: run.successfulRunSourceDefinitionId }
      : {}),
    ...(run.successfulRunSourceTitle
      ? { sourceTitle: run.successfulRunSourceTitle }
      : {}),
  };
}

export function resolveSuccessfulRunCreditReplacementChoice(
  host: RunAccessTransitionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  if (
    isChoiceSourceOf(
      host.state.pendingChoice?.source,
      "successful_run.credit_gain_replacement",
    )
  ) {
    resolveSuccessfulRunCreditGainReplacementChoice(
      host,
      legalAction,
      playerAction,
    );
    return;
  }
  const choice = host.state.pendingChoice;
  const run = host.state.run;
  if (
    !choice ||
    !run ||
    !isChoiceSourceOf(choice.source, "successful_run.credit_loss_spend")
  )
    throw new Error("Es ist keine Successful-Run-Credit-Loss-Choice offen.");
  if (run.successfulRunAccessReplacement !== "runner_spend_corp_lose_credits")
    throw new Error("Credit-Loss-Spend passt nicht zum aktuellen Run.");
  const selectedId =
    host.choices.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  const option = choice.options.find(
    (candidate) => candidate.id === selectedId,
  );
  const amount = Number(option?.value ?? -1);
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Credit-Loss-Betrag ist ungueltig.");
  if (amount > host.state.runner.credits)
    throw new Error("Der Runner kann diesen Credit-Loss-Betrag nicht zahlen.");
  const corpCreditsBefore = host.state.corp.credits;
  host.state.runner.credits -= amount;
  if (!run.successfulRunSourceDefinitionId)
    throw Error("credit_loss_run_source_missing");
  loseCorpCreditsFromCard(
    host.state,
    amount,
    {
      kind: "card_effect",
      controller: "runner",
      sourceDefinitionId: run.successfulRunSourceDefinitionId,
      ...(run.successfulRunSourceCardId
        ? { sourceCardId: run.successfulRunSourceCardId }
        : {}),
    },
    legalAction,
  );
  const corpLostCredits = corpCreditsBefore - host.state.corp.credits;
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    accessReplacement: "runner_spend_corp_lose_credits",
    runnerPaidAmount: amount,
    corpLostCredits,
    runnerCreditsAfter: host.state.runner.credits,
    corpCreditsAfter: host.state.corp.credits,
    hiddenZoneBarrier: true,
    ...sourcePayloadForSuccessfulRunReplacement(run),
  };
  host.run.finishRun(true, legalAction);
}

export function resolvePreAccessTopRdReorderChoice(
  host: RunAccessTransitionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = host.state.pendingChoice;
  if (
    resolveSuccessfulRunRdReorder(
      host.state,
      legalAction,
      playerAction,
      host.choices.selectedChoiceIds(playerAction.selectedChoices),
    )
  ) {
    enterAccessFromSuccessfulRun(host, legalAction);
    return;
  }
  if (
    !choice ||
    !isChoiceSourceOf(
      choice.source,
      "pre_access.top_rd_reorder",
      "pre_access.top_rd_reorder_prefix",
    )
  )
    throw new Error("Es ist keine Pre-Access-R&D-Reorder-Choice offen.");
  const sourceCardId = readChoiceBindings(
    choice.source,
    "pre_access.top_rd_reorder",
  )?.sourceCardId;
  if (!sourceCardId || !host.access.isPreAccessTopRdReorderSource(sourceCardId))
    throw new Error(
      "Die Pre-Access-R&D-Reorder-Quelle ist nicht mehr installiert.",
    );
  const selectedId =
    host.choices.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  const option = choice.options.find(
    (candidate) => candidate.id === selectedId,
  );
  const amount = Number(option?.value ?? -1);
  if (
    !Number.isInteger(amount) ||
    amount < 0 ||
    amount > host.state.corp.rd.length
  )
    throw new Error("Die R&D-Cut-Anzahl ist ungueltig.");
  if (amount > 0) {
    const moved = host.state.corp.rd.slice(0, amount);
    host.state.corp.rd = [...host.state.corp.rd.slice(amount), ...moved];
  }
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "pre_access_top_rd_reorder",
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    movedCount: amount,
  };
  enterAccessFromSuccessfulRun(host, legalAction);
}

export function resolveRevealRdUntilAgendaStoreInHqChoice(
  host: RunAccessTransitionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = host.state.pendingChoice;
  const run = host.state.run;
  if (
    !choice ||
    !run ||
    !isChoiceSourceOf(choice.source, GYPSY_RD_REVEAL_CHOICE_SOURCE)
  )
    throw new Error("Es ist keine Gypsy-R&D-Reveal-Choice offen.");
  if (
    run.successfulRunAccessReplacement !== "reveal_rd_until_agenda_store_in_hq"
  )
    throw new Error("Gypsy-R&D-Reveal passt nicht zum aktuellen Run.");
  const { runId, revealedCardIds: revealedIds } =
    readChoiceBindings(choice.source, GYPSY_RD_REVEAL_CHOICE_SOURCE) ?? {};
  if (runId !== run.runId || !revealedIds)
    throw new Error("Gypsy-R&D-Reveal passt nicht mehr zum aktuellen Run.");
  assertGypsyRevealedPrefix(host, revealedIds);
  const selectedId =
    host.choices.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  if (selectedId === GYPSY_RD_REVEAL_NEXT_OPTION_ID) {
    revealNextGypsyRdCard(host, run, revealedIds, legalAction);
    return;
  }
  if (selectedId === GYPSY_RD_REVEAL_FINISH_OPTION_ID) {
    finishGypsyRdReveal(host, run, revealedIds, legalAction);
    return;
  }
  throw new Error("Die Gypsy-R&D-Reveal-Auswahl ist ungueltig.");
}

function interventionIceIds(
  host: RunAccessTransitionHost,
  sourceId: CardInstanceId,
) {
  const kind = host.run.successfulRunInterventionKindForSource(sourceId);
  const server = host.state.corp.servers.find((s) => s.root.includes(sourceId));
  if (!kind || !server) return [];
  const ids =
    kind === CORP_FORT_RUN_ICE_RESERVE_KIND
      ? activeCorpIceReserve(host.state, sourceId)
        ? reservedIceIds(host.state, sourceId).filter(
            (id) => id !== host.state.run?.lockedSparePart?.id,
          )
        : []
      : host.state.corp.hq;
  return ids
    .filter(
      (id) =>
        host.cards.definitionFor(id).type === "ice" &&
        (kind === "temporary_hq_ice_encounter_after_successful_run" ||
          canInstallCorpIceInServer(host.cards.definitionFor(id), server)),
    )
    .sort();
}

export function successfulRunInterventionSourceIds(
  host: RunAccessTransitionHost,
  run: ActiveRun,
): CardInstanceId[] {
  if (run.successfulRunInterventionWindowClosed || run.delayedSuccessfulRun)
    return [];
  const server = host.breach.servers.mustServer(successfulRunServerId(run));
  const used = new Set(run.successfulRunInterventionUsedSourceIds ?? []);
  const declined = new Set(
    run.successfulRunInterventionDeclinedSourceIds ?? [],
  );
  return server.root
    .slice()
    .sort()
    .filter(
      (cardId) =>
        !declined.has(cardId) &&
        (!used.has(cardId) ||
          host.run.successfulRunInterventionKindForSource(cardId) ===
            CORP_FORT_RUN_ICE_RESERVE_KIND),
    )
    .filter((cardId) => host.cards.cardInstanceFor(cardId).rezzed)
    .filter((cardId) => {
      const kind = host.run.successfulRunInterventionKindForSource(cardId);
      if (!kind) return false;
      if (holdsEmptyWindows(host.state, "corp")) return true;
      return interventionIceIds(host, cardId).some(
        (hqIceId) =>
          host.state.corp.credits >=
          host.run.successfulRunInterventionCost(kind, server.id, hqIceId),
      );
    });
}

export function startSuccessfulRunInterventionChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): boolean {
  const sourceCardId = successfulRunInterventionSourceIds(host, run)[0];
  if (!sourceCardId) return false;
  const kind = host.run.successfulRunInterventionKindForSource(sourceCardId);
  if (!kind) return false;
  const server = host.breach.servers.mustServer(successfulRunServerId(run));
  const hqIceOptions = interventionIceIds(host, sourceCardId)
    .map((cardId) => ({
      cardId,
      cost: host.run.successfulRunInterventionCost(kind, server.id, cardId),
    }))
    .filter(({ cost }) => host.state.corp.credits >= cost);
  if (hqIceOptions.length === 0 && !holdsEmptyWindows(host.state, "corp"))
    return false;
  const definition = host.cards.definitionFor(sourceCardId);
  host.state.pendingChoice = {
    choiceId: `p3_54_delayed_success_${host.state.stateVersion + 1}`,
    side: "corp",
    source: corpSuccessfulRunInterventionSource({
      sourceCardInstanceId: sourceCardId,
      kind,
      serverId: server.id,
      stateVersion: host.state.stateVersion + 1,
    }),
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: definition.id,
    prompt:
      kind === CORP_FORT_RUN_ICE_RESERVE_KIND
        ? "Ersatzteil ganz innen installieren?"
        : `${definition.title}: ICE aus HQ einsetzen?`,
    presentationKey:
      kind === CORP_FORT_RUN_ICE_RESERVE_KIND
        ? "ice_reserve"
        : "delayed_success",
    kind: "select_option",
    options: [
      {
        id: "decline",
        label: "Nicht nutzen",
        publicLabel: `${definition.title} wird nicht genutzt`,
        value: "decline",
      },
      ...hqIceOptions.map(({ cardId, cost }) => ({
        id: `ice_${sanitizeId(cardId)}`,
        label: host.cards.definitionFor(cardId).title,
        publicLabel:
          kind === CORP_FORT_RUN_ICE_RESERVE_KIND
            ? "Ersatzteil installieren"
            : `${definition.title}: ICE aus HQ wählen`,
        value: cardId,
        metadata: {
          creditCost: cost,
          targetServerId: server.id,
          ...(kind === CORP_FORT_RUN_ICE_RESERVE_KIND
            ? {
                iceInstallIndex: 0,
                installDiscount: corpIceReserveBinding(host.state, cardId)!
                  .installDiscount,
              }
            : {}),
          cardTitle: host.cards.definitionFor(cardId).title,
          ...(kind === "temporary_hq_ice_encounter_after_successful_run"
            ? temporaryEncounterOptionFacts(
                host.state,
                cardId,
                host.cards.definitionFor(cardId),
                sourceCardId,
              )
            : {}),
        },
      })),
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.state.activeSide = "corp";
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      delayedSuccessfulRun: true,
      runSuccessDelayed: true,
      fortWindowSourceTitle: definition.title,
      sourceDefinitionId: definition.id,
      sourceCardId,
      hqIceSelectedCount: hqIceOptions.length,
      ...(kind === CORP_FORT_RUN_ICE_RESERVE_KIND
        ? {
            iceReserveOpenedSourceId: sourceCardId,
            iceReserveOpenedSourceDefinitionId: definition.id,
          }
        : {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_54_delayed_success_intervention_choice",
      serverId: server.id,
    };
  }
  return true;
}

/** Opens one rezzed Corp post-success source at a time before access. */
export function startCorpShuffleRunnerGripAfterSuccessfulRunChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): boolean {
  if (run.successfulRunInterventionWindowClosed) return false;
  const used = new Set(run.successfulRunAbilityUsedSourceIds ?? []);
  const sourceCardId = host.state.corp.servers
    .flatMap((server) => server.root)
    .slice()
    .sort()
    .find((cardId) => {
      if (used.has(cardId)) return false;
      const instance = host.state.cardInstances[cardId];
      if (
        !instance ||
        instance.controller !== "corp" ||
        instance.rezzed !== true ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== "serverRoot"
      )
        return false;
      return (
        cardImplementationForDefinitionId(
          instance.definitionId,
        )?.successfulRunFollowups?.some(
          (followup) =>
            followup.kind ===
            "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count",
        ) === true
      );
    });
  if (!sourceCardId) return false;
  const definition = host.cards.definitionFor(sourceCardId);
  host.state.pendingChoice = {
    choiceId: `classic_indiscriminate_response_team_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("classic.indiscriminate_response_team", {
      sourceCardId,
      runId: run.runId,
      stateVersion: host.state.stateVersion + 1,
    }),
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: definition.id,
    prompt: `${definition.title}: Runner-Hand mischen?`,
    presentationKey: "shuffle_grip",
    kind: "select_option",
    options: [
      {
        id: "decline",
        label: "Nicht nutzen",
        publicLabel: `${definition.title} wird nicht genutzt`,
        value: "decline",
      },
      {
        id: "shuffle_grip",
        label: "Runner-Hand mischen und nachziehen lassen",
        publicLabel: `${definition.title} wird genutzt`,
        value: "shuffle_grip",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.state.activeSide = "corp";
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      classicIndiscriminateResponseTeamChoiceOpened: true,
      sourceCardId,
      sourceDefinitionId: definition.id,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "classic_indiscriminate_response_team_choice",
    };
  }
  return true;
}

function markSuccessfulRunForTurn(
  host: RunAccessTransitionHost,
  run: ActiveRun,
): void {
  const serverId = successfulRunServerId(run);
  const flags = host.runner.ensureTurnFlags();
  if (serverId === "hq") flags.successfulHqRunThisTurn = true;
  if (serverId === "rd") flags.successfulRdRunThisTurn = true;
}

function applySuccessfulRunAccessReplacement(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
  tagContinuation?: SuccessfulRunTagContinuation,
): boolean {
  const resumeAfterTag = tagContinuation !== undefined;
  const quotedCreditLoss = Math.max(
    0,
    Math.floor(run.successfulRunCreditLoss ?? 0),
  );
  const creditLoss = resumeAfterTag
    ? quotedCreditLoss
    : Math.min(host.state.corp.credits, quotedCreditLoss);
  if (!resumeAfterTag) {
    if (creditLoss > 0) {
      if (!run.successfulRunSourceDefinitionId)
        throw Error("credit_loss_run_source_missing");
      loseCorpCreditsFromCard(
        host.state,
        creditLoss,
        {
          kind: "card_effect",
          controller: "runner",
          sourceDefinitionId: run.successfulRunSourceDefinitionId,
          ...(run.successfulRunSourceCardId
            ? { sourceCardId: run.successfulRunSourceCardId }
            : {}),
        },
        legalAction,
      );
    }
    run.successfulRunCreditLoss = creditLoss;
  }
  const runnerTagGain = Math.max(
    0,
    Math.floor(run.successfulRunRunnerTagGain ?? 0),
  );
  if (tagContinuation && tagContinuation.receivedTags === undefined)
    throw Error("run_replacement_tag_receipt_missing");
  let resolvedRunnerTagGain = tagContinuation ? tagContinuation.receivedTags! : runnerTagGain;
  if (!resumeAfterTag && runnerTagGain > 0) {
    if (!legalAction)
      throw new Error("Successful-run Add-Tag braucht eine LegalAction.");
    host.state.pendingAddTagContinuation = {
      kind: "successful_run_access_replacement",
      runId: run.runId,
      runnerTagsBefore: host.state.runner.tags,
    };
    if (
      host.tags.addRunnerTagsWithPrevention(
        legalAction,
        runnerTagGain,
        run.successfulRunSourceDefinitionId !== undefined
          ? String(run.successfulRunSourceDefinitionId)
          : "successful_run_replacement",
      )
    ) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        accessReplacement:
          run.successfulRunAccessReplacement ?? "corp_lose_credits",
        creditLoss,
        corpCreditsAfter: host.state.corp.credits,
        runSuccessful: true,
        accessSkipped: true,
        serverId: run.attackedServerId,
        ...sourcePayloadForSuccessfulRunReplacement(run),
      };
      return true;
    }
    const runnerTagsBefore =
      host.state.pendingAddTagContinuation.runnerTagsBefore;
    delete host.state.pendingAddTagContinuation;
    resolvedRunnerTagGain = Math.max(
      0,
      host.state.runner.tags - runnerTagsBefore,
    );
  }
  const corpDraw = Math.max(0, Math.floor(run.successfulRunCorpDraw ?? 0));
  if (corpDraw > 0) host.draw.drawCorpCards(corpDraw);
  const runnerCreditGain = Math.max(
    0,
    Math.floor(run.successfulRunRunnerCreditGain ?? 0),
  );
  const runnerCreditGainResult =
    runnerCreditGain > 0
      ? credits(
          host.state,
          "runner",
          runnerCreditGain,
          run.successfulRunSourceDefinitionId
            ? {
                kind: "card_effect",
                sourceDefinitionId: run.successfulRunSourceDefinitionId,
                ...(run.successfulRunSourceCardId
                  ? { sourceCardId: run.successfulRunSourceCardId }
                  : {}),
                gainOrdinal: 1,
                reason: "successful_run_runner_credit_gain",
              }
            : {
                kind: "run_effect",
                reason: "successful_run_runner_credit_gain",
              },
        )
      : undefined;
  if (run.successfulRunAccessReplacement === "runner_gain_agenda_point") {
    const sourceCardId = run.successfulRunSourceCardId;
    const sourceDefinitionId = run.successfulRunSourceDefinitionId;
    if (!sourceCardId || !sourceDefinitionId)
      throw new Error("Runner-Agenda-Punkt-Ersetzung braucht eine Quelle.");
    if (!host.runner.awardEventAgendaPoint)
      throw new Error("Runner-Agenda-Punkt-Callback fehlt.");
    host.runner.awardEventAgendaPoint(
      sourceCardId,
      sourceDefinitionId,
      legalAction,
    );
  }
  let trashedRezzedIceCount = 0;
  const trashedRezzedIceDefinitionIds: CardDefinitionId[] = [];
  if (
    run.successfulRunAccessReplacement ===
    "trash_rezzed_ice_on_fort_and_tag_runner"
  ) {
    const server = host.breach.servers.mustServer(run.attackedServerId);
    const targets = runnerMayTrashCorpCards(host.state)
      ? server.ice.filter(
          (id) =>
            host.cards.cardInstanceFor(id).rezzed === true &&
            !runnerTrashBlockedInFort(host.state, id),
        )
      : [];
    for (const [index, iceId] of targets.entries()) {
      // The original trash is a Runner effect even when a Corp tag-prevention
      // answer was the latest action that resumed its already-committed result.
      const attemptAction: LegalAction | undefined =
        legalAction &&
        (legalAction.side === "runner"
          ? legalAction
          : { ...legalAction, side: "runner" });
      if (
        attemptAction &&
        run.successfulRunSourceDefinitionId !== undefined &&
        openInstalledIceTrashAttempt(
          host.state,
          attemptAction,
          iceId,
          run.successfulRunSourceDefinitionId,
          "finish_successful_run",
          targets.slice(index + 1),
        )
      ) {
        if (attemptAction.payload) legalAction!.payload = attemptAction.payload;
        return true;
      }
      const definitionId = host.cards.definitionFor(iceId).id;
      if (!host.trash)
        throw new Error("Successful-run ICE-trash callback fehlt.");
      host.trash.trashCorpInstalledCardToArchives(iceId, attemptAction);
      if (legalAction && attemptAction !== legalAction) {
        if (attemptAction?.payload) legalAction.payload = attemptAction.payload;
        if (attemptAction?.resolvedEffects)
          legalAction.resolvedEffects = attemptAction.resolvedEffects;
        if (attemptAction?.counterMutations)
          legalAction.counterMutations = attemptAction.counterMutations;
        if (attemptAction?.publicVisibilityTransitions)
          legalAction.publicVisibilityTransitions =
            attemptAction.publicVisibilityTransitions;
      }
      // Damage Control can defer physical trash beyond this action.
      if (host.state.corp.archives.includes(iceId)) {
        trashedRezzedIceDefinitionIds.push(definitionId);
        trashedRezzedIceCount += 1;
      }
    }
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessReplacement:
        run.successfulRunAccessReplacement ?? "corp_lose_credits",
      creditLoss,
      corpCreditsAfter: host.state.corp.credits,
      runSuccessful: true,
      accessSkipped: true,
      serverId: run.attackedServerId,
      tagsAdded: resolvedRunnerTagGain,
      runnerTagsAfter: host.state.runner.tags,
      corpDrawnCount: corpDraw,
      gainedCredits: runnerCreditGainResult?.creditedAmount ?? 0,
      runnerCreditsAfter:
        runnerCreditGainResult?.creditsAfter ?? host.state.runner.credits,
      trashedRezzedIceCount,
      trashedCount: trashedRezzedIceCount,
      ...(trashedRezzedIceDefinitionIds.length > 0
        ? {
            trashedCardDefinitionIds: trashedRezzedIceDefinitionIds
              .sort()
              .join(","),
          }
        : {}),
      hiddenZoneBarrier: true,
      ...sourcePayloadForSuccessfulRunReplacement(run),
    };
  }
  return false;
}

function suspendedSuccessfulRunReplacementResult(
  run: ActiveRun,
  legalAction?: LegalAction,
): RunAccessTransitionResult {
  return {
    handled: true,
    accessSkipped: true,
    replacementApplied:
      run.successfulRunAccessReplacement ?? "corp_lose_credits",
    stateChanged: true,
    ...resolvedPayloadFor(legalAction),
  };
}

export function resumeSuccessfulRunAccessReplacementAfterTagPrevention(
  host: RunAccessTransitionHost,
  legalAction: LegalAction,
): void {
  const continuation = host.state.pendingAddTagContinuation;
  const run = host.state.run;
  if (
    !continuation ||
    continuation.kind !== "successful_run_access_replacement" ||
    !run ||
    run.runId !== continuation.runId
  )
    throw new Error("Die Successful-run-Tag-Fortsetzung ist veraltet.");
  if (host.state.pendingChoice || host.state.eventModificationWindow)
    throw new Error("Das Add-Tag-Fenster ist noch nicht abgeschlossen.");
  delete host.state.pendingAddTagContinuation;
  if (
    !applySuccessfulRunAccessReplacement(host, run, legalAction, continuation)
  )
    host.run.finishRun(true, legalAction);
}

function startRevealRdUntilAgendaStoreInHqChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  host.state.run = { ...run, phase: "access", successful: true };
  host.state.pendingChoice = gypsyRdRevealChoice(
    host,
    run,
    [],
    host.state.stateVersion + 1,
  );
  host.state.timingPoint = "access.resolve_card";
  host.state.activeSide = "runner";
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessReplacement: "reveal_rd_until_agenda_store_in_hq",
      hiddenZoneAction: "gypsy_schedule_analyzer_reveal_choice_opened",
      hiddenZoneBarrier: true,
      choiceVisibility: "hidden_info_barrier",
      ...sourcePayloadForSuccessfulRunReplacement(run),
    };
  }
}

function revealNextGypsyRdCard(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  revealedIds: readonly CardInstanceId[],
  legalAction: LegalAction,
): void {
  if (firstRevealedAgendaId(host, revealedIds))
    throw new Error(
      "Gypsy Schedule Analyzer hat bereits eine Agenda gefunden.",
    );
  const nextCardId = host.state.corp.rd[revealedIds.length];
  if (!nextCardId)
    throw new Error("R&D enthaelt keine weitere Gypsy-Reveal-Karte.");
  const nextRevealedIds = [...revealedIds, nextCardId];
  const nextRevealedDefinitions = nextRevealedIds.map((cardId) =>
    host.cards.definitionFor(cardId),
  );
  const revealedAgendaDefinitionIds = nextRevealedDefinitions
    .filter((definition) => definition.type === "agenda")
    .map((definition) => definition.id);
  host.state.pendingChoice = gypsyRdRevealChoice(
    host,
    run,
    nextRevealedIds,
    host.state.stateVersion + 1,
  );
  host.state.timingPoint = "access.resolve_card";
  host.state.activeSide = "runner";
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    accessReplacement: "reveal_rd_until_agenda_store_in_hq",
    hiddenZoneAction: "gypsy_schedule_analyzer_reveal_next",
    publicRevealKind: "reveal",
    publicRevealDefinitionIds: nextRevealedDefinitions
      .map((definition) => definition.id)
      .join(","),
    publicRevealTitles: nextRevealedDefinitions
      .map((definition) => definition.title)
      .join("||"),
    revealedAgendaDefinitionIds: revealedAgendaDefinitionIds.join(","),
    revealedCount: nextRevealedIds.length,
    revealedNonAgendaCount: nextRevealedDefinitions.filter(
      (definition) => definition.type !== "agenda",
    ).length,
    agendaStoredInHq: false,
    hiddenZoneBarrier: true,
    choiceVisibility: "hidden_info_barrier",
    ...sourcePayloadForSuccessfulRunReplacement(run),
  };
}

function finishGypsyRdReveal(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  revealedIds: readonly CardInstanceId[],
  legalAction: LegalAction,
): void {
  const agendaId = firstRevealedAgendaId(host, revealedIds);
  if (!agendaId && revealedIds.length < host.state.corp.rd.length)
    throw new Error("Gypsy Schedule Analyzer muss weiter R&D aufdecken.");
  const remainingRd = host.state.corp.rd.slice(revealedIds.length);
  const revealedNonAgendaIds = revealedIds.filter(
    (cardId) => cardId !== agendaId,
  );
  const revealedDefinitions = revealedIds.map((cardId) =>
    host.cards.definitionFor(cardId),
  );
  if (agendaId) {
    host.state.corp.hq.push(agendaId);
    host.state.cardInstances[agendaId] = {
      ...host.cards.cardInstanceFor(agendaId),
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "hq" },
    };
  }
  const shuffledRd = host.rng.shuffleStateIds(
    [...remainingRd, ...revealedNonAgendaIds],
    [35, run.runId],
  );
  host.state.corp.rd = shuffledRd;
  for (const cardId of shuffledRd) {
    host.state.cardInstances[cardId] = {
      ...host.cards.cardInstanceFor(cardId),
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "rd" },
    };
  }
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    accessReplacement: "reveal_rd_until_agenda_store_in_hq",
    hiddenZoneAction: "gypsy_schedule_analyzer_reveal_rd_until_agenda",
    publicRevealKind: "reveal",
    revealedCount: revealedIds.length,
    agendaStoredInHq: Boolean(agendaId),
    ...(agendaId
      ? { storedAgendaDefinitionId: host.cards.definitionFor(agendaId).id }
      : {}),
    revealedAgendaDefinitionIds: agendaId
      ? String(host.cards.definitionFor(agendaId).id)
      : "",
    publicRevealDefinitionIds: revealedDefinitions
      .map((definition) => definition.id)
      .join(","),
    publicRevealTitles: revealedDefinitions
      .map((definition) => definition.title)
      .join("||"),
    revealedNonAgendaCount: revealedNonAgendaIds.length,
    shuffledIntoRdCount: revealedNonAgendaIds.length,
    hiddenZoneBarrier: true,
    choiceVisibility: "hidden_info_barrier",
    randomCounterAfter: host.state.randomCounter,
    ...sourcePayloadForSuccessfulRunReplacement(run),
  };
  host.run.finishRun(true, legalAction);
}

function gypsyRdRevealChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  revealedIds: readonly CardInstanceId[],
  stateVersion: number,
): NonNullable<GameState["pendingChoice"]> {
  const agendaRevealed = Boolean(firstRevealedAgendaId(host, revealedIds));
  const canRevealNext =
    !agendaRevealed && revealedIds.length < host.state.corp.rd.length;
  const option = canRevealNext
    ? {
        id: GYPSY_RD_REVEAL_NEXT_OPTION_ID,
        label:
          revealedIds.length === 0
            ? "Erste R&D-Karte zeigen"
            : "Nächste R&D-Karte zeigen",
        publicLabel: "Gypsy Schedule Analyzer deckt eine R&D-Karte auf",
        value: GYPSY_RD_REVEAL_NEXT_OPTION_ID,
        metadata: {
          optionKind: revealedIds.length === 0 ? "reveal_first" : "reveal_next",
        },
      }
    : {
        id: GYPSY_RD_REVEAL_FINISH_OPTION_ID,
        label: agendaRevealed
          ? "Agenda nach HQ legen und R&D mischen"
          : revealedIds.length > 0
            ? "R&D mischen und Effekt abschließen"
            : "Effekt abschließen",
        publicLabel: "Gypsy Schedule Analyzer abschließen",
        value: GYPSY_RD_REVEAL_FINISH_OPTION_ID,
        metadata: {
          optionKind: agendaRevealed
            ? "agenda_to_hq_and_shuffle"
            : revealedIds.length > 0
              ? "shuffle_and_finish"
              : "finish",
        },
      };
  return {
    choiceId: `gypsy_rd_reveal_${run.runId}_${stateVersion}`,
    side: "runner",
    source: bindChoiceSource(GYPSY_RD_REVEAL_CHOICE_SOURCE, {
      runId: run.runId,
      revealedCardIds: revealedIds,
      stateVersion,
    }),
    prompt: "Gypsy Schedule Analyzer: R&D aufdecken",
    presentationKey: "gypsy_reveal",
    kind: "select_option",
    options: [option],
    minSelections: 1,
    maxSelections: 1,
    stateVersion,
    visibility: "hidden_info_barrier",
  };
}

function assertGypsyRevealedPrefix(
  host: RunAccessTransitionHost,
  revealedIds: readonly CardInstanceId[],
): void {
  const rdPrefix = host.state.corp.rd.slice(0, revealedIds.length);
  if (
    rdPrefix.length !== revealedIds.length ||
    rdPrefix.some((cardId, index) => cardId !== revealedIds[index])
  )
    throw new Error("Die Gypsy-R&D-Reveal-Reihenfolge ist nicht mehr gueltig.");
}

function firstRevealedAgendaId(
  host: RunAccessTransitionHost,
  revealedIds: readonly CardInstanceId[],
): CardInstanceId | undefined {
  return revealedIds.find(
    (cardId) => host.cards.definitionFor(cardId).type === "agenda",
  );
}

function applyConditionalAccessBonus(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): ActiveRun {
  const bonus = run.conditionalAccessBonus;
  if (!bonus || run.conditionalAccessBonusApplied) return run;
  if (
    bonus.kind === "runner_overloaded_before_success" &&
    typeof run.runnerMaintenanceEntryAtSuccess !== "boolean"
  )
    throw new Error("RUN_OVERLOAD_SUCCESS_SNAPSHOT_MISSING");
  const qualifies =
    bonus.kind === "runner_overloaded_before_success"
      ? run.runnerMaintenanceEntryAtSuccess === true
      : bonus.kind === "no_noisy_icebreaker_or_trace" &&
        run.usedNoisyIcebreakerThisRun !== true &&
        run.traceAttemptedThisRun !== true;
  const amount = qualifies ? Math.max(0, Math.floor(bonus.amount)) : 0;
  const updated: ActiveRun = {
    ...run,
    accessCount: Math.max(1, Math.floor(run.accessCount ?? 1)) + amount,
    conditionalAccessBonusApplied: true,
  };
  host.state.run = updated;
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      serverId: run.attackedServerId,
      conditionalAccessBonusKind: bonus.kind,
      conditionalAccessBonusApplied: qualifies,
      additionalAccessCount: amount,
      effectiveAccessCountAfterConditionalBonus: Math.max(
        1,
        Math.floor(updated.accessCount ?? 1),
      ),
      sourceDefinitionId: bonus.sourceDefinitionId,
    };
  }
  return updated;
}

function startSuccessfulRunCreditLossSpendChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (!run.successfulRunSourceCardId || !run.successfulRunSourceDefinitionId)
    throw Error("RUN_CREDIT_LOSS_SOURCE_MISSING");
  host.state.run = { ...run, phase: "access", successful: true };
  const maxSpend = Math.max(0, Math.floor(host.state.runner.credits));
  host.state.pendingChoice = {
    sourceCardInstanceId: run.successfulRunSourceCardId,
    sourceCardDefinitionId: run.successfulRunSourceDefinitionId,
    choiceId: `successful_run_credit_loss_spend_${run.runId}_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("successful_run.credit_loss_spend", {
      runId: run.runId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Betrag fuer Credit-Loss zahlen",
    presentationKey: "credit_loss_spend",
    kind: "select_option",
    options: Array.from({ length: maxSpend + 1 }, (_, amount) => ({
      id: `pay_${amount}`,
      label: `${amount} Credits zahlen`,
      publicLabel: "Credit-Loss-Zahlung",
      value: amount,
      metadata: { amount },
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "public",
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessReplacement: "runner_spend_corp_lose_credits",
      successfulRunCreditLossSpendChoiceOpened: true,
      hiddenZoneBarrier: true,
      ...sourcePayloadForSuccessfulRunReplacement(run),
    };
  }
}

function startSuccessfulRunPrivateLookChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): RunAccessTransitionResult {
  const sourceCardId = run.successfulRunSourceCardId;
  const sourceDefinitionId = run.successfulRunSourceDefinitionId;
  if (!sourceCardId || !sourceDefinitionId)
    throw new Error("Successful-run private look has no source.");
  host.state.run = { ...run, phase: "access", successful: true };
  const opened = host.access.startRunnerPrivateLookChoice(
    sourceCardId,
    sourceDefinitionId,
    "rd",
    Math.max(1, Math.floor(run.successfulRunPrivateLookCount ?? 5)),
    "successful_run",
    legalAction,
  );
  if (!opened) {
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessSkipped: true,
      replacementApplied: "private_look_top_rd",
      runFinished: true,
      stateChanged: true,
      ...resolvedPayloadFor(legalAction),
    };
  }
  return {
    handled: true,
    accessSkipped: true,
    replacementApplied: "private_look_top_rd",
    stateChanged: true,
    ...resolvedPayloadFor(legalAction),
  };
}

function startPreAccessTopRdReorderChoice(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  sourceCardId: CardInstanceId,
  legalAction?: LegalAction,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  host.state.run = { ...run, preAccessTopRdReorderResolved: true };
  const maxCut = host.state.corp.rd.length;
  host.state.pendingChoice = {
    choiceId: `pre_access_top_rd_reorder_${run.runId}_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("pre_access.top_rd_reorder", {
      runId: run.runId,
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "R&D vor Zugriff cutten",
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: host.cards.definitionFor(sourceCardId).id,
    presentationKey: "rd_cut",
    kind: "select_option",
    options: Array.from({ length: maxCut + 1 }, (_, amount) => ({
      id: `cut_${amount}`,
      label: `${amount} Karten nach unten legen`,
      publicLabel: "R&D-Cut-Anzahl",
      value: amount,
      metadata: { amount },
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "pre_access_top_rd_reorder",
      sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    };
  }
}

function revealArchivesAtBreachStart(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  const accessServerId = run.accessServerOverride ?? run.attackedServerId;
  if (accessServerId !== "archives") return;
  const revealedIds = host.state.corp.archives.filter(
    (cardId) => !host.cards.cardInstanceFor(cardId).faceup,
  );
  if (revealedIds.length === 0) return;
  const revealedDefinitions = revealedIds.map((cardId) =>
    host.cards.definitionFor(cardId),
  );
  const revealedAgendaDefinitions = revealedDefinitions.filter(
    (definition) => definition.type === "agenda",
  );
  for (const cardId of revealedIds) {
    const instance = host.cards.cardInstanceFor(cardId);
    host.state.cardInstances[cardId] = {
      ...instance,
      faceup: true,
      rezzed: true,
    };
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "archives_breach_reveal",
      archivesRevealCount: revealedIds.length,
      archivesRevealDefinitionIds: revealedDefinitions
        .map((definition) => definition.id)
        .join(","),
      archivesRevealTitles: revealedDefinitions
        .map((definition) => definition.title)
        .join("|"),
      archivesRevealAgendaDefinitionIds: revealedAgendaDefinitions
        .map((definition) => definition.id)
        .join(","),
      publicRevealDefinitionIds: revealedDefinitions
        .map((definition) => definition.id)
        .join(","),
      publicRevealTitles: revealedDefinitions
        .map((definition) => definition.title)
        .join("|"),
    };
  }
}

function applyArchivesFaceupToRdReplacement(
  host: RunAccessTransitionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  const faceupIds = host.state.corp.archives.filter(
    (cardId) => host.cards.cardInstanceFor(cardId).faceup,
  );
  const shuffled = host.rng.shuffleStateIds(faceupIds, [36, run.runId]);
  const moveCount = Math.min(
    Math.max(0, Math.floor(run.successfulRunArchivesMoveCount ?? 2)),
    shuffled.length,
  );
  const moved = shuffled.slice(0, moveCount);
  const remainingFaceup = shuffled.slice(moveCount);
  const facedownArchives = host.state.corp.archives.filter(
    (cardId) => !faceupIds.includes(cardId),
  );
  host.state.corp.archives = [...facedownArchives, ...remainingFaceup];
  host.state.corp.rd = [...moved, ...host.state.corp.rd];
  for (const cardId of moved) {
    host.state.cardInstances[cardId] = {
      ...host.cards.cardInstanceFor(cardId),
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "rd" },
    };
  }
  for (const cardId of remainingFaceup) {
    host.state.cardInstances[cardId] = {
      ...host.cards.cardInstanceFor(cardId),
      zone: { side: "corp", zone: "archives" },
    };
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessReplacement: "archives_faceup_to_rd",
      shuffledFaceUpArchivesCount: faceupIds.length,
      movedCount: moveCount,
      randomCounterAfter: host.state.randomCounter,
      hiddenZoneBarrier: true,
      ...sourcePayloadForSuccessfulRunReplacement(run),
    };
  }
}

function resolvedPayloadFor(
  legalAction: LegalAction | undefined,
): Pick<RunAccessTransitionResult, "resolvedPayload"> {
  return legalAction?.payload ? { resolvedPayload: legalAction.payload } : {};
}

function mustRun(host: RunAccessTransitionHost): ActiveRun {
  if (!host.state.run) throw new Error("Es laeuft kein Run.");
  return host.state.run;
}

function sanitizeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function resolveSuccessfulRunCreditGainReplacementChoice(
  host: RunAccessTransitionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const run = mustRun(host),
    choice = host.state.pendingChoice;
  const amount = run.successfulRunRunnerCreditGain,
    sourceCardId = run.successfulRunSourceCardId,
    sourceDefinitionId = run.successfulRunSourceDefinitionId;
  if (
    !choice ||
    legalAction.side !== "runner" ||
    legalAction.type !== "resolve_choice" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.sourceCardInstanceId !== sourceCardId ||
    choice.sourceCardDefinitionId !== sourceDefinitionId ||
    choice.options.length !== 2 ||
    !choice.options.some((option) => option.id === "access") ||
    !choice.options.some(
      (option) => option.id === "gain_credits" && option.value === amount,
    ) ||
    choice.source !==
      bindChoiceSource("successful_run.credit_gain_replacement", {
        runId: run.runId,
        stateVersion: host.state.stateVersion,
      }) ||
    choice.side !== "runner" ||
    choice.stateVersion !== host.state.stateVersion ||
    run.successfulRunAccessReplacement !== "optional_runner_gain_credits" ||
    !successfulRunEffectTargetMatches(run) ||
    run.breach !== undefined ||
    !run.successful ||
    !sourceCardId ||
    !sourceDefinitionId ||
    host.state.cardInstances[sourceCardId]?.definitionId !==
      sourceDefinitionId ||
    host.state.cardInstances[sourceCardId]?.owner !== "runner" ||
    host.state.cardInstances[sourceCardId]?.controller !== "runner" ||
    !Number.isSafeInteger(amount) ||
    amount! <= 0
  )
    throw new Error("RUN_CREDIT_REPLACEMENT_BINDING_INVALID");
  const selected = host.choices.selectedChoiceIds(playerAction.selectedChoices);
  if (
    selected.length !== 1 ||
    (selected[0] !== "access" && selected[0] !== "gain_credits")
  )
    throw new Error("RUN_CREDIT_REPLACEMENT_SELECTION_INVALID");
  delete host.state.pendingChoice;
  delete run.successfulRunAccessReplacement;
  delete run.successfulRunRunnerCreditGain;
  if (selected[0] === "access") {
    legalAction.payload = {
      ...legalAction.payload,
      creditAccessReplacementDeclined: true,
      hiddenZoneBarrier: true,
      serverId: run.attackedServerId,
      ...sourcePayloadForSuccessfulRunReplacement(run),
    };
    enterAccessFromSuccessfulRun(host, legalAction);
    return;
  }
  const gain = credits(host.state, "runner", amount!, {
    kind: "card_effect",
    sourceCardId,
    sourceDefinitionId,
    gainOrdinal: 1,
    reason: "successful_run_access_replacement",
  });
  legalAction.payload = {
    ...legalAction.payload,
    ...creditGainPublicPayload(gain),
    accessReplacement: "optional_runner_gain_credits",
    hiddenZoneBarrier: true,
    accessSkipped: true,
    runSuccessful: true,
    serverId: run.attackedServerId,
    ...sourcePayloadForSuccessfulRunReplacement(run),
  };
  host.run.finishRun(true, legalAction);
}
import { holdsEmptyWindows } from "../window-hold";
