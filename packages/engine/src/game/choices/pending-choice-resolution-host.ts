import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import type {
  AccessDamageFrame,
  OnPlayDamageFrame,
  CardCreditGainContinuation,
  CardInstanceId,
  CorpDrawContinuation,
  CorpDrawCompletionReceipt,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";

type ResolveChoice<TResult = void> = (
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  output?: ChronicleOutputContext,
) => TResult;
type ResumeChoice<TResult = void> = (
  state: GameState,
  legalAction: LegalAction,
  output?: ChronicleOutputContext,
) => TResult;

export type PendingChoiceResolutionHost = {
  state: GameState;
  lifecycle: {
    trashCorpInstalledCardToArchives: (
      state: GameState,
      cardId: CardInstanceId,
      legalAction: LegalAction,
      visibility?: "preserve" | "overwrite",
      attribution?: "direct" | "rule" | "corp_rule",
    ) => void;
    resolveFortCapacityCleanupChoice: ResolveChoice;
    resolveInstalledIceTrashAttempt?: ResolveChoice;
    resumeGoldenMasterAfterDamageControl?: (
      state: GameState,
      receipt: NonNullable<ChoiceRequest["installedIceTrashAttempt"]>,
      trashed: boolean,
      action: LegalAction,
    ) => void;
    resumeDamageControlEncounter?: (
      state: GameState,
      action: LegalAction,
    ) => void;
  };
  setup: {
    resolveSetupMulliganChoice: ResolveChoice;
    resolveDiscardChoice: ResolveChoice;
  };
  replacement: {
    resolveReplacementChoice: ResolveChoice;
    resolveEventModificationChoice: ResolveChoice;
    resumeAddTagContinuation: ResumeChoice;
    resumeCorpDrawContinuation: (
      state: GameState,
      legalAction: LegalAction,
      continuation: CorpDrawContinuation,
      receipt: CorpDrawCompletionReceipt,
      output?: ChronicleOutputContext,
    ) => void;
    resumeCardCreditGainContinuation: (
      state: GameState,
      legalAction: LegalAction,
      continuation: CardCreditGainContinuation,
      output?: ChronicleOutputContext,
    ) => void;
    resolvePdcaDamageReplacementChoice: ResolveChoice;
  };
  trace: {
    resolveTraceChoice: ResolveChoice;
  };
  hiddenZone: {
    resolveRunnerDrawInstall?: ResolveChoice;
    resolveInstallThenCentralRun?: ResolveChoice;
    resolveReserveTrade?: ResolveChoice;
    resolveIceReserveLifecycle?: ResolveChoice;
    resolveHqUpgradeInstall?: ResolveChoice;
    resolveUpgradeExchange?: ResolveChoice;
    resolveCorpHandArchiveChoice?: ResolveChoice;
    resolveCorpRootToHq?: ResolveChoice;
    resolveCorpSuccessfulRunIceStrain?: ResolveChoice;
    handleHiddenZoneArrangeChoice: ResolveChoice<{ handled: boolean }>;
    handleHiddenZoneNonSearchChoice: ResolveChoice<{ handled: boolean }>;
    handleCorpZoneChoice: ResolveChoice<{ handled: boolean }>;
    handleHiddenZoneSearchChoice: ResolveChoice<{
      handled: boolean;
      deletePendingChoice?: boolean;
    }>;
    resolveMultiExposeInstalledCorpCardsChoice: ResolveChoice;
    resolveExposeInstalledCorpCardsChoice: ResolveChoice;
    resolveCorpInstalledEconomyCreditChoice: ResolveChoice;
    resolveStrategicPlanningGroupDrawChoice: ResolveChoice;
    resolveCrashEverettDrawChoice: ResolveChoice;
    resolveRunnerDrawSequenceChoice: ResolveChoice;
    resolveNormalMaintenanceDrawChoice?: ResolveChoice;
    resolveFirstDamageDrawChoice?: ResolveChoice;
    resolveRunnerInstalledMultiTrashChoice: ResolveChoice;
    resolveVirusCounterPreventionChoice: ResolveChoice;
    resolveAdvancementPlacementChoice: ResolveChoice;
    resolveDerezRezzedBlackIceChoice: ResolveChoice;
    resolvePayRezCostToTrashRezzedIceChoice: ResolveChoice;
    resolveCorpChoiceRezOrTrashIceTargetChoice: ResolveChoice;
    resolveCorpChoiceRezOrTrashIceDecisionChoice: ResolveChoice;
    resolveTrashUnrezzedIceChoice: ResolveChoice;
    resolveRandomDiceSplitChoice: ResolveChoice;
    resolveRunnerInstalledConnectionTrashBadPublicityChoice: ResolveChoice;
    resolveGripInstallTemporaryCreditChoice: ResolveChoice;
    resolveNonSearchProgramInstallMemoryChoice: ResolveChoice;
    resolveStackInstallRunCleanupChoice: ResolveChoice;
    resolvePaidSourceReturnToGripChoice: ResolveChoice;
    resolveIncubatorTransformChoice: ResolveChoice;
    resolveVirusCounterPurgePreserveChoice: ResolveChoice;
    resolveRunnerProgramReturnChoice: ResolveChoice;
    resolveRunnerPrivateLookChoice: (state: GameState, legalAction: LegalAction) => void;
    resolveExposePreventionChoice: ResolveChoice;
    resolveSenatorialFieldTripChoice: ResolveChoice;
    resolveFortHqReplacementChoice: ResolveChoice;
  };
  corp: {
    resolveMulticompile?: ResolveChoice;
    resumeMulticompileSubtype?: (state: GameState, action: LegalAction, output?: ChronicleOutputContext) => void;
    resolveRunnerBadPublicityResponse?: ResolveChoice;
    resolveInstalledIceSwapChoice?: ResolveChoice;
    resumeInstalledIceSwapRez?: ResumeChoice;
    resolveRezSubtypeChoice?: ResolveChoice;
    resolveCorpArchivesIceHostRez?: ResolveChoice;
    resolveCorpIceRedistribution?: ResolveChoice;
    resolveArchivesRootRez?: ResolveChoice<boolean>;
    resolveIceRezPaymentChoice: ResolveChoice;
    handleCorpInstallRezSequenceChoice: ResolveChoice<{ handled: boolean }>;
    handleScoredAgendaFlowChoice: ResolveChoice<{ handled: boolean }>;
  };
  runner: {
    resolveRunnerLicenseHardwareInstallChoice?: ResolveChoice;
    resolveRunnerTemporaryConnectionChoice: ResolveChoice;
    resolveRunnerDeckHostSwitch?: ResolveChoice;
    resolveRunnerUninstallForStackInstall: ResolveChoice;
    resolveRunnerEndProgramRoll: ResolveChoice;
    resolveRunnerProgramTrashBeforeInstallChoice: ResolveChoice;
    resolveRunnerMemoryCheckpointChoice: ResolveChoice;
    resolveDelayedInstallStartTurnChoice: ResolveChoice;
    resolveDelayedInstallPlacementChoice: ResolveChoice;
  };
  run: {
    resolveSuccessfulRunTagToll?: ResolveChoice;
    resolveScoredRunStartTagToll?: ResolveChoice;
    resolveCorpRunStartCounterRez?: ResolveChoice;
    resolveCorpRootSupportChoice?: ResolveChoice;
    resolveAccessedIceInstallation?: ResolveChoice;
    resolvePrintedSubroutineChoice?: ResolveChoice;
    resolvePrintedFortAdvanceChoice?: ResolveChoice;
    resolveCorpPaidRunSubroutineChoice?: ResolveChoice;
    resolveHqIceSwapChoice: ResolveChoice;
    resolveSecretSpendCompareChoiceInRunModule: ResolveChoice;
    resolveHammerStealthLossChoice: ResolveChoice;
    resolveActiveIceProgramTrashChoiceInRunModule: ResolveChoice;
    resolvePassRezzedIceProgramTrashChoiceInRunModule: ResolveChoice;
    resolveRezInterruptJackOutChoice: ResolveChoice;
    resolveBrokenIceVirusCounterChoice: ResolveChoice;
    resolveAardvarkInterceptionChoice: ResolveChoice;
    resolvePaidBreakerCountertraceChoice?: ResolveChoice;
    resolveRunnerRunCounterBypassChoice?: ResolveChoice;
    resolveSuccessfulRunInterventionChoiceInRunModule: ResolveChoice;
    resolvePostMeatDamageHiddenResourceChoice: ResolveChoice;
    resolveStartOfRunFortUtilityChoice: ResolveChoice;
    resolveClassicDeflectorChoice: ResolveChoice;
    resolveTrashProgramChoice: ResolveChoice;
    resumeTraceProgramTrashContinuation: ResumeChoice;
    resumeRunEndTrashUsedBreakers: ResumeChoice;
    resolveTraceHardwareWreckerTargetChoice: ResolveChoice;
    resumeTraceHardwareWreckerAfterTrash: ResumeChoice;
    resumeRunnerTraceCounterRunStartEffects: typeof import("../run/run-start-damage").resumeRunnerTraceCounterRunStartEffects;
    resumeRunStart: ResumeChoice;
    resolveRunnerRunStartOrderChoice: ResolveChoice<boolean>;
    applyRunnerTraceCounterRunStartEffects: ResumeChoice<boolean>;
  };
  access: {
    resolveSuccessfulRunTagCredits?: ResolveChoice;
    resolveProgramReserve?: ResolveChoice;
    resolveRunHardwareSearch?: ResolveChoice;
    resolveSuccessfulRunSparePart?: ResolveChoice;
    resolveSuccessfulRunCounterSabotage?: ResolveChoice;
    resumeAccessEffectAfterDamage: (
      state: GameState,
      legalAction: LegalAction,
      frame: AccessDamageFrame,
    ) => void;
    resolveAccessProgramInstallMemoryChoice: ResolveChoice;
    resolveMercenaryCurrentAccessTrashChoice: ResolveChoice;
    resolveSuccessfulRunCreditReplacementChoice: ResolveChoice;
    resolveSuccessfulRunHqOperationReview?: ResolveChoice;
    resolvePreAccessTopRdReorderChoice: ResolveChoice;
    resolveRevealRdUntilAgendaStoreInHqChoice: ResolveChoice;
  };
  cardImplementation: {
    resolveHostedCreditWithdrawal?: ResolveChoice;
    resumeOnPlayAfterDamage: (
      state: GameState, action: LegalAction, caller: OnPlayDamageFrame,
      output?: ChronicleOutputContext,
    ) => void;
    resumePreventableTrashCostContinuation: ResumeChoice;
    resolveCardImplementationAccessPaymentChoice: ResolveChoice;
    resolveCardImplementationAdvancementDistributionChoice: ResolveChoice;
    resolveCardImplementationMoveAdvancementChoice: ResolveChoice;
  };
  turn: {
    resolveTemporaryNamedIceRez?: ResolveChoice;
    resolveCorpStartOfTurnOrderChoice: ResolveChoice;
    resolveCorpStartOfTurnRezChoice: ResolveChoice;
    resumeCorpStartOfTurnOrdering: ResumeChoice;
    resolveSatelliteMonitorsStartChoice: ResolveChoice;
    resolveRunnerConnectionUpkeep: ResolveChoice;
    resolveRunnerStartOfTurnOrderChoice: ResolveChoice;
    resumeRunnerStartOfTurnOrdering: ResumeChoice;
    resumeRunnerEndTurnAfterDamage?: ResumeChoice;
    resumeTurnEndDeferredDamage?: ResumeChoice;
  };
};
