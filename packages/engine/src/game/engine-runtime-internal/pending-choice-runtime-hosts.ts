import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { boundTurnStartTagRollOffer } from "../events/public-choice-context";
import { redirectRunAttack } from "../run/run-server-identities";
import { resolveRunnerRunCounterBypassChoice } from "../run/runner-run-counter-bypass";
import { resolveCorpIceRedistribution } from "../play/corp-ice-redistribution";
import { resolveCorpArchivesIceHostRez } from "../rez/corp-archives-ice-host-rez";
import { canRunOnFort } from "../run/run-destination-lock";
import {
  resolveRunnerConnectionUpkeep,
  resumeRunnerConnectionUpkeep,
} from "../turn/runner-connection-programme";
import { resolveAccessedIceInstallation } from "../access/accessed-ice-installation";
import { resolveSuccessfulRunCounterSabotage } from "../run/successful-run-counter-sabotage";
import { resolveRunnerDeckHostSwitchChoice } from "../install/runner-deck-host-switch";
import { installCard as executeDeckHostInstallCard } from "../install/install-card";
import { resolveRunnerBadPublicityResponse } from "../choices/runner-bad-publicity-prevention";
import {
  resolveInstalledIceTrashAttempt,
  resumeInstalledIceTrashAttempt,
  type InstalledIceTrashCallbacks,
} from "../run/installed-ice-trash-protection";
import { queueDamageControlIceTrash } from "../corp/damage-control-reactions";
import { trashTemporaryEncounterIce } from "../run/successful-run-followups";
import { abandonDelayedSuccessfulRun } from "../run/successful-run-interventions";
import { resolvePaidBreakerCountertraceChoice } from "../run/paid-break-countertrace";
import { startTraceFromOperation } from "../trace/trace-orchestration-core";
import { resumePaidRunnerBreakerAction } from "../run/runner-breaker-action-execution";
import { resolveRunnerLicenseHardwareInstallChoice } from "../install/runner-license-trash";
import { continueRun as resumeDamageControlEncounter } from "./runtime-port-bindings";
import { resolveRunnerTemporaryConnectionChoice } from "../choices/runner-stack-connection-choice";
import { resolveRunnerUninstallForStackInstall } from "../choices/runner-uninstall-for-stack-install";
import { advanceTemporaryNamedIceRez, resolveTemporaryNamedIceRez } from "../turn/temporary-named-ice-rez";
import { resolveRunnerEndProgramRoll } from "../turn/runner-end-program-roll";
import {
  resumeSwappedIceRez,
  resolveInstalledIceSwapChoice,
} from "../play/installed-ice-swap-then-rez";
import { buildCanonicalPaidIceRezActions } from "../run/run-rez-window";
import { resolveCorpPaidRunSubroutine } from "../run/corp-paid-run-subroutine";
import { approachOrEncounterIce, jackOutRunner, movePastCurrentIce } from "../run/run-movement";
import { resolvePrintedFortAdvance } from "../run/printed-fort-advance";
import { continueRun as resumeRunAfterPrintedFortAdvance } from "../run/run-continuation-execution";
import {
  resolveMulticompile,
  resumeMulticompileSubtype,
} from "../play/corp-operation-paid-multicompile";
import { resolveCorpRootSupportChoice } from "../install/corp-sysop-root-support";
import { resolveCorpRunStartCounterRez } from "../run/corp-run-start-counter-rez";
import {
  continueRunStartAfterScoredToll,
  startRun,
} from "../run/run-core-execution";
import { resolveScoredRunStartTagToll } from "../run/scored-run-start-tag-toll";
import { resolveSuccessfulRunHqOperationReview } from "../run/successful-run-hq-operation-review";
import { startCorpOrderedHqOnRd } from "../hidden-zone/corp-ordered-hq-on-rd";
import { discardHandCard } from "../state/zone-mutation";
import { resolveIceReserveLifecycle } from "../install/corp-ice-reserve-lifecycle";
import { resolveHostedCreditWithdrawal } from "../../ability-engine/hosted-credit-withdrawal";
import { completeCorpDrawPublicResult } from "../hidden-zone/corp-draw-public-result";
import { resolveProgramReserve } from "../run/open-program-reserve";
import { resolveRunHardwareSearch } from "../run/successful-run-hardware";
import { resolveSuccessfulRunSparePart } from "../run/successful-run-spare-part";
import {
  resolveSuccessfulRunTagCredits,
  resumeSuccessfulRunTagCredits,
} from "../run/successful-run-tag-credits";
import { resolveReserveTrade } from "../install/reserve-trade";
import { resolveInstallThenCentralRunChoice } from "../play/install-then-central-run";
import { resolveRunnerDrawInstall } from "../install/runner-draw-install";
import { resolveUpgradeExchange } from "../install/corp-upgrade-exchange";
import { resolveHqUpgradeInstall } from "../install/hq-upgrade-install-sequence";
import {
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { resolveCorpRootToHq } from "../run/corp-root-to-hq";
import { resolveCorpSuccessfulRunIceStrain, resumeCorpSuccessfulRunIceStrainAfterTrace } from "../run/corp-successful-run-ice-strain";
import {
  resolveSuccessfulRunTagToll,
  resumeSuccessfulRunTagToll,
} from "../run/successful-run-tag-toll";
import { resolveNormalMaintenanceDrawChoice } from "../turn/normal-maintenance-rewards";
import { resolveFirstDamageDrawChoice } from "../damage/first-damage-rewards";
import {
  finishCorpHandArchiveDraw,
  resolveCorpHandArchiveChoice,
  resumeCorpDiscardGainDraw,
  type CorpHandArchiveResumeHost,
} from "../hidden-zone/corp-hand-archive";
import { completeCurrentBreachAccess, resumeBreachAfterFortCleanup } from "../access/access-breach-lifecycle";
import { resolveCorpArchivesRootRezChoice } from "../install/corp-archives-root-install";
import { resolveCorpRezSubtypeChoice } from "../rez/corp-rez-subtype";
import { resumeHqInstallRezAfterSubtype } from "../corp/scored-agenda/hq-to-new-remote-install-rez-sequence";
import {
  resolveCorpRootRezEffect,
  handleRunRootRezPostRez,
} from "../run/run-rez-window";
import type {
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PendingChoiceResolutionHost,
  PlayerAction,
  ResolvedGameEffect,
  RuntimeDeps,
  ServerId,
  Side,
} from "./runtime-shared";
import type {
  CardCreditGainContinuation,
  CorpDrawContinuation,
  CorpDrawCompletionReceipt,
} from "@netgrid/shared";
import type { ChoiceHiddenZoneRuntimeLinks } from "./choice-hidden-zone-runtime-links";
import {
  resolveClassicDeflectorChoice as resolveClassicDeflectorChoiceInRunModule,
  resolveTrashProgramChoice as resolveTrashProgramChoiceInRunModule,
} from "../run/encounter-printed-nontrace-effects";
import {
  applyPrintedTraceSuccessFollowups,
  applyPrintedTraceCreditLoss,
} from "../run/encounter-printed-effects";
import {
  resumeAccessEffectAfterDamage,
  resumeAccessEffectAfterTagPrevention,
} from "../access/access-effect-handlers";
import {
  resumeActivatedCardImplementationAfterDraw,
  resumeActivatedCardImplementationAfterCreditGain,
  resumeActivatedCardImplementationAfterPaidCostCleanup,
  resumeCardImplementationLifecycleAfterCreditGain,
  resumeOnPlayCardImplementationAfterDraw,
  resumeOnPlayCardImplementationAfterDamage,
  resumeOnPlayCardImplementationAfterCreditGain,
  resumeOnPlayCardImplementationAfterTagPrevention,
} from "../../ability-engine/card-implementation-runtime";
import { startCorpHqCardToRdChoice } from "../hidden-zone/nonsearch-choice-handlers";
import {
  enterAccessFromSuccessfulRun,
  resumeSuccessfulRunAccessReplacementAfterTagPrevention,
} from "../run/run-access-transition";
import {
  continueRunStart,
  enterRunStartApproach,
} from "../run/run-core-execution";
import {
  recordRunSpendLimitDeclaration, recordRunSpendLimitRequest, recordRunStartWindowPass,
} from "../run/run-spend-limit-receipt";
import { recordRunStartReorder, recordRunStartReorderWindow } from "../run/run-start-reorder";
import {
  recordRunStartOtherFortIceMoveWindow,
  resolveRunStartOtherFortIceMove,
  runStartOtherFortIceMoveOptions,
} from "../run/run-start-other-fort-ice-move";
import {
  recordRunStartIceStrengthWindow,
  resolveRunStartIceStrength,
} from "../run/run-start-ice-strength";
import { resumePreventableTrashCostContinuation } from "../abilities/trigger-ability-execution";
import {
  resumeRunEndCleanupAfterTagPrevention,
  resumeRunEndTrashUsedBreakers,
} from "../run/run-end-cleanup";
import {
  appendResolvedEffectsToPayload,
  applyCorpStartOfTurnEffects,
  openCorpStartTurnRestrictedActionOffers,
  resumeEndTurnAfterTagPrevention,
  resumeRunnerEndTurnAfterDamage,
  resumeTurnEndDeferredDamage,
  startDiscardPhase,
  resumeRunnerDrawSequenceAfterTagPrevention,
  resumeStartOfTurnAfterTagPrevention,
  resolveFortCapacityCleanupChoice,
  trashCorpInstalledCardToArchives,
} from "./runtime-port-bindings";
import {
  resolveAccessProgramInstallMemoryChoice,
  resolveMercenaryCurrentAccessTrashChoice,
} from "../access/access-flow";
import { resolveRunnerMemoryCheckpointChoice } from "../checkpoints/runner-memory-checkpoint";
import { resolveStrategicPlanningGroupDrawChoice } from "../choices/strategic-planning-group-draw-choice";
import { addRunnerTagsWithPrevention } from "../damage/damage-core";
import { rollDeterministicDie } from "../state/draw-random";
import { resumeObligationDebtRootRezAfterCreditGain } from "../run/run-rez-window";
import { resolveCorpIceRezPaymentChoice } from "../rez/ice-rez-payment-choice";
import { finalizeCorpRezAfterExternalPayment, rezCard } from "../rez/rez-card";
import { resolvePrintedSubroutineChoice } from "../run/printed-subroutine-modes";

export function createPendingChoiceRuntimeHosts(
  deps: RuntimeDeps,
  links: ChoiceHiddenZoneRuntimeLinks,
): import("./pending-choice-runtime-port").PendingChoiceRuntimePort {
  const {
    corpZoneChoiceHandlerHost,
    exposeInstalledCorpCardLabel,
    hiddenZoneArrangeChoiceHandlerHost,
    hiddenZoneNonSearchChoiceHandlerHost,
    hiddenZoneSearchChoiceHandlerHost,
    resolveDerezRezzedBlackIceChoice,
    resolveCardImplementationAccessPaymentChoice,
    resolvePayRezCostToTrashRezzedIceChoice,
    resolveExposeInstalledCorpCardsChoice,
    resolveExposePreventionChoice,
    resolveCorpChoiceRezOrTrashIceDecisionChoice,
    resolveCorpChoiceRezOrTrashIceTargetChoice,
    resolveGripInstallTemporaryCreditChoice,
    resolveNonSearchProgramInstallMemoryChoice,
    resolveMultiExposeInstalledCorpCardsChoice,
    resolveIncubatorTransformChoice,
    resolvePaidSourceReturnToGripChoice,
    resolveRunnerProgramReturnChoice,
    resolveRunnerInstalledConnectionTrashBadPublicityChoice,
    resolveTrashUnrezzedIceChoice,
    resolveStackInstallRunCleanupChoice,
    resolveRandomDiceSplitChoice,
    selectedChoiceCardIds,
  } = links;


  function continueRunAfterStartOfRunFortUtility(
    state: GameState,
    legalAction?: LegalAction,
  ): void {
    const host = deps.runFlow.runCoreExecutionHost(state);
    if (
      runStartOtherFortIceMoveOptions(state).length > 0 &&
      host.callbacks.openStartOfRunFortUtilityWindow(state, legalAction)
    )
      return;
    enterRunStartApproach(host, legalAction);
  }

  function originalRunStartServerId(
    run: NonNullable<GameState["run"]>,
  ): Exclude<ServerId, "new_remote"> {
    return (
      run.runStartInterventions?.[0]?.originalServerId ?? run.attackedServerId
    );
  }

  function startRunRedirectInterventionForSource(
    run: NonNullable<GameState["run"]>,
    sourceCardId: CardInstanceId,
  ):
    | Extract<
        NonNullable<
          NonNullable<GameState["run"]>["runStartInterventions"]
        >[number],
        { kind: "start_run_redirect_to_source_fort" }
      >
    | undefined {
    return run.runStartInterventions?.find(
      (candidate) =>
        candidate.kind === "start_run_redirect_to_source_fort" &&
        candidate.sourceCardInstanceId === sourceCardId,
    );
  }

  function openRunSpendCapChoice(
    state: GameState,
    sourceCardId: CardInstanceId,
    trigger: Parameters<typeof recordRunSpendLimitRequest>[2],
    legalAction: LegalAction,
  ): void {
    const run = state.run;
    if (!run) throw new Error("Es laeuft kein Run fuer die Spend-Cap-Ansage.");
    const source = deps.mustInstance(state.cardInstances, sourceCardId);
    if (
      source.zone.side !== "corp" ||
      (source.zone.zone !== "serverRoot" && source.zone.zone !== "serverIce")
    )
      throw new Error("Die Spend-Cap-Quelle liegt nicht in einem Korp-Fort.");
    const serverId = source.zone.serverId;
    if (serverId !== run.attackedServerId)
      throw new Error(
        "Die Spend-Cap-Quelle liegt nicht auf dem laufenden Fort.",
      );
    if (
      source.rezzed !== true ||
      deps.corpUtilityImplementationForCard(state, sourceCardId)?.kind !==
        "fort_start_runner_spend_cap"
    )
      throw new Error("Die Spend-Cap-Quelle ist nicht legal.");
    const maxAnnouncement = Math.max(0, Math.floor(state.runner.credits));
    state.pendingChoice = {
      choiceId: `runner_run_spend_cap_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("corp.start_of_run_redirect.runner_spend_cap", {
        runId: run.runId,
        sourceCardId,
        serverId,
      }),
      prompt: "Run-Bit-Ausgabe ansagen",
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: source.definitionId,
      presentationKey: "run_bit_spend",
      kind: "select_option",
      options: Array.from({ length: maxAnnouncement + 1 }, (_, amount) => ({
        id: `spend_${amount}`,
        label: `${amount}`,
        value: amount,
        metadata: { amount },
      })),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
    state.activeSide = "runner";
    recordRunSpendLimitRequest(state, sourceCardId, trigger);
    legalAction.payload = { ...legalAction.payload, serverId };
  }

  function resolveStartOfRunFortUtilityChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    const run = state.run;
    if (
      isChoiceSourceOf(
        choice?.source,
        "corp.start_of_run_redirect.runner_spend_cap",
      )
    ) {
      if (!run)
        throw new Error("Es laeuft kein Run fuer die Spend-Cap-Ansage.");
      const { runId, sourceCardId, serverId } =
        readChoiceBindings(
          choice.source,
          "corp.start_of_run_redirect.runner_spend_cap",
        ) ?? {};
      if (
        !sourceCardId ||
        run.runId !== runId ||
        run.attackedServerId !== serverId
      )
        throw new Error("Die Spend-Cap-Choice passt nicht mehr zum Run.");
      const selected =
        deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
      const amount = Number(selected.replace(/^spend_/, ""));
      if (!Number.isInteger(amount) || amount < 0)
        throw new Error("Die Spend-Cap-Ansage ist ungueltig.");
      const source = deps.mustInstance(state.cardInstances, sourceCardId);
      if (
        source.rezzed !== true ||
        deps.corpUtilityImplementationForCard(state, sourceCardId)?.kind !==
          "fort_start_runner_spend_cap"
      )
        throw new Error("Die Spend-Cap-Quelle ist nicht mehr legal.");
      run.runCreditSpendCap = {
        sourceCardInstanceId: sourceCardId as CardInstanceId,
        sourceDefinitionId: source.definitionId,
        announcedSpendCap: amount,
        spentDuringRun: 0,
      };
      recordRunSpendLimitDeclaration(state, sourceCardId as CardInstanceId, amount);
      delete state.pendingChoice;
      legalAction.payload = { ...legalAction.payload, sourceDefinitionId: source.definitionId };
      continueRunAfterStartOfRunFortUtility(state, legalAction);
      return;
    }
    if (
      isChoiceSourceOf(choice?.source, "corp.start_of_run_self_ice_move") &&
      run
    ) {
      const selected =
        deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
      if (selected === "pass") {
        const selfIds = new Set(
          choice.options.flatMap((option) =>
            option.metadata?.sourceCardInstanceId
              ? [option.metadata.sourceCardInstanceId]
              : [],
          ),
        );
        if (run.runStartIceMoveWindow)
          run.runStartIceMoveWindow.sources =
            run.runStartIceMoveWindow.sources.filter(
              (binding) => !selfIds.has(binding.sourceCardInstanceId),
            );
        delete state.pendingChoice;
      } else resolveRunStartOtherFortIceMove(state, legalAction, selected);
      const host = deps.runFlow.runCoreExecutionHost(state);
      if (!host.callbacks.openStartOfRunFortUtilityWindow(state, legalAction))
        enterRunStartApproach(host, legalAction);
      return;
    }
    if (
      isChoiceSourceOf(
        choice?.source,
        "corp.start_of_run_redirect",
        "corp.start_of_run_redirect.herman_reorder",
        "corp.start_of_run_redirect.runner_spend_cap",
      ) &&
      !isChoiceSourceOf(
        choice.source,
        "corp.start_of_run_redirect.herman_reorder",
      ) &&
      run
    ) {
      const selected =
        deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
      if (selected.startsWith("ice_strength_")) {
        resolveRunStartIceStrength(state, legalAction, selected);
        const host = deps.runFlow.runCoreExecutionHost(state);
        if (!host.callbacks.openStartOfRunFortUtilityWindow(state, legalAction))
          enterRunStartApproach(host, legalAction);
        return;
      }
      if (selected.startsWith("ice_move_")) {
        resolveRunStartOtherFortIceMove(state, legalAction, selected);
        const host = deps.runFlow.runCoreExecutionHost(state);
        if (!host.callbacks.openStartOfRunFortUtilityWindow(state, legalAction))
          enterRunStartApproach(host, legalAction);
        return;
      }
      if (selected === "pass") {
        recordRunStartWindowPass(state);
        recordRunStartReorderWindow(state, legalAction, "declined", choice.options);
        recordRunStartOtherFortIceMoveWindow(state, legalAction, "declined", choice.options);
        recordRunStartIceStrengthWindow(state, legalAction, "declined");
        delete run.runStartIceStrengthWindow;
        delete state.pendingChoice;
        delete run.runStartIceMoveWindow;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          startOfRunRedirectDecision: "pass",
          runStartRedirectRunId: run.runId,
          originalServerId: originalRunStartServerId(run),
          ...(run.runStartInterventions?.length
            ? {
                redirectSourceDefinitionIds: run.runStartInterventions
                  .map((intervention) => intervention.sourceDefinitionId)
                  .sort()
                  .join(","),
              }
            : {}),
        };
        // Use the same public root order as the direct mandatory prompt.
        const spendCap = deps.mustServer(state, run.attackedServerId).root.find(
          (cardId) =>
            state.cardInstances[cardId]?.rezzed === true &&
            deps.corpUtilityImplementationForCard(state, cardId)?.kind ===
              "fort_start_runner_spend_cap",
        );
        if (spendCap) {
          openRunSpendCapChoice(state, spendCap as CardInstanceId, { kind: "automatic" }, legalAction);
          return;
        }
        continueRunAfterStartOfRunFortUtility(state, legalAction);
        return;
      }
      const option = choice.options.find(
        (candidate) => candidate.id === selected,
      );
      const sourceCardId =
        typeof option?.value === "string"
          ? (option.value as CardInstanceId)
          : undefined;
      if (!sourceCardId)
        throw new Error("Die Start-of-run-Auswahl ist ungueltig.");
      if (selected.startsWith("herman_")) {
        const server = deps.mustServer(state, run.attackedServerId);
        const selectedSource = deps.mustInstance(
          state.cardInstances,
          sourceCardId,
        );
        if (
          selectedSource.rezzed !== true ||
          deps.corpUtilityImplementationForCard(state, sourceCardId)?.kind !==
            "fort_start_reorder_ice"
        )
          throw new Error("Die Reorder-Quelle ist nicht legal.");
        recordRunStartReorder(state, legalAction, sourceCardId,
          server.ice.length < 2 ? "insufficient" : "selecting");
        if (server.ice.length < 2) {
          delete state.pendingChoice;
          legalAction.payload = {
            ...(legalAction.payload ?? {}),
            hiddenZoneBarrier: true,
            hiddenZoneAction: "fort_ice_reorder",
            sourceDefinitionId: selectedSource.definitionId,
            serverId: server.id,
            reorderedIceCount: server.ice.length,
          };
          continueRunAfterStartOfRunFortUtility(state, legalAction);
          return;
        }
        state.pendingChoice = {
          choiceId: `fort_ice_reorder_${state.stateVersion + 1}`,
          side: "corp",
          source: bindChoiceSource(
            "corp.start_of_run_redirect.herman_reorder",
            { runId: run.runId, sourceCardId, serverId: server.id },
          ),
          prompt: "Wähle die ICE in der neuen Reihenfolge vor diesem Server.",
          kind: "select_cards",
          options: server.ice.map((cardId, index) => ({
            id: `card_${cardId}`,
            label:
              exposeInstalledCorpCardLabel(state, cardId) || `ICE ${index + 1}`,
            publicLabel: `ICE ${index + 1}`,
            value: cardId,
          })),
          minSelections: server.ice.length,
          maxSelections: server.ice.length,
          stateVersion: state.stateVersion + 1,
          visibility: "hidden_info_barrier",
        };
        state.activeSide = "corp";
        return;
      }
      if (selected.startsWith("obfuscated_rez_")) {
        const source = deps.mustInstance(state.cardInstances, sourceCardId);
        const cost = deps.rezCostForCard(state, sourceCardId);
        if (
          source.rezzed === true ||
          deps.corpUtilityImplementationForCard(state, sourceCardId)?.kind !==
            "fort_start_runner_spend_cap" ||
          state.corp.credits < cost
        )
          throw new Error("Die Spend-Cap-Quelle kann nicht gerezzt werden.");
        state.corp.credits -= cost;
        state.cardInstances[sourceCardId] = {
          ...source,
          rezzed: true,
          faceup: true,
        };
        delete state.pendingChoice;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          startOfRunRez: true,
          sourceCardId,
          sourceDefinitionId: source.definitionId,
          rezCostPaid: cost,
          corpCreditsAfter: state.corp.credits,
        };
        deps.executeCardImplementationLifecycleEffects(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          deps.definitionFor(state, sourceCardId),
          sourceCardId,
          "on_rez",
        );
        openRunSpendCapChoice(state, sourceCardId, { kind: "rez", rezCost: cost }, legalAction);
        return;
      }
      if (selected.startsWith("obfuscated_")) {
        delete state.pendingChoice;
        openRunSpendCapChoice(state, sourceCardId, { kind: "enforce" }, legalAction);
        return;
      }
      const source = deps.mustInstance(state.cardInstances, sourceCardId);
      if (
        source.zone.side !== "corp" ||
        (source.zone.zone !== "serverRoot" && source.zone.zone !== "serverIce")
      )
        throw new Error("Die Redirect-Quelle liegt nicht in einem Korp-Fort.");
      const targetServerId = source.zone.serverId;
      const intervention = startRunRedirectInterventionForSource(
        run,
        sourceCardId,
      );
      if (
        !intervention ||
        !targetServerId ||
        targetServerId !== intervention.targetServerId ||
        !canRunOnFort(state, targetServerId) ||
        source.rezzed !== true ||
        deps.corpUtilityImplementationForCard(state, sourceCardId)?.kind !==
          "start_run_redirect_to_source_fort"
      )
        throw new Error("Diese Redirect-Quelle ist nicht legal.");
      const availableCredits = Math.max(
        0,
        state.corp.credits -
          Math.max(
            0,
            Math.floor(state.corpTemporaryInstallRezCredits?.remaining ?? 0),
          ),
      );
      if (availableCredits < intervention.costCredits)
        throw new Error("Die Korp kann den Redirect nicht bezahlen.");
      state.corp.credits -= intervention.costCredits;
      redirectRunAttack(run, targetServerId);
      delete state.pendingChoice;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        startOfRunRedirectDecision: "apply",
        runStartRedirectSourceDefinitionId: source.definitionId,
        runStartRedirectRunId: run.runId,
        sourceCardId,
        sourceDefinitionId: source.definitionId,
        originalServerId: intervention.originalServerId,
        redirectedServerId: targetServerId,
        paidCredits: intervention.costCredits,
        corpCreditsAfter: state.corp.credits,
      };
      continueRunAfterStartOfRunFortUtility(state, legalAction);
      return;
    }
    if (
      isChoiceSourceOf(
        choice?.source,
        "corp.start_of_run_redirect.herman_reorder",
      )
    ) {
      if (!run) throw new Error("Es laeuft kein Run fuer Fort-Reorder.");
      const { runId, sourceCardId, serverId } =
        readChoiceBindings(
          choice.source,
          "corp.start_of_run_redirect.herman_reorder",
        ) ?? {};
      if (
        !sourceCardId ||
        run.runId !== runId ||
        run.attackedServerId !== serverId
      )
        throw new Error("Die Reorder-Choice passt nicht mehr zum Run.");
      const selectedIds = selectedChoiceCardIds(choice, playerAction);
      const server = deps.mustServer(state, serverId);
      if (
        selectedIds.length !== server.ice.length ||
        new Set(selectedIds).size !== selectedIds.length ||
        selectedIds.some(
          (cardId: CardInstanceId) => !server.ice.includes(cardId),
        )
      )
        throw new Error("Die Reorder-Auswahl ist nicht legal.");
      recordRunStartReorder(state, legalAction, sourceCardId, "confirmed");
      server.ice = selectedIds;
      for (const cardId of selectedIds) {
        state.cardInstances[cardId] = {
          ...deps.mustInstance(state.cardInstances, cardId),
          zone: { side: "corp", zone: "serverIce", serverId: server.id },
        };
      }
      const source = deps.mustInstance(state.cardInstances, sourceCardId);
      delete state.pendingChoice;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenOrderChoice: true,
        hiddenZoneAction: "herman_revista_reorder",
        sourceDefinitionId: source.definitionId,
        serverId,
        reorderedIceCount: selectedIds.length,
      };
      continueRunAfterStartOfRunFortUtility(state, legalAction);
      return;
    }
    throw new Error("Es ist kein Start-of-run-Fort-Utility-Fenster offen.");
  }

  function resolveClassicDeflectorChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    resolveClassicDeflectorChoiceInRunModule(
      deps.encounterPrintedNonTraceHostForState(state, legalAction),
      legalAction,
      playerAction,
    );
  }

  function resolveTrashProgramChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    resolveTrashProgramChoiceInRunModule(
      deps.encounterPrintedNonTraceHostForState(state, legalAction),
      legalAction,
      playerAction,
    );
  }

  function resumeTraceProgramTrashContinuation(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const continuation = state.pendingTraceProgramTrashContinuation;
    if (!continuation)
      throw new Error("Es ist keine Trace-Programmtrash-Fortsetzung geöffnet.");
    if (state.pendingChoice || state.eventModificationWindow)
      throw new Error(
        "Trace-Programmtrash kann erst nach der Ziel-/Präventionswahl fortgesetzt werden.",
      );
    const trace = state.trace;
    if (!trace || trace.traceId !== continuation.traceId)
      throw new Error("Trace-Programmtrash-Fortsetzung passt nicht zum Trace.");
    delete state.pendingTraceProgramTrashContinuation;
    applyPrintedTraceSuccessFollowups(
      deps.encounterPrintedEffectHostForState(state, legalAction),
      {
        trace,
        traceStep: continuation.traceStep,
        legalAction,
        ...(continuation.additionalTagAmount !== undefined
          ? { additionalTagAmount: continuation.additionalTagAmount }
          : {}),
        programTrashChoiceResolved: true,
      },
    );
  }

  function resumeAddTagContinuation(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): void {
    const continuation = state.pendingAddTagContinuation;
    if (!continuation)
      throw new Error("Es ist keine Add-Tag-Fortsetzung offen.");
    switch (continuation.kind) {
      case "terminal":
        delete state.pendingAddTagContinuation;
        return;
      case "access_effect":
        resumeAccessEffectAfterTagPrevention(
          deps.accessEffectHandlerHost(state, legalAction),
        );
        return;
      case "card_effect_on_play":
        resumeOnPlayCardImplementationAfterTagPrevention(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          output,
        );
        return;
      case "runner_connection_upkeep": {
        resumeRunnerConnectionUpkeep(state, legalAction);
        const effects: ResolvedGameEffect[] = [];
        deps.resumeRunnerStartOfTurnOrdering(state, effects, output);
        deps.appendResolvedEffectsToPayload(legalAction, effects);
        return;
      }
      case "runner_draw_tax":
        resumeRunnerDrawSequenceAfterTagPrevention(state, legalAction);
        return;
      case "successful_run_archive_service":
        if (
          state.run?.runId !== continuation.runId ||
          state.run.successfulRunSourceDefinitionId !==
            continuation.sourceDefinitionId
        )
          throw Error("archive_service_tag_continuation_unbound");
        delete state.pendingAddTagContinuation;
        enterAccessFromSuccessfulRun(
          deps.runAccessTransitionHost(state),
          legalAction,
        );
        return;
      case "successful_run_tag_toll":
        resumeSuccessfulRunTagToll(
          state,
          legalAction,
          corpHandArchiveResumeHost(state, legalAction).beforeAccess,
        );
        return;
      case "successful_run_tag_credit":
        resumeSuccessfulRunTagCredits(state, legalAction, () => {
          enterAccessFromSuccessfulRun(
            deps.runAccessTransitionHost(state),
            legalAction,
          );
        });
        return;
      case "successful_run_access_replacement":
        resumeSuccessfulRunAccessReplacementAfterTagPrevention(
          deps.runAccessTransitionHost(state),
          legalAction,
        );
        return;
      case "run_end_cleanup":
        resumeRunEndCleanupAfterTagPrevention(
          deps.runEndCleanupHost(state),
          legalAction,
        );
        return;
      case "end_turn_tag":
        resumeEndTurnAfterTagPrevention(state, legalAction, output);
        return;
      case "corp_start_turn":
      case "runner_start_turn":
        resumeStartOfTurnAfterTagPrevention(state, legalAction, output);
        return;
      case "trace_lose_credits": {
        delete state.pendingAddTagContinuation;
        applyPrintedTraceCreditLoss(
          state,
          continuation.sourceDefinitionId,
          continuation.amount,
          legalAction,
        );
        return;
      }
      case "trace_add_counter": {
        const effect = deps.traceCounterEffectDefinitionFor(
          continuation.counterType,
        );
        if (
          !effect ||
          effect.sourceDefinitionId !== continuation.sourceDefinitionId ||
          continuation.counterAmount <= 0
        )
          throw new Error("Die Trace-Counter-Fortsetzung ist veraltet.");
        delete state.pendingAddTagContinuation;
        deps.addCardCounter(
          state,
          state.runner.identity,
          continuation.counterType,
          continuation.counterAmount,
        );
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          addedCounterAmount: continuation.counterAmount,
          counterType: continuation.counterType,
          remainingCounters: deps.cardCounter(
            state,
            state.runner.identity,
            continuation.counterType,
          ),
        };
        return;
      }
    }
  }

  function resumeCorpDrawContinuation(
    state: GameState,
    legalAction: LegalAction,
    continuation: CorpDrawContinuation,
    receipt: CorpDrawCompletionReceipt,
    output?: ChronicleOutputContext,
  ): void {
    switch (continuation.kind) {
      case "public_draw_result":
        completeCorpDrawPublicResult(state, legalAction, continuation, receipt);
        if (continuation.afterDraw === "order_hq_on_rd")
          startCorpOrderedHqOnRd(state, legalAction, continuation.sourceCardId, receipt.drawnCount);
        if (continuation.afterDraw === "shuffle_hq_into_rd")
          startCorpHqCardToRdChoice(
            deps.hiddenZoneNonSearchChoiceHandlerHost(state, legalAction),
            continuation.sourceCardId,
          );
        return;
      case "corp_hand_archive":
        if (
          state.corpHandArchiveSequence?.sourceId !==
            continuation.sourceCardId ||
          state.corpHandArchiveSequence.sourceDefinitionId !==
            continuation.sourceDefinitionId
        )
          throw Error("corp_hand_archive_draw_binding_invalid");
        finishCorpHandArchiveDraw(
          state,
          legalAction,
          corpHandArchiveResumeHost(state, legalAction),
          receipt,
        );
        return;
      case "card_effect_on_play":
        resumeOnPlayCardImplementationAfterDraw(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          continuation,
          output,
        );
        return;
      case "card_effect_activated":
        resumeActivatedCardImplementationAfterDraw(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          continuation,
          output,
        );
        return;
      case "effect_commands":
        deps.executeEffectCommands(state, continuation.remainingCommands);
        return;
      case "corp_mandatory_draw":
        deps.resumeCorpMandatoryDrawAfterChoice(
          state,
          legalAction,
          continuation,
        );
        return;
    }
  }

  function resumeCardCreditGainContinuation(
    state: GameState,
    legalAction: LegalAction,
    continuation: CardCreditGainContinuation,
    output?: ChronicleOutputContext,
  ): void {
    switch (continuation.kind) {
      case "card_effect_on_play":
        resumeOnPlayCardImplementationAfterCreditGain(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          continuation,
          output,
        );
        return;
      case "card_effect_activated":
        resumeActivatedCardImplementationAfterCreditGain(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          continuation,
          output,
        );
        return;
      case "card_effect_immediate_lifecycle":
        resumeCardImplementationLifecycleAfterCreditGain(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          continuation,
          output,
        );
        return;
      case "corp_discard_gain_draw":
        resumeCorpDiscardGainDraw(state, legalAction, continuation);
        return;
      case "corp_root_rez_obligation":
        resumeObligationDebtRootRezAfterCreditGain(
          deps.runRezWindowHostForState(state),
          legalAction,
          continuation,
        );
        return;
    }
  }

  function corpHandArchiveResumeHost(
    state: GameState,
    legalAction: LegalAction,
  ): CorpHandArchiveResumeHost {
    return {
      beforeAccess: () => {
        enterAccessFromSuccessfulRun(
          deps.runAccessTransitionHost(state),
          legalAction,
        );
      },
      afterAccessTrash: () => {
        completeCurrentBreachAccess(
          deps.accessFlow.accessFlowHost(state),
          "trashed",
          legalAction,
        );
      },
    };
  }

  let pendingChoiceServices:
    | Omit<PendingChoiceResolutionHost, "state">
    | undefined;

  function pendingChoiceResolutionHost(
    state: GameState,
    output?: ChronicleOutputContext,
  ): PendingChoiceResolutionHost {
    const services = pendingChoiceServices ??= createPendingChoiceServices();
    const bindChoice = <T>(fn: (s: GameState, a: LegalAction, p: PlayerAction, o?: ChronicleOutputContext) => T) =>
      (s: GameState, a: LegalAction, p: PlayerAction) => fn(s, a, p, output);
    const bindResume = <T>(fn: (s: GameState, a: LegalAction, o?: ChronicleOutputContext) => T) =>
      (s: GameState, a: LegalAction) => fn(s, a, output);
    return { state, ...services,
      lifecycle: { ...services.lifecycle,
        resolveFortCapacityCleanupChoice: bindChoice(services.lifecycle.resolveFortCapacityCleanupChoice!),
      },
      setup: { ...services.setup,
        resolveDiscardChoice: bindChoice(services.setup.resolveDiscardChoice!),
      },
      hiddenZone: { ...services.hiddenZone,
        handleHiddenZoneNonSearchChoice: bindChoice(services.hiddenZone.handleHiddenZoneNonSearchChoice!),
        handleHiddenZoneSearchChoice: bindChoice(services.hiddenZone.handleHiddenZoneSearchChoice!),
        resolveIceReserveLifecycle: bindChoice(services.hiddenZone.resolveIceReserveLifecycle!),
        resolveReserveTrade: bindChoice(services.hiddenZone.resolveReserveTrade!),
        resolveRunnerDrawInstall: bindChoice(services.hiddenZone.resolveRunnerDrawInstall!),
        resolveUpgradeExchange: bindChoice(services.hiddenZone.resolveUpgradeExchange!),
        resolveHqUpgradeInstall: bindChoice(services.hiddenZone.resolveHqUpgradeInstall!),
        resolveGripInstallTemporaryCreditChoice: bindChoice(services.hiddenZone.resolveGripInstallTemporaryCreditChoice!),
        resolveNonSearchProgramInstallMemoryChoice: bindChoice(services.hiddenZone.resolveNonSearchProgramInstallMemoryChoice!),
        resolveStackInstallRunCleanupChoice: bindChoice(services.hiddenZone.resolveStackInstallRunCleanupChoice!),
        resolveIncubatorTransformChoice: bindChoice(services.hiddenZone.resolveIncubatorTransformChoice!),
      },
      corp: { ...services.corp,
        resolveMulticompile: bindChoice(services.corp.resolveMulticompile!),
        resolveCorpArchivesIceHostRez: bindChoice(services.corp.resolveCorpArchivesIceHostRez!),
        resumeMulticompileSubtype: bindResume(services.corp.resumeMulticompileSubtype!),
      },
      runner: { ...services.runner,
        resolveRunnerDeckHostSwitch: bindChoice(services.runner.resolveRunnerDeckHostSwitch!),
        resolveRunnerLicenseHardwareInstallChoice: bindChoice(services.runner.resolveRunnerLicenseHardwareInstallChoice!),
        resolveRunnerTemporaryConnectionChoice: bindChoice(services.runner.resolveRunnerTemporaryConnectionChoice!),
        resolveRunnerUninstallForStackInstall: bindChoice(services.runner.resolveRunnerUninstallForStackInstall!),
        resolveRunnerProgramTrashBeforeInstallChoice: bindChoice(services.runner.resolveRunnerProgramTrashBeforeInstallChoice!),
        resolveDelayedInstallPlacementChoice: bindChoice(services.runner.resolveDelayedInstallPlacementChoice!),
        resolveDelayedInstallStartTurnChoice: bindChoice(services.runner.resolveDelayedInstallStartTurnChoice!),
      },
      run: { ...services.run,
        resolveAccessedIceInstallation: bindChoice(services.run.resolveAccessedIceInstallation!),
        resolveCorpRootSupportChoice: bindChoice(services.run.resolveCorpRootSupportChoice!),
      },
      access: { ...services.access,
        resolveRunHardwareSearch: bindChoice(services.access.resolveRunHardwareSearch!),
      },
      turn: { ...services.turn,
        resolveTemporaryNamedIceRez: bindChoice(services.turn.resolveTemporaryNamedIceRez!),
        resolveRunnerStartOfTurnOrderChoice: bindChoice(services.turn.resolveRunnerStartOfTurnOrderChoice!),
        resolveCorpStartOfTurnOrderChoice: bindChoice(services.turn.resolveCorpStartOfTurnOrderChoice!),
        resolveCorpStartOfTurnRezChoice: bindChoice(services.turn.resolveCorpStartOfTurnRezChoice!),
        resumeRunnerStartOfTurnOrdering: bindResume(services.turn.resumeRunnerStartOfTurnOrdering!),
        resumeRunnerEndTurnAfterDamage: bindResume(services.turn.resumeRunnerEndTurnAfterDamage!),
        resumeTurnEndDeferredDamage: bindResume(services.turn.resumeTurnEndDeferredDamage!),
        resumeCorpStartOfTurnOrdering: bindResume(services.turn.resumeCorpStartOfTurnOrdering!),
      },
      replacement: { ...services.replacement,
        resumeAddTagContinuation: bindResume(services.replacement.resumeAddTagContinuation!),
        resumeCorpDrawContinuation: (s, a, c, r) => services.replacement.resumeCorpDrawContinuation(s, a, c, r, output),
        resumeCardCreditGainContinuation: (s, a, c) => services.replacement.resumeCardCreditGainContinuation(s, a, c, output),
      },
      cardImplementation: { ...services.cardImplementation,
        resumeOnPlayAfterDamage: (s, a, c) => services.cardImplementation.resumeOnPlayAfterDamage(s, a, c, output),
      },
    };
  }

  function installedIceTrashCallbacks(
    state: GameState,
  ): InstalledIceTrashCallbacks {
    return {
      rez: (id, rezAction) =>
        rezCard(deps.rezCardHost(state), id, true, rezAction, {
          runContinuation: "none",
        }),
      trash: (receipt, trashAction) => {
        const id = receipt.targetId;
        const attributedAction = { ...trashAction, side: "runner" as const };
        if (
          queueDamageControlIceTrash(state, id, attributedAction, undefined, {
            ...(receipt.temporary ? { temporary: true } : {}),
            afterGoldenMaster: receipt,
          })
        )
          return "deferred";
        if (receipt.temporary) {
          if (
            !trashTemporaryEncounterIce(
              {
                state,
                zones: {
                  removeFromAllZones: (id) =>
                    deps.removeFromAllZones(state, id),
                },
              },
              id,
              attributedAction,
            )
          )
            throw Error("ice_trash_attempt_temporary_target_changed");
        } else {
          trashCorpInstalledCardToArchives(state, id, attributedAction);
        }
        if (!state.corp.archives.includes(id))
          throw Error("ice_trash_attempt_target_not_moved");
        if (attributedAction.payload)
          trashAction.payload = attributedAction.payload;
        if (attributedAction.resolvedEffects)
          trashAction.resolvedEffects = attributedAction.resolvedEffects;
        return "trashed";
      },
      complete: (receipt, trashed, action) => {
        if (receipt.after === "continue_encounter" && trashed) {
          const continuation = {
            ...action,
            side: "runner" as const,
            type: "trigger_ability" as const,
            payload: {
              ...action.payload,
              removedEncounteredIceId: receipt.targetId,
            },
          };
          resumeRunAfterPrintedFortAdvance(
            deps.runFlow.runContinuationExecutionHost(state),
            continuation,
            true,
          );
          action.payload = continuation.payload;
          if (continuation.resolvedEffects)
            action.resolvedEffects = continuation.resolvedEffects;
        }
        if (receipt.after === "finish_successful_run")
          deps.runAccessTransitionHost(state).run.finishRun(true, action);
        if (receipt.printedTagAfter !== undefined) {
          state.pendingAddTagContinuation = {
            kind: "terminal",
            sourceDefinitionId: receipt.originDefinitionId,
          };
          const before = state.runner.tags;
          if (
            !addRunnerTagsWithPrevention(
              state,
              action,
              receipt.printedTagAfter,
              receipt.originDefinitionId,
            )
          ) {
            delete state.pendingAddTagContinuation;
            action.payload = {
              ...action.payload,
              tagsAdded: Math.max(0, state.runner.tags - before),
              runnerTagsAfter: state.runner.tags,
            };
          }
        }
      },
    };
  }

  function createPendingChoiceServices(): Omit<
    PendingChoiceResolutionHost,
    "state"
  > {
    return {
      lifecycle: {
        trashCorpInstalledCardToArchives,
        resolveInstalledIceTrashAttempt: (state, action, player) =>
          resolveInstalledIceTrashAttempt(
            state,
            action,
            player,
            installedIceTrashCallbacks(state),
          ),
        resumeGoldenMasterAfterDamageControl: (
          state,
          receipt,
          trashed,
          action,
        ) =>
          resumeInstalledIceTrashAttempt(
            state,
            receipt,
            trashed,
            action,
            installedIceTrashCallbacks(state),
          ),
        resumeDamageControlEncounter,
        resolveFortCapacityCleanupChoice: (state, action, playerAction, output) => {
          const continuation = state.pendingChoice?.continuation;
          const paid =
            continuation?.family === "corp_fort_capacity_cleanup"
              ? continuation.paidActivatedAbility
              : undefined;
          resolveFortCapacityCleanupChoice(state, action, playerAction);
          if (paid)
            resumeActivatedCardImplementationAfterPaidCostCleanup(
              deps.cardImplementationRuntimeDeps,
              state,
              action,
              paid,
              output,
            );
          resumeBreachAfterFortCleanup(deps.accessFlow.accessFlowHost(state), action);
        },
      },
      setup: {
        resolveSetupMulliganChoice,
        resolveDiscardChoice,
      },
      replacement: {
        resolveReplacementChoice: deps.resolveReplacementChoice,
        resolveEventModificationChoice: (state, action, player) => {
          deps.resolveEventModificationChoice(state, action, player);
          resumeCorpSuccessfulRunIceStrainAfterTrace(
            state, () => enterAccessFromSuccessfulRun(deps.runAccessTransitionHost(state), action),
          );
        },
        resumeAddTagContinuation,
        resumeCorpDrawContinuation,
        resumeCardCreditGainContinuation,
        resolvePdcaDamageReplacementChoice:
          deps.resolvePdcaDamageReplacementChoice,
      },
      trace: {
        resolveTraceChoice: (state, actionToResolve, playerActionToResolve) => {
          deps.resolveTraceChoice(
            deps.traceOrchestrationHost(state),
            actionToResolve,
            playerActionToResolve,
          );
          resumeCorpSuccessfulRunIceStrainAfterTrace(
            state, () => enterAccessFromSuccessfulRun(deps.runAccessTransitionHost(state), actionToResolve),
          );
        },
      },
      hiddenZone: {
        handleHiddenZoneArrangeChoice: (state, legalAction, playerAction) =>
          deps.handleHiddenZoneArrangeChoice(
            hiddenZoneArrangeChoiceHandlerHost(
              state,
              legalAction,
              playerAction,
            ),
          ),
        handleHiddenZoneNonSearchChoice: (state, legalAction, playerAction, output) =>
          deps.handleHiddenZoneNonSearchChoice(
            hiddenZoneNonSearchChoiceHandlerHost(
              state,
              legalAction,
              playerAction,
              output,
            ),
          ),
        resolveIceReserveLifecycle: (state, action, player, output) =>
          resolveIceReserveLifecycle(
            {
              install: deps.installCardHost(state, undefined, output),
              iceInstallCost: (id, server) =>
                deps.corpIceInstallTotalCost(state, id, server).totalCost,
            },
            action,
            player,
          ),
        resolveReserveTrade: (state, action, player, output) =>
          resolveReserveTrade(deps.installCardHost(state, undefined, output), action, player),
        resolveInstallThenCentralRun: (state, action, player) =>
          resolveInstallThenCentralRunChoice(
            state,
            action,
            player,
            (fort, bonus) =>
              startRun(
                deps.runFlow.runCoreExecutionHost(state),
                fort,
                undefined,
                1,
                { successfulAttackedFortAccessBonus: bonus },
                action,
              ),
          ),
        resolveRunnerDrawInstall: (state, action, player, output) =>
          resolveRunnerDrawInstall(deps.installCardHost(state, undefined, output), action, player),
        resolveUpgradeExchange: (state, action, player, output) =>
          resolveUpgradeExchange(state, action, player, (s) => deps.installCardHost(s, undefined, output)),
        resolveHqUpgradeInstall: (state, action, player, output) =>
          resolveHqUpgradeInstall(deps.installCardHost(state, undefined, output), action, player),
        resolveCorpSuccessfulRunIceStrain: (state, action, player) =>
          resolveCorpSuccessfulRunIceStrain(
            state, action, player,
            (definitionId, limit, tags) => startTraceFromOperation(
              deps.traceOrchestrationHost(state), definitionId, limit, action,
              { type: "add_tag", amount: tags },
            ),
            () => enterAccessFromSuccessfulRun(deps.runAccessTransitionHost(state), action),
          ),
        resolveCorpRootToHq: (state, legalAction, playerAction) =>
          resolveCorpRootToHq(
            state,
            legalAction,
            playerAction,
            corpHandArchiveResumeHost(state, legalAction).beforeAccess,
          ),
        resolveCorpHandArchiveChoice: (state, legalAction, playerAction) =>
          resolveCorpHandArchiveChoice(
            state,
            legalAction,
            playerAction,
            corpHandArchiveResumeHost(state, legalAction),
          ),
        handleCorpZoneChoice: (state, legalAction, playerAction) =>
          deps.handleCorpZoneChoice(
            corpZoneChoiceHandlerHost(state, legalAction, playerAction),
          ),
        handleHiddenZoneSearchChoice: (state, legalAction, playerAction, output) =>
          deps.handleHiddenZoneSearchChoice(
            hiddenZoneSearchChoiceHandlerHost(state, legalAction, playerAction, output),
          ),
        resolveMultiExposeInstalledCorpCardsChoice,
        resolveExposeInstalledCorpCardsChoice,
        resolveExposePreventionChoice,
        resolveCorpInstalledEconomyCreditChoice:
          deps.resolveCorpInstalledEconomyCreditChoice,
        resolveStrategicPlanningGroupDrawChoice,
        resolveCrashEverettDrawChoice: deps.resolveCrashEverettDrawChoice,
        resolveRunnerDrawSequenceChoice: deps.resolveRunnerDrawSequenceChoice,
        resolveFirstDamageDrawChoice: (state, action, playerAction) =>
          resolveFirstDamageDrawChoice(state, action, playerAction, {
            drawRunnerCards: deps.drawRunnerCards,
            applyRunnerDrawSummaryPayload: deps.applyRunnerDrawSummaryPayload,
          }),
        resolveNormalMaintenanceDrawChoice: (state, action, playerAction) =>
          resolveNormalMaintenanceDrawChoice(state, action, playerAction, {
            drawRunnerCards: deps.drawRunnerCards,
            applyRunnerDrawSummaryPayload: deps.applyRunnerDrawSummaryPayload,
          }),
        resolveRunnerInstalledMultiTrashChoice:
          deps.resolveRunnerInstalledMultiTrashChoice,
        resolveVirusCounterPreventionChoice: (
          state,
          legalAction,
          playerAction,
        ) => {
          deps.resolveVirusCounterPreventionChoice(
            state,
            legalAction,
            playerAction,
          );
          if (
            !state.pendingVirusCounterPrevention &&
            state.run?.successfulRunCounterPreventionPending
          ) {
            delete state.run.successfulRunCounterPreventionPending;
            enterAccessFromSuccessfulRun(
              deps.runAccessTransitionHost(state),
              legalAction,
            );
          }
        },
        resolveAdvancementPlacementChoice:
          deps.resolveAdvancementPlacementChoice,
        resolveDerezRezzedBlackIceChoice,
        resolvePayRezCostToTrashRezzedIceChoice,
        resolveCorpChoiceRezOrTrashIceTargetChoice,
        resolveCorpChoiceRezOrTrashIceDecisionChoice,
        resolveTrashUnrezzedIceChoice,
        resolveRandomDiceSplitChoice,
        resolveRunnerInstalledConnectionTrashBadPublicityChoice,
        resolveGripInstallTemporaryCreditChoice,
        resolveNonSearchProgramInstallMemoryChoice,
        resolveStackInstallRunCleanupChoice,
        resolvePaidSourceReturnToGripChoice,
        resolveIncubatorTransformChoice,
        resolveVirusCounterPurgePreserveChoice:
          deps.resolveVirusCounterPurgePreserveChoice,
        resolveRunnerProgramReturnChoice,
        resolveRunnerPrivateLookChoice: deps.resolveRunnerPrivateLookChoice,
        resolveSenatorialFieldTripChoice: deps.resolveSenatorialFieldTripChoice,
        resolveFortHqReplacementChoice: deps.resolveFortHqReplacementChoice,
      },
      corp: {
        resumeMulticompileSubtype: (state, action, output) =>
          resumeMulticompileSubtype(
            state,
            {
              install: (s) => deps.installCardHost(s, undefined, output),
              rez: deps.rezCardHost,
              runRez: deps.runRezWindowHostForState,
            },
            action,
          ),
        resolveMulticompile: (state, action, player, output) =>
          resolveMulticompile(
            state,
            {
              install: (s) => deps.installCardHost(s, undefined, output),
              rez: deps.rezCardHost,
              runRez: deps.runRezWindowHostForState,
            },
            action,
            player,
          ),
        resolveRunnerBadPublicityResponse: (state, legalAction, playerAction) =>
          resolveRunnerBadPublicityResponse(state, legalAction, playerAction, {
            rez: (cardId, action) =>
              finalizeCorpRezAfterExternalPayment(
                deps.rezCardHost(state),
                cardId,
                action,
              ),
            trashSysop: (cardId, action) =>
              trashCorpInstalledCardToArchives(state, cardId, action),
          }),
        resolveInstalledIceSwapChoice: (state, legalAction, playerAction) =>
          resolveInstalledIceSwapChoice(
            state,
            legalAction,
            playerAction,
            (id) =>
              buildCanonicalPaidIceRezActions(
                deps.runRezWindowHostForState(state),
                id,
              ),
            (id, candidate) =>
              rezCard(deps.rezCardHost(state), id, false, candidate, {
                runContinuation: "none",
                originAction: legalAction,
              }),
          ),
        resumeInstalledIceSwapRez: (state) =>
          resumeSwappedIceRez(state, (id) =>
            buildCanonicalPaidIceRezActions(
              deps.runRezWindowHostForState(state),
              id,
            ),
          ),
        resolveCorpIceRedistribution: (state, action, player) => {
          resolveCorpIceRedistribution(state, action, player, {
            actionsFor: (iceId, operationId) => buildCanonicalPaidIceRezActions(
              deps.runRezWindowHostForState(state), iceId, { operationCreditReductionSourceCardId: operationId },
            ),
            execute: (iceId, candidate, origin) => {
              rezCard(deps.rezCardHost(state), iceId, false, candidate, { runContinuation: "none", originAction: origin });
              origin.payload = { ...origin.payload, iceRedistributionRezDefinitionId: deps.definitionFor(state, iceId).id,
                iceRedistributionRezCredits: candidate.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0) };
              (origin.resolvedEffects ??= []).push(...(candidate.resolvedEffects ?? []));
            },
          });
        },
        resolveCorpArchivesIceHostRez: (state, action, player, output) => {
          const outcome = resolveCorpArchivesIceHostRez(state, action, player);
          if (outcome.resumeTemporaryNamedIceRez) {
            if (state.winner) return;
            state.activeSide = "runner";
            if (!advanceTemporaryNamedIceRez(state, action))
              startDiscardPhase(state, "runner", action, output);
            return;
          }
          if (!outcome.resumeApproached) return;
          const rez = deps.rezCardHost(state);
          if (rez.run.handlePostIceRezContinuation?.(outcome.hostId, action))
            return;
          rez.run.beginEncounter(outcome.hostId, action);
        },
        resolveRezSubtypeChoice: (state, legalAction, playerAction) => {
          const continuation = resolveCorpRezSubtypeChoice(
            state,
            legalAction,
            playerAction,
          );
          if (continuation.after === "hq_install_rez") {
            resumeHqInstallRezAfterSubtype(
              deps.corpInstallRezSequenceHandlerHost(
                state,
                legalAction,
                playerAction,
              ),
            );
          } else if (continuation.after === "run_root_rez") {
            handleRunRootRezPostRez(
              deps.runRezWindowHostForState(state),
              continuation.sourceCardInstanceId,
              legalAction,
            );
          }
        },
        resolveIceRezPaymentChoice: (state, legalAction, playerAction) => {
          resolveCorpIceRezPaymentChoice(
            state,
            legalAction,
            playerAction,
            (action, selection, runContinuation) => {
              rezCard(
                deps.rezCardHost(state),
                String(action.payload?.cardId) as CardInstanceId,
                false,
                action,
                { selectedRezPayment: selection, runContinuation },
              );
              deps.expireScoredAgendaInstallRezCreditAbilities(state);
              if (state.pendingCorpIceRedistribution?.stage === "rez" &&
                  action.payload?.operationRezSourceCardId === state.pendingCorpIceRedistribution.sourceId)
                delete state.pendingCorpIceRedistribution;
            },
          );
        },
        resolveArchivesRootRez: (state, legalAction, playerAction) =>
          resolveCorpArchivesRootRezChoice(
            {
              state,
              rez: deps.rezCardHost(state),
              resolveRootRez: (cardId, action) =>
                resolveCorpRootRezEffect(
                  deps.runRezWindowHostForState(state),
                  cardId,
                  action,
                ),
            },
            legalAction,
            playerAction,
          ),
        handleCorpInstallRezSequenceChoice: (
          state,
          legalAction,
          playerAction,
        ) => {
          return deps.handleCorpInstallRezSequenceChoice(
            deps.corpInstallRezSequenceHandlerHost(
              state,
              legalAction,
              playerAction,
            ),
          );
        },
        handleScoredAgendaFlowChoice: (state, legalAction, playerAction) =>
          deps.handleScoredAgendaFlowChoice(
            deps.scoredAgendaFlowHost(state, legalAction, playerAction),
          ),
      },
      runner: {
        resolveRunnerDeckHostSwitch: (state, action, player, output) =>
          resolveRunnerDeckHostSwitchChoice(state, action, player, (route) =>
            executeDeckHostInstallCard(deps.installCardHost(state, undefined, output), route),
          ),
        resolveRunnerLicenseHardwareInstallChoice: (state, action, player, output) =>
          resolveRunnerLicenseHardwareInstallChoice(
            deps.installCardHost(state, undefined, output),
            action,
            player,
          ),
        resolveRunnerTemporaryConnectionChoice: (state, action, player, output) =>
          resolveRunnerTemporaryConnectionChoice(
            deps.installCardHost(state, undefined, output),
            action,
            player,
          ),
        resolveRunnerUninstallForStackInstall: (state, action, player, output) =>
          resolveRunnerUninstallForStackInstall(state, action, player, {
            returnInstalledProgramsToGrip: (ids) => {
              deps.returnRunnerInstalledProgramsToGripForAccess(state, ids);
            },
            searchActivationHost: () =>
              deps.hiddenZoneSearchActivationHandlerHost(state, action, output),
          }),
        resolveRunnerEndProgramRoll: (state, action, player) =>
          resolveRunnerEndProgramRoll(state, action, player, (ids) =>
            deps.returnRunnerInstalledProgramsToGripForAccess(state, ids),
          ),
        resolveRunnerProgramTrashBeforeInstallChoice:
          deps.resolveRunnerProgramTrashBeforeInstallChoice,
        resolveRunnerMemoryCheckpointChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          resolveRunnerMemoryCheckpointChoice(
            {
              state,
              runnerMemoryLimit: () => deps.runnerMemoryLimit(state),
              runnerProgramUsesMemory: (cardId) =>
                deps.runnerProgramUsesMemory(state, cardId),
              definitionFor: (cardId) => deps.definitionFor(state, cardId),
              trashRunnerInstalledCardToHeap: (cardId, action) =>
                deps.trashRunnerInstalledCardToHeap(state, cardId, action),
            },
            legalAction,
            playerAction,
          ),
        resolveDelayedInstallPlacementChoice: (
          state,
          legalAction,
          playerAction,
          output,
        ) => {
          const resumesStartOfTurn =
            readChoiceBindings(
              state.pendingChoice?.source,
              "runner.delayed_install_destination",
            )?.reason === "start_turn";
          const effects: ResolvedGameEffect[] = [];
          deps.resolveDelayedInstallPlacementChoice(
            deps.runnerSpecialTriggerExecutionHost(state, output),
            legalAction,
            playerAction,
            effects,
          );
          if (resumesStartOfTurn && !state.pendingChoice)
            deps.applyRunnerStartOfTurnEffects(
              state,
              effects,
              "after_delayed_install_choice",
              undefined,
              undefined,
              output,
            );
          deps.appendResolvedEffectsToPayload(legalAction, effects);
        },
        resolveDelayedInstallStartTurnChoice: (
          state,
          legalAction,
          playerAction,
          output,
        ) => {
          const effects: ResolvedGameEffect[] = [];
          deps.resolveDelayedInstallStartTurnChoice(
            deps.runnerSpecialTriggerExecutionHost(state, output),
            legalAction,
            playerAction,
            effects,
          );
          if (!state.pendingChoice)
            deps.applyRunnerStartOfTurnEffects(
              state,
              effects,
              "after_delayed_install_choice",
              undefined,
              undefined,
              output,
            );
          deps.appendResolvedEffectsToPayload(legalAction, effects);
        },
      },
      run: {
        resolveAccessedIceInstallation: (state, action, player, output) => {
          resolveAccessedIceInstallation(
            deps.installCardHost(state, undefined, output),
            () => deps.rezCardHost(state),
            action,
            player,
          );
          const run = state.run;
          const access = deps.accessFlow.accessFlowHost(state);
          if (
            run &&
            !state.pendingChoice &&
            !state.eventModificationWindow &&
            !state.winner &&
            !access.run.startPostAccessInstalledProgramChoice(run, action)
          )
            access.run.finishRun(true, action);
        },
        resolveCorpRootSupportChoice: (state, action, player, output) =>
          resolveCorpRootSupportChoice(state, action, player, {
            install: () => deps.installCardHost(state, undefined, output),
            rez: () => deps.rezCardHost(state),
            trashSource: (id) =>
              deps.trashCorpInstalledCardToArchives(state, id, action),
            continueRun: () =>
              continueRunStartAfterScoredToll(
                deps.runFlow.runCoreExecutionHost(state),
                action,
              ),
          }),
        resolveCorpRunStartCounterRez: (state, action, player) =>
          resolveCorpRunStartCounterRez(
            state,
            action,
            player,
            () => deps.rezCardHost(state),
            () => deps.expireScoredAgendaInstallRezCreditAbilities(state),
            () =>
              continueRunStartAfterScoredToll(
                deps.runFlow.runCoreExecutionHost(state),
                action,
              ),
          ),
        resolveScoredRunStartTagToll: (state, action, player) =>
          resolveScoredRunStartTagToll(
            state,
            action,
            player,
            () => deps.resumeRunStart(state, action),
            () =>
              deps.runFlow
                .runContinuationExecutionHost(state)
                .callbacks.finishRun(false, action),
          ),
        resolveSuccessfulRunTagToll: (state, action, player) =>
          resolveSuccessfulRunTagToll(
            deps.runAccessTransitionHost(state),
            action,
            player,
            corpHandArchiveResumeHost(state, action).beforeAccess,
          ),
        resolveCorpPaidRunSubroutineChoice: (state, action, player) => {
          const core = deps.runFlow.runContinuationExecutionHost(state);
          resolveCorpPaidRunSubroutine(state, action, player, {
            resolutionHost: core.encounter.resolutionHost,
            resumeEncounter: () =>
              resumeRunAfterPrintedFortAdvance(core, action, true),
            finishRun: () => core.callbacks.finishRun(false, action),
            jackOut: () => {
              jackOutRunner(core.movement.host(), action);
            },
            approach: (id) => {
              approachOrEncounterIce(core.movement.host(), id, action);
            },
            abandonDelayedSuccess: () => {
              abandonDelayedSuccessfulRun(
                core.encounter.successfulRunInterventionHost(),
                action,
              );
            },
          });
        },
        resolvePrintedFortAdvanceChoice: (state, legalAction, playerAction) => {
          resolvePrintedFortAdvance(state, legalAction, playerAction);
          resumeRunAfterPrintedFortAdvance(
            deps.runFlow.runContinuationExecutionHost(state),
            legalAction,
            true,
          );
        },
        resolvePrintedSubroutineChoice: (state, legalAction, playerAction) => {
          const core = deps.runFlow.runContinuationExecutionHost(state);
          resolvePrintedSubroutineChoice(
            {
              state,
              printedEffectHost: core.encounter.printedEffectHost,
              printedNonTraceHost: core.encounter.printedNonTraceHost,
              finishRun: core.callbacks.finishRun,
            },
            legalAction,
            playerAction,
          );
        },
        resolveHqIceSwapChoice: (state, legalAction, playerAction) =>
          deps.resolveHqIceSwapChoice(
            deps.fortPassWindowHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveSecretSpendCompareChoiceInRunModule: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveSecretSpendCompareChoiceInRunModule(
            deps.encounterSpecialWindowHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveHammerStealthLossChoice: (state, legalAction, playerAction) =>
          deps.resolveHammerStealthLossChoice(
            deps.fortRunSideFamiliesHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveActiveIceProgramTrashChoiceInRunModule: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveActiveIceProgramTrashChoiceInRunModule(
            deps.encounterResolutionHostForState(state),
            legalAction,
            playerAction,
          ),
        resolvePassRezzedIceProgramTrashChoiceInRunModule: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolvePassRezzedIceProgramTrashChoiceInRunModule(
            deps.encounterResolutionHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveRezInterruptJackOutChoice: (state, legalAction, playerAction) =>
          deps.resolveRezInterruptJackOutChoice(
            deps.runRezWindowHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveBrokenIceVirusCounterChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveBrokenIceVirusCounterChoice(
            deps.runEndCleanupHost(state),
            legalAction,
            playerAction,
          ),
        resolveRunnerRunCounterBypassChoice: (state, action, playerAction) => {
          const outcome = resolveRunnerRunCounterBypassChoice(state, action, playerAction);
          const host = deps.runFlow.runCoreExecutionHost(state);
          if (outcome.stage === "allocate") return enterRunStartApproach(host, action);
          if (outcome.bypass) movePastCurrentIce(host.run.movementHost(), action);
          else approachOrEncounterIce(host.run.movementHost(), outcome.targetId, action, true);
        },
        resolvePaidBreakerCountertraceChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          resolvePaidBreakerCountertraceChoice(
            state,
            legalAction,
            playerAction,
            (source, base) =>
              startTraceFromOperation(
                deps.traceOrchestrationHost(state),
                source,
                base,
                legalAction,
                { type: "prevent_first_paid_break" },
              ),
            (paid, prevented) =>
              resumePaidRunnerBreakerAction(
                deps.runnerBreakerActionExecutionHost(state),
                paid,
                prevented !== undefined
                  ? { preventedSubroutineIndex: prevented }
                  : {},
              ),
          ),
        resolveAardvarkInterceptionChoice: (state, legalAction, playerAction) =>
          deps.resolveAardvarkInterceptionChoice(
            deps.fortRunSideFamiliesHostForState(state),
            legalAction,
            playerAction,
          ),
        resolveSuccessfulRunInterventionChoiceInRunModule: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveSuccessfulRunInterventionChoiceInRunModule(
            deps.successfulRunInterventionHost(state),
            legalAction,
            playerAction,
          ),
        resolvePostMeatDamageHiddenResourceChoice:
          deps.resolvePostMeatDamageHiddenResourceChoice,
        resolveStartOfRunFortUtilityChoice,
        resolveClassicDeflectorChoice,
        resolveTrashProgramChoice,
        resumeTraceProgramTrashContinuation,
        resumeRunEndTrashUsedBreakers: (state, legalAction) =>
          resumeRunEndTrashUsedBreakers(
            deps.runEndCleanupHost(state),
            legalAction,
          ),
        resolveTraceHardwareWreckerTargetChoice:
          deps.resolveTraceHardwareWreckerTargetChoice,
        resumeTraceHardwareWreckerAfterTrash:
          deps.resumeTraceHardwareWreckerAfterTrash,
        resumeRunnerTraceCounterRunStartEffects:
          deps.resumeRunnerTraceCounterRunStartEffects,
        resumeRunStart: deps.resumeRunStart,
        resolveRunnerRunStartOrderChoice: deps.resolveRunnerRunStartOrderChoice,
        applyRunnerTraceCounterRunStartEffects:
          deps.applyRunnerTraceCounterRunStartEffects,
      },
      access: {
        resumeAccessEffectAfterDamage: (state, legalAction, frame) =>
          resumeAccessEffectAfterDamage(
            deps.accessEffectHandlerHost(state, legalAction),
            frame,
          ),
        resolveAccessProgramInstallMemoryChoice: (
          state,
          legalAction,
          playerAction,
        ) => {
          resolveAccessProgramInstallMemoryChoice(
            deps.accessFlow.accessFlowHost(state),
            legalAction,
            playerAction,
          );
        },
        resolveMercenaryCurrentAccessTrashChoice: (
          state,
          legalAction,
          playerAction,
        ) => {
          resolveMercenaryCurrentAccessTrashChoice(
            deps.accessFlow.accessFlowHost(state),
            legalAction,
            playerAction,
          );
        },
        resolveRunHardwareSearch: (state, action, player, output) =>
          resolveRunHardwareSearch(
            deps.installCardHost(state, undefined, output),
            action,
            player,
            links.shuffleRunnerStack,
          ),
        resolveSuccessfulRunCounterSabotage: (
          state,
          legalAction,
          playerAction,
        ) =>
          resolveSuccessfulRunCounterSabotage(
            deps.runAccessTransitionHost(state),
            legalAction,
            playerAction,
          ),
        resolveSuccessfulRunSparePart: (state, legalAction, playerAction) =>
          resolveSuccessfulRunSparePart(
            state,
            legalAction,
            playerAction,
            (atStart) => {
              if (atStart)
                return continueRunStart(
                  deps.runFlow.runCoreExecutionHost(state),
                  legalAction,
                );
              enterAccessFromSuccessfulRun(
                deps.runAccessTransitionHost(state),
                legalAction,
              );
            },
          ),
        resolveProgramReserve: (state, legalAction, playerAction) =>
          resolveProgramReserve(state, legalAction, playerAction, () => {
            enterAccessFromSuccessfulRun(
              deps.runAccessTransitionHost(state),
              legalAction,
            );
          }),
        resolveSuccessfulRunTagCredits: (state, legalAction, playerAction) =>
          resolveSuccessfulRunTagCredits(
            state,
            legalAction,
            playerAction,
            () => {
              enterAccessFromSuccessfulRun(
                deps.runAccessTransitionHost(state),
                legalAction,
              );
            },
          ),
        resolveSuccessfulRunCreditReplacementChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveSuccessfulRunCreditReplacementChoice(
            deps.runAccessTransitionHost(state),
            legalAction,
            playerAction,
          ),
        resolvePreAccessTopRdReorderChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolvePreAccessTopRdReorderChoice(
            deps.runAccessTransitionHost(state),
            legalAction,
            playerAction,
          ),
        resolveSuccessfulRunHqOperationReview: (
          state,
          legalAction,
          playerAction,
        ) =>
          resolveSuccessfulRunHqOperationReview(
            deps.runAccessTransitionHost(state),
            legalAction,
            playerAction,
          ),
        resolveRevealRdUntilAgendaStoreInHqChoice: (
          state,
          legalAction,
          playerAction,
        ) =>
          deps.resolveRevealRdUntilAgendaStoreInHqChoice(
            deps.runAccessTransitionHost(state),
            legalAction,
            playerAction,
          ),
      },
      cardImplementation: {
        resolveHostedCreditWithdrawal: (state, action, playerAction) =>
          resolveHostedCreditWithdrawal(
            deps.cardImplementationRuntimeDeps,
            state,
            action,
            deps.selectedChoiceIds(playerAction.selectedChoices),
          ),
        resumeOnPlayAfterDamage: (state, legalAction, caller, output) =>
          resumeOnPlayCardImplementationAfterDamage(
            deps.cardImplementationRuntimeDeps,
            state,
            legalAction,
            caller,
            output,
          ),
        resumePreventableTrashCostContinuation,
        resolveCardImplementationAccessPaymentChoice,
        resolveCardImplementationAdvancementDistributionChoice:
          deps.resolveCardImplementationAdvancementDistributionChoice,
        resolveCardImplementationMoveAdvancementChoice:
          deps.resolveCardImplementationMoveAdvancementChoice,
      },
      turn: {
        resolveTemporaryNamedIceRez: (state, action, player, output) => {
          if (
            !resolveTemporaryNamedIceRez(
              state,
              action,
              player,
              (target, rezAction) =>
                rezCard(deps.rezCardHost(state), target, false, rezAction, {
                  runContinuation: "none",
                  waiveBaseCreditCost: true,
                  originAction: action,
                }),
            )
          )
            startDiscardPhase(state, "runner", action, output);
        },
        resumeRunnerEndTurnAfterDamage,
        resumeTurnEndDeferredDamage,
        resolveCorpStartOfTurnOrderChoice:
          deps.resolveCorpStartOfTurnOrderChoice,
        resolveCorpStartOfTurnRezChoice: deps.resolveCorpStartOfTurnRezChoice,
        resumeCorpStartOfTurnOrdering: (state, legalAction, output) => {
          const effects: ResolvedGameEffect[] = [];
          deps.resumeCorpStartOfTurnOrdering(state, effects, legalAction);
          deps.appendResolvedEffectsToPayload(legalAction, effects);
        },
        resolveRunnerConnectionUpkeep: (state, action, player) =>
          resolveRunnerConnectionUpkeep(
            state,
            action,
            player,
            (id, trashAction) =>
              deps.trashRunnerInstalledCardToHeap(
                state,
                id,
                trashAction,
                "runner",
              ),
          ),
        resolveRunnerStartOfTurnOrderChoice:
          deps.resolveRunnerStartOfTurnOrderChoice,
        resumeRunnerStartOfTurnOrdering: (state, legalAction, output) => {
          const effects: ResolvedGameEffect[] = [];
          deps.resumeRunnerStartOfTurnOrdering(state, effects, output);
          deps.appendResolvedEffectsToPayload(legalAction, effects);
        },
        resolveSatelliteMonitorsStartChoice,
      },
    };
  }

  function setupMulliganChoice(
    state: GameState,
    side: Side,
    stateVersion = state.stateVersion,
  ): ChoiceRequest {
    return {
      choiceId: `setup_mulligan_${side}_${stateVersion}`,
      side,
      source: "setup.mulligan",
      prompt: side === "runner" ? "Runner-Starthand" : "Korp-Starthand",
      presentationKey: "setup_mulligan",
      kind: "select_option",
      options: [
        {
          id: "keep",
          label: "Starthand behalten",
          publicLabel: "Setup-Entscheidung",
        },
        {
          id: "mulligan",
          label: "Mulligan nehmen",
          publicLabel: "Setup-Entscheidung",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion,
      visibility: "hidden_info_barrier",
    };
  }

  function discardChoice(
    state: GameState,
    side: Side,
    requiredDiscardCount: number,
    stateVersion = state.stateVersion,
  ): ChoiceRequest {
    const hand = deps.handForSide(state, side);
    return {
      choiceId: `discard_${side}_${stateVersion}`,
      side,
      source: "discard_phase",
      prompt: side === "corp" ? "Korp-Discard wählen" : "Runner-Discard wählen",
      kind: "select_cards",
      options: hand.map((cardId) => ({
        id: `card_${cardId}`,
        label: deps.definitionFor(state, cardId).title,
        publicLabel: "Handkarte",
        value: cardId,
      })),
      minSelections: requiredDiscardCount,
      maxSelections: requiredDiscardCount,
      stateVersion,
      visibility: "hidden_info_barrier",
    };
  }

  function resolveDiscardChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): void {
    const choice = state.pendingChoice;
    if (!choice || choice.source !== "discard_phase")
      throw new Error("Es ist keine Discard-Choice offen.");
    const side = choice.side;
    if (
      state.timingPoint !==
      (side === "corp"
        ? "corp_discard.select_cards"
        : "runner_discard.select_cards")
    ) {
      throw new Error("Discard ist im aktuellen Timingpoint nicht legal.");
    }
    const expectedCount =
      deps.handForSide(state, side).length - deps.maxHandSize(state, side);
    if (expectedCount !== choice.minSelections)
      throw new Error("Die Discard-Anzahl ist nicht mehr gueltig.");
    const cockroachRandomized =
      side === "corp" && deps.cockroachRandomHqDiscardActive(state);
    let selectedCards: CardInstanceId[] = [];
    if (cockroachRandomized) {
      selectedCards = deps.discardRandomCorpHqCards(state, expectedCount, [53]);
    } else {
      const selectedIds = deps.selectedChoiceIds(playerAction.selectedChoices);
      selectedCards = selectedIds.map((optionId) => {
        const option = choice.options.find(
          (candidate) => candidate.id === optionId,
        );
        if (typeof option?.value !== "string")
          throw new Error("Die Discard-Auswahl ist ungueltig.");
        return option.value;
      });
      if (selectedCards.length !== expectedCount)
        throw new Error("Die Discard-Anzahl ist nicht mehr gueltig.");
      const hand = deps.handForSide(state, side);
      for (const cardId of selectedCards) {
        const instance = deps.mustInstance(state.cardInstances, cardId);
        if (instance.owner !== side || !hand.includes(cardId))
          throw new Error("Eine Discard-Karte liegt nicht in der Hand.");
      }

      for (const cardId of selectedCards) discardHandCard(state, side, cardId);
    }

    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      discardResolved: true,
      discardSide: side,
      discardCount: selectedCards.length,
      discardZone: side === "corp" ? "archives" : "heap",
      ...(cockroachRandomized
        ? {
            randomizedByCockroach: true,
            cockroachCounterTotal: deps.cockroachCounterTotal(state),
          }
        : {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "discard_phase",
    };
    delete state.pendingChoice;
    deps.completeDiscardPhase(state, side, legalAction, output);
  }

  function resolveSetupMulliganChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const setup = state.setup ?? {
      status:
        state.pendingChoice?.side === "runner"
          ? "mulligan_runner"
          : "mulligan_corp",
      initialHandSize: deps.INITIAL_HAND_SIZE,
      resolved: {},
      mulligansTaken: {},
    };
    const side = state.pendingChoice?.side;
    if (!side) throw new Error("Es ist keine Setup-Choice offen.");
    const selected = deps.selectedChoiceIds(playerAction.selectedChoices)[0];
    if (selected !== "keep" && selected !== "mulligan")
      throw new Error("Die Mulligan-Auswahl ist ungueltig.");
    if (setup.resolved[side])
      throw new Error(
        "Diese Seite hat ihre Mulligan-Entscheidung bereits getroffen.",
      );

    if (selected === "mulligan") {
      if ((setup.mulligansTaken[side] ?? 0) >= 1)
        throw new Error("Diese Seite hat bereits einen Mulligan genommen.");
      takeSetupMulligan(state, side, setup.initialHandSize);
      setup.mulligansTaken[side] = (setup.mulligansTaken[side] ?? 0) + 1;
    }
    setup.resolved[side] = selected;
    state.setup = setup;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      setupStep: "mulligan",
      setupSide: side,
      setupDecision: selected,
      setupDecisionPublic: "resolved",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "setup_mulligan",
    };

    if (side === "runner") {
      setup.status = "mulligan_corp";
      state.activeSide = "corp";
      state.phase = "setup";
      state.timingPoint = "setup.mulligan.corp";
      state.pendingChoice = setupMulliganChoice(
        state,
        "corp",
        state.stateVersion + 1,
      );
      return;
    }

    setup.status = "complete";
    delete state.pendingChoice;
    state.activeSide = "corp";
    state.phase = "corp_draw_phase";
    state.timingPoint = "corp_draw.mandatory_draw";
  }

  function takeSetupMulligan(
    state: GameState,
    side: Side,
    handSize: number,
  ): void {
    if (side === "runner") {
      const allIds = [...state.runner.grip, ...state.runner.stack];
      for (const id of allIds)
        state.cardInstances[id] = {
          ...deps.mustInstance(state.cardInstances, id),
          zone: { side: "runner", zone: "stack" },
        };
      const shuffled = deps.shuffleStateIds(state, allIds, [5]);
      const grip = shuffled.splice(0, handSize);
      state.runner.grip = grip;
      state.runner.stack = shuffled;
      for (const id of grip)
        state.cardInstances[id] = {
          ...deps.mustInstance(state.cardInstances, id),
          zone: { side: "runner", zone: "grip" },
        };
      deps.recordStateRandomMarkers(state, [7], grip.length);
      return;
    }

    const allIds = [...state.corp.hq, ...state.corp.rd];
    for (const id of allIds)
      state.cardInstances[id] = {
        ...deps.mustInstance(state.cardInstances, id),
        zone: { side: "corp", zone: "rd" },
      };
    const shuffled = deps.shuffleStateIds(state, allIds, [6]);
    const hq = shuffled.splice(0, handSize);
    state.corp.hq = hq;
    state.corp.rd = shuffled;
    for (const id of hq)
      state.cardInstances[id] = {
        ...deps.mustInstance(state.cardInstances, id),
        zone: { side: "corp", zone: "hq" },
      };
    deps.recordStateRandomMarkers(state, [8], hq.length);
  }

  function resolveSatelliteMonitorsStartChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    const continuation = state.pendingAddTagContinuation;
    const offer = choice?.continuation;
    if (
      choice?.source !== "corp.start_turn_tag_roll" ||
      offer?.family !== "corp_start_turn_tag_roll" ||
      continuation?.kind !== "corp_start_turn_satellite_choice" ||
      offer.createdAtStateVersion !== choice.stateVersion ||
      offer.sourceCardInstanceId !== continuation.sourceCardId ||
      offer.sourceCardDefinitionId !== continuation.sourceDefinitionId ||
      offer.runAttempts !== continuation.runAttemptsLastTurn
    )
      throw new Error("Es ist keine Satellite-Monitors-Choice offen.");
    const rootCardIds = deps.rezzedCorpRootCardIds(state);
    if (
      continuation.nextRootCardIndex <= 0 ||
      rootCardIds[continuation.nextRootCardIndex - 1] !==
        continuation.sourceCardId ||
      deps.definitionFor(state, continuation.sourceCardId).id !==
        continuation.sourceDefinitionId
    )
      throw new Error("Die Satellite-Monitors-Choice ist nicht mehr gültig.");
    const rollBinding = boundTurnStartTagRollOffer(state);
    if (!rollBinding)
      throw Error("public_turn_start_tag_roll_offer_invalid");
    const selected =
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    if (selected !== "use" && selected !== "decline")
      throw new Error("Die Satellite-Monitors-Auswahl ist ungültig.");
    delete state.pendingChoice;
    const effects: ResolvedGameEffect[] = [];
    if (selected === "decline") {
      delete state.pendingAddTagContinuation;
      const suspended = applyCorpStartOfTurnEffects(
        state,
        effects,
        legalAction,
        continuation.nextRootCardIndex,
        true,
      );
      if (!suspended) openCorpStartTurnRestrictedActionOffers(state, effects);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        satelliteMonitorsDeclined: true,
        sourceDefinitionId: continuation.sourceDefinitionId,
      };
      appendResolvedEffectsToPayload(legalAction, effects);
      return;
    }
    const rolls: number[] = [];
    let tagsAdded = 0;
    for (let index = 0; index < continuation.runAttemptsLastTurn; index += 1) {
      const roll = rollDeterministicDie(state, [
        26,
        state.stateVersion,
        continuation.sourceCardId,
        index,
      ]);
      rolls.push(roll);
      if (roll === offer.tagOn) tagsAdded += 1;
    }
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      satelliteMonitorsUsed: true,
      sourceDefinitionId: continuation.sourceDefinitionId,
      runAttemptsLastTurn: continuation.runAttemptsLastTurn,
    };
    if (tagsAdded > 0) {
      const runnerTagsBefore = state.runner.tags;
      state.pendingAddTagContinuation = {
        kind: "corp_start_turn",
        turnStartTagRollChronicle: reportChronicleFlowCursor(state, { ...continuation.turnStartTagRollChronicle! }),
        sourceCardId: continuation.sourceCardId,
        sourceDefinitionId: continuation.sourceDefinitionId,
        nextRootCardIndex: continuation.nextRootCardIndex,
        runAttemptsLastTurn: continuation.runAttemptsLastTurn,
        dieRolls: rolls,
        tagAmount: tagsAdded,
        runnerTagsBefore,
      };
      if (
        addRunnerTagsWithPrevention(
          state,
          legalAction,
          tagsAdded,
          continuation.sourceDefinitionId,
        )
      )
        return;
      delete state.pendingAddTagContinuation;
      tagsAdded = Math.max(0, state.runner.tags - runnerTagsBefore);
    } else {
      delete state.pendingAddTagContinuation;
    }
    effects.push({
      effectId: `corp.start.classic.satellite_monitors.${continuation.sourceCardId}`,
      kind: tagsAdded > 0 ? "add_tags" : "counter_change",
      visibility: "public",
      side: "runner",
      amount: tagsAdded,
      reason: "start_of_turn",
      sourceDefinitionId: continuation.sourceDefinitionId,
      sourceTitle: deps.definitionFor(state, continuation.sourceCardId).title,
      runAttemptsLastTurn: continuation.runAttemptsLastTurn,
      dieSize: rollBinding.dieFaces,
      turnStartTagRoll: rollBinding,
      dieRolls: rolls.join(","),
      tagsAdded,
      runnerTagsAfter: state.runner.tags,
      randomCounterAfter: state.randomCounter,
    });
    const suspended = applyCorpStartOfTurnEffects(
      state,
      effects,
      legalAction,
      continuation.nextRootCardIndex,
      true,
    );
    if (!suspended) openCorpStartTurnRestrictedActionOffers(state, effects);
    appendResolvedEffectsToPayload(legalAction, effects);
  }

  return {
    discardChoice,
    pendingChoiceResolutionHost,
    resolveDiscardChoice,
    resolveSetupMulliganChoice,
    setupMulliganChoice,
    takeSetupMulligan,
  };
}
